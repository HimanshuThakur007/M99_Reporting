import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { OptionType } from "../../../context/FilterContext";
import {
  fetchBranchWiseMonthlySale,
  fetchBranchItemWiseMonthlySale,
  getBranchMonthlySaleExportUrl,
  type BranchMonthlySaleFilterParams,
  type BranchItemMonthlySaleRow,
} from "../services/branchMonthlySale.api";

export interface BranchMonthlySaleAppliedFilters {
  monthYear: string;
  branches: OptionType[];
  states: OptionType[];
  cities: OptionType[];
  departments: OptionType[];
  categories: OptionType[];
  subcategories: OptionType[];
  status: OptionType[];
  sourcing: OptionType[];
  itemCode: string;
  search: string;
}

const EMPTY_FILTERS: BranchMonthlySaleAppliedFilters = {
  monthYear: "",
  branches: [],
  states: [],
  cities: [],
  departments: [],
  categories: [],
  subcategories: [],
  status: [],
  sourcing: [],
  itemCode: "",
  search: "",
};

export const useBranchMonthlySale = () => {
  const queryClient = useQueryClient();

  const [appliedFilters, setAppliedFilters] = useState<BranchMonthlySaleAppliedFilters>(EMPTY_FILTERS);
  const [selectedBranch, setSelectedBranch] = useState<{
    branchCode: number;
    branchName: string;
  } | null>(null);

  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(100);
  const [accumulatedItems, setAccumulatedItems] = useState<BranchItemMonthlySaleRow[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const apiFilterParams = useMemo<BranchMonthlySaleFilterParams>(() => {
    const params: BranchMonthlySaleFilterParams = {};
    if (appliedFilters.monthYear) params.monthYear = appliedFilters.monthYear;
    if (appliedFilters.branches.length > 0) params.branches = appliedFilters.branches.map((b) => b.value);
    if (appliedFilters.states.length > 0) params.states = appliedFilters.states.map((s) => String(s.value));
    if (appliedFilters.cities.length > 0) params.cities = appliedFilters.cities.map((c) => String(c.value));
    if (appliedFilters.departments.length > 0) params.departments = appliedFilters.departments.map((d) => String(d.value));
    if (appliedFilters.categories.length > 0) params.categories = appliedFilters.categories.map((c) => String(c.value));
    if (appliedFilters.subcategories.length > 0) params.subcategories = appliedFilters.subcategories.map((s) => String(s.value));
    if (appliedFilters.status.length > 0) params.status = appliedFilters.status.map((s) => String(s.value));
    if (appliedFilters.sourcing.length > 0) params.sourcing = appliedFilters.sourcing.map((s) => String(s.value));
    if (appliedFilters.itemCode.trim()) params.itemCode = appliedFilters.itemCode.trim();
    if (appliedFilters.search.trim()) params.search = appliedFilters.search.trim();
    return params;
  }, [appliedFilters]);

  const branchQuery = useQuery({
    queryKey: ["branch-monthly-sale", "branches", apiFilterParams],
    queryFn: () => fetchBranchWiseMonthlySale(apiFilterParams),
    enabled: selectedBranch === null,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const itemFilterParams = useMemo(
    () => ({ ...apiFilterParams, page, limit }),
    [apiFilterParams, page, limit]
  );

  const itemQuery = useQuery({
    queryKey: ["branch-monthly-sale", "items", selectedBranch?.branchCode, itemFilterParams],
    queryFn: () => fetchBranchItemWiseMonthlySale(selectedBranch!.branchCode, itemFilterParams),
    enabled: selectedBranch !== null,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (itemQuery.data?.data?.rows) {
      if (page === 1) {
        setAccumulatedItems(itemQuery.data.data.rows);
      } else {
        setAccumulatedItems((prev) => {
          const existingKeys = new Set(prev.map((r) => r.userCode));
          const fresh = itemQuery.data!.data.rows.filter(
            (r) => !existingKeys.has(r.userCode)
          );
          return [...prev, ...fresh];
        });
      }
    }
  }, [itemQuery.data, page]);

  const activeData = selectedBranch ? itemQuery.data?.data : branchQuery.data?.data;
  const monthYear = activeData?.monthYear || appliedFilters.monthYear || "";
  const availableMonths = activeData?.availableMonths || [];

  const setMonthYear = useCallback((nextMonth: string) => {
    setPage(1);
    setAccumulatedItems([]);
    setAppliedFilters((prev) => ({ ...prev, monthYear: nextMonth }));
  }, []);

  const drillDownToBranch = useCallback((branchCode: number, branchName: string) => {
    setPage(1);
    setAccumulatedItems([]);
    setSelectedBranch({ branchCode, branchName });
  }, []);

  const backToBranches = useCallback(() => {
    setPage(1);
    setAccumulatedItems([]);
    setSelectedBranch(null);
  }, []);

  const applyFilters = useCallback((next: Partial<BranchMonthlySaleAppliedFilters>) => {
    setPage(1);
    setAccumulatedItems([]);
    setAppliedFilters((prev) => ({ ...prev, ...next }));
  }, []);

  const resetFilters = useCallback(() => {
    setPage(1);
    setAccumulatedItems([]);
    setAppliedFilters((prev) => ({ ...EMPTY_FILTERS, monthYear: prev.monthYear }));
  }, []);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (appliedFilters.branches.length > 0) count++;
    if (appliedFilters.states.length > 0) count++;
    if (appliedFilters.cities.length > 0) count++;
    if (appliedFilters.departments.length > 0) count++;
    if (appliedFilters.categories.length > 0) count++;
    if (appliedFilters.subcategories.length > 0) count++;
    if (appliedFilters.status.length > 0) count++;
    if (appliedFilters.sourcing.length > 0) count++;
    if (appliedFilters.itemCode.trim()) count++;
    if (appliedFilters.search.trim()) count++;
    return count;
  }, [appliedFilters]);

  const loadMoreItems = useCallback(() => {
    if (
      selectedBranch !== null &&
      itemQuery.data?.data?.summaryMetrics?.hasMore &&
      !itemQuery.isFetching
    ) {
      setPage((prev) => prev + 1);
    }
  }, [selectedBranch, itemQuery.data, itemQuery.isFetching]);

  const refreshData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["branch-monthly-sale"] });
  }, [queryClient]);

  const exportToExcel = useCallback(() => {
    setIsExporting(true);
    try {
      const url = getBranchMonthlySaleExportUrl({
        ...apiFilterParams,
        monthYear: monthYear || apiFilterParams.monthYear,
        branchCode: selectedBranch?.branchCode,
      });
      window.location.href = url;
    } finally {
      setTimeout(() => setIsExporting(false), 1200);
    }
  }, [apiFilterParams, monthYear, selectedBranch]);

  return {
    selectedBranch,
    drillDownToBranch,
    backToBranches,
    monthYear,
    availableMonths,
    setMonthYear,
    branchRows: branchQuery.data?.data?.rows || [],
    branchPinnedBottomRow: branchQuery.data?.data?.pinnedBottomRow || null,
    branchSummary: branchQuery.data?.data?.summaryMetrics || {
      totalBranches: 0,
      totalUniqueItems: 0,
      totalQty: 0,
      totalGrossSale: 0,
      totalDiscount: 0,
      totalNetSale: 0,
      totalCogs: 0,
      totalMargin: 0,
    },
    branchDetails: itemQuery.data?.data?.branch || null,
    itemRows: accumulatedItems,
    itemPinnedBottomRow: itemQuery.data?.data?.pinnedBottomRow || null,
    itemSummary: itemQuery.data?.data?.summaryMetrics || {
      totalRecords: 0,
      totalPages: 1,
      hasMore: false,
      totalQty: 0,
      totalGrossSale: 0,
      totalDiscount: 0,
      totalNetSale: 0,
      totalCogs: 0,
      totalMargin: 0,
    },
    limit,
    setLimit: (next: number) => {
      setPage(1);
      setAccumulatedItems([]);
      setLimit(next);
    },
    loadMoreItems,
    appliedFilters,
    applyFilters,
    resetFilters,
    activeFiltersCount,
    isLoading: selectedBranch ? itemQuery.isLoading : branchQuery.isLoading,
    isFetching: selectedBranch ? itemQuery.isFetching : branchQuery.isFetching,
    isExporting,
    refreshData,
    exportToExcel,
  };
};
