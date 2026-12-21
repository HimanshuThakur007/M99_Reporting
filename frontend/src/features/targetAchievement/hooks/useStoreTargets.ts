import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { formatActiveFiltersSummary } from "../../../utils/excelActiveFilters";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { saveAs } from "file-saver";
import {
  getStoreTargets,
  saveStoreTarget,
  deleteStoreTarget,
  getStoreBranches,
  uploadStoreTargets,
  syncStoreAchievements,
} from "../api/targetAchievementApi";
import type {
  StoreTargetRecord,
  StoreTargetSummary,
  StoreTargetSortField,
  SortDirection,
} from "../types/targetAchievement.types";

import { getDefaultDatesForMonth } from "../../../utils/dateRangeHelpers";

export { type StoreTargetSortField, type SortDirection, getDefaultDatesForMonth };

export const getDaysInMonth = (monthYearStr?: string): number => {
  if (!monthYearStr) return 31;
  const match = monthYearStr.match(/(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[a-z]*[-_\s]*(\d{4})?/i);
  if (match) {
    const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const mIdx = monthNames.indexOf(match[1].toUpperCase());
    const year = match[2] ? parseInt(match[2], 10) : new Date().getFullYear();
    if (mIdx !== -1) {
      return new Date(year, mIdx + 1, 0).getDate();
    }
  }
  const ymMatch = monthYearStr.match(/(\d{4})[-_](\d{2})/);
  if (ymMatch) {
    return new Date(parseInt(ymMatch[1], 10), parseInt(ymMatch[2], 10), 0).getDate();
  }
  return 31;
};

// Helper to determine the start of the report period (e.g. "1st OCT")
export const getPeriodStart = (periodName?: string, selectedMonth?: string): string => {
  if (periodName) {
    const parts = periodName.split("-");
    if (parts[0] && parts[0].trim()) {
      return parts[0].trim();
    }
  }
  if (selectedMonth) {
    const match = selectedMonth.match(/(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)/i);
    if (match) {
      return `1st ${match[1].toUpperCase()}`;
    }
  }
  return "1st OCT";
};

// Retrieve exact net achievement of that branch from Logic DB (or 0)
export const getStoreAchievement = (data: any): number => {
  if (!data) return 0;
  if (data.achievement !== undefined && data.achievement !== null) {
    return Number(data.achievement);
  }
  return 0;
};

export const useStoreTargets = (autoFetch = true) => {
  const [targets, setTargets] = useState<StoreTargetRecord[]>([]);
  const [summary, setSummary] = useState<StoreTargetSummary>({
    totalTarget: 0,
    totalStores: 0,
    targetDays: 31,
    periodName: "TARGET (OCT-2026)",
    avgTargetPerStore: 0,
  });
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [availableRegions, setAvailableRegions] = useState<string[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [selectedFinYear, setSelectedFinYear] = useState<string>("20262027");
  const [selectedStartDate, setSelectedStartDate] = useState<string>("");
  const [selectedEndDate, setSelectedEndDate] = useState<string>("");
  const [selectedBranches, setSelectedBranches] = useState<Array<string | number>>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [isSyncingAchievements, setIsSyncingAchievements] = useState<boolean>(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>("");
  const [hideZeroTargets, setHideZeroTargets] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sorting state (unified atomic state so toggling asc/desc on same column is 100% reliable)
  const [sortState, setSortState] = useState<{
    field: StoreTargetSortField;
    direction: SortDirection;
  }>({
    field: "srNo",
    direction: "asc",
  });

  const sortField = sortState.field;
  const sortDirection = sortState.direction;

  // Known branches for auto-suggest
  const [branches, setBranches] = useState<
    Array<{ branchCode: number; branchName: string; region: string }>
  >([]);

  const lastFetchedKeyRef = useRef<string>("");
  const isFetchingRef = useRef<boolean>(false);
  const hasAutoFetchedRef = useRef<boolean>(false);

  const selectedMonthRef = useRef(selectedMonth);
  selectedMonthRef.current = selectedMonth;

  const selectedFinYearRef = useRef(selectedFinYear);
  selectedFinYearRef.current = selectedFinYear;

  const selectedStartDateRef = useRef(selectedStartDate);
  selectedStartDateRef.current = selectedStartDate;

  const selectedEndDateRef = useRef(selectedEndDate);
  selectedEndDateRef.current = selectedEndDate;

  const selectedBranchesRef = useRef(selectedBranches);
  selectedBranchesRef.current = selectedBranches;

  const selectedRegionsRef = useRef(selectedRegions);
  selectedRegionsRef.current = selectedRegions;

  const searchTermRef = useRef(searchTerm);
  searchTermRef.current = searchTerm;

  useEffect(() => {
    let isMounted = true;
    getStoreBranches()
      .then((res) => {
        if (isMounted && res.success && res.branches) {
          setBranches(res.branches);
        }
      })
      .catch((err) => {
        console.warn("Could not pre-fetch branches:", err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const fetchTargetsData = useCallback(
    async (
      params?:
        | {
            month?: string;
            finYear?: string;
            startDate?: string;
            endDate?: string;
            branches?: Array<string | number>;
            regions?: string[];
            search?: string;
          }
        | string,
      force = false
    ) => {
      const monthToFetch =
        typeof params === "string"
          ? params
          : params?.month !== undefined
          ? params.month
          : selectedMonthRef.current;

      const fyToFetch =
        typeof params === "object" && params?.finYear !== undefined
          ? params.finYear
          : selectedFinYearRef.current;

      const startToFetch =
        typeof params === "object" && params?.startDate !== undefined
          ? params.startDate
          : selectedStartDateRef.current;

      const endToFetch =
        typeof params === "object" && params?.endDate !== undefined
          ? params.endDate
          : selectedEndDateRef.current;

      const branchesToFetch =
        typeof params === "object" && params?.branches !== undefined
          ? params.branches
          : selectedBranchesRef.current;

      const regionsToFetch =
        typeof params === "object" && params?.regions !== undefined
          ? params.regions
          : selectedRegionsRef.current;

      const searchToFetch =
        typeof params === "object" && params?.search !== undefined
          ? params.search
          : searchTermRef.current;

      const requestKey = `${monthToFetch || ""}|${fyToFetch || ""}|${startToFetch || ""}|${endToFetch || ""}|${branchesToFetch.join(",")}|${regionsToFetch.join(",")}|${searchToFetch || ""}`;

      // If filters have not changed and not a forced refresh, do not call API again
      if (!force && requestKey === lastFetchedKeyRef.current) {
        return;
      }

      if (!force && isFetchingRef.current) {
        return;
      }

      isFetchingRef.current = true;
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const res = await getStoreTargets(
          monthToFetch || undefined,
          searchToFetch || undefined,
          startToFetch || undefined,
          endToFetch || undefined,
          fyToFetch || undefined,
          branchesToFetch,
          regionsToFetch
        );

        if (res.success) {
          lastFetchedKeyRef.current = requestKey;
          setTargets(res.targets || []);
          setSummary(res.summary);
          setAvailableMonths(res.availableMonths || []);
          if (res.availableRegions) {
            setAvailableRegions(res.availableRegions);
          }
          if (res.monthYear) {
            setSelectedMonth(res.monthYear);
          }
          if (res.summary?.startDate && !selectedStartDateRef.current) {
            setSelectedStartDate(res.summary.startDate);
          }
          if (res.summary?.endDate && !selectedEndDateRef.current) {
            setSelectedEndDate(res.summary.endDate);
          }
          if (res.summary?.finYear && !selectedFinYearRef.current) {
            setSelectedFinYear(res.summary.finYear);
          }
        } else {
          setErrorMessage("Failed to retrieve store targets.");
        }
      } catch (err: any) {
        setErrorMessage(err.message || "Error fetching store targets.");
      } finally {
        isFetchingRef.current = false;
        setIsLoading(false);
      }
    },
    []
  );

  const handleSyncAchievements = useCallback(
    async (customOptions?: {
      monthYear?: string;
      startDate?: string;
      endDate?: string;
      finYear?: string;
    }) => {
      setIsSyncingAchievements(true);
      setSyncFeedback(null);
      try {
        const monthYear = customOptions?.monthYear || selectedMonthRef.current;
        const startDate = customOptions?.startDate || selectedStartDateRef.current;
        const endDate = customOptions?.endDate || selectedEndDateRef.current;
        const finYear = customOptions?.finYear || selectedFinYearRef.current;

        const res = await syncStoreAchievements({
          monthYear,
          startDate,
          endDate,
          finYear,
        });

        if (res.success) {
          setSyncFeedback({
            type: "success",
            message:
              res.message ||
              `Successfully updated ${res.count} store achievements from Logic ERP.`,
          });
          // Refresh targets list from internal DB with force = true
          await fetchTargetsData(
            {
              month: monthYear,
              startDate,
              endDate,
              finYear,
            },
            true
          );
        } else {
          setSyncFeedback({
            type: "error",
            message: res.message || "Failed to sync achievements from Logic ERP.",
          });
        }
      } catch (err: any) {
        setSyncFeedback({
          type: "error",
          message: err.message || "Error syncing achievements from Logic ERP.",
        });
      } finally {
        setIsSyncingAchievements(false);
      }
    },
    [fetchTargetsData]
  );

  useEffect(() => {
    if (autoFetch && !hasAutoFetchedRef.current) {
      hasAutoFetchedRef.current = true;
      fetchTargetsData(selectedMonthRef.current);
    }
  }, [autoFetch, fetchTargetsData]);

  const handleSort = useCallback((field: StoreTargetSortField) => {
    setSortState((prev) => {
      if (prev.field === field) {
        // Same column clicked: reliably toggle between asc and desc
        return {
          field,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      // New column clicked: default target to desc, all others to asc
      return {
        field,
        direction: field === "target" ? "desc" : "asc",
      };
    });
  }, []);

  const setSortField = useCallback((field: StoreTargetSortField | null) => {
    if (field) {
      setSortState((prev) => ({ ...prev, field }));
    }
  }, []);

  const setSortDirection = useCallback(
    (dirOrFn: SortDirection | ((prev: SortDirection) => SortDirection)) => {
      setSortState((prev) => ({
        ...prev,
        direction: typeof dirOrFn === "function" ? dirOrFn(prev.direction) : dirOrFn,
      }));
    },
    []
  );

  const handleSaveIndividual = useCallback(
    async (payload: {
      monthYear: string;
      periodName?: string;
      targetDays?: number;
      branchCode: number;
      storeName: string;
      region?: string;
      target: number;
      srNo?: number;
    }) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const res = await saveStoreTarget(payload);
        if (res.success) {
          await fetchTargetsData(payload.monthYear);
          return { success: true };
        }
        return { success: false, message: "Save unsuccessful" };
      } catch (err: any) {
        const msg = err.message || "Failed to save store target.";
        setErrorMessage(msg);
        return { success: false, message: msg };
      } finally {
        setIsLoading(false);
      }
    },
    [fetchTargetsData]
  );

  const handleDeleteTarget = useCallback(
    async (id: number) => {
      setIsLoading(true);
      try {
        const res = await deleteStoreTarget(id);
        if (res.success) {
          setTargets((prev) => prev.filter((t) => t.id !== id));
          await fetchTargetsData(selectedMonthRef.current);
          return { success: true };
        }
        return { success: false, message: "Delete unsuccessful" };
      } catch (err: any) {
        const msg = err.message || "Failed to delete target.";
        setErrorMessage(msg);
        return { success: false, message: msg };
      } finally {
        setIsLoading(false);
      }
    },
    [fetchTargetsData]
  );

  const handleBulkUpload = useCallback(
    async (
      file: File,
      overrideOptions?: {
        monthYear?: string;
        periodName?: string;
        targetDays?: number;
        sheetName?: string;
      },
      onProgress?: (percent: number) => void
    ) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const formData = new FormData();
        formData.append("file", file);
        if (overrideOptions?.monthYear) formData.append("monthYear", overrideOptions.monthYear);
        if (overrideOptions?.periodName) formData.append("periodName", overrideOptions.periodName);
        if (overrideOptions?.targetDays) formData.append("targetDays", String(overrideOptions.targetDays));
        if (overrideOptions?.sheetName) formData.append("sheetName", overrideOptions.sheetName);

        const res = await uploadStoreTargets(formData, onProgress);
        if (res.success) {
          setSelectedMonth(res.monthYear);
          await fetchTargetsData(res.monthYear);
          return {
            success: true,
            count: res.count,
            monthYear: res.monthYear,
            periodName: res.periodName,
            totalTarget: res.totalTarget,
          };
        }
        return { success: false, message: "Import unsuccessful" };
      } catch (err: any) {
        const msg = err.message || "Failed to upload store targets spreadsheet.";
        setErrorMessage(msg);
        return { success: false, message: msg };
      } finally {
        setIsLoading(false);
      }
    },
    [fetchTargetsData]
  );

  const handleDownloadTemplate = useCallback(async () => {
    const { default: ExcelJS } = await import("exceljs");

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Store Targets");
    const activeM = selectedMonthRef.current || "OCT-2026";
    const durationDays = summary.targetDays || getDaysInMonth(activeM);

    worksheet.mergeCells("A1:D1");
    const titleCell = worksheet.getCell("A1");
    titleCell.value = `TARGET ( ${activeM})`;
    titleCell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FF1F4E78" } };
    titleCell.alignment = { vertical: "middle", horizontal: "left" };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2EFDA" },
    };

    const daysCell = worksheet.getCell("E1");
    daysCell.value = `${durationDays} DAYS`;
    daysCell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FFFF0000" } };
    daysCell.alignment = { vertical: "middle", horizontal: "center" };
    daysCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFCE4D6" },
    };

    const headerRow = worksheet.getRow(2);
    headerRow.values = [
      "SR. No.",
      "BRANCH CODE",
      "STORES",
      "REGION",
      summary.periodName
        ? `TARGET (${summary.periodName.replace(/^TARGET\s*\(/i, "").replace(/\)$/, "")})`
        : "TARGET (1st OCT - 15th NOV)",
    ];
    headerRow.height = 28;

    for (let c = 1; c <= 4; c++) {
      const cell = headerRow.getCell(c);
      cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
      cell.alignment = { vertical: "middle", horizontal: c === 1 ? "center" : "left" };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF5B9BD5" },
      };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    }

    const targetHeaderCell = headerRow.getCell(5);
    targetHeaderCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
    targetHeaderCell.alignment = { vertical: "middle", horizontal: "center" };
    targetHeaderCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF4B084" },
    };
    targetHeaderCell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };

    const defaultData = [
      [1, 5095, "AJMER - MITTAL MALL", "RAJSTHAN", 3200000],
      [2, 5087, "AMRAVATI - TAPADIA CITY CENTRE", "MAHARASHTRA", 2500000],
      [3, 5085, "AYODHYA - MALL OF AVADH", "UP", 3200000],
      [4, 5015, "BHOPAL - DB MALL", "MP", 5300000],
      [5, 5098, "BILASPUR - CITY MALL 36", "CHHATTISGARH", 2500000],
      [6, 5103, "DEHRADUN - MALL OF DEHRADUN", "UTTRAKHAND", 7900000],
      [7, 5017, "DEHRADUN - PACIFIC MALL", "UTTRAKHAND", 12200000],
      [8, 5097, "DURGAPUR - JUNCTION MALL", "WEST BENGAL", 5800000],
      [9, 5048, "DWARKA - PACIFIC MALL", "DELHI NCR", 6700000],
      [10, 5050, "DWARKA - VEGAS MALL", "DELHI NCR", 9000000],
      [11, 5094, "FARIDABAD - NIT PACIFIC MALL", "FARIDABAD", 9200000],
      [12, 5086, "FARIDABAD - PEBBLE DOWNTOWN MALL", "HARIYANA", 5200000],
      [13, 5081, "GHAZIABAD - SHIPRA MALL", "DELHI NCR", 8200000],
    ];

    defaultData.forEach((rowValues) => {
      const row = worksheet.addRow(rowValues);
      row.height = 22;
      for (let c = 1; c <= 5; c++) {
        const cell = row.getCell(c);
        cell.font = { name: "Arial", size: 10, bold: c === 2 || c === 3 };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD9D9D9" } },
          left: { style: "thin", color: { argb: "FFD9D9D9" } },
          bottom: { style: "thin", color: { argb: "FFD9D9D9" } },
          right: { style: "thin", color: { argb: "FFD9D9D9" } },
        };
        if (c === 1 || c === 2) cell.alignment = { horizontal: "center" };
        if (c === 5) {
          cell.alignment = { horizontal: "right" };
          cell.numFmt = "#,##0";
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFCE4D6" },
          };
        }
      }
    });

    worksheet.getColumn(1).width = 10;
    worksheet.getColumn(2).width = 16;
    worksheet.getColumn(3).width = 38;
    worksheet.getColumn(4).width = 20;
    worksheet.getColumn(5).width = 30;

    stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, `Store_Targets_Template_${activeM}.xlsx`);
  }, [summary.targetDays, summary.periodName]);

  const handleExportCurrentTargets = useCallback(async () => {
    if (targets.length === 0) return;

    const { default: ExcelJS } = await import("exceljs");


    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Store Targets");
    const activeM = selectedMonthRef.current || "OCT-2026";
    const durationDays = summary.targetDays || getDaysInMonth(activeM);
    const periodStart = getPeriodStart(summary.periodName, activeM);

    worksheet.mergeCells("A1:D1");
    const titleCell = worksheet.getCell("A1");
    const filterSummary = formatActiveFiltersSummary([
      { label: "Month", value: activeM.toUpperCase() },
      { label: "Fin Year", value: selectedFinYear },
      {
        label: "Date Range",
        value:
          selectedStartDate || selectedEndDate
            ? `${selectedStartDate || "Start"} to ${selectedEndDate || "End"}`
            : "",
      },
      { label: "Branches", value: selectedBranches.map(String) },
      { label: "Regions", value: selectedRegions },
      { label: "Hide Zero Targets", value: hideZeroTargets ? "Yes" : "" },
      { label: "Search", value: searchTerm },
    ]);
    titleCell.value = `STORE TARGET VS ACHIEVEMENT - ${activeM.toUpperCase()}  |  ${filterSummary}`;
    titleCell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FF1F4E78" } };
    titleCell.alignment = { vertical: "middle", horizontal: "left" };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2EFDA" },
    };

    worksheet.mergeCells("E1:H1");
    const daysCell = worksheet.getCell("E1");
    daysCell.value = `${durationDays} DAYS`;
    daysCell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FFFF0000" } };
    daysCell.alignment = { vertical: "middle", horizontal: "center" };
    daysCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFCE4D6" },
    };

    const headerRow = worksheet.getRow(2);
    headerRow.values = [
      "SR. No.",
      "BRANCH CODE",
      "STORES",
      "REGION",
      `TARGET (${summary.periodName || "1st OCT - 15th NOV"})`,
      `ACHIEVEMENT ( ${periodStart} - TILL NOW )`,
      "ACH %",
      "BALANCE",
    ];
    headerRow.height = 28;

    for (let c = 1; c <= 4; c++) {
      const cell = headerRow.getCell(c);
      cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
      cell.alignment = { vertical: "middle", horizontal: c === 1 ? "center" : "left" };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF5B9BD5" },
      };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    }

    const targetHeaderCell = headerRow.getCell(5);
    targetHeaderCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
    targetHeaderCell.alignment = { vertical: "middle", horizontal: "center" };
    targetHeaderCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF4B084" },
    };
    targetHeaderCell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };

    const achHeaderCell = headerRow.getCell(6);
    achHeaderCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
    achHeaderCell.alignment = { vertical: "middle", horizontal: "center" };
    achHeaderCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF9BC2E6" },
    };
    achHeaderCell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };

    const pctHeaderCell = headerRow.getCell(7);
    pctHeaderCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
    pctHeaderCell.alignment = { vertical: "middle", horizontal: "center" };
    pctHeaderCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFA9D08E" },
    };
    pctHeaderCell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };

    const balHeaderCell = headerRow.getCell(8);
    balHeaderCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    balHeaderCell.alignment = { vertical: "middle", horizontal: "center" };
    balHeaderCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF7030A0" }, // Rich Purple
    };
    balHeaderCell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };

    let totalAchSum = 0;
    targets.forEach((t, idx) => {
      const ach = getStoreAchievement(t);
      totalAchSum += ach;
      const achPct = t.target > 0 ? ((ach / t.target) * 100).toFixed(1) + "%" : "0.0%";
      const balance = ach - t.target;

      const row = worksheet.addRow([
        t.srNo || idx + 1,
        t.branchCode,
        t.storeName,
        t.region || "",
        t.target,
        ach,
        achPct,
        balance,
      ]);
      row.height = 24;
      for (let c = 1; c <= 8; c++) {
        const cell = row.getCell(c);
        cell.font = { name: "Arial", size: 11, bold: c === 2 || c === 3 || c === 7 || c === 8 };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD9D9D9" } },
          left: { style: "thin", color: { argb: "FFD9D9D9" } },
          bottom: { style: "thin", color: { argb: "FFD9D9D9" } },
          right: { style: "thin", color: { argb: "FFD9D9D9" } },
        };
        if (c === 1 || c === 2 || c === 7) cell.alignment = { horizontal: "center" };
        if (c === 5 || c === 6) {
          cell.alignment = { horizontal: "right" };
          cell.numFmt = "#,##0";
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: c === 5 ? "FFFCE4D6" : "FFEDF2F8" },
          };
        }
        if (c === 8) {
          cell.alignment = { horizontal: "right" };
          cell.numFmt = "+#,##0;-#,##0;0";
          cell.font = {
            name: "Arial",
            size: 11,
            bold: true,
            color: { argb: balance < 0 ? "FFC00000" : balance > 0 ? "FF008000" : "FF000000" },
          };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF2EBF9" }, // Light purple tint
          };
        }
      }
    });

    const overallPct =
      summary.totalTarget > 0 ? ((totalAchSum / summary.totalTarget) * 100).toFixed(1) + "%" : "0.0%";
    const totalBalance = totalAchSum - summary.totalTarget;

    const totalRow = worksheet.addRow([
      "",
      "TOTAL",
      "",
      "",
      summary.totalTarget,
      totalAchSum,
      overallPct,
      totalBalance,
    ]);
    totalRow.height = 24;
    for (let c = 1; c <= 8; c++) {
      const cell = totalRow.getCell(c);
      cell.font = { name: "Arial", size: 11, bold: true };
      cell.border = {
        top: { style: "medium" },
        bottom: { style: "double" },
      };
      if (c === 5 || c === 6) {
        cell.numFmt = "#,##0";
        cell.alignment = { horizontal: "right" };
      }
      if (c === 7) {
        cell.alignment = { horizontal: "center" };
      }
      if (c === 8) {
        cell.numFmt = "+#,##0;-#,##0;0";
        cell.alignment = { horizontal: "right" };
        cell.font = {
          name: "Arial",
          size: 11,
          bold: true,
          color: { argb: totalBalance < 0 ? "FFC00000" : totalBalance > 0 ? "FF008000" : "FF000000" },
        };
      }
    }

    worksheet.getColumn(1).width = 10;
    worksheet.getColumn(2).width = 16;
    worksheet.getColumn(3).width = 38;
    worksheet.getColumn(4).width = 20;
    worksheet.getColumn(5).width = 28;
    worksheet.getColumn(6).width = 34;
    worksheet.getColumn(7).width = 14;
    worksheet.getColumn(8).width = 26;

    stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, `Store_Targets_${activeM}.xlsx`);
  }, [targets, summary.targetDays, summary.periodName, summary.totalTarget]);

  const processedTargets = useMemo(() => {
    let list = [...targets];

    if (hideZeroTargets) {
      list = list.filter((t) => Number(t.target || 0) > 0);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      list = list.filter(
        (t) =>
          t.storeName.toLowerCase().includes(term) ||
          String(t.branchCode).includes(term) ||
          (t.region && t.region.toLowerCase().includes(term))
      );
    }

    if (sortField) {
      const isAsc = sortDirection === "asc";
      list.sort((a, b) => {
        // Numeric sorting for targets, branch codes, and serial numbers
        if (sortField === "target" || sortField === "branchCode" || sortField === "srNo") {
          const numA = Number(a[sortField]) || 0;
          const numB = Number(b[sortField]) || 0;
          return isAsc ? numA - numB : numB - numA;
        }

        // Text sorting for store names and regions
        const valA = a[sortField] != null ? String(a[sortField]) : "";
        const valB = b[sortField] != null ? String(b[sortField]) : "";
        const comparison = valA.localeCompare(valB, undefined, {
          numeric: true,
          sensitivity: "base",
        });
        return isAsc ? comparison : -comparison;
      });
    }

    return list;
  }, [targets, hideZeroTargets, searchTerm, sortField, sortDirection]);

  return {
    targets: processedTargets,
    rawTargets: targets,
    hideZeroTargets,
    setHideZeroTargets,
    summary,
    availableMonths,
    availableRegions,
    selectedMonth,
    setSelectedMonth,
    selectedFinYear,
    setSelectedFinYear,
    selectedStartDate,
    setSelectedStartDate,
    selectedEndDate,
    setSelectedEndDate,
    selectedBranches,
    setSelectedBranches,
    selectedRegions,
    setSelectedRegions,
    isSyncingAchievements,
    syncFeedback,
    setSyncFeedback,
    syncAchievements: handleSyncAchievements,
    searchTerm,
    setSearchTerm,
    isLoading,
    errorMessage,
    branches,
    sortField,
    sortDirection,
    setSortField,
    setSortDirection,
    handleSort,
    fetchTargets: fetchTargetsData,
    saveIndividualTarget: handleSaveIndividual,
    deleteTarget: handleDeleteTarget,
    bulkUpload: handleBulkUpload,
    downloadTemplate: handleDownloadTemplate,
    exportCurrentTargets: handleExportCurrentTargets,
  };
};
