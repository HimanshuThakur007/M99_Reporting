import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { api } from "../../../services/api";
import {
  buildPriceRangeFilterParams,
  downloadPriceRangeExcel,
} from "../utils/exportPriceRangeExcel";
import type { OptionType } from "../../../context/FilterContext";
import {
  type SubcategoryPriceSummaryRow,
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

export interface SubcategoryPriceSummaryFiltersState {
  startDate: string;
  endDate: string;
  departments: OptionType[];
  categories: OptionType[];
  subcategories: OptionType[];
  priceRanges: OptionType[];
  sourcing: OptionType[];
}

const EMPTY_SUBCATEGORY_FILTERS: SubcategoryPriceSummaryFiltersState = {
  startDate: "",
  endDate: "",
  departments: [],
  categories: [],
  subcategories: [],
  priceRanges: [],
  sourcing: [],
};

interface SubcategoryPriceSummaryApiResponse {
  success: boolean;
  data: SubcategoryPriceSummaryRow[];
  totalCount: number;
  page?: number;
  limit?: number;
  hasMore?: boolean;
  summary: PriceRangeSummaryMetrics;
  filters?: {
    priceRanges: string[];
  };
}

export function useSubcategoryPriceSummary() {
  const [data, setData] = useState<SubcategoryPriceSummaryRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [limit, setLimitState] = useState<number>(500);
  const [priceRangeOptions, setPriceRangeOptions] = useState<OptionType[]>(
    DEFAULT_PRICE_RANGE_OPTIONS,
  );
  const [apiSummary, setApiSummary] = useState<PriceRangeSummaryMetrics | null>(
    null,
  );
  const [appliedFilters, setAppliedFilters] =
    useState<SubcategoryPriceSummaryFiltersState>(EMPTY_SUBCATEGORY_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const requestIdRef = useRef(0);
  const lastFetchedKeyRef = useRef<string>("");

  const fetchSubcategorySummary = useCallback(async (force = false) => {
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
      const res = await api.get<SubcategoryPriceSummaryApiResponse>(
        "/reports/price-range/subcategory-summary",
        queryParams,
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
            res.filters.priceRanges.map((pr) => ({ value: pr, label: pr })),
          );
        }
      }
    } catch (err) {
      if (reqId === requestIdRef.current) {
        console.error(
          "[useSubcategoryPriceSummary] Failed to fetch live subcategory summary:",
          err,
        );
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
        setIsFetching(false);
      }
    }
  }, [page, limit, appliedFilters]);

  useEffect(() => {
    fetchSubcategorySummary();
  }, [fetchSubcategorySummary]);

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

  const applyFilters = useCallback((next: SubcategoryPriceSummaryFiltersState) => {
    setPage(1);
    setData([]);
    setAppliedFilters(next);
  }, []);

  const resetFilters = useCallback(() => {
    setPage(1);
    setData([]);
    setAppliedFilters(EMPTY_SUBCATEGORY_FILTERS);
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

  // Aggregate KPI summary metrics
  const summaryMetrics: PriceRangeSummaryMetrics = useMemo(() => {
    if (apiSummary) return apiSummary;

    let totalSkuCount = 0;
    let totalSaleQty = 0;
    let totalSaleValue = 0;
    let totalStockQty = 0;
    let totalStockValueCp = 0;
    let totalStockValueSp = 0;

    data.forEach((row) => {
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
      rowCount: data.length,
    };
  }, [apiSummary, data]);

  // Pinned Bottom Totals Row for AG Grid
  const pinnedBottomRowData = useMemo(() => {
    if (data.length === 0) return [];

    return [
      {
        id: "TOTAL_ROW",
        _isPinnedTotal: true,
        department: "TOTAL",
        category: "",
        subcategory: `${summaryMetrics.rowCount.toLocaleString("en-IN")} SUBCATEGORIES`,
        priceRange: "",
        importLocal: "",
        skuCount: summaryMetrics.totalSkuCount,
        saleQty: summaryMetrics.totalSaleQty,
        saleValue: summaryMetrics.totalSaleValue,
        stockQty: summaryMetrics.totalStockQty,
        stockValueCp: summaryMetrics.totalStockValueCp,
        stockValueSp: summaryMetrics.totalStockValueSp,
      },
    ];
  }, [data.length, summaryMetrics]);

  // Excel Export (streams ALL filtered rows from backend, not just the loaded page)
  const exportToExcel = useCallback(async () => {
    try {
      await downloadPriceRangeExcel(
        "/reports/price-range/subcategory-summary/export-excel",
        "PRICE_RANGE_SUBCAT_SUMMARY",
        appliedFilters,
      );
    } catch (err) {
      console.error("Export to Excel failed:", err);
    }
  }, [appliedFilters]);

  const refreshData = useCallback(() => {
    setPage(1);
    setData([]);
    fetchSubcategorySummary(true);
  }, [fetchSubcategorySummary]);

  return {
    rowData: data,
    totalCount,
    hasMore,
    limit,
    setLimit,
    loadMore,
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
