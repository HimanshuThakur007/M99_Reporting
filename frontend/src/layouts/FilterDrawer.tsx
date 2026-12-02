import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import Select from "react-select";
import { X, FilterX } from "lucide-react";
import { useFilter } from "../context/FilterContext";
import type { OptionType } from "../context/FilterContext";
import { useTheme } from "../context/ThemeContext";
import DateRangePicker from "../components/ui/DateRangePicker";

const STATUS_OPTIONS: OptionType[] = [
  { value: "ACTIVE", label: "ACTIVE" },
  { value: "INACTIVE", label: "INACTIVE" },
  { value: "TEMPORARY ACTIVE", label: "TEMPORARY ACTIVE" },
];

const SOURCING_OPTIONS: OptionType[] = [
  { value: "LOCAL", label: "LOCAL" },
  { value: "IMPORT", label: "IMPORT" },
];

export default function FilterDrawer() {
  const {
    options,
    isLoadingOptions,
    selectedBranches,
    setSelectedBranches,
    selectedCategories,
    setSelectedCategories,
    selectedSubCategories,
    setSelectedSubCategories,
    selectedDepartments,
    setSelectedDepartments,
    selectedVendors,
    setSelectedVendors,
    selectedStatus,
    setSelectedStatus,
    selectedSourcing,
    setSelectedSourcing,
    selectedMonths,
    setSelectedMonths,
    itemSearch,
    setItemSearch,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    isDrawerOpen,
    setIsDrawerOpen,
    handleClearFilters,
  } = useFilter();

  const { isDark, activeAccent } = useTheme();

  // Custom react-select styling to dynamically match theme and dark mode
  const selectStyles = useMemo(() => ({
    control: (provided: any, state: any) => ({
      ...provided,
      minHeight: "34px",
      fontSize: "11px",
      borderRadius: "0.5rem",
      borderColor: state.isFocused
        ? activeAccent.primary
        : isDark
          ? "#334155"
          : "#e2e8f0",
      backgroundColor: isDark ? "#0f172a" : "#ffffff",
      boxShadow: "none",
      "&:hover": {
        borderColor: isDark ? "#475569" : "#cbd5e1",
      },
    }),
    valueContainer: (provided: any) => ({
      ...provided,
      padding: "2px 8px",
    }),
    input: (provided: any) => ({
      ...provided,
      margin: "0px",
      color: isDark ? "#f8fafc" : "#0f172a",
    }),
    placeholder: (provided: any) => ({
      ...provided,
      color: isDark ? "#64748b" : "#94a3b8",
      fontSize: "11px",
    }),
    singleValue: (provided: any) => ({
      ...provided,
      color: isDark ? "#f8fafc" : "#0f172a",
      fontSize: "11px",
    }),
    multiValue: (provided: any) => ({
      ...provided,
      backgroundColor: isDark ? `${activeAccent.primary}25` : activeAccent.light,
      borderRadius: "0.375rem",
      border: `1px solid ${activeAccent.border}`,
    }),
    multiValueLabel: (provided: any) => ({
      ...provided,
      color: isDark ? "#f8fafc" : activeAccent.primary,
      fontSize: "10px",
      fontWeight: "bold",
    }),
    multiValueRemove: (provided: any) => ({
      ...provided,
      color: isDark ? "#94a3b8" : "#64748b",
      "&:hover": {
        backgroundColor: "rgba(239, 68, 68, 0.2)",
        color: "#ef4444",
      },
    }),
    menu: (provided: any) => ({
      ...provided,
      backgroundColor: isDark ? "#0f172a" : "#ffffff",
      border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
      borderRadius: "0.5rem",
      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.3)",
      zIndex: 60,
    }),
    option: (provided: any, state: any) => ({
      ...provided,
      fontSize: "11px",
      backgroundColor: state.isSelected
        ? activeAccent.primary
        : state.isFocused
          ? isDark
            ? "#1e293b"
            : activeAccent.light
          : isDark
            ? "#0f172a"
            : "#ffffff",
      color: state.isSelected
        ? "#ffffff"
        : isDark
          ? "#f8fafc"
          : "#334155",
      cursor: "pointer",
    }),
  }), [isDark, activeAccent]);

  const location = useLocation();
  const isStoreTargets =
    location.pathname.includes("/store-targets") ||
    (location.pathname.includes("/target-achievement") &&
      location.search.includes("tab=store-targets"));

  const isMarginComparison =
    location.pathname.includes("/margin-comparison") ||
    (location.pathname.includes("/stock") &&
      location.search.includes("tab=margin-comparison"));

  const isDayWiseStockSale =
    location.pathname.includes("/day-wise-stock-sale") ||
    (location.pathname.includes("/stock") &&
      location.search.includes("tab=day-wise-stock-sale"));

  if (!isDrawerOpen || isStoreTargets) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-45 bg-black/40 backdrop-blur-xs transition-opacity duration-300"
        onClick={() => setIsDrawerOpen(false)}
      />

      {/* Drawer Panel */}
      <div className="fixed right-0 top-0 z-50 flex h-full w-80 flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] shadow-2xl transition-transform duration-300 ease-in-out">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3 bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full animate-pulse"
              style={{ backgroundColor: activeAccent.primary }}
            />
            <h2 className="text-sm font-bold text-slate-800 dark:text-white">Global Filters</h2>
          </div>
          <button
            onClick={() => setIsDrawerOpen(false)}
            className="rounded-full p-1 text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Filters Form Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          
          {/* Keyword Search */}
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Search Item / Vendor / Desc
            </label>
            <input
              type="text"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="Search keyword..."
              className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs text-slate-700 dark:text-slate-200 transition-all focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
          </div>

          {/* Month Select */}
          {!isDayWiseStockSale && options.months && options.months.length > 0 && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Month
              </label>
              <Select
                options={options.months}
                value={selectedMonths}
                onChange={(val) => setSelectedMonths(val ? (val as OptionType[]) : [])}
                placeholder="All Months..."
                styles={selectStyles}
                isClearable
                isMulti
                isLoading={isLoadingOptions}
              />
            </div>
          )}

          {/* Branch Select (for standard reports) */}
          {!isMarginComparison && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Branch</label>
              <Select
                options={options.branches}
                value={selectedBranches}
                onChange={(val) => setSelectedBranches(val ? (val as OptionType[]) : [])}
                placeholder="All Branches..."
                styles={selectStyles}
                isClearable
                isMulti
                isLoading={isLoadingOptions}
              />
            </div>
          )}

          {/* Department Select */}
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Department</label>
            <Select
              options={options.departments}
              value={selectedDepartments}
              onChange={(val) => setSelectedDepartments(val ? (val as OptionType[]) : [])}
              placeholder="All Departments..."
              styles={selectStyles}
              isClearable
              isMulti
              isLoading={isLoadingOptions}
            />
          </div>

          {/* Category Select */}
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Category</label>
            <Select
              options={options.categories}
              value={selectedCategories}
              onChange={(val) => setSelectedCategories(val ? (val as OptionType[]) : [])}
              placeholder="All Categories..."
              styles={selectStyles}
              isClearable
              isMulti
              isLoading={isLoadingOptions}
            />
          </div>

          {/* Subcategory Select */}
          {!isDayWiseStockSale && selectedCategories.length > 0 && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Subcategory</label>
              <Select
                options={options.subcategories}
                value={selectedSubCategories}
                onChange={(val) => setSelectedSubCategories(val ? (val as OptionType[]) : [])}
                placeholder="All Subcategories..."
                styles={selectStyles}
                isClearable
                isMulti
                isLoading={isLoadingOptions}
              />
            </div>
          )}

          {/* Vendor / Supplier Select */}
          {!isDayWiseStockSale && (isMarginComparison || (options.vendors && options.vendors.length > 0)) && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Vendor / Supplier</label>
              <Select
                options={options.vendors || []}
                value={selectedVendors}
                onChange={(val) => setSelectedVendors(val ? (val as OptionType[]) : [])}
                placeholder="All Vendors..."
                styles={selectStyles}
                isClearable
                isMulti
                isLoading={isLoadingOptions}
              />
            </div>
          )}

          {/* Status Select */}
          {isMarginComparison && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Active / Inactive Status</label>
              <Select
                options={STATUS_OPTIONS}
                value={selectedStatus}
                onChange={(val) => setSelectedStatus(val ? (val as OptionType[]) : [])}
                placeholder="All Statuses..."
                styles={selectStyles}
                isClearable
                isMulti
              />
            </div>
          )}

          {/* Sourcing Select */}
          {isMarginComparison && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Sourcing (Local / Import)</label>
              <Select
                options={SOURCING_OPTIONS}
                value={selectedSourcing}
                onChange={(val) => setSelectedSourcing(val ? (val as OptionType[]) : [])}
                placeholder="All Sourcing..."
                styles={selectStyles}
                isClearable
                isMulti
              />
            </div>
          )}

          {/* Date Range (only for non-margin-comparison reports) */}
          {!isMarginComparison && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Date Range
              </label>
              <DateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(s, e) => {
                  setStartDate(s);
                  setEndDate(e);
                }}
                placeholder="Select date range..."
              />
            </div>
          )}

        </div>

        {/* Footer actions */}
        <div className="border-t border-slate-100 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-900/60 flex items-center gap-2">
          <button
            onClick={handleClearFilters}
            className="flex items-center justify-center gap-1 w-full h-9 rounded-lg border border-slate-200 dark:border-slate-750 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors shadow-2xs cursor-pointer"
          >
            <FilterX size={12} />
            <span>Reset All</span>
          </button>
          
          <button
            onClick={() => setIsDrawerOpen(false)}
            className="flex items-center justify-center w-full h-9 rounded-lg bg-primary hover:bg-primary-hover text-xs font-bold text-white transition-colors shadow-md cursor-pointer"
          >
            <span>Close</span>
          </button>
        </div>
      </div>
    </>
  );
}
