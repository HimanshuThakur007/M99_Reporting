import { useState, useEffect } from "react";
import { useDashboard } from "../hooks/useDashboard";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import ErpLoader from "../../../components/ui/ErpLoader";
import {
  TrendingUp,
  Package,
  ShoppingCart,
  CircleDollarSign,
  SlidersHorizontal,
  RefreshCw,
  Percent,
  Target,
  Building2,
  Layers,
  Globe2,
  Award,
} from "lucide-react";
import { Sparkline } from "../components/Sparkline";
import { AreaChart } from "../components/AreaChart";
import { DonutChart } from "../components/DonutChart";

const getThemeColor = (themeId: string) => {
  switch (themeId) {
    case "emerald":
      return "#059669";
    case "violet":
      return "#7c3aed";
    case "rose":
      return "#e11d48";
    case "amber":
      return "#d97706";
    default:
      return "#0d6b8b";
  }
};

const formatCompactINR = (val: number) => {
  const abs = Math.abs(val);
  if (abs >= 1e7) return `₹${(val / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(val / 1e5).toFixed(2)} L`;
  return `₹${val.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

const formatLocalISODate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export default function DashboardPage() {
  const now = new Date();
  const defaultStartDate = formatLocalISODate(
    new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const defaultEndDate = formatLocalISODate(now);

  const localFilters = useLocalReportFilters({
    startDate: defaultStartDate,
    endDate: defaultEndDate,
  });
  const { dashboardData, isLoadingData, fetchDashboardData } = useDashboard(
    localFilters.applied
  );

  const [themeColor, setThemeColor] = useState(() => {
    const active = localStorage.getItem("app-theme") || "default";
    return getThemeColor(active);
  });

  const [isDark, setIsDark] = useState(() => {
    return document.documentElement.classList.contains("dark");
  });

  useEffect(() => {
    const handleThemeChange = () => {
      const active = localStorage.getItem("app-theme") || "default";
      setThemeColor(getThemeColor(active));
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    window.addEventListener("app-theme-change", handleThemeChange);
    return () =>
      window.removeEventListener("app-theme-change", handleThemeChange);
  }, []);

  const summary = dashboardData?.summary || {
    totalClosingStock: 0,
    totalClosingStockValue: 0,
    totalClosingStockSp: 0,
    totalSaleQty: 0,
    totalGrossSale: 0,
    totalDiscount: 0,
    totalSaleValue: 0,
    totalCogs: 0,
    totalMarginValue: 0,
    marginPct: 0,
    activeStores: 0,
    activeSkus: 0,
    salesAsOfDate: null,
    stockAsOfDate: null,
  };

  const targetSummary = dashboardData?.targetSummary || {
    monthYear: null,
    totalTarget: 0,
    totalAchieved: 0,
    achievementPct: 0,
    storeCount: 0,
  };

  const topBranches = dashboardData?.topBranches || [];
  const topCategories = dashboardData?.topCategories || [];
  const topDepartments = dashboardData?.topDepartments || [];
  const sourcingMix = dashboardData?.sourcingMix || [];
  const topItems = dashboardData?.topItems || [];
  const trend = dashboardData?.trend || [];

  const maxBranchSales = Math.max(...topBranches.map((b) => b.salesValue), 1);
  const totalDeptSales = topDepartments.reduce((s, d) => s + d.salesValue, 0) || 1;
  const totalSourcingSales = sourcingMix.reduce((s, m) => s + m.salesValue, 0) || 1;
  const trendValues = trend.map((t) => t.salesValue);
  const avgDailySale =
    trend.length > 0
      ? trend.reduce((s, t) => s + t.salesValue, 0) / trend.length
      : 0;
  const peakDay =
    trend.length > 0
      ? trend.reduce((best, cur) =>
          cur.salesValue > best.salesValue ? cur : best
        )
      : null;

  if (isLoadingData && !dashboardData) {
    return <ErpLoader variant="page" message="Loading Monthly Summary..." />;
  }

  const currentMonthLabel = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col font-sans bg-[#f1f5f9] dark:bg-[#070a13]">
      {/* Top Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-white dark:bg-[#0b1120] border-b border-slate-300 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
            Monthly Business Summary
          </span>
          <div className="hidden sm:flex items-center gap-2 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="px-1.5 py-0.5 rounded-[3px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold">
              {localFilters.applied.startDate || localFilters.applied.endDate
                ? `${localFilters.applied.startDate || "..."} to ${localFilters.applied.endDate || "..."}`
                : currentMonthLabel}
            </span>
            {summary.salesAsOfDate && (
              <span className="px-1.5 py-0.5 rounded-[3px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                Sales up to {summary.salesAsOfDate}
              </span>
            )}
            {summary.stockAsOfDate && (
              <span className="px-1.5 py-0.5 rounded-[3px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                Stock as of {summary.stockAsOfDate}
              </span>
            )}
            <span className="px-1.5 py-0.5 rounded-[3px] bg-[#0d6b8b]/10 text-[#0d6b8b] dark:text-sky-300 border border-[#0d6b8b]/20 font-bold">
              {summary.activeStores.toLocaleString()} Active Stores •{" "}
              {summary.activeSkus.toLocaleString()} Products Sold
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => localFilters.setShowFiltersBar((prev) => !prev)}
            className={`flex items-center gap-1.5 h-7 px-2.5 rounded-[3px] text-[11px] font-bold transition-colors cursor-pointer border ${
              localFilters.showFiltersBar || localFilters.activeFiltersCount > 0
                ? "bg-[#0d6b8b] text-white border-[#0d6b8b]"
                : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            <SlidersHorizontal size={12} />
            <span>Filters</span>
            {localFilters.activeFiltersCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-black text-[#0d6b8b]">
                {localFilters.activeFiltersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={isLoadingData}
            title="Refresh Dashboard Data"
            className="h-7 px-2.5 rounded-[3px] flex items-center gap-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              size={12}
              className={isLoadingData ? "animate-spin text-[#0d6b8b]" : ""}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Standard Report Filter Bar */}
      <ReportFilterBar
        show={localFilters.showFiltersBar}
        values={localFilters.draft}
        applied={localFilters.applied}
        onChange={localFilters.setDraft}
        onApply={localFilters.apply}
        onReset={localFilters.reset}
        onRemoveApplied={localFilters.removeAppliedFilter}
        onClose={() => localFilters.setShowFiltersBar(false)}
        hasPendingChanges={localFilters.hasPendingChanges}
        activeFiltersCount={localFilters.activeFiltersCount}
        showDateRange={true}
        showBranches={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showSourcing={true}
        showItemCode={false}
        showStatus={false}
      />

      {/* Scrollable ERP Dashboard Canvas */}
      <div
        className={`flex-1 overflow-y-auto p-3 space-y-3 transition-opacity duration-200 ${
          isLoadingData ? "opacity-60 pointer-events-none" : ""
        }`}
      >
        {/* Row 1: 6-Card Summary Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {/* 1. Total Sales */}
          <div className="bg-white dark:bg-[#0b1120] p-3 rounded-[4px] border border-slate-300 dark:border-slate-800 border-t-2 border-t-[#0d6b8b] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Total Sales (Net)
                </span>
                <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {formatCompactINR(summary.totalSaleValue)}
                </div>
              </div>
              <TrendingUp size={15} className="text-[#0d6b8b] shrink-0 mt-0.5" />
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/80 text-[9.5px]">
              <span className="text-slate-500 dark:text-slate-400 font-semibold truncate">
                Before Disc: {formatCompactINR(summary.totalGrossSale)}
              </span>
              <Sparkline data={trendValues} color={themeColor} />
            </div>
          </div>

          {/* 2. Total Profit / Margin */}
          <div className="bg-white dark:bg-[#0b1120] p-3 rounded-[4px] border border-slate-300 dark:border-slate-800 border-t-2 border-t-emerald-600 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Total Profit (Margin)
                </span>
                <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {formatCompactINR(summary.totalMarginValue)}
                </div>
              </div>
              <Percent size={15} className="text-emerald-600 shrink-0 mt-0.5" />
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/80 text-[9.5px]">
              <span className="px-1.5 py-0.5 rounded-[2px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-extrabold border border-emerald-200 dark:border-emerald-800">
                {summary.marginPct.toFixed(1)}% Margin
              </span>
              <span className="text-slate-400 font-semibold tabular-nums">
                Cost: {formatCompactINR(summary.totalCogs)}
              </span>
            </div>
          </div>

          {/* 3. Total Quantity Sold */}
          <div className="bg-white dark:bg-[#0b1120] p-3 rounded-[4px] border border-slate-300 dark:border-slate-800 border-t-2 border-t-sky-600 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Total Quantity Sold
                </span>
                <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {summary.totalSaleQty.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </div>
              </div>
              <ShoppingCart size={15} className="text-sky-600 shrink-0 mt-0.5" />
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/80 text-[9.5px]">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">
                Avg ₹
                {summary.totalSaleQty > 0
                  ? (summary.totalSaleValue / summary.totalSaleQty).toFixed(0)
                  : "0"}
                /pc
              </span>
              <span className="text-slate-400 font-semibold">
                Disc: {formatCompactINR(summary.totalDiscount)}
              </span>
            </div>
          </div>

          {/* 4. Closing Stock Quantity */}
          <div className="bg-white dark:bg-[#0b1120] p-3 rounded-[4px] border border-slate-300 dark:border-slate-800 border-t-2 border-t-indigo-600 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Closing Stock (Qty)
                </span>
                <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {summary.totalClosingStock.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </div>
              </div>
              <Package size={15} className="text-indigo-600 shrink-0 mt-0.5" />
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/80 text-[9.5px]">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">
                {summary.stockAsOfDate
                  ? `As of ${summary.stockAsOfDate}`
                  : "Latest Closing Stock"}
              </span>
            </div>
          </div>

          {/* 5. Closing Stock Value */}
          <div className="bg-white dark:bg-[#0b1120] p-3 rounded-[4px] border border-slate-300 dark:border-slate-800 border-t-2 border-t-violet-600 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Closing Stock Value (Cost)
                </span>
                <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {formatCompactINR(summary.totalClosingStockValue)}
                </div>
              </div>
              <CircleDollarSign size={15} className="text-violet-600 shrink-0 mt-0.5" />
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/80 text-[9.5px]">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">
                Selling Value: {formatCompactINR(summary.totalClosingStockSp)}
              </span>
            </div>
          </div>

          {/* 6. Store Sales Target */}
          <div className="bg-white dark:bg-[#0b1120] p-3 rounded-[4px] border border-slate-300 dark:border-slate-800 border-t-2 border-t-amber-600 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Sales Target ({targetSummary.monthYear || "Latest"})
                </span>
                <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {targetSummary.achievementPct.toFixed(1)}% Achieved
                </div>
              </div>
              <Target size={15} className="text-amber-600 shrink-0 mt-0.5" />
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/80 text-[9.5px]">
              <span className="text-slate-500 dark:text-slate-400 font-semibold truncate">
                {formatCompactINR(targetSummary.totalAchieved)} of{" "}
                {formatCompactINR(targetSummary.totalTarget)}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Day-by-Day Sales Chart + Sales by Category */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 bg-white dark:bg-[#0b1120] rounded-[4px] border border-slate-300 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp size={13} className="text-[#0d6b8b]" />
                <h3 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Day-by-Day Sales Trend
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                <span>Daily Avg: {formatCompactINR(avgDailySale)}</span>
                {peakDay && (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Best Day ({peakDay.statusDate}): {formatCompactINR(peakDay.salesValue)}
                  </span>
                )}
              </div>
            </div>
            <div className="p-3 h-[225px]">
              <AreaChart trend={trend} color={themeColor} isDark={isDark} />
            </div>
          </div>

          <div className="bg-white dark:bg-[#0b1120] rounded-[4px] border border-slate-300 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers size={13} className="text-indigo-600" />
                <h3 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Sales by Category
                </h3>
              </div>
              <span className="text-[9.5px] font-bold text-slate-500 uppercase">
                Top 6
              </span>
            </div>
            <div className="p-3 flex-1 flex items-center justify-center w-full min-w-0">
              <DonutChart categories={topCategories} isDark={isDark} />
            </div>
          </div>
        </div>

        {/* Row 3: Sales & Profit by Department + Import vs Local Sales & Target */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Department Breakdown Table */}
          <div className="lg:col-span-2 bg-white dark:bg-[#0b1120] rounded-[4px] border border-slate-300 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers size={13} className="text-[#0d6b8b]" />
                <h3 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Sales & Profit by Department
                </h3>
              </div>
              <span className="text-[9.5px] font-bold text-slate-500 uppercase">
                Top 6 Departments
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[9.5px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-1.5 px-3">Department</th>
                    <th className="py-1.5 px-3 text-right">Qty Sold</th>
                    <th className="py-1.5 px-3 text-right">Total Sales</th>
                    <th className="py-1.5 px-3 text-right">Profit (Margin)</th>
                    <th className="py-1.5 px-3 text-right">Margin %</th>
                    <th className="py-1.5 px-3 w-28">Sales Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 tabular-nums">
                  {topDepartments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        No department data
                      </td>
                    </tr>
                  ) : (
                    topDepartments.map((dept) => {
                      const sharePct = (dept.salesValue / totalDeptSales) * 100;
                      return (
                        <tr
                          key={dept.department}
                          className="hover:bg-slate-50 dark:hover:bg-slate-900/50"
                        >
                          <td className="py-1.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                            {dept.department}
                          </td>
                          <td className="py-1.5 px-3 text-right text-slate-600 dark:text-slate-300">
                            {dept.saleQty.toLocaleString(undefined, {
                              maximumFractionDigits: 0,
                            })}
                          </td>
                          <td className="py-1.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                            {formatCompactINR(dept.salesValue)}
                          </td>
                          <td className="py-1.5 px-3 text-right text-emerald-700 dark:text-emerald-400 font-semibold">
                            {formatCompactINR(dept.marginValue)}
                          </td>
                          <td className="py-1.5 px-3 text-right font-bold text-slate-700 dark:text-slate-300">
                            {dept.marginPct.toFixed(1)}%
                          </td>
                          <td className="py-1.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                                <div
                                  className="h-full bg-[#0d6b8b]"
                                  style={{ width: `${Math.min(sharePct, 100)}%` }}
                                />
                              </div>
                              <span className="text-[9.5px] font-bold text-slate-500 w-8 text-right">
                                {sharePct.toFixed(0)}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sourcing Mix & Store Target Gauge */}
          <div className="bg-white dark:bg-[#0b1120] rounded-[4px] border border-slate-300 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe2 size={13} className="text-violet-600" />
                <h3 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Import vs Local Sales & Target
                </h3>
              </div>
            </div>
            <div className="p-3 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2.5">
                {sourcingMix.map((item) => {
                  const pct = (item.salesValue / totalSourcingSales) * 100;
                  const isImport = item.sourcing.toUpperCase().includes("IMP");
                  return (
                    <div key={item.sourcing} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {item.sourcing}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCompactINR(item.salesValue)}{" "}
                          <span className="text-[9.5px] text-slate-500 font-semibold">
                            ({pct.toFixed(1)}% • Margin {item.marginPct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                        <div
                          className={`h-full ${
                            isImport ? "bg-indigo-600" : "bg-[#0d6b8b]"
                          }`}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Target Achievement Box */}
              <div className="p-2.5 rounded-[3px] bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px] font-bold">
                  <span className="text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    Store Target ({targetSummary.monthYear || "Latest"})
                  </span>
                  <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                    {targetSummary.achievementPct.toFixed(1)}% Achieved
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-amber-500"
                    style={{
                      width: `${Math.min(targetSummary.achievementPct, 100)}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums font-semibold">
                  <span>Achieved: {formatCompactINR(targetSummary.totalAchieved)}</span>
                  <span>Target: {formatCompactINR(targetSummary.totalTarget)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Row 4: Top Performing Branches & Top Selling SKUs */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {/* Top Performing Branches Table */}
          <div className="bg-white dark:bg-[#0b1120] rounded-[4px] border border-slate-300 dark:border-slate-800 overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 size={13} className="text-emerald-600" />
                <h3 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Top Performing Stores
                </h3>
              </div>
              <span className="text-[9.5px] font-bold text-slate-500 uppercase">
                Top 8 Stores
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[9.5px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-1.5 px-3 w-8">#</th>
                    <th className="py-1.5 px-3">Store Name</th>
                    <th className="py-1.5 px-3 text-right">Qty Sold</th>
                    <th className="py-1.5 px-3 text-right">Total Sales</th>
                    <th className="py-1.5 px-3 text-right">Margin %</th>
                    <th className="py-1.5 px-3 w-20">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 tabular-nums">
                  {topBranches.map((branch, idx) => {
                    const relPct = (branch.salesValue / maxBranchSales) * 100;
                    return (
                      <tr
                        key={branch.branchCode}
                        className="hover:bg-slate-50 dark:hover:bg-slate-900/50"
                      >
                        <td className="py-1.5 px-3 font-black text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-3">
                          <div className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                            {branch.branchName}
                          </div>
                          <div className="text-[9px] text-slate-400">
                            #{branch.branchCode}
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-600 dark:text-slate-300">
                          {branch.saleQty.toLocaleString(undefined, {
                            maximumFractionDigits: 0,
                          })}
                        </td>
                        <td className="py-1.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                          {formatCompactINR(branch.salesValue)}
                        </td>
                        <td className="py-1.5 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                          {branch.marginPct.toFixed(1)}%
                        </td>
                        <td className="py-1.5 px-3">
                          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-emerald-600"
                              style={{ width: `${relPct}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Selling Items Table */}
          <div className="bg-white dark:bg-[#0b1120] rounded-[4px] border border-slate-300 dark:border-slate-800 overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award size={13} className="text-amber-600" />
                <h3 className="text-[11px] font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Top Selling Products
                </h3>
              </div>
              <span className="text-[9.5px] font-bold text-slate-500 uppercase">
                Top 8 by Sales
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[9.5px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-1.5 px-3">Item Code</th>
                    <th className="py-1.5 px-3">Product Name</th>
                    <th className="py-1.5 px-3">Department</th>
                    <th className="py-1.5 px-3 text-right">Qty Sold</th>
                    <th className="py-1.5 px-3 text-right">Total Sales</th>
                    <th className="py-1.5 px-3 text-right">Margin %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 tabular-nums">
                  {topItems.map((item) => (
                    <tr
                      key={item.itemCode}
                      className="hover:bg-slate-50 dark:hover:bg-slate-900/50"
                    >
                      <td className="py-1.5 px-3 font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        {item.itemCode}
                      </td>
                      <td
                        className="py-1.5 px-3 font-bold text-slate-800 dark:text-slate-200 truncate max-w-[180px]"
                        title={item.itemName}
                      >
                        {item.itemName}
                      </td>
                      <td className="py-1.5 px-3 text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[90px]">
                        {item.department}
                      </td>
                      <td className="py-1.5 px-3 text-right text-slate-600 dark:text-slate-300">
                        {item.saleQty.toLocaleString(undefined, {
                          maximumFractionDigits: 0,
                        })}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                        {formatCompactINR(item.salesValue)}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {item.marginPct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
