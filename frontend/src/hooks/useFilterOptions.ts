import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import type { DropdownOptions, OptionType } from "../context/FilterContext";

export interface SubcategoryWithCategories extends OptionType {
  categories: string[];
}

const EMPTY_OPTIONS: DropdownOptions = {
  branches: [],
  states: [],
  cities: [],
  categories: [],
  subcategories: [],
  departments: [],
  vendors: [],
  months: [],
};

/**
 * Centralized React Query hook for report filter dropdown options.
 * Cached indefinitely during the session (staleTime: Infinity) so it executes ONCE
 * regardless of route changes or component remounts.
 */
export function useFilterOptions() {
  const query = useQuery<DropdownOptions>({
    queryKey: ["report-dropdown-options", "v2"],
    queryFn: async () => {
      const json = await api.get("/reports/dropdown-options");
      if (json?.success && json?.data) {
        return json.data as DropdownOptions;
      }
      return EMPTY_OPTIONS;
    },
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60, // 1 hour
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return {
    options: query.data ?? EMPTY_OPTIONS,
    isLoadingOptions: query.isLoading,
    refetchOptions: query.refetch,
  };
}

/**
 * Centralized React Query hook that loads ALL subcategories (with category mapping) ONCE
 * via GET /reports/subcategories and caches them indefinitely.
 */
export function useAllSubcategories() {
  const query = useQuery<SubcategoryWithCategories[]>({
    queryKey: ["report-all-subcategories"],
    queryFn: async () => {
      const json = await api.get("/reports/subcategories");
      if (json?.success && Array.isArray(json?.data)) {
        return json.data as SubcategoryWithCategories[];
      }
      return [];
    },
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return {
    allSubcategories: query.data ?? [],
    isLoadingAllSubcategories: query.isLoading,
  };
}

/**
 * Client-side filtered subcategories based on selected categories.
 * Uses the centralized cached /reports/subcategories response — never hits the API again!
 */
export function useSubcategoryOptions(selectedCategories: OptionType[]) {
  const { allSubcategories, isLoadingAllSubcategories } = useAllSubcategories();

  const subcategories = useMemo<OptionType[]>(() => {
    if (selectedCategories.length === 0) {
      return [];
    }
    const selectedSet = new Set(selectedCategories.map((c) => String(c.value)));
    return allSubcategories
      .filter((sub) => sub.categories.some((cat) => selectedSet.has(cat)))
      .map(({ value, label }) => ({ value, label }));
  }, [allSubcategories, selectedCategories]);

  return {
    subcategories,
    isLoadingSubcategories: isLoadingAllSubcategories,
  };
}
