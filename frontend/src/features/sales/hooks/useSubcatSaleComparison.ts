import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type ExcelJS from "exceljs";
import { api } from "../../../services/api";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import type {
  SubcatSaleAvailableMonth,
  SubcatSaleComparisonApiData,
  SubcatSaleComparisonRow,
  SubcatSaleComparisonSummary,
  SubcatSalePeriod,
} from "../types/subcatSaleComparison.types";

interface SubcatSaleComparisonApiResponse {
  success: boolean;
  data: SubcatSaleComparisonApiData;
}

export function useSubcatSaleComparison() {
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
    applied.categories.forEach((c) =>
      params.append("categories", String(c.value)),
    );
    (applied.subcategories || []).forEach((s) =>
      params.append("subcategories", String(s.value)),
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
    applied.categories,
    applied.subcategories,
    applied.sourcing,
  ]);

  const { data: queryRes, isFetching: isLoading } = useQuery({
    queryKey: [
      "subcat-sale-comparison",
      selectedMonthNo ?? "auto",
      selectedYears ?? "all",
      applied.branches.map((b) => b.value),
      applied.departments.map((d) => d.value),
      applied.categories.map((c) => c.value),
      (applied.subcategories || []).map((s) => s.value),
      (applied.sourcing || []).map((s) => s.value),
    ],
    queryFn: () =>
      api.get<SubcatSaleComparisonApiResponse>(
        "/reports/sales/subcat-comparison",
        queryParams,
      ),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const apiData = queryRes?.data;
  const data: SubcatSaleComparisonRow[] = apiData?.rows || [];
  const periods: SubcatSalePeriod[] = apiData?.periods || [];
  const availableMonths: SubcatSaleAvailableMonth[] =
    apiData?.availableMonths || [];
  const activeMonth = apiData?.selectedMonth || {
    monthNo: selectedMonthNo ?? 12,
    monthName: "December",
  };
  const summary: SubcatSaleComparisonSummary | null = apiData?.summary || null;

  const pinnedBottomRowData = useMemo(() => {
    if (!apiData?.totalRow || data.length === 0) return [];
    return [apiData.totalRow];
  }, [apiData?.totalRow, data.length]);

  const refreshData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["subcat-sale-comparison"] });
  }, [queryClient]);

  const exportToExcel = useCallback(async () => {
    if (periods.length === 0 || data.length === 0) return;

    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("SubCat Wise Sale Comparison", {
        views: [{ showGridLines: true }],
      });

      const yellowHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFF00" },
      };

      const charcoalHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF3B3B3B" },
      };

      const cyanHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF44B3E1" },
      };

      const orangeHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF8A055" },
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      // Row 1: NO. OF STORE + store counts per period
      worksheet.mergeCells(1, 1, 1, 2);
      const r1Banner = worksheet.getCell(1, 1);
      r1Banner.value = `LOCAL/IMPORT- SUB-CATEGORY WISE (${activeMonth.monthName})`;
      r1Banner.fill = yellowHeaderFill;
      r1Banner.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
      r1Banner.alignment = { vertical: "middle", horizontal: "center" };
      r1Banner.border = thinBorder;
      worksheet.getCell(1, 2).border = thinBorder;

      worksheet.mergeCells(1, 3, 1, 4);
      const r1Store = worksheet.getCell(1, 3);
      r1Store.value = "NO. OF STORE";
      r1Store.fill = yellowHeaderFill;
      r1Store.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
      r1Store.alignment = { vertical: "middle", horizontal: "center" };
      r1Store.border = thinBorder;
      worksheet.getCell(1, 4).border = thinBorder;

      periods.forEach((p, idx) => {
        const c = worksheet.getCell(1, 5 + idx);
        c.value = p.storeCount;
        c.fill = yellowHeaderFill;
        c.font = { bold: true, size: 10, color: { argb: "FFFF0000" } };
        c.alignment = { vertical: "middle", horizontal: "center" };
        c.border = thinBorder;
      });
      worksheet.getRow(1).height = 22;

      // Row 2: TOTAL SALE + period totals
      worksheet.mergeCells(2, 3, 2, 4);
      const r2Total = worksheet.getCell(2, 3);
      r2Total.value = "TOTAL SALE";
      r2Total.fill = charcoalHeaderFill;
      r2Total.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      r2Total.alignment = { vertical: "middle", horizontal: "center" };
      r2Total.border = thinBorder;
      worksheet.getCell(2, 4).border = thinBorder;

      periods.forEach((p, idx) => {
        const c = worksheet.getCell(2, 5 + idx);
        c.value = p.totalSale;
        c.fill = charcoalHeaderFill;
        c.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
        c.alignment = { vertical: "middle", horizontal: "right" };
        c.numFmt = "#,##0.00";
        c.border = thinBorder;
      });
      worksheet.getRow(2).height = 22;

      // Row 3: Column Headers
      const headerRow = worksheet.addRow([
        "DEPARTMENT",
        "CATEGORY",
        "SUB CATEGORY",
        "LOCAL/IMPORT",
        ...periods.map((p) => p.label),
      ]);
      headerRow.height = 22;
      headerRow.eachCell((cell, colNumber) => {
        cell.fill = colNumber >= 5 ? orangeHeaderFill : cyanHeaderFill;
        cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber <= 2 ? "left" : "center",
        };
        cell.border = thinBorder;
      });

      // Data Rows
      data.forEach((row) => {
        const excelRow = worksheet.addRow([
          row.department,
          row.category,
          row.subCategory,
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
          if (colNumber >= 5) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0.00";
          } else if (colNumber === 4) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      // Total Row
      if (apiData?.totalRow) {
        const totalRow = worksheet.addRow([
          "TOTAL SALE",
          "",
          "",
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
          if (colNumber >= 5) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0.00";
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      }

      worksheet.getColumn(1).width = 22;
      worksheet.getColumn(2).width = 20;
      worksheet.getColumn(3).width = 24;
      worksheet.getColumn(4).width = 16;
      periods.forEach((_, idx) => {
        worksheet.getColumn(5 + idx).width = 18;
      });

      const filterSummary = formatActiveFiltersSummary([
        { label: "Month", value: activeMonth.monthName },
        { label: "Years", value: applied.yearsLimit },
        { label: "Branches", value: applied.branches },
        { label: "Departments", value: applied.departments },
        { label: "Categories", value: applied.categories },
        { label: "Subcategories", value: applied.subcategories },
        { label: "Sourcing", value: applied.sourcing },
      ]);
      addActiveFiltersRow(worksheet, filterSummary, 2 + periods.length);

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `SubCat_Wise_Sale_Comparison_${activeMonth.monthName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export SubCat Sale Comparison to Excel:", err);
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
