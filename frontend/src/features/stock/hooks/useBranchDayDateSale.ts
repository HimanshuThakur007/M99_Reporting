import { useState, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { getDayWiseStoreSale } from "../../targetAchievement/api/targetAchievementApi";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import { getDefaultLast7DaysRange } from "./useDayWiseStockSale";
import { triggerExcelExport } from "../../../utils/exportHelper";

export function useBranchDayDateSale() {
  const defaultRange = useMemo(() => getDefaultLast7DaysRange(), []);
  const localFilters = useLocalReportFilters({
    startDate: defaultRange.startDate,
    endDate: defaultRange.endDate,
  });
  const { applied } = localFilters;
  const [rowLimit, setRowLimit] = useState<number>(500);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const branchValues = useMemo(
    () => applied.branches.map((b) => b.value),
    [applied.branches]
  );
  const deptValues = useMemo(
    () => applied.departments.map((d) => String(d.value)),
    [applied.departments]
  );
  const catValues = useMemo(
    () => applied.categories.map((c) => String(c.value)),
    [applied.categories]
  );
  const subcatValues = useMemo(
    () => (applied.subcategories || []).map((s) => String(s.value)),
    [applied.subcategories]
  );

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: [
      "branchDayDateSale",
      applied.startDate,
      applied.endDate,
      branchValues.join(","),
      deptValues.join(","),
      catValues.join(","),
      subcatValues.join(","),
    ],
    queryFn: async () => {
      const json = await getDayWiseStoreSale({
        startDate: applied.startDate || undefined,
        endDate: applied.endDate || undefined,
        branches: branchValues,
        departments: deptValues,
        categories: catValues,
        subcategories: subcatValues,
      } as any);
      if (!json.success) {
        throw new Error(
          json.message || "Failed to load Branch Wise Day & Date Sale report."
        );
      }
      return json;
    },
    placeholderData: (prev) => prev,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const days = useMemo(() => data?.days || [], [data?.days]);

  const rowData = useMemo(() => {
    const rawRows = (data?.data || []).slice(0, rowLimit);
    return rawRows.map((row: any, idx: number) => {
      const flatRow: Record<string, any> = {
        srNo: row.srNo || idx + 1,
        branchCode: row.branchCode,
        storeName: row.storeName,
        region: row.region || "",
        totalSale: Number(row.totalSale || 0),
        sales: row.sales || {},
      };
      days.forEach((day: any) => {
        flatRow[`day_${day.dateStr}`] =
          row.sales?.[day.dateStr] !== undefined
            ? Number(row.sales[day.dateStr])
            : 0;
      });
      return flatRow;
    });
  }, [data?.data, days, rowLimit]);

  const summaryMetrics = useMemo(() => {
    let totalSale = 0;
    let totalWeekendSale = 0;
    const weekendDates = new Set<string>(
      days.filter((d: any) => d.isWeekend).map((d: any) => String(d.dateStr))
    );

    rowData.forEach((row: any) => {
      totalSale += Number(row.totalSale || 0);
      weekendDates.forEach((dateStr) => {
        totalWeekendSale += Number(row.sales?.[dateStr] || 0);
      });
    });

    return {
      totalBranches: rowData.length,
      totalRecords: (data?.data || []).length,
      totalSale,
      totalWeekendSale,
      totalDays: days.length,
    };
  }, [rowData, days, data?.data]);

  const refreshData = useCallback(() => {
    refetch();
  }, [refetch]);

  const exportToExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const startDate = applied.startDate || data?.startDate || "";
      const endDate = applied.endDate || data?.endDate || "";
      await triggerExcelExport(
        "branch-day-date-sale",
        {
          startDate,
          endDate,
          selectedBranches: applied.branches,
          selectedDepartments: applied.departments,
          selectedCategories: applied.categories,
          selectedSubCategories: applied.subcategories || [],
          monthYear: data?.monthYear || "",
        },
        `BRANCH WISE DAY & DATE WISE SALE REPORT_${startDate || "report"}_${endDate || ""}_${Date.now()}.xlsx`
      );
    } catch (err: any) {
      console.error("[useBranchDayDateSale] Export to Excel failed:", err);
      alert(err?.message || "Failed to export Excel spreadsheet");
    } finally {
      setIsExporting(false);
    }
  }, [
    applied.startDate,
    applied.endDate,
    applied.branches,
    applied.departments,
    applied.categories,
    applied.subcategories,
    data?.startDate,
    data?.endDate,
    data?.monthYear,
  ]);

  return {
    rowData,
    days,
    summaryMetrics,
    isLoading: isFetching,
    isExporting,
    errorMessage: error instanceof Error ? error.message : "",
    rowLimit,
    setRowLimit,
    refreshData,
    exportToExcel,
    localFilters,
  };
}
