import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useSubcatSaleComparison } from "../hooks/useSubcatSaleComparison";

interface Props {
  state?: ReturnType<typeof useSubcatSaleComparison>;
}

export default function SubcatSaleComparisonReport({ state }: Props) {
  const defaultState = useSubcatSaleComparison();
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
          headerName: "CATEGORY",
          field: "category",
          width: 170,
          minWidth: 140,
          sortable: false,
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
              width: 220,
              minWidth: 180,
              sortable: false,
              suppressMovable: true,
              wrapHeaderText: false,
              headerClass: blueLeftHeaderClass,
              cellClass: (params: any) => {
                if (params.node.isRowPinned()) {
                  return `${pinnedTotalCellClass} !justify-start !pl-3`;
                }
                return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3 uppercase";
              },
              valueFormatter: (params: any) => String(params.value ?? ""),
            },
            {
              headerName: "LOCAL/IMPORT",
              field: "localImport",
              width: 130,
              minWidth: 110,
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

    // Group 3: Jan-24 with Store Count 72 & Total Sale
    const jan24Group: ColGroupDef = {
      groupId: "jan24StoreParentHeader",
      headerName: String(storeCounts.jan24),
      headerClass: yellowGroupHeaderClass,
      children: [
        {
          groupId: "jan24TotalSubHeader",
          headerName: totalSales.jan24.toLocaleString("en-IN"),
          headerClass: charcoalHeaderClass,
          children: [
            {
              headerName: "Jan-24",
              field: "jan24",
              width: 130,
              minWidth: 110,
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

    // Group 4: Jan-25 with Store Count 80 & Total Sale
    const jan25Group: ColGroupDef = {
      groupId: "jan25StoreParentHeader",
      headerName: String(storeCounts.jan25),
      headerClass: yellowGroupHeaderClass,
      children: [
        {
          groupId: "jan25TotalSubHeader",
          headerName: totalSales.jan25.toLocaleString("en-IN"),
          headerClass: charcoalHeaderClass,
          children: [
            {
              headerName: "Jan-25",
              field: "jan25",
              width: 130,
              minWidth: 110,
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

    // Group 5: Jan-26 with Store Count 95 & Total Sale
    const jan26Group: ColGroupDef = {
      groupId: "jan26StoreParentHeader",
      headerName: String(storeCounts.jan26),
      headerClass:
        "bg-[#FFFF00] dark:bg-[#b8b000] text-red-600 dark:text-red-400 font-black text-xs text-center border-r-0 ag-header-cell-nowrap !whitespace-nowrap",
      children: [
        {
          groupId: "jan26TotalSubHeader",
          headerName: totalSales.jan26.toLocaleString("en-IN"),
          headerClass:
            "bg-[#3B3B3B] dark:bg-[#252525] text-white font-black text-xs text-center border-r-0 ag-header-cell-nowrap !whitespace-nowrap",
          children: [
            {
              headerName: "Jan-26",
              field: "jan26",
              width: 130,
              minWidth: 110,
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

    return [
      groupWise,
      groupStoreAndTotal,
      jan24Group,
      jan25Group,
      jan26Group,
    ];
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
