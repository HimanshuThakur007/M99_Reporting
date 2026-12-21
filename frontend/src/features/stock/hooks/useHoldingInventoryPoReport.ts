import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import {
  HOLDING_INVENTORY_PO_DATA,
  HOLDING_INVENTORY_PO_TOTAL_ROW,
} from "../data/holdingInventoryPoData";
import type { HoldingInventoryPoRow } from "../types/holdingInventoryPo.types";

export function useHoldingInventoryPoReport() {
  const [data, setData] = useState<HoldingInventoryPoRow[]>(
    HOLDING_INVENTORY_PO_DATA
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const pinnedBottomRowData = useMemo(() => {
    return [HOLDING_INVENTORY_PO_TOTAL_ROW];
  }, []);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...HOLDING_INVENTORY_PO_DATA]);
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
        "Holding Inv & Pending PO",
        {
          views: [{ showGridLines: true }],
        }
      );

      // Colors matching screenshot
      const headerBlueFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF92CDDC" }, // Light cyan/blue from screenshot
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      // Header row
      const headers = [
        "DEPARTMENT",
        "CATEGORY",
        "SUB CATEGORY",
        "IMP / LOCAL",
        "SALE QTY of Last 30 Days",
        "SALE VALUE of Last 30 Days",
        "OVERALL CLOSING STK QTY. ON SP",
        "OVERALL CLOSING STK VALUE ON SP",
        "HOLDING INVENTORY IN DAYS WISE",
        "PENDING PO QUANTITY",
        "PENDING PO VALUE",
      ];

      const headerRow = worksheet.addRow(headers);
      headerRow.height = 36;

      headerRow.eachCell((cell) => {
        cell.fill = headerBlueFill;
        cell.font = { bold: true, size: 9, color: { argb: "FF000000" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: "center",
          wrapText: true,
        };
        cell.border = thinBorder;
      });

      // Data Rows
      data.forEach((row) => {
        const excelRow = worksheet.addRow([
          row.department,
          row.category,
          row.subCategory,
          row.impLocal,
          row.saleQtyLast30Days ?? "",
          row.saleValueLast30Days ?? "",
          row.closingStkQtyOnSp ?? "",
          row.closingStkValueOnSp ?? "",
          row.holdingInventoryDays ?? "",
          row.pendingPoQty ?? "",
          row.pendingPoValue ?? "",
        ]);
        excelRow.height = 20;

        excelRow.eachCell((cell, colNumber) => {
          cell.border = thinBorder;
          cell.font = { size: 9, color: { argb: "FF000000" } };
          if (colNumber <= 3) {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          } else if (colNumber === 4) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if (typeof cell.value === "number") {
              cell.numFmt = colNumber === 9 ? "#,##0" : "#,##0";
            }
          }
        });
      });

      // Pinned Bottom Total Row (styled with bold text and thin border)
      const totalRow = worksheet.addRow([
        "TOTAL",
        "",
        "",
        "TOTAL",
        "",
        HOLDING_INVENTORY_PO_TOTAL_ROW.saleValueLast30Days,
        "",
        HOLDING_INVENTORY_PO_TOTAL_ROW.closingStkValueOnSp,
        HOLDING_INVENTORY_PO_TOTAL_ROW.holdingInventoryDays,
        HOLDING_INVENTORY_PO_TOTAL_ROW.pendingPoQty,
        HOLDING_INVENTORY_PO_TOTAL_ROW.pendingPoValue,
      ]);
      totalRow.height = 24;

      totalRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
        cell.border = thinBorder;
        if (colNumber <= 4) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          if (typeof cell.value === "number") {
            cell.numFmt = "#,##0";
          }
        }
      });

      worksheet.columns = [
        { width: 24 }, // DEPARTMENT
        { width: 22 }, // CATEGORY
        { width: 24 }, // SUB CATEGORY
        { width: 14 }, // IMP / LOCAL
        { width: 16 }, // SALE QTY
        { width: 20 }, // SALE VALUE
        { width: 20 }, // CLOSING STK QTY
        { width: 22 }, // CLOSING STK VALUE
        { width: 18 }, // HOLDING INVENTORY DAYS
        { width: 16 }, // PENDING PO QTY
        { width: 20 }, // PENDING PO VALUE
      ];

      prependActiveFiltersRow(
        worksheet,
        formatActiveFiltersSummary([]),
        worksheet.columnCount || 12,
      );

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `SUB CAT WISE HOLDING INVENTORY & PENDING PO REPORT_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export Excel:", err);
    }
  }, [data]);

  return {
    data,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
