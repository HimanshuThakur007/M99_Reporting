import { useEffect, useState } from "react";
import { Check, FilterX, X } from "lucide-react";
import CompactMultiSelect, {
  CompactSingleSelect,
} from "../ui/CompactMultiSelect";
import DateRangePicker from "../ui/DateRangePicker";
import {
  useFilterOptions,
  useSubcategoryOptions,
} from "../../hooks/useFilterOptions";
import type { OptionType } from "../../context/FilterContext";

export interface ReportFilterValues {
  startDate: string;
  endDate: string;
  itemCode?: string;
  branches: OptionType[];
  states?: OptionType[];
  cities?: OptionType[];
  departments: OptionType[];
  categories: OptionType[];
  subcategories?: OptionType[];
  status?: OptionType[];
  sourcing?: OptionType[];
  priceRanges?: OptionType[];
  month?: string;
  months?: OptionType[];
  yearsLimit?: string;
}

export const EMPTY_REPORT_FILTER_VALUES: ReportFilterValues = {
  startDate: "",
  endDate: "",
  itemCode: "",
  branches: [],
  states: [],
  cities: [],
  departments: [],
  categories: [],
  subcategories: [],
  status: [],
  sourcing: [],
  priceRanges: [],
};

const STATUS_OPTIONS: OptionType[] = [
  { value: "ACTIVE", label: "ACTIVE" },
  { value: "INACTIVE", label: "INACTIVE" },
  { value: "TEMPORARY ACTIVE", label: "TEMPORARY ACTIVE" },
];

const SOURCING_OPTIONS: OptionType[] = [
  { value: "LOCAL", label: "LOCAL" },
  { value: "IMPORT", label: "IMPORT" },
];

export type FilterKey =
  | "dateRange"
  | "month"
  | "months"
  | "yearsLimit"
  | "itemCode"
  | "branches"
  | "states"
  | "cities"
  | "departments"
  | "categories"
  | "subcategories"
  | "status"
  | "sourcing"
  | "priceRanges";

export interface ReportFilterBarProps {
  show: boolean;
  values: ReportFilterValues;
  applied?: ReportFilterValues;
  onChange: (next: ReportFilterValues) => void;
  onApply: () => void;
  onReset: () => void;
  onRemoveApplied?: (key: FilterKey, value?: string | number) => void;
  onClose: () => void;
  hasPendingChanges?: boolean;
  activeFiltersCount?: number;
  showDateRange?: boolean;
  showMonthSelect?: boolean;
  showMultiMonthSelect?: boolean;
  monthOptions?: OptionType[];
  selectedMonth?: string;
  onMonthChange?: (monthYear: string) => void;
  showYearsSelect?: boolean;
  yearsOptions?: OptionType[];
  selectedYears?: string;
  onYearsChange?: (years: string) => void;
  showItemCode?: boolean;
  showBranches?: boolean;
  showStates?: boolean;
  showCities?: boolean;
  showDepartments?: boolean;
  showCategories?: boolean;
  showSubcategories?: boolean;
  showStatus?: boolean;
  showSourcing?: boolean;
  showPriceRanges?: boolean;
  priceRangeOptions?: OptionType[];
  minDate?: string;
  maxDate?: string;
}

export default function ReportFilterBar({
  show,
  values,
  applied,
  onChange,
  onApply,
  onReset,
  onRemoveApplied,
  onClose,
  hasPendingChanges = false,
  activeFiltersCount = 0,
  showDateRange = true,
  showMonthSelect = false,
  showMultiMonthSelect = false,
  monthOptions = [],
  selectedMonth = "",
  onMonthChange,
  showYearsSelect = false,
  yearsOptions = [],
  selectedYears = "",
  onYearsChange,
  showItemCode = false,
  showBranches = true,
  showStates = false,
  showCities = false,
  showDepartments = true,
  showCategories = true,
  showSubcategories = false,
  showStatus = false,
  showSourcing = false,
  showPriceRanges = false,
  priceRangeOptions = [],
  minDate,
  maxDate,
}: ReportFilterBarProps) {
  const { options, isLoadingOptions } = useFilterOptions();
  const { subcategories: dynamicSubcategories, isLoadingSubcategories } =
    useSubcategoryOptions(showSubcategories ? values.categories : []);
  const [showAllPills, setShowAllPills] = useState(false);

  // Keep selected subcategories valid when selected categories change
  useEffect(() => {
    if (!showSubcategories) return;
    if (values.categories.length === 0) {
      if ((values.subcategories?.length || 0) > 0) {
        onChange({ ...values, subcategories: [] });
      }
      return;
    }
    if (
      (values.subcategories?.length || 0) > 0 &&
      dynamicSubcategories.length > 0
    ) {
      const valid = new Set(dynamicSubcategories.map((s) => s.value));
      const filtered = (values.subcategories || []).filter((s) =>
        valid.has(s.value)
      );
      if (filtered.length !== (values.subcategories?.length || 0)) {
        onChange({ ...values, subcategories: filtered });
      }
    }
  }, [showSubcategories, values.categories, dynamicSubcategories]);

  const hasActivePills =
    applied &&
    (applied.startDate ||
      applied.endDate ||
      Boolean(applied.month && applied.month !== "ALL") ||
      (applied.months?.length || 0) > 0 ||
      Boolean((applied.itemCode || "").trim()) ||
      applied.branches.length > 0 ||
      (applied.states?.length || 0) > 0 ||
      (applied.cities?.length || 0) > 0 ||
      applied.departments.length > 0 ||
      applied.categories.length > 0 ||
      (applied.subcategories?.length || 0) > 0 ||
      (applied.status?.length || 0) > 0 ||
      (applied.sourcing?.length || 0) > 0 ||
      (applied.priceRanges?.length || 0) > 0);

  if (!show && !hasActivePills) return null;

  const activePillItems: Array<{
    key: string;
    label: string;
    className: string;
    btnHoverClass: string;
    filterKey: FilterKey;
    filterValue?: string | number;
  }> = [];

  if (applied) {
    if (applied.startDate || applied.endDate) {
      activePillItems.push({
        key: "dateRange",
        label: `Date: ${applied.startDate || "..."} to ${applied.endDate || "..."}`,
        className:
          "bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/25",
        btnHoverClass: "hover:text-amber-950 dark:hover:text-white",
        filterKey: "dateRange",
      });
    }
    if (applied.month && applied.month !== "ALL") {
      const monthLabel =
        monthOptions.find((m) => String(m.value) === String(applied.month))
          ?.label || applied.month;
      activePillItems.push({
        key: "month",
        label: `Month: ${monthLabel}`,
        className:
          "bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
        btnHoverClass: "hover:text-emerald-950 dark:hover:text-white",
        filterKey: "month",
      });
    }
    if (applied.yearsLimit && applied.yearsLimit !== "ALL") {
      const yearsLabel =
        yearsOptions.find((y) => String(y.value) === String(applied.yearsLimit))
          ?.label || `${applied.yearsLimit}Y`;
      activePillItems.push({
        key: "yearsLimit",
        label: `Years: ${yearsLabel}`,
        className:
          "bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/25",
        btnHoverClass: "hover:text-amber-950 dark:hover:text-white",
        filterKey: "yearsLimit",
      });
    }
    (applied.months || []).forEach((m) =>
      activePillItems.push({
        key: `m-${m.value}`,
        label: `Month: ${m.label}`,
        className:
          "bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
        btnHoverClass: "hover:text-emerald-950 dark:hover:text-white",
        filterKey: "months",
        filterValue: m.value,
      })
    );
    if ((applied.itemCode || "").trim()) {
      activePillItems.push({
        key: "itemCode",
        label: `Item Code: ${applied.itemCode}`,
        className:
          "bg-sky-500/10 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/25",
        btnHoverClass: "hover:text-sky-950 dark:hover:text-white",
        filterKey: "itemCode",
      });
    }
    applied.branches.forEach((b) =>
      activePillItems.push({
        key: `b-${b.value}`,
        label: `Branch: ${b.label}`,
        className:
          "bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/25",
        btnHoverClass: "hover:text-blue-950 dark:hover:text-white",
        filterKey: "branches",
        filterValue: b.value,
      })
    );
    (applied.states || []).forEach((s) =>
      activePillItems.push({
        key: `st-${s.value}`,
        label: `State: ${s.label}`,
        className:
          "bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/25",
        btnHoverClass: "hover:text-cyan-950 dark:hover:text-white",
        filterKey: "states",
        filterValue: s.value,
      })
    );
    (applied.cities || []).forEach((c) =>
      activePillItems.push({
        key: `ct-${c.value}`,
        label: `City: ${c.label}`,
        className:
          "bg-teal-500/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-500/25",
        btnHoverClass: "hover:text-teal-950 dark:hover:text-white",
        filterKey: "cities",
        filterValue: c.value,
      })
    );
    applied.departments.forEach((d) =>
      activePillItems.push({
        key: `d-${d.value}`,
        label: `Dept: ${d.label}`,
        className:
          "bg-violet-500/10 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 border-violet-500/25",
        btnHoverClass: "hover:text-violet-950 dark:hover:text-white",
        filterKey: "departments",
        filterValue: d.value,
      })
    );
    applied.categories.forEach((c) =>
      activePillItems.push({
        key: `c-${c.value}`,
        label: `Cat: ${c.label}`,
        className:
          "bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
        btnHoverClass: "hover:text-indigo-950 dark:hover:text-white",
        filterKey: "categories",
        filterValue: c.value,
      })
    );
    (applied.subcategories || []).forEach((s) =>
      activePillItems.push({
        key: `sub-${s.value}`,
        label: `Subcat: ${s.label}`,
        className:
          "bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/25",
        btnHoverClass: "hover:text-purple-950 dark:hover:text-white",
        filterKey: "subcategories",
        filterValue: s.value,
      })
    );
    (applied.status || []).forEach((st) =>
      activePillItems.push({
        key: `status-${st.value}`,
        label: `Status: ${st.label}`,
        className:
          "bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/25",
        btnHoverClass: "hover:text-cyan-950 dark:hover:text-white",
        filterKey: "status",
        filterValue: st.value,
      })
    );
    (applied.sourcing || []).forEach((sc) =>
      activePillItems.push({
        key: `sc-${sc.value}`,
        label: `Sourcing: ${sc.label}`,
        className:
          "bg-teal-500/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-500/25",
        btnHoverClass: "hover:text-teal-950 dark:hover:text-white",
        filterKey: "sourcing",
        filterValue: sc.value,
      })
    );
    (applied.priceRanges || []).forEach((pr) =>
      activePillItems.push({
        key: `pr-${pr.value}`,
        label: `Price Range: ${pr.label}`,
        className:
          "bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/25",
        btnHoverClass: "hover:text-amber-950 dark:hover:text-white",
        filterKey: "priceRanges",
        filterValue: pr.value,
      })
    );
  }

  const MAX_COLLAPSED_PILLS = 5;
  const hasOverflowPills = activePillItems.length > MAX_COLLAPSED_PILLS;
  const visiblePillItems =
    !hasOverflowPills || showAllPills
      ? activePillItems
      : activePillItems.slice(0, MAX_COLLAPSED_PILLS);
  const hiddenPillsCount = activePillItems.length - MAX_COLLAPSED_PILLS;

  const activePillsBar =
    hasActivePills && applied ? (
      <div className="flex shrink-0 items-center justify-between px-3 py-1 bg-primary/[0.04] dark:bg-primary/[0.08] border-b border-slate-200/80 dark:border-slate-800/80 gap-2 animate-fadeIn">
        <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
          <span className="text-[9px] font-black text-primary dark:text-sky-300 uppercase tracking-widest mr-0.5 whitespace-nowrap">
            Active Filters:
          </span>

          {visiblePillItems.map((pill) => (
            <span
              key={pill.key}
              className={`inline-flex items-center gap-1 border px-2 py-0.5 rounded-md text-[10px] font-bold ${pill.className}`}
            >
              <span>{pill.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied(pill.filterKey, pill.filterValue)}
                  className={`${pill.btnHoverClass} cursor-pointer`}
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

        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-1 h-5 px-2 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-[9px] font-black cursor-pointer uppercase tracking-wider bg-white dark:bg-slate-900 shrink-0"
        >
          <FilterX size={10} />
          <span>Clear All</span>
        </button>
      </div>
    ) : null;

  return (
    <>
      {/* Active Filters Bar placed cleanly ABOVE filter controls right under the toolbar */}
      {activePillsBar}

      {show && (
        <div
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey || e.altKey) && e.key === "Enter") {
              e.preventDefault();
              onApply();
            } else if (e.key === "Escape") {
              e.preventDefault();
              onClose();
            }
          }}
          className="bg-white dark:bg-[#0b1120] border-b border-slate-300 dark:border-slate-800 px-3 py-2 shrink-0"
        >
          <div className="flex flex-wrap items-end gap-2">
            {showMonthSelect && monthOptions.length > 0 && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Month
                </label>
                <CompactSingleSelect
                  options={monthOptions}
                  value={
                    monthOptions.find(
                      (m) =>
                        String(m.value) ===
                        String(values.month ?? selectedMonth),
                    ) ?? null
                  }
                  onChange={(opt) => {
                    if (opt) {
                      if (onMonthChange) {
                        onMonthChange(String(opt.value));
                      } else {
                        onChange({ ...values, month: String(opt.value) });
                      }
                    }
                  }}
                  placeholder="Select Month..."
                />
              </div>
            )}

            {showYearsSelect && yearsOptions.length > 0 && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Compare Years
                </label>
                <CompactSingleSelect
                  options={yearsOptions}
                  value={
                    yearsOptions.find(
                      (y) =>
                        String(y.value) ===
                        String(values.yearsLimit ?? selectedYears),
                    ) ?? null
                  }
                  onChange={(opt) => {
                    if (opt) {
                      if (onYearsChange) {
                        onYearsChange(String(opt.value));
                      } else {
                        onChange({ ...values, yearsLimit: String(opt.value) });
                      }
                    }
                  }}
                  placeholder="All Years..."
                />
              </div>
            )}

            {showMultiMonthSelect && monthOptions.length > 0 && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Month
                </label>
                <CompactMultiSelect
                  options={monthOptions}
                  value={values.months || []}
                  onChange={(months) => onChange({ ...values, months })}
                  placeholder="All Months..."
                />
              </div>
            )}

            {showDateRange && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Date Range
                </label>
                <DateRangePicker
                  startDate={values.startDate}
                  endDate={values.endDate}
                  minDate={minDate}
                  maxDate={maxDate}
                  onChange={(s, e) =>
                    onChange({ ...values, startDate: s, endDate: e })
                  }
                  placeholder="Select date range..."
                />
              </div>
            )}

            {showItemCode && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Item Code
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={values.itemCode || ""}
                    onChange={(e) =>
                      onChange({ ...values, itemCode: e.target.value })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") onApply();
                    }}
                    placeholder="Enter item code..."
                    className="w-full h-[30px] px-2.5 pr-6 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f172a] text-[11px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-primary"
                  />
                  {values.itemCode && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...values, itemCode: "" })}
                      className="absolute right-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {showBranches && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Branch / Store
                </label>
                <CompactMultiSelect
                  options={options.branches}
                  value={values.branches}
                  onChange={(branches) => onChange({ ...values, branches })}
                  placeholder="All Branches..."
                  isLoading={isLoadingOptions}
                />
              </div>
            )}

            {showStates && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  State
                </label>
                <CompactMultiSelect
                  options={options.states || []}
                  value={values.states || []}
                  onChange={(states) => onChange({ ...values, states })}
                  placeholder="All States..."
                  isLoading={isLoadingOptions}
                />
              </div>
            )}

            {showCities && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  City
                </label>
                <CompactMultiSelect
                  options={options.cities || []}
                  value={values.cities || []}
                  onChange={(cities) => onChange({ ...values, cities })}
                  placeholder="All Cities..."
                  isLoading={isLoadingOptions}
                />
              </div>
            )}

            {showDepartments && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Department
                </label>
                <CompactMultiSelect
                  options={options.departments}
                  value={values.departments}
                  onChange={(departments) => onChange({ ...values, departments })}
                  placeholder="All Depts..."
                  isLoading={isLoadingOptions}
                />
              </div>
            )}

            {showCategories && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Category
                </label>
                <CompactMultiSelect
                  options={options.categories}
                  value={values.categories}
                  onChange={(categories) =>
                    onChange({
                      ...values,
                      categories,
                      subcategories:
                        categories.length === 0 ? [] : values.subcategories,
                    })
                  }
                  placeholder="All Cats..."
                  isLoading={isLoadingOptions}
                />
              </div>
            )}

            {showSubcategories && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Subcategory
                </label>
                <CompactMultiSelect
                  options={
                    values.categories.length > 0 ? dynamicSubcategories : []
                  }
                  value={values.subcategories || []}
                  onChange={(subcategories) =>
                    onChange({ ...values, subcategories })
                  }
                  placeholder={
                    values.categories.length > 0
                      ? "All Subcats..."
                      : "Select Cat first..."
                  }
                  isDisabled={values.categories.length === 0}
                  isLoading={isLoadingSubcategories}
                />
              </div>
            )}

            {showStatus && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Status
                </label>
                <CompactMultiSelect
                  options={STATUS_OPTIONS}
                  value={values.status || []}
                  onChange={(status) => onChange({ ...values, status })}
                  placeholder="All Statuses..."
                />
              </div>
            )}

            {showPriceRanges && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Price Range
                </label>
                <CompactMultiSelect
                  options={priceRangeOptions}
                  value={values.priceRanges || []}
                  onChange={(priceRanges) => onChange({ ...values, priceRanges })}
                  placeholder="All Price Ranges..."
                />
              </div>
            )}

            {showSourcing && (
              <div className="flex-1 min-w-[155px] space-y-0.5">
                <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Sourcing
                </label>
                <CompactMultiSelect
                  options={SOURCING_OPTIONS}
                  value={values.sourcing || []}
                  onChange={(sourcing) => onChange({ ...values, sourcing })}
                  placeholder="All Sourcing..."
                />
              </div>
            )}

            {/* Actions: Oracle ERP Style Search / Clear / Hide */}
            <div className="flex items-center justify-end gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onApply}
                className={`h-[30px] px-3 rounded-[3px] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                  hasPendingChanges
                    ? "bg-[#0d6b8b] hover:bg-[#09546e] text-white ring-2 ring-[#0d6b8b]/30"
                    : "bg-[#2878b5] hover:bg-[#1f6398] text-white"
                }`}
              >
                <Check size={12} strokeWidth={2.5} />
                <span>Search</span>
              </button>
              {(activeFiltersCount > 0 || hasPendingChanges) && (
                <button
                  type="button"
                  onClick={onReset}
                  title="Clear All Filters"
                  className="h-[30px] px-2.5 rounded-[3px] bg-[#d94136] hover:bg-[#b83228] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <FilterX size={11} />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                title="Hide Filter Bar"
                className="h-[30px] px-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
