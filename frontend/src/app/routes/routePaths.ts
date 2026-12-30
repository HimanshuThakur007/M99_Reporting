export const ROUTES = {
  LOGIN: "/",
  DASHBOARD: "/dashboard",
  // Stock & Inventory direct routes
  STOCK: "/stock",
  STOCK_LEDGER: "/stock/ledger",
  HOLDING_INVENTORY_PO: "/stock/holding-inventory-pending-po",
  BRANCH_WISE_CONSOLIDATED_STOCK: "/stock/branch-wise-consolidated",
  BRANCH_CLOSING_STOCK: "/stock/branch-closing-stock",
  DEPARTMENT_CLOSING_STOCK: "/stock/department-closing-stock",
  SUBCATEGORY_CLOSING_STOCK: "/stock/subcategory-closing-stock",
  SCHEME_CLOSING_STOCK: "/stock/scheme-closing-stock",
  WH_TO_STORES_PENDING_STO_ITEM_WISE: "/stock/wh-to-stores-pending-sto-item-wise",

  // Combined Stock & Sales direct routes
  DAY_WISE_STOCK_SALE: "/stock-sales/day-wise-stock-sale",
  DAY_WISE_OPENING_STOCK_SALE: "/stock-sales/day-wise-opening-stock-sale",
  IMPORT_LOCAL_SALE_STOCK: "/stock-sales/import-local-sale-stock",
  MONTHLY_DCSI_ASON: "/stock-sales/monthly-dcsi-ason",

  // Masters direct routes
  BRANCH_MASTER: "/masters/branch-master",
  ORACLE_ITEM_MASTER: "/masters/oracle-item-master",

  // Scheme & Supplier direct routes
  SCHEME_REPORT: "/schemes/campaign-report",
  SUPPLIER_PERFORMANCE: "/suppliers/performance",

  // Purchase & Procurement direct routes
  PO_TRACKING: "/purchase/po-tracking",
  LAST_GRN: "/purchase/last-grn",
  PURCHASE_GRN_SUMMARY: "/purchase/grn-summary",
  OTP_FORMAT_LOCAL: "/purchase/otp-format-local",
  OTB_FORMAT_LOCAL: "/purchase/otb-format-local",

  // Margin direct routes
  DAILY_MARGIN: "/margin/daily-margin",
  MONTHLY_VENDOR_MARGIN: "/margin/monthly-vendor-margin",
  DEPT_MARGIN_GROWTH_MONTHLY: "/margin/dept-monthly-growth",
  DEPT_MARGIN_GROWTH_YEARLY: "/margin/dept-yearly-growth",
  ITEM_WISE_MARGIN_COMPARISON: "/margin/item-comparison",

  // Price Range direct routes
  PRICE_RANGE: "/price-range",
  PRICE_RANGE_ITEM_DETAILS: "/price-range/item-details",
  PRICE_RANGE_SUBCAT_SUMMARY: "/price-range/subcategory-summary",
  PRICE_RANGE_DEPT_SUMMARY: "/price-range/department-summary",

  // Sales direct routes
  MONTHLY_SALE: "/sales/monthly-sale",
  BRANCH_DAY_DATE_SALE: "/sales/branch-day-date-sale",
  BRANCH_MONTHLY_SALE: "/sales/branch-monthly-sale",
  DAILY_IMPORT_LOCAL_SALE_CONT: "/sales/daily-import-local-sale-cont",
  NEW_LAUNCH_ITEM_PERFORMANCE: "/sales/new-launch-item-performance",
  LOCAL_IMP_DEPT_WISE_SALE: "/sales/local-imp-dept-wise",
  LOCAL_IMP_SUBCAT_WISE_SALE: "/sales/local-imp-subcat-wise",
  LOCAL_IMP_VENDOR_WISE_SALE: "/sales/local-imp-vendor-wise",
  VENDOR_SUBCAT_SALE: "/sales/vendor-subcat-sale",
  AGG_SALE_MONTH: "/sales/agg-sale-month",

  // Target Achievement direct routes
  TARGET_ACHIEVEMENT: "/target-achievement",
  TARGET_DEPARTMENT: "/target-achievement/department",
  TARGET_SUBCATEGORY: "/target-achievement/subcategory",
  TARGET_STORE_SALE: "/target-achievement/day-wise-store-sale",
  TARGET_STORE_TARGETS: "/target-achievement/store-targets",

  // Operations & Settings routes
  INGESTION: "/operations/ingestion",
  PROFILE: "/profile",
  SETTINGS: "/settings",
  DATA_SYNC: "/data-sync",

  // Admin routes
  USER_MANAGEMENT: "/admin/users",

  // API Catalog & Developer Documentation
  API_CATALOG: "/api-docs",
};
