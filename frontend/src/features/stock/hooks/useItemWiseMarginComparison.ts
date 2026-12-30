import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { getStoredAuthToken } from "../../../services/api";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import { getDefaultLast3MonthsRange } from "../../../utils/dateRangeHelpers";
import {
  fetchItemMarginComparisonApi,
  getItemMarginComparisonExportUrl,
} from "../services/itemMarginComparison.api";
import type {
  ItemMarginRow,
  MonthBenchmark,
} from "../services/itemMarginComparison.api";

export const useItemWiseMarginComparison = (active = true) => {
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(500);
  const [rowData, setRowData] = useState<ItemMarginRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const defaultRange = useMemo(() => getDefaultLast3MonthsRange(), []);
  const localFilters = useLocalReportFilters(defaultRange);
  const { applied } = localFilters;

  // Reset pagination and rowData when applied filters, search, or limit change
  useEffect(() => {
    setPage(1);
    setRowData([]);
  }, [applied, searchQuery, limit]);

  // Build query parameters
  const queryParams = useMemo(() => {
    const deptStr =
      applied.departments.length > 0
        ? applied.departments.map((d) => d.value).join(",")
        : undefined;
    const catStr =
      applied.categories.length > 0
        ? applied.categories.map((c) => c.value).join(",")
        : undefined;
    const subCatStr =
      applied.subcategories && applied.subcategories.length > 0
        ? applied.subcategories.map((s) => s.value).join(",")
        : undefined;
    const statusStr =
      applied.status && applied.status.length > 0
        ? applied.status.map((s) => s.value).join(",")
        : undefined;
    const sourcingStr =
      applied.sourcing && applied.sourcing.length > 0
        ? applied.sourcing.map((src) => src.value).join(",")
        : undefined;

    const itemCodeStr = (applied.itemCode || "").trim() || undefined;
    const activeSearch = searchQuery.trim() || undefined;

    return {
      search: activeSearch,
      itemCode: itemCodeStr,
      department: deptStr,
      category: catStr,
      subCategory: subCatStr,
      status: statusStr,
      impLocal: sourcingStr,
      startDate: applied.startDate || undefined,
      endDate: applied.endDate || undefined,
      page,
      limit,
      finYear: 2026,
    };
  }, [applied, searchQuery, page, limit]);

  const dataQuery = useQuery({
    queryKey: ["itemMarginComparisonData", queryParams],
    queryFn: async () => {
      return fetchItemMarginComparisonApi(queryParams);
    },
    enabled: active,
    placeholderData: (prev) => prev,
    staleTime: 60 * 1000,
  });

  // Handle data updates and scroll-based page appends (infinite stream)
  useEffect(() => {
    if (dataQuery.data?.data) {
      if (page === 1) {
        setRowData(dataQuery.data.data);
      } else {
        setRowData((prev) => {
          const prevCodes = new Set(prev.map((item) => item.itemCode));
          const newItems = dataQuery.data.data.filter(
            (item: ItemMarginRow) => !prevCodes.has(item.itemCode)
          );
          return [...prev, ...newItems];
        });
      }
    }
  }, [dataQuery.data, page]);

  const months: MonthBenchmark[] = dataQuery.data?.months || [];
  const totalRecords = dataQuery.data?.pagination?.totalRows || 0;
  const totalPages = dataQuery.data?.pagination?.totalPages || 1;
  const hasMore = dataQuery.data?.pagination?.hasMore ?? (page < totalPages);
  const summary = dataQuery.data?.summary || {
    totalItems: totalRecords,
    activeCount: 0,
    inactiveCount: 0,
    tempActiveCount: 0,
    localCount: 0,
    importCount: 0,
  };

  // Infinite scroll load more handler
  const loadMore = useCallback(() => {
    if (hasMore && !dataQuery.isFetching) {
      setPage((prev) => prev + 1);
    }
  }, [hasMore, dataQuery.isFetching]);

  const summaryMetrics = useMemo(
    () => ({
      totalItems: summary.totalItems || totalRecords,
      activeCount: summary.activeCount,
      inactiveCount: summary.inactiveCount,
      tempActiveCount: summary.tempActiveCount,
      localCount: summary.localCount,
      importCount: summary.importCount,
    }),
    [summary, totalRecords]
  );

  // Pinned Bottom Totals Row showing benchmark averages
  const pinnedBottomRowData = useMemo(() => {
    if (rowData.length === 0) return [];

    const bottomRow: Record<string, any> = {
      _isPinnedTotal: true,
      department: "",
      category: "",
      subCategory: "",
      gstCategory: "",
      launchMonth: "",
      status: "",
      impLocal: "",
      itemCode: "OVERALL AVERAGE",
      itemDescription: `${totalRecords.toLocaleString()} Items`,
      vendorName: "",
    };

    for (const m of months) {
      bottomRow[m.key] = m.avgMargin;
    }

    return [bottomRow];
  }, [rowData, months, totalRecords]);

  const exportToExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const url = getItemMarginComparisonExportUrl(queryParams);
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
      link.download = `ITEM WISE MONTHLY MARGIN REPORT COMPARISION_${Date.now()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("[ItemMarginComparison] Export to Excel failed:", err);
    } finally {
      setIsExporting(false);
    }
  }, [queryParams]);

  return {
    rowData,
    months,
    summaryMetrics,
    pinnedBottomRowData,
    totalRecords,
    totalPages,
    page,
    limit,
    setLimit,
    loadMore,
    searchQuery,
    setSearchQuery,
    isLoading: dataQuery.isLoading,
    isFetching: dataQuery.isFetching,
    isExporting,
    refreshData: () => dataQuery.refetch(),
    exportToExcel,
    localFilters,
  };
};
