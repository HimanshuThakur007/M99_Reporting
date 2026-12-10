import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useHoldingInventoryPoReport } from "../hooks/useHoldingInventoryPoReport";

interface Props {
  state?: ReturnType<typeof useHoldingInventoryPoReport>;
}

export default function HoldingInventoryPoReport({ state }: Props) {
  const defaultState = useHoldingInventoryPoReport();
  const {
    data,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  const columnDefs: ColDef[] = useMemo(() => {
    const baseHeaderClass =
      "bg-[#92CDDC] dark:bg-[#204953] text-black dark:text-sky-100 font-black text-xs text-center border-r border-slate-300 dark:border-slate-600 whitespace-normal leading-snug";

    const lastHeaderClass =
      "bg-[#92CDDC] dark:bg-[#204953] text-black dark:text-sky-100 font-black text-xs text-center border-r-0 whitespace-normal leading-snug";

    const pinnedTotalCellClass =
      "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

    return [
      {
        headerName: "DEPARTMENT",
        headerTooltip: "DEPARTMENT",
        field: "department",
        width: 180,
        minWidth: 160,
        sortable: false,
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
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
        headerTooltip: "CATEGORY",
        field: "category",
        width: 180,
        minWidth: 160,
        sortable: false,
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SUB CATEGORY",
        headerTooltip: "SUB CATEGORY",
        field: "subCategory",
        width: 200,
        minWidth: 170,
        sortable: false,
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "IMP / LOCAL",
        headerTooltip: "IMP / LOCAL",
        field: "impLocal",
        width: 120,
        minWidth: 110,
        sortable: false,
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          const isImport = params.value === "IMPORT";
          return `font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-center ${
            isImport
              ? "text-sky-800 dark:text-sky-300"
              : "text-slate-800 dark:text-slate-200"
          }`;
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SALE QTY of Last 30 Days",
        headerTooltip: "SALE QTY of Last 30 Days",
        field: "saleQtyLast30Days",
        width: 180,
        minWidth: 160,
        sortable: false,
        type: "numericColumn",
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "SALE VALUE of Last 30 Days",
        headerTooltip: "SALE VALUE of Last 30 Days",
        field: "saleValueLast30Days",
        width: 195,
        minWidth: 170,
        sortable: false,
        type: "numericColumn",
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "OVERALL CLOSING STK QTY. ON SP",
        headerTooltip: "OVERALL CLOSING STK QTY. ON SP",
        field: "closingStkQtyOnSp",
        width: 210,
        minWidth: 180,
        sortable: false,
        type: "numericColumn",
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "OVERALL CLOSING STK VALUE ON SP",
        headerTooltip: "OVERALL CLOSING STK VALUE ON SP",
        field: "closingStkValueOnSp",
        width: 220,
        minWidth: 190,
        sortable: false,
        type: "numericColumn",
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "HOLDING INVENTORY IN DAYS WISE",
        headerTooltip: "HOLDING INVENTORY IN DAYS WISE",
        field: "holdingInventoryDays",
        width: 210,
        minWidth: 180,
        sortable: false,
        type: "numericColumn",
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PENDING PO QUANTITY",
        headerTooltip: "PENDING PO QUANTITY",
        field: "pendingPoQty",
        width: 180,
        minWidth: 160,
        sortable: false,
        type: "numericColumn",
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: baseHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PENDING PO VALUE",
        headerTooltip: "PENDING PO VALUE",
        field: "pendingPoValue",
        width: 180,
        minWidth: 160,
        sortable: false,
        type: "numericColumn",
        suppressMovable: true,
        suppressSizeToFit: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
        headerClass: lastHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} border-r-0 !justify-end !pr-3.5`;
          }
          return "font-semibold text-xs text-right border-r-0 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
    ];
  }, []);

  const { localFilters, filteredData, capabilities } = useReportClientFilters(data);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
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
            headerHeight={48}
            height="100%"
            showToolbar={false}
            autoSizeColumns={false}
          />
        </div>
      </div>
    </div>
  );
}
