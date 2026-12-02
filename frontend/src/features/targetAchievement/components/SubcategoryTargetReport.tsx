import { useState, useMemo } from "react";
import {
  FileSpreadsheet,
  RefreshCw,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Target,
  TrendingUp,
  Percent,
  Package,
  LayoutGrid,
} from "lucide-react";
import { useSubcategoryTargetAchievement } from "../hooks/useSubcategoryTargetAchievement";
import type { SubcategoryTargetRow } from "../types/subcategoryTarget.types";
import { formatINR } from "../utils/formatters";
import { SubcategoryTargetAgGrid } from "./SubcategoryTargetAgGrid";

interface Props {
  state?: ReturnType<typeof useSubcategoryTargetAchievement>;
}

type SortField = keyof SubcategoryTargetRow;
type SortDirection = "asc" | "desc" | null;

export default function SubcategoryTargetReport({ state }: Props) {
  const defaultState = useSubcategoryTargetAchievement();
  const {
    rowData,
    topSummary,
    buyerOptions,
    departmentOptions,
    searchQuery,
    setSearchQuery,
    buyerFilter,
    setBuyerFilter,
    departmentFilter,
    setDepartmentFilter,
    statusFilter,
    setStatusFilter,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [viewMode, setViewMode] = useState<"excel" | "aggrid">("excel");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === "asc") setSortDirection("desc");
      else if (sortDirection === "desc") {
        setSortField(null);
        setSortDirection(null);
      }
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const sortedData = useMemo(() => {
    if (!sortField || !sortDirection) return rowData;

    return [...rowData].sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];

      if (valA === valB) return 0;
      if (valA === null || valA === undefined || valA === "") return 1;
      if (valB === null || valB === undefined || valB === "") return -1;

      if (typeof valA === "number" && typeof valB === "number") {
        return sortDirection === "asc" ? valA - valB : valB - valA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return sortDirection === "asc"
        ? strA.localeCompare(strB)
        : strB.localeCompare(strA);
    });
  }, [rowData, sortField, sortDirection]);

  // Totals calculations for the sticky footer
  const totals = useMemo(() => {
    let totalSku = 0;
    let totalJune = 0;
    let totalJuly = 0;
    let totalAug = 0;
    let totalSep = 0;
    let total2025 = 0;
    let totalTarget = 0;
    let totalAchieved = 0;
    let totalToBeAchieve = 0;
    let totalClosingStk = 0;

    sortedData.forEach((r) => {
      totalSku += r.noOfSku || 0;
      totalJune += r.juneSalesVal || 0;
      totalJuly += r.julySalesVal || 0;
      totalAug += r.augSalesVal || 0;
      totalSep += r.sepSalesVal || 0;
      total2025 += r.saleVal2025 || 0;
      totalTarget += r.target46Days || 0;
      totalAchieved += r.saleAchieved || 0;
      totalToBeAchieve += r.toBeAchieve || 0;
      totalClosingStk += r.closingStkValueSp || 0;
    });

    const avgAchPercent =
      totalTarget > 0 ? (totalAchieved / totalTarget) * 100 : 0;
    const avgToBeAchPercent =
      totalTarget > 0 ? (totalToBeAchieve / totalTarget) * 100 : 0;
    const avgGdPercent =
      total2025 > 0 ? ((totalAchieved - total2025) / total2025) * 100 : 0;

    return {
      totalSku,
      totalJune,
      totalJuly,
      totalAug,
      totalSep,
      total2025,
      totalTarget,
      totalAchieved,
      avgAchPercent,
      totalToBeAchieve,
      avgToBeAchPercent,
      avgGdPercent,
      totalClosingStk,
    };
  }, [sortedData]);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown
          size={10}
          className="opacity-40 hover:opacity-100 transition-opacity shrink-0 ml-1"
        />
      );
    }
    return sortDirection === "asc" ? (
      <ArrowUp size={11} className="shrink-0 ml-1 text-white font-black" />
    ) : (
      <ArrowDown size={11} className="shrink-0 ml-1 text-white font-black" />
    );
  };

  return (
    <div className="flex flex-col h-full w-full bg-slate-100 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Top Action Toolbar (Store Target Style) */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
        {/* Left Side: Summary Badges */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Target Badge */}
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 shadow-3xs">
            <Target size={13} className="text-blue-500 shrink-0" />
            <span className="text-[11px] font-medium text-blue-700/80 dark:text-blue-400">
              Target:
            </span>
            <span className="text-xs font-black text-blue-900 dark:text-blue-200">
              {formatINR(topSummary.localSaleValue.target)}
            </span>
          </div>

          {/* Achieved Badge */}
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 shadow-3xs">
            <TrendingUp size={13} className="text-emerald-500 shrink-0" />
            <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-400">
              Achieved:
            </span>
            <span className="text-xs font-black text-emerald-900 dark:text-emerald-200">
              {formatINR(topSummary.localSaleValue.saleAchieved)}
            </span>
          </div>

          {/* Ach % Badge */}
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200/80 dark:border-sky-800/40 text-sky-800 dark:text-sky-300 shadow-3xs">
            <Percent size={13} className="text-sky-500 shrink-0" />
            <span className="text-[11px] font-medium text-sky-700/80 dark:text-sky-400">
              Ach %:
            </span>
            <span className="text-xs font-black text-sky-900 dark:text-sky-200">
              {topSummary.localSaleValue.achievedPercent.toFixed(1)}%
            </span>
          </div>

          {/* Stock SP Badge */}
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 shadow-3xs">
            <Package size={13} className="text-amber-600 shrink-0" />
            <span className="text-[11px] font-medium text-amber-700/80 dark:text-amber-400">
              Stock SP:
            </span>
            <span className="text-xs font-black text-amber-900 dark:text-amber-200">
              {formatINR(topSummary.localSaleValue.closingStkValueSp)}
            </span>
          </div>
        </div>

        {/* Right Side: Filters, Search & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Bar */}
          <div className="relative w-56">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subcategory, category..."
              className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5B9BD5]/40 font-medium"
            />
          </div>

          {/* Buyer Filter */}
          <select
            value={buyerFilter}
            onChange={(e) => setBuyerFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5B9BD5]/40 cursor-pointer font-medium"
          >
            <option value="ALL">All Buyers</option>
            {buyerOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {/* Department Filter */}
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5B9BD5]/40 cursor-pointer font-medium"
          >
            <option value="ALL">All Departments</option>
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5B9BD5]/40 cursor-pointer font-medium"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>

          {/* Table View Switcher Tabs */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-3xs">
            <button
              type="button"
              onClick={() => setViewMode("excel")}
              className={`flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                viewMode === "excel"
                  ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs border border-slate-200 dark:border-slate-750"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
              title="Show exact Excel Spreadsheet view"
            >
              <FileSpreadsheet
                size={13}
                className={viewMode === "excel" ? "text-emerald-600" : "text-slate-400"}
              />
              <span>Excel Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("aggrid")}
              className={`flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                viewMode === "aggrid"
                  ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs border border-slate-200 dark:border-slate-750"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
              title="Show AG-Grid interactive table view"
            >
              <LayoutGrid
                size={13}
                className={viewMode === "aggrid" ? "text-blue-600" : "text-slate-400"}
              />
              <span>AG-Table</span>
            </button>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={refreshData}
            disabled={isLoading}
            title="Refresh Report Data"
            className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-3xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              size={13}
              className={isLoading ? "animate-spin text-blue-600" : ""}
            />
          </button>

          {/* Excel Button */}
          <button
            type="button"
            onClick={() => exportToExcel(sortedData)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            title="Export to Excel (.xlsx)"
          >
            <FileSpreadsheet size={13} />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Main Content Area: Switch between Excel View and AG-Grid View */}
      {viewMode === "excel" ? (
        <div className="flex-1 min-h-0 pt-1 flex flex-col overflow-hidden animate-fadeIn">
          <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-xl border border-slate-300 dark:border-slate-700 shadow-sm flex flex-col overflow-hidden">
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left border-collapse font-sans text-xs min-w-[2100px] border border-slate-400 dark:border-slate-600">
                {/* Sticky Top Header Block: Rows 1, 2, 3 and 4 directly from Excel Sheet */}
                <thead className="sticky top-0 z-20 shadow-xs select-none">
                  {/* Excel Row 1: Total Sale Value */}
                  <tr className="h-6 text-[11px] bg-white dark:bg-[#0d1424]">
                    {/* Empty A, B, C, D cells */}
                    <th className="w-[110px] bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="w-[120px] bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="w-[130px] bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="w-[170px] bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />

                    {/* E-F Merged: Total Sale Value */}
                    <th
                      colSpan={2}
                      className="w-[180px] px-2.5 font-black bg-[#F8CBAD] dark:bg-[#783f1d] text-[#843c0c] dark:text-amber-100 border border-slate-400 dark:border-slate-600 text-left text-xs"
                    >
                      Total Sale Value
                    </th>

                    {/* Monthly Total Figures */}
                    <th className="w-[115px] px-2 text-right font-mono font-bold bg-[#C6EFCE] dark:bg-[#152e1c] text-emerald-950 dark:text-emerald-300 border border-slate-400 dark:border-slate-600">
                      {topSummary.totalSaleValue.june.toLocaleString("en-IN")}
                    </th>
                    <th className="w-[115px] px-2 text-right font-mono font-bold bg-[#C6EFCE] dark:bg-[#152e1c] text-emerald-950 dark:text-emerald-300 border border-slate-400 dark:border-slate-600">
                      {topSummary.totalSaleValue.july.toLocaleString("en-IN")}
                    </th>
                    <th className="w-[115px] px-2 text-right font-mono font-bold bg-[#C6EFCE] dark:bg-[#152e1c] text-emerald-950 dark:text-emerald-300 border border-slate-400 dark:border-slate-600">
                      {topSummary.totalSaleValue.aug.toLocaleString("en-IN")}
                    </th>
                    <th className="w-[115px] px-2 text-right font-mono font-bold bg-[#C6EFCE] dark:bg-[#152e1c] text-emerald-950 dark:text-emerald-300 border border-slate-400 dark:border-slate-600">
                      {topSummary.totalSaleValue.sep.toLocaleString("en-IN")}
                    </th>
                    <th className="w-[140px] px-2 text-right font-mono font-bold bg-[#00B0F0] dark:bg-[#1f4e78] text-slate-950 dark:text-white border border-slate-400 dark:border-slate-600">
                      {topSummary.totalSaleValue.saleVal2025.toLocaleString("en-IN")}
                    </th>
                    <th className="w-[140px] px-2 text-right font-mono font-bold bg-[#00B050] dark:bg-[#155724] text-slate-950 dark:text-white border border-slate-400 dark:border-slate-600">
                      {topSummary.totalSaleValue.target.toLocaleString("en-IN")}
                    </th>

                    {/* Gaps M, N */}
                    <th className="w-[125px] bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="w-[85px] bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />

                    {/* O-P Merged: NO. OF DAYS GONE */}
                    <th
                      colSpan={2}
                      className="w-[220px] px-2 text-center font-black bg-[#FFFF00] text-slate-950 uppercase border border-slate-400 dark:border-slate-600 tracking-tight text-[11px]"
                    >
                      NO. OF DAYS GONE
                    </th>

                    {/* Gaps Q, R */}
                    <th className="w-[85px] bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="w-[135px] bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                  </tr>

                  {/* Excel Row 2: Local- Sale Cont % */}
                  <tr className="h-6 text-[11px] bg-white dark:bg-[#0d1424]">
                    {/* Empty A, B, C, D cells */}
                    <th className="bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />

                    {/* E-F Merged: Local- Sale Cont % */}
                    <th
                      colSpan={2}
                      className="px-2.5 font-black bg-[#F8CBAD] dark:bg-[#783f1d] text-[#843c0c] dark:text-amber-100 border border-slate-400 dark:border-slate-600 text-left text-xs"
                    >
                      Local- Sale Cont %
                    </th>

                    {/* Percentages */}
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleContPercent.june.toFixed(2)}%
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleContPercent.july.toFixed(2)}%
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleContPercent.aug.toFixed(2)}%
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleContPercent.sep.toFixed(2)}%
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleContPercent.saleVal2025.toFixed(2)}%
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleContPercent.target.toFixed(2)}%
                    </th>

                    {/* Gaps M, N */}
                    <th className="bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />

                    {/* O-P Merged: 40 */}
                    <th
                      colSpan={2}
                      className="px-2 text-center font-black bg-[#FFFF00] text-slate-950 text-sm border border-slate-400 dark:border-slate-600"
                    >
                      {topSummary.noOfDaysGone}
                    </th>

                    {/* Gaps Q, R */}
                    <th className="bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                    <th className="bg-white dark:bg-[#0d1424] border border-slate-300 dark:border-slate-700" />
                  </tr>

                  {/* Excel Row 3: TARGET VS. ACHIEVEMENT OF LOCAL DEPARTMENT + Local Sale Value */}
                  <tr className="h-6 text-[11px]">
                    {/* A-D Merged: TARGET VS. ACHIEVEMENT OF LOCAL DEPARTMENT */}
                    <th
                      colSpan={4}
                      className="px-3 font-black uppercase text-center bg-[#F8CBAD] dark:bg-[#783f1d] text-[#843c0c] dark:text-amber-100 border border-slate-400 dark:border-slate-600 tracking-tight text-xs"
                    >
                      TARGET VS. ACHIEVEMENT OF LOCAL DEPARTMENT
                    </th>

                    {/* E-F Merged: Local Sale Value */}
                    <th
                      colSpan={2}
                      className="px-2.5 font-black bg-[#F8CBAD] dark:bg-[#783f1d] text-[#843c0c] dark:text-amber-100 border border-slate-400 dark:border-slate-600 text-left text-xs"
                    >
                      Local Sale Value
                    </th>

                    {/* Local sales across columns */}
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.june.toLocaleString("en-IN")}
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.july.toLocaleString("en-IN")}
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.aug.toLocaleString("en-IN")}
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.sep.toLocaleString("en-IN")}
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#F4B084] dark:bg-[#80421d] text-slate-950 dark:text-white border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.saleVal2025.toLocaleString("en-IN")}
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.target.toLocaleString("en-IN")}
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.saleAchieved.toLocaleString("en-IN")}
                    </th>
                    <th className="px-1 text-center font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.achievedPercent.toFixed(2)}%
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.toBeAchieve.toLocaleString("en-IN")}
                    </th>
                    <th className="px-1 text-center font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.toBeAchievePercent.toFixed(2)}%
                    </th>
                    <th className="px-1 text-center font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-rose-600 dark:text-rose-400 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.gdPercent.toFixed(2)}%
                    </th>
                    <th className="px-2 text-right font-mono font-bold bg-[#FCE4D6] dark:bg-[#381a17] text-slate-900 dark:text-amber-100 border border-slate-400 dark:border-slate-600">
                      {topSummary.localSaleValue.closingStkValueSp.toLocaleString("en-IN")}
                    </th>
                  </tr>

                  {/* Excel Row 4: Column Headers */}
                  <tr className="h-8 text-xs font-black">
                    <th
                      onClick={() => handleSort("buyerName")}
                      className="px-2 bg-[#5B9BD5] text-slate-950 border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-105"
                    >
                      <div className="flex items-center justify-between">
                        <span>BUYER NAME</span>
                        {renderSortIcon("buyerName")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("department")}
                      className="px-2 bg-[#5B9BD5] text-slate-950 border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-105"
                    >
                      <div className="flex items-center justify-between">
                        <span>DEPARTMENT</span>
                        {renderSortIcon("department")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("category")}
                      className="px-2 bg-[#5B9BD5] text-slate-950 border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-105"
                    >
                      <div className="flex items-center justify-between">
                        <span>CATEGORY</span>
                        {renderSortIcon("category")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("subCategory")}
                      className="px-2 bg-[#5B9BD5] text-slate-950 border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-105"
                    >
                      <div className="flex items-center justify-between">
                        <span>SUB CATEGORY</span>
                        {renderSortIcon("subCategory")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("activeInactive")}
                      className="px-2 bg-[#ED7D31] text-slate-950 border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-105 text-center"
                    >
                      <div className="flex items-center justify-center">
                        <span>ACTIVE / INACTIVE</span>
                        {renderSortIcon("activeInactive")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("noOfSku")}
                      className="px-2 bg-[#ED7D31] text-slate-950 border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-105 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>NO OF SKU</span>
                        {renderSortIcon("noOfSku")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("juneSalesVal")}
                      className="px-2 bg-[#1F4E78] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>June-2026 Sales Val</span>
                        {renderSortIcon("juneSalesVal")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("julySalesVal")}
                      className="px-2 bg-[#1F4E78] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>July-2026 Sales Val</span>
                        {renderSortIcon("julySalesVal")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("augSalesVal")}
                      className="px-2 bg-[#1F4E78] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>Aug-2026 Sales Val</span>
                        {renderSortIcon("augSalesVal")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("sepSalesVal")}
                      className="px-2 bg-[#1F4E78] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>SEP-2026 Sales Val</span>
                        {renderSortIcon("sepSalesVal")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("saleVal2025")}
                      className="px-2 bg-[#FFFF00] text-[#C00000] border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-105 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>2025 (46 Days) Sale Val</span>
                        {renderSortIcon("saleVal2025")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("target46Days")}
                      className="px-2 bg-[#C65911] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>(46 DAYS) TARGET</span>
                        {renderSortIcon("target46Days")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("saleAchieved")}
                      className="px-2 bg-[#2E75B6] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>Sale Achieved</span>
                        {renderSortIcon("saleAchieved")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("achievedPercent")}
                      className="px-1 bg-[#2E75B6] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-center"
                    >
                      <div className="flex items-center justify-center">
                        <span>Achieved (%)</span>
                        {renderSortIcon("achievedPercent")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("toBeAchieve")}
                      className="px-2 bg-[#2E75B6] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>TO BE ACHIEVE</span>
                        {renderSortIcon("toBeAchieve")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("toBeAchievePercent")}
                      className="px-1 bg-[#2E75B6] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-center"
                    >
                      <div className="flex items-center justify-center">
                        <span>TO BE ACHIEVE (%)</span>
                        {renderSortIcon("toBeAchievePercent")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("gdPercent")}
                      className="px-1 bg-[#C00000] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-center"
                    >
                      <div className="flex items-center justify-center">
                        <span>G/D (%)</span>
                        {renderSortIcon("gdPercent")}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("closingStkValueSp")}
                      className="px-2 bg-[#2E75B6] text-white border border-slate-400 dark:border-slate-600 cursor-pointer hover:brightness-110 text-right"
                    >
                      <div className="flex items-center justify-end">
                        <span>CLOSING STK VALUE ON SP</span>
                        {renderSortIcon("closingStkValueSp")}
                      </div>
                    </th>
                  </tr>
                </thead>

                {/* Data Rows (Rows 5 to 46) */}
                <tbody>
                  {sortedData.map((row, index) => {
                    const isNegativeGd =
                      typeof row.gdPercent === "number" &&
                      row.gdPercent < 0;
                    const isPositiveGd =
                      typeof row.gdPercent === "number" &&
                      row.gdPercent > 0;

                    return (
                      <tr
                        key={`${row.buyerName}-${row.subCategory}-${index}`}
                        className="h-6 text-xs hover:bg-blue-50/60 dark:hover:bg-slate-800/60 transition-colors select-text"
                      >
                        {/* Buyer Name */}
                        <td className="px-2 py-0.5 font-semibold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.buyerName}
                        </td>

                        {/* Department */}
                        <td className="px-2 py-0.5 font-semibold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.department}
                        </td>

                        {/* Category */}
                        <td className="px-2 py-0.5 font-semibold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.category}
                        </td>

                        {/* Sub Category */}
                        <td className="px-2 py-0.5 font-bold text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.subCategory}
                        </td>

                        {/* Active / Inactive (Plain text, no badges!) */}
                        <td className="px-2 py-0.5 text-center font-bold text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.activeInactive || ""}
                        </td>

                        {/* No of SKU */}
                        <td className="px-2 py-0.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.noOfSku ? row.noOfSku.toLocaleString("en-IN") : ""}
                        </td>

                        {/* June-2026 Sales Val */}
                        <td className="px-2 py-0.5 text-right font-mono text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.juneSalesVal !== null && row.juneSalesVal !== undefined && row.juneSalesVal !== 0
                            ? Number(row.juneSalesVal).toLocaleString("en-IN")
                            : ""}
                        </td>

                        {/* July-2026 Sales Val */}
                        <td className="px-2 py-0.5 text-right font-mono text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.julySalesVal !== null && row.julySalesVal !== undefined && row.julySalesVal !== 0
                            ? Number(row.julySalesVal).toLocaleString("en-IN")
                            : ""}
                        </td>

                        {/* Aug-2026 Sales Val */}
                        <td className="px-2 py-0.5 text-right font-mono text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.augSalesVal !== null && row.augSalesVal !== undefined && row.augSalesVal !== 0
                            ? Number(row.augSalesVal).toLocaleString("en-IN")
                            : ""}
                        </td>

                        {/* SEP-2026 Sales Val */}
                        <td className="px-2 py-0.5 text-right font-mono text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.sepSalesVal !== null && row.sepSalesVal !== undefined
                            ? Number(row.sepSalesVal).toLocaleString("en-IN")
                            : "0"}
                        </td>

                        {/* 2025 (46 Days) Sale Val (Solid Yellow Column!) */}
                        <td className="px-2 py-0.5 text-right font-mono font-bold bg-[#FFFF00] text-slate-950 border border-slate-400 dark:border-slate-600">
                          {row.saleVal2025 !== null && row.saleVal2025 !== undefined
                            ? Number(row.saleVal2025).toLocaleString("en-IN")
                            : "0"}
                        </td>

                        {/* (46 DAYS) TARGET (Solid Green Column!) */}
                        <td className="px-2 py-0.5 text-right font-mono font-bold bg-[#00B050] text-slate-950 border border-slate-400 dark:border-slate-600">
                          {row.target46Days !== null && row.target46Days !== undefined
                            ? Number(row.target46Days).toLocaleString("en-IN")
                            : "0"}
                        </td>

                        {/* Sale Achieved 09-11-2026 (Peach highlight) */}
                        <td className="px-2 py-0.5 text-right font-mono font-medium bg-[#FCE4D6] text-slate-950 border border-slate-300 dark:border-slate-700">
                          {row.saleAchieved !== null && row.saleAchieved !== undefined
                            ? Number(row.saleAchieved).toLocaleString("en-IN")
                            : "0"}
                        </td>

                        {/* Achieved (%) */}
                        <td className="px-1 py-0.5 text-center font-mono font-bold text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.achievedPercent ? `${row.achievedPercent}%` : ""}
                        </td>

                        {/* TO BE ACHIEVE */}
                        <td className="px-2 py-0.5 text-right font-mono text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.toBeAchieve !== null && row.toBeAchieve !== undefined
                            ? Number(row.toBeAchieve).toLocaleString("en-IN")
                            : "0"}
                        </td>

                        {/* TO BE ACHIEVE (%) */}
                        <td className="px-1 py-0.5 text-center font-mono font-bold text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424]">
                          {row.toBeAchievePercent ? `${row.toBeAchievePercent}%` : ""}
                        </td>

                        {/* G/D (%) (Red for negative, green for positive) */}
                        <td
                          className={`px-1 py-0.5 text-center font-mono font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1424] ${
                            isNegativeGd
                              ? "text-[#C00000]"
                              : isPositiveGd
                              ? "text-emerald-700"
                              : "text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {row.gdPercent !== null && row.gdPercent !== undefined
                            ? `${Number(row.gdPercent).toFixed(2)}%`
                            : ""}
                        </td>

                        {/* CLOSING STK VALUE ON SP (Peach highlight) */}
                        <td className="px-2 py-0.5 text-right font-mono font-medium bg-[#FCE4D6] text-slate-950 border border-slate-300 dark:border-slate-700">
                          {row.closingStkValueSp !== null && row.closingStkValueSp !== undefined
                            ? Number(row.closingStkValueSp).toLocaleString("en-IN")
                            : "0"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* Sticky Footer Grand Total Row */}
                <tfoot className="sticky bottom-0 z-20 shadow-md font-black text-xs">
                  <tr className="h-7 bg-slate-100 dark:bg-slate-850 border-t-2 border-b-4 border-double border-slate-800 dark:border-slate-200">
                    {/* A-D Merged: Grand Total Label */}
                    <td
                      colSpan={4}
                      className="px-3 text-right font-black uppercase text-slate-900 dark:text-white border border-slate-400 dark:border-slate-600 bg-slate-200 dark:bg-slate-800"
                    >
                      GRAND TOTAL ({sortedData.length} SUBCATEGORIES):
                    </td>

                    {/* Empty E */}
                    <td className="border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-850" />

                    {/* Total SKU */}
                    <td className="px-2 text-right font-mono font-black border border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white">
                      {totals.totalSku.toLocaleString("en-IN")}
                    </td>

                    {/* Total June */}
                    <td className="px-2 text-right font-mono font-black border border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white">
                      {totals.totalJune.toLocaleString("en-IN")}
                    </td>

                    {/* Total July */}
                    <td className="px-2 text-right font-mono font-black border border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white">
                      {totals.totalJuly.toLocaleString("en-IN")}
                    </td>

                    {/* Total Aug */}
                    <td className="px-2 text-right font-mono font-black border border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white">
                      {totals.totalAug.toLocaleString("en-IN")}
                    </td>

                    {/* Total Sep */}
                    <td className="px-2 text-right font-mono font-black border border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white">
                      {totals.totalSep.toLocaleString("en-IN")}
                    </td>

                    {/* Total 2025 */}
                    <td className="px-2 text-right font-mono font-black bg-[#FFFF00] text-slate-950 border border-slate-400 dark:border-slate-600">
                      {totals.total2025.toLocaleString("en-IN")}
                    </td>

                    {/* Total Target */}
                    <td className="px-2 text-right font-mono font-black bg-[#00B050] text-slate-950 border border-slate-400 dark:border-slate-600">
                      {totals.totalTarget.toLocaleString("en-IN")}
                    </td>

                    {/* Total Achieved */}
                    <td className="px-2 text-right font-mono font-black bg-[#FCE4D6] text-slate-950 border border-slate-400 dark:border-slate-600">
                      {totals.totalAchieved.toLocaleString("en-IN")}
                    </td>

                    {/* Avg Achieved % */}
                    <td className="px-1 text-center font-mono font-black border border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white">
                      {totals.avgAchPercent.toFixed(1)}%
                    </td>

                    {/* Total To Be Achieve */}
                    <td className="px-2 text-right font-mono font-black border border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white">
                      {totals.totalToBeAchieve.toLocaleString("en-IN")}
                    </td>

                    {/* Avg To Be Achieve % */}
                    <td className="px-1 text-center font-mono font-black border border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white">
                      {totals.avgToBeAchPercent.toFixed(1)}%
                    </td>

                    {/* Avg G/D % */}
                    <td className="px-1 text-center font-mono font-black border border-slate-400 dark:border-slate-600 text-rose-600">
                      {totals.avgGdPercent.toFixed(2)}%
                    </td>

                    {/* Total Closing Stk SP */}
                    <td className="px-2 text-right font-mono font-black bg-[#FCE4D6] text-slate-950 border border-slate-400 dark:border-slate-600">
                      {totals.totalClosingStk.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 pt-1 flex flex-col overflow-hidden animate-fadeIn">
          <SubcategoryTargetAgGrid
            rowData={sortedData}
            topSummary={topSummary}
            totals={totals}
          />
        </div>
      )}
    </div>
  );
}
