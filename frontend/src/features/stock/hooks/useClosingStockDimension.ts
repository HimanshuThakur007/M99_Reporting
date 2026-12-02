import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { OptionType } from "../../../context/FilterContext";
import {
  fetchClosingStockDimensionSummary,
  fetchClosingStockDimensionItems,
  getClosingStockDimensionExportUrl,
  type BranchClosingStockFilterParams,
  type BranchItemClosingStockRow,
  type ClosingStockDimension,
} from "../services/branchClosingStock.api";
import type { BranchClosingStockAppliedFilters } from "./useBranchClosingStock";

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

export const useClosingStockDimension = (dimension: ClosingStockDimension) => {
  const queryClient = useQueryClient();

  const [appliedFilters, setAppliedFilters] = useState<BranchClosingStockAppliedFilters>(EMPTY_FILTERS);
  const [selectedGroup, setSelectedGroup] = useState<{ groupKey: string; groupName: string } | null>(
    null
  );

  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(100);
  const [accumulatedItems, setAccumulatedItems] = useState<
    (BranchItemClosingStockRow & { branchCount?: number })[]
  >([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Reset drill-down state when switching dimension route
  useEffect(() => {
    setSelectedGroup(null);
    setPage(1);
    setAccumulatedItems([]);
    setAppliedFilters(EMPTY_FILTERS);
  }, [dimension]);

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

  const summaryQuery = useQuery({
    queryKey: ["closing-stock-dimension", dimension, "summary", apiFilterParams],
    queryFn: () => fetchClosingStockDimensionSummary(dimension, apiFilterParams),
    enabled: selectedGroup === null,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const itemFilterParams = useMemo(
    () => ({ ...apiFilterParams, page, limit }),
    [apiFilterParams, page, limit]
  );

  const itemsQuery = useQuery({
    queryKey: ["closing-stock-dimension", dimension, "items", selectedGroup?.groupKey, itemFilterParams],
    queryFn: () => fetchClosingStockDimensionItems(dimension, selectedGroup!.groupKey, itemFilterParams),
    enabled: selectedGroup !== null,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (itemsQuery.data?.data?.rows) {
      if (page === 1) {
        setAccumulatedItems(itemsQuery.data.data.rows);
      } else {
        setAccumulatedItems((prev) => {
          const existingKeys = new Set(prev.map((r) => `${r.userCode}_${r.itemDetCode}`));
          const fresh = itemsQuery.data!.data.rows.filter(
            (r) => !existingKeys.has(`${r.userCode}_${r.itemDetCode}`)
          );
          return [...prev, ...fresh];
        });
      }
    }
  }, [itemsQuery.data, page]);

  const drillDownToGroup = useCallback((groupKey: string, groupName: string) => {
    setPage(1);
    setAccumulatedItems([]);
    setSelectedGroup({ groupKey, groupName });
  }, []);

  const backToSummary = useCallback(() => {
    setSelectedGroup(null);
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
    if (itemsQuery.data?.data?.summaryMetrics?.hasMore && !itemsQuery.isFetching) {
      setPage((p) => p + 1);
    }
  }, [itemsQuery.data, itemsQuery.isFetching]);

  const refreshData = useCallback(() => {
    if (selectedGroup) {
      setPage(1);
      setAccumulatedItems([]);
      queryClient.invalidateQueries({
        queryKey: ["closing-stock-dimension", dimension, "items", selectedGroup.groupKey],
      });
    } else {
      queryClient.invalidateQueries({
        queryKey: ["closing-stock-dimension", dimension, "summary"],
      });
    }
  }, [queryClient, dimension, selectedGroup]);

  const exportToExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const url = getClosingStockDimensionExportUrl(
        dimension,
        apiFilterParams,
        selectedGroup?.groupKey
      );
      const token = localStorage.getItem("token") || sessionStorage.getItem("token");
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error(`Export failed (${response.status})`);

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      const monthLabel =
        appliedFilters.monthYear ||
        summaryQuery.data?.data?.monthYear ||
        itemsQuery.data?.data?.monthYear ||
        "report";
      link.download = selectedGroup
        ? `${dimension}_closing_stock_items_${monthLabel}.xlsx`
        : `${dimension}_wise_closing_stock_${monthLabel}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("[useClosingStockDimension] Export error:", err);
    } finally {
      setIsExporting(false);
    }
  }, [dimension, apiFilterParams, selectedGroup, appliedFilters.monthYear, summaryQuery.data, itemsQuery.data]);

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

  const activeData = selectedGroup ? itemsQuery.data?.data : summaryQuery.data?.data;

  return {
    selectedGroup,
    drillDownToGroup,
    backToSummary,
    monthYear: activeData?.monthYear || appliedFilters.monthYear || "",
    reportDate: activeData?.reportDate || "",
    availableMonths: activeData?.availableMonths || [],
    setMonthYear,

    groupRows: summaryQuery.data?.data?.rows || [],
    groupPinnedBottomRow: summaryQuery.data?.data?.pinnedBottomRow
      ? [summaryQuery.data.data.pinnedBottomRow]
      : [],
    groupSummary: summaryQuery.data?.data?.summaryMetrics || {
      totalGroups: 0,
      totalUniqueItems: 0,
      totalQty: 0,
      totalValBcp: 0,
      totalValSp: 0,
    },

    itemRows: accumulatedItems,
    itemPinnedBottomRow: itemsQuery.data?.data?.pinnedBottomRow
      ? [itemsQuery.data.data.pinnedBottomRow]
      : [],
    itemSummary: itemsQuery.data?.data?.summaryMetrics || {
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

    isLoading: selectedGroup ? itemsQuery.isLoading : summaryQuery.isLoading,
    isFetching: selectedGroup ? itemsQuery.isFetching : summaryQuery.isFetching,
    isExporting,
    refreshData,
    exportToExcel,
  };
};
