import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import { Building2 } from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useDeptMarginYearlyGrowth } from "../hooks/useDeptMarginYearlyGrowth";

interface Props {
  state?: ReturnType<typeof useDeptMarginYearlyGrowth>;
}

export default function DeptMarginYearlyGrowthReport({ state }: Props) {
  const defaultState = useDeptMarginYearlyGrowth();
  const {
    rowData,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  // Growth styling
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
        headerName: "CATEGORY",
        field: "category",
        width: 140,
        minWidth: 120,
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
        width: 140,
        minWidth: 120,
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
        headerName: "IMP / LOCAL",
        field: "impLocal",
        pinned: "left",
        width: 130,
        minWidth: 115,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold text-center border-r-2 border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600 text-center";
          }
          const isImport = params.value === "IMPORT";
          return `text-center font-bold text-xs border-r-2 border-slate-300 dark:border-slate-700 ${
            isImport
              ? "text-blue-700 dark:text-blue-400"
              : "text-emerald-700 dark:text-emerald-400"
          }`;
        },
      },
      {
        headerName: "TARGET MARGIN",
        field: "targetMargin",
        width: 155,
        minWidth: 140,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right text-xs text-black bg-[#FFD966] border-r-2 border-slate-500 border-t-2 border-b-2 border-slate-400"
            : "bg-[#FFD966]/90 dark:bg-[#785b00]/50 font-black text-right text-xs text-black dark:text-amber-100 border-r-2 border-amber-400/80 dark:border-amber-700",
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },

      // Jul-24 / Jul-25 / Growth on last year
      {
        headerName: "Jul-24",
        field: "jul24",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#D9E1F2] dark:bg-[#1f2d45] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Jul-25",
        field: "jul25",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#8EA9DB] dark:bg-[#203a5c] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last year",
        field: "growthJul",
        width: 190,
        minWidth: 175,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },

      // Aug-24 / Aug-25 / Growth on last year
      {
        headerName: "Aug-24",
        field: "aug24",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#DDD9C4] dark:bg-[#2c2923] text-slate-900 dark:text-amber-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Aug-25",
        field: "aug25",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#8EA9DB] dark:bg-[#203a5c] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last year",
        field: "growthAug",
        width: 190,
        minWidth: 175,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },

      // Sep-24 / Sep-25 / Growth on last year
      {
        headerName: "Sep-24",
        field: "sep24",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#DDD9C4] dark:bg-[#2c2923] text-slate-900 dark:text-amber-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Sep-25",
        field: "sep25",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#8EA9DB] dark:bg-[#203a5c] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last year",
        field: "growthSep",
        width: 190,
        minWidth: 175,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },

      // Oct-24 / Oct-25 / Growth on last year
      {
        headerName: "Oct-24",
        field: "oct24",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#DDD9C4] dark:bg-[#2c2923] text-slate-900 dark:text-amber-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Oct-25",
        field: "oct25",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#8EA9DB] dark:bg-[#203a5c] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last year",
        field: "growthOct",
        width: 190,
        minWidth: 175,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },

      // Nov-24 / Nov-25 / Growth on last year
      {
        headerName: "Nov-24",
        field: "nov24",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#DDD9C4] dark:bg-[#2c2923] text-slate-900 dark:text-amber-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Nov-25",
        field: "nov25",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#8EA9DB] dark:bg-[#203a5c] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last year",
        field: "growthNov",
        width: 190,
        minWidth: 175,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },

      // Dec-24 / Dec-25 / Growth on last year
      {
        headerName: "Dec-24",
        field: "dec24",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#DDD9C4] dark:bg-[#2c2923] text-slate-900 dark:text-amber-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Dec-25",
        field: "dec25",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#8EA9DB] dark:bg-[#203a5c] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last year",
        field: "growthDec",
        width: 190,
        minWidth: 175,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 dark:border-slate-400 ag-header-cell-nowrap",
        cellClass: growthCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          const val = Number(params.value);
          const prefix = val > 0 ? "+" : "";
          return `${prefix}${val.toFixed(2)}%`;
        },
      },

      // Jan-25 / 11/Jan/26 / Growth on last year
      {
        headerName: "Jan-25",
        field: "jan25",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#8EA9DB] dark:bg-[#203a5c] text-slate-900 dark:text-sky-100 font-bold text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: marginCellClass,
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "11/Jan/26",
        field: "jan26",
        width: 130,
        minWidth: 115,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFFF00] text-black font-black text-right text-xs border-r border-slate-400 dark:border-slate-600 ag-header-cell-nowrap shadow-inner",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right text-xs bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-400 dark:border-slate-600"
            : "font-semibold text-right text-xs text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `${Number(params.value).toFixed(2)}%`;
        },
      },
      {
        headerName: "Growth on last year",
        field: "growthJan",
        width: 190,
        minWidth: 175,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-[#FFC000] text-black font-black text-right text-xs border-r-2 border-slate-600 dark:border-slate-400 ag-header-cell-nowrap",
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

  const { localFilters, filteredData, capabilities } = useReportClientFilters(rowData);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        onRefresh={refreshData}
        isRefreshing={isLoading}
        onExport={exportToExcel}
      />

      {/* Main Grid View Container */}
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
        showDateRange={capabilities.showDateRange}
        showBranches={capabilities.showBranches}
        showDepartments={capabilities.showDepartments}
        showCategories={capabilities.showCategories}
        showSubcategories={capabilities.showSubcategories}
        showSourcing={capabilities.showSourcing}
        showItemCode={capabilities.showItemCode}
        showStatus={false}
      />
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#070a13] flex flex-col overflow-hidden">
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
                rowData={filteredData}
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
