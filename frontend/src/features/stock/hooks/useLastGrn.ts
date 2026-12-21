import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { LAST_GRN_DATA } from "../data/lastGrnData";
import type { LastGrnRow, LastGrnSummary } from "../types/lastGrn.types";

export function useLastGrn() {
  const [data, setData] = useState<LastGrnRow[]>(LAST_GRN_DATA);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [venCodeFilter, setVenCodeFilter] = useState<string>("ALL");
  const [branchFilter, setBranchFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Vendor / Department Code dropdown options
  const venCodeOptions = useMemo(() => {
    const vens = Array.from(new Set(data.map((d) => d.venCode).filter(Boolean)));
    return ["ALL", ...vens];
  }, [data]);

  // Branch Name dropdown options
  const branchOptions = useMemo(() => {
    const branches = Array.from(new Set(data.map((d) => d.branchName).filter(Boolean)));
    return ["ALL", ...branches];
  }, [data]);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((row) => {
      const matchesVen =
        venCodeFilter === "ALL" ||
        row.venCode.toLowerCase() === venCodeFilter.toLowerCase();

      const matchesBranch =
        branchFilter === "ALL" ||
        row.branchName.toLowerCase() === branchFilter.toLowerCase();

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        String(row.sno).includes(query) ||
        row.venCode.toLowerCase().includes(query) ||
        row.branchName.toLowerCase().includes(query) ||
        row.itemCode.toLowerCase().includes(query) ||
        row.itemDescription.toLowerCase().includes(query) ||
        row.partyName.toLowerCase().includes(query) ||
        row.billDate.toLowerCase().includes(query) ||
        row.lastPurchaseDate.toLowerCase().includes(query);

      return matchesVen && matchesBranch && matchesSearch;
    });
  }, [data, venCodeFilter, branchFilter, searchQuery]);

  // Totals & KPI Metrics
  const summaryMetrics: LastGrnSummary = useMemo(() => {
    const totalItems = filteredData.length;
    const totalQty = filteredData.reduce(
      (sum, row) => sum + (Number(row.totalQty) || 0),
      0
    );
    const totalNetAmount = filteredData.reduce(
      (sum, row) => sum + (Number(row.netAmount) || 0),
      0
    );
    const uniqueVendors = new Set(filteredData.map((r) => r.partyName)).size;
    const uniqueBranches = new Set(filteredData.map((r) => r.branchName)).size;

    return {
      totalItems,
      totalQty,
      totalNetAmount,
      uniqueVendors,
      uniqueBranches,
    };
  }, [filteredData]);

  // Pinned bottom row for Grand Total in AG Grid
  const pinnedBottomRowData = useMemo(() => {
    return [
      {
        sno: "" as any,
        venCode: "",
        branchName: "",
        itemCode: "",
        itemDescription: "TOTAL",
        totalQty: summaryMetrics.totalQty,
        netAmount: summaryMetrics.totalNetAmount,
        billDate: "",
        lastPurchaseDate: "",
        partyName: "",
        isTotalRow: true,
      },
    ];
  }, [summaryMetrics]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...LAST_GRN_DATA]);
      setIsLoading(false);
    }, 400);
  }, []);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Last GRN Report", {
        views: [{ showGridLines: true }],
      });

      // Header Fill (#264796 primary navy)
      const headerFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF264796" },
      };

      // Subtle peach fill for Last Purchase Date column to match source report style (#FCE4D6)
      const peachHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFCE4D6" },
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FFD0D5DD" } },
        left: { style: "thin", color: { argb: "FFD0D5DD" } },
        bottom: { style: "thin", color: { argb: "FFD0D5DD" } },
        right: { style: "thin", color: { argb: "FFD0D5DD" } },
      };

      const totalBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "double", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const headers = [
        "SNO.",
        "VEN CODE",
        "BRANCH NAME",
        "ITEM CODE",
        "ITEM DESCRIPTION",
        "TOTAL QTY",
        "NET AMOUNT",
        "BILL DATE",
        "LAST PURCHASE DATE",
        "PARTY NAME",
      ];

      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      headerRow.eachCell((cell, colNumber) => {
        cell.fill = headerFill;
        cell.font = {
          name: "Segoe UI",
          size: 10,
          bold: true,
          color: { argb: "FFFFFFFF" },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal:
            colNumber === 1 || colNumber === 4 || colNumber === 8 || colNumber === 9
              ? "center"
              : colNumber === 6 || colNumber === 7
              ? "right"
              : "left",
        };
        cell.border = thinBorder;
      });

      // Data Rows
      filteredData.forEach((row, index) => {
        const dataRow = worksheet.addRow([
          index + 1,
          row.venCode,
          row.branchName,
          row.itemCode,
          row.itemDescription,
          row.totalQty ?? 0,
          row.netAmount ?? 0,
          row.billDate,
          row.lastPurchaseDate,
          row.partyName,
        ]);
        dataRow.height = 22;

        dataRow.eachCell((cell, colNumber) => {
          cell.font = { name: "Segoe UI", size: 9 };
          cell.border = thinBorder;

          if (colNumber === 1) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.numFmt = "#,##0";
          } else if (colNumber === 4) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (colNumber === 6) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
          } else if (colNumber === 7) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0.00";
          } else if (colNumber === 8) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (colNumber === 9) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.fill = peachHeaderFill;
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      // Pinned Grand Total Row
      const grandTotalRow = worksheet.addRow([
        "",
        "",
        "",
        "",
        "TOTAL",
        summaryMetrics.totalQty,
        summaryMetrics.totalNetAmount,
        "",
        "",
        "",
      ]);
      grandTotalRow.height = 24;

      grandTotalRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Segoe UI", size: 10, bold: true };
        cell.border = totalBorder;

        if (colNumber === 5) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber === 6) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
        } else if (colNumber === 7) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0.00";
        } else {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
      });

      // Set Column Widths
      const colWidths = [8, 22, 22, 18, 35, 14, 16, 14, 18, 42];
      worksheet.columns.forEach((column, index) => {
        column.width = colWidths[index] || 15;
      });

      // Save file
      const filterSummary = formatActiveFiltersSummary([
        { label: "Vendor Code", value: venCodeFilter !== "ALL" ? venCodeFilter : "" },
        { label: "Branch", value: branchFilter !== "ALL" ? branchFilter : "" },
        { label: "Search", value: searchQuery },
      ]);
      prependActiveFiltersRow(worksheet, filterSummary, worksheet.columnCount || 12);

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const today = new Date().toISOString().split("T")[0];
      saveAs(blob, `LAST GRN DATE_${today}.xlsx`);
    } catch (error) {
      console.error("Failed to export Last GRN report to Excel:", error);
    }
  }, [filteredData, summaryMetrics]);

  return {
    data: filteredData,
    rawCount: data.length,
    searchQuery,
    setSearchQuery,
    venCodeFilter,
    setVenCodeFilter,
    venCodeOptions,
    branchFilter,
    setBranchFilter,
    branchOptions,
    summaryMetrics,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
