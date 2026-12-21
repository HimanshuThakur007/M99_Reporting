import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { useState, useCallback } from "react";
import type ExcelJS from "exceljs";
import {
  MONTHLY_VENDOR_MARGIN_DATA,
  MONTHLY_VENDOR_MONTHS,
} from "../data/monthlyVendorMarginData";
import type {
  MonthlyVendorMarginRow,
  MonthlyVendorMonthDef,
} from "../types/monthlyVendorMargin.types";

export function useMonthlyVendorMargin() {
  const [data, setData] = useState<MonthlyVendorMarginRow[]>(
    MONTHLY_VENDOR_MARGIN_DATA
  );
  const [monthsList] = useState<MonthlyVendorMonthDef[]>(MONTHLY_VENDOR_MONTHS);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...MONTHLY_VENDOR_MARGIN_DATA]);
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
        "Monthly Vendor Margin",
        {
          views: [{ showGridLines: true }],
        }
      );

      // Fills matching the exact screenshot
      const lightBlueFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF83CCEB" },
      };

      const darkTealFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF156082" },
      };

      const peachFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF7C7AC" },
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      // Row 1: Parent Header
      const headerRow1 = worksheet.addRow([
        "", // Vendor Name parent cell
        "", // IMP / LOCAL parent cell
        ...monthsList.map((m) => m.label),
      ]);
      headerRow1.height = 24;

      // Style Row 1 cells
      // 1. Vendor Name & IMP / LOCAL parent cells
      [1, 2].forEach((colIdx) => {
        const cell = headerRow1.getCell(colIdx);
        cell.fill = lightBlueFill;
        cell.border = thinBorder;
      });

      // 2. Month cells
      monthsList.forEach((_, idx) => {
        const colIdx = 3 + idx;
        const cell = headerRow1.getCell(colIdx);
        cell.fill = darkTealFill;
        cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.border = thinBorder;
      });

      // Row 2: Child Headers ("VENDOR NAME", "IMP / LOCAL", "MGN%", "MGN%", "MGN%")
      const headerRow2 = worksheet.addRow([
        "VENDOR NAME",
        "IMP / LOCAL",
        ...monthsList.map(() => "MGN%"),
      ]);
      headerRow2.height = 24;

      [1, 2, ...monthsList.map((_, i) => 3 + i)].forEach((colIdx) => {
        const cell = headerRow2.getCell(colIdx);
        cell.fill = peachFill;
        cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: colIdx === 1 ? "left" : "center",
        };
        cell.border = thinBorder;
      });

      // Data Rows
      data.forEach((row) => {
        const rowVals: any[] = [
          row.vendorName,
          row.impLocal,
          ...monthsList.map((m) => {
            const val = row.margins[m.key];
            return val !== null && val !== undefined ? Number(val) : "-";
          }),
        ];
        const excelRow = worksheet.addRow(rowVals);
        excelRow.height = 20;

        // Cell 1: Vendor Name
        const c1 = excelRow.getCell(1);
        c1.alignment = { vertical: "middle", horizontal: "left" };
        c1.font = { size: 10, color: { argb: "FF000000" } };
        c1.border = thinBorder;

        // Cell 2: IMP / LOCAL
        const c2 = excelRow.getCell(2);
        c2.alignment = { vertical: "middle", horizontal: "center" };
        c2.font = { size: 10, color: { argb: "FF000000" } };
        c2.border = thinBorder;

        // Month Margin Cells
        monthsList.forEach((_, idx) => {
          const colIdx = 3 + idx;
          const cell = excelRow.getCell(colIdx);
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.font = { size: 10, color: { argb: "FF000000" } };
          cell.border = thinBorder;
          if (typeof cell.value === "number") {
            cell.numFmt = "0.00";
          }
        });
      });

      // Auto-fit column widths
      worksheet.columns = [
        { width: 40 }, // VENDOR NAME
        { width: 16 }, // IMP / LOCAL
        ...monthsList.map(() => ({ width: 14 })), // MGN% columns
      ];

      addActiveFiltersRow(
        worksheet,
        formatActiveFiltersSummary([]),
        2 + monthsList.length,
      );

      // Export file download
      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `VENDOR WISE MARGIN REPORT_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export Excel:", err);
    }
  }, [data, monthsList]);

  return {
    data,
    monthsList,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
