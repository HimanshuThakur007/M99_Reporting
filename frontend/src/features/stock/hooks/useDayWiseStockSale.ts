import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getStoredAuthToken } from "../../../services/api";
import type { OptionType } from "../../../context/FilterContext";
import {
  fetchDayWiseStockSaleReport,
  getDayWiseStockSaleExportUrl,
  type DayWiseStockSaleFilterParams,
} from "../services/dayWiseStockSale.api";
import {
  type DayConfig,
  type DayWiseStockSaleItem,
} from "../data/dayWiseStockSaleDummyData";

export interface DayWiseLocalFilters {
  branches: OptionType[];
  departments: OptionType[];
  categories: OptionType[];
  subcategories: OptionType[];
  startDate: string;
  endDate: string;
  search: string;
}

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Returns a dynamic 7-day inclusive range ending today (e.g., Dec 1 to Dec 7 when today is Dec 7).
 */
export function getDefaultLast7DaysRange(): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6);
  return {
    startDate: formatLocalDate(start),
    endDate: formatLocalDate(end),
  };
}

export function getDefaultDayWiseFilters(): DayWiseLocalFilters {
  const { startDate, endDate } = getDefaultLast7DaysRange();
  return {
    branches: [],
    departments: [],
    categories: [],
    subcategories: [],
    startDate,
    endDate,
    search: "",
  };
}

export const DEFAULT_DAY_WISE_FILTERS: DayWiseLocalFilters = getDefaultDayWiseFilters();

export const useDayWiseStockSale = () => {
  const queryClient = useQueryClient();

  // Independent, self-contained filter state (decoupled from global FilterContext)
  const [appliedFilters, setAppliedFilters] = useState<DayWiseLocalFilters>(() =>
    getDefaultDayWiseFilters()
  );
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(500);
  const [accumulatedRows, setAccumulatedRows] = useState<DayWiseStockSaleItem[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const apiFilterParams = useMemo<DayWiseStockSaleFilterParams>(() => {
    const params: DayWiseStockSaleFilterParams = {
      branches: appliedFilters.branches.map((b) => b.value),
      departments: appliedFilters.departments.map((d) => String(d.value)),
      categories: appliedFilters.categories.map((c) => String(c.value)),
      subcategories: appliedFilters.subcategories.map((s) => String(s.value)),
      search: appliedFilters.search.trim() || undefined,
      startDate: appliedFilters.startDate || undefined,
      endDate: appliedFilters.endDate || undefined,
      page,
      limit,
    };
    return params;
  }, [appliedFilters, page, limit]);

  // Cached React Query fetch — prevents duplicate calls across route switches
  const { data: queryRes, isLoading, isFetching, error } = useQuery({
    queryKey: ["day-wise-stock-sale", apiFilterParams],
    queryFn: () => fetchDayWiseStockSaleReport(apiFilterParams),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Append newly loaded pages cleanly without duplicating rows
  useEffect(() => {
    if (!queryRes?.success || !queryRes.data) return;
    const incoming = queryRes.data.rows || [];
    if (page === 1) {
      setAccumulatedRows(incoming);
    } else {
      setAccumulatedRows((prev) => {
        const existingKeys = new Set(
          prev.map((r) => (r.id ? String(r.id) : `${r.storeName}_${r.sku}`))
        );
        const unique = incoming.filter(
          (r) => !existingKeys.has(r.id ? String(r.id) : `${r.storeName}_${r.sku}`)
        );
        return [...prev, ...unique];
      });
    }
  }, [queryRes, page]);

  const days: DayConfig[] = queryRes?.data?.days || [];
  const pinnedBottomRow = queryRes?.data?.pinnedBottomRow || null;
  const totalRecords = queryRes?.data?.summaryMetrics?.totalRecords || 0;
  const totalPages = queryRes?.data?.summaryMetrics?.totalPages || 1;
  const hasMore =
    queryRes?.data?.summaryMetrics?.hasMore ?? page < totalPages;

  const summaryMetrics = useMemo(
    () => ({
      totalRecords,
      totalStores: queryRes?.data?.summaryMetrics?.totalStores || 0,
      totalSKUs: queryRes?.data?.summaryMetrics?.totalSKUs || 0,
      totalDays: queryRes?.data?.summaryMetrics?.totalDays || 0,
      totalSaleQty: queryRes?.data?.summaryMetrics?.totalSaleQty || 0,
      totalClosingStock: queryRes?.data?.summaryMetrics?.totalClosingStock || 0,
    }),
    [queryRes, totalRecords]
  );

  const activeFiltersCount = useMemo(
    () =>
      (appliedFilters.branches.length > 0 ? 1 : 0) +
      (appliedFilters.departments.length > 0 ? 1 : 0) +
      (appliedFilters.categories.length > 0 ? 1 : 0) +
      (appliedFilters.subcategories.length > 0 ? 1 : 0) +
      (appliedFilters.startDate || appliedFilters.endDate ? 1 : 0) +
      (appliedFilters.search.trim() ? 1 : 0),
    [appliedFilters]
  );

  const applyFilters = useCallback((next: DayWiseLocalFilters) => {
    setPage(1);
    setAppliedFilters(next);
  }, []);

  const resetFilters = useCallback(() => {
    setPage(1);
    setAppliedFilters(getDefaultDayWiseFilters());
  }, []);

  const handleSetLimit = useCallback((nextLimit: number) => {
    setPage(1);
    setLimit(nextLimit);
  }, []);

  const loadMore = useCallback(() => {
    if (hasMore && !isLoading && !isFetching) {
      setPage((prev) => prev + 1);
    }
  }, [hasMore, isLoading, isFetching]);

  const pinnedBottomRowData = useMemo(
    () => (pinnedBottomRow ? [pinnedBottomRow] : []),
    [pinnedBottomRow]
  );

  const refreshData = useCallback(() => {
    setPage(1);
    queryClient.invalidateQueries({ queryKey: ["day-wise-stock-sale"] });
  }, [queryClient]);

  const exportToExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const exportParams: DayWiseStockSaleFilterParams = {
        branches: appliedFilters.branches.map((b) => b.value),
        departments: appliedFilters.departments.map((d) => String(d.value)),
        categories: appliedFilters.categories.map((c) => String(c.value)),
        subcategories: appliedFilters.subcategories.map((s) => String(s.value)),
        search: appliedFilters.search.trim() || undefined,
        startDate: appliedFilters.startDate || undefined,
        endDate: appliedFilters.endDate || undefined,
      };

      const url = getDayWiseStockSaleExportUrl(exportParams);
      const token = getStoredAuthToken();
      const response = await fetch(url, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) {
        throw new Error(`Export failed with status ${response.status}`);
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `DAY-WISE STOCK AND SALE REPORT STORE WISE_${appliedFilters.startDate || "2026-11"}_${appliedFilters.endDate || ""}_${Date.now()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err: any) {
      console.error("[useDayWiseStockSale] Export to Excel failed:", err);
      alert(err?.message || "Failed to export Excel spreadsheet");
    } finally {
      setIsExporting(false);
    }
  }, [appliedFilters]);

  return {
    days,
    rowData: accumulatedRows,
    summaryMetrics,
    pinnedBottomRowData,
    appliedFilters,
    applyFilters,
    resetFilters,
    activeFiltersCount,
    apiFilterParams,
    page,
    setPage,
    limit,
    setLimit: handleSetLimit,
    totalPages,
    totalRecords,
    hasMore,
    loadMore,
    isLoading,
    isFetching,
    isExporting,
    error: error ? (error as Error).message : null,
    refreshData,
    exportToExcel,
  };
};
