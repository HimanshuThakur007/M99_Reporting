import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { WH_TO_STORES_PENDING_STO_ITEM_WISE_DATA } from "../data/whToStoresPendingStoItemWiseData";
import type { WhToStoresPendingStoItemWiseRow } from "../types/whToStoresPendingStoItemWise.types";

export function useWhToStoresPendingStoItemWise() {
  const [data, setData] = useState<WhToStoresPendingStoItemWiseRow[]>(
    WH_TO_STORES_PENDING_STO_ITEM_WISE_DATA
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Totals for pinned bottom row
  const pinnedBottomRowData = useMemo(() => {
    const totalQty = data.reduce(
      (sum, r) => sum + (Number(r.exportQuantity) || 0),
      0
    );
    const totalGrossValue = data.reduce(
      (sum, r) => sum + (Number(r.exportGrossValue) || 0),
      0
    );

    return [
      {
        sno: "" as any,
        exportBranchName: "",
        importPartyName: "",
        exportDocNo: "",
        exportDocDate: "",
        exportItemCode: "",
        department: "",
        category: "",
        subCategory: "",
        activeInactive: "",
        impLocal: "TOTAL",
        exportQuantity: totalQty,
        exportGrossValue: totalGrossValue,
      },
    ];
  }, [data]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...WH_TO_STORES_PENDING_STO_ITEM_WISE_DATA]);
      setIsLoading(false);
    }, 400);
  }, []);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Pending STO Item Wise", {
        views: [{ showGridLines: true }],
      });

      // Default theme primary navy blue fill (#264796)
      const headerPrimaryFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF264796" },
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const totalBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "double", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const headers = [
        "SNO.",
        "EXPORT BRANCH NAME",
        "IMPORT PARTY NAME",
        "EXPORT DOC NO",
        "EXPORT DOC DATE",
        "EXPORT ITEM CODE",
        "DEPARTMENT",
        "CATEGORY",
        "SUB CATEGORY",
        "ACTIVE / INACTIVE",
        "IMP / LOCAL",
        "EXPORT QUANTITY",
        "EXPORT GROSS VALUE",
      ];

      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      headerRow.eachCell((cell, colNumber) => {
        cell.fill = headerPrimaryFill;
        cell.font = { bold: true, size: 9, name: "Calibri", color: { argb: "FFFFFFFF" } };
        cell.alignment = {
          vertical: "middle",
          horizontal:
            colNumber === 1 || colNumber === 4 || colNumber === 5 || colNumber === 6 || colNumber === 10 || colNumber === 11
              ? "center"
              : colNumber >= 12
              ? "right"
              : "left",
          wrapText: true,
        };
        cell.border = thinBorder;
      });

      // Data Rows
      data.forEach((row, idx) => {
        const dataRow = worksheet.addRow([
          Number(idx + 1),
          row.exportBranchName,
          row.importPartyName,
          row.exportDocNo,
          row.exportDocDate,
          row.exportItemCode,
          row.department,
          row.category,
          row.subCategory,
          row.activeInactive,
          row.impLocal,
          row.exportQuantity,
          row.exportGrossValue,
        ]);
        dataRow.height = 20;

        dataRow.eachCell((cell, colNumber) => {
          cell.font = { size: 9, name: "Calibri" };
          cell.border = thinBorder;
          if (colNumber === 1) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.numFmt = "0";
          } else if (colNumber === 4 || colNumber === 5 || colNumber === 6 || colNumber === 10 || colNumber === 11) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (colNumber === 12) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
          } else if (colNumber === 13) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0.00";
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      // Total Row
      const tot = pinnedBottomRowData[0];
      const totalRow = worksheet.addRow([
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "TOTAL",
        tot.exportQuantity,
        tot.exportGrossValue,
      ]);
      totalRow.height = 22;

      totalRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, size: 9, name: "Calibri" };
        cell.border = totalBorder;
        if (colNumber === 11) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber === 12) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
        } else if (colNumber === 13) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0.00";
        }
      });

      // Auto fit column widths
      worksheet.columns = [
        { width: 8 },  // SNO.
        { width: 20 }, // EXPORT BRANCH NAME
        { width: 44 }, // IMPORT PARTY NAME
        { width: 18 }, // EXPORT DOC NO
        { width: 18 }, // EXPORT DOC DATE
        { width: 20 }, // EXPORT ITEM CODE
        { width: 24 }, // DEPARTMENT
        { width: 18 }, // CATEGORY
        { width: 20 }, // SUB CATEGORY
        { width: 18 }, // ACTIVE / INACTIVE
        { width: 15 }, // IMP / LOCAL
        { width: 18 }, // EXPORT QUANTITY
        { width: 22 }, // EXPORT GROSS VALUE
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
      saveAs(
        blob,
        `PENDING GIT - WH TO STORES PENDING STO - ITEM WISE_${new Date().toISOString().split("T")[0]}.xlsx`
      );
    } catch (err) {
      console.error("Failed to export Pending STO Excel:", err);
    }
  }, [data, pinnedBottomRowData]);

  return {
    data,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
