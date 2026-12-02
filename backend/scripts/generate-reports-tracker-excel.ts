import ExcelJS from "exceljs";
import path from "path";
import fs from "fs";

interface MatchedReportItem {
  indexNo: number;
  userReportName: string;
  userRemarks: string;
  userUiStatus: string;
  appUiStatus: "Done" | "Pending";
  appLiveDataStatus: "Done" | "Partial" | "Pending (Mock Data)" | "Pending Query";
  appReportName: string;
  appRoute: string;
  dataSource: string;
  notes: string;
}

const matchedReportsData: MatchedReportItem[] = [
  {
    indexNo: 1,
    userReportName: "1.ITEM WISE DAY WISE CONSOLIDATED SALE REPORT",
    userRemarks: "Attached format",
    userUiStatus: "done",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "AGG Sale Day / Day Wise Stock & Sale (Item Level)",
    appRoute: "/api/agg-sale-day & /stock/day-wise-stock-sale",
    dataSource: "reporting_db.dbo.agg_sale_day, dbo.items",
    notes: "Consolidated day-by-day item sales across all branches; live data synced daily."
  },
  {
    indexNo: 2,
    userReportName: "2.BRANCH WISE DAY & DATE WISE SALE REPORT",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Day Wise Store Sale Report",
    appRoute: "/target-achievement/day-wise-store-sale",
    dataSource: "reporting_db.dbo.store_achievements, dbo.agg_sale_day",
    notes: "Store-wise day & date sales breakdown, MTD accumulation, and target run-rate tracking."
  },
  {
    indexNo: 3,
    userReportName: "3.BRANCH WISE STOCK & SALE REPORT",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Day Wise Opening Stock and Sale Report Store Wise",
    appRoute: "/stock/day-wise-stock-sale",
    dataSource: "reporting_db.dbo.agg_sale_day, dbo.closing_stock, dbo.branch_master",
    notes: "Branch-wise opening stock, sales, and closing stock valuation; live closing stock integrated."
  },
  {
    indexNo: 4,
    userReportName: "4.DAILY IMPORT - LOCAL  SALE CONT%",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "done",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Daily Import-Local Sale Cont%",
    appRoute: "/stock/daily-import-local-sale-cont",
    dataSource: "reporting_db.dbo.agg_sale_day, dbo.items, dbo.branch_master",
    notes: "Daily sales contribution % breakdown between Local and Imported merchandise."
  },
  {
    indexNo: 5,
    userReportName: "5.DAILY MARGIN REPORT",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "done",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Daily Margin Report",
    appRoute: "/margin/daily-margin",
    dataSource: "reporting_db.dbo.agg_sale_day, dbo.items, dbo.branch_master",
    notes: "Daily gross margin % for Local vs Imported sales with store and date filters."
  },
  {
    indexNo: 6,
    userReportName: "6.DAY-WISE STOCK AND SALE REPORT STORE WISE",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "done",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Day Wise Opening Stock and Sale Report Store Wise",
    appRoute: "/stock/day-wise-stock-sale",
    dataSource: "reporting_db.dbo.agg_sale_day, dbo.closing_stock, dbo.branch_master",
    notes: "Tree view grid with covering index idx_closing_stock_store_item_date (30x faster)."
  },
  {
    indexNo: 7,
    userReportName: "7.ITEM WISE MONTHLY MARGIN REPORT COMPARISION",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "done",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Item Wise Margin Comparison",
    appRoute: "/stock/margin-comparison",
    dataSource: "reporting_db.dbo.items, dbo.agg_sale_month",
    notes: "Multi-month item-level margin comparison across CP, SP, and gross margin % delta."
  },
  {
    indexNo: 8,
    userReportName: "8.LOCAL- ALL VENDOR & SUB CATEGORY WISE SALE VALUE",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Local-Imp SubCat & Vendor Wise Sale Comparison",
    appRoute: "/sales/local-imp-subcat-wise & /sales/local-imp-vendor-wise",
    dataSource: "frontend/src/features/sales/data/ (Pending backend pipeline)",
    notes: "Interactive comparison tables fully built in UI; awaiting live DB aggregation pipeline."
  },
  {
    indexNo: 9,
    userReportName: "9.LOCAL IMPORT- MTD SALE & CLOSING STK",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Import & Local Sub-Category Wise MTD Sale & Stock",
    appRoute: "/stock/import-local-sale-stock",
    dataSource: "frontend/src/features/stock/data/importLocalSaleStockDummyData.ts",
    notes: "Sub-Category wise MTD sales and stock valuation matrix table built in UI."
  },
  {
    indexNo: 10,
    userReportName: "10.LOCAL-IMPORT DEPT WISE MARGIN REPORT",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Dept Margin Growth (Monthly/Yearly) & Dept Sale",
    appRoute: "/margin/dept-monthly-growth & /sales/local-imp-dept-wise",
    dataSource: "frontend/src/features/margin/data/deptMarginMonthlyGrowthData.ts",
    notes: "Departmental margin growth/degrowth tables built with +/- variances in UI."
  },
  {
    indexNo: 11,
    userReportName: "11.LOCAL-IMPORT SUB-CATEGORY WISE TARGET VS. ACHIEVEMENT",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Target vs. Achievement (Subcategory Wise)",
    appRoute: "/target-achievement/subcategory",
    dataSource: "frontend/src/features/targetAchievement/data/subcategoryTargetData.ts",
    notes: "Subcategory target allocation grid and variance tracking built in UI."
  },
  {
    indexNo: 12,
    userReportName: "12.SUB CAT WISE HOLDING INVENTORY & PENDING PO REPORT",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Holding Inv & Pending PO Report",
    appRoute: "/stock/holding-inventory-pending-po",
    dataSource: "frontend/src/features/stock/data/holdingInventoryPoData.ts",
    notes: "Sub-category warehouse inventory & pending purchase orders UI complete."
  },
  {
    indexNo: 13,
    userReportName: "13.TARGET VS ACHIEVMENT OF MAY-2026",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "done",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Store Targets & Achievement Management",
    appRoute: "/target-achievement/store-targets",
    dataSource: "reporting_db.dbo.store_targets + Logic ERP store_achievements",
    notes: "Live synchronization active with Logic ERP; interactive UI with upload modal and live sync."
  },
  {
    indexNo: 14,
    userReportName: "14.VENDOR WISE MARGIN REPORT",
    userRemarks: "Already mail to Ravi Ji by u",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Monthly Vendor Margin Report",
    appRoute: "/margin/monthly-vendor-margin",
    dataSource: "frontend/src/features/margin/data/monthlyVendorMarginData.ts",
    notes: "Vendor-wise monthly profitability and margin threshold UI complete."
  },
  {
    indexNo: 15,
    userReportName: "15.GRN REPORT HISTORY",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Purchase (GRN) Summary & Last GRN",
    appRoute: "/stock/purchase-grn-summary & /stock/last-grn",
    dataSource: "frontend/src/features/stock/data/purchaseGrnSummaryData.ts",
    notes: "GRN invoice history, tax details (CGST/SGST/IGST), and net amounts in UI."
  },
  {
    indexNo: 16,
    userReportName: "16.ITEM WISE MONTH WISE SALE & STOCK",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "AGG Sale Month & Stock Ledger",
    appRoute: "/reports/agg-sale-month & /stock/ledger",
    dataSource: "reporting_db.dbo.agg_sale_month, dbo.stock_reports",
    notes: "Multi-month item-by-store sales quantity, value, and current stock ledger."
  },
  {
    indexNo: 17,
    userReportName: "17.MONTHLY SALE REPORT WITH QTY & VALUE",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Monthly Sale Report",
    appRoute: "/stock/monthly-sale",
    dataSource: "reporting_db.dbo.monthly_sales, dbo.items",
    notes: "Monthly sales quantity, gross value, and file import engine active."
  },
  {
    indexNo: 18,
    userReportName: "18 NEW LAUNCH ITEM REPORT SALE PERFORMENCE",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "New Launch Item Performance Report",
    appRoute: "/stock/new-launch-item-performance",
    dataSource: "frontend/src/features/stock/data/newLaunchItemPerformanceData.ts",
    notes: "New launch sell-through %, days in inventory, and initial branch reception."
  },
  {
    indexNo: 19,
    userReportName: "19.OTB FORMAT LOCAL",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Open To Buy (OTB) Format Local",
    appRoute: "/stock/otb-format-local",
    dataSource: "frontend/src/features/stock/data/otpFormatLocalData.ts",
    notes: "Procurement planning worksheet with forecast targets and budgets."
  },
  {
    indexNo: 20,
    userReportName: "20.PO TRACKING REPORT",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "PO Tracking Report",
    appRoute: "/stock/po-tracking",
    dataSource: "frontend/src/features/stock/data/poTrackingData.ts",
    notes: "Purchase Order status, vendor delivery timeline, and pending aging."
  },
  {
    indexNo: 21,
    userReportName: "21.BRANCH WISE  HOURLY SALE REPORT",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Pending",
    appLiveDataStatus: "Pending Query",
    appReportName: "Branch Wise Hourly Sale Report (Planned Extension)",
    appRoute: "/sales/branch-hourly-sale (To be added)",
    dataSource: "Logic ERP Transactional Timestamps (Pending API)",
    notes: "Intraday hourly sales breakdown by branch; UI and SQL query to be built."
  },
  {
    indexNo: 22,
    userReportName: "22.SCHEME CAMPAIGN REPORT ITEM WISE",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Pending",
    appLiveDataStatus: "Pending Query",
    appReportName: "Scheme Campaign Performance (Planned Extension)",
    appRoute: "/sales/scheme-campaign (To be added)",
    dataSource: "Logic ERP Calc_Scheme_U, Calc_Scheme_Rs (Pending API)",
    notes: "Item-level promotional discount and scheme utilization report."
  },
  {
    indexNo: 23,
    userReportName: "23.ITEM DIRECTORY FORMAT",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Item Directory / Price Range Item Details",
    appRoute: "/price-range/item-details & /stock/ledger",
    dataSource: "reporting_db.dbo.items, dbo.stock_reports",
    notes: "Complete master catalog with barcode, category, subcategory, BCP, MRP."
  },
  {
    indexNo: 24,
    userReportName: "24.PENDING GIT - WH TO STORES PENDING STO - ITEM WISE",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "WH to Stores Pending STO - Item Wise",
    appRoute: "/stock/wh-to-stores-pending-sto-item-wise",
    dataSource: "frontend/src/features/stock/data/whToStoresPendingStoItemWiseData.ts",
    notes: "Stock Transfer Orders in-transit (GIT) from warehouse to stores."
  },
  {
    indexNo: 25,
    userReportName: "25.BRANCH WISE CONSOLIDATED STOCK REPORT",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Branch Wise Consolidated Stock Report",
    appRoute: "/stock/branch-wise-consolidated",
    dataSource: "frontend/src/features/stock/data/branchWiseConsolidatedStockData.ts",
    notes: "Multi-branch consolidated stock matrix with branch columns."
  },
  {
    indexNo: 26,
    userReportName: "26.PURCHASE (GRN) (SUMMARY) FROM DATE RANGE",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Purchase (GRN) Summary Report",
    appRoute: "/stock/purchase-grn-summary",
    dataSource: "frontend/src/features/stock/data/purchaseGrnSummaryData.ts",
    notes: "Date range purchase summary with tax breakdown (CGST/SGST/IGST) and net bill."
  },
  {
    indexNo: 27,
    userReportName: "27.PENDING_PO_REPORT ITEM WISE",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Holding Inventory & Pending PO / PO Tracking",
    appRoute: "/stock/holding-inventory-pending-po & /stock/po-tracking",
    dataSource: "frontend/src/features/stock/data/holdingInventoryPoData.ts",
    notes: "Item-level unfulfilled Purchase Orders aging and quantity."
  },
  {
    indexNo: 28,
    userReportName: "28.WAREHOUSE_PACKED_ITEM WISE QTY & VALUE .",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Done",
    appReportName: "Warehouse Inventory (Daily WH Bin & Non-Bin Inventory)",
    appRoute: "/stock/warehouse-inventory (API Catalog & Ingestion)",
    dataSource: "reporting_db.dbo.daily_warehouse_inventory (443k+ rows)",
    notes: "90 days synced from M99_Master + Lot_Mst; includes Bin/Non-bin quantities and BCP/CP/SP values."
  },
  {
    indexNo: 29,
    userReportName: "29.STOCK TRANSFER REPORT FROM WAREHOUSE TO STORE SUMMURY",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "WH to Stores Pending STO - Item Wise",
    appRoute: "/stock/wh-to-stores-pending-sto-item-wise",
    dataSource: "frontend/src/features/stock/data/whToStoresPendingStoItemWiseData.ts",
    notes: "Store transfer summary and in-transit tracking from warehouse to stores."
  },
  {
    indexNo: 30,
    userReportName: "30.UNDER QC STOCK REPORT ITEM WISE",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "PO Tracking Report (Under QC In Warehouse Godown Column)",
    appRoute: "/stock/po-tracking",
    dataSource: "frontend/src/features/stock/data/poTrackingData.ts",
    notes: "Features dedicated 'UNDER QC IN WAREHOUSE GODOWN' column and tracking."
  },
  {
    indexNo: 31,
    userReportName: "31.LAST GRN DATE",
    userRemarks: "Attached format",
    userUiStatus: "done",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Last GRN Report",
    appRoute: "/stock/last-grn",
    dataSource: "frontend/src/features/stock/data/lastGrnData.ts",
    notes: "Latest GRN purchase date, bill date, invoice number, and net amount."
  },
  {
    indexNo: 32,
    userReportName: "32.ITEM WISE WEEKLY SALE PERFORMANCE",
    userRemarks: "Attached format",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Partial",
    appReportName: "Supplier Performance & AGG Sale Day",
    appRoute: "/stock/supplier-performance & /api/agg-sale-day",
    dataSource: "frontend/src/features/supplierPerformance/data/ & agg_sale_day",
    notes: "Weekly sales performance, sales velocity, and category trends."
  },
  {
    indexNo: 33,
    userReportName: "SALE COMPARISON Y TO Y (MONTH TO MONTH) (BRANCH WISE & DEPARTMENT WISE)",
    userRemarks: "Pending",
    userUiStatus: "",
    appUiStatus: "Done",
    appLiveDataStatus: "Pending (Mock Data)",
    appReportName: "Local-Imp Dept Wise Sale & Dept Margin Yearly Growth",
    appRoute: "/sales/local-imp-dept-wise & /margin/dept-yearly-growth",
    dataSource: "frontend/src/features/sales/data/deptSaleComparisonData.ts",
    notes: "Same Month Last Year vs Current Year Month Department Wise Sale Comparison."
  }
];

interface ReportItem {
  id: number;
  module: string;
  reportName: string;
  route: string;
  uiStatus: "Done" | "Partial" | "Pending";
  liveDataStatus: "Done" | "Partial" | "Pending (Mock Data)";
  dataSource: string;
  apiEndpoint: string;
  description: string;
  notes: string;
}

const reportsData: ReportItem[] = [
  {
    id: 1,
    module: "Overview & Analytics",
    reportName: "Executive Dashboard",
    route: "/dashboard",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (agg_sale_month, agg_sale_day, branch_master)",
    apiEndpoint: "GET /api/reports/dashboard-summary",
    description: "High-level KPI metric cards, sales velocity trend sparklines, category distribution donuts, and top branch performance rankings.",
    notes: "Fully connected to live reporting database; dynamic period filtering supported."
  },
  {
    id: 2,
    module: "Inventory & Stock",
    reportName: "Stock Ledger",
    route: "/stock/ledger",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (stock_reports, items, branches)",
    apiEndpoint: "GET /api/stock",
    description: "Granular stock ledger tracking item-level opening balance, inward receipts, sales consumption, and current stock balance.",
    notes: "Connected to live stock tables; includes column toggler, search, and export."
  },
  {
    id: 3,
    module: "Inventory & Stock",
    reportName: "Branch Master",
    route: "/stock/branch-master",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (branch_master)",
    apiEndpoint: "GET /api/reports/branch-master",
    description: "Master directory of all retail store branches, warehouse godowns, regional zones, and operational statuses.",
    notes: "Reads live branch_master table; provides unified store codes and names across all reports."
  },
  {
    id: 4,
    module: "Inventory & Stock",
    reportName: "Monthly Sale Report",
    route: "/stock/monthly-sale",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (monthly_sales, items)",
    apiEndpoint: "GET /api/stock/monthly-sale, POST /api/stock/upload-monthly-sale",
    description: "Monthly historical item-by-branch sales aggregation, upload validation, and multi-month trend analysis.",
    notes: "Live database queries and background Excel upload processor active."
  },
  {
    id: 5,
    module: "Inventory & Stock",
    reportName: "Daily Stock & Sale (Day Wise Store Opening & Sale)",
    route: "/stock/day-wise-stock-sale",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (agg_sale_day, branch_master, items, closing_stock)",
    apiEndpoint: "GET /api/reports/day-wise-stock-sale, GET /api/reports/day-wise-stock-sale/stores-summary",
    description: "Day-wise opening stock, sales, and closing stock valuation (BCP & SP) per store with interactive expandable tree-grid and store summaries.",
    notes: "Integrated with live closing_stock table; 30x faster query with covering index idx_closing_stock_store_item_date."
  },
  {
    id: 6,
    module: "Inventory & Stock",
    reportName: "Warehouse Inventory (Daily WH Bin & Non-Bin Inventory)",
    route: "/stock/warehouse-inventory (API Catalog / Ingestion)",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "M99_Master.dbo.DailyWarehouseInventory + LOGICDBS99.dbo.Lot_Mst -> reporting_db.dbo.daily_warehouse_inventory",
    apiEndpoint: "GET /api/stock/warehouse-inventory, POST /api/stock/warehouse-inventory/sync",
    description: "Daily warehouse inventory valuation across Bin/Non-Bin stock, reserve qty, and Lot Master BCP/CP/SP rates with rolling 90-day backfill.",
    notes: "Synced 443,956+ live rows (89 dates backfilled); automated daily scheduler and 90-day retention cleanup active."
  },
  {
    id: 7,
    module: "Inventory & Stock",
    reportName: "Closing Stock Sync Engine",
    route: "/stock/closing-stock (API Catalog / Ingestion)",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "M99_Master.dbo.Closing_Stock -> reporting_db.dbo.closing_stock",
    apiEndpoint: "GET /api/stock/closing-stock, POST /api/stock/closing-stock/sync",
    description: "Automated incremental and historical closing stock extraction engine with BCP & SP rates.",
    notes: "Live external DB sync with atomic transaction chunking and automated daily cron schedule."
  },
  {
    id: 8,
    module: "Inventory & Stock",
    reportName: "Item Margin Comparison",
    route: "/stock/margin-comparison",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (items, agg_sale_month)",
    apiEndpoint: "GET /api/reports/item-margin-comparison, GET /api/reports/item-margin-comparison/filters",
    description: "Item-level monthly margin comparison across Cost Price (CP), Selling Price (SP), realized profit, and gross margin % delta.",
    notes: "Connected to live database agg_sale_month; supports server-side pagination, category filters, and Excel export."
  },
  {
    id: 9,
    module: "Inventory & Stock",
    reportName: "Daily Import vs Local Sale Contribution %",
    route: "/stock/daily-import-local-sale-cont",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (agg_sale_day, items, branch_master)",
    apiEndpoint: "GET /api/reports/daily-import-local-sale-cont",
    description: "Daily comparison and contribution percentage breakdown of retail sales between Imported merchandise and Local merchandise.",
    notes: "Connected to live agg_sale_day table; includes interactive date picker and store filter."
  },
  {
    id: 10,
    module: "Inventory & Stock",
    reportName: "Import & Local Sale & Stock Report",
    route: "/stock/import-local-sale-stock",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/importLocalSaleStockDummyData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Sub-Category wise Month-To-Date (MTD) sales and stock valuation comparison for Imported vs Local inventory.",
    notes: "UI fully implemented with custom matrix table; awaiting external DB query mapping."
  },
  {
    id: 11,
    module: "Inventory & Stock",
    reportName: "Holding Inventory & Pending PO Report",
    route: "/stock/holding-inventory-pending-po",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/holdingInventoryPoData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Sub-category wise central warehouse holding inventory and open/unfulfilled Purchase Orders (PO) aging.",
    notes: "UI fully implemented with AG Grid and KPI badges; awaiting PO table schema mapping."
  },
  {
    id: 12,
    module: "Inventory & Stock",
    reportName: "Branch Wise Consolidated Stock Report",
    route: "/stock/branch-wise-consolidated",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/branchWiseConsolidatedStockData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Consolidated multi-branch stock matrix displaying current stock across all retail stores and central warehouse.",
    notes: "UI fully implemented with multi-column store pivot and total summaries."
  },
  {
    id: 13,
    module: "Inventory & Stock",
    reportName: "PO Tracking Report",
    route: "/stock/po-tracking",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/poTrackingData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Purchase Order tracking across vendor dispatch status, GRN receipt date, pending quantity, and delivery timeline.",
    notes: "UI fully implemented with status tags, vendor search, and delivery metrics."
  },
  {
    id: 14,
    module: "Inventory & Stock",
    reportName: "WH to Stores Pending STO - Item Wise",
    route: "/stock/wh-to-stores-pending-sto-item-wise",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/whToStoresPendingStoItemWiseData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Stock Transfer Orders (STO) pending dispatch/in-transit from Central Warehouse to retail branches at item-level.",
    notes: "UI fully implemented with item code search, store destination filters, and transit aging."
  },
  {
    id: 15,
    module: "Inventory & Stock",
    reportName: "Last GRN Report",
    route: "/stock/last-grn",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/lastGrnData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Latest Goods Receipt Note (GRN) records per vendor and SKU, showing last purchase date, invoice number, and net amount.",
    notes: "UI fully implemented with date range picker, vendor filter, and financial summary."
  },
  {
    id: 16,
    module: "Inventory & Stock",
    reportName: "Purchase (GRN) Summary Report",
    route: "/stock/purchase-grn-summary",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/purchaseGrnSummaryData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Vendor-wise purchase summary with detailed GST tax breakdown (CGST, SGST, IGST), trade discounts, and net bill amounts.",
    notes: "UI fully implemented with financial tax summary bands and Excel download."
  },
  {
    id: 17,
    module: "Inventory & Stock",
    reportName: "New Launch Item Performance",
    route: "/stock/new-launch-item-performance",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/newLaunchItemPerformanceData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Tracking newly launched SKU sales velocity, sell-through % within 30/60/90 days of launch, and current inventory levels.",
    notes: "UI fully implemented with sell-through progress bars and category filters."
  },
  {
    id: 18,
    module: "Inventory & Stock",
    reportName: "Supplier Performance Report",
    route: "/stock/supplier-performance",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/supplierPerformance/data/supplierPerformanceData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Comprehensive vendor evaluation matrix: catalog fulfillment %, delivery on-time rate, sales velocity, and gross margin.",
    notes: "UI fully implemented with AG Grid, vendor KPI cards, and custom column toggler."
  },
  {
    id: 19,
    module: "Inventory & Stock",
    reportName: "Open To Buy (OTB) Format Local",
    route: "/stock/otb-format-local",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/stock/data/otpFormatLocalData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Open To Buy (OTB) procurement planning worksheet for local vendors based on sales forecast, inventory targets, and budget allocation.",
    notes: "UI fully implemented with interactive editable planning grid."
  },
  {
    id: 20,
    module: "Margin & Growth",
    reportName: "Daily Margin Report",
    route: "/margin/daily-margin",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (agg_sale_day, items, branch_master)",
    apiEndpoint: "GET /api/reports/daily-margin",
    description: "Store-level daily gross margin % comparison between Local and Imported sales, showing sale value, margin value, and realized margin %.",
    notes: "Fully connected to live agg_sale_day table; includes branch filters and date selectors."
  },
  {
    id: 21,
    module: "Margin & Growth",
    reportName: "Monthly Vendor Margin Report",
    route: "/margin/monthly-vendor-margin",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/margin/data/monthlyVendorMarginData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Vendor-wise monthly profitability, cost rates, realized margin amounts, and margin percentage comparisons.",
    notes: "UI fully implemented with vendor comparison grid and margin threshold filters."
  },
  {
    id: 22,
    module: "Margin & Growth",
    reportName: "Department Margin Growth - Monthly",
    route: "/margin/dept-monthly-growth",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/margin/data/deptMarginMonthlyGrowthData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Month-over-month margin growth and degrowth analysis across retail merchandise departments.",
    notes: "UI fully implemented with colored variance badges and departmental drilldown."
  },
  {
    id: 23,
    module: "Margin & Growth",
    reportName: "Department Margin Growth - Yearly",
    route: "/margin/dept-yearly-growth",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/margin/data/deptMarginYearlyGrowthData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Year-over-Year (YoY) departmental margin evolution, annual margin percentage deltas, and long-term trend analysis.",
    notes: "UI fully implemented with annual comparative columns and growth indicators."
  },
  {
    id: 24,
    module: "Price Range Analysis",
    reportName: "Price Range - Item Details",
    route: "/price-range/item-details",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/priceRange/data/priceRangeData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Item-level price band segmentation, cost vs selling price, sales volume, and stock valuation across price tiers.",
    notes: "UI fully implemented with price band tags, department filters, and search."
  },
  {
    id: 25,
    module: "Price Range Analysis",
    reportName: "Price Range - Subcategory Price Summary",
    route: "/price-range/subcategory-summary",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/priceRange/data/subcategoryPriceSummaryData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Subcategory wise pricing distribution and volume share across budget, mid-range, and premium pricing slabs.",
    notes: "UI fully implemented with slab percentage distribution cards and tables."
  },
  {
    id: 26,
    module: "Price Range Analysis",
    reportName: "Price Range - Department Summary",
    route: "/price-range/department-summary",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/priceRange/data/departmentSummaryData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "High-level department summary of SKU counts, sales revenue, and inventory valuation aggregated by price bands.",
    notes: "UI fully implemented with department summary metrics and export support."
  },
  {
    id: 27,
    module: "Sales & Analytics",
    reportName: "AGG Sale Month (Monthly Item x Store Sales)",
    route: "/reports/agg-sale-month",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (agg_sale_month, items, branch_master)",
    apiEndpoint: "GET /api/agg-sale-month",
    description: "Granular monthly item-by-store sales aggregation, quantity, gross sales, discounts, and net sales with server-side pagination.",
    notes: "Connected to live agg_sale_month table; includes high-performance streaming Excel export."
  },
  {
    id: 28,
    module: "Sales & Analytics",
    reportName: "AGG Sale Day (Daily Item x Store Sales)",
    route: "/api/agg-sale-day (Integrated in Daily Views)",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (agg_sale_day, items, branch_master)",
    apiEndpoint: "GET /api/agg-sale-day",
    description: "Daily transactional sales aggregations per item and store branch, supplying data for daily stock & margin analytics.",
    notes: "Connected to live agg_sale_day table; powers Daily Stock & Sale and Daily Margin reports."
  },
  {
    id: 29,
    module: "Sales & Analytics",
    reportName: "Local vs Import - Department Wise Sale Comparison",
    route: "/sales/local-imp-dept-wise",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/sales/data/deptSaleComparisonData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Same Month Last Year (SMLY) vs Current Year Month (CYM) sales comparison broken down by retail merchandise departments.",
    notes: "UI fully implemented with YoY growth %, value variance, and department filters."
  },
  {
    id: 30,
    module: "Sales & Analytics",
    reportName: "Local vs Import - Sub-Category Wise Sale Comparison",
    route: "/sales/local-imp-subcat-wise",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/sales/data/subcatSaleComparisonData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "SMLY vs CYM sales performance comparison drilldown by subcategory for both Local and Imported products.",
    notes: "UI fully implemented with variance metrics and category filtering."
  },
  {
    id: 31,
    module: "Sales & Analytics",
    reportName: "Local vs Import - Vendor Wise Sale Comparison",
    route: "/sales/local-imp-vendor-wise",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/sales/data/vendorSaleComparisonData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Vendor-level sales comparison between Same Month Last Year and Current Year Month.",
    notes: "UI fully implemented with vendor search, YoY variance badges, and export."
  },
  {
    id: 32,
    module: "Target & Achievement",
    reportName: "Store Targets & Achievement Management",
    route: "/target-achievement/store-targets",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (store_targets) + Logic ERP (store_achievements)",
    apiEndpoint: "GET /api/reports/store-targets, GET /api/reports/store-target-vs-ach-data, POST /api/reports/store-achievements/sync",
    description: "Store target setting, Excel upload, automated Logic ERP actual sales sync, achievement %, and variance tracking.",
    notes: "Live synchronization active with Logic ERP; interactive UI with upload modal and live sync triggers."
  },
  {
    id: 33,
    module: "Target & Achievement",
    reportName: "Day Wise Store Sale Report",
    route: "/target-achievement/day-wise-store-sale",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db (store_achievements, agg_sale_day)",
    apiEndpoint: "GET /api/reports/day-wise-store-sale, POST /api/reports/day-wise-store-sale/sync",
    description: "Day-wise retail store sales, MTD sales accumulation, target run-rate, and daily achievement progress.",
    notes: "Connected to live reporting DB store sales data; supports store selection and date range."
  },
  {
    id: 34,
    module: "Target & Achievement",
    reportName: "Department Target vs Achievement",
    route: "/target-achievement/department",
    uiStatus: "Done",
    liveDataStatus: "Partial",
    dataSource: "reporting_db (store_targets, agg_sale_month)",
    apiEndpoint: "GET /api/reports/target-achievement",
    description: "Departmental sales targets vs actual realized revenue and target completion percentage.",
    notes: "Backend service active; connected to reporting DB target achievement controller."
  },
  {
    id: 35,
    module: "Target & Achievement",
    reportName: "Subcategory Target vs Achievement",
    route: "/target-achievement/subcategory",
    uiStatus: "Done",
    liveDataStatus: "Pending (Mock Data)",
    dataSource: "frontend/src/features/targetAchievement/data/subcategoryTargetData.ts",
    apiEndpoint: "Pending backend pipeline implementation",
    description: "Subcategory level target vs achievement tracking for Local departments with variance calculations.",
    notes: "UI fully implemented with AG Grid and achievement status badges."
  },
  {
    id: 36,
    module: "System & Operations",
    reportName: "Ingestion Engine & Sync Center",
    route: "/stock/ingestion",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "reporting_db + FTP + Local File System",
    apiEndpoint: "POST /api/stock/upload, POST /api/stock/import-local, POST /api/stock/sync-ftp",
    description: "Automated ingestion pipeline supporting FTP server synchronization, drag-and-drop CSV/Excel uploads, and batch processing status.",
    notes: "Fully operational with multi-format support, chunked database insertions, and real-time progress tracking."
  },
  {
    id: 37,
    module: "System & Operations",
    reportName: "API Catalog & Developer Documentation",
    route: "/api-docs",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "Backend API Router & Database Schemas",
    apiEndpoint: "GET /api/api-catalog/modules, GET /api/api-catalog/endpoints",
    description: "Comprehensive interactive API catalog with query parameter documentation, payload specifications, and live endpoint testing.",
    notes: "UI fully functional; documents all live endpoints across reporting, stock, targets, and aggregations."
  },
  {
    id: 38,
    module: "System & Operations",
    reportName: "External Server Connectivity Monitor",
    route: "/settings",
    uiStatus: "Done",
    liveDataStatus: "Done",
    dataSource: "External MSSQL Server (20.235.75.118:1433) & reporting_db",
    apiEndpoint: "GET /api/external-server/status, GET /api/external-server/test-connection",
    description: "Real-time health check, latency diagnostics, and connection verification for external Logic ERP and M99_Master database servers.",
    notes: "Live connectivity check verifies database reachability, response latency, and credential validity."
  }
];

async function generateReportsTrackerExcel() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Reporting App Audit System";
  workbook.lastModifiedBy = "Reporting App Audit System";
  workbook.created = new Date();
  workbook.modified = new Date();

  // Colors
  const NAVY_HEADER_FILL = "1F4E78";
  const NAVY_ACCENT = "2F5597";
  const GREEN_BADGE_FILL = "E2EFDA";
  const GREEN_BADGE_TEXT = "276A3C";
  const ORANGE_BADGE_FILL = "FFF2CC";
  const ORANGE_BADGE_TEXT = "8C6B00";
  const BLUE_BADGE_FILL = "D9E1F2";
  const BLUE_BADGE_TEXT = "1F4E78";
  const RED_BADGE_FILL = "FCE4D6";
  const RED_BADGE_TEXT = "C00000";
  const ZEBRA_LIGHT_FILL = "F9FBFD";
  const BORDER_COLOR = "D9D9D9";

  // =========================================================================
  // SHEET 1: MATCHED CLIENT REPORT INDEX (1-to-1 Match with User's Request)
  // =========================================================================
  const wsMatched = workbook.addWorksheet("Client Index Matched Status", {
    views: [{ state: "frozen", ySplit: 7 }]
  });

  wsMatched.mergeCells("A1:J1");
  const mTitle = wsMatched.getCell("A1");
  mTitle.value = "REPORT INDEX FORMAT - APPLICATION IMPLEMENTATION AUDIT & STATUS";
  mTitle.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FFFFFF" } };
  mTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEADER_FILL } };
  mTitle.alignment = { horizontal: "center", vertical: "middle" };
  wsMatched.getRow(1).height = 34;

  wsMatched.mergeCells("A2:J2");
  const mSub = wsMatched.getCell("A2");
  mSub.value = "1-to-1 Mapping Against Client Report Index: Comparing Listed UI Marks vs. Actual App UI & Live DB Integration";
  mSub.font = { name: "Calibri", size: 11, italic: true, color: { argb: "FFFFFF" } };
  mSub.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_ACCENT } };
  mSub.alignment = { horizontal: "center", vertical: "middle" };
  wsMatched.getRow(2).height = 22;

  wsMatched.mergeCells("A3:J3");
  const mTime = wsMatched.getCell("A3");
  mTime.value = `Audit Timestamp: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} | Total Client Reports: 33`;
  mTime.font = { name: "Calibri", size: 9, italic: true, color: { argb: "595959" } };
  mTime.alignment = { horizontal: "center", vertical: "middle" };
  wsMatched.getRow(3).height = 18;

  // KPI summary bar
  const totalClientReports = matchedReportsData.length;
  const userDoneCount = matchedReportsData.filter(r => r.userUiStatus.toLowerCase() === "done").length;
  const actualAppUiDone = matchedReportsData.filter(r => r.appUiStatus === "Done").length;
  const actualAppLiveDone = matchedReportsData.filter(r => r.appLiveDataStatus === "Done").length;

  wsMatched.mergeCells("A4:B5");
  const mkpi1 = wsMatched.getCell("A4");
  mkpi1.value = `Client Reports Listed\n${totalClientReports} Reports`;
  mkpi1.font = { name: "Calibri", size: 11, bold: true, color: { argb: "1F4E78" } };
  mkpi1.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  mkpi1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "EAEEF3" } };

  wsMatched.mergeCells("C4:D5");
  const mkpi2 = wsMatched.getCell("C4");
  mkpi2.value = `Client Sheet UI Mark\n${userDoneCount} Marked "done" (21%)`;
  mkpi2.font = { name: "Calibri", size: 11, bold: true, color: { argb: "595959" } };
  mkpi2.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  mkpi2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "F2F2F2" } };

  wsMatched.mergeCells("E4:G5");
  const mkpi3 = wsMatched.getCell("E4");
  mkpi3.value = `Actual App UI Completed\n${actualAppUiDone} / ${totalClientReports} Done (${Math.round((actualAppUiDone / totalClientReports) * 100)}%)`;
  mkpi3.font = { name: "Calibri", size: 11, bold: true, color: { argb: GREEN_BADGE_TEXT } };
  mkpi3.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  mkpi3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_BADGE_FILL } };

  wsMatched.mergeCells("H4:J5");
  const mkpi4 = wsMatched.getCell("H4");
  mkpi4.value = `Live Data Implemented\n${actualAppLiveDone} Done (${Math.round((actualAppLiveDone / totalClientReports) * 100)}%) | 1 Partial`;
  mkpi4.font = { name: "Calibri", size: 11, bold: true, color: { argb: "1F4E78" } };
  mkpi4.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  mkpi4.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BLUE_BADGE_FILL } };

  wsMatched.getRow(6).height = 10;

  const matchedCols = [
    { header: "Index #", width: 9, align: "center" },
    { header: "Report Index Format (User Title)", width: 42, align: "left" },
    { header: "Remarks", width: 26, align: "left" },
    { header: "Client UI Mark", width: 14, align: "center" },
    { header: "Actual App UI Status", width: 18, align: "center" },
    { header: "Live Data Status", width: 22, align: "center" },
    { header: "Matched Application Feature", width: 34, align: "left" },
    { header: "Application Route / Path", width: 32, align: "left" },
    { header: "Data Source / Database", width: 36, align: "left" },
    { header: "Implementation & Audit Notes", width: 44, align: "left" }
  ];

  const mHeaderRow = wsMatched.getRow(7);
  mHeaderRow.height = 28;
  matchedCols.forEach((col, idx) => {
    const cell = mHeaderRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEADER_FILL } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "medium", color: { argb: "000000" } },
      bottom: { style: "medium", color: { argb: "000000" } },
      left: { style: "thin", color: { argb: "FFFFFF" } },
      right: { style: "thin", color: { argb: "FFFFFF" } }
    };
    wsMatched.getColumn(idx + 1).width = col.width;
  });

  matchedReportsData.forEach((item, index) => {
    const rowNum = 8 + index;
    const row = wsMatched.getRow(rowNum);
    row.height = 36;
    const isZebra = index % 2 === 1;

    row.getCell(1).value = item.indexNo;
    row.getCell(2).value = item.userReportName;
    row.getCell(3).value = item.userRemarks;
    row.getCell(4).value = item.userUiStatus || "-";
    row.getCell(5).value = item.appUiStatus;
    row.getCell(6).value = item.appLiveDataStatus;
    row.getCell(7).value = item.appReportName;
    row.getCell(8).value = item.appRoute;
    row.getCell(9).value = item.dataSource;
    row.getCell(10).value = item.notes;

    for (let c = 1; c <= 10; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = {
        horizontal: (matchedCols[c - 1].align as any) || "left",
        vertical: "middle",
        wrapText: true
      };
      cell.border = {
        top: { style: "thin", color: { argb: BORDER_COLOR } },
        bottom: { style: "thin", color: { argb: BORDER_COLOR } },
        left: { style: "thin", color: { argb: BORDER_COLOR } },
        right: { style: "thin", color: { argb: BORDER_COLOR } }
      };
      if (isZebra) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA_LIGHT_FILL } };
      }
    }

    // Bold title
    row.getCell(2).font = { name: "Calibri", size: 10, bold: true };

    // Format User UI Mark
    const uUiCell = row.getCell(4);
    if (item.userUiStatus.toLowerCase() === "done") {
      uUiCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "1F4E78" } };
    }

    // Format App UI Badge
    const aUiCell = row.getCell(5);
    if (item.appUiStatus === "Done") {
      aUiCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_BADGE_FILL } };
      aUiCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: GREEN_BADGE_TEXT } };
    } else {
      aUiCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: RED_BADGE_FILL } };
      aUiCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: RED_BADGE_TEXT } };
    }

    // Format Live Data Badge
    const liveCell = row.getCell(6);
    if (item.appLiveDataStatus === "Done") {
      liveCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_BADGE_FILL } };
      liveCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: GREEN_BADGE_TEXT } };
    } else if (item.appLiveDataStatus === "Partial") {
      liveCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BLUE_BADGE_FILL } };
      liveCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: BLUE_BADGE_TEXT } };
    } else if (item.appLiveDataStatus === "Pending (Mock Data)") {
      liveCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ORANGE_BADGE_FILL } };
      liveCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: ORANGE_BADGE_TEXT } };
    } else {
      liveCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: RED_BADGE_FILL } };
      liveCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: RED_BADGE_TEXT } };
    }
  });

  wsMatched.autoFilter = {
    from: { row: 7, column: 1 },
    to: { row: 7 + matchedReportsData.length, column: 10 }
  };

  // =========================================================================
  // SHEET 2: ALL APPLICATION REPORTS INVENTORY (38 Reports)
  // =========================================================================
  const wsReports = workbook.addWorksheet("All App Reports Tracker", {
    views: [{ state: "frozen", ySplit: 7 }]
  });

  wsReports.mergeCells("A1:J1");
  const titleCell = wsReports.getCell("A1");
  titleCell.value = "REPORTING APPLICATION - COMPLETE REPORTS INVENTORY & STATUS TRACKER";
  titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEADER_FILL } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  wsReports.getRow(1).height = 34;

  wsReports.mergeCells("A2:J2");
  const subtitleCell = wsReports.getCell("A2");
  subtitleCell.value = "Comprehensive Audit of User Interface (UI) Completion vs. Live Database Integration Status";
  subtitleCell.font = { name: "Calibri", size: 11, italic: true, color: { argb: "FFFFFF" } };
  subtitleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_ACCENT } };
  subtitleCell.alignment = { horizontal: "center", vertical: "middle" };
  wsReports.getRow(2).height = 22;

  wsReports.mergeCells("A3:J3");
  const timestampCell = wsReports.getCell("A3");
  timestampCell.value = `Report Generated On: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} | System Version: 2.4.0 (Enterprise Reporting)`;
  timestampCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "595959" } };
  timestampCell.alignment = { horizontal: "center", vertical: "middle" };
  wsReports.getRow(3).height = 18;

  const totalReports = reportsData.length;
  const uiDoneCount = reportsData.filter(r => r.uiStatus === "Done").length;
  const liveDoneCount = reportsData.filter(r => r.liveDataStatus === "Done").length;
  const livePartialCount = reportsData.filter(r => r.liveDataStatus === "Partial").length;
  const livePendingCount = reportsData.filter(r => r.liveDataStatus === "Pending (Mock Data)").length;

  wsReports.mergeCells("A4:B5");
  const kpi1 = wsReports.getCell("A4");
  kpi1.value = `Total Reports / Modules\n${totalReports}`;
  kpi1.font = { name: "Calibri", size: 12, bold: true, color: { argb: "1F4E78" } };
  kpi1.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  kpi1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "EAEEF3" } };

  wsReports.mergeCells("C4:D5");
  const kpi2 = wsReports.getCell("C4");
  kpi2.value = `UI Completed\n${uiDoneCount} / ${totalReports} (100%) - ALL DONE`;
  kpi2.font = { name: "Calibri", size: 12, bold: true, color: { argb: GREEN_BADGE_TEXT } };
  kpi2.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  kpi2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_BADGE_FILL } };

  wsReports.mergeCells("E4:G5");
  const kpi3 = wsReports.getCell("E4");
  kpi3.value = `Live Data Implemented\n${liveDoneCount} Done (${Math.round((liveDoneCount / totalReports) * 100)}%) | ${livePartialCount} Partial`;
  kpi3.font = { name: "Calibri", size: 12, bold: true, color: { argb: "1F4E78" } };
  kpi3.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  kpi3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "D9E1F2" } };

  wsReports.mergeCells("H4:J5");
  const kpi4 = wsReports.getCell("H4");
  kpi4.value = `Live Data Pending (Mock Data)\n${livePendingCount} Reports (${Math.round((livePendingCount / totalReports) * 100)}%)`;
  kpi4.font = { name: "Calibri", size: 12, bold: true, color: { argb: ORANGE_BADGE_TEXT } };
  kpi4.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  kpi4.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ORANGE_BADGE_FILL } };

  wsReports.getRow(6).height = 10;

  const columns = [
    { key: "id", header: "S.No", width: 8, align: "center" },
    { key: "module", header: "Module / Category", width: 22, align: "left" },
    { key: "reportName", header: "Report Display Name", width: 34, align: "left" },
    { key: "route", header: "Frontend Route / Path", width: 28, align: "left" },
    { key: "uiStatus", header: "UI Status", width: 14, align: "center" },
    { key: "liveDataStatus", header: "Live Data Status", width: 22, align: "center" },
    { key: "dataSource", header: "Primary Data Source / Tables", width: 34, align: "left" },
    { key: "apiEndpoint", header: "API Endpoint", width: 32, align: "left" },
    { key: "description", header: "Description & Capabilities", width: 44, align: "left" },
    { key: "notes", header: "Implementation & Technical Notes", width: 38, align: "left" }
  ];

  const headerRow = wsReports.getRow(7);
  headerRow.height = 28;

  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEADER_FILL } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "medium", color: { argb: "000000" } },
      bottom: { style: "medium", color: { argb: "000000" } },
      left: { style: "thin", color: { argb: "FFFFFF" } },
      right: { style: "thin", color: { argb: "FFFFFF" } }
    };
    wsReports.getColumn(idx + 1).width = col.width;
  });

  reportsData.forEach((item, index) => {
    const rowNum = 8 + index;
    const row = wsReports.getRow(rowNum);
    row.height = 36;
    const isZebra = index % 2 === 1;

    row.getCell(1).value = item.id;
    row.getCell(2).value = item.module;
    row.getCell(3).value = item.reportName;
    row.getCell(4).value = item.route;
    row.getCell(5).value = item.uiStatus;
    row.getCell(6).value = item.liveDataStatus;
    row.getCell(7).value = item.dataSource;
    row.getCell(8).value = item.apiEndpoint;
    row.getCell(9).value = item.description;
    row.getCell(10).value = item.notes;

    for (let colIdx = 1; colIdx <= 10; colIdx++) {
      const cell = row.getCell(colIdx);
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = {
        horizontal: (columns[colIdx - 1].align as any) || "left",
        vertical: "middle",
        wrapText: true
      };
      cell.border = {
        top: { style: "thin", color: { argb: BORDER_COLOR } },
        bottom: { style: "thin", color: { argb: BORDER_COLOR } },
        left: { style: "thin", color: { argb: BORDER_COLOR } },
        right: { style: "thin", color: { argb: BORDER_COLOR } }
      };

      if (isZebra) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA_LIGHT_FILL } };
      }
    }

    row.getCell(3).font = { name: "Calibri", size: 10, bold: true };

    const uiCell = row.getCell(5);
    if (item.uiStatus === "Done") {
      uiCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_BADGE_FILL } };
      uiCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: GREEN_BADGE_TEXT } };
    }

    const liveCell = row.getCell(6);
    if (item.liveDataStatus === "Done") {
      liveCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN_BADGE_FILL } };
      liveCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: GREEN_BADGE_TEXT } };
    } else if (item.liveDataStatus === "Partial") {
      liveCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BLUE_BADGE_FILL } };
      liveCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: BLUE_BADGE_TEXT } };
    } else {
      liveCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ORANGE_BADGE_FILL } };
      liveCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: ORANGE_BADGE_TEXT } };
    }
  });

  wsReports.autoFilter = {
    from: { row: 7, column: 1 },
    to: { row: 7 + reportsData.length, column: 10 }
  };

  // =========================================================================
  // SHEET 3: MODULE-WISE EXECUTIVE SUMMARY
  // =========================================================================
  const wsSummary = workbook.addWorksheet("Module Executive Summary");

  wsSummary.mergeCells("A1:G1");
  const sumTitle = wsSummary.getCell("A1");
  sumTitle.value = "EXECUTIVE SUMMARY BY REPORT MODULE";
  sumTitle.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FFFFFF" } };
  sumTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEADER_FILL } };
  sumTitle.alignment = { horizontal: "center", vertical: "middle" };
  wsSummary.getRow(1).height = 30;

  const moduleMap = new Map<string, { total: number; uiDone: number; liveDone: number; livePartial: number; livePending: number }>();
  reportsData.forEach(r => {
    if (!moduleMap.has(r.module)) {
      moduleMap.set(r.module, { total: 0, uiDone: 0, liveDone: 0, livePartial: 0, livePending: 0 });
    }
    const stat = moduleMap.get(r.module)!;
    stat.total++;
    if (r.uiStatus === "Done") stat.uiDone++;
    if (r.liveDataStatus === "Done") stat.liveDone++;
    if (r.liveDataStatus === "Partial") stat.livePartial++;
    if (r.liveDataStatus === "Pending (Mock Data)") stat.livePending++;
  });

  const sumHeaders = [
    { header: "Module / Category", width: 28 },
    { header: "Total Reports", width: 16 },
    { header: "UI Completed", width: 16 },
    { header: "UI Done %", width: 14 },
    { header: "Live Data Implemented", width: 22 },
    { header: "Live Data %", width: 14 },
    { header: "Live Pending (Mock)", width: 20 }
  ];

  const sumHeaderRow = wsSummary.getRow(3);
  sumHeaderRow.height = 26;
  sumHeaders.forEach((sh, idx) => {
    const c = sumHeaderRow.getCell(idx + 1);
    c.value = sh.header;
    c.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_ACCENT } };
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = {
      top: { style: "medium", color: { argb: "000000" } },
      bottom: { style: "medium", color: { argb: "000000" } }
    };
    wsSummary.getColumn(idx + 1).width = sh.width;
  });

  let sumRowIdx = 4;
  moduleMap.forEach((val, modName) => {
    const r = wsSummary.getRow(sumRowIdx);
    r.height = 24;
    r.getCell(1).value = modName;
    r.getCell(1).font = { name: "Calibri", size: 11, bold: true };
    r.getCell(2).value = val.total;
    r.getCell(3).value = val.uiDone;
    r.getCell(4).value = `${Math.round((val.uiDone / val.total) * 100)}%`;
    r.getCell(5).value = val.liveDone + (val.livePartial > 0 ? ` (+${val.livePartial} Part)` : "");
    r.getCell(6).value = `${Math.round((val.liveDone / val.total) * 100)}%`;
    r.getCell(7).value = val.livePending;

    for (let c = 1; c <= 7; c++) {
      const cell = r.getCell(c);
      cell.alignment = { horizontal: c === 1 ? "left" : "center", vertical: "middle" };
      cell.border = {
        top: { style: "thin", color: { argb: BORDER_COLOR } },
        bottom: { style: "thin", color: { argb: BORDER_COLOR } },
        left: { style: "thin", color: { argb: BORDER_COLOR } },
        right: { style: "thin", color: { argb: BORDER_COLOR } }
      };
    }
    sumRowIdx++;
  });

  const totalSumRow = wsSummary.getRow(sumRowIdx);
  totalSumRow.height = 28;
  totalSumRow.getCell(1).value = "TOTAL / OVERALL APPLICATION";
  totalSumRow.getCell(1).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFF" } };
  totalSumRow.getCell(2).value = totalReports;
  totalSumRow.getCell(3).value = uiDoneCount;
  totalSumRow.getCell(4).value = "100%";
  totalSumRow.getCell(5).value = `${liveDoneCount} Done (+${livePartialCount} Part)`;
  totalSumRow.getCell(6).value = `${Math.round((liveDoneCount / totalReports) * 100)}%`;
  totalSumRow.getCell(7).value = livePendingCount;

  for (let c = 1; c <= 7; c++) {
    const cell = totalSumRow.getCell(c);
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEADER_FILL } };
    cell.alignment = { horizontal: c === 1 ? "left" : "center", vertical: "middle" };
    cell.border = {
      top: { style: "medium", color: { argb: "000000" } },
      bottom: { style: "medium", color: { argb: "000000" } }
    };
  }

  // =========================================================================
  // SHEET 4: LIVE DATA ARCHITECTURE & INTEGRATION MAP
  // =========================================================================
  const wsArch = workbook.addWorksheet("Live Data Architecture");

  wsArch.mergeCells("A1:E1");
  const archTitle = wsArch.getCell("A1");
  archTitle.value = "LIVE DATA ARCHITECTURE & DATABASE INTEGRATION MATRIX";
  archTitle.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FFFFFF" } };
  archTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEADER_FILL } };
  archTitle.alignment = { horizontal: "center", vertical: "middle" };
  wsArch.getRow(1).height = 30;

  const archHeaders = [
    { header: "Component / Pipeline", width: 30 },
    { header: "Source Database & Server", width: 32 },
    { header: "Target Reporting Table", width: 30 },
    { header: "Sync Frequency & Strategy", width: 28 },
    { header: "Connected Live Reports", width: 40 }
  ];

  const archHeaderRow = wsArch.getRow(3);
  archHeaderRow.height = 26;
  archHeaders.forEach((ah, idx) => {
    const c = archHeaderRow.getCell(idx + 1);
    c.value = ah.header;
    c.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_ACCENT } };
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = {
      top: { style: "medium", color: { argb: "000000" } },
      bottom: { style: "medium", color: { argb: "000000" } }
    };
    wsArch.getColumn(idx + 1).width = ah.width;
  });

  const archData = [
    {
      comp: "Closing Stock Integration",
      source: "M99_Master.dbo.Closing_Stock (External 20.235.75.118)",
      target: "reporting_db.dbo.closing_stock",
      freq: "Automated Daily Cron + Manual On-Demand API",
      reports: "Day Wise Opening Stock & Sale Report (/stock/day-wise-stock-sale), Stock Ingestion"
    },
    {
      comp: "Warehouse Inventory (90-Day)",
      source: "M99_Master.dbo.DailyWarehouseInventory + LOGICDBS99.dbo.Lot_Mst",
      target: "reporting_db.dbo.daily_warehouse_inventory",
      freq: "Daily at 05:00 AM + Auto 90-day rolling purge",
      reports: "Warehouse Inventory Report, Central WH Valuation (/stock/warehouse-inventory)"
    },
    {
      comp: "Store Targets vs Achievement",
      source: "LOGICDBS99 (Live Sales Data) + reporting_db",
      target: "reporting_db.dbo.store_achievements, store_targets",
      freq: "Incremental sync + On-demand refresh button",
      reports: "Store Targets & Achievement (/target-achievement/store-targets), Day Wise Store Sale"
    },
    {
      comp: "Daily Sales Aggregation (AGG_SALE_DAY)",
      source: "LOGICDBS99 Transactional Sales -> reporting_db",
      target: "reporting_db.dbo.agg_sale_day",
      freq: "Automated Daily ETL Pipeline",
      reports: "Daily Stock & Sale, Daily Margin Report, Daily Import vs Local Cont%"
    },
    {
      comp: "Monthly Sales Aggregation (AGG_SALE_MONTH)",
      source: "LOGICDBS99 Monthly Invoices -> reporting_db",
      target: "reporting_db.dbo.agg_sale_month",
      freq: "Monthly Ingestion + Scheduled Sync",
      reports: "AGG Sale Month (/reports/agg-sale-month), Item Margin Comparison"
    },
    {
      comp: "Master Data Synchronization",
      source: "LOGICDBS99.dbo.Branch_Mst, Item_Mst",
      target: "reporting_db.dbo.branch_master, dbo.items",
      freq: "Automated Daily Master Ingestion",
      reports: "Branch Master (/stock/branch-master), Executive Dashboard, All Reports"
    }
  ];

  archData.forEach((ad, idx) => {
    const r = wsArch.getRow(4 + idx);
    r.height = 30;
    r.getCell(1).value = ad.comp;
    r.getCell(1).font = { name: "Calibri", size: 10, bold: true };
    r.getCell(2).value = ad.source;
    r.getCell(3).value = ad.target;
    r.getCell(4).value = ad.freq;
    r.getCell(5).value = ad.reports;

    for (let c = 1; c <= 5; c++) {
      const cell = r.getCell(c);
      cell.font = { name: "Calibri", size: 10 };
      if (c === 1) cell.font = { name: "Calibri", size: 10, bold: true };
      cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: BORDER_COLOR } },
        bottom: { style: "thin", color: { argb: BORDER_COLOR } },
        left: { style: "thin", color: { argb: BORDER_COLOR } },
        right: { style: "thin", color: { argb: BORDER_COLOR } }
      };
    }
  });

  const primaryFilePath = path.resolve(process.cwd(), "Reports_Status_Tracker_Live_vs_UI.xlsx");
  const artifactDir = "/Users/himanshu/.gemini/antigravity/brain/935b8f48-ee47-4ace-9fa2-4f9db8942658";
  const artifactFilePath = path.join(artifactDir, "Reports_Status_Tracker_Live_vs_UI.xlsx");

  await workbook.xlsx.writeFile(primaryFilePath);
  console.log(`Excel file successfully created at: ${primaryFilePath}`);

  if (fs.existsSync(artifactDir)) {
    fs.copyFileSync(primaryFilePath, artifactFilePath);
    console.log(`Excel file successfully copied to artifact directory: ${artifactFilePath}`);
  }

  return { primaryFilePath, artifactFilePath, totalClientReports, actualAppUiDone, actualAppLiveDone };
}

generateReportsTrackerExcel()
  .then(res => console.log("Result:", res))
  .catch(err => {
    console.error("Error generating Excel:", err);
    process.exit(1);
  });
