import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type ExcelJS from "exceljs";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import { getDefaultLast3MonthsRange } from "../../../utils/dateRangeHelpers";
import {
  fetchDailyMarginReport,
  type DailyMarginFilterParams,
} from "../services/dailyMargin.api";
import {
  type DailyMarginRow,
  type DailyMarginMonthConfig,
} from "../data/dailyMarginReportData";
import type { DailyMarginSummaryMetrics } from "../types/dailyMarginReport.types";

export function useDailyMarginReport() {
  const queryClient = useQueryClient();
  const defaultRange = useMemo(() => getDefaultLast3MonthsRange(), []);
  const localFilters = useLocalReportFilters(defaultRange);
  const { applied } = localFilters;

  const apiFilterParams = useMemo<DailyMarginFilterParams>(
    () => ({
      branches: applied.branches.map((b) => b.value),
      departments: applied.departments.map((d) => String(d.value)),
      categories: applied.categories.map((c) => String(c.value)),
      subcategories: (applied.subcategories || []).map((s) => String(s.value)),
      startDate: applied.startDate || undefined,
      endDate: applied.endDate || undefined,
    }),
    [applied]
  );

  const { data: queryRes, isFetching: isLoading, error } = useQuery({
    queryKey: ["daily-margin-report", apiFilterParams],
    queryFn: () => fetchDailyMarginReport(apiFilterParams),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const data: DailyMarginRow[] = queryRes?.data?.rows || [];
  const monthsList: DailyMarginMonthConfig[] = queryRes?.data?.months || [];
  const summaryRow: DailyMarginRow | null = queryRes?.data?.summaryRow || null;
  const mtdLabelRow: DailyMarginRow | null = queryRes?.data?.mtdLabelRow || null;
  const summaryMetrics: DailyMarginSummaryMetrics | null = queryRes?.data?.summaryMetrics || null;

  // Pinned Bottom Row Data for AG Grid (1 to 31 summary row + MTD MGN% label row)
  const pinnedBottomRowData = useMemo(() => {
    const pinned: any[] = [];
    if (summaryRow) pinned.push(summaryRow);
    if (mtdLabelRow) pinned.push(mtdLabelRow);
    return pinned;
  }, [summaryRow, mtdLabelRow]);

  const refreshData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["daily-margin-report"] });
  }, [queryClient]);

  // Professional ExcelJS export matching the user's uploaded spreadsheet format with dynamic real data
  const exportToExcel = useCallback(async () => {
    if (monthsList.length === 0 || data.length === 0) return;

    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Daily Margin Report", {
        views: [{ showGridLines: true }],
      });

      const monthsToExport = monthsList;
      const totalCols = 1 + monthsToExport.length * 3;
      const filterSummary = formatActiveFiltersSummary([
        {
          label: "Date Range",
          value:
            applied.startDate || applied.endDate
              ? `${applied.startDate || "Start"} to ${applied.endDate || "End"}`
              : "",
        },
        { label: "Branches", value: applied.branches },
        { label: "Departments", value: applied.departments },
        { label: "Categories", value: applied.categories },
        { label: "Subcategories", value: applied.subcategories },
      ]);
      addActiveFiltersRow(worksheet, filterSummary, totalCols);

      // Define Styles matching the screenshot
      const monthHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF86D2F3" }, // Sky Blue from screenshot
      };

      const dateSubHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF8A055" }, // Vivid Orange from screenshot
      };

      const summaryYellowFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFF00" }, // Pure Yellow for 1 to 31 row
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const thickRightBorder: Partial<ExcelJS.Borders> = {
        ...thinBorder,
        right: { style: "medium", color: { argb: "FF000000" } },
      };

      // Row 1: Month Headers ("MONTH", "Mar-26", "Apr-26", "May-26", "Jun-26")
      const row1Values: string[] = ["MONTH"];
      monthsToExport.forEach((m) => {
        row1Values.push(m.label, "", "");
      });
      const headerRow1 = worksheet.addRow(row1Values);
      headerRow1.height = 24;

      // Merge and style Row 1
      headerRow1.getCell(1).fill = monthHeaderFill;
      headerRow1.getCell(1).font = { bold: true, size: 11, color: { argb: "FF000000" } };
      headerRow1.getCell(1).alignment = { vertical: "middle", horizontal: "center" };
      headerRow1.getCell(1).border = thickRightBorder;

      let colIdx = 2;
      monthsToExport.forEach(() => {
        worksheet.mergeCells(headerRow1.number, colIdx, headerRow1.number, colIdx + 2);
        for (let c = colIdx; c <= colIdx + 2; c++) {
          const cell = headerRow1.getCell(c);
          cell.fill = monthHeaderFill;
          cell.font = { bold: true, size: 11, color: { argb: "FF000000" } };
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.border = c === colIdx + 2 ? thickRightBorder : thinBorder;
        }
        colIdx += 3;
      });

      // Row 2: Sub-headers ("DATE", "LOCAL", "IMPORT", "TOTAL" ...)
      const row2Values: string[] = ["DATE"];
      monthsToExport.forEach(() => {
        row2Values.push("LOCAL", "IMPORT", "TOTAL");
      });
      const headerRow2 = worksheet.addRow(row2Values);
      headerRow2.height = 22;

      // Style Row 2
      headerRow2.eachCell({ includeEmpty: true }, (cell, cIdx) => {
        cell.fill = cIdx === 1 ? monthHeaderFill : dateSubHeaderFill;
        cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        const isMonthEndCol = (cIdx - 1) % 3 === 0;
        cell.border = isMonthEndCol ? thickRightBorder : thinBorder;
      });

      // Add Data Rows (Days 1 to 31)
      data.forEach((row) => {
        const rowVals: any[] = [row.date];
        monthsToExport.forEach((m) => {
          const item = row[m.key];
          rowVals.push(
            item?.local !== null && item?.local !== undefined ? item.local : "-",
            item?.import !== null && item?.import !== undefined ? item.import : "-",
            item?.total !== null && item?.total !== undefined ? item.total : "-",
          );
        });

        const dataRow = worksheet.addRow(rowVals);
        dataRow.height = 18;

        dataRow.eachCell({ includeEmpty: true }, (cell, cIdx) => {
          if (cIdx === 1) {
            cell.fill = monthHeaderFill;
            cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.border = thickRightBorder;
          } else {
            cell.font = { size: 10, color: { argb: "FF000000" } };
            cell.alignment = { vertical: "middle", horizontal: "right" };
            const isMonthEndCol = (cIdx - 1) % 3 === 0;
            cell.border = isMonthEndCol ? thickRightBorder : thinBorder;

            if (typeof cell.value === "number") {
              cell.numFmt = "0.00";
            }
          }
        });
      });

      // Summary Row 1: "1 to 31"
      if (summaryRow) {
        const sumVals: any[] = ["1 to 31"];
        monthsToExport.forEach((m) => {
          const item = summaryRow[m.key];
          sumVals.push(
            item?.local !== null && item?.local !== undefined ? item.local : "-",
            item?.import !== null && item?.import !== undefined ? item.import : "-",
            item?.total !== null && item?.total !== undefined ? item.total : "-",
          );
        });

        const sumRowNode = worksheet.addRow(sumVals);
        sumRowNode.height = 22;

        sumRowNode.eachCell({ includeEmpty: true }, (cell, cIdx) => {
          cell.fill = summaryYellowFill;
          cell.font = { bold: true, size: 11, color: { argb: "FF000000" } };
          if (cIdx === 1) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.border = thickRightBorder;
          } else {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            const isMonthEndCol = (cIdx - 1) % 3 === 0;
            cell.border = isMonthEndCol ? thickRightBorder : thinBorder;
            if (typeof cell.value === "number") {
              cell.numFmt = "0.00";
            }
          }
        });
      }

      // Summary Row 2: "MTD MGN%" on the latest month (matching screenshot bottom right)
      const lastMonthColStart = 1 + (monthsToExport.length - 1) * 3 + 1;
      const lastMonthColEnd = lastMonthColStart + 2;
      const mtdRowVals: any[] = new Array(1 + monthsToExport.length * 3).fill("");
      mtdRowVals[lastMonthColStart - 1] = "MTD MGN%";

      const mtdRow = worksheet.addRow(mtdRowVals);
      mtdRow.height = 20;

      worksheet.mergeCells(
        mtdRow.number,
        lastMonthColStart,
        mtdRow.number,
        lastMonthColEnd,
      );

      for (let c = lastMonthColStart; c <= lastMonthColEnd; c++) {
        const cell = mtdRow.getCell(c);
        cell.fill = summaryYellowFill;
        cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.border = thinBorder;
      }

      // Column Widths
      worksheet.getColumn(1).width = 10;
      for (let c = 2; c <= 1 + monthsToExport.length * 3; c++) {
        worksheet.getColumn(c).width = 11;
      }

      // Generate buffer and trigger download
      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `DAILY MARGIN REPORT_${new Date().toISOString().split("T")[0]}.xlsx`;
      anchor.click();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("Failed to export Daily Margin Report to Excel:", err);
    }
  }, [data, monthsList, summaryRow]);

  return {
    data,
    pinnedBottomRowData,
    monthsList,
    summaryMetrics,
    isLoading,
    error: error ? (error as Error).message : null,
    refreshData,
    exportToExcel,
    localFilters,
  };
}
