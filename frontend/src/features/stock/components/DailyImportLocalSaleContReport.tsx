import { useMemo } from "react";
import {
  FileSpreadsheet,
  RefreshCw,
  TrendingUp,
  Layers,
  Calendar,
  SlidersHorizontal,
} from "lucide-react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { formatINR } from "../../targetAchievement/utils/formatters";
import { useDailyImportLocalSaleCont } from "../hooks/useDailyImportLocalSaleCont";

interface Props {
  state?: ReturnType<typeof useDailyImportLocalSaleCont>;
}

export default function DailyImportLocalSaleContReport({ state }: Props) {
  const defaultState = useDailyImportLocalSaleCont();
  const {
    rowData,
    pinnedBottomRowData,
    summaryMetrics,
    monthsList,
    isLoading,
    refreshData,
    exportToExcel,
    localFilters,
    minDate,
    maxDate,
  } = state || defaultState;

  // Build Column Definitions matching the user's color combination
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    return monthsList.map((m) => {
      const prefix = m.id;

      // Group Header (Level 1): Vivid Orange Theme with Month Separator line
      const groupDef: ColGroupDef = {
        headerName: m.label,
        headerClass:
          "bg-[#E26B00] dark:bg-[#993D00] text-white font-black text-xs tracking-wider text-center month-separator-border ag-header-cell-nowrap !whitespace-nowrap",
        children: [
          // 1. Date Column
          {
            headerName: "Date",
            field: `${prefix}_date`,
            width: 110,
            minWidth: 105,
            sortable: true,
            suppressMovable: true,
            wrapHeaderText: false,
            autoHeaderHeight: false,
            headerClass:
              "bg-[#F8CBAD] dark:bg-[#4a2717] text-slate-900 dark:text-amber-100 font-extrabold text-xs text-center ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return "text-center font-black text-xs";
              }
              const isHyphen = params.value === "-";
              return isHyphen
                ? "text-center text-slate-400 dark:text-slate-600 font-semibold"
                : "text-center font-bold text-xs text-slate-700 dark:text-slate-200";
            },
          },

          // 2. Total Sale Column
          {
            headerName: "Total Sale",
            field: `${prefix}_totalSale`,
            width: 130,
            minWidth: 125,
            sortable: true,
            type: "numericColumn",
            suppressMovable: true,
            wrapHeaderText: false,
            autoHeaderHeight: false,
            headerClass:
              "bg-[#F8CBAD] dark:bg-[#4a2717] text-slate-900 dark:text-amber-100 font-extrabold text-xs text-right ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return "text-right font-black text-xs";
              }
              const val = params.value;
              if (val === null || val === undefined) {
                return "text-center text-slate-400 dark:text-slate-600";
              }
              return "font-bold text-right text-xs text-slate-900 dark:text-slate-100 bg-slate-50/50 dark:bg-slate-900/30";
            },
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined) return "-";
              return Number(params.value).toLocaleString("en-IN");
            },
          },

          // 3. Local Sale Column
          {
            headerName: "Local Sale",
            field: `${prefix}_localSale`,
            width: 130,
            minWidth: 125,
            sortable: true,
            type: "numericColumn",
            suppressMovable: true,
            wrapHeaderText: false,
            autoHeaderHeight: false,
            headerClass:
              "bg-[#F8CBAD] dark:bg-[#4a2717] text-slate-900 dark:text-amber-100 font-extrabold text-xs text-right ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return "text-right font-black text-xs";
              }
              const val = params.value;
              if (val === null || val === undefined) {
                return "text-center text-slate-400 dark:text-slate-600";
              }
              return "font-semibold text-right text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/10";
            },
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined) return "-";
              return Number(params.value).toLocaleString("en-IN");
            },
          },

          // 4. Import Sale Column
          {
            headerName: "Import Sale",
            field: `${prefix}_importSale`,
            width: 130,
            minWidth: 125,
            sortable: true,
            type: "numericColumn",
            suppressMovable: true,
            wrapHeaderText: false,
            autoHeaderHeight: false,
            headerClass:
              "bg-[#F8CBAD] dark:bg-[#4a2717] text-slate-900 dark:text-amber-100 font-extrabold text-xs text-right ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return "text-right font-black text-xs";
              }
              const val = params.value;
              if (val === null || val === undefined) {
                return "text-center text-slate-400 dark:text-slate-600";
              }
              return "font-semibold text-right text-xs text-blue-800 dark:text-blue-300 bg-blue-50/20 dark:bg-blue-950/10";
            },
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined) return "-";
              return Number(params.value).toLocaleString("en-IN");
            },
          },

          // 5. Local Cont % Column
          {
            headerName: "Local Cont %",
            field: `${prefix}_localCont`,
            width: 140,
            minWidth: 135,
            sortable: true,
            type: "numericColumn",
            suppressMovable: true,
            wrapHeaderText: false,
            autoHeaderHeight: false,
            headerClass:
              "bg-[#F8CBAD] dark:bg-[#4a2717] text-slate-900 dark:text-amber-100 font-extrabold text-xs text-right ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return "text-right font-black text-xs";
              }
              const val = params.value;
              if (val === null || val === undefined) {
                return "text-center text-slate-400 dark:text-slate-600";
              }
              return "font-extrabold text-right text-xs text-emerald-700 dark:text-emerald-400";
            },
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined) return "-";
              return `${Number(params.value).toFixed(2)}%`;
            },
          },

          // 6. Import Cont % Column (with prominent month separator line on the right)
          {
            headerName: "Import Cont %",
            field: `${prefix}_importCont`,
            width: 140,
            minWidth: 135,
            sortable: true,
            type: "numericColumn",
            suppressMovable: true,
            wrapHeaderText: false,
            autoHeaderHeight: false,
            headerClass:
              "bg-[#F8CBAD] dark:bg-[#4a2717] text-slate-900 dark:text-amber-100 font-extrabold text-xs text-right month-separator-border ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return "text-right font-black text-xs month-separator-border";
              }
              const val = params.value;
              if (val === null || val === undefined) {
                return "text-center text-slate-400 dark:text-slate-600 month-separator-border";
              }
              return "font-extrabold text-right text-xs text-blue-700 dark:text-blue-400 month-separator-border";
            },
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined) return "-";
              return `${Number(params.value).toFixed(2)}%`;
            },
          },
        ],
      };

      return groupDef;
    });
  }, [monthsList]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Top Toolbar styled exactly like Day Wise Opening Stock and Sale Report Store Wise */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Side: Summary Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Total Sale Badge */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200/80 dark:border-orange-800/40 text-orange-800 dark:text-orange-300 shadow-3xs">
              <TrendingUp size={13} className="text-orange-500 shrink-0" />
              <span className="text-[11px] font-medium text-orange-700/80 dark:text-orange-400">
                Total Sale:
              </span>
              <span className="text-xs font-black text-orange-900 dark:text-orange-200">
                {formatINR(summaryMetrics.totalSaleAllMonths)}
              </span>
            </div>

            {/* 2. Total Local Sale Badge */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 shadow-3xs">
              <Layers size={13} className="text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Local Sale:
              </span>
              <span className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                {formatINR(summaryMetrics.totalLocalSaleAllMonths)}
              </span>
            </div>
          </div>

          {/* Right Side: Filters + Refresh + Excel */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Filters Toggle Button */}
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
                className={isLoading ? "animate-spin text-primary" : ""}
              />
            </button>

            {/* Excel Button */}
            <button
              type="button"
              onClick={exportToExcel}
              disabled={rowData.length === 0}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 shadow-3xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <FileSpreadsheet
                size={12}
                className="text-emerald-600 dark:text-emerald-400"
              />
              <span>Excel</span>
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
        showBranches={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        minDate={minDate}
        maxDate={maxDate}
      />

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Calendar size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Day Wise Sales Data Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No sales records available to display.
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
