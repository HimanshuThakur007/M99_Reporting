import { useState, useEffect, useCallback, useRef } from "react";
import { api, API_BASE_URL, getStoredAuthToken } from "../../../services/api";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";

export interface DayConfig {
  dateStr: string;
  isoDate: string;
  dayName: string;
  dayNum: number;
  isWeekend: boolean;
}

export interface DayWiseOpeningStockSaleRow {
  sno: number;
  itemCode: string;
  itemName: string;
  department: string;
  category: string;
  subCategory: string;
  sourcing: string;
  purchaseRate: number;
  saleRate: number;
  mrp: number;
  periodOpeningQty: number;
  periodOpeningVal: number;
  totalSaleQty: number;
  totalSaleVal: number;
  totalDiscount: number;
  latestClosingQty: number;
  latestClosingVal: number;
  [key: string]: any;
}

export interface DayWiseOpeningStockSaleMetrics {
  totalRecords: number;
  totalDays: number;
  totalSaleQty: number;
  totalSaleVal: number;
  totalDiscount: number;
  currentPage: number;
  totalPages: number;
  hasMore: boolean;
  limit: number;
}

const formatLocalISODate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export function useDayWiseOpeningStockSale() {
  const now = new Date();
  const defaultStartDate = formatLocalISODate(
    new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const defaultEndDate = formatLocalISODate(now);

  const localFilters = useLocalReportFilters({
    startDate: defaultStartDate,
    endDate: defaultEndDate,
  });

  const [days, setDays] = useState<DayConfig[]>([]);
  const [rows, setRows] = useState<DayWiseOpeningStockSaleRow[]>([]);
  const [pinnedBottomRow, setPinnedBottomRow] = useState<any>(null);
  const [metrics, setMetrics] = useState<DayWiseOpeningStockSaleMetrics>({
    totalRecords: 0,
    totalDays: 0,
    totalSaleQty: 0,
    totalSaleVal: 0,
    totalDiscount: 0,
    currentPage: 1,
    totalPages: 0,
    hasMore: false,
    limit: 100,
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);
  const [isExporting, setIsExporting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const lastFetchedKeyRef = useRef<string>("");

  const buildParams = useCallback(
    (targetPage: number, targetLimit: number) => {
      const f = localFilters.applied;
      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("limit", String(targetLimit));
      if (f.startDate) params.set("startDate", f.startDate);
      if (f.endDate) params.set("endDate", f.endDate);
      if ((f.itemCode || "").trim()) params.set("search", (f.itemCode || "").trim());
      if (f.branches.length > 0) {
        params.set("branches", f.branches.map((b) => b.value).join(","));
      }
      if (f.departments.length > 0) {
        params.set("departments", f.departments.map((d) => d.value).join(","));
      }
      if (f.categories.length > 0) {
        params.set("categories", f.categories.map((c) => c.value).join(","));
      }
      if ((f.subcategories?.length || 0) > 0) {
        params.set(
          "subcategories",
          (f.subcategories || []).map((s) => s.value).join(",")
        );
      }
      if ((f.sourcing?.length || 0) > 0) {
        params.set("sourcing", (f.sourcing || []).map((s) => s.value).join(","));
      }
      return params;
    },
    [localFilters.applied]
  );

  const fetchData = useCallback(
    async (targetPage: number, targetLimit: number, append: boolean, force = false) => {
      const params = buildParams(targetPage, targetLimit);
      const requestKey = params.toString();
      if (!force && requestKey === lastFetchedKeyRef.current) {
        return;
      }

      if (append) {
        setIsFetching(true);
      } else {
        setIsLoading(true);
      }
      try {
        const res = await api.get("/reports/day-wise-opening-stock-sale", params);
        if (res.success) {
          lastFetchedKeyRef.current = requestKey;
          setDays(res.days || []);
          const nextRows = res.rows || [];
          setRows((prev) => (append ? [...prev, ...nextRows] : nextRows));
          setPinnedBottomRow(res.pinnedBottomRow || null);
          if (res.summaryMetrics) setMetrics(res.summaryMetrics);
        }
      } catch (err) {
        console.error("Failed to fetch day-wise opening stock & sale:", err);
      } finally {
        setIsLoading(false);
        setIsFetching(false);
      }
    },
    [buildParams]
  );

  // Reset to page 1 when filters or limit change
  useEffect(() => {
    setPage(1);
    fetchData(1, limit, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localFilters.applied, limit]);

  const loadMore = useCallback(() => {
    if (isLoading || isFetching || !metrics.hasMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    fetchData(nextPage, limit, true);
  }, [isLoading, isFetching, metrics.hasMore, page, limit, fetchData]);

  const refresh = useCallback(() => {
    setPage(1);
    fetchData(1, limit, false, true);
  }, [fetchData, limit]);

  const exportToExcel = async (hiddenColumns?: Set<string>) => {
    try {
      setIsExporting(true);
      const params = buildParams(1, 10000);
      if (hiddenColumns && hiddenColumns.size > 0) {
        params.set("hiddenColumns", Array.from(hiddenColumns).join(","));
      }
      const token = getStoredAuthToken();
      const url = `${API_BASE_URL}/reports/day-wise-opening-stock-sale/export-excel?${params.toString()}`;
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
      link.download = `ITEM_WISE_DAILY_OPENING_STOCK_SALE_${localFilters.applied.startDate || ""}_${localFilters.applied.endDate || ""}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Failed to export day-wise opening stock & sale:", err);
    } finally {
      setIsExporting(false);
    }
  };

  return {
    localFilters,
    days,
    rows,
    pinnedBottomRow,
    metrics,
    page,
    limit,
    setLimit,
    isLoading,
    isFetching,
    isExporting,
    loadMore,
    refresh,
    exportToExcel,
  };
}
