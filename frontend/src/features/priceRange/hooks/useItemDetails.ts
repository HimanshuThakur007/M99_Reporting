import { useState, useMemo, useCallback } from "react";
import {
  type ItemDetailsRow,
  type PriceRangeSummaryMetrics,
} from "../types/priceRange.types";
import { INITIAL_ITEM_DETAILS_DATA } from "../data/priceRangeData";

export function useItemDetails() {
  const [data, setData] = useState<ItemDetailsRow[]>(INITIAL_ITEM_DETAILS_DATA);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [priceRangeFilter, setPriceRangeFilter] = useState("ALL");
  const [importLocalFilter, setImportLocalFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);

  // Department dropdown options
  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_ITEM_DETAILS_DATA.forEach((r) => set.add(r.department));
    return Array.from(set).sort();
  }, []);

  // Price range dropdown options
  const priceRangeOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_ITEM_DETAILS_DATA.forEach((r) => set.add(r.mrpPriceRange));
    return Array.from(set).sort();
  }, []);

  // Import / Local options
  const importLocalOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_ITEM_DETAILS_DATA.forEach((r) => set.add(r.importLocal));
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
          item.material.toLowerCase().includes(q) ||
          item.itemName.toLowerCase().includes(q) ||
          item.itemCode.toLowerCase().includes(q) ||
          item.itemDescription.toLowerCase().includes(q) ||
          item.mrpPriceRange.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (departmentFilter !== "ALL" && item.department !== departmentFilter) {
        return false;
      }

      if (priceRangeFilter !== "ALL" && item.mrpPriceRange !== priceRangeFilter) {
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
        subcategory: "",
        material: "",
        importLocal: "",
        itemName: `${filteredData.length} ITEMS`,
        itemCode: "",
        itemDescription: "",
        saleQty: totalSaleQty,
        saleValue: totalSaleValue,
        stockQty: totalStockQty,
        stockValueCp: totalStockValueCp,
        stockValueSp: totalStockValueSp,
        saleRate: 0,
        purchaseRate: 0,
        basicRate: 0,
        mrp: 0,
        mrpPriceRange: "",
        skuCount: totalSkuCount,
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
    setIsLoading(true);
    setTimeout(() => {
      setData([...INITIAL_ITEM_DETAILS_DATA]);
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
