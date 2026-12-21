import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { saveAs } from "file-saver";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import {
  fetchDailyImportLocalSaleContReport,
  type DailyImportLocalSaleContFilterParams,
} from "../services/dailyImportLocalSaleCont.api";
import type {
  DailyImportLocalSaleContRow,
  DailyImportLocalSaleContMetrics,
  DailyImportLocalMonthConfig,
  MonthGrandTotal,
} from "../types/dailyImportLocalSaleCont.types";

const DEFAULT_METRICS: DailyImportLocalSaleContMetrics = {
  totalSaleAllMonths: 0,
  totalLocalSaleAllMonths: 0,
  totalImportSaleAllMonths: 0,
  overallLocalCont: 0,
  overallImportCont: 0,
  activeMonthsCount: 0,
  peakDayDate: "-",
  peakDaySale: 0,
};

export const useDailyImportLocalSaleCont = () => {
  const queryClient = useQueryClient();

  // Default 90-day date range ending yesterday
  const defaultRange = useMemo(() => {
    const yesterday = subDays(new Date(), 1);
    const start = subDays(yesterday, 89);
    return {
      startDate: format(start, "yyyy-MM-dd"),
      endDate: format(yesterday, "yyyy-MM-dd"),
    };
  }, []);

  const localFilters = useLocalReportFilters(defaultRange);
  const { applied } = localFilters;

  const [searchQuery, setSearchQuery] = useState<string>("");

  const apiFilterParams = useMemo<DailyImportLocalSaleContFilterParams>(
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
    queryKey: ["daily-import-local-sale-cont", apiFilterParams],
    queryFn: () => fetchDailyImportLocalSaleContReport(apiFilterParams),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const monthsList: DailyImportLocalMonthConfig[] = queryRes?.data?.months || [];
  const grandTotals: Record<string, MonthGrandTotal> = queryRes?.data?.grandTotals || {};
  const rawRows: DailyImportLocalSaleContRow[] = queryRes?.data?.rows || [];
  const pinnedBottomRow: DailyImportLocalSaleContRow | null = queryRes?.data?.pinnedBottomRow || null;
  const summaryMetrics: DailyImportLocalSaleContMetrics = queryRes?.data?.summaryMetrics || DEFAULT_METRICS;

  // Filtered rows by date search
  const rowData: DailyImportLocalSaleContRow[] = useMemo(() => {
    if (!searchQuery.trim()) {
      return rawRows;
    }
    const q = searchQuery.toLowerCase().trim();
    return rawRows.filter((row) => {
      if (String(row.dayNumber).includes(q)) return true;
      for (const m of monthsList) {
        const dStr = row[`${m.id}_date`];
        if (dStr && String(dStr).toLowerCase().includes(q)) return true;
      }
      return false;
    });
  }, [rawRows, searchQuery, monthsList]);

  // Pinned Grand Total row (displayed at the bottom of the grid)
  const pinnedBottomRowData: any[] = useMemo(() => {
    return pinnedBottomRow ? [pinnedBottomRow] : [];
  }, [pinnedBottomRow]);

  const refreshData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["daily-import-local-sale-cont"] });
  }, [queryClient]);

  // Professional Excel Export matching the user's spreadsheet screenshot with dynamic real data
  const exportToExcel = useCallback(async () => {
    if (monthsList.length === 0 || rawRows.length === 0) return;

    const { default: ExcelJS } = await import("exceljs");


    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Antigravity ERP";
    const worksheet = workbook.addWorksheet("Daily Import-Local Cont%", {
      views: [{ showGridLines: true, state: "frozen", ySplit: 3 }],
    });

    const monthsToExport = monthsList;

    // Row 1: Orange Month Group Headers
    monthsToExport.forEach((m, mIdx) => {
      const fromCol = mIdx * 6 + 1;
      const toCol = fromCol + 5;
      worksheet.mergeCells(1, fromCol, 1, toCol);
      const cell = worksheet.getCell(1, fromCol);
      cell.value = m.label;
      cell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE26B00" }, // Vivid Orange
      };
      for (let c = fromCol; c <= toCol; c++) {
        const cCell = worksheet.getCell(1, c);
        cCell.border = {
          top: { style: "medium", color: { argb: "FF000000" } },
          bottom: { style: "medium", color: { argb: "FF000000" } },
          left: { style: c === fromCol ? "medium" : "thin", color: { argb: "FF000000" } },
          right: { style: c === toCol ? "medium" : "thin", color: { argb: "FF000000" } },
        };
      }
    });

    // Row 2: Dark Blue Grand Total Row
    worksheet.getRow(2).height = 24;
    monthsToExport.forEach((m, mIdx) => {
      const g = grandTotals[m.label] || {
        totalSale: 0,
        localSale: 0,
        importSale: 0,
        localCont: 0,
        importCont: 0,
      };
      const vals = [
        "Grand Total",
        g.totalSale,
        g.localSale,
        g.importSale,
        g.localCont / 100,
        g.importCont / 100,
      ];
      vals.forEach((v, idx) => {
        const colNum = mIdx * 6 + 1 + idx;
        const cell = worksheet.getCell(2, colNum);
        cell.value = v;
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF1F4E78" }, // Deep Navy Blue
        };
        if (idx === 0) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else if (idx >= 1 && idx <= 3) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
        } else {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "0.00%";
        }
        cell.border = {
          top: { style: "medium", color: { argb: "FF000000" } },
          bottom: { style: "medium", color: { argb: "FF000000" } },
          left: { style: idx === 0 ? "medium" : "thin", color: { argb: "FF595959" } },
          right: { style: idx === 5 ? "medium" : "thin", color: { argb: "FF595959" } },
        };
      });
    });

    // Row 3: Light Peach Column Names
    worksheet.getRow(3).height = 24;
    monthsToExport.forEach((_m, mIdx) => {
      const colHeaders = [
        "Date",
        "Total Sale",
        "Local Sale",
        "Import Sale",
        "Local Cont %",
        "Import Cont %",
      ];
      colHeaders.forEach((h, idx) => {
        const colNum = mIdx * 6 + 1 + idx;
        const cell = worksheet.getCell(3, colNum);
        cell.value = h;
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF000000" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: idx === 0 ? "center" : "right",
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8CBAD" }, // Soft Peach
        };
        cell.border = {
          top: { style: "medium", color: { argb: "FF000000" } },
          bottom: { style: "medium", color: { argb: "FF000000" } },
          left: { style: idx === 0 ? "medium" : "thin", color: { argb: "FF8C8C8C" } },
          right: { style: idx === 5 ? "medium" : "thin", color: { argb: "FF8C8C8C" } },
        };
      });
    });

    // Data Rows (Days 1 to 31)
    rawRows.forEach((row, rIdx) => {
      const rowNum = 4 + rIdx;
      worksheet.getRow(rowNum).height = 20;

      monthsToExport.forEach((m, mIdx) => {
        const prefix = m.id;
        const dateVal = row[`${prefix}_date`];
        const tot = row[`${prefix}_totalSale`];
        const loc = row[`${prefix}_localSale`];
        const imp = row[`${prefix}_importSale`];
        const locC = row[`${prefix}_localCont`];
        const impC = row[`${prefix}_importCont`];

        const isHyphen = dateVal === "-";

        const cells = [
          { val: dateVal, fmt: "@", align: "center" },
          { val: isHyphen ? "-" : tot, fmt: isHyphen ? "@" : "#,##0", align: isHyphen ? "center" : "right" },
          { val: isHyphen ? "-" : loc, fmt: isHyphen ? "@" : "#,##0", align: isHyphen ? "center" : "right" },
          { val: isHyphen ? "-" : imp, fmt: isHyphen ? "@" : "#,##0", align: isHyphen ? "center" : "right" },
          { val: isHyphen ? "-" : locC != null ? locC / 100 : null, fmt: isHyphen ? "@" : "0.00%", align: isHyphen ? "center" : "right" },
          { val: isHyphen ? "-" : impC != null ? impC / 100 : null, fmt: isHyphen ? "@" : "0.00%", align: isHyphen ? "center" : "right" },
        ];

        cells.forEach((cObj, idx) => {
          const colNum = mIdx * 6 + 1 + idx;
          const cell = worksheet.getCell(rowNum, colNum);
          cell.value = cObj.val;
          cell.font = { name: "Arial", size: 9, bold: idx === 0 };
          cell.alignment = { vertical: "middle", horizontal: cObj.align as any };
          if (cObj.fmt !== "@") cell.numFmt = cObj.fmt;

          cell.border = {
            top: { style: "thin", color: { argb: "FFD9D9D9" } },
            bottom: { style: "thin", color: { argb: "FFD9D9D9" } },
            left: { style: idx === 0 ? "medium" : "thin", color: { argb: "FFD9D9D9" } },
            right: { style: idx === 5 ? "medium" : "thin", color: { argb: "FFD9D9D9" } },
          };
        });
      });
    });

    // Column widths
    const totalCols = monthsToExport.length * 6;
    for (let c = 1; c <= totalCols; c++) {
      const colInGroup = (c - 1) % 6;
      if (colInGroup === 0) worksheet.getColumn(c).width = 12; // Date
      else if (colInGroup === 1) worksheet.getColumn(c).width = 14; // Total Sale
      else if (colInGroup === 2) worksheet.getColumn(c).width = 14; // Local Sale
      else if (colInGroup === 3) worksheet.getColumn(c).width = 13; // Import Sale
      else worksheet.getColumn(c).width = 13; // Cont %
    }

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
      { label: "Search", value: searchQuery },
    ]);
    addActiveFiltersRow(worksheet, filterSummary, totalCols);

    stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, `DAILY IMPORT - LOCAL SALE CONT%_${new Date().toISOString().split("T")[0]}.xlsx`);
  }, [monthsList, rawRows, grandTotals]);

  return {
    searchQuery,
    setSearchQuery,
    rowData,
    pinnedBottomRowData,
    summaryMetrics,
    monthsList,
    isLoading,
    error: error ? (error as Error).message : null,
    refreshData,
    exportToExcel,
    localFilters,
    minDate: defaultRange.startDate,
    maxDate: defaultRange.endDate,
  };
};
