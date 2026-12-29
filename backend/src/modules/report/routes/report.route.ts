import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import { createSpreadsheetUpload } from "../../../middleware/upload.middleware";
import {
  getBranchMaster,
  getSchemeReport,
  getDropdownOptions,
  getAllSubcategories,
  getDashboardSummary,
  queryChatbot,
  exportReportExcel,
  getColumnVisibility,
  saveColumnVisibility,
  getTargetAchievement,
  saveTargetConfigController,
  getDayWiseStoreSale,
  syncDayWiseStoreSale,
} from "../controllers/report.controller";
import {
  uploadStoreTargetsHandler,
  saveStoreTargetHandler,
  getStoreTargetsHandler,
  deleteStoreTargetHandler,
  getStoreBranchesHandler,
  downloadStoreTargetTemplateHandler,
  debugRawLogicQueryHandler,
  syncStoreAchievementsHandler,
  getTargetVsAchievementJoinedHandler,
  getStoreAchievementsListHandler,
} from "../controllers/store-target.controller";
import {
  getItemMarginComparisonHandler,
  getItemMarginComparisonFiltersHandler,
  exportItemMarginComparisonExcelHandler,
} from "../controllers/item-margin-comparison.controller";
import { getDailyMarginReportHandler } from "../controllers/daily-margin.controller";
import { getSupplierPerformanceHandler } from "../controllers/supplier-performance.controller";
import { getDailyImportLocalSaleContHandler } from "../controllers/daily-import-local-sale-cont.controller";
import {
  getDayWiseStockSaleHandler,
  exportDayWiseStockSaleExcelHandler,
  getDayWiseStockSaleStoresSummaryHandler,
} from "../controllers/day-wise-stock-sale.controller";
import {
  getDayWiseOpeningStockSaleHandler,
  exportDayWiseOpeningStockSaleExcelHandler,
} from "../controllers/day-wise-opening-stock-sale.controller";
import {
  getBranchWiseClosingStockHandler,
  getBranchItemWiseClosingStockHandler,
  exportBranchClosingStockExcelHandler,
  getClosingStockDimensionHandler,
  getClosingStockDimensionItemsHandler,
  exportClosingStockDimensionExcelHandler,
} from "../controllers/branch-closing-stock.controller";
import {
  getBranchWiseMonthlySaleHandler,
  getBranchItemWiseMonthlySaleHandler,
  exportBranchMonthlySaleExcelHandler,
} from "../controllers/branch-monthly-sale.controller";
import {
  getMonthlySaleQtyValueHandler,
  exportMonthlySaleQtyValueExcelHandler,
} from "../controllers/monthly-sale-report.controller";
import {
  getMonthlyDcsiAsonHandler,
  exportMonthlyDcsiAsonExcelHandler,
} from "../controllers/monthly-dcsi-ason.controller";
import {
  exportPriceRangeDepartmentSummaryExcelHandler,
  exportPriceRangeItemDetailsExcelHandler,
  exportPriceRangeSubcategorySummaryExcelHandler,
  getPriceRangeDepartmentSummaryHandler,
  getPriceRangeItemDetailsHandler,
  getPriceRangeSubcategorySummaryHandler,
} from "../controllers/price-range.controller";
import {
  getDeptSaleComparisonHandler,
  getSubcatSaleComparisonHandler,
  getVendorSaleComparisonHandler,
} from "../controllers/dept-sale-comparison.controller";
import {
  getVendorSubcatSaleHandler,
  exportVendorSubcatSaleExcelHandler,
} from "../controllers/vendor-subcat-sale.controller";
import { getImportLocalSaleStockHandler } from "../controllers/import-local-sale-stock.controller";

const router = Router();
const upload = createSpreadsheetUpload(25 * 1024 * 1024);

router.use(authenticate);

router.get("/branch-master", getBranchMaster);
router.get("/scheme-report", getSchemeReport);
router.get("/dropdown-options", getDropdownOptions);
router.get("/subcategories", getAllSubcategories);
router.get("/dashboard-summary", getDashboardSummary);
router.get("/export-excel", exportReportExcel);
router.post("/chatbot", queryChatbot);
router.get("/column-visibility", getColumnVisibility);
router.post("/column-visibility", authorizeRoles("ADMIN"), saveColumnVisibility);
router.get("/target-achievement", getTargetAchievement);
router.post("/target-config", authorizeRoles("ADMIN", "MANAGER"), saveTargetConfigController);
router.get("/day-wise-store-sale", getDayWiseStoreSale);
router.post("/day-wise-store-sale/sync", authorizeRoles("ADMIN"), syncDayWiseStoreSale);

// Store Targets & Store Achievements routes
router.get("/store-targets", getStoreTargetsHandler);
router.post("/store-achievements/sync", authorizeRoles("ADMIN"), syncStoreAchievementsHandler);
router.get("/store-achievements", getStoreAchievementsListHandler);
router.get("/store-target-vs-ach-data", getTargetVsAchievementJoinedHandler);
router.get("/debug-raw-logic-query", authorizeRoles("ADMIN"), debugRawLogicQueryHandler);
router.post("/store-targets", authorizeRoles("ADMIN", "MANAGER"), saveStoreTargetHandler);
router.post(
  "/upload-store-targets",
  authorizeRoles("ADMIN", "MANAGER"),
  upload.single("file"),
  uploadStoreTargetsHandler,
);
router.delete("/store-targets/:id", authorizeRoles("ADMIN", "MANAGER"), deleteStoreTargetHandler);
router.get("/store-targets/branches", getStoreBranchesHandler);
router.get("/store-targets/template", downloadStoreTargetTemplateHandler);

// Item Margin Comparison routes (Real data from items and agg_sale_month)
router.get("/item-margin-comparison", getItemMarginComparisonHandler);
router.get(
  "/item-margin-comparison/filters",
  getItemMarginComparisonFiltersHandler,
);
router.get(
  "/item-margin-comparison/export-excel",
  exportItemMarginComparisonExcelHandler,
);

// Daily Margin Report route (Real data from agg_sale_day joined with items and branch_master)
router.get("/daily-margin", getDailyMarginReportHandler);

// Daily Import-Local Sale Cont% route (Real data from agg_sale_day joined with items and branch_master)
router.get("/daily-import-local-sale-cont", getDailyImportLocalSaleContHandler);

// Day Wise Opening Stock and Sale Report Store Wise route (Real data from agg_sale_day joined with items and branch_master)
router.get(
  "/day-wise-stock-sale/export-excel",
  exportDayWiseStockSaleExcelHandler,
);
router.get(
  "/day-wise-stock-sale/stores-summary",
  getDayWiseStockSaleStoresSummaryHandler,
);
router.get("/day-wise-stock-sale", getDayWiseStockSaleHandler);

// Day Wise Opening Stock, Sales, Stock Value & Discount (Item Wise)
router.get(
  "/day-wise-opening-stock-sale/export-excel",
  exportDayWiseOpeningStockSaleExcelHandler,
);
router.get("/day-wise-opening-stock-sale", getDayWiseOpeningStockSaleHandler);

// Branch-Wise Monthly Closing Stock Drill-Down Report (monthly_closing_stock joined with branch_master & items)
router.get(
  "/branch-closing-stock/export-excel",
  exportBranchClosingStockExcelHandler,
);
router.get(
  "/branch-closing-stock/:branchCode/items",
  getBranchItemWiseClosingStockHandler,
);
router.get("/branch-closing-stock", getBranchWiseClosingStockHandler);

// Branch-Wise Monthly Sale Drill-Down Report (agg_sale_month joined with branch_master & items)
router.get(
  "/branch-monthly-sale/export-excel",
  exportBranchMonthlySaleExcelHandler,
);
router.get(
  "/branch-monthly-sale/:branchCode/items",
  getBranchItemWiseMonthlySaleHandler,
);
router.get("/branch-monthly-sale", getBranchWiseMonthlySaleHandler);

// Monthly Sale Report With Qty & Value (#17)
router.get("/monthly-sale-report/export-excel", exportMonthlySaleQtyValueExcelHandler);
router.get("/monthly-sale-report", getMonthlySaleQtyValueHandler);

// Department / Subcategory / Scheme Wise Monthly Closing Stock Drill-Down Reports
router.get(
  "/closing-stock/:dimension/export-excel",
  exportClosingStockDimensionExcelHandler,
);
router.get(
  "/closing-stock/:dimension/items",
  getClosingStockDimensionItemsHandler,
);
router.get("/closing-stock/:dimension", getClosingStockDimensionHandler);

// Monthly DCSI Ason Report (Internal DB: monthly_closing_stock, agg_sale_month, agg_sale_day, branch_master, items)
router.get(
  "/monthly-dcsi-ason/export-excel",
  exportMonthlyDcsiAsonExcelHandler,
);
router.get("/monthly-dcsi-ason", getMonthlyDcsiAsonHandler);

// Price Range - Item Details Report (Internal DB: items, agg_sale_month, closing_stock / monthly_closing_stock)
router.get(
  "/price-range/item-details/export-excel",
  exportPriceRangeItemDetailsExcelHandler,
);
router.get("/price-range/item-details", getPriceRangeItemDetailsHandler);
router.get(
  "/price-range/subcategory-summary/export-excel",
  exportPriceRangeSubcategorySummaryExcelHandler,
);
router.get("/price-range/subcategory-summary", getPriceRangeSubcategorySummaryHandler);
router.get(
  "/price-range/department-summary/export-excel",
  exportPriceRangeDepartmentSummaryExcelHandler,
);
router.get("/price-range/department-summary", getPriceRangeDepartmentSummaryHandler);
router.get("/sales/dept-comparison", getDeptSaleComparisonHandler);
router.get("/sales/subcat-comparison", getSubcatSaleComparisonHandler);
router.get("/supplier-performance", getSupplierPerformanceHandler);
router.get("/sales/vendor-comparison", getVendorSaleComparisonHandler);
router.get("/sales/vendor-subcat-sale/export-excel", exportVendorSubcatSaleExcelHandler);
router.get("/sales/vendor-subcat-sale", getVendorSubcatSaleHandler);
router.get("/import-local-sale-stock", getImportLocalSaleStockHandler);

export default router;
