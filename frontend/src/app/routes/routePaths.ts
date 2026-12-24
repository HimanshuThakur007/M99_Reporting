export const ROUTES = {
  LOGIN: "/",
  DASHBOARD: "/dashboard",
  // Stock direct routes
  STOCK: "/stock",
  STOCK_LEDGER: "/stock/ledger",
  BRANCH_MASTER: "/stock/branch-master",
  ORACLE_ITEM_MASTER: "/stock/oracle-item-master",
  SCHEME_REPORT: "/stock/scheme-report",
  MONTHLY_SALE: "/stock/monthly-sale",
  BRANCH_DAY_DATE_SALE: "/stock/branch-day-date-sale",
  DAY_WISE_STOCK_SALE: "/stock/day-wise-stock-sale",
  ITEM_WISE_MARGIN_COMPARISON: "/stock/margin-comparison",
  IMPORT_LOCAL_SALE_STOCK: "/stock/import-local-sale-stock",
  DAILY_IMPORT_LOCAL_SALE_CONT: "/stock/daily-import-local-sale-cont",
  HOLDING_INVENTORY_PO: "/stock/holding-inventory-pending-po",
  BRANCH_WISE_CONSOLIDATED_STOCK: "/stock/branch-wise-consolidated",
  BRANCH_MONTHLY_SALE: "/stock/branch-monthly-sale",
  BRANCH_CLOSING_STOCK: "/stock/branch-closing-stock",
  DEPARTMENT_CLOSING_STOCK: "/stock/department-closing-stock",
  SUBCATEGORY_CLOSING_STOCK: "/stock/subcategory-closing-stock",
  SCHEME_CLOSING_STOCK: "/stock/scheme-closing-stock",
  MONTHLY_DCSI_ASON: "/stock/monthly-dcsi-ason",
  PO_TRACKING: "/stock/po-tracking",
  WH_TO_STORES_PENDING_STO_ITEM_WISE: "/stock/wh-to-stores-pending-sto-item-wise",
  LAST_GRN: "/stock/last-grn",
  PURCHASE_GRN_SUMMARY: "/stock/purchase-grn-summary",
  NEW_LAUNCH_ITEM_PERFORMANCE: "/stock/new-launch-item-performance",
  SUPPLIER_PERFORMANCE: "/stock/supplier-performance",
  OTP_FORMAT_LOCAL: "/stock/otp-format-local",
  OTB_FORMAT_LOCAL: "/stock/otb-format-local",
  INGESTION: "/stock/ingestion",

  // Margin direct routes
  DAILY_MARGIN: "/margin/daily-margin",
  MONTHLY_VENDOR_MARGIN: "/margin/monthly-vendor-margin",
  DEPT_MARGIN_GROWTH_MONTHLY: "/margin/dept-monthly-growth",
  DEPT_MARGIN_GROWTH_YEARLY: "/margin/dept-yearly-growth",

  // Price Range direct routes
  PRICE_RANGE: "/price-range",
  PRICE_RANGE_ITEM_DETAILS: "/price-range/item-details",
  PRICE_RANGE_SUBCAT_SUMMARY: "/price-range/subcategory-summary",
  PRICE_RANGE_DEPT_SUMMARY: "/price-range/department-summary",

  // Sales direct routes (Local - All Vendor & Sub Category Wise Sale Value)
  LOCAL_IMP_DEPT_WISE_SALE: "/sales/local-imp-dept-wise",
  LOCAL_IMP_SUBCAT_WISE_SALE: "/sales/local-imp-subcat-wise",
  LOCAL_IMP_VENDOR_WISE_SALE: "/sales/local-imp-vendor-wise",
  VENDOR_SUBCAT_SALE: "/sales/vendor-subcat-sale",

  // Target Achievement direct routes
  TARGET_ACHIEVEMENT: "/target-achievement",
  TARGET_DEPARTMENT: "/target-achievement/department",
  TARGET_SUBCATEGORY: "/target-achievement/subcategory",
  TARGET_STORE_SALE: "/target-achievement/day-wise-store-sale",
  TARGET_STORE_TARGETS: "/target-achievement/store-targets",
  // AGG Sale Month
  AGG_SALE_MONTH: "/reports/agg-sale-month",

  // Settings route
  PROFILE: "/profile",
  SETTINGS: "/settings",
  DATA_SYNC: "/data-sync",

  // Admin routes
  USER_MANAGEMENT: "/admin/users",

  // API Catalog & Developer Documentation
  API_CATALOG: "/api-docs",
};
