import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { api } from "../../../services/api";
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
    };
    if (appliedFilters.startDate) queryParams.startDate = appliedFilters.startDate;
    if (appliedFilters.endDate) queryParams.endDate = appliedFilters.endDate;
    if (appliedFilters.departments.length > 0) {
      queryParams.departments = appliedFilters.departments.map((o) => String(o.value)).join(",");
    }
    if (appliedFilters.categories.length > 0) {
      queryParams.categories = appliedFilters.categories.map((o) => String(o.value)).join(",");
    }
    if (appliedFilters.subcategories.length > 0) {
      queryParams.subcategories = appliedFilters.subcategories.map((o) => String(o.value)).join(",");
    }
    if (appliedFilters.priceRanges.length > 0) {
      queryParams.priceRanges = appliedFilters.priceRanges.map((o) => String(o.value)).join(",");
    }
    if (appliedFilters.sourcing.length > 0) {
      queryParams.sourcing = appliedFilters.sourcing.map((o) => String(o.value)).join(",");
    }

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

  // Excel Export
  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Antigravity ERP";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Item Details", {
        views: [{ showGridLines: true }],
      });

      // Title Row
      worksheet.mergeCells("A1:S1");
      const titleCell = worksheet.getCell("A1");
      titleCell.value = "PRICE RANGE - ITEM DETAILS REPORT";
      titleCell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF3BA4BA" }, // Teal cyan header
      };
      titleCell.alignment = { vertical: "middle", horizontal: "center" };
      worksheet.getRow(1).height = 34;

      // Header Row
      const headers = [
        "Department",
        "Category",
        "Subcategory",
        "Material",
        "Import/Local",
        "Item Name",
        "Item Code",
        "Item Description",
        "Sale Qty",
        "Sale Value",
        "Stock Qty",
        "Stock Value (CP)",
        "Stock Value (SP)",
        "Sale Rate",
        "Purchase Rate",
        "Basic Rate",
        "MRP",
        "MRP Price Range",
        "SKU Count",
      ];
      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      headerRow.eachCell((cell) => {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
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
      filteredData.forEach((row) => {
        const dataRow = worksheet.addRow([
          row.department,
          row.category,
          row.subcategory,
          row.material,
          row.importLocal,
          row.itemName,
          row.itemCode,
          row.itemDescription,
          row.saleQty,
          row.saleValue,
          row.stockQty,
          row.stockValueCp,
          row.stockValueSp,
          row.saleRate,
          row.purchaseRate,
          row.basicRate,
          row.mrp,
          row.mrpPriceRange,
          row.skuCount,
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

          if (colNumber === 5 || colNumber === 18) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (
            [9, 10, 11, 12, 13, 14, 15, 16, 17, 19].includes(colNumber)
          ) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if ([10, 12, 13, 14, 15, 16, 17].includes(colNumber)) {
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
        "",
        "",
        "",
        `${filteredData.length} ITEMS`,
        "",
        "",
        summaryMetrics.totalSaleQty,
        summaryMetrics.totalSaleValue,
        summaryMetrics.totalStockQty,
        summaryMetrics.totalStockValueCp,
        summaryMetrics.totalStockValueSp,
        "",
        "",
        "",
        "",
        "",
        summaryMetrics.totalSkuCount,
      ]);
      totalRow.height = 24;

      totalRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF000000" } };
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
        if ([9, 10, 11, 12, 13, 19].includes(colNumber)) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          if ([10, 12, 13].includes(colNumber)) {
            cell.numFmt = "₹#,##0.00";
          } else {
            cell.numFmt = "#,##0";
          }
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      // Column Widths
      worksheet.columns.forEach((col) => {
        col.width = 18;
      });
      worksheet.getColumn(1).width = 20; // Department
      worksheet.getColumn(2).width = 20; // Category
      worksheet.getColumn(3).width = 20; // Subcategory
      worksheet.getColumn(6).width = 35; // Item Name
      worksheet.getColumn(7).width = 18; // Item Code
      worksheet.getColumn(8).width = 35; // Item Description

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `PRICE_RANGE_ITEM_DETAILS_${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export to Excel failed:", err);
    }
  }, [filteredData, summaryMetrics]);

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
