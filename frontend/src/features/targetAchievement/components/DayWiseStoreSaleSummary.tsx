import { useMemo, useState, useEffect, useCallback } from "react";
import {
  Loader2,
  AlertCircle,
  FileSpreadsheet,
  Store,
  Target,
  TrendingUp,
  SlidersHorizontal,
} from "lucide-react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { formatINR } from "../utils/formatters";
import { triggerExcelExport } from "../../../utils/exportHelper";
import type { useDayWiseStoreSaleSummary } from "../hooks/useDayWiseStoreSaleSummary";
import { getDefaultDatesForMonth } from "../hooks/useStoreTargets";
import {
  StoreTargetFilterBar,
  areStoreTargetFiltersEqual,
  type StoreTargetFilterValues,
  type StoreTargetFilterKey,
} from "./storeTargets/StoreTargetFilterBar";

interface Props {
  reportsState: ReturnType<typeof useDayWiseStoreSaleSummary>;
}

export default function DayWiseStoreSaleSummary({ reportsState }: Props) {
  const {
    rowData,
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
    hideZeroTargets,
    setHideZeroTargets,
    isLoadingGrid,
    errorMessage,
    fetchDayWiseStoreSaleSummaryData,
  } = reportsState;

  const [showFiltersBar, setShowFiltersBar] = useState(false);

  const appliedFilters = useMemo<StoreTargetFilterValues>(
    () => ({
      month: selectedMonth,
      finYear: getDefaultDatesForMonth(selectedMonth, targetDays).finYear,
      startDate: selectedStartDate,
      endDate: selectedEndDate,
      branches: branches
        .filter((b) => selectedBranches.includes(b.branchCode))
        .map((b) => ({ value: b.branchCode, label: `${b.branchCode} - ${b.branchName}` })),
      regions: selectedRegions.map((r) => ({ value: r, label: r })),
    }),
    [
      selectedMonth,
      targetDays,
      selectedStartDate,
      selectedEndDate,
      branches,
      selectedBranches,
      selectedRegions,
    ]
  );

  const [draftFilters, setDraftFilters] = useState<StoreTargetFilterValues>(appliedFilters);

  useEffect(() => {
    setDraftFilters(appliedFilters);
  }, [appliedFilters]);

  const hasPendingChanges = useMemo(
    () => !areStoreTargetFiltersEqual(draftFilters, appliedFilters),
    [draftFilters, appliedFilters]
  );

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedBranches.length > 0) count += selectedBranches.length;
    if (selectedRegions.length > 0) count += selectedRegions.length;
    const defaults = getDefaultDatesForMonth(selectedMonth, targetDays);
    if (
      (selectedStartDate && selectedStartDate !== defaults.startDate) ||
      (selectedEndDate && selectedEndDate !== defaults.endDate)
    ) {
      count += 1;
    }
    return count;
  }, [
    selectedBranches,
    selectedRegions,
    selectedMonth,
    targetDays,
    selectedStartDate,
    selectedEndDate,
  ]);

  const commitFilters = useCallback(
    (next: StoreTargetFilterValues) => {
      setSelectedMonth(next.month);
      setSelectedStartDate(next.startDate);
      setSelectedEndDate(next.endDate);
      setSelectedBranches(next.branches.map((b) => b.value));
      setSelectedRegions(next.regions.map((r) => String(r.value)));
    },
    [
      setSelectedMonth,
      setSelectedStartDate,
      setSelectedEndDate,
      setSelectedBranches,
      setSelectedRegions,
    ]
  );

  const handleApplyFilters = useCallback(() => {
    if (hasPendingChanges) {
      commitFilters(draftFilters);
    } else {
      fetchDayWiseStoreSaleSummaryData();
    }
  }, [hasPendingChanges, commitFilters, draftFilters, fetchDayWiseStoreSaleSummaryData]);

  const handleResetFilters = useCallback(() => {
    const initialMonth = availableMonths[0] || selectedMonth;
    const defaults = getDefaultDatesForMonth(initialMonth);
    const resetValues: StoreTargetFilterValues = {
      month: initialMonth,
      finYear: defaults.finYear,
      startDate: defaults.startDate,
      endDate: defaults.endDate,
      branches: [],
      regions: [],
    };
    setDraftFilters(resetValues);
    commitFilters(resetValues);
  }, [availableMonths, selectedMonth, commitFilters]);

  const handleRemoveAppliedFilter = useCallback(
    (key: StoreTargetFilterKey, value?: string | number) => {
      const next: StoreTargetFilterValues = { ...appliedFilters };
      if (key === "branches" && value !== undefined) {
        next.branches = appliedFilters.branches.filter((b) => b.value !== value);
      } else if (key === "regions" && value !== undefined) {
        next.regions = appliedFilters.regions.filter((r) => r.value !== value);
      } else if (key === "dateRange") {
        const defaults = getDefaultDatesForMonth(appliedFilters.month, targetDays);
        next.startDate = defaults.startDate;
        next.endDate = defaults.endDate;
      }
      setDraftFilters(next);
      commitFilters(next);
    },
    [appliedFilters, targetDays, commitFilters]
  );

  // Flatten the sales map inside rowData for AG Grid field references (e.g. day_2026-10-01)
  const flattenedRowData = useMemo(() => {
    return rowData.map((row) => {
      const newRow = { ...row };
      if (row.sales) {
        Object.entries(row.sales).forEach(([dateStr, val]) => {
          newRow[`day_${dateStr}`] = val;
        });
      }
      return newRow;
    });
  }, [rowData]);

  const getMonthShortName = (dateStr: string) => {
    const d = new Date(dateStr);
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    return months[d.getMonth()];
  };

  const getYearMonthLabel = (monthYearStr: string) => {
    if (!monthYearStr) return "OCT-2026";
    if (monthYearStr.includes("-") && monthYearStr.length === 7) {
      const [year, month] = monthYearStr.split("-");
      const d = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
      const shortMonths = [
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
        "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
      ];
      return `${shortMonths[d.getMonth()]}-${year}`;
    }
    return monthYearStr;
  };

  const getPrevYearMonthLabel = (monthYearStr: string) => {
    if (!monthYearStr) return "OCT-2025";
    if (monthYearStr.includes("-") && monthYearStr.length === 7) {
      const [year, month] = monthYearStr.split("-");
      const prevYear = parseInt(year, 10) - 1;
      const d = new Date(prevYear, parseInt(month, 10) - 1, 1);
      const shortMonths = [
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
        "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
      ];
      return `${shortMonths[d.getMonth()]}-${prevYear}`;
    }
    return monthYearStr;
  };

  // Computations for Toolbar KPI badges
  const summaryMetrics = useMemo(() => {
    let targetSum = 0;
    let saleSum = 0;
    let prevYearSum = 0;
    let weekendSum = 0;

    rowData.forEach((row) => {
      targetSum += Number(row.target || 0);
      saleSum += Number(row.totalSale || 0);
      prevYearSum += Number(row.prevYearSale || 0);

      Object.entries(row.sales || {}).forEach(([dateStr, val]) => {
        const dayConfig = days.find((d) => d.dateStr === dateStr);
        if (dayConfig?.isWeekend) {
          weekendSum += Number(val || 0);
        }
      });
    });

    const achieveRate = targetSum > 0 ? (saleSum / targetSum) * 100 : 0;

    return {
      totalStores: rowData.length,
      totalTarget: targetSum,
      totalSale: saleSum,
      totalPrevYearSale: prevYearSum,
      totalWeekendSale: weekendSum,
      achievePercent: achieveRate,
    };
  }, [rowData, days]);

  // Two-tier grouped column definitions: Store Details (SR. No, Stores, Region) frozen left, Target vs Achievement scrollable
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    const curLabel = getYearMonthLabel(selectedMonth);
    const prevLabel = getPrevYearMonthLabel(selectedMonth);
    const isDiwali = targetDays === 46 || selectedMonth === "2026-10" || selectedMonth.toUpperCase() === "OCT-2026";
    const periodHeaderLabel = isDiwali ? `${curLabel} • 46 DAYS (DIWALI)` : curLabel;

    // Group 1 (FROZEN LEFT): STORE DETAILS covers SR. No., STORES, and REGION
    const pinnedStoreGroup: ColGroupDef = {
      headerName: "STORE DETAILS",
      headerClass:
        "bg-[#E2EFDA] dark:bg-[#152e1c] text-[#1F4E78] dark:text-emerald-300 font-black text-sm tracking-wide text-center border-r-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "SR. No.",
          headerTooltip: "SR. No.",
          field: "srNo",
          pinned: "left",
          suppressMovable: true,
          width: 75,
          minWidth: 65,
          sortable: true,
          headerClass: "bg-primary text-white font-bold text-center",
          valueGetter: (params: any) => {
            if (params.node.isRowPinned()) return "";
            return (
              params.data?.srNo ??
              (params.node.rowIndex != null ? params.node.rowIndex + 1 : "")
            );
          },
          cellRenderer: (params: any) => {
            if (params.node.isRowPinned()) return "";
            return params.value ?? "";
          },
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "font-black text-center text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-bold text-center text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "STORES",
          headerTooltip: "STORES",
          field: "storeName",
          pinned: "left",
          suppressMovable: true,
          width: 290,
          minWidth: 240,
          sortable: true,
          headerClass: "bg-primary text-white font-bold border-r border-slate-300 dark:border-slate-700",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "bg-white dark:bg-[#070a13] border-none border-r border-slate-300 dark:border-slate-700";
              }
              return "font-black text-right text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 pr-4 border-r border-slate-300 dark:border-slate-700";
            }
            return "font-extrabold text-slate-900 dark:text-slate-100 border-r border-slate-300 dark:border-slate-700";
          },
        },
        {
          headerName: "REGION",
          headerTooltip: "REGION",
          field: "region",
          pinned: "left",
          suppressMovable: true,
          width: 110,
          minWidth: 95,
          sortable: true,
          headerClass: "bg-primary text-white font-bold text-center border-r-2 border-slate-400 dark:border-slate-600",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "bg-white dark:bg-[#070a13] border-none border-r-2 border-slate-400 dark:border-slate-600";
              }
              return "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600";
            }
            return "font-semibold text-center text-slate-600 dark:text-slate-300 border-r-2 border-slate-400 dark:border-slate-600";
          },
        },
      ],
    };

    // Group 2 (SCROLLABLE): TARGET VS ACHIEVEMENT covers Prev Year Sale, Target, Total Sale, and Ach %
    const summaryMetricsGroup: ColGroupDef = {
      headerName: `TARGET VS ACHIEVEMENT ( ${periodHeaderLabel} )`,
      headerClass:
        "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-100 font-black text-sm tracking-wide text-center border-r border-slate-300 dark:border-slate-700",
      children: [
        {
          headerName: `${prevLabel} TOTAL SALE`,
          headerTooltip: `${prevLabel} TOTAL SALE`,
          field: "prevYearSale",
          suppressMovable: true,
          width: 210,
          minWidth: 190,
          sortable: true,
          type: "numericColumn",
          wrapHeaderText: true,
          headerClass:
            "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-slate-900 dark:text-slate-100 font-black text-right",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "bg-white dark:bg-[#070a13] border-none";
              }
              return "font-black text-right text-sm text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700";
            }
            return "font-bold text-right text-slate-900 dark:text-slate-100 bg-blue-50/30 dark:bg-blue-950/20 border-r border-slate-200 dark:border-slate-800";
          },
          valueFormatter: (params: any) => {
            if (params.value === null || params.value === undefined || params.value === "") return "-";
            return formatINR(Number(params.value));
          },
        },
        {
          headerName: isDiwali ? `DIWALI 46D TARGET` : `${curLabel} TARGET`,
          headerTooltip: isDiwali ? `DIWALI 46D TARGET` : `${curLabel} TARGET`,
          field: "target",
          suppressMovable: true,
          width: 185,
          minWidth: 165,
          sortable: true,
          type: "numericColumn",
          wrapHeaderText: true,
          headerClass:
            "bg-[#F4B084] dark:bg-[#80421d] text-slate-900 dark:text-amber-100 font-black text-right",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "font-black text-center text-xs text-[#1F4E78] dark:text-sky-200 bg-[#BDD7EE] dark:bg-[#1e3a5f] border-t-2 border-b-2 border-slate-400 dark:border-slate-700";
              }
              return "pinned-target-cell font-black text-right text-sm border-r border-orange-300 dark:border-orange-800";
            }
            return "font-black text-right text-slate-900 dark:text-amber-200 bg-amber-50/40 dark:bg-amber-950/20 border-r border-slate-200 dark:border-slate-800";
          },
          valueFormatter: (params: any) => {
            if (params.value === null || params.value === undefined || params.value === "") return "-";
            if (typeof params.value === "string") return params.value;
            return formatINR(Number(params.value));
          },
        },
        {
          headerName: `${curLabel} TOTAL SALE`,
          headerTooltip: `${curLabel} TOTAL SALE`,
          field: "totalSale",
          suppressMovable: true,
          width: 210,
          minWidth: 190,
          sortable: true,
          type: "numericColumn",
          wrapHeaderText: true,
          headerClass:
            "bg-emerald-600 dark:bg-emerald-800 text-white font-black text-right",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "font-black text-right text-xs text-slate-950 dark:text-white bg-[#BDD7EE] dark:bg-[#1e3a5f] border-t-2 border-b-2 border-slate-400 dark:border-slate-700";
              }
              return "font-black text-right text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/50 border-r border-emerald-300 dark:border-emerald-700";
            }
            return "font-black text-right text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 border-r border-slate-200 dark:border-slate-800";
          },
          valueFormatter: (params: any) => {
            if (params.value === null || params.value === undefined || params.value === "") return "-";
            return formatINR(Number(params.value));
          },
        },
        {
          headerName: "ACH %",
          headerTooltip: "ACHIEVEMENT PERCENTAGE",
          field: "achievePercent",
          suppressMovable: true,
          width: 105,
          minWidth: 90,
          sortable: true,
          type: "numericColumn",
          headerClass:
            "bg-sky-600 dark:bg-sky-800 text-white font-black text-center",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              if (params.data?._isGrandTotal) {
                return "bg-white dark:bg-[#070a13] border-none";
              }
              return "font-black text-center text-sm text-sky-800 dark:text-sky-300 bg-sky-100/70 dark:bg-sky-950/50 border-r border-sky-300 dark:border-sky-700";
            }
            return "font-black text-center text-slate-800 dark:text-slate-100 bg-amber-50/20 dark:bg-amber-950/10 border-r-2 border-slate-300 dark:border-slate-700";
          },
          valueFormatter: (params: any) => {
            if (params.value === null || params.value === undefined || params.value === "") return "-";
            const val = Number(params.value);
            const percent = val > 1 ? val : val * 100;
            return `${percent.toFixed(1)}%`;
          },
        },
      ],
    };

    // Days column groups (SCROLLABLE, Day name on top and Date below)
    const dayGroups: ColGroupDef[] = days.map((day) => {
      const dayNum = parseInt(day.dateStr.split("-")[2], 10);
      const monthShort = getMonthShortName(day.dateStr);
      const isWk = day.isWeekend;

      return {
        headerName: day.dayName.toUpperCase(),
        headerClass: isWk
          ? "bg-[#F8CBAD] dark:bg-[#5c341b] text-red-700 dark:text-rose-300 font-black text-xs text-center border-l border-orange-200 dark:border-orange-900"
          : "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-200 font-bold text-xs text-center border-l border-slate-200 dark:border-slate-800",
        children: [
          {
            field: `day_${day.dateStr}`,
            headerName: `${dayNum}-${monthShort}`,
            headerTooltip: `${day.dayName.toUpperCase()} (${dayNum}-${monthShort})`,
            suppressMovable: true,
            width: 110,
            minWidth: 100,
            sortable: true,
            type: "numericColumn",
            headerClass: isWk
              ? "bg-[#FCE4D6] dark:bg-[#3d2013] text-red-700 dark:text-amber-200 font-black text-right text-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-right text-xs",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                if (params.data?._isGrandTotal) {
                  if (params.value === "WEEKEND TOTAL") {
                    return "bg-[#A9D08E] dark:bg-[#274e13] text-[#1F4E78] dark:text-emerald-200 font-black text-center text-xs border-t-2 border-b-2 border-slate-400 dark:border-slate-700";
                  }
                  if (typeof params.value === "number" && params.value > 0) {
                    return "bg-[#A9D08E] dark:bg-[#274e13] text-slate-950 dark:text-white font-black text-right text-xs border-t-2 border-b-2 border-slate-400 dark:border-slate-700";
                  }
                  return "bg-white dark:bg-[#070a13] border-none";
                }
                return isWk
                  ? "font-black text-right text-xs text-slate-900 dark:text-amber-100 bg-[#FCE4D6] dark:bg-[#3d2013] border-r border-orange-200 dark:border-orange-900"
                  : "font-black text-right text-xs text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700";
              }
              return isWk
                ? "font-bold text-right text-xs text-slate-900 dark:text-amber-200 bg-[#FCE4D6]/50 dark:bg-[#3d2013]/40 border-r border-orange-100 dark:border-orange-950"
                : "font-medium text-right text-xs text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-850";
            },
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined || params.value === "") return "-";
              if (typeof params.value === "string") return params.value;
              return Math.round(Number(params.value)).toLocaleString();
            },
          },
        ],
      };
    });

    return [pinnedStoreGroup, summaryMetricsGroup, ...dayGroups];
  }, [days, selectedMonth]);

  // Pinned Bottom Totals Row and Weekend Totals Row
  const pinnedBottomRowData = useMemo(() => {
    if (rowData.length === 0 || days.length === 0) return [];

    let totalPrevYearSale = 0;
    let totalTarget = 0;
    let totalSale = 0;

    const dailyTotals: Record<string, number> = {};
    days.forEach((day) => {
      dailyTotals[day.dateStr] = 0;
    });

    rowData.forEach((row) => {
      totalPrevYearSale += Number(row.prevYearSale || 0);
      totalTarget += Number(row.target || 0);
      totalSale += Number(row.totalSale || 0);

      days.forEach((day) => {
        dailyTotals[day.dateStr] += Number(row.sales?.[day.dateStr] || 0);
      });
    });

    const totalAchievePercent = totalTarget > 0 ? (totalSale / totalTarget) * 100 : 0;

    // Row 1: TOTAL across all stores
    const totalRow: any = {
      _rowType: "total",
      srNo: "",
      storeName: `TOTAL (${rowData.length} STORES):`,
      region: "",
      prevYearSale: totalPrevYearSale,
      target: totalTarget,
      totalSale: totalSale,
      achievePercent: totalAchievePercent,
    };

    days.forEach((day) => {
      totalRow[`day_${day.dateStr}`] = dailyTotals[day.dateStr];
    });

    // Row 2: GRAND TOTAL & WEEKEND TOTALS
    const grandTotalRow: any = {
      _rowType: "grand_total",
      _isGrandTotal: true,
      srNo: "",
      storeName: "",
      region: "",
      prevYearSale: "",
      target: "GRAND TOTAL",
      totalSale: totalSale,
      achievePercent: "",
    };

    // Calculate weekend pairs (SAT - SUN)
    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      const field = `day_${day.dateStr}`;

      if (day.dayName.toUpperCase() === "SAT") {
        grandTotalRow[field] = "WEEKEND TOTAL";
      } else if (day.dayName.toUpperCase() === "SUN") {
        const prevDay = days[i - 1];
        const prevSum = prevDay ? dailyTotals[prevDay.dateStr] || 0 : 0;
        const curSum = dailyTotals[day.dateStr] || 0;
        grandTotalRow[field] = prevSum + curSum;
      } else {
        grandTotalRow[field] = "";
      }
    }

    return [totalRow, grandTotalRow];
  }, [rowData, days]);

  const handleExport = () => {
    const filters = {
      monthYear: selectedMonth,
      reportSubType: "day-wise-store-sale",
    };
    triggerExcelExport("target-achievement", filters);
  };

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Top Toolbar matching StoreTargetToolbar style */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Side: Summary Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Total Target Badge */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 shadow-3xs">
              <Target size={13} className="text-blue-500 shrink-0" />
              <span className="text-[11px] font-medium text-blue-700/80 dark:text-blue-400">
                Target:
              </span>
              <span className="text-xs font-black text-blue-900 dark:text-blue-200">
                {formatINR(summaryMetrics.totalTarget)}
              </span>
            </div>

            {/* 2. Total Sale Badge */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 shadow-3xs">
              <TrendingUp size={13} className="text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Total Sale:
              </span>
              <span className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                {formatINR(summaryMetrics.totalSale)}
              </span>
            </div>

            {/* 3. Achieve % Badge */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/40 text-purple-800 dark:text-purple-300 shadow-3xs">
              <span className="text-[11px] font-medium text-purple-700/80 dark:text-purple-400">
                Ach %:
              </span>
              <span className="text-xs font-black text-purple-900 dark:text-purple-200">
                {summaryMetrics.achievePercent.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Right Side: Filters + Hide 0 Target Stores + Export */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Filters Toggle Button */}
            <button
              type="button"
              onClick={() => setShowFiltersBar((prev) => !prev)}
              className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                showFiltersBar || activeFiltersCount > 0
                  ? "bg-primary text-white border-transparent shadow-xs"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750"
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-black text-primary">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {/* Checkbox: Hide 0 Target Stores */}
            <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-3xs cursor-pointer select-none hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
              <input
                type="checkbox"
                checked={Boolean(hideZeroTargets)}
                onChange={(e) => setHideZeroTargets(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-primary focus:ring-primary/30 cursor-pointer accent-primary"
              />
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                Hide 0 Target Stores
              </span>
            </label>

            {/* Export Button */}
            <button
              type="button"
              onClick={handleExport}
              disabled={rowData.length === 0}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 shadow-3xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <FileSpreadsheet
                size={13}
                className="text-emerald-600 dark:text-emerald-400"
              />
              <span>Export</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active Filter Pills & Inline Filter Bar */}
      <StoreTargetFilterBar
        show={showFiltersBar}
        draft={draftFilters}
        applied={appliedFilters}
        availableMonths={availableMonths}
        availableRegions={availableRegions}
        branchesList={branches}
        hasPendingChanges={hasPendingChanges}
        activeFiltersCount={activeFiltersCount}
        onChange={setDraftFilters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        onRemoveApplied={handleRemoveAppliedFilter}
        onClose={() => setShowFiltersBar(false)}
      />

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        {/* Error Banner */}
        {errorMessage && (
          <div className="mb-3 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle size={15} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* AG Grid Container */}
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoadingGrid && rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-400">
              <Loader2 size={24} className="animate-spin text-primary mb-2" />
              <p className="text-xs font-semibold">
                Loading day-wise store sales...
              </p>
            </div>
          ) : rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Store size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Day Wise Sales Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No day-wise sales data found for {selectedMonth}. Data updates automatically once a day.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <GridTable
                rowData={flattenedRowData}
                columnDefs={columnDefs}
                pinnedBottomRowData={pinnedBottomRowData}
                compact={true}
                height="100%"
                showToolbar={false}
                autoSizeColumns={false}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
