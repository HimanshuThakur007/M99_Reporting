import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { api } from "../../../services/api";

export interface ImportLocalSaleStockRow {
  id: string;
  department: string;
  category: string;
  subCategory: string;
  impLocal: string;
  saleQty: number;
  saleValue: number;
  closingStkQty: number;
  closingStkValueSp: number;
}

export interface ImportLocalSaleStockMeta {
  startDate: string;
  endDate: string;
  stockAsOn: string | null;
  stockSource: "closing_stock" | "monthly_closing_stock" | "none";
  executionTimeMs?: number;
}

export interface ImportLocalFilterParams {
  startDate?: string | null;
  endDate?: string | null;
  branches?: Array<{ value: string | number }>;
  departments?: Array<{ value: string | number }>;
  categories?: Array<{ value: string | number }>;
  subcategories?: Array<{ value: string | number }>;
  sourcing?: Array<{ value: string | number }>;
  itemCode?: string;
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function useImportLocalSaleStock(filters?: ImportLocalFilterParams) {
  const [data, setData] = useState<ImportLocalSaleStockRow[]>([]);
  const [meta, setMeta] = useState<ImportLocalSaleStockMeta | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [impLocalFilter, setImpLocalFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastFetchedKeyRef = useRef<string>("");

  const filterKey = useMemo(() => {
    const toVals = (arr?: Array<{ value: string | number }>) =>
      (arr || []).map((x) => String(x.value)).join(",");
    return JSON.stringify({
      startDate: filters?.startDate || "",
      endDate: filters?.endDate || "",
      branches: toVals(filters?.branches),
      departments: toVals(filters?.departments),
      categories: toVals(filters?.categories),
      subcategories: toVals(filters?.subcategories),
      sourcing: toVals(filters?.sourcing),
      itemCode: filters?.itemCode?.trim() || "",
    });
  }, [filters]);

  const fetchLiveData = useCallback(async (force = false) => {
    if (!force && filterKey === lastFetchedKeyRef.current) {
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const parsed = JSON.parse(filterKey);
      const params = new URLSearchParams();
      if (parsed.startDate) params.set("startDate", parsed.startDate);
      if (parsed.endDate) params.set("endDate", parsed.endDate);
      if (parsed.branches) params.set("branches", parsed.branches);
      if (parsed.departments) params.set("departments", parsed.departments);
      if (parsed.categories) params.set("categories", parsed.categories);
      if (parsed.subcategories) params.set("subcategories", parsed.subcategories);
      if (parsed.sourcing) params.set("sourcing", parsed.sourcing);
      if (parsed.itemCode) params.set("itemCode", parsed.itemCode);

      const res = await api.get("/reports/import-local-sale-stock", params);
      if (res?.success) {
        lastFetchedKeyRef.current = filterKey;
        setData(Array.isArray(res.rows) ? res.rows : []);
        setMeta(res.meta || null);
      } else {
        setData([]);
        setError(res?.message || "Failed to load report data");
      }
    } catch (err: any) {
      console.error("[useImportLocalSaleStock] Fetch failed:", err);
      setError(err?.message || "Failed to load report data");
      setData([]);
    } finally {
      setIsLoading(false);
    }
  }, [filterKey]);

  useEffect(() => {
    fetchLiveData();
  }, [fetchLiveData]);

  // Unique departments for filter dropdown
  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    data.forEach((row) => set.add(row.department));
    return Array.from(set).sort();
  }, [data]);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          item.department.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.subCategory.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (departmentFilter !== "ALL" && item.department !== departmentFilter) {
        return false;
      }

      if (impLocalFilter !== "ALL" && item.impLocal !== impLocalFilter) {
        return false;
      }

      return true;
    });
  }, [data, searchQuery, departmentFilter, impLocalFilter]);

  // Aggregate KPI summary metrics
  const summaryMetrics = useMemo(() => {
    let totalSaleQty = 0;
    let totalSaleValue = 0;
    let totalStkQty = 0;
    let totalStkValue = 0;
    let importCount = 0;
    let localCount = 0;

    filteredData.forEach((row) => {
      totalSaleQty += row.saleQty;
      totalSaleValue += row.saleValue;
      totalStkQty += row.closingStkQty;
      totalStkValue += row.closingStkValueSp;
      if (row.impLocal === "IMPORT") importCount++;
      else localCount++;
    });

    return {
      totalSubCategories: filteredData.length,
      totalSaleQty,
      totalSaleValue,
      totalStkQty,
      totalStkValue,
      importCount,
      localCount,
    };
  }, [filteredData]);

  // Pinned Bottom Totals Row for Grid Footer
  const pinnedBottomRowData = useMemo(() => {
    if (filteredData.length === 0) return [];

    let totalSaleQty = 0;
    let totalSaleValue = 0;
    let totalStkQty = 0;
    let totalStkValue = 0;

    filteredData.forEach((row) => {
      totalSaleQty += row.saleQty;
      totalSaleValue += row.saleValue;
      totalStkQty += row.closingStkQty;
      totalStkValue += row.closingStkValueSp;
    });

    return [
      {
        id: "TOTAL_ROW",
        _isPinnedTotal: true,
        department: "TOTAL",
        category: "",
        subCategory: `${filteredData.length} SUB-CATEGORIES`,
        impLocal: "",
        saleQty: totalSaleQty,
        saleValue: totalSaleValue,
        closingStkQty: totalStkQty,
        closingStkValueSp: totalStkValue,
      },
    ];
  }, [filteredData]);

  const saleRangeLabel = useMemo(() => {
    if (!meta?.startDate || !meta?.endDate) return "MTD";
    return `${formatShortDate(meta.startDate)} - ${formatShortDate(meta.endDate)}`;
  }, [meta]);

  const stockDateLabel = useMemo(() => {
    if (!meta?.stockAsOn) return "Latest";
    return formatShortDate(meta.stockAsOn);
  }, [meta]);

  // Excel Export
  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Antigravity ERP";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("MTD Sale & Stock", {
        views: [{ showGridLines: true }],
      });

      // Title Row (8 columns: A-H)
      worksheet.mergeCells("A1:H1");
      const titleCell = worksheet.getCell("A1");
      titleCell.value = "IMPORT & LOCAL SUB-CATEGORY WISE MTD SALE & STOCK REPORT";
      titleCell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F4E78" },
      };
      titleCell.alignment = { vertical: "middle", horizontal: "center" };
      worksheet.getRow(1).height = 32;

      const filterSummary = formatActiveFiltersSummary([
        {
          label: "Date Range",
          value:
            filters?.startDate || filters?.endDate
              ? `${filters?.startDate || "Start"} to ${filters?.endDate || "End"}`
              : "",
        },
        { label: "Branches", value: filters?.branches },
        { label: "Departments", value: filters?.departments },
        { label: "Categories", value: filters?.categories },
        { label: "Subcategories", value: filters?.subcategories },
        { label: "Sourcing", value: filters?.sourcing },
        { label: "Item Code", value: filters?.itemCode },
      ]);
      addActiveFiltersRow(worksheet, filterSummary, 8);

      // Header Row (without "All" column)
      const headers = [
        "DEPARTMENT",
        "CATEGORY",
        "SUB CATEGORY",
        "IMPORT/LOCAL",
        `Sale Qty (${saleRangeLabel})`,
        `Sale Value (${saleRangeLabel})`,
        `Closing STK Qty (${stockDateLabel})`,
        `Closing STK Value on SP (${stockDateLabel})`,
      ];
      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      headerRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF2F5597" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF000000" } },
          bottom: { style: "medium", color: { argb: "FF000000" } },
          left: { style: "thin", color: { argb: "FFD9D9D9" } },
          right: { style: "thin", color: { argb: "FFD9D9D9" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 4 ? "center" : colNumber >= 5 ? "right" : "left",
          wrapText: true,
        };
      });

      // Data Rows
      filteredData.forEach((item) => {
        const rowVals = [
          item.department,
          item.category,
          item.subCategory,
          item.impLocal,
          item.saleQty,
          item.saleValue,
          item.closingStkQty,
          item.closingStkValueSp,
        ];
        const r = worksheet.addRow(rowVals);
        r.height = 20;

        r.eachCell((cell, colNumber) => {
          cell.font = { name: "Arial", size: 9 };
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };
          if (colNumber === 4) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.font = { name: "Arial", size: 9, bold: true };
          } else if (colNumber >= 5) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
            if (colNumber === 6 || colNumber === 8) {
              cell.numFmt = "₹#,##0";
            }
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      // Pinned Totals Row
      const totalSaleQty = filteredData.reduce((acc, r) => acc + r.saleQty, 0);
      const totalSaleValue = filteredData.reduce((acc, r) => acc + r.saleValue, 0);
      const totalStkQty = filteredData.reduce((acc, r) => acc + r.closingStkQty, 0);
      const totalStkValue = filteredData.reduce((acc, r) => acc + r.closingStkValueSp, 0);

      const totalRow = worksheet.addRow([
        "TOTAL",
        "",
        `${filteredData.length} SUB-CATEGORIES`,
        "",
        totalSaleQty,
        totalSaleValue,
        totalStkQty,
        totalStkValue,
      ]);
      totalRow.height = 24;

      totalRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF000000" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF2F2F2" },
        };
        cell.border = {
          top: { style: "medium", color: { argb: "FF000000" } },
          bottom: { style: "double", color: { argb: "FF000000" } },
          left: { style: "thin", color: { argb: "FFD9D9D9" } },
          right: { style: "thin", color: { argb: "FFD9D9D9" } },
        };
        if (colNumber >= 5) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
          if (colNumber === 6 || colNumber === 8) {
            cell.numFmt = "₹#,##0";
          }
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      worksheet.columns = [
        { width: 25 },
        { width: 28 },
        { width: 28 },
        { width: 18 },
        { width: 32 },
        { width: 34 },
        { width: 32 },
        { width: 36 },
      ];

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `LOCAL IMPORT- MTD SALE & CLOSING STK_${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export to Excel failed:", err);
    }
  }, [filteredData, saleRangeLabel, stockDateLabel]);

  return {
    rowData: filteredData,
    summaryMetrics,
    pinnedBottomRowData,
    departmentOptions,
    searchQuery,
    setSearchQuery,
    departmentFilter,
    setDepartmentFilter,
    impLocalFilter,
    setImpLocalFilter,
    isLoading,
    error,
    meta,
    saleRangeLabel,
    stockDateLabel,
    refreshData: fetchLiveData,
    exportToExcel,
  };
}
