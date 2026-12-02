import { useMemo } from "react";
import {
  Search,
  RefreshCw,
  FileSpreadsheet,
  Package,
  Boxes,
  IndianRupee,
  Layers,
  ArrowUpDown,
} from "lucide-react";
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
    summaryMetrics,
    pinnedBottomRowData,
    departmentOptions,
    searchQuery,
    setSearchQuery,
    departmentFilter,
    setDepartmentFilter,
    impLocalFilter,
    setImpLocalFilter,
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

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Top Toolbar */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Side: Summary Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Total Sub-Categories */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750 text-slate-600 dark:text-slate-300 shadow-3xs">
              <Package size={13} className="text-slate-400 shrink-0" />
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Sub-Categories:
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {summaryMetrics.totalSubCategories}
              </span>
            </div>

            {/* Total Sale Value */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 shadow-3xs">
              <IndianRupee size={13} className="text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Total Sale Value:
              </span>
              <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                ₹ {summaryMetrics.totalSaleValue.toLocaleString("en-IN")}
              </span>
            </div>

            {/* Total Sale Qty */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200/80 dark:border-teal-800/40 text-teal-800 dark:text-teal-300 shadow-3xs">
              <ArrowUpDown size={13} className="text-teal-500 shrink-0" />
              <span className="text-[11px] font-medium text-teal-700/80 dark:text-teal-400">
                Sale Qty:
              </span>
              <span className="text-xs font-bold text-teal-900 dark:text-teal-200">
                {summaryMetrics.totalSaleQty.toLocaleString("en-IN")}
              </span>
            </div>

            {/* Closing STK Value on SP */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 shadow-3xs">
              <Boxes size={13} className="text-blue-500 shrink-0" />
              <span className="text-[11px] font-medium text-blue-700/80 dark:text-blue-400">
                Closing STK Value (SP):
              </span>
              <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
                ₹ {summaryMetrics.totalStkValue.toLocaleString("en-IN")}
              </span>
            </div>

            {/* Import / Local Ratio */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/40 text-indigo-800 dark:text-indigo-300 shadow-3xs">
              <Layers size={13} className="text-indigo-500 shrink-0" />
              <span className="text-[11px] font-medium text-indigo-700/80 dark:text-indigo-400">
                Imp / Local:
              </span>
              <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                {summaryMetrics.importCount} / {summaryMetrics.localCount}
              </span>
            </div>
          </div>

          {/* Right Side: Quick Search + Filters + Refresh + Export */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Filter Search */}
            <div className="relative flex items-center">
              <Search
                size={13}
                className="absolute left-2.5 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Dept, Category, Sub-Category..."
                className="h-8 pl-8 pr-3 rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-primary shadow-3xs w-56 transition-all"
              />
            </div>

            {/* Department Filter */}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer shadow-3xs max-w-[170px]"
            >
              <option value="ALL">All Departments</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            {/* Imp / Local Filter */}
            <select
              value={impLocalFilter}
              onChange={(e) => setImpLocalFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer shadow-3xs"
            >
              <option value="ALL">All Sourcing</option>
              <option value="IMPORT">Import</option>
              <option value="LOCAL">Local</option>
            </select>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={refreshData}
              title="Refresh Data"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-3xs transition-colors cursor-pointer"
            >
              <RefreshCw
                size={13}
                className={`transition-transform duration-500 ${
                  isLoading ? "animate-spin text-primary" : ""
                }`}
              />
            </button>

            {/* Export to Excel */}
            <button
              type="button"
              onClick={exportToExcel}
              className="h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-3xs transition-colors cursor-pointer"
            >
              <FileSpreadsheet
                size={13}
                className="text-emerald-600 dark:text-emerald-400"
              />
              <span>Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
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
                rowData={rowData}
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
