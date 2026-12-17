import { useState, useCallback, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getDayWiseStoreSale,
  getStoreBranches,
  syncDayWiseStoreSale,
} from "../api/targetAchievementApi";
import { getDefaultDatesForMonth } from "./useStoreTargets";

export const useDayWiseStoreSaleSummary = (active: boolean) => {
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [selectedStartDate, setSelectedStartDate] = useState<string>("");
  const [selectedEndDate, setSelectedEndDate] = useState<string>("");
  const [selectedBranches, setSelectedBranches] = useState<Array<string | number>>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [branches, setBranches] = useState<
    Array<{ branchCode: number; branchName: string; region: string }>
  >([]);

  const [hideZeroTargets, setHideZeroTargets] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    let isMounted = true;
    getStoreBranches()
      .then((res) => {
        if (isMounted && res.success && res.branches) {
          setBranches(res.branches);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: [
      "dayWiseStoreSale",
      selectedMonth,
      selectedStartDate,
      selectedEndDate,
      selectedBranches.join(","),
      selectedRegions.join(","),
    ],
    queryFn: async () => {
      const json = await getDayWiseStoreSale({
        monthYear: selectedMonth,
        startDate: selectedStartDate || undefined,
        endDate: selectedEndDate || undefined,
        branches: selectedBranches,
        regions: selectedRegions,
      });
      if (!json.success) {
        throw new Error(
          json.message || "Failed to load Day Wise Store sale data."
        );
      }
      return json;
    },
    enabled: active,
    placeholderData: (prev) => prev,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Sync resolved monthYear, startDate, endDate from backend on initial load
  useEffect(() => {
    if (data?.monthYear && !selectedMonth) {
      setSelectedMonth(data.monthYear);
    }
    if (data?.startDate && !selectedStartDate) {
      setSelectedStartDate(data.startDate);
    }
    if (data?.endDate && !selectedEndDate) {
      setSelectedEndDate(data.endDate);
    }
  }, [data?.monthYear, data?.startDate, data?.endDate, selectedMonth, selectedStartDate, selectedEndDate]);

  const handleSyncFromLogic = useCallback(async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await syncDayWiseStoreSale({ monthYear: selectedMonth });
      if (res.success) {
        setSyncFeedback({
          type: "success",
          message: `Synced ${res.count} stores from Logic ERP for ${res.monthYear}!`,
        });
        await refetch();
      } else {
        setSyncFeedback({
          type: "error",
          message: res.message || "Failed to sync day-wise store sales.",
        });
      }
    } catch (err: any) {
      setSyncFeedback({
        type: "error",
        message: err.message || "Error syncing day-wise store sales from Logic ERP.",
      });
    } finally {
      setIsSyncing(false);
    }
  }, [selectedMonth, refetch]);

  const rawRowData: any[] = data?.data || [];
  const rowData = useMemo(() => {
    if (hideZeroTargets) {
      return rawRowData.filter((r) => Number(r.target || 0) > 0);
    }
    return rawRowData;
  }, [rawRowData, hideZeroTargets]);

  const days: any[] = data?.days || [];
  const availableMonths: string[] = data?.availableMonths || ["2026-10"];
  const availableRegions: string[] = data?.availableRegions || [];
  const targetDays: number = data?.targetDays || getDefaultDatesForMonth(selectedMonth).startDate.length;
  const errorMessage = error ? error.message : "";

  return {
    rowData,
    rawRowData,
    hideZeroTargets,
    setHideZeroTargets,
    days,
    targetDays,
    availableMonths,
    availableRegions,
    branches,
    selectedMonth,
    setSelectedMonth,
    selectedStartDate,
    setSelectedStartDate,
    selectedEndDate,
    setSelectedEndDate,
    selectedBranches,
    setSelectedBranches,
    selectedRegions,
    setSelectedRegions,
    isLoadingGrid: isFetching || isSyncing,
    isSyncing,
    syncFeedback,
    syncFromLogic: handleSyncFromLogic,
    errorMessage,
    fetchDayWiseStoreSaleSummaryData: refetch,
  };
};
