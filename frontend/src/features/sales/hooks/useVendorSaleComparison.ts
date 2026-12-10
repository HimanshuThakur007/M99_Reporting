import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import {
  initialVendorSaleData,
  initialVendorStoreCounts,
  initialVendorTotalSales,
} from "../data/vendorSaleComparisonData";
import type {
  VendorSaleComparisonRow,
  VendorSaleStoreCounts,
  VendorSaleTotalSales,
} from "../types/vendorSaleComparison.types";

export function useVendorSaleComparison() {
  const [data, setData] = useState<VendorSaleComparisonRow[]>(
    initialVendorSaleData
  );
  const [storeCounts] = useState<VendorSaleStoreCounts>(
    initialVendorStoreCounts
  );
  const [totalSales] = useState<VendorSaleTotalSales>(
    initialVendorTotalSales
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const pinnedBottomRowData = useMemo(() => {
    return [
      {
        id: "total-row",
        vendorName: "TOTAL",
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
      setData([...initialVendorSaleData]);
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
        "Vendor Wise Sale Comparison",
        {
          views: [{ showGridLines: true }],
        }
      );

      // Color fills matching the user's spreadsheet template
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
      worksheet.mergeCells("A1:E1");
      const bannerCell = worksheet.getCell("A1");
      bannerCell.value =
        "Vendor Wise Same Month Last Year vs Current Year Month Sale Comparison";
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

      // Row 2: Yellow Header (NO. OF STORE)
      worksheet.mergeCells("A2:B2");
      const storeCell = worksheet.getCell("A2");
      storeCell.value = "NO. OF STORE";
      storeCell.fill = yellowHeaderFill;
      storeCell.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFF0000" }, // Red bold
      };
      storeCell.alignment = { vertical: "middle", horizontal: "center" };

      const counts = [
        { col: "C", val: storeCounts.jan24 },
        { col: "D", val: storeCounts.jan25 },
        { col: "E", val: storeCounts.jan26 },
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

      // Row 3: VENDOR WISE SALE (Yellow on left, Charcoal with total values on right)
      worksheet.mergeCells("A3:B3");
      const vendorSaleLabel = worksheet.getCell("A3");
      vendorSaleLabel.value = "VENDOR WISE SALE";
      vendorSaleLabel.fill = yellowHeaderFill;
      vendorSaleLabel.font = {
        name: "Calibri",
        size: 11,
        bold: true,
        color: { argb: "FFFF0000" },
      };
      vendorSaleLabel.alignment = { vertical: "middle", horizontal: "center" };

      const salesVals = [
        { col: "C", val: totalSales.jan24 },
        { col: "D", val: totalSales.jan25 },
        { col: "E", val: totalSales.jan26 },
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
          color: { argb: "FFFFFFFF" }, // White bold
        };
        c.alignment = { vertical: "middle", horizontal: "center" };
      });
      worksheet.getRow(3).height = 22;

      // Row 4: Column Header Names
      const colHeaders = [
        { col: "A", name: "VENDOR NAME", fill: cyanHeaderFill },
        { col: "B", name: "LOCAL/IMPORT", fill: cyanHeaderFill },
        { col: "C", name: "Jan-24", fill: orangeHeaderFill },
        { col: "D", name: "Jan-25", fill: orangeHeaderFill },
        { col: "E", name: "Jan-26", fill: orangeHeaderFill },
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
          horizontal: col === "A" ? "left" : "center",
        };
      });
      worksheet.getRow(4).height = 24;

      // Apply borders to header rows (1 to 4)
      for (let r = 1; r <= 4; r++) {
        const row = worksheet.getRow(r);
        ["A", "B", "C", "D", "E"].forEach((col) => {
          row.getCell(col).border = thinBorder;
        });
      }

      // Data Rows (Row 5 onwards)
      let currentRowIdx = 5;
      data.forEach((item) => {
        const row = worksheet.getRow(currentRowIdx);
        row.getCell("A").value = item.vendorName;
        row.getCell("B").value = item.localImport || "";
        row.getCell("C").value = item.jan24 ?? "";
        row.getCell("D").value = item.jan25 ?? "";
        row.getCell("E").value = item.jan26 ?? "";

        ["C", "D", "E"].forEach((col) => {
          const c = row.getCell(col);
          if (typeof c.value === "number") {
            c.numFmt = "#,##0";
            c.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            c.alignment = { vertical: "middle", horizontal: "center" };
          }
        });

        row.getCell("A").alignment = { vertical: "middle", horizontal: "left" };
        row.getCell("B").alignment = { vertical: "middle", horizontal: "center" };

        ["A", "B", "C", "D", "E"].forEach((col) => {
          const c = row.getCell(col);
          c.border = thinBorder;
          c.font = { name: "Calibri", size: 10 };
        });

        row.height = 20;
        currentRowIdx++;
      });

      // Bottom Total Row
      const totalRow = worksheet.getRow(currentRowIdx);
      totalRow.getCell("A").value = "TOTAL";
      totalRow.getCell("B").value = "";
      totalRow.getCell("C").value = totalSales.jan24;
      totalRow.getCell("D").value = totalSales.jan25;
      totalRow.getCell("E").value = totalSales.jan26;

      ["A", "B", "C", "D", "E"].forEach((col) => {
        const c = totalRow.getCell(col);
        c.font = { name: "Calibri", size: 10, bold: true };
        c.border = thinBorder;
        if (col === "A") {
          c.alignment = { vertical: "middle", horizontal: "left" };
        } else if (["C", "D", "E"].includes(col)) {
          c.numFmt = "#,##0";
          c.alignment = { vertical: "middle", horizontal: "right" };
        }
      });
      totalRow.height = 22;

      // Set column widths
      worksheet.getColumn("A").width = 38;
      worksheet.getColumn("B").width = 16;
      worksheet.getColumn("C").width = 16;
      worksheet.getColumn("D").width = 16;
      worksheet.getColumn("E").width = 16;

      // Write and download
      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `Vendor_Wise_Sale_Comparison_${new Date()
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
