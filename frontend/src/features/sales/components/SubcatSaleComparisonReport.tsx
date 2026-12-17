import { useMemo } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import { BarChart3, CalendarDays, Layers, TrendingUp } from "lucide-react";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import GridTable from "../../../components/GridTable/GridTable";
import ErpLoader from "../../../components/ui/ErpLoader";
import type { OptionType } from "../../../context/FilterContext";
import { useSubcatSaleComparison } from "../hooks/useSubcatSaleComparison";

interface Props {
  state?: ReturnType<typeof useSubcatSaleComparison>;
}

export default function SubcatSaleComparisonReport({ state }: Props) {
  const defaultState = useSubcatSaleComparison();
  const {
    data,
    periods,
    availableMonths,
    activeMonth,
    summary,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
    localFilters,
  } = state || defaultState;

  const monthOptions: OptionType[] = useMemo(
    () => [
      { value: "ALL", label: `Auto (${activeMonth.monthName})` },
      ...availableMonths.map((m) => ({
        value: String(m.monthNo),
        label: `${m.monthName} (${m.yearsCount}Y)`,
      })),
    ],
    [availableMonths, activeMonth.monthName],
  );

  const yearsOptions: OptionType[] = useMemo(() => {
    const draftMonthNo =
      localFilters.draft.month && localFilters.draft.month !== "ALL"
        ? Number(localFilters.draft.month)
        : activeMonth.monthNo;
    const maxYears =
      availableMonths.find((m) => m.monthNo === draftMonthNo)?.yearsCount ||
      periods.length ||
      1;
    const opts: OptionType[] = [
      { value: "ALL", label: `All (${maxYears}Y)` },
    ];
    for (let y = maxYears - 1; y >= 1; y--) {
      opts.push({
        value: String(y),
        label: y === 1 ? "Latest Year (1Y)" : `Last ${y} Years (${y}Y)`,
      });
    }
    return opts;
  }, [availableMonths, localFilters.draft.month, activeMonth.monthNo, periods.length]);

  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    const yellowGroupHeaderClass =
      "bg-[#FFFF00] dark:bg-[#b8b000] text-red-600 dark:text-red-400 font-black text-xs text-center border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap";

    const charcoalHeaderClass =
      "bg-[#3B3B3B] dark:bg-[#252525] text-white font-black text-xs text-center border-r border-slate-500 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap";

    const blueLeftHeaderClass =
      "bg-[#44B3E1] dark:bg-[#1a4f68] text-black dark:text-sky-100 font-black text-xs text-left border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap";

    const blueCenterHeaderClass =
      "bg-[#44B3E1] dark:bg-[#1a4f68] text-black dark:text-sky-100 font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap";

    const orangeChildHeaderClass =
      "bg-[#F8A055] dark:bg-[#783c16] text-black dark:text-amber-100 font-black text-xs text-center border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap";

    const pinnedTotalCellClass =
      "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

    // Group 1: LOCAL/IMPORT- SUB-CATEGORY WISE spanning DEPARTMENT & CATEGORY
    const groupWise: ColGroupDef = {
      groupId: "groupWiseHeader",
      headerName: "LOCAL/IMPORT- SUB-CATEGORY WISE",
      headerClass:
        "bg-[#FFFF00] dark:bg-[#b8b000] text-red-600 dark:text-red-400 font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
      children: [
        {
          headerName: "DEPARTMENT",
          field: "department",
          width: 180,
          minWidth: 150,
          sortable: true,
          suppressMovable: true,
          wrapHeaderText: false,
          headerClass: blueLeftHeaderClass,
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
            }
            return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3.5 uppercase tracking-wide";
          },
          valueFormatter: (params: any) => String(params.value ?? ""),
        },
        {
          headerName: "CATEGORY",
          field: "category",
          width: 170,
          minWidth: 140,
          sortable: true,
          suppressMovable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-[#44B3E1] dark:bg-[#1a4f68] text-black dark:text-sky-100 font-black text-xs text-left border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              return `${pinnedTotalCellClass} !justify-start !pl-3`;
            }
            return "font-semibold text-xs text-left border-r-2 border-slate-300 dark:border-slate-700 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3 uppercase";
          },
          valueFormatter: (params: any) => String(params.value ?? ""),
        },
      ],
    };

    // Group 2: NO. OF STORE & TOTAL SALE spanning SUB CATEGORY & LOCAL/IMPORT
    const groupStoreAndTotal: ColGroupDef = {
      groupId: "groupStoreParentHeader",
      headerName: "NO. OF STORE",
      headerClass:
        "bg-[#FFFF00] dark:bg-[#b8b000] text-red-600 dark:text-red-400 font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
      children: [
        {
          groupId: "groupTotalSaleSubHeader",
          headerName: "TOTAL SALE",
          headerClass:
            "bg-[#3B3B3B] dark:bg-[#252525] text-white font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
          children: [
            {
              headerName: "SUB CATEGORY",
              field: "subCategory",
              width: 210,
              minWidth: 170,
              sortable: true,
              suppressMovable: true,
              wrapHeaderText: false,
              headerClass: blueLeftHeaderClass,
              cellClass: (params: any) => {
                if (params.node.isRowPinned()) {
                  return `${pinnedTotalCellClass} !justify-start !pl-3`;
                }
                return "font-semibold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3 uppercase";
              },
              valueFormatter: (params: any) => String(params.value ?? ""),
            },
            {
              headerName: "LOCAL/IMPORT",
              field: "localImport",
              width: 130,
              minWidth: 115,
              sortable: true,
              suppressMovable: true,
              wrapHeaderText: false,
              headerClass: blueCenterHeaderClass,
              cellClass: (params: any) => {
                if (params.node.isRowPinned()) {
                  return `${pinnedTotalCellClass} !justify-center`;
                }
                return "font-medium text-xs text-center border-r-2 border-slate-300 dark:border-slate-700 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center uppercase";
              },
              valueFormatter: (params: any) => String(params.value ?? ""),
            },
          ],
        },
      ],
    };

    const periodGroups: ColGroupDef[] = periods.map((period, idx) => {
      const isLast = idx === periods.length - 1;
      return {
        groupId: `subcat_${period.key}_store`,
        headerName: String(period.storeCount),
        headerClass: isLast
          ? `${yellowGroupHeaderClass} border-r-0`
          : yellowGroupHeaderClass,
        children: [
          {
            groupId: `subcat_${period.key}_total`,
            headerName: Math.round(period.totalSale).toLocaleString("en-IN"),
            headerClass: isLast
              ? `${charcoalHeaderClass} border-r-0`
              : charcoalHeaderClass,
            children: [
              {
                headerName: period.label,
                field: `values.${period.key}`,
                width: 145,
                minWidth: 120,
                sortable: true,
                type: "numericColumn",
                suppressMovable: true,
                headerClass: isLast
                  ? `${orangeChildHeaderClass} border-r-0`
                  : orangeChildHeaderClass,
                cellClass: (params: any) => {
                  if (params.node.isRowPinned()) {
                    return `${pinnedTotalCellClass} ${isLast ? "border-r-0" : ""} !justify-end !pr-3.5`;
                  }
                  return `font-semibold text-xs text-right ${isLast ? "border-r-0" : "border-r"} border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5`;
                },
                valueGetter: (params: any) =>
                  params.data?.values?.[period.key] ?? null,
                valueFormatter: (params: any) => {
                  if (params.value == null || params.value === "") return "0.00";
                  return Number(params.value).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                },
              },
            ],
          },
        ],
      };
    });

    return [groupWise, groupStoreAndTotal, ...periodGroups];
  }, [periods]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Layers size={12} className="text-primary shrink-0" />
              <span className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                {activeMonth.monthName} ({periods.length}Y)
              </span>
              {summary && (
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  • {summary.subcategoryCount} Subcats
                </span>
              )}
            </div>

            {summary && (
              <>
                <div className="hidden sm:flex items-center gap-1 h-7 px-2 rounded-md bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300">
                  <CalendarDays size={12} className="text-blue-500 shrink-0" />
                  <span className="text-[10px] font-medium text-blue-700/80 dark:text-blue-400">
                    {summary.latestYearLabel}:
                  </span>
                  <span className="text-[11px] font-black text-blue-900 dark:text-blue-200">
                    ₹{(summary.latestYearTotal / 10000000).toFixed(2)} Cr
                  </span>
                </div>

                {summary.yoyGrowthPct !== null && (
                  <div
                    className={`hidden md:flex items-center gap-1 h-7 px-2 rounded-md border ${
                      summary.yoyGrowthPct >= 0
                        ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300"
                        : "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-800/40 text-rose-800 dark:text-rose-300"
                    }`}
                  >
                    <TrendingUp size={12} className="shrink-0" />
                    <span className="text-[10px] font-medium">
                      YoY vs {summary.prevYearLabel}:
                    </span>
                    <span className="text-[11px] font-black">
                      {summary.yoyGrowthPct >= 0 ? "+" : ""}
                      {summary.yoyGrowthPct.toFixed(2)}%
                    </span>
                  </div>
                )}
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
        exportDisabled={periods.length === 0 || data.length === 0}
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
        showDateRange={false}
        showMonthSelect={true}
        monthOptions={monthOptions}
        showYearsSelect={true}
        yearsOptions={yearsOptions}
        showBranches={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showSourcing={true}
        showItemCode={false}
        showStatus={false}
      />

      {/* Main Grid View */}
      <div className="flex-1 min-h-0 relative">
        <div className="h-full w-full bg-white dark:bg-[#070a13] overflow-hidden flex flex-col">
          {isLoading && data.length === 0 ? (
            <ErpLoader
              variant="section"
              message="Loading Subcategory Sale Comparison..."
              subMessage="Aggregating multi-year monthly sales by subcategory & sourcing"
            />
          ) : periods.length === 0 || data.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <BarChart3 size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Subcategory Sale Comparison Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching sales records for the selected month or filters.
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
