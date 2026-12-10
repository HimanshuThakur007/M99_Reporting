import type { ReactNode } from "react";
import {
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import ReportColumnsButton from "../GridTable/ReportColumnsButton";

export interface ReportToolbarRowLimitProps {
  value: number;
  onChange: (limit: number) => void;
  options?: number[];
  id?: string;
  label?: string;
}

export interface ReportToolbarProps {
  /** Left-aligned content such as live summary KPI badges or row counts */
  leftContent?: ReactNode;
  /** Optional extra controls rendered before standard buttons on the right (e.g. view switcher, tree mode) */
  extraRight?: ReactNode;
  /** Custom column visibility control (e.g. ColumnToggler); when omitted, renders ReportColumnsButton if showColumnsButton is true */
  columnsControl?: ReactNode;
  /** Whether to render the default ReportColumnsButton when columnsControl is not provided (default: true) */
  showColumnsButton?: boolean;
  /** Filters toggle button state */
  showFiltersButton?: boolean;
  showFiltersBar?: boolean;
  onToggleFilters?: () => void;
  activeFiltersCount?: number;
  /** Optional page/scroll row limit selector */
  rowLimit?: ReportToolbarRowLimitProps;
  /** Refresh button */
  onRefresh?: () => void;
  isRefreshing?: boolean;
  refreshDisabled?: boolean;
  /** Excel export button */
  onExport?: () => void;
  exportDisabled?: boolean;
  isExporting?: boolean;
  exportLabel?: string;
  className?: string;
}

/**
 * Unified top action toolbar card shared across all ERP report pages.
 * Keeps badges, columns toggle, filters toggle, row limit selector,
 * refresh, and Excel export buttons consistent in layout and styling.
 */
export default function ReportToolbar({
  leftContent,
  extraRight,
  columnsControl,
  showColumnsButton = true,
  showFiltersButton = true,
  showFiltersBar = false,
  onToggleFilters,
  activeFiltersCount = 0,
  rowLimit,
  onRefresh,
  isRefreshing = false,
  refreshDisabled = false,
  onExport,
  exportDisabled = false,
  isExporting = false,
  exportLabel = "Export",
  className = "",
}: ReportToolbarProps) {
  const hasLeft = Boolean(leftContent);

  return (
    <div
      className={`bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs ${className}`}
    >
      <div
        className={`flex flex-wrap items-center gap-2 ${
          hasLeft ? "justify-between" : "justify-end"
        }`}
      >
        {hasLeft && (
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {leftContent}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {extraRight}

          {columnsControl ??
            (showColumnsButton ? <ReportColumnsButton /> : null)}

          {showFiltersButton && onToggleFilters && (
            <button
              type="button"
              onClick={onToggleFilters}
              className={`flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                showFiltersBar || activeFiltersCount > 0
                  ? "bg-primary text-white border-transparent shadow-xs"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60"
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-black text-primary">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          )}

          {rowLimit && (
            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-[11px]">
              <label
                htmlFor={rowLimit.id || "report-toolbar-row-limit"}
                className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase"
              >
                {rowLimit.label || "Rows:"}
              </label>
              <select
                id={rowLimit.id || "report-toolbar-row-limit"}
                value={rowLimit.value}
                onChange={(e) => rowLimit.onChange(Number(e.target.value))}
                className="bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                {(rowLimit.options || [50, 100, 200, 500]).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshDisabled}
              title="Refresh Data"
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                size={12}
                className={isRefreshing ? "animate-spin text-primary" : ""}
              />
            </button>
          )}

          {onExport && (
            <button
              type="button"
              onClick={onExport}
              disabled={exportDisabled}
              title="Export to Excel (.xlsx)"
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isExporting ? (
                <Loader2
                  size={12}
                  className="animate-spin text-emerald-600 dark:text-emerald-400"
                />
              ) : (
                <FileSpreadsheet
                  size={12}
                  className="text-emerald-600 dark:text-emerald-400"
                />
              )}
              <span>{isExporting ? "Exporting..." : exportLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
