import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import {
  DEPT_SALE_COMPARISON_DATA,
  DEPT_SALE_COMPARISON_TOTAL_ROW,
  STORE_COUNTS_CONFIG,
} from "../data/deptSaleComparisonData";
import type {
  DeptSaleComparisonRow,
  StoreCountHeader,
} from "../types/deptSaleComparison.types";

export function useDeptSaleComparison() {
  const [data, setData] = useState<DeptSaleComparisonRow[]>(
    DEPT_SALE_COMPARISON_DATA
  );
  const [storeCounts] = useState<StoreCountHeader>(STORE_COUNTS_CONFIG);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const pinnedBottomRowData = useMemo(() => {
    return [DEPT_SALE_COMPARISON_TOTAL_ROW];
  }, []);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...DEPT_SALE_COMPARISON_DATA]);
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
        "Dept Wise Sale Comparison",
        {
          views: [{ showGridLines: true }],
        }
      );

      // Fills matching the exact screenshot
      const yellowHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFF00" }, // Bright Yellow
      };

      const blueHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF44B3E1" }, // Cyan / Sky Blue
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      // Row 1: Banner
      worksheet.mergeCells("A1:E1");
      const bannerCell = worksheet.getCell("A1");
      bannerCell.value =
        "Same Month Last Year vs Current Year Month Department wise Sale Comparison";
      bannerCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF7C7AC" },
      };
      bannerCell.font = { bold: true, size: 11, color: { argb: "FF000000" } };
      bannerCell.alignment = { vertical: "middle", horizontal: "center" };
      bannerCell.border = thinBorder;
      worksheet.getRow(1).height = 24;

      // Row 2: Store Counts ("NO OF STORE", "", 72, 80, 95)
      worksheet.mergeCells("A2:B2");
      const r2NoStore = worksheet.getCell("A2");
      r2NoStore.value = "NO OF STORE";
      r2NoStore.fill = yellowHeaderFill;
      r2NoStore.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
      r2NoStore.alignment = { vertical: "middle", horizontal: "center" };
      r2NoStore.border = thinBorder;
      worksheet.getCell("B2").border = thinBorder;

      const c72 = worksheet.getCell("C2");
      c72.value = storeCounts.jan24;
      c72.fill = yellowHeaderFill;
      c72.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
      c72.alignment = { vertical: "middle", horizontal: "center" };
      c72.border = thinBorder;

      const c80 = worksheet.getCell("D2");
      c80.value = storeCounts.jan25;
      c80.fill = yellowHeaderFill;
      c80.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
      c80.alignment = { vertical: "middle", horizontal: "center" };
      c80.border = thinBorder;

      const c95 = worksheet.getCell("E2");
      c95.value = storeCounts.jan26;
      c95.fill = yellowHeaderFill;
      c95.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
      c95.alignment = { vertical: "middle", horizontal: "center" };
      c95.border = thinBorder;
      worksheet.getRow(2).height = 22;

      // Row 3: Column Headers ("DEPARTMENT", "LOCAL/IMPORT", "Jan-24", "Jan-25", "Jan-26")
      const r3Headers = ["DEPARTMENT", "LOCAL/IMPORT", "Jan-24", "Jan-25", "Jan-26"];
      const headerRow3 = worksheet.addRow(r3Headers);
      headerRow3.height = 24;

      headerRow3.eachCell((cell, colNumber) => {
        cell.fill = blueHeaderFill;
        cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 1 ? "left" : "center",
        };
        cell.border = thinBorder;
      });

      // Data Rows
      data.forEach((row) => {
        const excelRow = worksheet.addRow([
          row.department,
          row.localImport,
          row.jan24,
          row.jan25,
          row.jan26,
        ]);
        excelRow.height = 20;

        excelRow.eachCell((cell, colNumber) => {
          cell.border = thinBorder;
          cell.font = { size: 9.5, color: { argb: "FF000000" } };
          if (colNumber === 1) {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          } else if (colNumber === 2) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if (typeof cell.value === "number") {
              cell.numFmt = "#,##0";
            }
          }
        });
      });

      // Pinned Bottom Total Row
      const totalRow = worksheet.addRow([
        "TOTAL",
        "",
        DEPT_SALE_COMPARISON_TOTAL_ROW.jan24,
        DEPT_SALE_COMPARISON_TOTAL_ROW.jan25,
        DEPT_SALE_COMPARISON_TOTAL_ROW.jan26,
      ]);
      totalRow.height = 22;

      totalRow.eachCell((cell, colNumber) => {
        cell.border = thinBorder;
        cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
        if (colNumber <= 2) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          if (typeof cell.value === "number") {
            cell.numFmt = "#,##0";
          }
        }
      });

      worksheet.columns = [
        { width: 32 }, // DEPARTMENT
        { width: 18 }, // LOCAL/IMPORT
        { width: 16 }, // Jan-24
        { width: 16 }, // Jan-25
        { width: 16 }, // Jan-26
      ];

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `SALE COMPARISON Y TO Y (MONTH TO MONTH) (BRANCH WISE & DEPARTMENT WISE)_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export Excel:", err);
    }
  }, [data, storeCounts]);

  return {
    data,
    storeCounts,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
