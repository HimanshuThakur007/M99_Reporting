import {
  FileSpreadsheet,
  RefreshCw,
  Search,
  Table as TableIcon,
  X,
} from "lucide-react";
import { useSupplierPerformance } from "../hooks/useSupplierPerformance";
import { SupplierPerformanceAgGrid } from "./SupplierPerformanceAgGrid";
import { SupplierPerformanceExcelTable } from "./SupplierPerformanceExcelTable";

export default function SupplierPerformanceReport() {
  const {
    filteredData,
    searchQuery,
    setSearchQuery,
    sourcingFilter,
    setSourcingFilter,
    pinnedBottomRowData,
    viewMode,
    setViewMode,
    isLoading,
    refreshData,
    exportToExcel,
  } = useSupplierPerformance();

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] font-sans">
      {/* Top Action Toolbar Matching ItemDetailsReport Layout */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
        {/* Left Side: Search & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="relative min-w-[220px]">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search supplier or rank..."
              className="w-full h-8 pl-8 pr-7 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Sourcing Filter */}
          <select
            value={sourcingFilter}
            onChange={(e) => setSourcingFilter(e.target.value as "ALL" | "IMPORT" | "LOCAL")}
            className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
          >
            <option value="ALL">All Sourcing</option>
            <option value="IMPORT">Import</option>
            <option value="LOCAL">Local</option>
          </select>

          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 ml-1">
            Showing <strong className="text-slate-800 dark:text-slate-200">{filteredData.length}</strong> suppliers
          </span>
        </div>

        {/* Right Side: View Switcher, Refresh & Export */}
        <div className="flex items-center gap-2">
          {/* View Mode Switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-750">
            <button
              type="button"
              onClick={() => setViewMode("aggrid")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                viewMode === "aggrid"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <TableIcon size={12} />
              <span>AG-Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("excel")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                viewMode === "excel"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <FileSpreadsheet size={12} className="text-emerald-600 dark:text-emerald-400" />
              <span>Excel View</span>
            </button>
          </div>

          {/* Refresh Action */}
          <button
            type="button"
            onClick={refreshData}
            disabled={isLoading}
            title="Refresh Report Data"
            className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-3xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              size={13}
              className={isLoading ? "animate-spin text-primary" : ""}
            />
          </button>

          {/* Export to Excel */}
          <button
            type="button"
            onClick={exportToExcel}
            className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            title="Export to Excel (.xlsx)"
          >
            <FileSpreadsheet size={13} />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Main Grid View in Full-Height Card */}
      <div className="flex-1 min-h-0 relative pt-1">
        <div className="h-full w-full rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs bg-white dark:bg-[#0d1424] overflow-hidden flex flex-col">
          {viewMode === "aggrid" ? (
            <SupplierPerformanceAgGrid
              rowData={filteredData}
              pinnedBottomRowData={pinnedBottomRowData}
              isLoading={isLoading}
            />
          ) : (
            <SupplierPerformanceExcelTable
              rows={filteredData}
              totalRow={pinnedBottomRowData[0]}
            />
          )}
        </div>
      </div>
    </div>
  );
}
