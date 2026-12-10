import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useSubcategoryPriceSummary } from "../hooks/useSubcategoryPriceSummary";

interface Props {
  state?: ReturnType<typeof useSubcategoryPriceSummary>;
}

export default function SubcategoryPriceSummaryReport({ state }: Props) {
  const defaultState = useSubcategoryPriceSummary();
  const {
    rowData,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  // Teal Header Classes matching PO Tracking structure and user reference colors
  const tealHeaderClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-center border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderLeftClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-left border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderRightClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-right border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderLastClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-right border-r-0 ag-header-cell-nowrap !whitespace-nowrap";

  const pinnedTotalCellClass =
    "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

  const columnDefs: ColDef[] = useMemo(() => {
    return [
      {
        headerName: "DEPARTMENT",
        field: "department",
        width: 180,
        minWidth: 160,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-slate-900 dark:text-slate-100 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "CATEGORY",
        field: "category",
        width: 180,
        minWidth: 160,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-semibold text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SUBCATEGORY",
        field: "subcategory",
        width: 200,
        minWidth: 180,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3 !font-black !text-sky-700 dark:!text-sky-300`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "PRICE RANGE",
        field: "priceRange",
        width: 150,
        minWidth: 130,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "IMPORT/LOCAL",
        field: "importLocal",
        width: 140,
        minWidth: 120,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center uppercase";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SKU COUNT",
        field: "skuCount",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-black text-rose-600 dark:text-rose-400`;
          }
          return "font-bold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "SALE QTY",
        field: "saleQty",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "SALE VALUE",
        field: "saleValue",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-black text-emerald-600 dark:text-emerald-400`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "STOCK QTY",
        field: "stockQty",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "STOCK VALUE (CP)",
        field: "stockValueCp",
        width: 150,
        minWidth: 130,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold text-blue-600 dark:text-blue-400`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "STOCK VALUE (SP)",
        field: "stockValueSp",
        width: 150,
        minWidth: 130,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderLastClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} border-r-0 !justify-end !pr-3.5 font-black text-indigo-600 dark:text-indigo-400`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r-0 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
    ];
  }, []);

  const { localFilters, filteredData, capabilities } = useReportClientFilters(rowData);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 ml-1">
            Showing <strong className="text-slate-800 dark:text-slate-200">{filteredData.length}</strong> subcategories
          </span>
        }
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        onRefresh={refreshData}
        isRefreshing={isLoading}
        refreshDisabled={isLoading}
        onExport={exportToExcel}
      />

      {/* Main Grid View on Card */}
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
      <div className="flex-1 min-h-0 relative">
        <div className="h-full w-full bg-white dark:bg-[#070a13] overflow-hidden flex flex-col">
          <GridTable
            columnDefs={columnDefs}
            rowData={filteredData}
            pinnedBottomRowData={pinnedBottomRowData}
            loading={isLoading}
            compact={true}
            headerHeight={44}
            height="100%"
            showToolbar={false}
            autoSizeColumns={false}
          />
        </div>
      </div>
    </div>
  );
}
