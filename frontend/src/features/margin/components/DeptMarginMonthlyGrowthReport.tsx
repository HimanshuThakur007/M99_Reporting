import { useMemo } from "react";
import {
  Search,
  RefreshCw,
  FileSpreadsheet,
  Building2,
  TrendingUp,
  Target,
  Percent,
  Layers,
} from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useDeptMarginMonthlyGrowth } from "../hooks/useDeptMarginMonthlyGrowth";

interface Props {
  state?: ReturnType<typeof useDeptMarginMonthlyGrowth>;
}

export default function DeptMarginMonthlyGrowthReport({ state }: Props) {
  const defaultState = useDeptMarginMonthlyGrowth();
  const {
    rowData,
    summaryMetrics,
    pinnedBottomRowData,
    departmentOptions,
    categoryOptions,
    searchQuery,
    setSearchQuery,
    departmentFilter,
    setDepartmentFilter,
    categoryFilter,
    setCategoryFilter,
    impLocalFilter,
    setImpLocalFilter,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  // Helper for growth cell styling
  const growthCellClass = (params: any) => {
    if (params.node.isRowPinned()) {
      return "font-black text-right text-xs bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-400 dark:border-slate-600";
    }
    const val = Number(params.value);
    if (val > 0) {
      return "bg-[#E2EFDA] dark:bg-[#183321] text-[#006100] dark:text-emerald-300 font-extrabold text-right text-xs border-r border-slate-300 dark:border-slate-700";
    }
    if (val < 0) {
      return "bg-[#FCE4D6] dark:bg-[#401d18] text-[#C00000] dark:text-rose-300 font-extrabold text-right text-xs border-r border-slate-300 dark:border-slate-700";
    }
    return "text-slate-600 dark:text-slate-300 font-medium text-right text-xs border-r border-slate-200 dark:border-slate-800";
  };

  const marginCellClass = (params: any) => {
    if (params.node.isRowPinned()) {
      return "font-black text-right text-xs bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-400 dark:border-slate-600";
    }
    return "font-semibold text-right text-xs text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800";
  };

  const columnDefs: ColDef[] = useMemo(() => {
    return [
      {
        headerName: "DEPARTMENT",
        field: "department",
        pinned: "left",
        width: 220,
        minWidth: 200,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 text-xs tracking-wider"
            : "font-bold text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800 text-xs",
      },
      {
        headerName: "IMP / LOCAL",
        field: "impLocal",
        pinned: "left",
        width: 140,
        minWidth: 125,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold text-center border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return "bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 text-center";
          }
          const isImport = params.value === "IMPORT";
          return `text-center font-bold text-xs border-r border-slate-200 dark:border-slate-800 ${
            isImport
              ? "text-blue-700 dark:text-blue-400"
              : "text-emerald-700 dark:text-emerald-400"
          }`;
        },
      },
      {
        headerName: "CATEGORY",
        field: "category",
        width: 160,
        minWidth: 140,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700"
            : "text-slate-600 dark:text-slate-400 text-xs border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "SUB CATEGORY",
        field: "subCategory",
        width: 160,
        minWidth: 140,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold border-r-2 border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600"
            : "text-slate-600 dark:text-slate-400 text-xs border-r-2 border-slate-300 dark:border-slate-700",
      },
      {
        headerName: "TARGET MARGIN",
        field: "targetMargin",
        width: 160,
        minWidth: 145,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right text-xs text-black bg-[#FFD966] border-r-2 border-slate-500 border-t-2 border-b-2 border-slate-400"
            : "bg-[#FFD966]/90 dark:bg-[#785b00]/50 font-black text-right text-xs text-black dark:text-amber-100 border-r-2 border-amber-400/80 dark:border-amber-700",
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Jul-25",
        field: "jul25",
        width: 120,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#9BC2E6] dark:bg-[#1a3854] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Aug-25",
        field: "aug25",
        width: 120,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#9BC2E6] dark:bg-[#1a3854] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last Month",
        field: "growthAug",
        width: 200,
        minWidth: 185,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-700 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },
      {
        headerName: "Sep-25",
        field: "sep25",
        width: 120,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#5B9BD5] dark:bg-[#204068] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last Month",
        field: "growthSep",
        width: 200,
        minWidth: 185,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-700 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },
      {
        headerName: "Oct-25",
        field: "oct25",
        width: 120,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#4F81BD] dark:bg-[#203652] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last Month",
        field: "growthOct",
        width: 200,
        minWidth: 185,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-700 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },
      {
        headerName: "Nov-25",
        field: "nov25",
        width: 120,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#2F5597] dark:bg-[#1a2f54] text-white font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last Month",
        field: "growthNov",
        width: 200,
        minWidth: 185,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-700 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },
    ];
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Top Toolbar */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Side: Summary Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Total Departments */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750 text-slate-600 dark:text-slate-300 shadow-3xs">
              <Building2 size={13} className="text-slate-400 shrink-0" />
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Departments:
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {summaryMetrics.totalDepartments}
              </span>
            </div>

            {/* Target Margin Average */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-300/80 dark:border-amber-700/50 text-amber-900 dark:text-amber-200 shadow-3xs">
              <Target size={13} className="text-amber-600 shrink-0" />
              <span className="text-[11px] font-medium text-amber-800 dark:text-amber-400">
                Avg Target:
              </span>
              <span className="text-xs font-black text-amber-950 dark:text-amber-100">
                {summaryMetrics.avgTargetMargin}%
              </span>
            </div>

            {/* Latest (Nov-25) Margin Average */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 shadow-3xs">
              <Percent size={13} className="text-blue-500 shrink-0" />
              <span className="text-[11px] font-medium text-blue-700/80 dark:text-blue-400">
                Nov-25 Avg:
              </span>
              <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
                {summaryMetrics.avgLatestMargin}%
              </span>
            </div>

            {/* Nov Growth Average */}
            <div
              className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg border shadow-3xs ${
                summaryMetrics.avgNovGrowth >= 0
                  ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300"
                  : "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-800/40 text-rose-800 dark:text-rose-300"
              }`}
            >
              <TrendingUp
                size={13}
                className={
                  summaryMetrics.avgNovGrowth >= 0
                    ? "text-emerald-500 shrink-0"
                    : "text-rose-500 shrink-0"
                }
              />
              <span className="text-[11px] font-medium">Nov Growth:</span>
              <span className="text-xs font-black">
                {summaryMetrics.avgNovGrowth > 0 ? "+" : ""}
                {summaryMetrics.avgNovGrowth}%
              </span>
            </div>

            {/* Local / Import Count */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/40 text-indigo-800 dark:text-indigo-300 shadow-3xs">
              <Layers size={13} className="text-indigo-500 shrink-0" />
              <span className="text-[11px] font-medium text-indigo-700/80 dark:text-indigo-400">
                Local / Import:
              </span>
              <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                {summaryMetrics.localCount} / {summaryMetrics.importCount}
              </span>
            </div>
          </div>

          {/* Right Side: Quick Search + Filters + Refresh + Export */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Filter Search */}
            <div className="relative flex items-center">
              <Search
                size={13}
                className="absolute left-2.5 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Dept, Category, Sub Category..."
                className="h-8 pl-8 pr-3 rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-primary shadow-3xs w-56 transition-all"
              />
            </div>

            {/* Department Filter */}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer shadow-3xs max-w-[160px]"
            >
              <option value="ALL">All Departments</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer shadow-3xs max-w-[160px]"
            >
              <option value="ALL">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {/* Imp / Local Filter */}
            <select
              value={impLocalFilter}
              onChange={(e) => setImpLocalFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer shadow-3xs"
            >
              <option value="ALL">All Sourcing</option>
              <option value="LOCAL">Local</option>
              <option value="IMPORT">Import</option>
            </select>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={refreshData}
              title="Refresh Data"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-3xs transition-colors cursor-pointer"
            >
              <RefreshCw
                size={13}
                className={`transition-transform duration-500 ${
                  isLoading ? "animate-spin text-primary" : ""
                }`}
              />
            </button>

            {/* Export to Excel */}
            <button
              type="button"
              onClick={exportToExcel}
              className="h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-3xs transition-colors cursor-pointer"
            >
              <FileSpreadsheet
                size={13}
                className="text-emerald-600 dark:text-emerald-400"
              />
              <span>Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Building2 size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Matching Departments Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Try clearing your search query or adjusting your filters.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <GridTable
                rowData={rowData}
                columnDefs={columnDefs}
                pinnedBottomRowData={pinnedBottomRowData}
                compact={true}
                height="100%"
                showToolbar={false}
                autoSizeColumns={false}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
