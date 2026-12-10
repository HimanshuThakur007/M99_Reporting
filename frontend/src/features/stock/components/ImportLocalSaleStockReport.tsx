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
  const defaultState = useImportLocalSaleStock();
  const {
    rowData,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  // Build Column Definitions for AG Grid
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
            ? "font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 text-sm tracking-wide"
            : "font-semibold text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "CATEGORY",
        field: "category",
        pinned: "left",
        width: 240,
        minWidth: 210,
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
        minWidth: 200,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold border-r-2 border-slate-400 dark:border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600"
            : "font-medium text-slate-900 dark:text-slate-100 border-r-2 border-slate-300 dark:border-slate-700",
      },
      {
        headerName: "All",
        field: "allKey",
        width: 380,
        minWidth: 320,
        sortable: true,
        wrapHeaderText: false,
        headerClass:
          "bg-primary text-white font-bold border-r border-slate-600 ag-header-cell-nowrap",
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-bold text-xs text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700"
            : "font-mono text-[11px] text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "IMPORT/LOCAL",
        field: "impLocal",
        width: 160,
        minWidth: 150,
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
        headerName: "Sale Qty 1st - 24th, June, 2026",
        field: "saleQty",
        width: 320,
        minWidth: 300,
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
        headerName: "Sale Value 1st - 24th, June , 2026",
        field: "saleValue",
        width: 330,
        minWidth: 310,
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
        headerName: "Closing STK Qty - 24-June-2026",
        field: "closingStkQty",
        width: 310,
        minWidth: 290,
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
        headerName: "Closing STK Value on SP- 24-June-2026",
        field: "closingStkValueSp",
        width: 350,
        minWidth: 330,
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
