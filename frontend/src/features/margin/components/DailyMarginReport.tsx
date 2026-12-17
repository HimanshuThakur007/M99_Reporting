import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import { BarChart3, CalendarDays, Layers, TrendingUp } from "lucide-react";
import GridTable from "../../../components/GridTable/GridTable";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import ErpLoader from "../../../components/ui/ErpLoader";
import { useDailyMarginReport } from "../hooks/useDailyMarginReport";

interface Props {
  state?: ReturnType<typeof useDailyMarginReport>;
}

export default function DailyMarginReport({ state }: Props) {
  const defaultState = useDailyMarginReport();
  const {
    data,
    pinnedBottomRowData,
    monthsList,
    summaryMetrics,
    isLoading,
    refreshData,
    exportToExcel,
    localFilters,
  } = state || defaultState;

  // Build AG Grid Column Definitions matching the user's uploaded spreadsheet format
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    // 1. First column: DATE with "MONTH" as top group header
    const dateColGroup: ColGroupDef = {
      headerName: "MONTH",
      headerClass:
        "bg-[#86D2F3] dark:bg-[#1a4a63] text-slate-900 dark:text-sky-100 font-black text-sm tracking-wide text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
      children: [
        {
          headerName: "DATE",
          field: "date",
          pinned: "left",
          width: 90,
          minWidth: 80,
          maxWidth: 100,
          sortable: false,
          suppressMovable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-[#86D2F3] dark:bg-[#1a4a63] text-slate-950 dark:text-sky-100 font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?.isMtdLabelRow) {
                return "bg-transparent text-transparent border-0";
              }
              return "bg-[#FFFF00] dark:bg-[#b5a300] text-black font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 border-t-2 border-b-2 border-slate-700 dark:border-slate-500 !flex !items-center !justify-center";
            }
            return "bg-[#86D2F3] dark:bg-[#1a4a63] font-bold text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 border-b border-slate-300 dark:border-slate-700 text-slate-900 dark:text-sky-100 !flex !items-center !justify-center";
          },
          valueFormatter: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?.isMtdLabelRow) return "";
              return "1 to 31";
            }
            return String(params.value ?? "");
          },
        },
      ],
    };

    // 2. Month Column Groups (Mar-26, Apr-26, May-26, Jun-26)
    const lastMonthKey = monthsList[monthsList.length - 1]?.key;

    const monthGroups: ColGroupDef[] = monthsList.map((m) => {
      const fieldKey = m.key;

      return {
        headerName: m.label,
        headerClass:
          "bg-[#86D2F3] dark:bg-[#1a4a63] text-slate-900 dark:text-sky-100 font-black text-sm tracking-wide text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
        children: [
          // LOCAL
          {
            headerName: "LOCAL",
            field: `${fieldKey}.local`,
            width: 105,
            minWidth: 95,
            sortable: false,
            type: "numericColumn",
            suppressMovable: true,
            headerClass:
              "bg-[#F8A055] dark:bg-[#6e3713] text-slate-950 dark:text-amber-100 font-extrabold text-xs text-center border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                if (params.data?.isMtdLabelRow) {
                  return fieldKey === lastMonthKey
                    ? "bg-[#FFFF00] dark:bg-[#b5a300] text-black font-black text-xs text-center border-l-2 border-t-2 border-b-2 border-slate-700 dark:border-slate-500 !flex !items-center !justify-center"
                    : "bg-transparent text-transparent border-0";
                }
                return "bg-[#FFFF00] dark:bg-[#b5a300] text-black font-black text-xs text-right border-r border-slate-400 dark:border-slate-600 border-t-2 border-b-2 border-slate-700 dark:border-slate-500 !flex !items-center !justify-end !pr-2.5";
              }
              const isNull = params.value === null || params.value === undefined;
              return `font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-2.5 ${
                isNull
                  ? "text-slate-400 dark:text-slate-600 bg-slate-50/50 dark:bg-slate-900/20"
                  : "text-slate-800 dark:text-slate-200"
              }`;
            },
            valueFormatter: (params: any) => {
              if (params.node.isRowPinned() && params.data?.isMtdLabelRow) {
                return fieldKey === lastMonthKey ? "MTD" : "";
              }
              if (params.value === null || params.value === undefined || params.value === "") return "-";
              return Number(params.value).toFixed(2);
            },
          },

          // IMPORT
          {
            headerName: "IMPORT",
            field: `${fieldKey}.import`,
            width: 105,
            minWidth: 95,
            sortable: false,
            type: "numericColumn",
            suppressMovable: true,
            headerClass:
              "bg-[#F8A055] dark:bg-[#6e3713] text-slate-950 dark:text-amber-100 font-extrabold text-xs text-center border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                if (params.data?.isMtdLabelRow) {
                  return fieldKey === lastMonthKey
                    ? "bg-[#FFFF00] dark:bg-[#b5a300] text-black font-black text-xs text-center border-t-2 border-b-2 border-slate-700 dark:border-slate-500 !flex !items-center !justify-center"
                    : "bg-transparent text-transparent border-0";
                }
                return "bg-[#FFFF00] dark:bg-[#b5a300] text-black font-black text-xs text-right border-r border-slate-400 dark:border-slate-600 border-t-2 border-b-2 border-slate-700 dark:border-slate-500 !flex !items-center !justify-end !pr-2.5";
              }
              const isNull = params.value === null || params.value === undefined;
              return `font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-2.5 ${
                isNull
                  ? "text-slate-400 dark:text-slate-600 bg-slate-50/50 dark:bg-slate-900/20"
                  : "text-slate-800 dark:text-slate-200"
              }`;
            },
            valueFormatter: (params: any) => {
              if (params.node.isRowPinned() && params.data?.isMtdLabelRow) {
                return fieldKey === lastMonthKey ? "MGN" : "";
              }
              if (params.value === null || params.value === undefined || params.value === "") return "-";
              return Number(params.value).toFixed(2);
            },
          },

          // TOTAL
          {
            headerName: "TOTAL",
            field: `${fieldKey}.total`,
            width: 110,
            minWidth: 100,
            sortable: false,
            type: "numericColumn",
            suppressMovable: true,
            headerClass:
              "bg-[#F8A055] dark:bg-[#6e3713] text-slate-950 dark:text-amber-100 font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                if (params.data?.isMtdLabelRow) {
                  return fieldKey === lastMonthKey
                    ? "bg-[#FFFF00] dark:bg-[#b5a300] text-black font-black text-xs text-center border-r-2 border-t-2 border-b-2 border-slate-700 dark:border-slate-500 !flex !items-center !justify-center"
                    : "bg-transparent text-transparent border-0";
                }
                return "bg-[#FFFF00] dark:bg-[#b5a300] text-black font-black text-xs text-right border-r-2 border-slate-700 dark:border-slate-500 border-t-2 border-b-2 border-slate-700 dark:border-slate-500 !flex !items-center !justify-end !pr-2.5";
              }
              const isNull = params.value === null || params.value === undefined;
              return `font-bold text-xs text-right border-r-2 border-slate-700 dark:border-slate-500 border-b border-slate-200 dark:border-slate-800 bg-sky-50/20 dark:bg-sky-950/10 !flex !items-center !justify-end !pr-2.5 ${
                isNull ? "text-slate-400 dark:text-slate-600" : "text-slate-900 dark:text-slate-100 font-extrabold"
              }`;
            },
            valueFormatter: (params: any) => {
              if (params.node.isRowPinned() && params.data?.isMtdLabelRow) {
                return fieldKey === lastMonthKey ? "%" : "";
              }
              if (params.value === null || params.value === undefined || params.value === "") return "-";
              return Number(params.value).toFixed(2);
            },
          },
        ],
      };
    });

    return [dateColGroup, ...monthGroups];
  }, [monthsList]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <CalendarDays size={12} className="text-primary shrink-0" />
              <span className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                {monthsList.length} {monthsList.length === 1 ? "Month" : "Months"}
              </span>
              {summaryMetrics && (
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  • {summaryMetrics.activeDaysCount}d
                </span>
              )}
            </div>

            {summaryMetrics && (
              <>
                <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
                  <TrendingUp size={12} className="text-emerald-500 shrink-0" />
                  <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                    {summaryMetrics.currentMonthName} MTD:
                  </span>
                  <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                    {summaryMetrics.currentMonthMtd.toFixed(2)}%
                  </span>
                </div>

                <div className="hidden md:flex items-center gap-1 h-7 px-2 rounded-md bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300">
                  <Layers size={12} className="text-blue-500 shrink-0" />
                  <span className="text-[10px] font-medium text-blue-700/80 dark:text-blue-400">
                    Local:
                  </span>
                  <span className="text-[11px] font-black text-blue-900 dark:text-blue-200">
                    {summaryMetrics.avgLocalMargin.toFixed(2)}%
                  </span>
                </div>

                <div className="hidden lg:flex items-center gap-1 h-7 px-2 rounded-md bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 text-amber-800 dark:text-amber-300">
                  <BarChart3 size={12} className="text-amber-500 shrink-0" />
                  <span className="text-[10px] font-medium text-amber-700/80 dark:text-amber-400">
                    Import:
                  </span>
                  <span className="text-[11px] font-black text-amber-900 dark:text-amber-200">
                    {summaryMetrics.avgImportMargin.toFixed(2)}%
                  </span>
                </div>
              </>
            )}
          </div>
        }
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        onRefresh={refreshData}
        isRefreshing={isLoading}
        refreshDisabled={isLoading}
        onExport={exportToExcel}
        exportDisabled={monthsList.length === 0 || data.length === 0}
      />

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
        showItemCode={false}
        showStatus={false}
        showSourcing={false}
      />

      {/* Main Grid View */}
      <div className="flex-1 min-h-0 relative">
        <div className="h-full w-full bg-white dark:bg-[#070a13] overflow-hidden flex flex-col">
          {isLoading && data.length === 0 ? (
            <ErpLoader
              variant="section"
              message="Loading Daily Margin Report..."
              subMessage="Calculating daily local, import & blended margin %"
            />
          ) : monthsList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <BarChart3 size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Margin Data Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No daily margin records matched the selected date range or filters.
              </p>
            </div>
          ) : (
            <GridTable
              columnDefs={columnDefs}
              rowData={data}
              pinnedBottomRowData={pinnedBottomRowData}
              loading={isLoading}
              compact={true}
              height="100%"
              showToolbar={false}
              autoSizeColumns={false}
            />
          )}
        </div>
      </div>
    </div>
  );
}
