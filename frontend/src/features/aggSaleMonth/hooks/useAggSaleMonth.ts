import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchAggSaleMonthData,
  getAggSaleMonthExportUrl,
  syncAggSaleMonthApi,
  getAggSaleMonthStatusApi,
} from "../services/aggSaleMonth.api";
import type {
  AggSaleMonthFilterState,
  AggSaleMonthRow,
  AggSaleMonthSummary,
} from "../types/aggSaleMonth.types";
import { apiRequest } from "../../../services/api";

function formatYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function useAggSaleMonth() {
  const queryClient = useQueryClient();

  const initialYesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return formatYMD(d);
  }, []);

  const [filters, setFilters] = useState<AggSaleMonthFilterState>({
    startDate: "2026-04-01",
    endDate: initialYesterday,
    finYear: "20262027",
    finMonthNo: "",
    storeCode: "",
    itemCode: "",
    page: 1,
    limit: 100,
    source: "internal",
  });

  const [showSqlModal, setShowSqlModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // 1. Fetch branch master list for Store dropdown
  const { data: branchOptions = [] } = useQuery({
    queryKey: ["branchMasterListForDropdown"],
    queryFn: async () => {
      try {
        const res = await apiRequest<{ data: any[] }>("/reports/branch-master?limit=1000");
        if (res && Array.isArray(res.data)) {
          return res.data
            .filter((b) => b.branchCode > 5002)
            .map((b) => ({
              value: String(b.branchCode),
              label: `${b.branchCode} - ${b.branchName || b.shortName || "Store"}`,
            }))
            .sort((a, b) => a.label.localeCompare(b.label));
        }
      } catch (err) {
        console.warn("Could not load branches for dropdown:", err);
      }
      return [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // 2. Main query
  const queryResult = useQuery({
    queryKey: ["aggSaleMonth", filters],
    queryFn: async () => {
      const res = await fetchAggSaleMonthData(filters);
      console.log(
        `%c⚡ [AGG_SALE_MONTH Query] Execution Time: ${res.filterMeta?.executionTimeMs}ms | Source: ${res.filterMeta?.source} | Total Rows: ${res.pagination?.totalRows?.toLocaleString()}`,
        "color: #10b981; font-weight: bold;",
        {
          "Query Execution Time (ms)": res.filterMeta?.executionTimeMs,
          "Data Source": res.filterMeta?.source,
          "Total Filtered Rows": res.pagination?.totalRows,
          "Current Page Rows": res.data?.length,
          "Total Gross Sales": res.summary?.totalGrossSaleValue,
          "Total Net Sales": res.summary?.totalNetSaleValue,
          "Overall Margin %": `${res.summary?.overallMarginPctInclCoupon}%`,
        }
      );
      return res;
    },
    placeholderData: (prev) => prev,
    staleTime: 60 * 1000,
    retry: 1,
  });

  // 3. Database Sync Status
  const statusQuery = useQuery({
    queryKey: ["aggSaleMonthDbStatus"],
    queryFn: async () => {
      const res = await getAggSaleMonthStatusApi();
      const status = res.status;
      console.log(
        `%c💾 [AGG_SALE_MONTH Sync Status] All Stores Synced: ${status.isAllStoresSynced ? "✅ YES (All Stores Synced)" : "⏳ " + status.totalStores + " stores"} | Total Rows: ${status.totalRows?.toLocaleString()} | Sync Duration: ${status.lastSyncDurationMs ? (status.lastSyncDurationMs / 1000).toFixed(1) + "s" : "N/A"}`,
        "color: #3b82f6; font-weight: bold;",
        {
          "All Data Synced?": status.isAllStoresSynced ? "✅ All 113 Stores Synced" : "⏳ Incomplete",
          "Total Stores in DB": status.totalStores,
          "Total Rows in DB": status.totalRows,
          "Last Sync Duration (ms)": status.lastSyncDurationMs,
          "Last Sync Time": status.lastSyncTime ? new Date(status.lastSyncTime).toLocaleString() : "None",
          "Last Sync Message": status.lastSyncMessage,
          "Months Data": status.months,
        }
      );
      return status;
    },
    staleTime: 30 * 1000,
  });

  // 4. Sync Mutation
  const syncMutation = useMutation({
    mutationFn: async (options: {
      finYear?: string;
      months?: number[];
      startDate?: string;
      endDate?: string;
      branchCode?: number;
    }) => {
      return syncAggSaleMonthApi(options);
    },
    onSuccess: (data) => {
      console.log(
        `%c🚀 [AGG_SALE_MONTH Sync Completed] Synced ${data.totalSyncedRows?.toLocaleString()} rows in ${(data.totalDurationMs / 1000).toFixed(1)}s (${data.totalDurationMs}ms)!`,
        "color: #8b5cf6; font-weight: bold;",
        data
      );
      setSyncFeedback({
        type: "success",
        message: data.message || `Successfully synced ${data.totalSyncedRows.toLocaleString()} rows into internal table agg_sale_month in ${(data.totalDurationMs / 1000).toFixed(1)}s!`,
      });
      queryClient.invalidateQueries({ queryKey: ["aggSaleMonth"] });
      queryClient.invalidateQueries({ queryKey: ["aggSaleMonthDbStatus"] });
    },
    onError: (err: any) => {
      setSyncFeedback({
        type: "error",
        message: err?.message || "Sync operation failed. Please check server logs.",
      });
    },
  });

  const updateFilter = useCallback((key: keyof AggSaleMonthFilterState, value: any) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? value : 1, // Reset page to 1 whenever filters change
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({
      startDate: "2026-04-01",
      endDate: initialYesterday,
      finYear: "20262027",
      finMonthNo: "",
      storeCode: "",
      itemCode: "",
      page: 1,
      limit: 100,
      source: "internal",
    });
  }, [initialYesterday]);

  const goToPage = useCallback((newPage: number) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
  }, []);

  const changeLimit = useCallback((newLimit: number) => {
    setFilters((prev) => ({ ...prev, limit: newLimit, page: 1 }));
  }, []);

  const exportExcel = useCallback(() => {
    const url = getAggSaleMonthExportUrl(filters);
    window.open(url, "_blank");
  }, [filters]);

  const rawData: AggSaleMonthRow[] = queryResult.data?.data || [];
  const summary: AggSaleMonthSummary = queryResult.data?.summary || {
    totalRows: 0,
    totalSaleQty: 0,
    totalGrossSaleValue: 0,
    totalDiscountValue: 0,
    totalCouponValue: 0,
    totalNetSaleValue: 0,
    totalGstValue: 0,
    totalCogsValue: 0,
    totalNetSaleInclCoupon: 0,
    totalMarginValueInclCoupon: 0,
    overallMarginPctInclCoupon: 0,
  };

  // Pinned Bottom Row for AG Grid Table
  const pinnedBottomRowData: AggSaleMonthRow[] = useMemo(() => {
    if (rawData.length === 0) return [];
    return [
      {
        FIN_YEAR: 0,
        FIN_MONTH_NO: 0,
        FIN_YEAR_MONTH: 0,
        STORE_CODE: 0,
        STORE_NAME: "TOTAL / SUMMARY",
        ITEM_CODE: `${summary.totalRows} items`,
        SALE_QTY: summary.totalSaleQty,
        GROSS_SALE_VALUE: summary.totalGrossSaleValue,
        DISCOUNT_VALUE: summary.totalDiscountValue,
        COUPON_VALUE: summary.totalCouponValue,
        NET_SALE_VALUE: summary.totalNetSaleValue,
        GST_VALUE: summary.totalGstValue,
        COGS_VALUE: summary.totalCogsValue,
        NET_SALE_INCL_COUPON: summary.totalNetSaleInclCoupon,
        MARGIN_VALUE_INCL_COUPON: summary.totalMarginValueInclCoupon,
        MARGIN_PCT_INCL_COUPON: summary.overallMarginPctInclCoupon,
      },
    ];
  }, [rawData.length, summary]);

  return {
    filters,
    updateFilter,
    resetFilters,
    goToPage,
    changeLimit,
    data: rawData,
    summary,
    pinnedBottomRowData,
    pagination: queryResult.data?.pagination,
    filterMeta: queryResult.data?.filterMeta,
    sqlQuery: queryResult.data?.sqlQuery || "",
    isLoading: queryResult.isLoading,
    isFetching: queryResult.isFetching,
    error: queryResult.error,
    refetch: queryResult.refetch,
    exportExcel,
    branchOptions,
    showSqlModal,
    setShowSqlModal,
    showSyncModal,
    setShowSyncModal,
    syncMutation,
    syncFeedback,
    setSyncFeedback,
    dbStatus: statusQuery.data,
    isStatusLoading: statusQuery.isLoading,
  };
}
