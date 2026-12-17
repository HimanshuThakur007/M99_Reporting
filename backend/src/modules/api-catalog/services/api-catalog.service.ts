import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import {
  ALL_APP_APIS,
  type ApiCatalogEntry,
  type DataSourceInfo,
} from "../data/catalogData";

const AGG_SALE_UNDERLYING_FORMULAS = [
  "Underlying Aggregate (`agg_sale_day` / `agg_sale_month` from Logic ERP): Sgn = +1 if Sale_Or_SR = 'SL' else -1.",
  "NET_SALE_VALUE = SUM(Sgn * TXN.Calc_Net_Amt); COUPON_VALUE = SUM(Sgn * -1 * TXN.Calc_Adjust_Rs); NET_SALE_INCL_COUPON = NET_SALE_VALUE + COUPON_VALUE.",
  "GST_VALUE = SUM(Sgn * (TXN.Calc_Tax_1 + TXN.Calc_Tax_3 + TXN.Calc_Sur_On_Tax3)); COGS_VALUE = SUM(Sgn * LM.Sp_rate1 * TXN.Tot_Qty).",
  "MARGIN_VALUE_INCL_COUPON = NET_SALE_INCL_COUPON - GST_VALUE - COGS_VALUE; MARGIN_PCT_INCL_COUPON = (MARGIN_VALUE_INCL_COUPON / NULLIF(NET_SALE_INCL_COUPON, 0)) * 100.",
];

/**
 * Resolves table & data-flow documentation for any API catalog entry.
 */
function resolveDataSourceInfo(api: ApiCatalogEntry): DataSourceInfo {
  if (api.dataSource) return api.dataSource;

  const ep = api.endpoint.toLowerCase();

  if (ep.includes("/price-range/item-details")) {
    return {
      summary: "Queries internal reporting_db in parallel (`items`, `agg_sale_month` or `agg_sale_day`, and latest `closing_stock` / `monthly_closing_stock`), joins in memory by `item_code`, and classifies MRP into price range buckets.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "items", role: "Master item attributes & filter dimensions", columns: "item_code, department, category, sub_category, material, exp_imp_sur, item_name, item_desc, sale_rate, purchase_rate, basic_rate, mrp" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Sales aggregation when no date range is selected", columns: "item_code, SUM(sale_qty), SUM(net_sale_incl_coupon)" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Sales aggregation when startDate/endDate is provided", columns: "item_code, sale_date, SUM(sale_qty), SUM(net_sale_incl_coupon)" },
        { database: "Internal DB (reporting_db)", table: "closing_stock", role: "Primary latest stock snapshot (fallback: monthly_closing_stock)", columns: "user_code, report_date, SUM(cs_qty), SUM(cs_val_bcp), SUM(cs_val_sp)" },
      ],
      joins: [
        "items LEFT JOIN salesMap ON LTRIM(RTRIM(items.item_code)) = LTRIM(RTRIM(sales.item_code)) (O(1) in-memory Map lookup)",
        "items LEFT JOIN stockMap ON LTRIM(RTRIM(items.item_code)) = LTRIM(RTRIM(stock.user_code)) (O(1) in-memory Map lookup)",
      ],
      calculations: [
        "mrpPriceRange: Bucketed from items.mrp -> ₹0–50 (<=50), >₹50–100 (<=100), >₹100–200 (<=200), >₹200–300 (<=300), >₹300–500 (<=500), >₹500–1000 (<=1000), >₹1000 (>1000).",
        "skuCount: 1 per unique item_code row; summary.totalSkuCount = totalCount across all matching rows.",
        "importLocal: UPPER(COALESCE(NULLIF(LTRIM(RTRIM(exp_imp_sur)), ''), 'LOCAL')).",
        "Grand totals (totalSaleQty, totalSaleValue, totalStockQty, totalStockValueCp, totalStockValueSp) are summed across all matching items before pagination slicing.",
        ...AGG_SALE_UNDERLYING_FORMULAS,
      ],
      filtersAndRules: [
        "departments, categories, subcategories, and sourcing filter the `items` SQL WHERE clause (IN).",
        "priceRanges filters after MRP bucket calculation.",
        "When startDate/endDate is provided, sales read from `agg_sale_day` and `closing_stock` uses MAX(report_date) <= endDate; otherwise `agg_sale_month` and latest stock snapshot are used.",
        "Sorted by saleValue DESC, stockValueSp DESC, itemName ASC and sliced by (page - 1) * limit .. +limit.",
      ],
      notes: "All queries use WITH (NOLOCK).",
    };
  }

  if (ep.includes("/monthly-dcsi-ason")) {
    return {
      summary: "Aggregates monthly opening stock, STI, and sales across Department, Category, Subcategory, and Import/Local from internal DB tables.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "monthly_closing_stock", role: "Month-end closing stock snapshots", columns: "month_year, branch_code, user_code, cs_qty, cs_val_sp" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Completed month sales", columns: "fin_year_month, store_code, item_code, sale_qty, net_sale_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Current month MTD sales", columns: "sale_date, store_code, item_code, sale_qty, net_sale_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "items & branch_master", role: "Dimension attributes (Dept/Cat/Subcat/Sourcing & Branch/State/City)", columns: "item_code, branch_code" },
      ],
      joins: [
        "monthly_closing_stock mcs LEFT JOIN items it ON mcs.user_code = it.item_code",
        "agg_sale_month / agg_sale_day a LEFT JOIN items it ON a.item_code = it.item_code",
        "Filtered by branch_master (branch_code, state, city) when branch/location filters are active.",
      ],
      calculations: [
        "OSQ / OSV: Opening stock qty & value taken from previous month's closing stock (`monthly_closing_stock`).",
        "STIQ / STIV: Stock-in-transit / inward derived from stock & sales reconciliation per month.",
        "Total_Sale_Val_Contb%, Stock Contb%, Dept OSV Contb%, Dept Sale Val Contb% computed against grand totals and department subtotals.",
        ...AGG_SALE_UNDERLYING_FORMULAS,
      ],
      filtersAndRules: [
        "Completed months use `agg_sale_month`; the active current month uses `agg_sale_day`.",
        "All tables queried with WITH (NOLOCK).",
      ],
    };
  }

  if (ep.includes("/day-wise-stock-sale")) {
    return {
      summary: "Combines daily item-store sales from `agg_sale_day` with daily closing stock from `closing_stock` and item/branch master metadata (`items`, `branch_master`), pivoted per day across the selected date range.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Daily item/store sales", columns: "sale_date, store_code, item_code, sale_qty, net_sale_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "closing_stock", role: "Daily closing stock per store & item", columns: "report_date, branch_code, user_code, cs_qty" },
        { database: "Internal DB (reporting_db)", table: "items & branch_master", role: "Department, Category, Subcategory, and Store filters", columns: "item_code, purchase_rate, sale_rate, branch_code, branch_name" },
      ],
      joins: [
        "agg_sale_day a LEFT JOIN items i ON a.item_code = i.item_code",
        "agg_sale_day a LEFT JOIN branch_master b ON a.store_code = b.branch_code",
        "closing_stock cs matched by (branch_code, user_code, report_date) for each day's closing stock.",
      ],
      calculations: [
        "Per-day `s_<date>` (netSaleQty) = SUM(agg_sale_day.sale_qty) for that (store_code, item_code, sale_date).",
        "Per-day `c_<date>` (closingStock) = SUM(closing_stock.cs_qty) for that (branch_code, user_code, report_date).",
        "totalSaleQty = SUM(sale_qty) across all days in the selected range.",
        "closingStock (latest) = cs_qty on endDate (or latest available report_date <= endDate).",
        "Default range when omitted: dynamic 7-day inclusive window ending today (today - 6 days to today).",
        ...AGG_SALE_UNDERLYING_FORMULAS,
      ],
      filtersAndRules: [
        "Supports multi-select branches, departments, categories, subcategories, vendors, status, sourcing, brands, search, and date range (capped at 62 days).",
        "Paginated by page & limit; `/stores-summary` aggregates by store; `/export-excel` streams all matching rows.",
      ],
    };
  }

  if (ep.includes("/item-margin-comparison")) {
    return {
      summary: "Compares monthly item margins from `agg_sale_month` (or `agg_sale_day` when date range is active) enriched with `items` master fields.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month / agg_sale_day", role: "Monthly or daily margin & net sales", columns: "item_code, fin_year_month, net_sale_incl_coupon, margin_value_incl_coupon, margin_pct_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "items", role: "Item metadata, vendor, status & sourcing", columns: "item_code, department, category, sub_category, supplier_name, status, exp_imp_sur" },
      ],
      joins: [
        "sales table (agg_sale_month or agg_sale_day) JOIN items i ON sales.item_code = i.item_code",
      ],
      calculations: [
        "Month Margin % = (SUM(margin_value_incl_coupon) / NULLIF(SUM(net_sale_incl_coupon), 0)) * 100.",
        ...AGG_SALE_UNDERLYING_FORMULAS,
      ],
      filtersAndRules: [
        "Uses `agg_sale_day` when startDate/endDate is provided; otherwise uses `agg_sale_month`.",
        "Supports department, category, subCategory, status, impLocal, vendorName, itemCode, and search.",
      ],
    };
  }

  if (ep.includes("/daily-margin")) {
    return {
      summary: "Aggregates daily margin percentages (Local, Import, and Total) per day (1..31) per month from `agg_sale_day` joined with `items` and `branch_master`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Daily sales & margin values", columns: "sale_date, store_code, item_code, net_sale_incl_coupon, margin_value_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "items & branch_master", role: "Sourcing (LOCAL/IMPORT), Dept/Cat/Subcat & Branch filters", columns: "item_code, exp_imp_sur, branch_code" },
      ],
      joins: [
        "agg_sale_day a LEFT JOIN items i ON a.item_code = i.item_code",
        "agg_sale_day a LEFT JOIN branch_master b ON a.store_code = b.branch_code",
      ],
      calculations: [
        "Day Margin % = (SUM(margin_value_incl_coupon) / NULLIF(SUM(net_sale_incl_coupon), 0)) * 100, computed separately for LOCAL, IMPORT, and TOTAL.",
        "MTD MGN% = (Month Total Margin Value / NULLIF(Month Total Net Sale Incl Coupon, 0)) * 100.",
        ...AGG_SALE_UNDERLYING_FORMULAS,
      ],
      filtersAndRules: [
        "Filtered by startDate, endDate, branches, departments, categories, and subcategories.",
      ],
    };
  }

  if (ep.includes("/daily-import-local-sale-cont")) {
    return {
      summary: "Calculates daily Local vs Import net sale contribution percentages per day (1..31) per month from `agg_sale_day` joined with `items` and `branch_master`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Daily net sales", columns: "sale_date, store_code, item_code, net_sale_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "items & branch_master", role: "Sourcing (LOCAL/IMPORT), Dept/Cat/Subcat & Branch filters", columns: "item_code, exp_imp_sur, branch_code" },
      ],
      joins: [
        "agg_sale_day a LEFT JOIN items i ON a.item_code = i.item_code",
        "agg_sale_day a LEFT JOIN branch_master b ON a.store_code = b.branch_code",
      ],
      calculations: [
        "Local Contb% = (Local Net Sale / NULLIF(Total Net Sale, 0)) * 100.",
        "Import Contb% = (Import Net Sale / NULLIF(Total Net Sale, 0)) * 100.",
        "Total Net Sale = Local Net Sale + Import Net Sale (using SUM(agg_sale_day.net_sale_incl_coupon)).",
        ...AGG_SALE_UNDERLYING_FORMULAS,
      ],
      filtersAndRules: [
        "Filtered by startDate, endDate, branches, departments, categories, and subcategories.",
      ],
    };
  }

  if (ep.includes("/branch-closing-stock") || ep.includes("/closing-stock/:dimension")) {
    return {
      summary: "Reads synced monthly closing stock snapshots from `monthly_closing_stock` joined with `branch_master` and `items`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "monthly_closing_stock", role: "Monthly closing stock quantities and values", columns: "month_year, branch_code, user_code, cs_qty, cs_val_bcp, cs_val_sp" },
        { database: "Internal DB (reporting_db)", table: "branch_master & items", role: "Branch & dimension grouping", columns: "branch_code, department, sub_category" },
      ],
      joins: [
        "monthly_closing_stock mcs LEFT JOIN branch_master b ON mcs.branch_code = b.branch_code",
        "monthly_closing_stock mcs LEFT JOIN items i ON mcs.user_code = i.item_code",
      ],
      calculations: [
        "Aggregates SUM(cs_qty), SUM(cs_val_bcp) [Cost], SUM(cs_val_sp) [MRP/SP], and SKU count (COUNT(DISTINCT user_code)).",
      ],
      filtersAndRules: [
        "Supports drill-down from branch or dimension summary to item-level rows.",
      ],
    };
  }

  if (ep.includes("/agg-sale-month")) {
    return {
      summary: ep.includes("/sync")
        ? "Syncs monthly item-store sales from Logic ERP (`SL_Head{FY}` + `SL_Txn{FY}`) from 2024-04 onwards into `agg_sale_month`."
        : "Reads pre-aggregated monthly item-store sales from `agg_sale_month` (with live Logic ERP fallback if requested).",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Monthly store-item sales & margin aggregations", columns: "fin_year, fin_month_no, fin_year_month, store_code, item_code, sale_qty, net_sale_incl_coupon, margin_value_incl_coupon" },
        ...(ep.includes("/sync")
          ? [{ database: "Logic ERP (LOGICDBS99)", table: "SL_Head{FY}, SL_Txn{FY}, Lot_Mst, It_Mst_Det, Godown_Mst", role: "Source sales transactions per financial year (20242025, 20252026, 20262027)", columns: "Vouch_Date, Branch_Code, User_Code, Tot_Qty, Calc_Net_Amt" }]
          : []),
      ],
      joins: ep.includes("/sync")
        ? [
            "SL_Head{FY} HD JOIN SL_Txn{FY} TXN ON TXN.Vouch_Code = HD.Vouch_Code",
            "JOIN Lot_Mst LM ON LM.Lot_Code = TXN.Lot_Code AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')",
            "JOIN It_Mst_Det IMD ON IMD.Item_Det_Code = LM.Item_Det_Code",
            "JOIN Godown_Mst GDM ON GDM.Godown_Code = TXN.Godown_Code AND GDM.Godown_Code IN (1)",
          ]
        : ["agg_sale_month LEFT JOIN branch_master ON store_code = branch_code"],
      calculations: [
        "FIN_YEAR / FIN_MONTH_NO derived from Indian FY (Apr=1 .. Mar=12).",
        "NET_SALE_INCL_COUPON = NET_SALE_VALUE + COUPON_VALUE; MARGIN_VALUE_INCL_COUPON = NET_SALE_INCL_COUPON - GST_VALUE - COGS_VALUE.",
      ],
      filtersAndRules: ep.includes("/sync")
        ? [
            "Filters: HD.Deleted = 0, HD.Stock_Trans = 0, HD.Branch_Code > 5002, TXN.Deleted = 0.",
            "Deduplicates case/whitespace collisions on (fin_year_month, store_code, item_code) before batched 2,000-row inserts.",
          ]
        : ["Queries `agg_sale_month` with WITH (NOLOCK) unless source=live."],
    };
  }

  if (ep.includes("/agg-sale-day")) {
    return {
      summary: ep.includes("/sync")
        ? "Syncs daily item-store sales from Logic ERP (`SL_Head{FY}` + `SL_Txn{FY}`) into `agg_sale_day` (90-day rolling window)."
        : "Reads daily item-store sales & margin from `agg_sale_day`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Daily store-item sales & margin aggregations", columns: "sale_date, store_code, item_code, sale_qty, net_sale_incl_coupon, margin_value_incl_coupon" },
        ...(ep.includes("/sync")
          ? [{ database: "Logic ERP (LOGICDBS99)", table: "SL_Head{FY}, SL_Txn{FY}, Lot_Mst, It_Mst_Det, Godown_Mst", role: "Source daily sales transactions", columns: "Vouch_Date, Branch_Code, User_Code, Tot_Qty, Calc_Net_Amt" }]
          : []),
      ],
      joins: ep.includes("/sync")
        ? ["SL_Head{FY} JOIN SL_Txn{FY} JOIN Lot_Mst JOIN It_Mst_Det JOIN Godown_Mst (Godown_Code = 1)"]
        : ["agg_sale_day LEFT JOIN branch_master ON store_code = branch_code"],
      calculations: [
        "Computes daily SALE_QTY, GROSS/NET_SALE_VALUE, GST_VALUE, COGS_VALUE, and MARGIN_VALUE_INCL_COUPON.",
      ],
      filtersAndRules: [
        "Maintains a 90-day rolling retention window in `agg_sale_day`.",
      ],
    };
  }

  if (ep.includes("/closing-stock")) {
    return {
      summary: ep.includes("/sync")
        ? "Extracts closing stock per branch from Logic ERP `STK_Dtxn{FY}` and saves into `closing_stock` / `monthly_closing_stock`."
        : "Reads synced daily closing stock from `closing_stock`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "closing_stock", role: "Daily closing stock by branch, item, godown", columns: "report_date, branch_code, user_code, godown_code, cs_qty, cs_val_bcp, cs_val_sp" },
        ...(ep.includes("/sync")
          ? [{ database: "Logic ERP (LOGICDBS99)", table: "STK_Dtxn{FY}, Lot_Mst, It_Mst_Det, Branch_Mst, Godown_Mst", role: "Source stock ledger transactions", columns: "Date_, Branch_Code, Lot_Code, Net_Qty" }]
          : []),
      ],
      joins: ep.includes("/sync")
        ? ["STK_Dtxn{FY} SD JOIN Lot_Mst LM ON LM.Lot_Code = SD.Lot_Code JOIN It_Mst_Det IMD ON IMD.Item_Det_Code = LM.Item_Det_Code JOIN Branch_Mst BM JOIN Godown_Mst GDM"]
        : ["closing_stock queried by report_date, branch_code, user_code, godown_code"],
      calculations: [
        "CS_Qty = SUM(SD.Net_Qty) WHERE Date_ < @NextDay; CS_Val_BCP = CS_Qty * Sp_Rate1; CS_Val_SP = CS_Qty * Mrp.",
      ],
    };
  }

  if (ep.includes("/warehouse-inventory")) {
    return {
      summary: ep.includes("/sync")
        ? "Syncs warehouse inventory from Logic ERP into `daily_warehouse_inventory`."
        : "Reads warehouse closing & bin stock from `daily_warehouse_inventory` with summary totals and pagination.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "daily_warehouse_inventory", role: "Warehouse closing, bin & balance stock", columns: "closing_date, branch_code, item_code, wh_closing_qty, bin_stock, balance_bin_stock, val_bcp, val_cp, val_sp" },
      ],
      calculations: [
        "totalWhClosingQty = SUM(wh_closing_qty), totalBinStock = SUM(bin_stock), totalBalanceBinStock = SUM(balance_bin_stock).",
        "totalValBcp = SUM(val_bcp), totalValCp = SUM(val_cp), totalValSp = SUM(val_sp).",
      ],
    };
  }

  if (ep.includes("/target-achievement") || ep.includes("/store-target-vs-ach-data") || ep.includes("/day-wise-store-sale")) {
    return {
      summary: "Joins configured store/subcategory targets with live/synced sales achievements from `store_targets`, `store_achievements`, and `day_wise_store_sales`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "store_targets & target_configs", role: "Configured monthly/department/subcategory targets", columns: "month_year, branch_code, target_amount, total_days" },
        { database: "Internal DB (reporting_db)", table: "store_achievements & day_wise_store_sales", role: "Synced store sales achievements", columns: "month_year, branch_code, net_sale, gross_sale" },
      ],
      joins: [
        "store_targets st LEFT JOIN store_achievements sa ON st.branch_code = sa.branch_code AND st.month_year = sa.month_year",
      ],
      calculations: [
        "Achievement % = (Achieved Sale / NULLIF(Target Amount, 0)) * 100.",
        "Required Run Rate = (Remaining Target / NULLIF(Remaining Days, 0)).",
      ],
    };
  }

  if (ep.includes("/dashboard-summary")) {
    return {
      summary: "Computes top-level dashboard KPIs (Total Stock, Total Sales, Active Stores, SKUs) across internal reporting_db tables.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "stock_reports, branch_master, items, agg_sale_month", role: "Aggregated stock, stores, SKUs, and sales", columns: "branch_code, item_code, net_sale_incl_coupon, closing_stock" },
      ],
      calculations: [
        "Aggregates total closing stock value, total net sales, distinct active branches, and distinct SKUs.",
      ],
    };
  }

  if (ep.includes("/api-catalog")) {
    return {
      summary: "Reads/upserts API documentation records stored in `api_catalog` from `catalogData.ts`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "api_catalog", role: "Persisted API catalog entries", columns: "module, name, method, endpoint, query_params, request_payload, data_source" },
      ],
    };
  }

  if (ep.includes("/external-server")) {
    return {
      summary: "Inspects live SQL Server connectivity, schemas, and table metadata via `INFORMATION_SCHEMA` on Logic ERP / Reporting DB.",
      tables: [
        { database: "Logic ERP / Internal DB", table: "INFORMATION_SCHEMA.TABLES & COLUMNS", role: "Database table discovery & row counts", columns: "TABLE_NAME, COLUMN_NAME, DATA_TYPE" },
      ],
    };
  }

  if (ep.includes("/sync")) {
    return {
      summary: "Coordinates automated and manual sync jobs, checkpoints, and stage run history across reporting datasets.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "sync_logs, sync_checkpoints, sync_stage_runs, sync_branch_status", role: "Sync pipeline execution logs & checkpoints", columns: "sync_type, sync_key, scope_key, status, started_at, finished_at" },
      ],
    };
  }

  if (ep.includes("/auth")) {
    return {
      summary: "Authenticates or registers users against the `users` table and issues JWT tokens.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "users", role: "User credentials & role metadata", columns: "id, name, email, password, role" },
      ],
    };
  }

  return {
    summary: `Served by the ${api.module} module using internal reporting_db tables.`,
    tables: [
      { database: "Internal DB (reporting_db)", table: "reporting_db", role: api.description || "Primary data source" },
    ],
  };
}

export interface ApiCatalogFilterQuery {
  search?: string;
  module?: string;
  method?: string;
}

export interface ApiCatalogStats {
  totalApis: number;
  totalModules: number;
  byMethod: {
    GET: number;
    POST: number;
    DELETE: number;
    PUT: number;
    PATCH: number;
  };
  modules: string[];
}

function escapeSql(str: string): string {
  return str.replace(/'/g, "''");
}

/**
 * Persists all analyzed APIs into the MSSQL `api_catalog` database table
 */
export async function syncApiCatalogToDb(): Promise<{
  success: boolean;
  syncedCount: number;
  totalCatalog: number;
  message: string;
}> {
  try {
    // 1. Ensure table & data_source column exist
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'api_catalog')
      BEGIN
        CREATE TABLE api_catalog (
          id INT IDENTITY(1,1) PRIMARY KEY,
          module NVARCHAR(255) NOT NULL,
          name NVARCHAR(255) NOT NULL,
          method NVARCHAR(20) NOT NULL,
          endpoint NVARCHAR(500) NOT NULL,
          description NVARCHAR(MAX),
          query_params NVARCHAR(MAX),
          request_payload NVARCHAR(MAX),
          example_request NVARCHAR(MAX),
          example_response NVARCHAR(MAX),
          headers NVARCHAR(MAX),
          data_source NVARCHAR(MAX),
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX idx_api_catalog_module ON api_catalog(module);
        CREATE INDEX idx_api_catalog_method ON api_catalog(method);
      END
      IF COL_LENGTH('api_catalog', 'data_source') IS NULL
      BEGIN
        ALTER TABLE api_catalog ADD data_source NVARCHAR(MAX) NULL;
      END
    `);

    let syncedCount = 0;

    for (const api of ALL_APP_APIS) {
      const qParams = api.queryParams ? JSON.stringify(api.queryParams) : null;
      const rPayload = api.requestPayload ? JSON.stringify(api.requestPayload) : null;
      const exReq = api.exampleRequest ? JSON.stringify(api.exampleRequest) : null;
      const exRes = api.exampleResponse ? JSON.stringify(api.exampleResponse) : null;
      const hdrs = api.headers ? JSON.stringify(api.headers) : null;
      const dsJson = JSON.stringify(resolveDataSourceInfo(api));

      // Upsert based on method + endpoint using parameterized Prisma.sql
      await prisma.$executeRaw(Prisma.sql`
        IF EXISTS (SELECT 1 FROM api_catalog WHERE method = ${api.method} AND endpoint = ${api.endpoint})
        BEGIN
          UPDATE api_catalog
          SET 
            module = ${api.module},
            name = ${api.name},
            description = ${api.description || null},
            query_params = ${qParams},
            request_payload = ${rPayload},
            example_request = ${exReq},
            example_response = ${exRes},
            headers = ${hdrs},
            data_source = ${dsJson},
            updated_at = CURRENT_TIMESTAMP
          WHERE method = ${api.method} AND endpoint = ${api.endpoint};
        END
        ELSE
        BEGIN
          INSERT INTO api_catalog (
            module, name, method, endpoint, description, 
            query_params, request_payload, example_request, example_response, headers, data_source,
            created_at, updated_at
          ) VALUES (
            ${api.module},
            ${api.name},
            ${api.method},
            ${api.endpoint},
            ${api.description || null},
            ${qParams},
            ${rPayload},
            ${exReq},
            ${exRes},
            ${hdrs},
            ${dsJson},
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
          );
        END
      `);

      syncedCount++;
    }

    console.log(`✅ [ApiCatalogService] Successfully synced ${syncedCount} APIs to MSSQL database.`);
    return {
      success: true,
      syncedCount,
      totalCatalog: ALL_APP_APIS.length,
      message: `Successfully synchronized and stored ${syncedCount} application APIs in the database.`,
    };
  } catch (error: any) {
    console.error("[ApiCatalogService] Error syncing APIs to DB:", error);
    throw error;
  }
}

/**
 * Retrieves all stored APIs from the database with filtering and search
 */
export async function getApiCatalogFromDb(query: ApiCatalogFilterQuery = {}): Promise<{
  success: boolean;
  total: number;
  apis: ApiCatalogEntry[];
  stats: ApiCatalogStats;
}> {
  try {
    // Check if table exists
    const checkTable = await prisma.$queryRawUnsafe<any[]>(`
      SELECT 1 FROM sys.tables WHERE name = 'api_catalog'
    `);

    if (checkTable.length === 0) {
      // If table doesn't exist yet, seed it!
      await syncApiCatalogToDb();
    } else {
      await prisma.$executeRawUnsafe(`
        IF COL_LENGTH('api_catalog', 'data_source') IS NULL
          ALTER TABLE api_catalog ADD data_source NVARCHAR(MAX) NULL;
      `);
    }

    const whereConds: Prisma.Sql[] = [Prisma.sql`1=1`];

    if (query.module && query.module !== "ALL") {
      whereConds.push(Prisma.sql`module = ${query.module}`);
    }

    if (query.method && query.method !== "ALL") {
      whereConds.push(Prisma.sql`method = ${query.method.toUpperCase()}`);
    }

    if (query.search && query.search.trim()) {
      const pattern = `%${query.search.trim().toLowerCase()}%`;
      whereConds.push(
        Prisma.sql`(LOWER(name) LIKE ${pattern} OR LOWER(endpoint) LIKE ${pattern} OR LOWER(description) LIKE ${pattern} OR LOWER(module) LIKE ${pattern})`
      );
    }

    const rawRows = await prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT 
        id,
        module,
        name,
        method,
        endpoint,
        description,
        query_params,
        request_payload,
        example_request,
        example_response,
        headers,
        data_source,
        created_at,
        updated_at
      FROM api_catalog
      WHERE ${Prisma.join(whereConds, " AND ")}
      ORDER BY module ASC, method ASC, endpoint ASC
    `);

    const apis: ApiCatalogEntry[] = rawRows.map((r) => {
      let queryParams: any = undefined;
      let requestPayload: any = undefined;
      let exampleRequest: any = undefined;
      let exampleResponse: any = undefined;
      let headers: any = undefined;
      let dataSource: DataSourceInfo | undefined = undefined;

      try {
        if (r.query_params) queryParams = JSON.parse(r.query_params);
      } catch {}

      try {
        if (r.request_payload) requestPayload = JSON.parse(r.request_payload);
      } catch {}

      try {
        if (r.example_request) exampleRequest = JSON.parse(r.example_request);
      } catch {}

      try {
        if (r.example_response) exampleResponse = JSON.parse(r.example_response);
      } catch {}

      try {
        if (r.headers) headers = JSON.parse(r.headers);
      } catch {}

      try {
        if (r.data_source) dataSource = JSON.parse(r.data_source);
      } catch {}

      const entry: ApiCatalogEntry = {
        id: r.id,
        module: r.module,
        name: r.name,
        method: r.method,
        endpoint: r.endpoint,
        description: r.description,
        queryParams,
        requestPayload,
        exampleRequest: exampleRequest || { url: r.endpoint },
        exampleResponse: exampleResponse || { success: true },
        headers,
      };

      return {
        ...entry,
        dataSource: dataSource || resolveDataSourceInfo(entry),
      };
    });

    // Compute stats
    const allModulesSet = new Set<string>();
    let getCount = 0;
    let postCount = 0;
    let delCount = 0;
    let putCount = 0;
    let patchCount = 0;

    for (const a of ALL_APP_APIS) {
      allModulesSet.add(a.module);
      if (a.method === "GET") getCount++;
      else if (a.method === "POST") postCount++;
      else if (a.method === "DELETE") delCount++;
      else if (a.method === "PUT") putCount++;
      else if (a.method === "PATCH") patchCount++;
    }

    const stats: ApiCatalogStats = {
      totalApis: ALL_APP_APIS.length,
      totalModules: allModulesSet.size,
      byMethod: {
        GET: getCount,
        POST: postCount,
        DELETE: delCount,
        PUT: putCount,
        PATCH: patchCount,
      },
      modules: Array.from(allModulesSet).sort(),
    };

    return {
      success: true,
      total: apis.length,
      apis,
      stats,
    };
  } catch (error: any) {
    console.error("[ApiCatalogService] Error fetching APIs:", error);
    // Graceful fallback to static ALL_APP_APIS if DB is temporarily unreachable
    const allModulesSet = new Set(ALL_APP_APIS.map((a) => a.module));
    return {
      success: true,
      total: ALL_APP_APIS.length,
      apis: ALL_APP_APIS,
      stats: {
        totalApis: ALL_APP_APIS.length,
        totalModules: allModulesSet.size,
        byMethod: {
          GET: ALL_APP_APIS.filter((a) => a.method === "GET").length,
          POST: ALL_APP_APIS.filter((a) => a.method === "POST").length,
          DELETE: ALL_APP_APIS.filter((a) => a.method === "DELETE").length,
          PUT: ALL_APP_APIS.filter((a) => a.method === "PUT").length,
          PATCH: ALL_APP_APIS.filter((a) => a.method === "PATCH").length,
        },
        modules: Array.from(allModulesSet).sort(),
      },
    };
  }
}
