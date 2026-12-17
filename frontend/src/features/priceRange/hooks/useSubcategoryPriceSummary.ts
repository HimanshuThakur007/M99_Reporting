import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { api } from "../../../services/api";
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
    };
    if (appliedFilters.startDate) queryParams.startDate = appliedFilters.startDate;
    if (appliedFilters.endDate) queryParams.endDate = appliedFilters.endDate;
    if (appliedFilters.departments.length > 0) {
      queryParams.departments = appliedFilters.departments
        .map((o) => String(o.value))
        .join(",");
    }
    if (appliedFilters.categories.length > 0) {
      queryParams.categories = appliedFilters.categories
        .map((o) => String(o.value))
        .join(",");
    }
    if (appliedFilters.subcategories.length > 0) {
      queryParams.subcategories = appliedFilters.subcategories
        .map((o) => String(o.value))
        .join(",");
    }
    if (appliedFilters.priceRanges.length > 0) {
      queryParams.priceRanges = appliedFilters.priceRanges
        .map((o) => String(o.value))
        .join(",");
    }
    if (appliedFilters.sourcing.length > 0) {
      queryParams.sourcing = appliedFilters.sourcing
        .map((o) => String(o.value))
        .join(",");
    }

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

  // Excel Export
  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Antigravity ERP";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Subcategory Summary", {
        views: [{ showGridLines: true }],
      });

      // Title Row
      worksheet.mergeCells("A1:K1");
      const titleCell = worksheet.getCell("A1");
      titleCell.value = "SUBCATEGORY PRICE RANGE SUMMARY REPORT";
      titleCell.font = {
        name: "Arial",
        size: 14,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      titleCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF3BA4BA" },
      };
      titleCell.alignment = { vertical: "middle", horizontal: "center" };
      worksheet.getRow(1).height = 34;

      // Header Row
      const headers = [
        "Department",
        "Category",
        "Subcategory",
        "Price Range",
        "Import/Local",
        "SKU Count",
        "Sale Qty",
        "Sale Value",
        "Stock Qty",
        "Stock Value (CP)",
        "Stock Value (SP)",
      ];
      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      headerRow.eachCell((cell) => {
        cell.font = {
          name: "Arial",
          size: 10,
          bold: true,
          color: { argb: "FFFFFFFF" },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF42A5B5" },
        };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.border = {
          top: { style: "thin", color: { argb: "FF2A7C8D" } },
          bottom: { style: "medium", color: { argb: "FF2A7C8D" } },
          left: { style: "thin", color: { argb: "FF2A7C8D" } },
          right: { style: "thin", color: { argb: "FF2A7C8D" } },
        };
      });

      // Data Rows
      data.forEach((row) => {
        const dataRow = worksheet.addRow([
          row.department,
          row.category,
          row.subcategory,
          row.priceRange,
          row.importLocal,
          row.skuCount,
          row.saleQty,
          row.saleValue,
          row.stockQty,
          row.stockValueCp,
          row.stockValueSp,
        ]);
        dataRow.height = 22;

        dataRow.eachCell((cell, colNumber) => {
          cell.font = { name: "Arial", size: 9 };
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };

          if (colNumber === 4 || colNumber === 5) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (colNumber >= 6) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if (colNumber === 8 || colNumber === 10 || colNumber === 11) {
              cell.numFmt = "₹#,##0.00";
            } else {
              cell.numFmt = "#,##0";
            }
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      // Totals Row
      const totalRow = worksheet.addRow([
        "TOTAL",
        "",
        `${summaryMetrics.rowCount.toLocaleString("en-IN")} SUBCATEGORIES`,
        "",
        "",
        summaryMetrics.totalSkuCount,
        summaryMetrics.totalSaleQty,
        summaryMetrics.totalSaleValue,
        summaryMetrics.totalStockQty,
        summaryMetrics.totalStockValueCp,
        summaryMetrics.totalStockValueSp,
      ]);
      totalRow.height = 24;

      totalRow.eachCell((cell, colNumber) => {
        cell.font = {
          name: "Arial",
          size: 10,
          bold: true,
          color: { argb: "FF000000" },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE6F4F7" },
        };
        cell.border = {
          top: { style: "medium", color: { argb: "FF2A7C8D" } },
          bottom: { style: "double", color: { argb: "FF2A7C8D" } },
          left: { style: "thin", color: { argb: "FFD9D9D9" } },
          right: { style: "thin", color: { argb: "FFD9D9D9" } },
        };
        if (colNumber >= 6) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          if (colNumber === 8 || colNumber === 10 || colNumber === 11) {
            cell.numFmt = "₹#,##0.00";
          } else {
            cell.numFmt = "#,##0";
          }
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      worksheet.getColumn(1).width = 22;
      worksheet.getColumn(2).width = 22;
      worksheet.getColumn(3).width = 24;
      worksheet.getColumn(4).width = 16;
      worksheet.getColumn(5).width = 15;
      worksheet.getColumn(6).width = 14;
      worksheet.getColumn(7).width = 16;
      worksheet.getColumn(8).width = 18;
      worksheet.getColumn(9).width = 16;
      worksheet.getColumn(10).width = 18;
      worksheet.getColumn(11).width = 18;

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `PRICE_RANGE_SUBCAT_SUMMARY_${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export to Excel failed:", err);
    }
  }, [data, summaryMetrics]);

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
