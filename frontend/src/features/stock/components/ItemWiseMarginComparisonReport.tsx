import ReportColumnsButton from "../../../components/GridTable/ReportColumnsButton";
import { useMemo } from "react";
import {
  RefreshCw,
  FileSpreadsheet,
  Package,
  CheckCircle2,
  TrendingUp,
  Layers,
  Loader2,
  SlidersHorizontal,
} from "lucide-react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useItemWiseMarginComparison } from "../hooks/useItemWiseMarginComparison";

interface Props {
  state?: ReturnType<typeof useItemWiseMarginComparison>;
}

export default function ItemWiseMarginComparisonReport({ state }: Props) {
  const defaultState = useItemWiseMarginComparison();
  const {
    rowData,
    months,
    summaryMetrics,
    pinnedBottomRowData,
    totalRecords,
    limit,
    setLimit,
    loadMore,
    page,
    isLoading,
    isFetching,
    isExporting,
    refreshData,
    exportToExcel,
    localFilters,
  } = state || defaultState;

  // Build Column Definitions for AG Grid matching exact original table style
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    // 1. Static Item & Sourcing Columns (Direct columns without parent header)
    const staticColumns: ColDef[] = [
      {
        headerName: "DEPARTMENT",
        field: "department",
        pinned: "left",
        width: 160,
        minWidth: 140,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-semibold text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "CATEGORY",
        field: "category",
        pinned: "left",
        width: 180,
        minWidth: 160,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-medium text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "SUB CATEGORY",
        field: "subCategory",
        pinned: "left",
        width: 170,
        minWidth: 150,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold border-r-2 border-slate-400 dark:border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700"
            : "text-slate-700 dark:text-slate-300 border-r-2 border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "GST CATEGORY",
        field: "gstCategory",
        width: 140,
        minWidth: 125,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "text-center text-slate-600 dark:text-slate-400 font-mono text-xs border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "LAUNCH MONTH",
        field: "launchMonth",
        width: 140,
        minWidth: 125,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "text-center text-slate-600 dark:text-slate-300 font-mono text-xs border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "ACTIVE / INACTIVE",
        field: "status",
        width: 180,
        minWidth: 160,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "text-center font-semibold text-xs text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "IMP / LOCAL",
        field: "impLocal",
        width: 130,
        minWidth: 115,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "text-center font-semibold text-xs text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "ITEM CODE",
        field: "itemCode",
        width: 160,
        minWidth: 140,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-center text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-mono font-bold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "ITEM DESCRIPTION",
        field: "itemDescription",
        width: 420,
        minWidth: 320,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-bold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-semibold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "VENDOR NAME",
        field: "vendorName",
        width: 380,
        minWidth: 280,
        sortable: true,
        wrapHeaderText: false,
        headerClass: "bg-primary text-white font-bold border-r-2 border-slate-400 dark:border-slate-600",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600"
            : "font-medium text-slate-700 dark:text-slate-300 border-r-2 border-slate-300 dark:border-slate-700",
      },
    ];

    // 2. Margin Comparison Groups with default column headers and distinct group headers
    const marginGroups: ColGroupDef[] = months.map((m) => ({
      headerName: `${m.label} (${m.avgMargin != null ? Number(m.avgMargin).toFixed(2) : "0.00"}%)`,
      headerClass:
        "bg-[#F8CBAD] dark:bg-[#522915] text-[#C00000] dark:text-amber-200 font-black text-xs text-center border-l border-orange-300 dark:border-orange-800",
      children: [
        {
          headerName: "MGN%",
          field: m.key,
          width: 135,
          minWidth: 120,
          sortable: true,
          type: "numericColumn",
          wrapHeaderText: false,
          headerClass: "bg-primary text-white font-bold text-right text-xs border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "font-black text-right text-sm text-slate-900 dark:text-slate-100 bg-[#FCE4D6] dark:bg-[#3d2013] border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-400 dark:border-slate-600"
              : "bg-[#FDF2E9] dark:bg-[#382319]/40 font-bold text-right text-slate-900 dark:text-amber-100 border-r border-orange-200/60 dark:border-orange-950",
          valueFormatter: (params: any) => {
            if (params.value == null || params.value === "") return "-";
            return `${Number(params.value).toFixed(2)}%`;
          },
        },
      ],
    }));

    return [...staticColumns, ...marginGroups];
  }, [months]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Top Toolbar matching Day Wise Stock & Sale Report style */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Side: Summary Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Total / Loaded Items */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750 text-slate-600 dark:text-slate-300 shadow-3xs">
              <Package size={13} className="text-slate-400 shrink-0" />
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Items:
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Loaded {rowData.length.toLocaleString()} of {totalRecords.toLocaleString()}
              </span>
            </div>

            {/* Active Items */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 shadow-3xs">
              <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Active:
              </span>
              <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                {summaryMetrics.activeCount.toLocaleString()}
              </span>
            </div>

            {/* Local / Import Ratio */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 shadow-3xs">
              <Layers size={13} className="text-blue-500 shrink-0" />
              <span className="text-[11px] font-medium text-blue-700/80 dark:text-blue-400">
                Local / Import:
              </span>
              <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
                {summaryMetrics.localCount.toLocaleString()} / {summaryMetrics.importCount.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Right Side: Rows Per Scroll + Quick Search + Refresh + Export */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Rows Per Scroll Selector */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 shadow-3xs text-xs">
              <label
                htmlFor="margin-row-limit"
                className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider whitespace-nowrap"
              >
                Rows:
              </label>
              <select
                id="margin-row-limit"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value={100}>100</option>
                <option value={250}>250</option>
                <option value={500}>500 (Default)</option>
                <option value={1000}>1000</option>
              </select>
            </div>

            {/* Filters Toggle Button */}
            <ReportColumnsButton />
            <button
              type="button"
              onClick={() => localFilters.setShowFiltersBar((prev) => !prev)}
              className={`flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                localFilters.showFiltersBar || localFilters.activeFiltersCount > 0
                  ? "bg-primary text-white border-transparent shadow-xs"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60"
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Filters</span>
              {localFilters.activeFiltersCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-black text-primary">
                  {localFilters.activeFiltersCount}
                </span>
              )}
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={refreshData}
              title="Refresh Data"
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-3xs transition-colors cursor-pointer"
            >
              <RefreshCw
                size={12}
                className={isFetching ? "animate-spin text-primary" : ""}
              />
            </button>

            {/* Excel Button */}
            <button
              type="button"
              onClick={exportToExcel}
              disabled={rowData.length === 0 || isExporting}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 shadow-3xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {isExporting ? (
                <Loader2
                  size={12}
                  className="animate-spin text-emerald-600 dark:text-emerald-400"
                />
              ) : (
                <FileSpreadsheet
                  size={12}
                  className="text-emerald-600 dark:text-emerald-400"
                />
              )}
              <span>{isExporting ? "Exporting..." : "Excel"}</span>
            </button>
          </div>
        </div>
      </div>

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
        showItemCode={true}
        showBranches={false}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showStatus={true}
        showSourcing={true}
      />

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#070a13] flex flex-col overflow-hidden">
          {isLoading && rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Loading Real Item Margins...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating item master and monthly sales margins from internal database
              </p>
            </div>
          ) : rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <TrendingUp size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Matching Items Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Try clearing your search query or adjusting your filters in the drawer.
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
                onLoadMore={loadMore}
                loading={isLoading && page === 1}
                isLoadingMore={isFetching && page > 1}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
