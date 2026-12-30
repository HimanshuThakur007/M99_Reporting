import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getStoredAuthToken } from "../../../services/api";
import type { OptionType } from "../../../context/FilterContext";
import {
  fetchMonthlyDcsiAson,
  getMonthlyDcsiAsonExportUrl,
  type MonthlyDcsiAsonFilterParams,
} from "../services/monthlyDcsiAson.api";
import {
  getCurrentDcsiMonth,
  type MonthlyDcsiAsonRow,
} from "../data/monthlyDcsiAsonData";

export interface MonthlyDcsiAppliedFilters {
  branches: OptionType[];
  states: OptionType[];
  cities: OptionType[];
  departments: OptionType[];
  categories: OptionType[];
  subcategories: OptionType[];
  sourcing: OptionType[];
  months: OptionType[];
  search: string;
}

const DEFAULT_CURRENT_MONTH = getCurrentDcsiMonth();

const EMPTY_FILTERS: MonthlyDcsiAppliedFilters = {
  branches: [],
  states: [],
  cities: [],
  departments: [],
  categories: [],
  subcategories: [],
  sourcing: [],
  months: [{ value: DEFAULT_CURRENT_MONTH, label: DEFAULT_CURRENT_MONTH }],
  search: "",
};

export const useMonthlyDcsiAson = () => {
  const queryClient = useQueryClient();

  const [appliedFilters, setAppliedFilters] = useState<MonthlyDcsiAppliedFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(100);
  const [accumulatedRows, setAccumulatedRows] = useState<MonthlyDcsiAsonRow[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const apiFilterParams = useMemo<MonthlyDcsiAsonFilterParams>(() => {
    const params: MonthlyDcsiAsonFilterParams = { page, limit };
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
    if (appliedFilters.sourcing.length > 0) {
      params.sourcing = appliedFilters.sourcing.map((s) => String(s.value));
    }
    if (appliedFilters.months.length > 0) {
      params.months = appliedFilters.months.map((m) => String(m.value));
    }
    if (appliedFilters.search.trim()) {
      params.search = appliedFilters.search.trim();
    }
    return params;
  }, [appliedFilters, page, limit]);

  const query = useQuery({
    queryKey: ["monthly-dcsi-ason", apiFilterParams],
    queryFn: () => fetchMonthlyDcsiAson(apiFilterParams),
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!query.data?.data?.rows) {
      if (page === 1 && query.isLoading) {
        setAccumulatedRows([]);
      }
      return;
    }
    if (page === 1) {
      setAccumulatedRows(query.data.data.rows);
    } else {
      setAccumulatedRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        const fresh = query.data!.data.rows.filter((r) => !seen.has(r.id));
        return [...prev, ...fresh];
      });
    }
  }, [query.data, query.isLoading, page]);

  const applyFilters = useCallback((next: Partial<MonthlyDcsiAppliedFilters>) => {
    setPage(1);
    setAppliedFilters((prev) => ({ ...prev, ...next }));
  }, []);

  const resetFilters = useCallback(() => {
    setPage(1);
    setAppliedFilters(EMPTY_FILTERS);
  }, []);

  const loadMore = useCallback(() => {
    if (query.data?.data?.summaryMetrics?.hasMore && !query.isFetching) {
      setPage((p) => p + 1);
    }
  }, [query.data, query.isFetching]);

  const refreshData = useCallback(() => {
    setPage(1);
    queryClient.invalidateQueries({ queryKey: ["monthly-dcsi-ason"] });
  }, [queryClient]);

  const exportToExcel = useCallback(async (formatOrEvent: "xlsx" | "csv" | unknown = "xlsx") => {
    const format: "xlsx" | "csv" = formatOrEvent === "csv" ? "csv" : "xlsx";
    try {
      setIsExporting(true);
      const exportParams: MonthlyDcsiAsonFilterParams & { format?: "xlsx" | "csv" } = {
        ...apiFilterParams,
        format,
      };
      delete exportParams.page;
      delete exportParams.limit;

      const url = getMonthlyDcsiAsonExportUrl(exportParams);
      const token = getStoredAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch(url, { headers, credentials: "include" });
      if (!response.ok) throw new Error(`Export failed (${response.status})`);

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = format === "csv" ? "monthly_dcsi_ason.csv" : "monthly_dcsi_ason.xlsx";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("[useMonthlyDcsiAson] Export error:", err);
    } finally {
      setIsExporting(false);
    }
  }, [apiFilterParams]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (appliedFilters.branches.length > 0) count++;
    if (appliedFilters.states.length > 0) count++;
    if (appliedFilters.cities.length > 0) count++;
    if (appliedFilters.departments.length > 0) count++;
    if (appliedFilters.categories.length > 0) count++;
    if (appliedFilters.subcategories.length > 0) count++;
    if (appliedFilters.sourcing.length > 0) count++;
    if (appliedFilters.months.length > 0) count++;
    if (appliedFilters.search.trim()) count++;
    return count;
  }, [appliedFilters]);

  return {
    rows: accumulatedRows,
    pinnedBottomRowData: query.data?.data?.grandTotal ? [query.data.data.grandTotal] : [],
    summaryMetrics: query.data?.data?.summaryMetrics || {
      totalRecords: 0,
      totalSaleQty: 0,
      totalSaleVal: 0,
      currentPage: 1,
      totalPages: 0,
      hasMore: false,
      limit,
    },
    limit,
    setLimit: (newLimit: number) => {
      setPage(1);
      setLimit(newLimit);
    },
    loadMore,
    appliedFilters,
    applyFilters,
    resetFilters,
    activeFiltersCount,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isExporting,
    refreshData,
    exportToExcel,
  };
};
