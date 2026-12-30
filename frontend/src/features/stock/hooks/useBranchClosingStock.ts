import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getStoredAuthToken } from "../../../services/api";
import type { OptionType } from "../../../context/FilterContext";
import {
  fetchBranchWiseClosingStock,
  fetchBranchItemWiseClosingStock,
  getBranchClosingStockExportUrl,
  type BranchClosingStockFilterParams,
  type BranchItemClosingStockRow,
} from "../services/branchClosingStock.api";

export interface BranchClosingStockAppliedFilters {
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

const EMPTY_FILTERS: BranchClosingStockAppliedFilters = {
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

export const useBranchClosingStock = () => {
  const queryClient = useQueryClient();

  const [appliedFilters, setAppliedFilters] = useState<BranchClosingStockAppliedFilters>(EMPTY_FILTERS);
  const [selectedBranch, setSelectedBranch] = useState<{
    branchCode: number;
    branchName: string;
  } | null>(null);

  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(100);
  const [accumulatedItems, setAccumulatedItems] = useState<BranchItemClosingStockRow[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const apiFilterParams = useMemo<BranchClosingStockFilterParams>(() => {
    const params: BranchClosingStockFilterParams = {};
    if (appliedFilters.monthYear) params.monthYear = appliedFilters.monthYear;
    if (appliedFilters.branches.length > 0) {
      params.branches = appliedFilters.branches.map((b) => b.value);
    }
    if (appliedFilters.states.length > 0) {
      params.states = appliedFilters.states.map((s) => String(s.value));
    }
    if (appliedFilters.cities.length > 0) {
      params.cities = appliedFilters.cities.map((c) => String(c.value));
    }
    if (appliedFilters.departments.length > 0) {
      params.departments = appliedFilters.departments.map((d) => String(d.value));
    }
    if (appliedFilters.categories.length > 0) {
      params.categories = appliedFilters.categories.map((c) => String(c.value));
    }
    if (appliedFilters.subcategories.length > 0) {
      params.subcategories = appliedFilters.subcategories.map((s) => String(s.value));
    }
    if (appliedFilters.status.length > 0) {
      params.status = appliedFilters.status.map((s) => String(s.value));
    }
    if (appliedFilters.sourcing.length > 0) {
      params.sourcing = appliedFilters.sourcing.map((s) => String(s.value));
    }
    if (appliedFilters.itemCode.trim()) params.itemCode = appliedFilters.itemCode.trim();
    if (appliedFilters.search.trim()) params.search = appliedFilters.search.trim();
    return params;
  }, [appliedFilters]);

  // Level 1: Branch-Wise Closing Stock
  const branchQuery = useQuery({
    queryKey: ["branch-closing-stock", "branches", apiFilterParams],
    queryFn: () => fetchBranchWiseClosingStock(apiFilterParams),
    enabled: selectedBranch === null,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  // Level 2: Item-Wise Closing Stock for selected branch
  const itemFilterParams = useMemo(
    () => ({ ...apiFilterParams, page, limit }),
    [apiFilterParams, page, limit]
  );

  const itemQuery = useQuery({
    queryKey: ["branch-closing-stock", "items", selectedBranch?.branchCode, itemFilterParams],
    queryFn: () => fetchBranchItemWiseClosingStock(selectedBranch!.branchCode, itemFilterParams),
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
          const existingKeys = new Set(prev.map((r) => `${r.userCode}_${r.itemDetCode}`));
          const fresh = itemQuery.data!.data.rows.filter(
            (r) => !existingKeys.has(`${r.userCode}_${r.itemDetCode}`)
          );
          return [...prev, ...fresh];
        });
      }
    }
  }, [itemQuery.data, page]);

  const drillDownToBranch = useCallback((branchCode: number, branchName: string) => {
    setPage(1);
    setAccumulatedItems([]);
    setSelectedBranch({ branchCode, branchName });
  }, []);

  const backToBranches = useCallback(() => {
    setSelectedBranch(null);
    setPage(1);
    setAccumulatedItems([]);
  }, []);

  const applyFilters = useCallback((next: Partial<BranchClosingStockAppliedFilters>) => {
    setPage(1);
    setAccumulatedItems([]);
    setAppliedFilters((prev) => ({ ...prev, ...next }));
  }, []);

  const resetFilters = useCallback(() => {
    setPage(1);
    setAccumulatedItems([]);
    setAppliedFilters(EMPTY_FILTERS);
  }, []);

  const setMonthYear = useCallback((monthYear: string) => {
    setPage(1);
    setAccumulatedItems([]);
    setAppliedFilters((prev) => ({ ...prev, monthYear }));
  }, []);

  const loadMoreItems = useCallback(() => {
    if (itemQuery.data?.data?.summaryMetrics?.hasMore && !itemQuery.isFetching) {
      setPage((p) => p + 1);
    }
  }, [itemQuery.data, itemQuery.isFetching]);

  const refreshData = useCallback(() => {
    if (selectedBranch) {
      setPage(1);
      setAccumulatedItems([]);
      queryClient.invalidateQueries({
        queryKey: ["branch-closing-stock", "items", selectedBranch.branchCode],
      });
    } else {
      queryClient.invalidateQueries({
        queryKey: ["branch-closing-stock", "branches"],
      });
    }
  }, [queryClient, selectedBranch]);

  const exportToExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const url = getBranchClosingStockExportUrl(apiFilterParams, selectedBranch?.branchCode);
      const token = getStoredAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch(url, { headers, credentials: "include" });
      if (!response.ok) throw new Error(`Export failed (${response.status})`);

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      const monthLabel =
        appliedFilters.monthYear ||
        branchQuery.data?.data?.monthYear ||
        itemQuery.data?.data?.monthYear ||
        "report";
      link.download = selectedBranch
        ? `branch_${selectedBranch.branchCode}_closing_stock_${monthLabel}.xlsx`
        : `branch_wise_closing_stock_${monthLabel}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("[useBranchClosingStock] Export error:", err);
    } finally {
      setIsExporting(false);
    }
  }, [apiFilterParams, selectedBranch, appliedFilters.monthYear, branchQuery.data, itemQuery.data]);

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

  const activeData = selectedBranch ? itemQuery.data?.data : branchQuery.data?.data;

  return {
    selectedBranch,
    drillDownToBranch,
    backToBranches,
    monthYear: activeData?.monthYear || appliedFilters.monthYear || "",
    reportDate: activeData?.reportDate || "",
    availableMonths: activeData?.availableMonths || [],
    setMonthYear,

    // Branch level
    branchRows: branchQuery.data?.data?.rows || [],
    branchPinnedBottomRow: branchQuery.data?.data?.pinnedBottomRow
      ? [branchQuery.data.data.pinnedBottomRow]
      : [],
    branchSummary: branchQuery.data?.data?.summaryMetrics || {
      totalBranches: 0,
      totalUniqueItems: 0,
      totalQty: 0,
      totalValBcp: 0,
      totalValSp: 0,
    },

    // Item level
    branchDetails: itemQuery.data?.data?.branch || selectedBranch,
    itemRows: accumulatedItems,
    itemPinnedBottomRow: itemQuery.data?.data?.pinnedBottomRow
      ? [itemQuery.data.data.pinnedBottomRow]
      : [],
    itemSummary: itemQuery.data?.data?.summaryMetrics || {
      totalRecords: 0,
      totalQty: 0,
      totalValBcp: 0,
      totalValSp: 0,
      currentPage: 1,
      totalPages: 0,
      hasMore: false,
      limit,
    },
    limit,
    setLimit: (newLimit: number) => {
      setPage(1);
      setAccumulatedItems([]);
      setLimit(newLimit);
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
