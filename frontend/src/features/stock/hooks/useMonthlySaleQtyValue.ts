import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import {
  fetchMonthlySaleQtyValue,
  getMonthlySaleQtyValueExportUrl,
  type MonthlySaleQtyValueFilterParams,
  type MonthlySaleQtyValueRow,
} from "../services/monthlySaleQtyValue.api";

export function useMonthlySaleQtyValue() {
  const queryClient = useQueryClient();
  const localFilters = useLocalReportFilters();
  const { applied } = localFilters;

  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(500);
  const [accumulatedRows, setAccumulatedRows] = useState<MonthlySaleQtyValueRow[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const apiParams = useMemo<MonthlySaleQtyValueFilterParams>(
    () => ({
      monthYear: applied.month && applied.month !== "ALL" ? applied.month : undefined,
      branches: applied.branches.map((b) => b.value),
      states: (applied.states || []).map((s) => String(s.value)),
      cities: (applied.cities || []).map((c) => String(c.value)),
      departments: applied.departments.map((d) => String(d.value)),
      categories: applied.categories.map((c) => String(c.value)),
      subcategories: (applied.subcategories || []).map((s) => String(s.value)),
      status: (applied.status || []).map((s) => String(s.value)),
      sourcing: (applied.sourcing || []).map((s) => String(s.value)),
      itemCode: applied.itemCode?.trim() || undefined,
      page,
      limit,
    }),
    [applied, page, limit]
  );

  const filterKey = useMemo(
    () =>
      JSON.stringify({
        month: applied.month,
        branches: applied.branches.map((b) => b.value),
        states: (applied.states || []).map((s) => s.value),
        cities: (applied.cities || []).map((c) => c.value),
        departments: applied.departments.map((d) => d.value),
        categories: applied.categories.map((c) => c.value),
        subcategories: (applied.subcategories || []).map((s) => s.value),
        status: (applied.status || []).map((s) => s.value),
        sourcing: (applied.sourcing || []).map((s) => s.value),
        itemCode: applied.itemCode,
        limit,
      }),
    [applied, limit]
  );

  useEffect(() => {
    setPage(1);
    setAccumulatedRows([]);
  }, [filterKey]);

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["monthly-sale-qty-value", apiParams],
    queryFn: () => fetchMonthlySaleQtyValue(apiParams),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (data?.data?.rows) {
      if (page === 1) {
        setAccumulatedRows(data.data.rows);
      } else {
        setAccumulatedRows((prev) => {
          const seen = new Set(prev.map((r) => `${r.branchCode}__${r.itemCode}`));
          const fresh = data.data.rows.filter(
            (r) => !seen.has(`${r.branchCode}__${r.itemCode}`)
          );
          return [...prev, ...fresh];
        });
      }
    }
  }, [data, page]);

  const setMonthYear = useCallback(
    (nextMonth: string) => {
      localFilters.setDraft((prev) => ({ ...prev, month: nextMonth }));
      localFilters.apply();
    },
    [localFilters]
  );

  const loadMore = useCallback(() => {
    if (data?.data?.hasMore && !isFetching) {
      setPage((prev) => prev + 1);
    }
  }, [data?.data?.hasMore, isFetching]);

  const refreshData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["monthly-sale-qty-value"] });
  }, [queryClient]);

  const exportToExcel = useCallback(() => {
    setIsExporting(true);
    try {
      const url = getMonthlySaleQtyValueExportUrl({
        ...apiParams,
        monthYear: apiParams.monthYear || data?.data?.monthYear || undefined,
      });
      window.location.href = url;
    } finally {
      setTimeout(() => setIsExporting(false), 1200);
    }
  }, [apiParams, data?.data?.monthYear]);

  return {
    rowData: accumulatedRows,
    pinnedBottomRow: data?.data?.pinnedBottomRow || null,
    monthYear: data?.data?.monthYear || "",
    availableMonths: data?.data?.availableMonths || [],
    setMonthYear,
    summary: data?.data?.summary || {
      totalRecords: 0,
      totalQty: 0,
      totalGrossSale: 0,
      totalDiscount: 0,
      totalNetSale: 0,
      totalCogs: 0,
      totalMargin: 0,
    },
    page,
    limit,
    setLimit,
    loadMore,
    isLoading,
    isFetching,
    isExporting,
    errorMessage: error instanceof Error ? error.message : "",
    refreshData,
    exportToExcel,
    localFilters,
  };
}
