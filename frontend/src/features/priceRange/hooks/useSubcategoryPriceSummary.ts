import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { useState, useMemo, useCallback } from "react";
import {
  type SubcategoryPriceSummaryRow,
  type PriceRangeSummaryMetrics,
} from "../types/priceRange.types";
import { INITIAL_SUBCATEGORY_SUMMARY_DATA } from "../data/priceRangeData";

export function useSubcategoryPriceSummary() {
  const [data, setData] = useState<SubcategoryPriceSummaryRow[]>(
    INITIAL_SUBCATEGORY_SUMMARY_DATA
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [priceRangeFilter, setPriceRangeFilter] = useState("ALL");
  const [importLocalFilter, setImportLocalFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);

  // Department dropdown options
  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_SUBCATEGORY_SUMMARY_DATA.forEach((r) => set.add(r.department));
    return Array.from(set).sort();
  }, []);

  // Price range options
  const priceRangeOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_SUBCATEGORY_SUMMARY_DATA.forEach((r) => set.add(r.priceRange));
    return Array.from(set).sort();
  }, []);

  // Import / Local options
  const importLocalOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_SUBCATEGORY_SUMMARY_DATA.forEach((r) => set.add(r.importLocal));
    return Array.from(set).sort();
  }, []);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          item.department.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.subcategory.toLowerCase().includes(q) ||
          item.priceRange.toLowerCase().includes(q) ||
          item.importLocal.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (departmentFilter !== "ALL" && item.department !== departmentFilter) {
        return false;
      }

      if (priceRangeFilter !== "ALL" && item.priceRange !== priceRangeFilter) {
        return false;
      }

      if (importLocalFilter !== "ALL" && item.importLocal !== importLocalFilter) {
        return false;
      }

      return true;
    });
  }, [data, searchQuery, departmentFilter, priceRangeFilter, importLocalFilter]);

  // Aggregate KPI summary metrics
  const summaryMetrics: PriceRangeSummaryMetrics = useMemo(() => {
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
  }, [filteredData]);

  // Pinned Bottom Totals Row for AG Grid
  const pinnedBottomRowData = useMemo(() => {
    if (filteredData.length === 0) return [];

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

    return [
      {
        id: "TOTAL_ROW",
        _isPinnedTotal: true,
        department: "TOTAL",
        category: "",
        subcategory: `${filteredData.length} SUBCATEGORIES`,
        priceRange: "",
        importLocal: "",
        skuCount: totalSkuCount,
        saleQty: totalSaleQty,
        saleValue: totalSaleValue,
        stockQty: totalStockQty,
        stockValueCp: totalStockValueCp,
        stockValueSp: totalStockValueSp,
      },
    ];
  }, [filteredData]);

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
      titleCell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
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
        `${filteredData.length} SUBCATEGORIES`,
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

      // Column widths
      worksheet.getColumn(1).width = 22; // Department
      worksheet.getColumn(2).width = 22; // Category
      worksheet.getColumn(3).width = 24; // Subcategory
      worksheet.getColumn(4).width = 16; // Price Range
      worksheet.getColumn(5).width = 15; // Import/Local
      worksheet.getColumn(6).width = 14; // SKU Count
      worksheet.getColumn(7).width = 16; // Sale Qty
      worksheet.getColumn(8).width = 18; // Sale Value
      worksheet.getColumn(9).width = 16; // Stock Qty
      worksheet.getColumn(10).width = 18; // Stock Value (CP)
      worksheet.getColumn(11).width = 18; // Stock Value (SP)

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
  }, [filteredData, summaryMetrics]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...INITIAL_SUBCATEGORY_SUMMARY_DATA]);
      setIsLoading(false);
    }, 300);
  }, []);

  return {
    rowData: filteredData,
    summaryMetrics,
    pinnedBottomRowData,
    departmentOptions,
    priceRangeOptions,
    importLocalOptions,
    searchQuery,
    setSearchQuery,
    departmentFilter,
    setDepartmentFilter,
    priceRangeFilter,
    setPriceRangeFilter,
    importLocalFilter,
    setImportLocalFilter,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
