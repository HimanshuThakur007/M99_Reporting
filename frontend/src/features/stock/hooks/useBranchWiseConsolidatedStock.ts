import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { BRANCH_WISE_CONSOLIDATED_STOCK_DATA } from "../data/branchWiseConsolidatedStockData";
import type {
  BranchWiseConsolidatedStockRow,
  BranchWiseConsolidatedStockSummary,
} from "../types/branchWiseConsolidatedStock.types";

export function useBranchWiseConsolidatedStock() {
  const [data, setData] = useState<BranchWiseConsolidatedStockRow[]>(
    BRANCH_WISE_CONSOLIDATED_STOCK_DATA
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [godownFilter, setGodownFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Godown options for dropdown
  const godownOptions = useMemo(() => {
    const godowns = Array.from(new Set(data.map((d) => d.godownName)));
    return ["ALL", ...godowns];
  }, [data]);

  // Filtered rows based on search and godown
  const filteredData = useMemo(() => {
    return data.filter((row) => {
      const matchesGodown =
        godownFilter === "ALL" ||
        row.godownName.toLowerCase() === godownFilter.toLowerCase();

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        String(row.sno).includes(query) ||
        row.godownName.toLowerCase().includes(query) ||
        String(row.branchCode).toLowerCase().includes(query) ||
        row.branchName.toLowerCase().includes(query);

      return matchesGodown && matchesSearch;
    });
  }, [data, searchQuery, godownFilter]);

  // Totals & KPI Metrics
  const summaryMetrics: BranchWiseConsolidatedStockSummary = useMemo(() => {
    const totalBranches = filteredData.length;
    const totalClosingStk = filteredData.reduce(
      (sum, row) => sum + (Number(row.closingStk) || 0),
      0
    );
    const totalClsStkValueSp = filteredData.reduce(
      (sum, row) => sum + (Number(row.clsStkValueSp) || 0),
      0
    );
    const avgClosingStk =
      totalBranches > 0 ? Math.round(totalClosingStk / totalBranches) : 0;
    const avgClsStkValueSp =
      totalBranches > 0 ? totalClsStkValueSp / totalBranches : 0;

    return {
      totalBranches,
      totalClosingStk,
      totalClsStkValueSp,
      avgClosingStk,
      avgClsStkValueSp,
    };
  }, [filteredData]);

  // Pinned bottom row for Grand Total in AG Grid
  const pinnedBottomRowData = useMemo(() => {
    return [
      {
        sno: "" as any,
        godownName: "",
        branchCode: "",
        branchName: "TOTAL",
        closingStk: summaryMetrics.totalClosingStk,
        clsStkValueSp: summaryMetrics.totalClsStkValueSp,
        isTotalRow: true,
      },
    ];
  }, [summaryMetrics]);

  // Refresh data simulation
  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...BRANCH_WISE_CONSOLIDATED_STOCK_DATA]);
      setIsLoading(false);
    }, 350);
  }, []);

  // Export to Excel with ExcelJS matching the exact peach header & table format
  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Consolidated Stock", {
        views: [{ showGridLines: true }],
      });

      // Header Fill: Default theme primary navy blue (#264796)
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

      // Header Row
      const headers = [
        "SNO.",
        "GODOWN NAME",
        "BRANCH CODE",
        "BRANCH NAME",
        "CLOSING STK",
        "CLS STK VALUE  (SP)",
      ];

      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      headerRow.eachCell((cell, colNumber) => {
        cell.fill = headerPrimaryFill;
        cell.font = { bold: true, size: 10, name: "Calibri", color: { argb: "FFFFFFFF" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 1 || colNumber === 3 ? "center" : colNumber >= 5 ? "right" : "left",
          wrapText: true,
        };
        cell.border = thinBorder;
      });

      // Data Rows
      filteredData.forEach((row, idx) => {
        const dataRow = worksheet.addRow([
          Number(idx + 1),
          row.godownName,
          row.branchCode,
          row.branchName,
          row.closingStk,
          row.clsStkValueSp,
        ]);
        dataRow.height = 20;

        dataRow.eachCell((cell, colNumber) => {
          cell.font = { size: 10, name: "Calibri" };
          cell.border = thinBorder;
          if (colNumber === 1) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.numFmt = "0";
          } else if (colNumber === 2) {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          } else if (colNumber === 3) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (colNumber === 4) {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          } else if (colNumber === 5) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
          } else if (colNumber === 6) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0.00";
          }
        });
      });

      // Total Row
      const totalRow = worksheet.addRow([
        "",
        "",
        "",
        "TOTAL",
        summaryMetrics.totalClosingStk,
        summaryMetrics.totalClsStkValueSp,
      ]);
      totalRow.height = 22;

      totalRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, size: 10, name: "Calibri" };
        cell.border = totalBorder;
        if (colNumber === 4) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber === 5) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
        } else if (colNumber === 6) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0.00";
        }
      });

      // Column widths
      worksheet.columns = [
        { width: 8 },  // SNO.
        { width: 16 }, // GODOWN NAME
        { width: 16 }, // BRANCH CODE
        { width: 38 }, // BRANCH NAME
        { width: 18 }, // CLOSING STK
        { width: 24 }, // CLS STK VALUE (SP)
      ];

      // Export file
      const filterSummary = formatActiveFiltersSummary([
        { label: "Godown", value: godownFilter !== "ALL" ? godownFilter : "" },
        { label: "Search", value: searchQuery },
      ]);
      prependActiveFiltersRow(worksheet, filterSummary, worksheet.columnCount || 12);

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(
        blob,
        `BRANCH WISE CONSOLIDATED STOCK REPORT_${new Date().toISOString().split("T")[0]}.xlsx`
      );
    } catch (err) {
      console.error("Failed to export Excel:", err);
    }
  }, [filteredData, summaryMetrics]);

  return {
    data: filteredData,
    rawData: data,
    summaryMetrics,
    pinnedBottomRowData,
    godownOptions,
    godownFilter,
    setGodownFilter,
    searchQuery,
    setSearchQuery,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
