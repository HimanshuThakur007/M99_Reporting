// Pages
export { default as DailyMarginReportPage } from "./pages/DailyMarginReportPage";
export { default as MonthlyVendorMarginPage } from "./pages/MonthlyVendorMarginPage";
export { default as DeptMarginMonthlyGrowthPage } from "./pages/DeptMarginMonthlyGrowthPage";
export { default as DeptMarginYearlyGrowthPage } from "./pages/DeptMarginYearlyGrowthPage";

// Components
export { default as DailyMarginReport } from "./components/DailyMarginReport";
export { default as MonthlyVendorMarginReport } from "./components/MonthlyVendorMarginReport";
export { default as DeptMarginMonthlyGrowthReport } from "./components/DeptMarginMonthlyGrowthReport";
export { default as DeptMarginYearlyGrowthReport } from "./components/DeptMarginYearlyGrowthReport";

// Hooks
export { useDailyMarginReport } from "./hooks/useDailyMarginReport";
export { useMonthlyVendorMargin } from "./hooks/useMonthlyVendorMargin";
export { useDeptMarginMonthlyGrowth } from "./hooks/useDeptMarginMonthlyGrowth";
export { useDeptMarginYearlyGrowth } from "./hooks/useDeptMarginYearlyGrowth";

// Types
export * from "./types/dailyMarginReport.types";
export * from "./types/monthlyVendorMargin.types";
export * from "./types/deptMarginGrowth.types";

// Data
export * from "./data/dailyMarginReportData";
export * from "./data/monthlyVendorMarginData";
export * from "./data/deptMarginGrowthData";
