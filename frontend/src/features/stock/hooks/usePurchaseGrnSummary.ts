import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { PURCHASE_GRN_SUMMARY_DATA } from "../data/purchaseGrnSummaryData";
import type {
  PurchaseGrnSummaryRow,
  PurchaseGrnSummaryTotals,
} from "../types/purchaseGrnSummary.types";

export function usePurchaseGrnSummary() {
  const [data, setData] = useState<PurchaseGrnSummaryRow[]>(
    PURCHASE_GRN_SUMMARY_DATA
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [branchFilter, setBranchFilter] = useState<string>("ALL");
  const [accountFilter, setAccountFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Branch Name dropdown options
  const branchOptions = useMemo(() => {
    const branches = Array.from(
      new Set(data.map((d) => d.branchName).filter(Boolean))
    );
    return ["ALL", ...branches];
  }, [data]);

  // Account / Supplier Name dropdown options
  const accountOptions = useMemo(() => {
    const accounts = Array.from(
      new Set(data.map((d) => d.accountName).filter(Boolean))
    );
    return ["ALL", ...accounts];
  }, [data]);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((row) => {
      const matchesBranch =
        branchFilter === "ALL" ||
        row.branchName.toLowerCase() === branchFilter.toLowerCase();

      const matchesAccount =
        accountFilter === "ALL" ||
        row.accountName.toLowerCase() === accountFilter.toLowerCase();

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        String(row.sno).includes(query) ||
        row.branchName.toLowerCase().includes(query) ||
        row.grnNo.toLowerCase().includes(query) ||
        row.voucherDate.toLowerCase().includes(query) ||
        row.billNo.toLowerCase().includes(query) ||
        row.billDate.toLowerCase().includes(query) ||
        row.voucherNumber.toLowerCase().includes(query) ||
        row.accountName.toLowerCase().includes(query) ||
        row.dueDate.toLowerCase().includes(query) ||
        row.remarks1.toLowerCase().includes(query) ||
        row.purchaseOrderNumber.toLowerCase().includes(query);

      return matchesBranch && matchesAccount && matchesSearch;
    });
  }, [data, branchFilter, accountFilter, searchQuery]);

  // Grand Totals & KPI Metrics
  const summaryTotals: PurchaseGrnSummaryTotals = useMemo(() => {
    const totalRecords = filteredData.length;
    const totalQty = filteredData.reduce(
      (sum, row) => sum + (Number(row.totalQty) || 0),
      0
    );
    const totalGrossAmount = filteredData.reduce(
      (sum, row) => sum + (Number(row.grossAmount) || 0),
      0
    );
    const totalSgstTax = filteredData.reduce(
      (sum, row) => sum + (Number(row.sgstTax) || 0),
      0
    );
    const totalCgstIgstTax = filteredData.reduce(
      (sum, row) => sum + (Number(row.cgstIgstTax) || 0),
      0
    );
    const totalAdjustment = filteredData.reduce(
      (sum, row) => sum + (Number(row.adjustmentRs) || 0),
      0
    );
    const totalFreight = filteredData.reduce(
      (sum, row) => sum + (Number(row.freightAmount) || 0),
      0
    );
    const totalNetAmount = filteredData.reduce(
      (sum, row) => sum + (Number(row.netAmount) || 0),
      0
    );
    const uniqueAccounts = new Set(filteredData.map((r) => r.accountName)).size;
    const uniqueBranches = new Set(filteredData.map((r) => r.branchName)).size;

    return {
      totalRecords,
      totalQty,
      totalGrossAmount,
      totalSgstTax,
      totalCgstIgstTax,
      totalTax: totalSgstTax + totalCgstIgstTax,
      totalAdjustment,
      totalFreight,
      totalNetAmount,
      uniqueAccounts,
      uniqueBranches,
    };
  }, [filteredData]);

  // Pinned bottom row for Grand Total in AG Grid
  const pinnedBottomRowData = useMemo(() => {
    return [
      {
        sno: "" as any,
        branchName: "",
        grnNo: "",
        voucherDate: "",
        billNo: "",
        billDate: "",
        voucherNumber: "",
        accountName: "TOTAL",
        totalQty: summaryTotals.totalQty,
        grossAmount: summaryTotals.totalGrossAmount,
        sgstTax: summaryTotals.totalSgstTax || null,
        cgstIgstTax: summaryTotals.totalCgstIgstTax || null,
        adjustmentRs: summaryTotals.totalAdjustment || null,
        freightAmount: summaryTotals.totalFreight || null,
        netAmount: summaryTotals.totalNetAmount,
        purchaseOrderNumber: "",
        purchaseOrderDate: "",
        dueDate: "",
        remarks1: "",
        isTotalRow: true,
      },
    ];
  }, [summaryTotals]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...PURCHASE_GRN_SUMMARY_DATA]);
      setIsLoading(false);
    }, 400);
  }, []);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Purchase GRN Summary", {
        views: [{ showGridLines: true }],
      });

      // Primary header fill (#264796 navy blue)
      const headerFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF264796" },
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
        "S.NO.",
        "BRANCH NAME",
        "GRN NO.",
        "VOUCHER DATE",
        "BILL NO.",
        "BILL DATE",
        "VOUCHER NUMBER",
        "ACCOUNT NAME",
        "TOTAL QTY",
        "GROSS AMOUNT",
        "SGST TAX",
        "CGST/IGST TAX",
        "ADJUSTMENT (RS)",
        "FREIGHT AMOUNT",
        "NET AMOUNT",
        "PURCHASE ORDER NUMBER",
        "PURCHASE ORDER DATE",
        "DUE DATE",
        "REMARKS 1",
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
            colNumber === 1 ||
            colNumber === 3 ||
            colNumber === 4 ||
            colNumber === 5 ||
            colNumber === 6 ||
            colNumber === 7 ||
            colNumber === 16 ||
            colNumber === 17 ||
            colNumber === 18
              ? "center"
              : colNumber >= 9 && colNumber <= 15
              ? "right"
              : "left",
        };
        cell.border = thinBorder;
      });

      // Data Rows
      filteredData.forEach((row, index) => {
        const dataRow = worksheet.addRow([
          index + 1,
          row.branchName,
          row.grnNo,
          row.voucherDate,
          row.billNo,
          row.billDate,
          row.voucherNumber,
          row.accountName,
          row.totalQty ?? "",
          row.grossAmount ?? "",
          row.sgstTax ?? "",
          row.cgstIgstTax ?? "",
          row.adjustmentRs ?? "",
          row.freightAmount ?? "",
          row.netAmount ?? "",
          row.purchaseOrderNumber,
          row.purchaseOrderDate,
          row.dueDate,
          row.remarks1,
        ]);
        dataRow.height = 22;

        dataRow.eachCell((cell, colNumber) => {
          cell.font = { name: "Segoe UI", size: 9 };
          cell.border = thinBorder;

          if (colNumber === 1) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.numFmt = "#,##0";
          } else if (
            colNumber === 3 ||
            colNumber === 4 ||
            colNumber === 5 ||
            colNumber === 6 ||
            colNumber === 7 ||
            colNumber === 16 ||
            colNumber === 17 ||
            colNumber === 18
          ) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (colNumber === 9) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if (typeof cell.value === "number") cell.numFmt = "#,##0";
          } else if (colNumber >= 10 && colNumber <= 15) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if (typeof cell.value === "number") cell.numFmt = "#,##0.00";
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
        "",
        "",
        "",
        "TOTAL",
        summaryTotals.totalQty,
        summaryTotals.totalGrossAmount,
        summaryTotals.totalSgstTax || "",
        summaryTotals.totalCgstIgstTax || "",
        summaryTotals.totalAdjustment || "",
        summaryTotals.totalFreight || "",
        summaryTotals.totalNetAmount,
        "",
        "",
        "",
        "",
      ]);
      grandTotalRow.height = 24;

      grandTotalRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Segoe UI", size: 10, bold: true };
        cell.border = totalBorder;

        if (colNumber === 8) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber === 9) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
        } else if (colNumber >= 10 && colNumber <= 15) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          if (typeof cell.value === "number") cell.numFmt = "#,##0.00";
        } else {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
      });

      // Set Column Widths
      const colWidths = [
        8, 20, 18, 14, 15, 14, 18, 36, 13, 16, 14, 16, 16, 16, 17, 22, 18, 14, 20,
      ];
      worksheet.columns.forEach((column, index) => {
        column.width = colWidths[index] || 15;
      });

      // Save file
      const filterSummary = formatActiveFiltersSummary([
        { label: "Branch", value: branchFilter !== "ALL" ? branchFilter : "" },
        { label: "Account", value: accountFilter !== "ALL" ? accountFilter : "" },
        { label: "Search", value: searchQuery },
      ]);
      prependActiveFiltersRow(worksheet, filterSummary, worksheet.columnCount || 12);

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const today = new Date().toISOString().split("T")[0];
      saveAs(blob, `PURCHASE (GRN) (SUMMARY) FROM DATE RANGE_${today}.xlsx`);
    } catch (error) {
      console.error("Failed to export Purchase GRN Summary report to Excel:", error);
    }
  }, [filteredData, summaryTotals]);

  return {
    data: filteredData,
    rawCount: data.length,
    searchQuery,
    setSearchQuery,
    branchFilter,
    setBranchFilter,
    branchOptions,
    accountFilter,
    setAccountFilter,
    accountOptions,
    summaryTotals,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
