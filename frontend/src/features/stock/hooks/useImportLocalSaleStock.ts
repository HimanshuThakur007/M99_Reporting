import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { useState, useMemo, useCallback } from "react";
import {
  type ImportLocalSaleStockRow,
  INITIAL_IMPORT_LOCAL_SALE_STOCK_DATA,
} from "../data/importLocalSaleStockDummyData";

export function useImportLocalSaleStock() {
  const [data, setData] = useState<ImportLocalSaleStockRow[]>(
    INITIAL_IMPORT_LOCAL_SALE_STOCK_DATA
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [impLocalFilter, setImpLocalFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);

  // Unique departments for filter dropdown
  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_IMPORT_LOCAL_SALE_STOCK_DATA.forEach((row) => set.add(row.department));
    return Array.from(set).sort();
  }, []);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          item.department.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.subCategory.toLowerCase().includes(q) ||
          item.allKey.toLowerCase().includes(q);
        if (!matches) return false;
      }

      // 2. Department Filter
      if (departmentFilter !== "ALL" && item.department !== departmentFilter) {
        return false;
      }

      // 3. Sourcing Filter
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
        subCategory: "",
        allKey: `${filteredData.length} SUB-CATEGORIES`,
        impLocal: "",
        saleQty: totalSaleQty,
        saleValue: totalSaleValue,
        closingStkQty: totalStkQty,
        closingStkValueSp: totalStkValue,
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

      const worksheet = workbook.addWorksheet("MTD Sale & Stock", {
        views: [{ showGridLines: true }],
      });

      // Title Row
      worksheet.mergeCells("A1:I1");
      const titleCell = worksheet.getCell("A1");
      titleCell.value = "IMPORT & LOCAL SUB-CATEGORY WISE MTD SALE & STOCK REPORT";
      titleCell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F4E78" }, // Deep primary navy
      };
      titleCell.alignment = { vertical: "middle", horizontal: "center" };
      worksheet.getRow(1).height = 32;

      // Header Row
      const headers = [
        "DEPARTMENT",
        "CATEGORY",
        "SUB CATEGORY",
        "All",
        "IMPORT/LOCAL",
        "Sale Qty 1st - 24th, June, 2026",
        "Sale Value 1st - 24th, June , 2026",
        "Closing STK Qty - 24-June-2026",
        "Closing STK Value on SP- 24-June-2026",
      ];
      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      headerRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF2F5597" }, // Primary Navy Blue
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF000000" } },
          bottom: { style: "medium", color: { argb: "FF000000" } },
          left: { style: "thin", color: { argb: "FFD9D9D9" } },
          right: { style: "thin", color: { argb: "FFD9D9D9" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 5 ? "center" : colNumber >= 6 ? "right" : "left",
          wrapText: true,
        };
      });

      // Data Rows
      filteredData.forEach((item) => {
        const rowVals = [
          item.department,
          item.category,
          item.subCategory,
          item.allKey,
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
          if (colNumber === 5) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.font = { name: "Arial", size: 9, bold: true };
          } else if (colNumber >= 6) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
            if (colNumber === 7 || colNumber === 9) {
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
        if (colNumber >= 6) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
          if (colNumber === 7 || colNumber === 9) {
            cell.numFmt = "₹#,##0";
          }
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      // Column widths adjusted according to header length without breaking
      worksheet.columns = [
        { width: 25 },
        { width: 28 },
        { width: 26 },
        { width: 45 },
        { width: 18 },
        { width: 34 },
        { width: 36 },
        { width: 34 },
        { width: 38 },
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
  }, [filteredData]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...INITIAL_IMPORT_LOCAL_SALE_STOCK_DATA]);
      setIsLoading(false);
    }, 300);
  }, []);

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
    refreshData,
    exportToExcel,
  };
}
