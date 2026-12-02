import fs from 'fs';

const ROUTES = {
  LOGIN: "/",
  DASHBOARD: "/dashboard",
  STOCK: "/stock",
  STOCK_LEDGER: "/stock/ledger",
  BRANCH_MASTER: "/stock/branch-master",
  MONTHLY_SALE: "/stock/monthly-sale",
  DAY_WISE_STOCK_SALE: "/stock/day-wise-stock-sale",
  ITEM_WISE_MARGIN_COMPARISON: "/stock/margin-comparison",
  IMPORT_LOCAL_SALE_STOCK: "/stock/import-local-sale-stock",
  DAILY_IMPORT_LOCAL_SALE_CONT: "/stock/daily-import-local-sale-cont",
  HOLDING_INVENTORY_PO: "/stock/holding-inventory-pending-po",
  BRANCH_WISE_CONSOLIDATED_STOCK: "/stock/branch-wise-consolidated",
  PO_TRACKING: "/stock/po-tracking",
  WH_TO_STORES_PENDING_STO_ITEM_WISE: "/stock/wh-to-stores-pending-sto-item-wise",
  LAST_GRN: "/stock/last-grn",
  PURCHASE_GRN_SUMMARY: "/stock/purchase-grn-summary",
  NEW_LAUNCH_ITEM_PERFORMANCE: "/stock/new-launch-item-performance",
  SUPPLIER_PERFORMANCE: "/stock/supplier-performance",
  OTP_FORMAT_LOCAL: "/stock/otp-format-local",
  OTB_FORMAT_LOCAL: "/stock/otb-format-local",
  INGESTION: "/stock/ingestion",
  DAILY_MARGIN: "/margin/daily-margin",
  MONTHLY_VENDOR_MARGIN: "/margin/monthly-vendor-margin",
  DEPT_MARGIN_GROWTH_MONTHLY: "/margin/dept-monthly-growth",
  DEPT_MARGIN_GROWTH_YEARLY: "/margin/dept-yearly-growth",
  PRICE_RANGE: "/price-range",
  PRICE_RANGE_ITEM_DETAILS: "/price-range/item-details",
  PRICE_RANGE_SUBCAT_SUMMARY: "/price-range/subcategory-summary",
  PRICE_RANGE_DEPT_SUMMARY: "/price-range/department-summary",
  LOCAL_IMP_DEPT_WISE_SALE: "/sales/local-imp-dept-wise",
  LOCAL_IMP_SUBCAT_WISE_SALE: "/sales/local-imp-subcat-wise",
  LOCAL_IMP_VENDOR_WISE_SALE: "/sales/local-imp-vendor-wise",
  TARGET_ACHIEVEMENT: "/target-achievement",
  TARGET_DEPARTMENT: "/target-achievement/department",
  TARGET_SUBCATEGORY: "/target-achievement/subcategory",
  TARGET_STORE_SALE: "/target-achievement/day-wise-store-sale",
  TARGET_STORE_TARGETS: "/target-achievement/store-targets",
  AGG_SALE_MONTH: "/reports/agg-sale-month",
  SETTINGS: "/settings",
  API_CATALOG: "/api-docs",
};

interface ReportCheck {
  no: number;
  name: string;
  componentPath: string;
  routeKey: keyof typeof ROUTES | null;
  rawRoute?: string;
  notes?: string;
}

const reportsCheck: ReportCheck[] = [
  { no: 1, name: 'ITEM WISE DAY WISE CONSOLIDATED SALE REPORT', componentPath: 'frontend/src/features/aggSaleMonth/pages/AggSaleMonthPage.tsx', routeKey: 'AGG_SALE_MONTH', notes: 'Item x Day/Month Sales Aggregation' },
  { no: 2, name: 'BRANCH WISE DAY & DATE WISE SALE REPORT', componentPath: 'frontend/src/features/targetAchievement/pages/DayWiseStoreSalePage.tsx', routeKey: 'TARGET_STORE_SALE', notes: 'Day Wise Store Sale Report' },
  { no: 3, name: 'BRANCH WISE STOCK & SALE REPORT', componentPath: 'frontend/src/features/stock/pages/DayWiseStockSalePage.tsx', routeKey: 'DAY_WISE_STOCK_SALE', notes: 'Day Wise Opening Stock & Sale Store Wise' },
  { no: 4, name: 'DAILY IMPORT - LOCAL SALE CONT%', componentPath: 'frontend/src/features/stock/pages/DailyImportLocalSaleContPage.tsx', routeKey: 'DAILY_IMPORT_LOCAL_SALE_CONT', notes: 'Daily Import-Local Sale Cont%' },
  { no: 5, name: 'DAILY MARGIN REPORT', componentPath: 'frontend/src/features/margin/pages/DailyMarginReportPage.tsx', routeKey: 'DAILY_MARGIN', notes: 'Daily Margin Report' },
  { no: 6, name: 'DAY-WISE STOCK AND SALE REPORT STORE WISE', componentPath: 'frontend/src/features/stock/pages/DayWiseStockSalePage.tsx', routeKey: 'DAY_WISE_STOCK_SALE', notes: 'Day Wise Stock & Sale Store Wise' },
  { no: 7, name: 'ITEM WISE MONTHLY MARGIN REPORT COMPARISION', componentPath: 'frontend/src/features/stock/pages/ItemWiseMarginComparisonPage.tsx', routeKey: 'ITEM_WISE_MARGIN_COMPARISON', notes: 'Item Margin Comparison' },
  { no: 8, name: 'LOCAL- ALL VENDOR & SUB CATEGORY WISE SALE VALUE', componentPath: 'frontend/src/features/sales/pages/SubcatSaleComparisonPage.tsx', routeKey: 'LOCAL_IMP_SUBCAT_WISE_SALE', notes: 'Subcat & Vendor Sale Comparison' },
  { no: 9, name: 'LOCAL IMPORT- MTD SALE & CLOSING STK', componentPath: 'frontend/src/features/stock/pages/ImportLocalSaleStockPage.tsx', routeKey: 'IMPORT_LOCAL_SALE_STOCK', notes: 'Import/Local Sale & Stock' },
  { no: 10, name: 'LOCAL-IMPORT DEPT WISE MARGIN REPORT', componentPath: 'frontend/src/features/margin/pages/DeptMarginMonthlyGrowthPage.tsx', routeKey: 'DEPT_MARGIN_GROWTH_MONTHLY', notes: 'Dept Monthly Growth Margin' },
  { no: 11, name: 'LOCAL-IMPORT SUB-CATEGORY WISE TARGET VS. ACHIEVEMENT', componentPath: 'frontend/src/features/targetAchievement/pages/SubcategoryTargetPage.tsx', routeKey: 'TARGET_SUBCATEGORY', notes: 'Subcategory Target vs Achievement' },
  { no: 12, name: 'SUB CAT WISE HOLDING INVENTORY & PENDING PO REPORT', componentPath: 'frontend/src/features/stock/pages/HoldingInventoryPoPage.tsx', routeKey: 'HOLDING_INVENTORY_PO', notes: 'Holding Inv & Pending PO' },
  { no: 13, name: 'TARGET VS ACHIEVMENT OF MAY-2026', componentPath: 'frontend/src/features/targetAchievement/pages/StoreTargetPage.tsx', routeKey: 'TARGET_STORE_TARGETS', notes: 'Store Targets & Achievement' },
  { no: 14, name: 'VENDOR WISE MARGIN REPORT', componentPath: 'frontend/src/features/margin/pages/MonthlyVendorMarginPage.tsx', routeKey: 'MONTHLY_VENDOR_MARGIN', notes: 'Monthly Vendor Margin' },
  { no: 15, name: 'GRN REPORT HISTORY', componentPath: 'frontend/src/features/stock/pages/PurchaseGrnSummaryPage.tsx', routeKey: 'PURCHASE_GRN_SUMMARY', notes: 'Purchase GRN Summary & History' },
  { no: 16, name: 'ITEM WISE MONTH WISE SALE & STOCK', componentPath: 'frontend/src/features/aggSaleMonth/pages/AggSaleMonthPage.tsx', routeKey: 'AGG_SALE_MONTH', notes: 'AGG Sale Month' },
  { no: 17, name: 'MONTHLY SALE REPORT WITH QTY & VALUE', componentPath: 'frontend/src/features/stock/components/MonthlySaleReport.tsx', routeKey: 'MONTHLY_SALE', notes: 'Monthly Sale Report View' },
  { no: 18, name: 'NEW LAUNCH ITEM REPORT SALE PERFORMENCE', componentPath: 'frontend/src/features/stock/pages/NewLaunchItemPerformancePage.tsx', routeKey: 'NEW_LAUNCH_ITEM_PERFORMANCE', notes: 'New Launch Performance' },
  { no: 19, name: 'OTB FORMAT LOCAL', componentPath: 'frontend/src/features/stock/pages/OtpFormatLocalPage.tsx', routeKey: 'OTB_FORMAT_LOCAL', notes: 'OTB Format Local' },
  { no: 20, name: 'PO TRACKING REPORT', componentPath: 'frontend/src/features/stock/pages/PoTrackingPage.tsx', routeKey: 'PO_TRACKING', notes: 'PO Tracking' },
  { no: 21, name: 'BRANCH WISE HOURLY SALE REPORT', componentPath: '', routeKey: null, rawRoute: '/sales/hourly-sale', notes: 'Not in UI yet (Planned)' },
  { no: 22, name: 'SCHEME CAMPAIGN REPORT ITEM WISE', componentPath: '', routeKey: null, rawRoute: '/sales/scheme-campaign', notes: 'Not in UI yet (Planned)' },
  { no: 23, name: 'ITEM DIRECTORY FORMAT', componentPath: 'frontend/src/features/priceRange/pages/ItemDetailsPage.tsx', routeKey: 'PRICE_RANGE_ITEM_DETAILS', notes: 'Item Details & Directory' },
  { no: 24, name: 'PENDING GIT - WH TO STORES PENDING STO - ITEM WISE', componentPath: 'frontend/src/features/stock/pages/WhToStoresPendingStoItemWisePage.tsx', routeKey: 'WH_TO_STORES_PENDING_STO_ITEM_WISE', notes: 'WH to Stores Pending STO' },
  { no: 25, name: 'BRANCH WISE CONSOLIDATED STOCK REPORT', componentPath: 'frontend/src/features/stock/pages/BranchWiseConsolidatedStockPage.tsx', routeKey: 'BRANCH_WISE_CONSOLIDATED_STOCK', notes: 'Branch Wise Consolidated Stock' },
  { no: 26, name: 'PURCHASE (GRN) (SUMMARY) FROM DATE RANGE', componentPath: 'frontend/src/features/stock/pages/PurchaseGrnSummaryPage.tsx', routeKey: 'PURCHASE_GRN_SUMMARY', notes: 'Purchase GRN Summary' },
  { no: 27, name: 'PENDING_PO_REPORT ITEM WISE', componentPath: 'frontend/src/features/stock/pages/HoldingInventoryPoPage.tsx', routeKey: 'HOLDING_INVENTORY_PO', notes: 'Pending PO & Holding Inv' },
  { no: 28, name: 'WAREHOUSE_PACKED_ITEM WISE QTY & VALUE .', componentPath: 'frontend/src/features/stock/components/StockLedger.tsx', routeKey: 'STOCK_LEDGER', notes: 'Warehouse Inventory & Stock Ledger' },
  { no: 29, name: 'STOCK TRANSFER REPORT FROM WAREHOUSE TO STORE SUMMURY', componentPath: 'frontend/src/features/stock/pages/WhToStoresPendingStoItemWisePage.tsx', routeKey: 'WH_TO_STORES_PENDING_STO_ITEM_WISE', notes: 'WH to Stores Pending STO' },
  { no: 30, name: 'UNDER QC STOCK REPORT ITEM WISE', componentPath: 'frontend/src/features/stock/components/PoTrackingReport.tsx', routeKey: 'PO_TRACKING', notes: 'Under QC in WH Godown column' },
  { no: 31, name: 'LAST GRN DATE', componentPath: 'frontend/src/features/stock/pages/LastGrnPage.tsx', routeKey: 'LAST_GRN', notes: 'Last GRN Report' },
  { no: 32, name: 'ITEM WISE WEEKLY SALE PERFORMANCE', componentPath: 'frontend/src/features/supplierPerformance/pages/SupplierPerformancePage.tsx', routeKey: 'SUPPLIER_PERFORMANCE', notes: 'Supplier Performance' },
  { no: 33, name: 'SALE COMPARISON Y TO Y (MONTH TO MONTH) (BRANCH WISE & DEPARTMENT WISE)', componentPath: 'frontend/src/features/sales/pages/DeptSaleComparisonPage.tsx', routeKey: 'LOCAL_IMP_DEPT_WISE_SALE', notes: 'Dept Wise Sale Comparison' }
];

const menuData = fs.readFileSync('frontend/src/features/sidebarMenu/data/menuData.ts', 'utf8');
const routesIndex = fs.readFileSync('frontend/src/app/routes/index.tsx', 'utf8');

console.log('='.repeat(110));
console.log('FRONTEND AUDIT: 33-REPORT INVENTORY COMPONENT & ROUTING CHECK');
console.log('='.repeat(110));

let doneCount = 0;
let pendingCount = 0;

reportsCheck.forEach(r => {
  const fileExists = r.componentPath ? fs.existsSync(r.componentPath) : false;
  const routeVal = r.routeKey ? ROUTES[r.routeKey] : r.rawRoute;
  const routeInApp = routeVal ? (routesIndex.includes(r.routeKey ? `ROUTES.${r.routeKey}` : routeVal) || routesIndex.includes(routeVal)) : false;
  const inMenu = routeVal ? menuData.includes(routeVal) : false;
  
  let status = 'PENDING (NOT BUILT)';
  if (fileExists && routeInApp) {
    status = 'DONE (UI Complete)';
    doneCount++;
  } else {
    pendingCount++;
  }

  const num = r.no.toString().padStart(2, '0');
  const name = r.name.padEnd(42, ' ').substring(0, 42);
  const route = (routeVal || 'None').padEnd(32, ' ').substring(0, 32);
  const comp = fileExists ? 'YES' : 'NO ';
  const routed = routeInApp ? 'YES' : 'NO ';
  const menu = inMenu ? 'YES' : 'NO ';
  
  console.log(`[#${num}] ${name} | Route: ${route} | UI: ${status.padEnd(19)} | Comp: ${comp} | Routed: ${routed} | Menu: ${menu}`);
});

console.log('='.repeat(110));
console.log(`TOTAL AUDIT RESULT: ${doneCount} DONE | ${pendingCount} PENDING OUT OF 33 REPORTS`);
console.log('='.repeat(110));
