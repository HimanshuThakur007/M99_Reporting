import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useLastGrn } from "../hooks/useLastGrn";

interface Props {
  state?: ReturnType<typeof useLastGrn>;
}

export default function LastGrnReport({ state }: Props) {
  const defaultState = useLastGrn();
  const {
    data,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  // Build Column Definitions with default application primary theme headers
  const columnDefs: ColDef[] = useMemo(() => {
    const defaultHeaderClass =
      "bg-primary text-white font-bold text-xs text-center border-r border-slate-600";

    const defaultHeaderLeftClass =
      "bg-primary text-white font-bold text-xs text-left border-r border-slate-600";

    const defaultHeaderRightClass =
      "bg-primary text-white font-bold text-xs text-right border-r border-slate-600";

    const defaultHeaderLastClass =
      "bg-primary text-white font-bold text-xs text-left border-r-0";

    const pinnedTotalCellClass =
      "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

    return [
      {
        headerName: "SNO.",
        headerTooltip: "Serial Number",
        field: "sno",
        width: 75,
        minWidth: 65,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "";
          return String(Math.round(Number(params.value)));
        },
      },
      {
        headerName: "VEN CODE",
        headerTooltip: "Vendor Department / Category Code",
        field: "venCode",
        width: 175,
        minWidth: 150,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase tracking-wide truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "BRANCH NAME",
        headerTooltip: "Receiving Branch / Warehouse Name",
        field: "branchName",
        width: 180,
        minWidth: 150,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM CODE",
        headerTooltip: "Item Code / EAN Barcode",
        field: "itemCode",
        width: 155,
        minWidth: 135,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-bold font-mono text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM DESCRIPTION",
        headerTooltip: "Item Description & Specification",
        field: "itemDescription",
        width: 290,
        minWidth: 220,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs tracking-wider`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "TOTAL QTY",
        headerTooltip: "Total GRN Quantity Received",
        field: "totalQty",
        width: 130,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs text-primary dark:text-sky-400`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-4";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "NET AMOUNT",
        headerTooltip: "Net Invoice / GRN Amount (₹)",
        field: "netAmount",
        width: 155,
        minWidth: 130,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs text-emerald-700 dark:text-emerald-400`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-4";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "BILL DATE",
        headerTooltip: "Vendor Bill / Invoice Date",
        field: "billDate",
        width: 135,
        minWidth: 115,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium font-mono text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "LAST PURCHASE DATE",
        headerTooltip: "Last Purchase Date for this Item",
        field: "lastPurchaseDate",
        width: 170,
        minWidth: 145,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          // Highlight with warm accent peach tint reflecting the uploaded reference
          return "font-bold font-mono text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/25 text-amber-900 dark:text-amber-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "PARTY NAME",
        headerTooltip: "Vendor / Supplier / Party Name",
        field: "partyName",
        width: 330,
        minWidth: 260,
        sortable: true,
        headerClass: defaultHeaderLastClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} border-r-0 !justify-start !pl-3.5`;
          }
          return "font-semibold text-xs text-left border-r-0 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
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
