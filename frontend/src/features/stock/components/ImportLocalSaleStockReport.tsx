import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import { Package } from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useImportLocalSaleStock } from "../hooks/useImportLocalSaleStock";

interface Props {
  state?: ReturnType<typeof useImportLocalSaleStock>;
}

export default function ImportLocalSaleStockReport({ state }: Props) {
  // Initialize filter state first so server-side live queries react to applied filters
  const { localFilters } = useReportClientFilters([]);

  const defaultState = useImportLocalSaleStock(
    state
      ? undefined
      : {
          startDate: localFilters.applied.startDate,
          endDate: localFilters.applied.endDate,
          branches: localFilters.applied.branches,
          departments: localFilters.applied.departments,
          categories: localFilters.applied.categories,
          subcategories: localFilters.applied.subcategories,
          sourcing: localFilters.applied.sourcing,
        },
  );

  const {
    rowData,
    summaryMetrics,
    pinnedBottomRowData,
    isLoading,
    saleRangeLabel,
    stockDateLabel,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  const formatCompactCurrency = (val: number) => {
    const abs = Math.abs(val);
    if (abs >= 1e7) return `₹${(val / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `₹${(val / 1e5).toFixed(2)} L`;
    return `₹${Math.round(val).toLocaleString("en-IN")}`;
  };

  // Build Column Definitions for AG Grid (without "All" column)
  const columnDefs: ColDef[] = useMemo(() => {
    return [
      {
        headerName: "DEPARTMENT",
        field: "department",
        pinned: "left",
        width: 220,
        minWidth: 180,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 text-sm tracking-wide"
            : "font-semibold text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "CATEGORY",
        field: "category",
        pinned: "left",
        width: 230,
        minWidth: 180,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700"
            : "font-medium text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "SUB CATEGORY",
        field: "subCategory",
        pinned: "left",
        width: 220,
        minWidth: 180,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold border-r-2 border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-bold text-xs text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600"
            : "font-medium text-slate-900 dark:text-slate-100 border-r-2 border-slate-300 dark:border-slate-700",
      },
      {
        headerName: "IMPORT/LOCAL",
        field: "impLocal",
        width: 145,
        minWidth: 130,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold text-center border-r-2 border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600";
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
        headerName: `Sale Qty (${saleRangeLabel})`,
        field: "saleQty",
        width: 220,
        minWidth: 190,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold text-right text-xs border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right text-sm text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-400 dark:border-slate-600"
            : "font-semibold text-right text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: `Sale Value (${saleRangeLabel})`,
        field: "saleValue",
        width: 230,
        minWidth: 200,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold text-right text-xs border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right text-sm text-emerald-800 dark:text-emerald-300 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-400 dark:border-slate-600"
            : "font-bold text-right text-emerald-700 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-800",
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "₹0";
          return `₹ ${Number(params.value).toLocaleString("en-IN")}`;
        },
      },
      {
        headerName: `Closing STK Qty (${stockDateLabel})`,
        field: "closingStkQty",
        width: 220,
        minWidth: 190,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold text-right text-xs border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right text-sm text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-400 dark:border-slate-600"
            : "font-semibold text-right text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: `Closing STK Value on SP (${stockDateLabel})`,
        field: "closingStkValueSp",
        width: 250,
        minWidth: 210,
        sortable: true,
        type: "numericColumn",
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold text-right text-xs border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right text-sm text-blue-800 dark:text-blue-300 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-400 dark:border-slate-600"
            : "font-bold text-right text-blue-700 dark:text-blue-400 border-r border-slate-200 dark:border-slate-800",
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "₹0";
          return `₹ ${Number(params.value).toLocaleString("en-IN")}`;
        },
      },
    ];
  }, [saleRangeLabel, stockDateLabel]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
              <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                MTD Sale
              </span>
              <span className="text-[11px] font-black text-emerald-800 dark:text-emerald-200 tabular-nums">
                {formatCompactCurrency(summaryMetrics.totalSaleValue)}
              </span>
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                ({summaryMetrics.totalSaleQty.toLocaleString("en-IN")} Qty)
              </span>
            </div>

            <div className="flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60">
              <span className="text-[10px] font-bold uppercase text-sky-700 dark:text-sky-300">
                Closing STK ({stockDateLabel})
              </span>
              <span className="text-[11px] font-black text-sky-800 dark:text-sky-200 tabular-nums">
                {formatCompactCurrency(summaryMetrics.totalStkValue)}
              </span>
              <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                ({summaryMetrics.totalStkQty.toLocaleString("en-IN")} Qty)
              </span>
            </div>
          </div>
        }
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
        showDateRange={true}
        showBranches={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showSourcing={true}
        showItemCode={false}
        showStatus={false}
      />
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#070a13] flex flex-col overflow-hidden">
          {!isLoading && rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Package size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Matching Sub-Categories Found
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
                loading={isLoading}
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
