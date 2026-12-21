import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { api } from "../../../services/api";
import {
  buildPriceRangeFilterParams,
  downloadPriceRangeExcel,
} from "../utils/exportPriceRangeExcel";
import type { OptionType } from "../../../context/FilterContext";
import {
  type ItemDetailsRow,
  type PriceRangeSummaryMetrics,
} from "../types/priceRange.types";

const DEFAULT_PRICE_RANGE_OPTIONS: OptionType[] = [
  { value: "₹0–50", label: "₹0–50" },
  { value: ">₹50–100", label: ">₹50–100" },
  { value: ">₹100–200", label: ">₹100–200" },
  { value: ">₹200–300", label: ">₹200–300" },
  { value: ">₹300–500", label: ">₹300–500" },
  { value: ">₹500–1000", label: ">₹500–1000" },
  { value: ">₹1000", label: ">₹1000" },
];

export interface ItemDetailsFiltersState {
  startDate: string;
  endDate: string;
  departments: OptionType[];
  categories: OptionType[];
  subcategories: OptionType[];
  priceRanges: OptionType[];
  sourcing: OptionType[];
}

const EMPTY_ITEM_DETAILS_FILTERS: ItemDetailsFiltersState = {
  startDate: "",
  endDate: "",
  departments: [],
  categories: [],
  subcategories: [],
  priceRanges: [],
  sourcing: [],
};

interface ItemDetailsApiResponse {
  success: boolean;
  data: ItemDetailsRow[];
  totalCount: number;
  page?: number;
  limit?: number;
  hasMore?: boolean;
  summary: PriceRangeSummaryMetrics;
  filters?: {
    priceRanges: string[];
  };
}

export function useItemDetails() {
  const [data, setData] = useState<ItemDetailsRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [limit, setLimitState] = useState<number>(500);
  const [priceRangeOptions, setPriceRangeOptions] = useState<OptionType[]>(
    DEFAULT_PRICE_RANGE_OPTIONS
  );
  const [apiSummary, setApiSummary] = useState<PriceRangeSummaryMetrics | null>(null);
  const [appliedFilters, setAppliedFilters] = useState<ItemDetailsFiltersState>(
    EMPTY_ITEM_DETAILS_FILTERS
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const requestIdRef = useRef(0);
  const lastFetchedKeyRef = useRef<string>("");

  const fetchItemDetails = useCallback(async (force = false) => {
    const queryParams: Record<string, string> = {
      page: String(page),
      limit: String(limit),
      ...buildPriceRangeFilterParams(appliedFilters),
    };

    const requestKey = JSON.stringify(queryParams);
    if (!force && requestKey === lastFetchedKeyRef.current) {
      return;
    }

    const reqId = ++requestIdRef.current;
    setIsFetching(true);
    if (page === 1) setIsLoading(true);
    try {
      const res = await api.get<ItemDetailsApiResponse>(
        "/reports/price-range/item-details",
        queryParams
      );

      if (reqId !== requestIdRef.current) return;

      if (res?.success) {
        lastFetchedKeyRef.current = requestKey;
        const incoming = Array.isArray(res.data) ? res.data : [];
        if (page === 1) {
          setData(incoming);
        } else {
          setData((prev) => {
            const seen = new Set(prev.map((r) => r.id));
            const merged = [...prev];
            for (const row of incoming) {
              if (!seen.has(row.id)) {
                seen.add(row.id);
                merged.push(row);
              }
            }
            return merged;
          });
        }
        setTotalCount(Number(res.totalCount ?? res.summary?.rowCount ?? 0));
        setHasMore(Boolean(res.hasMore));
        setApiSummary(res.summary || null);
        if (res.filters?.priceRanges && res.filters.priceRanges.length > 0) {
          setPriceRangeOptions(
            res.filters.priceRanges.map((pr) => ({ value: pr, label: pr }))
          );
        }
      }
    } catch (err) {
      if (reqId === requestIdRef.current) {
        console.error("[useItemDetails] Failed to fetch live item details:", err);
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
        setIsFetching(false);
      }
    }
  }, [page, limit, appliedFilters]);

  useEffect(() => {
    fetchItemDetails();
  }, [fetchItemDetails]);

  const setLimit = useCallback((newLimit: number) => {
    setPage(1);
    setData([]);
    setLimitState(newLimit);
  }, []);

  const loadMore = useCallback(() => {
    if (hasMore && !isFetching) {
      setPage((p) => p + 1);
    }
  }, [hasMore, isFetching]);

  const applyFilters = useCallback((next: ItemDetailsFiltersState) => {
    setPage(1);
    setData([]);
    setAppliedFilters(next);
  }, []);

  const resetFilters = useCallback(() => {
    setPage(1);
    setData([]);
    setAppliedFilters(EMPTY_ITEM_DETAILS_FILTERS);
  }, []);

  const activeFiltersCount = useMemo(() => {
    return (
      (appliedFilters.startDate || appliedFilters.endDate ? 1 : 0) +
      appliedFilters.departments.length +
      appliedFilters.categories.length +
      appliedFilters.subcategories.length +
      appliedFilters.priceRanges.length +
      appliedFilters.sourcing.length
    );
  }, [appliedFilters]);

  const filteredData = data;

  // Aggregate KPI summary metrics (from backend SQL totals across all matching rows)
  const summaryMetrics: PriceRangeSummaryMetrics = useMemo(() => {
    if (apiSummary) return apiSummary;

    let totalSkuCount = 0;
    let totalSaleQty = 0;
    let totalSaleValue = 0;
    let totalStockQty = 0;
    let totalStockValueCp = 0;
    let totalStockValueSp = 0;

    filteredData.forEach((row) => {
      totalSkuCount += row.skuCount;
      totalSaleQty += row.saleQty;
      totalSaleValue += row.saleValue;
      totalStockQty += row.stockQty;
      totalStockValueCp += row.stockValueCp;
      totalStockValueSp += row.stockValueSp;
    });

    return {
      totalSkuCount,
      totalSaleQty,
      totalSaleValue,
      totalStockQty,
      totalStockValueCp,
      totalStockValueSp,
      rowCount: filteredData.length,
    };
  }, [apiSummary, filteredData]);

  // Pinned Bottom Totals Row for AG Grid
  const pinnedBottomRowData = useMemo(() => {
    if (filteredData.length === 0) return [];

    return [
      {
        id: "TOTAL_ROW",
        _isPinnedTotal: true,
        department: "TOTAL",
        category: "",
        subcategory: "",
        material: "",
        importLocal: "",
        itemName: `${summaryMetrics.rowCount.toLocaleString("en-IN")} ITEMS`,
        itemCode: "",
        itemDescription: "",
        saleQty: summaryMetrics.totalSaleQty,
        saleValue: summaryMetrics.totalSaleValue,
        stockQty: summaryMetrics.totalStockQty,
        stockValueCp: summaryMetrics.totalStockValueCp,
        stockValueSp: summaryMetrics.totalStockValueSp,
        saleRate: 0,
        purchaseRate: 0,
        basicRate: 0,
        mrp: 0,
        mrpPriceRange: "",
        skuCount: summaryMetrics.totalSkuCount,
      },
    ];
  }, [filteredData.length, summaryMetrics]);

  // Excel Export (streams ALL filtered rows from backend, not just the loaded page)
  const exportToExcel = useCallback(async () => {
    try {
      await downloadPriceRangeExcel(
        "/reports/price-range/item-details/export-excel",
        "PRICE_RANGE_ITEM_DETAILS",
        appliedFilters,
      );
    } catch (err) {
      console.error("Export to Excel failed:", err);
    }
  }, [appliedFilters]);

  const refreshData = useCallback(() => {
    if (page !== 1) {
      setPage(1);
      setData([]);
    } else {
      fetchItemDetails(true);
    }
  }, [page, fetchItemDetails]);

  return {
    rowData: filteredData,
    totalCount,
    limit,
    setLimit,
    loadMore,
    hasMore,
    summaryMetrics,
    pinnedBottomRowData,
    priceRangeOptions,
    appliedFilters,
    applyFilters,
    resetFilters,
    activeFiltersCount,
    isLoading,
    isFetching,
    refreshData,
    exportToExcel,
  };
}
