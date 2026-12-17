import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { sanitizeDateStr } from "../../../utils/sqlHelpers";

export interface PriceRangeItemDetailsParams {
  startDate?: string;
  endDate?: string;
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  priceRanges?: string | string[];
  sourcing?: string | string[];
  page?: number;
  limit?: number;
}

export interface PriceRangeItemDetailsRow {
  id: string;
  department: string;
  category: string;
  subcategory: string;
  material: string;
  importLocal: string;
  itemName: string;
  itemCode: string;
  itemDescription: string;
  saleQty: number;
  saleValue: number;
  stockQty: number;
  stockValueCp: number;
  stockValueSp: number;
  saleRate: number;
  purchaseRate: number;
  basicRate: number;
  mrp: number;
  mrpPriceRange: string;
  skuCount: number;
}

export interface PriceRangeItemDetailsResponse {
  data: PriceRangeItemDetailsRow[];
  totalCount: number;
  page: number;
  limit: number;
  hasMore: boolean;
  summary: {
    totalSkuCount: number;
    totalSaleQty: number;
    totalSaleValue: number;
    totalStockQty: number;
    totalStockValueCp: number;
    totalStockValueSp: number;
    rowCount: number;
  };
  filters: {
    priceRanges: string[];
  };
  meta: {
    stockSource: "closing_stock" | "monthly_closing_stock" | "none";
    stockAsOn: string | null;
    executionTimeMs: number;
  };
}

export interface PriceRangeSubcategorySummaryRow {
  id: string;
  department: string;
  category: string;
  subcategory: string;
  priceRange: string;
  importLocal: string;
  skuCount: number;
  saleQty: number;
  saleValue: number;
  stockQty: number;
  stockValueCp: number;
  stockValueSp: number;
}

export interface PriceRangeSubcategorySummaryResponse {
  data: PriceRangeSubcategorySummaryRow[];
  totalCount: number;
  page: number;
  limit: number;
  hasMore: boolean;
  summary: {
    totalSkuCount: number;
    totalSaleQty: number;
    totalSaleValue: number;
    totalStockQty: number;
    totalStockValueCp: number;
    totalStockValueSp: number;
    rowCount: number;
  };
  filters: {
    priceRanges: string[];
  };
  meta: {
    stockSource: "closing_stock" | "monthly_closing_stock" | "none";
    stockAsOn: string | null;
    executionTimeMs: number;
  };
}

export interface PriceRangeDepartmentSummaryRow {
  id: string;
  department: string;
  skuCount: number;
  saleQty: number;
  saleValue: number;
  stockQty: number;
  stockValueCp: number;
  stockValueSp: number;
}

export interface PriceRangeDepartmentSummaryResponse {
  data: PriceRangeDepartmentSummaryRow[];
  totalCount: number;
  page: number;
  limit: number;
  hasMore: boolean;
  summary: {
    totalSkuCount: number;
    totalSaleQty: number;
    totalSaleValue: number;
    totalStockQty: number;
    totalStockValueCp: number;
    totalStockValueSp: number;
    rowCount: number;
  };
  filters: {
    priceRanges: string[];
  };
  meta: {
    stockSource: "closing_stock" | "monthly_closing_stock" | "none";
    stockAsOn: string | null;
    executionTimeMs: number;
  };
}

export const MRP_PRICE_RANGE_BUCKETS = [
  "₹0–50",
  ">₹50–100",
  ">₹100–200",
  ">₹200–300",
  ">₹300–500",
  ">₹500–1000",
  ">₹1000",
] as const;

/**
 * Computes the MRP Price Range bucket matching the Price Range report specification.
 */
export function getMrpPriceRangeBucket(mrp: number): string {
  const val = Number(mrp) || 0;
  if (val <= 50) return "₹0–50";
  if (val <= 100) return ">₹50–100";
  if (val <= 200) return ">₹100–200";
  if (val <= 300) return ">₹200–300";
  if (val <= 500) return ">₹300–500";
  if (val <= 1000) return ">₹500–1000";
  return ">₹1000";
}

function parseListParam(val?: string | string[]): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : val.split(",");
  return raw.map((s) => String(s).trim()).filter(Boolean);
}

/**
 * Shared internal helper that fetches & joins `items`, sales (`agg_sale_day` / `agg_sale_month`),
 * and latest `closing_stock` (or `monthly_closing_stock` fallback).
 */
async function fetchJoinedPriceRangeItems(params: PriceRangeItemDetailsParams = {}) {
  const startTime = Date.now();
  const startDate = sanitizeDateStr(params.startDate);
  const endDate = sanitizeDateStr(params.endDate);
  const hasDateFilter = Boolean(startDate || endDate);

  const departments = parseListParam(params.departments);
  const categories = parseListParam(params.categories);
  const subcategories = parseListParam(params.subcategories);
  const priceRanges = parseListParam(params.priceRanges);
  const sourcing = parseListParam(params.sourcing);

  // 1. Build parameterized WHERE conditions for SQL-filterable multi-select dimensions
  const whereClauses: Prisma.Sql[] = [
    Prisma.sql`item_code IS NOT NULL`,
    Prisma.sql`LTRIM(RTRIM(item_code)) <> ''`,
  ];

  if (departments.length > 0) {
    whereClauses.push(
      Prisma.sql`LTRIM(RTRIM(COALESCE(department, ''))) IN (${Prisma.join(departments)})`
    );
  }

  if (categories.length > 0) {
    whereClauses.push(
      Prisma.sql`LTRIM(RTRIM(COALESCE(category, ''))) IN (${Prisma.join(categories)})`
    );
  }

  if (subcategories.length > 0) {
    whereClauses.push(
      Prisma.sql`LTRIM(RTRIM(COALESCE(sub_category, ''))) IN (${Prisma.join(subcategories)})`
    );
  }

  if (sourcing.length > 0) {
    const upperSourcing = sourcing.map((s) => s.toUpperCase());
    whereClauses.push(
      Prisma.sql`UPPER(COALESCE(NULLIF(LTRIM(RTRIM(exp_imp_sur)), ''), 'LOCAL')) IN (${Prisma.join(upperSourcing)})`
    );
  }

  const whereSql = Prisma.join(whereClauses, " AND ");

  // 2. Fetch items, sales aggregation, and latest stock snapshot in parallel
  const stockPromise = (async (): Promise<{
    stockSource: "closing_stock" | "monthly_closing_stock" | "none";
    stockAsOn: string | null;
    rows: Array<{ itemCode: string; stockQty: number; stockValueCp: number; stockValueSp: number }>;
  }> => {
    try {
      const latestCs = endDate
        ? await prisma.$queryRaw<Array<{ maxDate: string | null }>>(Prisma.sql`
            SELECT CONVERT(varchar(10), MAX(report_date), 120) AS maxDate
            FROM closing_stock WITH (NOLOCK)
            WHERE report_date <= ${endDate}
          `)
        : await prisma.$queryRaw<Array<{ maxDate: string | null }>>(Prisma.sql`
            SELECT CONVERT(varchar(10), MAX(report_date), 120) AS maxDate
            FROM closing_stock WITH (NOLOCK)
          `);
      const maxCsDate = latestCs?.[0]?.maxDate;
      if (maxCsDate) {
        const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
          SELECT
            LTRIM(RTRIM(user_code)) AS itemCode,
            SUM(cs_qty) AS stockQty,
            SUM(cs_val_bcp) AS stockValueCp,
            SUM(cs_val_sp) AS stockValueSp
          FROM closing_stock WITH (NOLOCK)
          WHERE report_date = ${maxCsDate}
            AND user_code IS NOT NULL
            AND LTRIM(RTRIM(user_code)) <> ''
          GROUP BY LTRIM(RTRIM(user_code))
        `);
        return { stockSource: "closing_stock", stockAsOn: maxCsDate, rows: rows || [] };
      }

      const latestMcs = await prisma.$queryRaw<Array<{ maxMonth: string | null }>>(Prisma.sql`
        SELECT MAX(month_year) AS maxMonth
        FROM monthly_closing_stock WITH (NOLOCK)
      `);
      const maxMonth = latestMcs?.[0]?.maxMonth;
      if (maxMonth) {
        const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
          SELECT
            LTRIM(RTRIM(user_code)) AS itemCode,
            SUM(cs_qty) AS stockQty,
            SUM(cs_val_bcp) AS stockValueCp,
            SUM(cs_val_sp) AS stockValueSp
          FROM monthly_closing_stock WITH (NOLOCK)
          WHERE month_year = ${maxMonth}
            AND user_code IS NOT NULL
            AND LTRIM(RTRIM(user_code)) <> ''
          GROUP BY LTRIM(RTRIM(user_code))
        `);
        return { stockSource: "monthly_closing_stock", stockAsOn: maxMonth, rows: rows || [] };
      }
    } catch (err: any) {
      console.warn("[PriceRangeItemDetails] Could not query latest closing stock:", err?.message);
    }
    return { stockSource: "none", stockAsOn: null, rows: [] };
  })();

  const salesPromise = (() => {
    if (hasDateFilter) {
      const dateConds: Prisma.Sql[] = [
        Prisma.sql`item_code IS NOT NULL`,
        Prisma.sql`LTRIM(RTRIM(item_code)) <> ''`,
      ];
      if (startDate) dateConds.push(Prisma.sql`sale_date >= ${startDate}`);
      if (endDate) dateConds.push(Prisma.sql`sale_date <= ${endDate}`);

      return prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT
          LTRIM(RTRIM(item_code)) AS itemCode,
          SUM(sale_qty) AS saleQty,
          SUM(net_sale_incl_coupon) AS saleValue
        FROM agg_sale_day WITH (NOLOCK)
        WHERE ${Prisma.join(dateConds, " AND ")}
        GROUP BY LTRIM(RTRIM(item_code))
      `);
    }

    return prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        LTRIM(RTRIM(item_code)) AS itemCode,
        SUM(sale_qty) AS saleQty,
        SUM(net_sale_incl_coupon) AS saleValue
      FROM agg_sale_month WITH (NOLOCK)
      WHERE item_code IS NOT NULL
        AND LTRIM(RTRIM(item_code)) <> ''
      GROUP BY LTRIM(RTRIM(item_code))
    `);
  })();

  const [itemRows, salesRows, stockResult] = await Promise.all([
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        LTRIM(RTRIM(item_code)) AS itemCode,
        COALESCE(NULLIF(LTRIM(RTRIM(department)), ''), '') AS department,
        COALESCE(NULLIF(LTRIM(RTRIM(category)), ''), '') AS category,
        COALESCE(NULLIF(LTRIM(RTRIM(sub_category)), ''), '') AS subcategory,
        COALESCE(NULLIF(LTRIM(RTRIM(material)), ''), '') AS material,
        UPPER(COALESCE(NULLIF(LTRIM(RTRIM(exp_imp_sur)), ''), 'LOCAL')) AS importLocal,
        COALESCE(NULLIF(LTRIM(RTRIM(item_name)), ''), LTRIM(RTRIM(item_code))) AS itemName,
        COALESCE(NULLIF(LTRIM(RTRIM(item_desc)), ''), '') AS itemDescription,
        COALESCE(sale_rate, 0) AS saleRate,
        COALESCE(purchase_rate, 0) AS purchaseRate,
        COALESCE(basic_rate, 0) AS basicRate,
        COALESCE(mrp, 0) AS mrp
      FROM items WITH (NOLOCK)
      WHERE ${whereSql}
    `),
    salesPromise,
    stockPromise,
  ]);

  // 3. Build O(1) lookup maps for sales and stock
  const salesMap = new Map<string, { saleQty: number; saleValue: number }>();
  for (const s of salesRows || []) {
    const code = String(s.itemCode || "").trim();
    if (code) {
      salesMap.set(code, {
        saleQty: Number(s.saleQty || 0),
        saleValue: Number(s.saleValue || 0),
      });
    }
  }

  const stockMap = new Map<string, { stockQty: number; stockValueCp: number; stockValueSp: number }>();
  for (const st of stockResult.rows || []) {
    const code = String(st.itemCode || "").trim();
    if (code) {
      stockMap.set(code, {
        stockQty: Number(st.stockQty || 0),
        stockValueCp: Number(st.stockValueCp || 0),
        stockValueSp: Number(st.stockValueSp || 0),
      });
    }
  }

  const priceRangeSet = priceRanges.length > 0 ? new Set(priceRanges) : null;

  // 4. Join, filter by MRP price range buckets if selected, compute exact totals, sort, and slice
  let totalSaleQty = 0;
  let totalSaleValue = 0;
  let totalStockQty = 0;
  let totalStockValueCp = 0;
  let totalStockValueSp = 0;

  const joined: PriceRangeItemDetailsRow[] = [];

  for (let idx = 0; idx < (itemRows || []).length; idx++) {
    const r = itemRows[idx];
    const mrp = Math.round(Number(r.mrp || 0) * 100) / 100;
    const mrpPriceRange = getMrpPriceRangeBucket(mrp);

    if (priceRangeSet && !priceRangeSet.has(mrpPriceRange)) {
      continue;
    }

    const itemCode = String(r.itemCode || "").trim();
    const sale = salesMap.get(itemCode);
    const stock = stockMap.get(itemCode);

    const saleQty = Math.round((sale?.saleQty || 0) * 100) / 100;
    const saleValue = Math.round((sale?.saleValue || 0) * 100) / 100;
    const stockQty = Math.round((stock?.stockQty || 0) * 100) / 100;
    const stockValueCp = Math.round((stock?.stockValueCp || 0) * 100) / 100;
    const stockValueSp = Math.round((stock?.stockValueSp || 0) * 100) / 100;

    totalSaleQty += saleQty;
    totalSaleValue += saleValue;
    totalStockQty += stockQty;
    totalStockValueCp += stockValueCp;
    totalStockValueSp += stockValueSp;

    joined.push({
      id: `${itemCode}_${idx}`,
      department: String(r.department || ""),
      category: String(r.category || ""),
      subcategory: String(r.subcategory || ""),
      material: String(r.material || ""),
      importLocal: String(r.importLocal || "LOCAL"),
      itemName: String(r.itemName || ""),
      itemCode,
      itemDescription: String(r.itemDescription || ""),
      saleQty,
      saleValue,
      stockQty,
      stockValueCp,
      stockValueSp,
      saleRate: Math.round(Number(r.saleRate || 0) * 100) / 100,
      purchaseRate: Math.round(Number(r.purchaseRate || 0) * 100) / 100,
      basicRate: Math.round(Number(r.basicRate || 0) * 100) / 100,
      mrp,
      mrpPriceRange,
      skuCount: 1,
    });
  }

  return {
    joined,
    summary: {
      totalSkuCount: joined.length,
      totalSaleQty: Math.round(totalSaleQty * 100) / 100,
      totalSaleValue: Math.round(totalSaleValue * 100) / 100,
      totalStockQty: Math.round(totalStockQty * 100) / 100,
      totalStockValueCp: Math.round(totalStockValueCp * 100) / 100,
      totalStockValueSp: Math.round(totalStockValueSp * 100) / 100,
      rowCount: joined.length,
    },
    stockSource: stockResult.stockSource,
    stockAsOn: stockResult.stockAsOn,
    startTime,
  };
}

/**
 * Fetches Price Range - Item Details Report from internal DB tables.
 */
export async function getPriceRangeItemDetails(
  params: PriceRangeItemDetailsParams = {}
): Promise<PriceRangeItemDetailsResponse> {
  const limit = Math.max(1, Math.min(Number(params.limit) || 500, 20000));
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * limit;

  const { joined, summary, stockSource, stockAsOn, startTime } =
    await fetchJoinedPriceRangeItems(params);

  joined.sort((a, b) => {
    if (b.saleValue !== a.saleValue) return b.saleValue - a.saleValue;
    if (b.stockValueSp !== a.stockValueSp) return b.stockValueSp - a.stockValueSp;
    return a.itemName.localeCompare(b.itemName);
  });

  const totalCount = joined.length;
  const pageRows = joined.slice(offset, offset + limit);

  return {
    data: pageRows,
    totalCount,
    page,
    limit,
    hasMore: offset + pageRows.length < totalCount,
    summary,
    filters: {
      priceRanges: [...MRP_PRICE_RANGE_BUCKETS],
    },
    meta: {
      stockSource,
      stockAsOn,
      executionTimeMs: Date.now() - startTime,
    },
  };
}

/**
 * Fetches Price Range - Subcategory Price Summary grouped by
 * (department, category, subcategory, priceRange, importLocal).
 */
export async function getPriceRangeSubcategorySummary(
  params: PriceRangeItemDetailsParams = {}
): Promise<PriceRangeSubcategorySummaryResponse> {
  const limit = Math.max(1, Math.min(Number(params.limit) || 500, 20000));
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * limit;

  const { joined, summary, stockSource, stockAsOn, startTime } =
    await fetchJoinedPriceRangeItems(params);

  const groupedMap = new Map<string, PriceRangeSubcategorySummaryRow>();

  for (const item of joined) {
    const key = [
      item.department,
      item.category,
      item.subcategory,
      item.mrpPriceRange,
      item.importLocal,
    ].join("||");

    const existing = groupedMap.get(key);
    if (existing) {
      existing.skuCount += 1;
      existing.saleQty += item.saleQty;
      existing.saleValue += item.saleValue;
      existing.stockQty += item.stockQty;
      existing.stockValueCp += item.stockValueCp;
      existing.stockValueSp += item.stockValueSp;
    } else {
      groupedMap.set(key, {
        id: key,
        department: item.department,
        category: item.category,
        subcategory: item.subcategory,
        priceRange: item.mrpPriceRange,
        importLocal: item.importLocal,
        skuCount: 1,
        saleQty: item.saleQty,
        saleValue: item.saleValue,
        stockQty: item.stockQty,
        stockValueCp: item.stockValueCp,
        stockValueSp: item.stockValueSp,
      });
    }
  }

  const grouped = Array.from(groupedMap.values()).map((row) => ({
    ...row,
    saleQty: Math.round(row.saleQty * 100) / 100,
    saleValue: Math.round(row.saleValue * 100) / 100,
    stockQty: Math.round(row.stockQty * 100) / 100,
    stockValueCp: Math.round(row.stockValueCp * 100) / 100,
    stockValueSp: Math.round(row.stockValueSp * 100) / 100,
  }));

  grouped.sort((a, b) => {
    if (b.saleValue !== a.saleValue) return b.saleValue - a.saleValue;
    if (b.stockValueSp !== a.stockValueSp) return b.stockValueSp - a.stockValueSp;
    if (a.department !== b.department) return a.department.localeCompare(b.department);
    if (a.subcategory !== b.subcategory) return a.subcategory.localeCompare(b.subcategory);
    return a.priceRange.localeCompare(b.priceRange);
  });

  const totalCount = grouped.length;
  const pageRows = grouped.slice(offset, offset + limit);

  return {
    data: pageRows,
    totalCount,
    page,
    limit,
    hasMore: offset + pageRows.length < totalCount,
    summary: {
      ...summary,
      rowCount: totalCount,
    },
    filters: {
      priceRanges: [...MRP_PRICE_RANGE_BUCKETS],
    },
    meta: {
      stockSource,
      stockAsOn,
      executionTimeMs: Date.now() - startTime,
    },
  };
}

/**
 * Fetches Price Range - Department Summary grouped by `department`.
 */
export async function getPriceRangeDepartmentSummary(
  params: PriceRangeItemDetailsParams = {}
): Promise<PriceRangeDepartmentSummaryResponse> {
  const limit = Math.max(1, Math.min(Number(params.limit) || 500, 20000));
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * limit;

  const { joined, summary, stockSource, stockAsOn, startTime } =
    await fetchJoinedPriceRangeItems(params);

  const groupedMap = new Map<string, PriceRangeDepartmentSummaryRow>();

  for (const item of joined) {
    const dept = item.department || "UNASSIGNED";
    const existing = groupedMap.get(dept);
    if (existing) {
      existing.skuCount += 1;
      existing.saleQty += item.saleQty;
      existing.saleValue += item.saleValue;
      existing.stockQty += item.stockQty;
      existing.stockValueCp += item.stockValueCp;
      existing.stockValueSp += item.stockValueSp;
    } else {
      groupedMap.set(dept, {
        id: dept,
        department: dept,
        skuCount: 1,
        saleQty: item.saleQty,
        saleValue: item.saleValue,
        stockQty: item.stockQty,
        stockValueCp: item.stockValueCp,
        stockValueSp: item.stockValueSp,
      });
    }
  }

  const grouped = Array.from(groupedMap.values()).map((row) => ({
    ...row,
    saleQty: Math.round(row.saleQty * 100) / 100,
    saleValue: Math.round(row.saleValue * 100) / 100,
    stockQty: Math.round(row.stockQty * 100) / 100,
    stockValueCp: Math.round(row.stockValueCp * 100) / 100,
    stockValueSp: Math.round(row.stockValueSp * 100) / 100,
  }));

  grouped.sort((a, b) => {
    if (b.saleValue !== a.saleValue) return b.saleValue - a.saleValue;
    if (b.stockValueSp !== a.stockValueSp) return b.stockValueSp - a.stockValueSp;
    return a.department.localeCompare(b.department);
  });

  const totalCount = grouped.length;
  const pageRows = grouped.slice(offset, offset + limit);

  return {
    data: pageRows,
    totalCount,
    page,
    limit,
    hasMore: offset + pageRows.length < totalCount,
    summary: {
      ...summary,
      rowCount: totalCount,
    },
    filters: {
      priceRanges: [...MRP_PRICE_RANGE_BUCKETS],
    },
    meta: {
      stockSource,
      stockAsOn,
      executionTimeMs: Date.now() - startTime,
    },
  };
}
