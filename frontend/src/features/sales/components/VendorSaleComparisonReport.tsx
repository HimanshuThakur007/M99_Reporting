import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useVendorSaleComparison } from "../hooks/useVendorSaleComparison";

interface Props {
  state?: ReturnType<typeof useVendorSaleComparison>;
}

export default function VendorSaleComparisonReport({ state }: Props) {
  const defaultState = useVendorSaleComparison();
  const {
    data,
    storeCounts,
    totalSales,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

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

    // 1. Group 1: NO. OF STORE (L1) -> VENDOR WISE SALE (L2) spanning VENDOR NAME & LOCAL/IMPORT
    const groupVendorAndStore: ColGroupDef = {
      groupId: "vendorStoreParentGroup",
      headerName: "NO. OF STORE",
      headerClass:
        "bg-[#FFFF00] dark:bg-[#b8b000] text-red-600 dark:text-red-400 font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
      children: [
        {
          groupId: "vendorSaleSubGroup",
          headerName: "VENDOR WISE SALE",
          headerClass:
            "bg-[#FFFF00] dark:bg-[#b8b000] text-red-600 dark:text-red-400 font-black text-xs text-center border-r-2 border-slate-700 dark:border-slate-500 ag-header-cell-nowrap !whitespace-nowrap",
          children: [
            {
              headerName: "VENDOR NAME",
              field: "vendorName",
              width: 320,
              minWidth: 240,
              sortable: false,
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
              headerName: "LOCAL/IMPORT",
              field: "localImport",
              width: 140,
              minWidth: 120,
              sortable: false,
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

    // 2. Group 2: Jan-24 with Store Count 72 & Total Sale
    const jan24Group: ColGroupDef = {
      groupId: "vendorJan24StoreGroup",
      headerName: String(storeCounts.jan24),
      headerClass: yellowGroupHeaderClass,
      children: [
        {
          groupId: "vendorJan24TotalGroup",
          headerName: totalSales.jan24.toLocaleString("en-IN"),
          headerClass: charcoalHeaderClass,
          children: [
            {
              headerName: "Jan-24",
              field: "jan24",
              width: 140,
              minWidth: 120,
              sortable: false,
              type: "numericColumn",
              suppressMovable: true,
              headerClass: orangeChildHeaderClass,
              cellClass: (params: any) => {
                if (params.node.isRowPinned()) {
                  return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
                }
                return "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
              },
              valueFormatter: (params: any) => {
                if (params.value == null || params.value === "") return "";
                return Number(params.value).toLocaleString("en-IN");
              },
            },
          ],
        },
      ],
    };

    // 3. Group 3: Jan-25 with Store Count 80 & Total Sale
    const jan25Group: ColGroupDef = {
      groupId: "vendorJan25StoreGroup",
      headerName: String(storeCounts.jan25),
      headerClass: yellowGroupHeaderClass,
      children: [
        {
          groupId: "vendorJan25TotalGroup",
          headerName: totalSales.jan25.toLocaleString("en-IN"),
          headerClass: charcoalHeaderClass,
          children: [
            {
              headerName: "Jan-25",
              field: "jan25",
              width: 140,
              minWidth: 120,
              sortable: false,
              type: "numericColumn",
              suppressMovable: true,
              headerClass: orangeChildHeaderClass,
              cellClass: (params: any) => {
                if (params.node.isRowPinned()) {
                  return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
                }
                return "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
              },
              valueFormatter: (params: any) => {
                if (params.value == null || params.value === "") return "";
                return Number(params.value).toLocaleString("en-IN");
              },
            },
          ],
        },
      ],
    };

    // 4. Group 4: Jan-26 with Store Count 95 & Total Sale
    const jan26Group: ColGroupDef = {
      groupId: "vendorJan26StoreGroup",
      headerName: String(storeCounts.jan26),
      headerClass:
        "bg-[#FFFF00] dark:bg-[#b8b000] text-red-600 dark:text-red-400 font-black text-xs text-center border-r-0 ag-header-cell-nowrap !whitespace-nowrap",
      children: [
        {
          groupId: "vendorJan26TotalGroup",
          headerName: totalSales.jan26.toLocaleString("en-IN"),
          headerClass:
            "bg-[#3B3B3B] dark:bg-[#252525] text-white font-black text-xs text-center border-r-0 ag-header-cell-nowrap !whitespace-nowrap",
          children: [
            {
              headerName: "Jan-26",
              field: "jan26",
              width: 140,
              minWidth: 120,
              sortable: false,
              type: "numericColumn",
              suppressMovable: true,
              headerClass:
                "bg-[#F8A055] dark:bg-[#783c16] text-black dark:text-amber-100 font-black text-xs text-center border-r-0 ag-header-cell-nowrap !whitespace-nowrap",
              cellClass: (params: any) => {
                if (params.node.isRowPinned()) {
                  return `${pinnedTotalCellClass} !justify-end !pr-3.5 border-r-0`;
                }
                return "font-semibold text-xs text-right border-r-0 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
              },
              valueFormatter: (params: any) => {
                if (params.value == null || params.value === "") return "";
                return Number(params.value).toLocaleString("en-IN");
              },
            },
          ],
        },
      ],
    };

    return [groupVendorAndStore, jan24Group, jan25Group, jan26Group];
  }, [storeCounts, totalSales]);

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
            height="100%"
            showToolbar={false}
            autoSizeColumns={false}
          />
        </div>
      </div>
    </div>
  );
}
