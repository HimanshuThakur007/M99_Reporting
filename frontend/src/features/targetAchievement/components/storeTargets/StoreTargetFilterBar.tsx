import React, { useMemo, useState } from "react";
import { Check, FilterX, X } from "lucide-react";
import CompactMultiSelect from "../../../../components/ui/CompactMultiSelect";
import DateRangePicker from "../../../../components/ui/DateRangePicker";
import type { OptionType } from "../../../../context/FilterContext";
import { getDefaultDatesForMonth } from "../../hooks/useStoreTargets";

export interface StoreTargetFilterValues {
  month: string;
  finYear: string;
  startDate: string;
  endDate: string;
  branches: OptionType[];
  regions: OptionType[];
}

export type StoreTargetFilterKey =
  | "month"
  | "dateRange"
  | "branches"
  | "regions";

export function areStoreTargetFiltersEqual(
  a: StoreTargetFilterValues,
  b: StoreTargetFilterValues
): boolean {
  if (
    a.month !== b.month ||
    a.finYear !== b.finYear ||
    a.startDate !== b.startDate ||
    a.endDate !== b.endDate ||
    a.branches.length !== b.branches.length ||
    a.regions.length !== b.regions.length
  ) {
    return false;
  }
  for (let i = 0; i < a.branches.length; i++) {
    if (a.branches[i].value !== b.branches[i].value) return false;
  }
  for (let i = 0; i < a.regions.length; i++) {
    if (a.regions[i].value !== b.regions[i].value) return false;
  }
  return true;
}

interface StoreTargetFilterBarProps {
  show: boolean;
  draft: StoreTargetFilterValues;
  applied: StoreTargetFilterValues;
  availableMonths: string[];
  availableRegions: string[];
  branchesList: Array<{ branchCode: number; branchName: string; region: string }>;
  hasPendingChanges: boolean;
  activeFiltersCount: number;
  onChange: (next: StoreTargetFilterValues) => void;
  onApply: () => void;
  onReset: () => void;
  onRemoveApplied: (key: StoreTargetFilterKey, value?: string | number) => void;
  onClose: () => void;
}

export const StoreTargetFilterBar: React.FC<StoreTargetFilterBarProps> = ({
  show,
  draft,
  applied,
  availableMonths,
  availableRegions,
  branchesList,
  hasPendingChanges,
  activeFiltersCount,
  onChange,
  onApply,
  onReset,
  onRemoveApplied,
  onClose,
}) => {
  const branchOptions = useMemo<OptionType[]>(
    () =>
      branchesList.map((b) => ({
        value: b.branchCode,
        label: `${b.branchCode} - ${b.branchName}`,
      })),
    [branchesList]
  );

  const regionOptions = useMemo<OptionType[]>(
    () =>
      availableRegions.map((r) => ({
        value: r,
        label: r,
      })),
    [availableRegions]
  );

  const handleMonthSelect = (m: string) => {
    const defaults = getDefaultDatesForMonth(m);
    onChange({
      ...draft,
      month: m,
      startDate: defaults.startDate,
      endDate: defaults.endDate,
      finYear: defaults.finYear,
    });
  };

  const [showAllPills, setShowAllPills] = useState(false);

  const hasAnyActivePill =
    Boolean(applied.startDate && applied.endDate) ||
    Boolean(applied.month) ||
    applied.branches.length > 0 ||
    applied.regions.length > 0;

  const activePillItems: Array<{
    key: string;
    label: string;
    className: string;
    btnHoverClass?: string;
    filterKey?: StoreTargetFilterKey;
    filterValue?: string | number;
    title?: string;
  }> = [];

  if (applied.startDate && applied.endDate) {
    activePillItems.push({
      key: "dateRange",
      label: `Date: ${applied.startDate} → ${applied.endDate}`,
      className:
        "bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
      btnHoverClass: "hover:text-indigo-950 dark:hover:text-white",
      filterKey: "dateRange",
      title: "Reset date range to month default",
    });
  }
  if (applied.month) {
    activePillItems.push({
      key: "month",
      label: `Month: ${applied.month}`,
      className:
        "bg-sky-500/10 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/25",
    });
  }
  applied.branches.forEach((b) =>
    activePillItems.push({
      key: `br-${b.value}`,
      label: `Branch: ${b.label}`,
      className:
        "bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      btnHoverClass: "hover:text-emerald-950 dark:hover:text-white",
      filterKey: "branches",
      filterValue: b.value,
    })
  );
  applied.regions.forEach((r) =>
    activePillItems.push({
      key: `reg-${r.value}`,
      label: `Region: ${r.label}`,
      className:
        "bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/25",
      btnHoverClass: "hover:text-purple-950 dark:hover:text-white",
      filterKey: "regions",
      filterValue: r.value,
    })
  );

  const MAX_COLLAPSED_PILLS = 5;
  const hasOverflowPills = activePillItems.length > MAX_COLLAPSED_PILLS;
  const visiblePillItems =
    !hasOverflowPills || showAllPills
      ? activePillItems
      : activePillItems.slice(0, MAX_COLLAPSED_PILLS);
  const hiddenPillsCount = activePillItems.length - MAX_COLLAPSED_PILLS;

  const activePillsBar = hasAnyActivePill ? (
    <div className="bg-slate-50/90 dark:bg-[#0b1120] border-b border-slate-200 dark:border-slate-800 px-3 py-1 shrink-0 flex items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-0.5 whitespace-nowrap">
          Active Filters:
        </span>

        {visiblePillItems.map((pill) => (
          <span
            key={pill.key}
            className={`inline-flex items-center gap-1 border px-2 py-0.5 rounded-md text-[10px] font-bold ${pill.className}`}
          >
            <span>{pill.label}</span>
            {pill.filterKey && (
              <button
                type="button"
                onClick={() => onRemoveApplied(pill.filterKey!, pill.filterValue)}
                className={`${pill.btnHoverClass || ""} cursor-pointer`}
                title={pill.title}
              >
                <X size={10} strokeWidth={2.5} />
              </button>
            )}
          </span>
        ))}

        {hasOverflowPills && (
          <button
            type="button"
            onClick={() => setShowAllPills((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300/70 dark:hover:bg-slate-700 border border-slate-300/80 dark:border-slate-700 cursor-pointer transition-colors"
          >
            {showAllPills ? "Show less" : `Show more (+${hiddenPillsCount})`}
          </button>
        )}
      </div>

      {activeFiltersCount > 0 && (
        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-1 h-5 px-2 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-[9px] font-black cursor-pointer uppercase tracking-wider bg-white dark:bg-slate-900 shrink-0"
        >
          <FilterX size={10} />
          <span>Clear All</span>
        </button>
      )}
    </div>
  ) : null;

  return (
    <>
      {activePillsBar}

      {show && (
        <div className="bg-white dark:bg-[#0b1120] border-b border-slate-300 dark:border-slate-800 px-3 py-2 shrink-0">
          <div className="flex flex-wrap items-end gap-2">
            {/* 1. Target Month */}
            <div className="flex-1 min-w-[140px] space-y-0.5">
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Target Month
              </label>
              <select
                value={draft.month}
                onChange={(e) => handleMonthSelect(e.target.value)}
                className="w-full h-[30px] px-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f172a] text-[11px] font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
              >
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Date Range (Max 90 Days) */}
            <div className="flex-1 min-w-[180px] space-y-0.5">
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Date Range
              </label>
              <DateRangePicker
                startDate={draft.startDate}
                endDate={draft.endDate}
                maxRangeDays={90}
                onChange={(s, e) => onChange({ ...draft, startDate: s, endDate: e })}
              />
            </div>

            {/* 3. Branches */}
            <div className="flex-1 min-w-[160px] space-y-0.5">
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Branches
              </label>
              <CompactMultiSelect
                options={branchOptions}
                value={draft.branches}
                onChange={(branches) => onChange({ ...draft, branches })}
                placeholder="All Branches"
              />
            </div>

            {/* 4. Regions */}
            <div className="flex-1 min-w-[155px] space-y-0.5">
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Region / State
              </label>
              <CompactMultiSelect
                options={regionOptions}
                value={draft.regions}
                onChange={(regions) => onChange({ ...draft, regions })}
                placeholder="All Regions"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onApply}
                className={`flex items-center gap-1 h-[30px] px-3 rounded-[3px] text-[11px] font-bold transition-colors cursor-pointer ${
                  hasPendingChanges
                    ? "bg-[#0d6b8b] hover:bg-[#09546e] text-white ring-2 ring-[#0d6b8b]/30"
                    : "bg-[#2878b5] hover:bg-[#1f6398] text-white"
                }`}
              >
                <Check size={12} strokeWidth={2.5} />
                <span>Search</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                title="Clear all filters"
                className="flex items-center gap-1 h-[30px] px-2.5 rounded-[3px] bg-[#d94136] hover:bg-[#b83228] text-white text-[11px] font-bold cursor-pointer transition-colors"
              >
                <FilterX size={11} />
                <span>Clear</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                title="Hide filter bar"
                className="flex items-center justify-center h-[30px] px-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
