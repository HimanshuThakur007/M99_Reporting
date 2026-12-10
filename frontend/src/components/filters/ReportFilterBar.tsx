import { useEffect } from "react";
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

  const activePillsBar =
    hasActivePills && applied ? (
      <div className="flex shrink-0 items-center justify-between px-3 py-1 bg-primary/[0.04] dark:bg-primary/[0.08] border-b border-slate-200/80 dark:border-slate-800/80 gap-2 flex-wrap animate-fadeIn">
        <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
          <span className="text-[9px] font-black text-primary dark:text-sky-300 uppercase tracking-widest mr-0.5 whitespace-nowrap">
            Active Filters:
          </span>

          {(applied.startDate || applied.endDate) && (
            <span className="inline-flex items-center gap-1 bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold">
              <span>
                Date: {applied.startDate || "..."} to {applied.endDate || "..."}
              </span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("dateRange")}
                  className="hover:text-amber-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          )}

          {applied.month && applied.month !== "ALL" && (
            <span className="inline-flex items-center gap-1 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold">
              <span>Month: {applied.month}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("month")}
                  className="hover:text-emerald-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          )}

          {(applied.months || []).map((m) => (
            <span
              key={`m-${m.value}`}
              className="inline-flex items-center gap-1 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>Month: {m.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("months", m.value)}
                  className="hover:text-emerald-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {(applied.itemCode || "").trim() && (
            <span className="inline-flex items-center gap-1 bg-sky-500/10 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold">
              <span>Item Code: {applied.itemCode}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("itemCode")}
                  className="hover:text-sky-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          )}

          {applied.branches.map((b) => (
            <span
              key={`b-${b.value}`}
              className="inline-flex items-center gap-1 bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>Branch: {b.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("branches", b.value)}
                  className="hover:text-blue-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {(applied.states || []).map((s) => (
            <span
              key={`st-${s.value}`}
              className="inline-flex items-center gap-1 bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>State: {s.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("states", s.value)}
                  className="hover:text-cyan-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {(applied.cities || []).map((c) => (
            <span
              key={`ct-${c.value}`}
              className="inline-flex items-center gap-1 bg-teal-500/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>City: {c.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("cities", c.value)}
                  className="hover:text-teal-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {applied.departments.map((d) => (
            <span
              key={`d-${d.value}`}
              className="inline-flex items-center gap-1 bg-violet-500/10 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 border border-violet-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>Dept: {d.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("departments", d.value)}
                  className="hover:text-violet-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {applied.categories.map((c) => (
            <span
              key={`c-${c.value}`}
              className="inline-flex items-center gap-1 bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>Cat: {c.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("categories", c.value)}
                  className="hover:text-indigo-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {(applied.subcategories || []).map((s) => (
            <span
              key={`sub-${s.value}`}
              className="inline-flex items-center gap-1 bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>Subcat: {s.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("subcategories", s.value)}
                  className="hover:text-purple-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {(applied.status || []).map((st) => (
            <span
              key={`st-${st.value}`}
              className="inline-flex items-center gap-1 bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>Status: {st.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("status", st.value)}
                  className="hover:text-cyan-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {(applied.sourcing || []).map((sc) => (
            <span
              key={`sc-${sc.value}`}
              className="inline-flex items-center gap-1 bg-teal-500/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>Sourcing: {sc.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("sourcing", sc.value)}
                  className="hover:text-teal-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}

          {(applied.priceRanges || []).map((pr) => (
            <span
              key={`pr-${pr.value}`}
              className="inline-flex items-center gap-1 bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/25 px-2 py-0.5 rounded-md text-[10px] font-bold"
            >
              <span>Price Range: {pr.label}</span>
              {onRemoveApplied && (
                <button
                  type="button"
                  onClick={() => onRemoveApplied("priceRanges", pr.value)}
                  className="hover:text-amber-950 dark:hover:text-white cursor-pointer"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </span>
          ))}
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
                    monthOptions.find((m) => m.value === selectedMonth) ?? null
                  }
                  onChange={(opt) => {
                    if (opt) onMonthChange?.(String(opt.value));
                  }}
                  placeholder="Select Month..."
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
