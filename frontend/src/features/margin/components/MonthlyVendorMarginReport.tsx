import { useMemo } from "react";
import { FileSpreadsheet, RefreshCw } from "lucide-react";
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

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Action Toolbar matching Daily Margin Report */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 flex items-center justify-end gap-2 shadow-2xs">
        <button
          type="button"
          onClick={refreshData}
          disabled={isLoading}
          title="Refresh Report Data"
          className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-3xs disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            size={13}
            className={isLoading ? "animate-spin text-sky-600" : ""}
          />
        </button>

        <button
          type="button"
          onClick={exportToExcel}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
        >
          <FileSpreadsheet size={13} />
          <span>Excel</span>
        </button>
      </div>

      {/* Main Grid View on Card */}
      <div className="flex-1 min-h-0 relative pt-1">
        <div className="h-full w-full rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs bg-white dark:bg-[#0d1424] overflow-hidden flex flex-col">
          <GridTable
            columnDefs={columnDefs}
            rowData={data}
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
