import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useMonthlyVendorMargin } from "../hooks/useMonthlyVendorMargin";

interface Props {
  state?: ReturnType<typeof useMonthlyVendorMargin>;
}

export default function MonthlyVendorMarginReport({ state }: Props) {
  const defaultState = useMonthlyVendorMargin();
  const {
    data,
    monthsList,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  // Build column definitions matching the user's uploaded spreadsheet format
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    // 1. Vendor Name Column Group (light blue parent header, peach child header)
    const vendorGroup: ColGroupDef = {
      headerName: " ",
      headerClass:
        "bg-[#83CCEB] dark:bg-[#1a4a63] border-r-2 border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap",
      children: [
        {
          headerName: "VENDOR NAME",
          field: "vendorName",
          pinned: "left",
          width: 320,
          minWidth: 240,
          sortable: false,
          suppressMovable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-[#F7C7AC] dark:bg-[#6e3713] text-slate-950 dark:text-amber-100 font-black text-xs text-left border-r-2 border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap",
          cellClass:
            "font-bold text-xs text-left border-r-2 border-slate-300 dark:border-slate-700 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3 uppercase tracking-wide",
          valueFormatter: (params: any) => String(params.value ?? ""),
        },
      ],
    };

    // 2. IMP / LOCAL Column Group
    const impLocalGroup: ColGroupDef = {
      headerName: " ",
      headerClass:
        "bg-[#83CCEB] dark:bg-[#1a4a63] border-r-2 border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap",
      children: [
        {
          headerName: "IMP / LOCAL",
          field: "impLocal",
          pinned: "left",
          width: 120,
          minWidth: 100,
          sortable: false,
          suppressMovable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-[#F7C7AC] dark:bg-[#6e3713] text-slate-950 dark:text-amber-100 font-black text-xs text-center border-r-2 border-slate-400 dark:border-slate-600 ag-header-cell-nowrap !whitespace-nowrap",
          cellClass: (params: any) => {
            const isImport = params.value === "IMPORT";
            return `font-bold text-xs text-center border-r-2 border-slate-300 dark:border-slate-700 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-center ${
              isImport
                ? "text-sky-800 dark:text-sky-300"
                : "text-slate-900 dark:text-slate-200"
            }`;
          },
          valueFormatter: (params: any) => String(params.value ?? ""),
        },
      ],
    };

    // 3. Month Columns (Sep/24, Oct/24, Nov/25) with dark teal parent header and peach child header
    const monthGroups: ColGroupDef[] = monthsList.map((m, index) => {
      const isLast = index === monthsList.length - 1;
      const borderClass = isLast
        ? "border-r-0"
        : "border-r border-slate-300 dark:border-slate-600";

      return {
        headerName: m.label,
        headerClass: `bg-[#156082] dark:bg-[#0e3e54] text-white font-black text-xs text-center ${borderClass} ag-header-cell-nowrap !whitespace-nowrap`,
        children: [
          {
            headerName: "MGN%",
            field: `margins.${m.key}`,
            width: 115,
            minWidth: 95,
            sortable: false,
            type: "numericColumn",
            suppressMovable: true,
            headerClass: `bg-[#F7C7AC] dark:bg-[#6e3713] text-slate-950 dark:text-amber-100 font-black text-xs text-center ${borderClass} ag-header-cell-nowrap !whitespace-nowrap`,
            cellClass: `font-semibold text-xs text-right border-b border-slate-200 dark:border-slate-800 ${
              isLast
                ? "border-r-0"
                : "border-r border-slate-200 dark:border-slate-700"
            } text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5`,
            valueFormatter: (params: any) => {
              const val = params.value;
              if (val === null || val === undefined || val === "") return "-";
              return Number(val).toFixed(2);
            },
          },
        ],
      };
    });

    return [vendorGroup, impLocalGroup, ...monthGroups];
  }, [monthsList]);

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
