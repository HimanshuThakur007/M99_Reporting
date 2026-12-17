import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import { getTargetAchievement, updateTargetConfig } from "../api/targetAchievementApi";

export const useTargetAchievementSummary = (active: boolean) => {
  const queryClient = useQueryClient();
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().substring(0, 7)
  );

  const localFilters = useLocalReportFilters();
  const { applied } = localFilters;

  const queryKey = [
    "targetAchievement",
    selectedMonth,
    applied,
  ];

  // Fetch target achievement reports
  const { data, isFetching, error, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      const json = await getTargetAchievement(selectedMonth, {
        selectedBranches: applied.branches,
        selectedCategories: applied.categories,
        selectedSubCategories: [],
        selectedDepartments: applied.departments,
        startDate: applied.startDate,
        endDate: applied.endDate,
      });
      if (!json.success) {
        throw new Error(json.message || "Failed to load target configuration.");
      }
      return json;
    },
    enabled: active,
    placeholderData: (prev) => prev,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Mutation to save/update target configuration
  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      return updateTargetConfig(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["targetAchievement"] });
      refetch();
    },
  });

  const fetchTargetAchievementSummaryData = useCallback(() => {
    refetch();
  }, [refetch]);

  const saveTargetConfig = async (payload: any) => {
    try {
      const res = await saveMutation.mutateAsync(payload);
      return { success: true, res };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  };

  const rowData: any[] = data?.departmentTargets || [];

  // Summary configuration calculated from backend response
  const summaryData = {
    totalTarget: data?.totalTarget || 0,
    toBeAchiveInVal: data?.toBeAchiveInVal || 0,
    toBeAchiveInPercent: data?.toBeAchiveInPercent || 0,
    ttlQty: data?.totalQty || 0,
    ttlValue: data?.totalValue || 0,
    achievePercent: data?.achievePercent || 0,
    projectedSaleMonthEnd: data?.projectedSaleMonthEnd || 0,
    tgtAchInEnd: data?.tgtAchInEnd || 0,
    gapVsTarget: data?.gapVsTarget || 0,
    mtdAvg: data?.mtdAvg || 0,
    requiredPerDayAvg: data?.requiredPerDayAvg || 0,
  };

  const targetConfig = data?.targetConfig || {
    date: new Date().toISOString().split("T")[0],
    totalTarget: 309600000,
    totalDays: 31,
    noOfDaysGone: 6,
    daysLeft: 25,
    projectedSaleMonthEnd: 0,
    tgtAchInEnd: 0,
  };

  const errorMessage = error ? error.message : "";

  return {
    rowData,
    targetConfig,
    summaryData,
    selectedMonth,
    setSelectedMonth,
    isLoadingGrid: isFetching,
    isSavingConfig: saveMutation.isPending,
    errorMessage,
    fetchTargetAchievementSummaryData,
    saveTargetConfig,
  };
};
