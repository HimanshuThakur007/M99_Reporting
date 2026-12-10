import {
  FileSpreadsheet,
  Table as TableIcon,
} from "lucide-react";
import { useSupplierPerformance } from "../hooks/useSupplierPerformance";
import { SupplierPerformanceAgGrid } from "./SupplierPerformanceAgGrid";
import { SupplierPerformanceExcelTable } from "./SupplierPerformanceExcelTable";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";

export default function SupplierPerformanceReport() {
  const {
    filteredData: rawRows,
    pinnedBottomRowData,
    viewMode,
    setViewMode,
    isLoading,
    refreshData,
    exportToExcel,
  } = useSupplierPerformance();

  const { localFilters, filteredData, capabilities } = useReportClientFilters(rawRows);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] font-sans">
      <ReportToolbar
        leftContent={
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 ml-1">
            Showing <strong className="text-slate-800 dark:text-slate-200">{filteredData.length}</strong> suppliers
          </span>
        }
        showColumnsButton={false}
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        extraRight={
          <div className="flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-750">
            <button
              type="button"
              onClick={() => setViewMode("aggrid")}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                viewMode === "aggrid"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <TableIcon size={11} />
              <span>AG-Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("excel")}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                viewMode === "excel"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <FileSpreadsheet size={11} className="text-emerald-600 dark:text-emerald-400" />
              <span>Excel View</span>
            </button>
          </div>
        }
        onRefresh={refreshData}
        isRefreshing={isLoading}
        refreshDisabled={isLoading}
        onExport={exportToExcel}
      />

      {/* Main Grid View in Full-Height Card */}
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
