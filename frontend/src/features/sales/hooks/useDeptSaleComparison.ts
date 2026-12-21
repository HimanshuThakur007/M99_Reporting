import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { formatActiveFiltersSummary } from "../../../utils/excelActiveFilters";
import { useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type ExcelJS from "exceljs";
import { api } from "../../../services/api";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import type {
  DeptSaleAvailableMonth,
  DeptSaleComparisonApiData,
  DeptSaleComparisonRow,
  DeptSaleComparisonSummary,
  DeptSalePeriod,
} from "../types/deptSaleComparison.types";

interface DeptSaleComparisonApiResponse {
  success: boolean;
  data: DeptSaleComparisonApiData;
}

export function useDeptSaleComparison() {
  const queryClient = useQueryClient();
  const localFilters = useLocalReportFilters({
    month: "ALL",
    yearsLimit: "ALL",
  });
  const { applied } = localFilters;

  const selectedMonthNo =
    applied.month && applied.month !== "ALL" ? Number(applied.month) : undefined;
  const selectedYears =
    applied.yearsLimit && applied.yearsLimit !== "ALL"
      ? Number(applied.yearsLimit)
      : undefined;

  const queryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedMonthNo) params.append("month", String(selectedMonthNo));
    if (selectedYears) params.append("years", String(selectedYears));
    applied.branches.forEach((b) => params.append("branches", String(b.value)));
    applied.departments.forEach((d) =>
      params.append("departments", String(d.value)),
    );
    (applied.sourcing || []).forEach((s) =>
      params.append("sourcing", String(s.value)),
    );
    return params;
  }, [
    selectedMonthNo,
    selectedYears,
    applied.branches,
    applied.departments,
    applied.sourcing,
  ]);

  const { data: queryRes, isFetching: isLoading } = useQuery({
    queryKey: [
      "dept-sale-comparison",
      selectedMonthNo ?? "auto",
      selectedYears ?? "all",
      applied.branches.map((b) => b.value),
      applied.departments.map((d) => d.value),
      (applied.sourcing || []).map((s) => s.value),
    ],
    queryFn: () =>
      api.get<DeptSaleComparisonApiResponse>(
        "/reports/sales/dept-comparison",
        queryParams,
      ),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const apiData = queryRes?.data;
  const data: DeptSaleComparisonRow[] = apiData?.rows || [];
  const periods: DeptSalePeriod[] = apiData?.periods || [];
  const availableMonths: DeptSaleAvailableMonth[] =
    apiData?.availableMonths || [];
  const activeMonth = apiData?.selectedMonth || {
    monthNo: selectedMonthNo ?? 1,
    monthName: "January",
  };
  const summary: DeptSaleComparisonSummary | null = apiData?.summary || null;

  const pinnedBottomRowData = useMemo(() => {
    if (!apiData?.totalRow || data.length === 0) return [];
    return [apiData.totalRow];
  }, [apiData?.totalRow, data.length]);

  const refreshData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["dept-sale-comparison"] });
  }, [queryClient]);

  const exportToExcel = useCallback(async () => {
    if (periods.length === 0 || data.length === 0) return;

    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Dept Wise Sale Comparison", {
        views: [{ showGridLines: true }],
      });

      const yellowHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFF00" },
      };

      const blueHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF44B3E1" },
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const totalCols = 2 + periods.length;

      // Row 1: Banner
      worksheet.mergeCells(1, 1, 1, totalCols);
      const bannerCell = worksheet.getCell(1, 1);
      const filterSummary = formatActiveFiltersSummary([
        { label: "Month", value: activeMonth.monthName },
        { label: "Years", value: applied.yearsLimit },
        { label: "Branches", value: applied.branches },
        { label: "Departments", value: applied.departments },
        { label: "Sourcing", value: applied.sourcing },
      ]);
      bannerCell.value = `Same Month Last Year vs Current Year Month (${activeMonth.monthName}) Department wise Sale Comparison  |  ${filterSummary}`;
      bannerCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF7C7AC" },
      };
      bannerCell.font = { bold: true, size: 11, color: { argb: "FF000000" } };
      bannerCell.alignment = { vertical: "middle", horizontal: "center" };
      for (let c = 1; c <= totalCols; c++) {
        worksheet.getCell(1, c).border = thinBorder;
      }
      worksheet.getRow(1).height = 24;

      // Row 2: Store Counts ("NO OF STORE", "", storeCount1, storeCount2, ...)
      worksheet.mergeCells(2, 1, 2, 2);
      const r2NoStore = worksheet.getCell(2, 1);
      r2NoStore.value = "NO OF STORE";
      r2NoStore.fill = yellowHeaderFill;
      r2NoStore.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
      r2NoStore.alignment = { vertical: "middle", horizontal: "center" };
      r2NoStore.border = thinBorder;
      worksheet.getCell(2, 2).border = thinBorder;

      periods.forEach((p, idx) => {
        const cell = worksheet.getCell(2, 3 + idx);
        cell.value = p.storeCount;
        cell.fill = yellowHeaderFill;
        cell.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.border = thinBorder;
      });
      worksheet.getRow(2).height = 20;

      // Row 3: Column Headers
      const headerRow = worksheet.addRow([
        "DEPARTMENT",
        "LOCAL/IMPORT",
        ...periods.map((p) => p.label),
      ]);
      headerRow.height = 22;
      headerRow.eachCell((cell) => {
        cell.fill = blueHeaderFill;
        cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.border = thinBorder;
      });

      // Data Rows
      data.forEach((row) => {
        const excelRow = worksheet.addRow([
          row.department,
          row.localImport,
          ...periods.map((p) => row.values[p.key] ?? 0),
        ]);
        excelRow.height = 19;
        excelRow.eachCell((cell, colNumber) => {
          cell.font = {
            size: 10,
            bold: colNumber === 1,
            color: { argb: "FF000000" },
          };
          cell.border = thinBorder;
          if (colNumber >= 3) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0.00";
          } else if (colNumber === 2) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      // Total Row
      if (apiData?.totalRow) {
        const totalRow = worksheet.addRow([
          "TOTAL",
          "",
          ...periods.map((p) => apiData.totalRow.values[p.key] ?? 0),
        ]);
        totalRow.height = 22;
        totalRow.eachCell((cell, colNumber) => {
          cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
          cell.border = {
            top: { style: "medium", color: { argb: "FF000000" } },
            left: { style: "thin", color: { argb: "FF000000" } },
            bottom: { style: "double", color: { argb: "FF000000" } },
            right: { style: "thin", color: { argb: "FF000000" } },
          };
          if (colNumber >= 3) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0.00";
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      }

      worksheet.getColumn(1).width = 28;
      worksheet.getColumn(2).width = 16;
      periods.forEach((_, idx) => {
        worksheet.getColumn(3 + idx).width = 18;
      });

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Dept_Wise_Sale_Comparison_${activeMonth.monthName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export Dept Sale Comparison to Excel:", err);
    }
  }, [periods, data, activeMonth.monthName, apiData?.totalRow]);

  return {
    data,
    periods,
    availableMonths,
    activeMonth,
    summary,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
    localFilters,
  };
}
