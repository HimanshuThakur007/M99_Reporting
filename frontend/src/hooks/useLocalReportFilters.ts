import { useState, useMemo, useCallback } from "react";
import type { OptionType } from "../context/FilterContext";
import {
  EMPTY_REPORT_FILTER_VALUES,
  type FilterKey,
  type ReportFilterValues,
} from "../components/filters/ReportFilterBar";

export function useLocalReportFilters(
  initialValues?: Partial<ReportFilterValues>
) {
  const defaults = useMemo<ReportFilterValues>(
    () => ({
      ...EMPTY_REPORT_FILTER_VALUES,
      ...initialValues,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [applied, setApplied] = useState<ReportFilterValues>(defaults);
  const [draft, setDraft] = useState<ReportFilterValues>(defaults);
  const [showFiltersBar, setShowFiltersBar] = useState(false);

  const hasPendingChanges = useMemo(() => {
    const sameList = (a: OptionType[] = [], b: OptionType[] = []) =>
      a.length === b.length && a.every((item, idx) => item.value === b[idx]?.value);

    return (
      draft.startDate !== applied.startDate ||
      draft.endDate !== applied.endDate ||
      (draft.month || "") !== (applied.month || "") ||
      (draft.yearsLimit || "") !== (applied.yearsLimit || "") ||
      (draft.itemCode || "").trim() !== (applied.itemCode || "").trim() ||
      !sameList(draft.branches, applied.branches) ||
      !sameList(draft.departments, applied.departments) ||
      !sameList(draft.categories, applied.categories) ||
      !sameList(draft.subcategories, applied.subcategories) ||
      !sameList(draft.status, applied.status) ||
      !sameList(draft.sourcing, applied.sourcing)
    );
  }, [draft, applied]);

  const activeFiltersCount = useMemo(
    () =>
      (applied.startDate || applied.endDate ? 1 : 0) +
      (applied.month && applied.month !== "ALL" ? 1 : 0) +
      (applied.yearsLimit && applied.yearsLimit !== "ALL" ? 1 : 0) +
      ((applied.itemCode || "").trim() ? 1 : 0) +
      (applied.branches.length > 0 ? 1 : 0) +
      (applied.departments.length > 0 ? 1 : 0) +
      (applied.categories.length > 0 ? 1 : 0) +
      ((applied.subcategories?.length || 0) > 0 ? 1 : 0) +
      ((applied.status?.length || 0) > 0 ? 1 : 0) +
      ((applied.sourcing?.length || 0) > 0 ? 1 : 0),
    [applied]
  );

  const apply = useCallback(() => {
    setApplied(draft);
  }, [draft]);

  const reset = useCallback(() => {
    setDraft(defaults);
    setApplied(defaults);
  }, [defaults]);

  const removeAppliedFilter = useCallback(
    (key: FilterKey, value?: string | number) => {
      const updater = (prev: ReportFilterValues): ReportFilterValues => {
        if (key === "dateRange") {
          return { ...prev, startDate: "", endDate: "" };
        }
        if (key === "itemCode") {
          return { ...prev, itemCode: "" };
        }
        if (key === "month") {
          return { ...prev, month: "ALL" };
        }
        if (key === "yearsLimit") {
          return { ...prev, yearsLimit: "ALL" };
        }
        const list = prev[key] || [];
        const nextList = list.filter((item) => item.value !== value);
        // If removing last category, also clear subcategories
        if (key === "categories" && nextList.length === 0) {
          return { ...prev, categories: [], subcategories: [] };
        }
        return {
          ...prev,
          [key]: nextList,
        };
      };
      setApplied(updater);
      setDraft(updater);
    },
    []
  );

  return {
    applied,
    draft,
    setDraft,
    apply,
    reset,
    removeAppliedFilter,
    showFiltersBar,
    setShowFiltersBar,
    hasPendingChanges,
    activeFiltersCount,
  };
}
