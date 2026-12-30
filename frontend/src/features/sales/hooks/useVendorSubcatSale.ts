import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import { getStoredAuthToken } from "../../../services/api";
import {
  fetchVendorSubcatSale,
  getVendorSubcatSaleExportUrl,
  type VendorSubcatSaleFilterParams,
  type VendorSubcatSaleRow,
} from "../services/vendorSubcatSale.api";

export function useVendorSubcatSale() {
  const queryClient = useQueryClient();
  const localFilters = useLocalReportFilters();
  const { applied } = localFilters;

  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(500);
  const [accumulatedRows, setAccumulatedRows] = useState<VendorSubcatSaleRow[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const apiParams = useMemo<VendorSubcatSaleFilterParams>(
    () => ({
      startDate: applied.startDate || undefined,
      endDate: applied.endDate || undefined,
      branches: applied.branches.map((b) => b.value),
      departments: applied.departments.map((d) => String(d.value)),
      categories: applied.categories.map((c) => String(c.value)),
      subcategories: (applied.subcategories || []).map((s) => String(s.value)),
      sourcing: (applied.sourcing || []).map((s) => String(s.value)),
      page,
      limit,
    }),
    [applied, page, limit]
  );

  // Reset to page 1 when filters or limit change
  const filterKey = useMemo(
    () =>
      JSON.stringify({
        startDate: applied.startDate,
        endDate: applied.endDate,
        branches: applied.branches.map((b) => b.value),
        departments: applied.departments.map((d) => d.value),
        categories: applied.categories.map((c) => c.value),
        subcategories: (applied.subcategories || []).map((s) => s.value),
        sourcing: (applied.sourcing || []).map((s) => s.value),
        limit,
      }),
    [applied, limit]
  );

  useEffect(() => {
    setPage(1);
    setAccumulatedRows([]);
  }, [filterKey]);

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["vendor-subcat-sale", apiParams],
    queryFn: () => fetchVendorSubcatSale(apiParams),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (data?.data?.rows) {
      if (page === 1) {
        setAccumulatedRows(data.data.rows);
      } else {
        setAccumulatedRows((prev) => {
          const seen = new Set(
            prev.map((r) => `${r.vendorName}__${r.department}__${r.subCategory}`)
          );
          const fresh = data.data.rows.filter(
            (r) => !seen.has(`${r.vendorName}__${r.department}__${r.subCategory}`)
          );
          return [...prev, ...fresh];
        });
      }
    }
  }, [data, page]);

  const loadMore = useCallback(() => {
    if (data?.data?.hasMore && !isFetching) {
      setPage((prev) => prev + 1);
    }
  }, [data?.data?.hasMore, isFetching]);

  const refreshData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["vendor-subcat-sale"] });
  }, [queryClient]);

  const exportToExcel = useCallback(async () => {
    setIsExporting(true);
    try {
      const startDate = applied.startDate || data?.data?.startDate;
      const endDate = applied.endDate || data?.data?.endDate;
      const url = getVendorSubcatSaleExportUrl({
        ...apiParams,
        startDate,
        endDate,
      });
      const token = getStoredAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch(url, { headers, credentials: "include" });
      if (!response.ok) {
        throw new Error(`Export failed with status ${response.status}`);
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `vendor-subcat-sale-${startDate || "report"}_to_${endDate || ""}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err: any) {
      console.error("[useVendorSubcatSale] Export error:", err);
      alert(err?.message || "Failed to export Excel spreadsheet");
    } finally {
      setIsExporting(false);
    }
  }, [apiParams, applied.startDate, applied.endDate, data?.data?.startDate, data?.data?.endDate]);

  return {
    rowData: accumulatedRows,
    pinnedBottomRow: data?.data?.pinnedBottomRow || null,
    summary: data?.data?.summary || {
      totalRecords: 0,
      vendorCount: 0,
      subcatCount: 0,
      localSaleTotal: 0,
      importSaleTotal: 0,
      grandSaleTotal: 0,
    },
    startDate: data?.data?.startDate || applied.startDate || "",
    endDate: data?.data?.endDate || applied.endDate || "",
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
