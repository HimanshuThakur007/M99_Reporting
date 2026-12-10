import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import {
  initialSubcatSaleData,
  initialStoreCounts,
  initialTotalSales,
} from "../data/subcatSaleComparisonData";
import type {
  SubcatSaleComparisonRow,
  SubcatSaleStoreCounts,
  SubcatSaleTotalSales,
} from "../types/subcatSaleComparison.types";

export function useSubcatSaleComparison() {
  const [data, setData] = useState<SubcatSaleComparisonRow[]>(
    initialSubcatSaleData
  );
  const [storeCounts] = useState<SubcatSaleStoreCounts>(initialStoreCounts);
  const [totalSales] = useState<SubcatSaleTotalSales>(initialTotalSales);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const pinnedBottomRowData = useMemo(() => {
    return [
      {
        id: "total-row",
        department: "TOTAL SALE",
        category: "",
        subCategory: "",
        localImport: "",
        jan24: totalSales.jan24,
        jan25: totalSales.jan25,
        jan26: totalSales.jan26,
      },
    ];
  }, [totalSales]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...initialSubcatSaleData]);
      setIsLoading(false);
    }, 400);
  }, []);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet(
        "SubCat Wise Sale Comparison",
        {
          views: [{ showGridLines: true }],
        }
      );

      // Color fills matching the user's spreadsheet screenshot
      const yellowHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFF00" }, // Bright Yellow
      };

      const charcoalHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF3B3B3B" }, // Charcoal / Slate
      };

      const cyanHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF44B3E1" }, // Cyan / Sky Blue
      };

      const orangeHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF8A055" }, // Orange / Peach
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      // Row 1: Top Title Banner
      worksheet.mergeCells("A1:G1");
      const bannerCell = worksheet.getCell("A1");
      bannerCell.value =
        "Same Month Last Year vs Current Year Month Sale Comparison";
      bannerCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF7C7AC" },
      };
      bannerCell.font = {
        name: "Calibri",
        size: 13,
        bold: true,
        color: { argb: "FF000000" },
      };
      bannerCell.alignment = {
        vertical: "middle",
        horizontal: "center",
      };
      worksheet.getRow(1).height = 26;

      // Row 2: Yellow Header (NO. OF STORE & Counts)
      // A2:B3 merged vertically
      worksheet.mergeCells("A2:B3");
      const wiseCell = worksheet.getCell("A2");
      wiseCell.value = "LOCAL/IMPORT- SUB-CATEGORY WISE";
      wiseCell.fill = yellowHeaderFill;
      wiseCell.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFF0000" }, // Bold Red
      };
      wiseCell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true,
      };

      // C2:D2 merged for "NO. OF STORE"
      worksheet.mergeCells("C2:D2");
      const storeCell = worksheet.getCell("C2");
      storeCell.value = "NO. OF STORE";
      storeCell.fill = yellowHeaderFill;
      storeCell.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFF0000" },
      };
      storeCell.alignment = { vertical: "middle", horizontal: "center" };

      // E2, F2, G2 for store counts
      const counts = [
        { col: "E", val: storeCounts.jan24 },
        { col: "F", val: storeCounts.jan25 },
        { col: "G", val: storeCounts.jan26 },
      ];
      counts.forEach(({ col, val }) => {
        const c = worksheet.getCell(`${col}2`);
        c.value = val;
        c.fill = yellowHeaderFill;
        c.font = {
          name: "Calibri",
          size: 11,
          bold: true,
          color: { argb: "FFFF0000" },
        };
        c.alignment = { vertical: "middle", horizontal: "center" };
      });
      worksheet.getRow(2).height = 22;

      // Row 3: TOTAL SALE row (Charcoal)
      worksheet.mergeCells("C3:D3");
      const totalSaleLabel = worksheet.getCell("C3");
      totalSaleLabel.value = "TOTAL SALE";
      totalSaleLabel.fill = charcoalHeaderFill;
      totalSaleLabel.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" }, // White
      };
      totalSaleLabel.alignment = { vertical: "middle", horizontal: "center" };

      const salesVals = [
        { col: "E", val: totalSales.jan24 },
        { col: "F", val: totalSales.jan25 },
        { col: "G", val: totalSales.jan26 },
      ];
      salesVals.forEach(({ col, val }) => {
        const c = worksheet.getCell(`${col}3`);
        c.value = val;
        c.numFmt = "#,##0";
        c.fill = charcoalHeaderFill;
        c.font = {
          name: "Calibri",
          size: 11,
          bold: true,
          color: { argb: "FFFFFFFF" },
        };
        c.alignment = { vertical: "middle", horizontal: "center" };
      });
      worksheet.getRow(3).height = 22;

      // Row 4: Column Header Names
      const colHeaders = [
        { col: "A", name: "DEPARTMENT", fill: cyanHeaderFill },
        { col: "B", name: "CATEGORY", fill: cyanHeaderFill },
        { col: "C", name: "SUB CATEGORY", fill: cyanHeaderFill },
        { col: "D", name: "LOCAL/IMPORT", fill: cyanHeaderFill },
        { col: "E", name: "Jan-24", fill: orangeHeaderFill },
        { col: "F", name: "Jan-25", fill: orangeHeaderFill },
        { col: "G", name: "Jan-26", fill: orangeHeaderFill },
      ];

      colHeaders.forEach(({ col, name, fill }) => {
        const c = worksheet.getCell(`${col}4`);
        c.value = name;
        c.fill = fill;
        c.font = {
          name: "Calibri",
          size: 10,
          bold: true,
          color: { argb: "FF000000" },
        };
        c.alignment = {
          vertical: "middle",
          horizontal: col === "A" || col === "B" || col === "C" ? "left" : "center",
        };
      });
      worksheet.getRow(4).height = 24;

      // Apply borders to header rows (1 to 4)
      for (let r = 1; r <= 4; r++) {
        const row = worksheet.getRow(r);
        ["A", "B", "C", "D", "E", "F", "G"].forEach((col) => {
          row.getCell(col).border = thinBorder;
        });
      }

      // Data Rows (Row 5 onwards)
      let currentRowIdx = 5;
      data.forEach((item) => {
        const row = worksheet.getRow(currentRowIdx);
        row.getCell("A").value = item.department;
        row.getCell("B").value = item.category;
        row.getCell("C").value = item.subCategory;
        row.getCell("D").value = item.localImport || "";
        row.getCell("E").value = item.jan24 ?? "";
        row.getCell("F").value = item.jan25 ?? "";
        row.getCell("G").value = item.jan26 ?? "";

        ["E", "F", "G"].forEach((col) => {
          const c = row.getCell(col);
          if (typeof c.value === "number") {
            c.numFmt = "#,##0";
            c.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            c.alignment = { vertical: "middle", horizontal: "center" };
          }
        });

        ["A", "B", "C"].forEach((col) => {
          row.getCell(col).alignment = { vertical: "middle", horizontal: "left" };
        });
        row.getCell("D").alignment = { vertical: "middle", horizontal: "center" };

        ["A", "B", "C", "D", "E", "F", "G"].forEach((col) => {
          const c = row.getCell(col);
          c.border = thinBorder;
          c.font = { name: "Calibri", size: 10 };
        });

        row.height = 20;
        currentRowIdx++;
      });

      // Bottom Total Row
      const totalRow = worksheet.getRow(currentRowIdx);
      totalRow.getCell("A").value = "TOTAL SALE";
      totalRow.getCell("B").value = "";
      totalRow.getCell("C").value = "";
      totalRow.getCell("D").value = "";
      totalRow.getCell("E").value = totalSales.jan24;
      totalRow.getCell("F").value = totalSales.jan25;
      totalRow.getCell("G").value = totalSales.jan26;

      ["A", "B", "C", "D", "E", "F", "G"].forEach((col) => {
        const c = totalRow.getCell(col);
        c.font = { name: "Calibri", size: 10, bold: true };
        c.border = thinBorder;
        if (col === "A") {
          c.alignment = { vertical: "middle", horizontal: "left" };
        } else if (["E", "F", "G"].includes(col)) {
          c.numFmt = "#,##0";
          c.alignment = { vertical: "middle", horizontal: "right" };
        }
      });
      totalRow.height = 22;

      // Set column widths
      worksheet.getColumn("A").width = 24;
      worksheet.getColumn("B").width = 22;
      worksheet.getColumn("C").width = 26;
      worksheet.getColumn("D").width = 16;
      worksheet.getColumn("E").width = 16;
      worksheet.getColumn("F").width = 16;
      worksheet.getColumn("G").width = 16;

      // Write and download
      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `Same_Month_SubCategory_Sale_Comparison_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`;
      anchor.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export Excel", err);
    }
  }, [data, storeCounts, totalSales]);

  return {
    data,
    storeCounts,
    totalSales,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
