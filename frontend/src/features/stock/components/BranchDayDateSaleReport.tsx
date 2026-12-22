import { useMemo } from "react";
import { AlertCircle, Calendar, RefreshCw, Store, TrendingUp } from "lucide-react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import GridTable from "../../../components/GridTable/GridTable";
import { formatINR } from "../../targetAchievement/utils/formatters";
import { useBranchDayDateSale } from "../hooks/useBranchDayDateSale";

const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function getMonthShortName(dateStr: string): string {
  const m = parseInt(dateStr.split("-")[1], 10);
  return MONTH_NAMES_SHORT[m - 1] || "";
}

export default function BranchDayDateSaleReport() {
  const {
    rowData,
    days,
    summaryMetrics,
    isLoading,
    isExporting,
    errorMessage,
    rowLimit,
    setRowLimit,
    refreshData,
    exportToExcel,
    localFilters,
  } = useBranchDayDateSale();

  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    const pinnedStoreGroup: ColGroupDef = {
      headerName: "BRANCH DETAILS",
      headerClass:
        "bg-[#E2EFDA] dark:bg-[#152e1c] text-[#1F4E78] dark:text-emerald-300 font-black text-sm tracking-wide text-center border-r-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "SR. No.",
          headerTooltip: "SR. No.",
          field: "srNo",
          pinned: "left",
          suppressMovable: true,
          width: 75,
          minWidth: 65,
          sortable: true,
          headerClass: "bg-primary text-white font-bold text-center",
          valueGetter: (params: any) => {
            if (params.node.isRowPinned()) return "";
            return (
              params.data?.srNo ??
              (params.node.rowIndex != null ? params.node.rowIndex + 1 : "")
            );
          },
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "font-black text-center text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-bold text-center text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "BRANCH / STORE",
          headerTooltip: "BRANCH / STORE",
          field: "storeName",
          pinned: "left",
          suppressMovable: true,
          width: 280,
          minWidth: 230,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-300 dark:border-slate-700",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "bg-white dark:bg-[#070a13] border-none border-r border-slate-300 dark:border-slate-700";
              }
              return "font-black text-right text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 pr-4 border-r border-slate-300 dark:border-slate-700";
            }
            return "font-extrabold text-slate-900 dark:text-slate-100 border-r border-slate-300 dark:border-slate-700";
          },
        },
        {
          headerName: "REGION",
          headerTooltip: "REGION",
          field: "region",
          pinned: "left",
          suppressMovable: true,
          width: 110,
          minWidth: 95,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-300 dark:border-slate-700",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "font-black text-center text-xs text-[#1F4E78] dark:text-sky-200 bg-[#BDD7EE] dark:bg-[#1e3a5f] border-t-2 border-b-2 border-slate-400 dark:border-slate-700";
              }
              return "bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
            }
            return "font-semibold text-center text-slate-600 dark:text-slate-300 border-r border-slate-300 dark:border-slate-700";
          },
        },
        {
          headerName: "TOTAL SALE",
          headerTooltip: "TOTAL SALE",
          field: "totalSale",
          pinned: "left",
          suppressMovable: true,
          width: 155,
          minWidth: 140,
          sortable: true,
          type: "numericColumn",
          headerClass:
            "bg-emerald-600 dark:bg-emerald-800 text-white font-black text-right border-r-2 border-slate-400 dark:border-slate-600",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "font-black text-right text-xs text-slate-950 dark:text-white bg-[#BDD7EE] dark:bg-[#1e3a5f] border-t-2 border-b-2 border-slate-400 dark:border-slate-700 border-r-2";
              }
              return "font-black text-right text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/50 border-r-2 border-emerald-300 dark:border-emerald-700";
            }
            return "font-black text-right text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 border-r-2 border-slate-400 dark:border-slate-600";
          },
          valueFormatter: (params: any) => {
            if (params.value === null || params.value === undefined || params.value === "")
              return "-";
            return formatINR(Number(params.value));
          },
        },
      ],
    };

    const dayGroups: ColGroupDef[] = days.map((day: any) => {
      const dayNum = parseInt(day.dateStr.split("-")[2], 10);
      const monthShort = getMonthShortName(day.dateStr);
      const isWk = day.isWeekend;

      return {
        headerName: day.dayName.toUpperCase(),
        headerClass: isWk
          ? "bg-[#F8CBAD] dark:bg-[#5c341b] text-red-700 dark:text-rose-300 font-black text-xs text-center border-l border-orange-200 dark:border-orange-900"
          : "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-200 font-bold text-xs text-center border-l border-slate-200 dark:border-slate-800",
        children: [
          {
            field: `day_${day.dateStr}`,
            headerName: `${dayNum}-${monthShort}`,
            headerTooltip: `${day.dayName.toUpperCase()} (${dayNum}-${monthShort})`,
            suppressMovable: true,
            width: 110,
            minWidth: 100,
            sortable: true,
            type: "numericColumn",
            headerClass: isWk
              ? "bg-[#FCE4D6] dark:bg-[#3d2013] text-red-700 dark:text-amber-200 font-black text-right text-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-right text-xs",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                if (params.data?._isGrandTotal) {
                  if (params.value === "WEEKEND TOTAL") {
                    return "bg-[#A9D08E] dark:bg-[#274e13] text-[#1F4E78] dark:text-emerald-200 font-black text-center text-xs border-t-2 border-b-2 border-slate-400 dark:border-slate-700";
                  }
                  if (typeof params.value === "number" && params.value > 0) {
                    return "bg-[#A9D08E] dark:bg-[#274e13] text-slate-950 dark:text-white font-black text-right text-xs border-t-2 border-b-2 border-slate-400 dark:border-slate-700";
                  }
                  return "bg-white dark:bg-[#070a13] border-none";
                }
                return isWk
                  ? "font-black text-right text-xs text-slate-900 dark:text-amber-100 bg-[#FCE4D6] dark:bg-[#3d2013] border-r border-orange-200 dark:border-orange-900"
                  : "font-black text-right text-xs text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700";
              }
              return isWk
                ? "font-bold text-right text-xs text-slate-900 dark:text-amber-200 bg-[#FCE4D6]/50 dark:bg-[#3d2013]/40 border-r border-orange-100 dark:border-orange-950"
                : "font-medium text-right text-xs text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-850";
            },
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined || params.value === "")
                return "-";
              if (typeof params.value === "string") return params.value;
              return Math.round(Number(params.value)).toLocaleString("en-IN");
            },
          },
        ],
      };
    });

    return [pinnedStoreGroup, ...dayGroups];
  }, [days]);

  const pinnedBottomRowData = useMemo(() => {
    if (rowData.length === 0 || days.length === 0) return [];

    let totalSale = 0;
    const dailyTotals: Record<string, number> = {};
    days.forEach((day: any) => {
      dailyTotals[day.dateStr] = 0;
    });

    rowData.forEach((row: any) => {
      totalSale += Number(row.totalSale || 0);
      days.forEach((day: any) => {
        dailyTotals[day.dateStr] += Number(row.sales?.[day.dateStr] || 0);
      });
    });

    const totalRow: any = {
      _rowType: "total",
      srNo: "",
      storeName: `TOTAL (${rowData.length} BRANCHES):`,
      region: "",
      totalSale,
    };

    days.forEach((day: any) => {
      totalRow[`day_${day.dateStr}`] = dailyTotals[day.dateStr];
    });

    const grandTotalRow: any = {
      _rowType: "grand_total",
      _isGrandTotal: true,
      srNo: "",
      storeName: "",
      region: "GRAND TOTAL",
      totalSale,
    };

    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      const field = `day_${day.dateStr}`;
      if (day.dayName.toUpperCase() === "SAT") {
        grandTotalRow[field] = "WEEKEND TOTAL";
      } else if (day.dayName.toUpperCase() === "SUN") {
        const prevDay = days[i - 1];
        const prevSum = prevDay ? dailyTotals[prevDay.dateStr] || 0 : 0;
        const curSum = dailyTotals[day.dateStr] || 0;
        grandTotalRow[field] = prevSum + curSum;
      } else {
        grandTotalRow[field] = "";
      }
    }

    return [totalRow, grandTotalRow];
  }, [rowData, days]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Store size={12} className="text-primary shrink-0" />
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {summaryMetrics.totalBranches.toLocaleString()} / {summaryMetrics.totalRecords.toLocaleString()} Branches
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Sale:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                {formatINR(summaryMetrics.totalSale)}
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 text-amber-800 dark:text-amber-300">
              <Calendar size={12} className="text-amber-500 shrink-0" />
              <span className="text-[10px] font-medium text-amber-700/80 dark:text-amber-400">
                Weekend:
              </span>
              <span className="text-[11px] font-black text-amber-900 dark:text-amber-200">
                {formatINR(summaryMetrics.totalWeekendSale)}
              </span>
            </div>
          </div>
        }
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        rowLimit={{
          id: "branch-day-date-sale-row-limit",
          value: rowLimit,
          onChange: setRowLimit,
          options: [100, 250, 500, 1000, 2000],
        }}
        onRefresh={refreshData}
        isRefreshing={isLoading}
        onExport={exportToExcel}
        exportDisabled={rowData.length === 0 || isExporting}
        isExporting={isExporting}
        exportLabel="Export"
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
      />

      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        {errorMessage && (
          <div className="mx-3 mb-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoading && rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Loading Branch Day &amp; Date Sale Data...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating daily sales by branch from database
              </p>
            </div>
          ) : rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Store size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Branch Day &amp; Date Sale Data Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching records for the selected period. Adjust your filters
                in the filter bar to view records.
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
                loading={isLoading}
                reportHeader={{ RptName: "BRANCH WISE DAY & DATE WISE SALE REPORT" }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
