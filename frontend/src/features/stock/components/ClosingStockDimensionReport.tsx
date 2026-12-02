import { useMemo, useState, useCallback, useEffect } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Database,
  FileSpreadsheet,
  Layers,
  Loader2,
  Package,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Tag,
  TrendingUp,
  X,
} from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import ReportFilterBar, {
  type FilterKey,
  type ReportFilterValues,
} from "../../../components/filters/ReportFilterBar";
import { useClosingStockDimension } from "../hooks/useClosingStockDimension";
import type {
  ClosingStockDimension,
  ClosingStockDimensionRow,
} from "../services/branchClosingStock.api";

interface Props {
  dimension: ClosingStockDimension;
}

const DIMENSION_META: Record<
  ClosingStockDimension,
  { label: string; plural: string; columnHeader: string; searchPlaceholder: string }
> = {
  department: {
    label: "Department",
    plural: "Departments",
    columnHeader: "DEPARTMENT",
    searchPlaceholder: "Search department...",
  },
  subcategory: {
    label: "Subcategory",
    plural: "Subcategories",
    columnHeader: "SUB CATEGORY",
    searchPlaceholder: "Search subcategory, category...",
  },
  scheme: {
    label: "Scheme",
    plural: "Schemes",
    columnHeader: "SCHEME / CAMPAIGN",
    searchPlaceholder: "Search scheme, type, status...",
  },
};

const formatCurrency = (val: any) => {
  if (val === null || val === undefined || val === "") return "";
  const num = Number(val);
  if (Number.isNaN(num)) return "";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatNumber = (val: any) => {
  if (val === null || val === undefined || val === "") return "";
  const num = Number(val);
  if (Number.isNaN(num)) return "";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

export default function ClosingStockDimensionReport({ dimension }: Props) {
  const meta = DIMENSION_META[dimension];
  const {
    selectedGroup,
    drillDownToGroup,
    backToSummary,
    monthYear,
    availableMonths,
    setMonthYear,
    groupRows,
    groupPinnedBottomRow,
    groupSummary,
    itemRows,
    itemPinnedBottomRow,
    itemSummary,
    limit,
    setLimit,
    loadMoreItems,
    appliedFilters,
    applyFilters,
    resetFilters,
    activeFiltersCount,
    isLoading,
    isFetching,
    isExporting,
    refreshData,
    exportToExcel,
  } = useClosingStockDimension(dimension);

  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [draftSearch, setDraftSearch] = useState(appliedFilters.search);
  const [draftBarValues, setDraftBarValues] = useState<ReportFilterValues>({
    startDate: "",
    endDate: "",
    itemCode: appliedFilters.itemCode,
    branches: appliedFilters.branches,
    departments: appliedFilters.departments,
    categories: appliedFilters.categories,
    subcategories: appliedFilters.subcategories,
    status: appliedFilters.status,
    sourcing: appliedFilters.sourcing,
  });

  useEffect(() => {
    setDraftSearch(appliedFilters.search);
    setDraftBarValues({
      startDate: "",
      endDate: "",
      itemCode: appliedFilters.itemCode,
      branches: appliedFilters.branches,
      departments: appliedFilters.departments,
      categories: appliedFilters.categories,
      subcategories: appliedFilters.subcategories,
      status: appliedFilters.status,
      sourcing: appliedFilters.sourcing,
    });
  }, [appliedFilters]);

  const appliedBarValues = useMemo<ReportFilterValues>(
    () => ({
      startDate: "",
      endDate: "",
      itemCode: appliedFilters.itemCode,
      branches: appliedFilters.branches,
      departments: appliedFilters.departments,
      categories: appliedFilters.categories,
      subcategories: appliedFilters.subcategories,
      status: appliedFilters.status,
      sourcing: appliedFilters.sourcing,
    }),
    [appliedFilters]
  );

  const hasPendingChanges = useMemo(() => {
    const sameList = (a: any[] = [], b: any[] = []) =>
      a.length === b.length && a.every((item, idx) => item.value === b[idx]?.value);
    return (
      draftSearch.trim() !== appliedFilters.search.trim() ||
      (draftBarValues.itemCode || "") !== appliedFilters.itemCode ||
      !sameList(draftBarValues.branches, appliedFilters.branches) ||
      !sameList(draftBarValues.departments, appliedFilters.departments) ||
      !sameList(draftBarValues.categories, appliedFilters.categories) ||
      !sameList(draftBarValues.subcategories, appliedFilters.subcategories) ||
      !sameList(draftBarValues.status, appliedFilters.status) ||
      !sameList(draftBarValues.sourcing, appliedFilters.sourcing)
    );
  }, [draftBarValues, draftSearch, appliedFilters]);

  const handleApplyBar = useCallback(() => {
    applyFilters({
      itemCode: (draftBarValues.itemCode || "").trim(),
      branches: draftBarValues.branches,
      departments: draftBarValues.departments,
      categories: draftBarValues.categories,
      subcategories: draftBarValues.subcategories || [],
      status: draftBarValues.status || [],
      sourcing: draftBarValues.sourcing || [],
      search: draftSearch.trim(),
    });
  }, [applyFilters, draftBarValues, draftSearch]);

  const handleResetAll = useCallback(() => {
    setDraftSearch("");
    resetFilters();
  }, [resetFilters]);

  const handleRemoveApplied = useCallback(
    (key: FilterKey, value?: string | number) => {
      if (key === "itemCode") {
        applyFilters({ itemCode: "" });
        return;
      }
      if (
        key === "branches" ||
        key === "departments" ||
        key === "categories" ||
        key === "subcategories" ||
        key === "status" ||
        key === "sourcing"
      ) {
        const current = appliedFilters[key] || [];
        applyFilters({
          [key]: current.filter((opt) => opt.value !== value),
        });
      }
    },
    [appliedFilters, applyFilters]
  );

  const headerCenter =
    "bg-primary text-white font-bold text-xs text-center border-r border-slate-600";
  const headerLeft =
    "bg-primary text-white font-bold text-xs text-left border-r border-slate-600";
  const headerRight =
    "bg-primary text-white font-bold text-xs text-right border-r border-slate-600";
  const headerRightLast =
    "bg-primary text-white font-bold text-xs text-right border-r-0";
  const pinnedCell =
    "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";
  const baseCell =
    "text-xs border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center";

  const summaryColumnDefs: ColDef[] = useMemo(() => {
    const extraCols: ColDef[] =
      dimension === "subcategory"
        ? [
            {
              headerName: "CATEGORY",
              field: "category",
              flex: 1.1,
              minWidth: 100,
              headerClass: headerLeft,
              cellClass: (p: any) =>
                p.node.isRowPinned()
                  ? `${pinnedCell} !justify-start !pl-2.5`
                  : `${baseCell} !justify-start !pl-2.5 uppercase truncate`,
            },
            {
              headerName: "DEPARTMENT",
              field: "department",
              flex: 1,
              minWidth: 95,
              headerClass: headerLeft,
              cellClass: (p: any) =>
                p.node.isRowPinned()
                  ? `${pinnedCell} !justify-start !pl-2.5`
                  : `${baseCell} !justify-start !pl-2.5 uppercase truncate`,
            },
          ]
        : dimension === "scheme"
          ? [
              {
                headerName: "TYPE",
                field: "schmType",
                flex: 0.7,
                minWidth: 70,
                headerClass: headerCenter,
                cellClass: (p: any) =>
                  p.node.isRowPinned()
                    ? `${pinnedCell} !justify-center`
                    : `${baseCell} !justify-center uppercase`,
              },
              {
                headerName: "STATUS",
                field: "regStatus",
                flex: 0.7,
                minWidth: 70,
                headerClass: headerCenter,
                cellClass: (p: any) =>
                  p.node.isRowPinned()
                    ? `${pinnedCell} !justify-center`
                    : `${baseCell} !justify-center uppercase`,
              },
            ]
          : [];

    return [
      {
        headerName: "SNO.",
        field: "sno",
        flex: 0.5,
        minWidth: 50,
        suppressMovable: true,
        headerClass: headerCenter,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-center`
            : `${baseCell} font-semibold !justify-center`,
        valueFormatter: (p: any) => {
          if (p.node?.isRowPinned?.() || p.value === null || p.value === undefined || p.value === "") return "";
          return String(Math.round(Number(p.value)));
        },
      },
      {
        headerName: meta.columnHeader,
        field: "groupName",
        flex: 2.2,
        minWidth: 180,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-3`
            : `${baseCell} font-bold !justify-start !pl-3 cursor-pointer hover:text-primary dark:hover:text-sky-400`,
        cellRenderer: (p: any) => {
          if (p.node.isRowPinned()) return p.value;
          return (
            <div className="flex items-center justify-between w-full gap-2 pr-1">
              <span className="truncate text-primary dark:text-sky-400 hover:underline uppercase">
                {p.value}
              </span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            </div>
          );
        },
      },
      ...extraCols,
      {
        headerName: "BRANCHES",
        field: "uniqueBranches",
        flex: 0.75,
        minWidth: 75,
        headerClass: headerRight,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2.5`
            : `${baseCell} font-mono !justify-end !pr-2.5`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatNumber(p.value)),
      },
      {
        headerName: "ITEMS",
        field: "uniqueItems",
        flex: 0.8,
        minWidth: 75,
        headerClass: headerRight,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2.5`
            : `${baseCell} font-mono !justify-end !pr-2.5`,
        valueFormatter: (p: any) => formatNumber(p.value),
      },
      {
        headerName: "CLOSING QTY",
        field: "csQty",
        flex: 1,
        minWidth: 95,
        headerClass: headerRight,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2.5`
            : `${baseCell} font-mono font-semibold !justify-end !pr-2.5`,
        valueFormatter: (p: any) => formatNumber(p.value),
      },
      {
        headerName: "VAL (BCP)",
        field: "csValBcp",
        flex: 1.15,
        minWidth: 105,
        headerClass: headerRight,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2.5`
            : `${baseCell} font-mono !justify-end !pr-2.5`,
        valueFormatter: (p: any) => formatCurrency(p.value),
      },
      {
        headerName: "VAL (SP)",
        field: "csValSp",
        flex: 1.15,
        minWidth: 105,
        headerClass: headerRightLast,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2.5 border-r-0`
            : `${baseCell} font-mono font-semibold !justify-end !pr-2.5 border-r-0`,
        valueFormatter: (p: any) => formatCurrency(p.value),
      },
    ];
  }, [dimension, meta.columnHeader]);

  const itemColumnDefs: ColDef[] = useMemo(
    () => [
      {
        headerName: "SNO.",
        field: "sno",
        flex: 0.45,
        minWidth: 42,
        suppressMovable: true,
        headerClass: headerCenter,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-center`
            : `${baseCell} font-semibold !justify-center`,
        valueFormatter: (p: any) => {
          if (p.node?.isRowPinned?.() || p.value === null || p.value === undefined || p.value === "") return "";
          return String(Math.round(Number(p.value)));
        },
      },
      {
        headerName: "CODE",
        field: "userCode",
        flex: 0.8,
        minWidth: 75,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-2`
            : `${baseCell} font-mono font-semibold !justify-start !pl-2 truncate`,
      },
      {
        headerName: "ITEM NAME",
        field: "itemName",
        flex: 1.5,
        minWidth: 115,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-2`
            : `${baseCell} font-bold !justify-start !pl-2 truncate`,
      },
      {
        headerName: "DESCRIPTION",
        field: "itemDesc",
        flex: 1.4,
        minWidth: 105,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 truncate text-slate-600 dark:text-slate-300`,
      },
      {
        headerName: "DEPT",
        field: "department",
        flex: 0.85,
        minWidth: 70,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 uppercase truncate`,
      },
      {
        headerName: "CATEGORY",
        field: "category",
        flex: 0.95,
        minWidth: 75,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 uppercase truncate`,
      },
      {
        headerName: "SUB CATEGORY",
        field: "subCategory",
        flex: 1.05,
        minWidth: 80,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 uppercase truncate`,
      },
      {
        headerName: "BRAND",
        field: "brand",
        flex: 0.7,
        minWidth: 60,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 truncate`,
      },
      {
        headerName: "SUPPLIER",
        field: "supplierName",
        flex: 1.1,
        minWidth: 85,
        headerClass: headerLeft,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 truncate`,
      },
      {
        headerName: "TYPE",
        field: "itemType",
        flex: 0.6,
        minWidth: 55,
        headerClass: headerCenter,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-center`
            : `${baseCell} font-semibold !justify-center uppercase`,
      },
      {
        headerName: "STATUS",
        field: "activeInactive",
        flex: 0.65,
        minWidth: 60,
        headerClass: headerCenter,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-center`
            : `${baseCell} !justify-center uppercase truncate`,
      },
      {
        headerName: "BRANCHES",
        field: "branchCount",
        flex: 0.65,
        minWidth: 60,
        headerClass: headerCenter,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-center`
            : `${baseCell} font-mono !justify-center`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatNumber(p.value)),
      },
      {
        headerName: "BCP",
        field: "itemBcp",
        flex: 0.65,
        minWidth: 55,
        headerClass: headerRight,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatCurrency(p.value)),
      },
      {
        headerName: "SP",
        field: "itemSp",
        flex: 0.65,
        minWidth: 55,
        headerClass: headerRight,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatCurrency(p.value)),
      },
      {
        headerName: "QTY",
        field: "csQty",
        flex: 0.7,
        minWidth: 60,
        headerClass: headerRight,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2`
            : `${baseCell} font-mono font-semibold !justify-end !pr-2`,
        valueFormatter: (p: any) => formatNumber(p.value),
      },
      {
        headerName: "VAL (BCP)",
        field: "csValBcp",
        flex: 0.9,
        minWidth: 75,
        headerClass: headerRight,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => formatCurrency(p.value),
      },
      {
        headerName: "VAL (SP)",
        field: "csValSp",
        flex: 0.9,
        minWidth: 75,
        headerClass: headerRightLast,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedCell} !justify-end !pr-2 border-r-0`
            : `${baseCell} font-mono font-semibold !justify-end !pr-2 border-r-0`,
        valueFormatter: (p: any) => formatCurrency(p.value),
      },
    ],
    []
  );

  const handleSummaryRowClick = useCallback(
    (event: any) => {
      if (event?.node?.isRowPinned?.()) return;
      const row = event?.data as ClosingStockDimensionRow | undefined;
      if (!row || !row.groupKey) return;
      drillDownToGroup(row.groupKey, row.groupName);
    },
    [drillDownToGroup]
  );

  const activeSummary = selectedGroup ? itemSummary : groupSummary;
  const activeRowsCount = selectedGroup ? itemRows.length : groupRows.length;

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Compact Single-Line Top Toolbar */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left Side */}
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedGroup && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={backToSummary}
                  className="flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                >
                  <ArrowLeft size={12} />
                  <span>All {meta.plural}</span>
                </button>
                <div className="flex items-center gap-1.5 h-7 px-2 rounded-md bg-primary/10 border border-primary/20 text-primary dark:text-sky-400">
                  <Tag size={12} className="shrink-0" />
                  <span className="text-[11px] font-black truncate max-w-[220px] uppercase">
                    {selectedGroup.groupName}
                  </span>
                </div>
              </div>
            )}

            {selectedGroup ? (
              <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <Package size={12} className="text-primary shrink-0" />
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {itemRows.length.toLocaleString()} / {itemSummary.totalRecords.toLocaleString()} Items
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <Layers size={12} className="text-primary shrink-0" />
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {groupSummary.totalGroups.toLocaleString()} {meta.plural}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300">
              <Database size={12} className="text-blue-500 shrink-0" />
              <span className="text-[10px] font-medium text-blue-700/80 dark:text-blue-400">
                Qty:
              </span>
              <span className="text-[11px] font-black text-blue-900 dark:text-blue-200">
                {formatNumber(activeSummary.totalQty)}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-1 h-7 px-2 rounded-md bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/40 text-indigo-800 dark:text-indigo-300">
              <span className="text-[10px] font-medium text-indigo-700/80 dark:text-indigo-400">
                BCP:
              </span>
              <span className="text-[11px] font-black text-indigo-900 dark:text-indigo-200">
                ₹{formatCurrency(activeSummary.totalValBcp)}
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                SP:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                ₹{formatCurrency(activeSummary.totalValSp)}
              </span>
            </div>
          </div>

          {/* Right Side */}
          <div className="flex flex-wrap items-center gap-1.5">
            {availableMonths.length > 0 && (
              <select
                value={monthYear}
                onChange={(e) => setMonthYear(e.target.value)}
                title="Select Closing Stock Month"
                className="h-7 px-2 rounded-md text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-primary"
              >
                {availableMonths.map((m) => (
                  <option key={m.monthYear} value={m.monthYear}>
                    {m.monthYear} ({m.reportDate}
                    {m.branchCount != null ? ` • ${m.branchCount} br` : ""})
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex items-center">
              <Search size={12} className="absolute left-2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleApplyBar();
                  }
                }}
                placeholder={
                  selectedGroup ? "Search item, category, desc..." : meta.searchPlaceholder
                }
                className="h-7 w-40 sm:w-48 pl-6 pr-6 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-[11px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-primary focus:bg-white dark:focus:bg-slate-900 transition-all"
              />
              {draftSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftSearch("");
                    if (appliedFilters.search) {
                      applyFilters({ search: "" });
                    }
                  }}
                  className="absolute right-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={11} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowFiltersBar((prev) => !prev)}
              className={`flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                showFiltersBar || activeFiltersCount > 0
                  ? "bg-primary text-white border-transparent shadow-xs"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60"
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

            {selectedGroup && (
              <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                <label
                  htmlFor="dim-closing-row-limit"
                  className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase"
                >
                  Rows:
                </label>
                <select
                  id="dim-closing-row-limit"
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value={100}>100</option>
                  <option value={250}>250</option>
                  <option value={500}>500</option>
                  <option value={1000}>1000</option>
                  <option value={2000}>2000</option>
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={refreshData}
              title="Refresh Data"
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
            >
              <RefreshCw size={12} className={isFetching ? "animate-spin text-primary" : ""} />
            </button>

            <button
              type="button"
              onClick={exportToExcel}
              disabled={activeRowsCount === 0 || isExporting}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isExporting ? (
                <Loader2 size={12} className="animate-spin text-emerald-600 dark:text-emerald-400" />
              ) : (
                <FileSpreadsheet size={12} className="text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{isExporting ? "Exporting..." : "Excel"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Unified Inline Filter Bar */}
      <ReportFilterBar
        show={showFiltersBar}
        values={draftBarValues}
        applied={appliedBarValues}
        onChange={setDraftBarValues}
        onApply={handleApplyBar}
        onReset={handleResetAll}
        onRemoveApplied={handleRemoveApplied}
        onClose={() => setShowFiltersBar(false)}
        hasPendingChanges={hasPendingChanges}
        activeFiltersCount={activeFiltersCount}
        showDateRange={false}
        showBranches={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showStatus={true}
        showSourcing={true}
        showItemCode={true}
      />

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoading && activeRowsCount === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                {selectedGroup
                  ? `Loading Items for ${selectedGroup.groupName}...`
                  : `Loading ${meta.label}-Wise Closing Stock...`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating monthly closing stock from database
              </p>
            </div>
          ) : activeRowsCount === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Layers size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Closing Stock Data Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching records for the selected month or filters.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              {selectedGroup ? (
                <GridTable
                  rowData={itemRows}
                  columnDefs={itemColumnDefs}
                  pinnedBottomRowData={itemPinnedBottomRow}
                  compact={true}
                  height="100%"
                  showToolbar={false}
                  autoSizeColumns={false}
                  onLoadMore={loadMoreItems}
                  loading={isLoading}
                  isLoadingMore={isFetching && itemRows.length > 0}
                  reportHeader={{
                    RptName: `${meta.label}: ${selectedGroup.groupName} - Item-Wise Closing Stock`,
                  }}
                  getRowId={(params: any) =>
                    params.node?.isRowPinned && params.node.isRowPinned()
                      ? "pinned-bottom-dim-item-total"
                      : `${params.data?.userCode}_${params.data?.itemDetCode}`
                  }
                />
              ) : (
                <GridTable
                  rowData={groupRows}
                  columnDefs={summaryColumnDefs}
                  pinnedBottomRowData={groupPinnedBottomRow}
                  compact={true}
                  height="100%"
                  showToolbar={false}
                  autoSizeColumns={false}
                  loading={isLoading}
                  onRowClick={handleSummaryRowClick}
                  reportHeader={{
                    RptName: `${meta.label} Wise Monthly Closing Stock (${monthYear || ""})`,
                  }}
                  getRowId={(params: any) =>
                    params.node?.isRowPinned && params.node.isRowPinned()
                      ? "pinned-bottom-dim-total"
                      : `dim-${params.data?.groupKey}`
                  }
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
