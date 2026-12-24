import { lazy, Suspense } from "react";
import ErpLoader from "../../components/ui/ErpLoader";
import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute";
import DashboardLayout from "../../layouts/DashboardLayout";
import { ROUTES } from "./routePaths";

// Lazy-loaded page chunks for fast initial load
const Login = lazy(() => import("../../features/auth/pages/LoginPage"));
const DashboardPage = lazy(() => import("../../features/dashboard/pages/DashboardPage"));

// Stock Pages
const StockPage = lazy(() => import("../../features/stock/pages/StockPage"));
const DayWiseStockSalePage = lazy(() => import("../../features/stock/pages/DayWiseStockSalePage"));
const ItemWiseMarginComparisonPage = lazy(() => import("../../features/stock/pages/ItemWiseMarginComparisonPage"));
const ImportLocalSaleStockPage = lazy(() => import("../../features/stock/pages/ImportLocalSaleStockPage"));
const DailyImportLocalSaleContPage = lazy(() => import("../../features/stock/pages/DailyImportLocalSaleContPage"));
const HoldingInventoryPoPage = lazy(() => import("../../features/stock/pages/HoldingInventoryPoPage"));
const BranchWiseConsolidatedStockPage = lazy(() => import("../../features/stock/pages/BranchWiseConsolidatedStockPage"));
const BranchClosingStockPage = lazy(() => import("../../features/stock/pages/BranchClosingStockPage"));
const ClosingStockDimensionPage = lazy(() => import("../../features/stock/pages/ClosingStockDimensionPage"));
const MonthlyDcsiAsonPage = lazy(() => import("../../features/stock/pages/MonthlyDcsiAsonPage"));
const PoTrackingPage = lazy(() => import("../../features/stock/pages/PoTrackingPage"));
const WhToStoresPendingStoItemWisePage = lazy(() => import("../../features/stock/pages/WhToStoresPendingStoItemWisePage"));
const LastGrnPage = lazy(() => import("../../features/stock/pages/LastGrnPage"));
const PurchaseGrnSummaryPage = lazy(() => import("../../features/stock/pages/PurchaseGrnSummaryPage"));
const NewLaunchItemPerformancePage = lazy(() => import("../../features/stock/pages/NewLaunchItemPerformancePage"));
const OtpFormatLocalPage = lazy(() => import("../../features/stock/pages/OtpFormatLocalPage"));
const DayWiseOpeningStockSalePage = lazy(() => import("../../features/stock/pages/DayWiseOpeningStockSalePage"));
const BranchDayDateSalePage = lazy(() => import("../../features/stock/pages/BranchDayDateSalePage"));
const BranchMonthlySalePage = lazy(() => import("../../features/stock/pages/BranchMonthlySalePage"));
const MonthlySalePage = lazy(() => import("../../features/stock/pages/MonthlySalePage"));

// Margin Pages
const DailyMarginReportPage = lazy(() => import("../../features/margin/pages/DailyMarginReportPage"));
const MonthlyVendorMarginPage = lazy(() => import("../../features/margin/pages/MonthlyVendorMarginPage"));
const DeptMarginMonthlyGrowthPage = lazy(() => import("../../features/margin/pages/DeptMarginMonthlyGrowthPage"));
const DeptMarginYearlyGrowthPage = lazy(() => import("../../features/margin/pages/DeptMarginYearlyGrowthPage"));

// Sales Pages
const DeptSaleComparisonPage = lazy(() => import("../../features/sales/pages/DeptSaleComparisonPage"));
const SubcatSaleComparisonPage = lazy(() => import("../../features/sales/pages/SubcatSaleComparisonPage"));
const VendorSaleComparisonPage = lazy(() => import("../../features/sales/pages/VendorSaleComparisonPage"));
const VendorSubcatSalePage = lazy(() => import("../../features/sales/pages/VendorSubcatSalePage"));

// Price Range Pages
const PriceRangePage = lazy(() => import("../../features/priceRange/pages/PriceRangePage"));
const ItemDetailsPage = lazy(() => import("../../features/priceRange/pages/ItemDetailsPage"));
const SubcategoryPriceSummaryPage = lazy(() => import("../../features/priceRange/pages/SubcategoryPriceSummaryPage"));
const DepartmentSummaryPage = lazy(() => import("../../features/priceRange/pages/DepartmentSummaryPage"));

// Target Achievement Pages
const StoreTargetPage = lazy(() => import("../../features/targetAchievement/pages/StoreTargetPage"));
const DepartmentTargetPage = lazy(() => import("../../features/targetAchievement/pages/DepartmentTargetPage"));
const SubcategoryTargetPage = lazy(() => import("../../features/targetAchievement/pages/SubcategoryTargetPage"));
const DayWiseStoreSalePage = lazy(() => import("../../features/targetAchievement/pages/DayWiseStoreSalePage"));

// Other Pages
const OracleItemMasterPage = lazy(() => import("../../features/oracleItemMaster/pages/OracleItemMasterPage"));
const AggSaleMonthPage = lazy(() => import("../../features/aggSaleMonth/pages/AggSaleMonthPage"));
const SupplierPerformancePage = lazy(() => import("../../features/supplierPerformance/pages/SupplierPerformancePage"));
const SettingsPage = lazy(() => import("../../features/settings/pages/SettingsPage"));
const DataSyncPage = lazy(() => import("../../features/settings/pages/DataSyncPage"));
const ApiCatalogPage = lazy(() => import("../../features/apiCatalog/pages/ApiCatalogPage"));
const UserManagementPage = lazy(() => import("../../features/auth/pages/UserManagementPage"));
const ProfilePage = lazy(() => import("../../features/auth/pages/ProfilePage"));

function PageFallback() {
  return <ErpLoader variant="page" message="Loading Workspace..." />;
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path={ROUTES.LOGIN} element={<Login />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />

            {/* Stock Direct Routes */}
            <Route path={ROUTES.STOCK_LEDGER} element={<StockPage view="ledger" />} />
            <Route path={ROUTES.BRANCH_MASTER} element={<StockPage view="branch-master" />} />
            <Route path={ROUTES.ORACLE_ITEM_MASTER} element={<OracleItemMasterPage />} />
            <Route path={ROUTES.SCHEME_REPORT} element={<StockPage view="scheme-report" />} />
            <Route path={ROUTES.MONTHLY_SALE} element={<MonthlySalePage />} />
            <Route path={ROUTES.BRANCH_DAY_DATE_SALE} element={<BranchDayDateSalePage />} />
            <Route path={ROUTES.DAY_WISE_STOCK_SALE} element={<DayWiseStockSalePage />} />
            <Route path={ROUTES.ITEM_WISE_MARGIN_COMPARISON} element={<ItemWiseMarginComparisonPage />} />
            <Route path={ROUTES.IMPORT_LOCAL_SALE_STOCK} element={<ImportLocalSaleStockPage />} />
            <Route path={ROUTES.DAILY_IMPORT_LOCAL_SALE_CONT} element={<DailyImportLocalSaleContPage />} />
            <Route path={ROUTES.HOLDING_INVENTORY_PO} element={<HoldingInventoryPoPage />} />
            <Route path={ROUTES.BRANCH_WISE_CONSOLIDATED_STOCK} element={<BranchWiseConsolidatedStockPage />} />
            <Route path={ROUTES.BRANCH_MONTHLY_SALE} element={<BranchMonthlySalePage />} />
            <Route path={ROUTES.BRANCH_CLOSING_STOCK} element={<BranchClosingStockPage />} />
            <Route
              path={ROUTES.DEPARTMENT_CLOSING_STOCK}
              element={<ClosingStockDimensionPage dimension="department" />}
            />
            <Route
              path={ROUTES.SUBCATEGORY_CLOSING_STOCK}
              element={<ClosingStockDimensionPage dimension="subcategory" />}
            />
            <Route
              path={ROUTES.SCHEME_CLOSING_STOCK}
              element={<ClosingStockDimensionPage dimension="scheme" />}
            />
            <Route path={ROUTES.MONTHLY_DCSI_ASON} element={<MonthlyDcsiAsonPage />} />
            <Route path={ROUTES.PO_TRACKING} element={<PoTrackingPage />} />
            <Route path={ROUTES.WH_TO_STORES_PENDING_STO_ITEM_WISE} element={<WhToStoresPendingStoItemWisePage />} />
            <Route path={ROUTES.LAST_GRN} element={<LastGrnPage />} />
            <Route path={ROUTES.PURCHASE_GRN_SUMMARY} element={<PurchaseGrnSummaryPage />} />
            <Route path={ROUTES.NEW_LAUNCH_ITEM_PERFORMANCE} element={<NewLaunchItemPerformancePage />} />
            <Route path={ROUTES.SUPPLIER_PERFORMANCE} element={<SupplierPerformancePage />} />
            <Route path="/supplier-performance" element={<SupplierPerformancePage />} />
            <Route path={ROUTES.OTP_FORMAT_LOCAL} element={<OtpFormatLocalPage />} />
            <Route path={ROUTES.OTB_FORMAT_LOCAL} element={<OtpFormatLocalPage />} />
            <Route path="/stock/day-wise-opening-stock-sale" element={<DayWiseOpeningStockSalePage />} />
            <Route path={ROUTES.INGESTION} element={<StockPage view="ingestion" />} />
            <Route path={ROUTES.STOCK} element={<Navigate to={ROUTES.STOCK_LEDGER} replace />} />

            {/* Margin Direct Routes */}
            <Route path={ROUTES.DAILY_MARGIN} element={<DailyMarginReportPage />} />
            <Route path={ROUTES.MONTHLY_VENDOR_MARGIN} element={<MonthlyVendorMarginPage />} />
            <Route path={ROUTES.DEPT_MARGIN_GROWTH_MONTHLY} element={<DeptMarginMonthlyGrowthPage />} />
            <Route path={ROUTES.DEPT_MARGIN_GROWTH_YEARLY} element={<DeptMarginYearlyGrowthPage />} />

            {/* Sales Direct Routes */}
            <Route path={ROUTES.LOCAL_IMP_DEPT_WISE_SALE} element={<DeptSaleComparisonPage />} />
            <Route path={ROUTES.LOCAL_IMP_SUBCAT_WISE_SALE} element={<SubcatSaleComparisonPage />} />
            <Route path={ROUTES.LOCAL_IMP_VENDOR_WISE_SALE} element={<VendorSaleComparisonPage />} />
            <Route path={ROUTES.VENDOR_SUBCAT_SALE} element={<VendorSubcatSalePage />} />

            {/* Price Range Direct Routes */}
            <Route path={ROUTES.PRICE_RANGE} element={<PriceRangePage />} />
            <Route path={ROUTES.PRICE_RANGE_ITEM_DETAILS} element={<ItemDetailsPage />} />
            <Route path={ROUTES.PRICE_RANGE_SUBCAT_SUMMARY} element={<SubcategoryPriceSummaryPage />} />
            <Route path={ROUTES.PRICE_RANGE_DEPT_SUMMARY} element={<DepartmentSummaryPage />} />

            {/* Target Achievement Direct Routes */}
            <Route path={ROUTES.TARGET_STORE_TARGETS} element={<StoreTargetPage />} />
            <Route path={ROUTES.TARGET_DEPARTMENT} element={<DepartmentTargetPage />} />
            <Route path={ROUTES.TARGET_SUBCATEGORY} element={<SubcategoryTargetPage />} />
            <Route path={ROUTES.TARGET_STORE_SALE} element={<DayWiseStoreSalePage />} />
            <Route path={ROUTES.TARGET_ACHIEVEMENT} element={<Navigate to={ROUTES.TARGET_STORE_TARGETS} replace />} />

            {/* AGG Sale Month Route */}
            <Route path={ROUTES.AGG_SALE_MONTH} element={<AggSaleMonthPage />} />
            <Route path="/agg-sale-month" element={<AggSaleMonthPage />} />

            {/* System & Typography Settings Route */}
            <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
            <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
            <Route path={ROUTES.DATA_SYNC} element={<DataSyncPage />} />

            {/* Admin User & Role Management Route */}
            <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
              <Route path={ROUTES.USER_MANAGEMENT} element={<UserManagementPage />} />
            </Route>

            {/* API Catalog & Developer Documentation */}
            <Route path={ROUTES.API_CATALOG} element={<ApiCatalogPage />} />
            <Route path="/api-docs" element={<ApiCatalogPage />} />

            {/* Catch-all route for 404 Not Found inside the layout */}
            <Route
              path="*"
              element={
                <div className="flex h-full w-full flex-col items-center justify-center font-sans text-center p-6">
                  <h1 className="text-6xl font-bold text-[#354A5F]">404</h1>
                  <p className="mt-4 text-xl text-[#32363a]">
                    Oops! The page you are looking for does not exist.
                  </p>
                </div>
              }
            />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
