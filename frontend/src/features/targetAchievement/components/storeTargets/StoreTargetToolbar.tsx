import React, { useMemo } from "react";
import {
  Upload,
  FileDown,
  FileSpreadsheet,
  Target,
  TrendingUp,
  SlidersHorizontal,
} from "lucide-react";
import type { StoreTargetSummary } from "../../types/targetAchievement.types";
import { formatINR } from "../../utils/formatters";
import ReportColumnsButton from "../../../../components/GridTable/ReportColumnsButton";

interface StoreTargetToolbarProps {
  summary: StoreTargetSummary;
  targetsCount: number;
  hideZeroTargets?: boolean;
  onToggleHideZeroTargets?: (val: boolean) => void;
  onOpenBulkModal: () => void;
  onDownloadTemplate: () => void;
  onExport: () => void;
  showFiltersBar?: boolean;
  activeFiltersCount?: number;
  onToggleFilters?: () => void;
}

export const StoreTargetToolbar: React.FC<StoreTargetToolbarProps> = React.memo(
  ({
    summary,
    targetsCount,
    hideZeroTargets,
    onToggleHideZeroTargets,
    onOpenBulkModal,
    onDownloadTemplate,
    onExport,
    showFiltersBar = false,
    activeFiltersCount = 0,
    onToggleFilters,
  }) => {
    // Exact net achievement amount
    const totalAchieved = useMemo(() => {
      return Number(
        summary.totalAchievement ?? summary.totalNetAmount ?? 0
      );
    }, [summary.totalAchievement, summary.totalNetAmount]);

    const totalTarget = summary.totalTarget || 0;

    return (
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-4 py-2 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Side: Summary Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Total Target Badge */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 shadow-3xs">
              <Target size={13} className="text-blue-500 shrink-0" />
              <span className="text-[11px] font-medium text-blue-700/80 dark:text-blue-400">Target:</span>
              <span className="text-xs font-black text-blue-900 dark:text-blue-200">
                {formatINR(totalTarget)}
              </span>
            </div>

            {/* 2. Total Achieved Badge */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 shadow-3xs">
              <TrendingUp size={13} className="text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-400">Achieved:</span>
              <span className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                {formatINR(totalAchieved)}
              </span>
            </div>
          </div>

          {/* Right Side: Columns + Filters + Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Columns Visibility Toggle Button */}
            <ReportColumnsButton />

            {/* Filters Toggle Button */}
            {onToggleFilters && (
              <button
                type="button"
                onClick={onToggleFilters}
                className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  showFiltersBar || activeFiltersCount > 0
                    ? "bg-primary text-white border-transparent shadow-xs"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750"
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

            {/* Checkbox: Hide 0 Target Stores */}
            {onToggleHideZeroTargets && (
              <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-3xs cursor-pointer select-none hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <input
                  type="checkbox"
                  checked={Boolean(hideZeroTargets)}
                  onChange={(e) => onToggleHideZeroTargets(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                />
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  Hide 0 Target Stores
                </span>
              </label>
            )}

            {/* Bulk Upload Button */}
            <button
              onClick={onOpenBulkModal}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 shadow-3xs transition-colors cursor-pointer"
            >
              <Upload size={13} className="text-primary" />
              <span>Bulk Excel Upload</span>
            </button>

            {/* Download Template Button */}
            <button
              onClick={onDownloadTemplate}
              title="Download standard Excel format for store targets"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 shadow-3xs transition-colors cursor-pointer"
            >
              <FileDown size={13} className="text-slate-500 dark:text-slate-400" />
              <span>Template</span>
            </button>

            {/* Export Current Targets */}
            <button
              onClick={onExport}
              disabled={targetsCount === 0}
              title="Export current targets to Excel"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-50 shadow-3xs transition-colors cursor-pointer"
            >
              <FileSpreadsheet size={13} />
              <span>Export</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
);

StoreTargetToolbar.displayName = "StoreTargetToolbar";
