import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo, useState, useCallback, useEffect } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Package,
  RefreshCw,
  Store,
  TrendingUp,
} from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import ReportFilterBar, {
  type FilterKey,
  type ReportFilterValues,
} from "../../../components/filters/ReportFilterBar";
import { useBranchMonthlySale } from "../hooks/useBranchMonthlySale";
import type { BranchMonthlySaleRow } from "../services/branchMonthlySale.api";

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

export default function BranchMonthlySaleReport() {
  const {
    selectedBranch,
    drillDownToBranch,
    backToBranches,
    monthYear,
    availableMonths,
    setMonthYear,
    branchRows,
    branchPinnedBottomRow,
    branchSummary,
    branchDetails,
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
  } = useBranchMonthlySale();

  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [draftBarValues, setDraftBarValues] = useState<ReportFilterValues>({
    startDate: "",
    endDate: "",
    itemCode: appliedFilters.itemCode,
    branches: appliedFilters.branches,
    states: appliedFilters.states,
    cities: appliedFilters.cities,
    departments: appliedFilters.departments,
    categories: appliedFilters.categories,
    subcategories: appliedFilters.subcategories,
    status: appliedFilters.status,
    sourcing: appliedFilters.sourcing,
  });

  useEffect(() => {
    setDraftBarValues({
      startDate: "",
      endDate: "",
      itemCode: appliedFilters.itemCode,
      branches: appliedFilters.branches,
      states: appliedFilters.states,
      cities: appliedFilters.cities,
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
      states: appliedFilters.states,
      cities: appliedFilters.cities,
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
      (draftBarValues.itemCode || "") !== appliedFilters.itemCode ||
      !sameList(draftBarValues.branches, appliedFilters.branches) ||
      !sameList(draftBarValues.states, appliedFilters.states) ||
      !sameList(draftBarValues.cities, appliedFilters.cities) ||
      !sameList(draftBarValues.departments, appliedFilters.departments) ||
      !sameList(draftBarValues.categories, appliedFilters.categories) ||
      !sameList(draftBarValues.subcategories, appliedFilters.subcategories) ||
      !sameList(draftBarValues.status, appliedFilters.status) ||
      !sameList(draftBarValues.sourcing, appliedFilters.sourcing)
    );
  }, [draftBarValues, appliedFilters]);

  const handleApplyBar = useCallback(() => {
    applyFilters({
      itemCode: (draftBarValues.itemCode || "").trim(),
      branches: draftBarValues.branches,
      states: draftBarValues.states || [],
      cities: draftBarValues.cities || [],
      departments: draftBarValues.departments,
      categories: draftBarValues.categories,
      subcategories: draftBarValues.subcategories || [],
      status: draftBarValues.status || [],
      sourcing: draftBarValues.sourcing || [],
      search: "",
    });
  }, [applyFilters, draftBarValues]);

  const handleResetAll = useCallback(() => {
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
        key === "states" ||
        key === "cities" ||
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

  const branchColumnDefs: ColDef[] = useMemo(
    () => [
      {
        headerName: "SNO.",
        field: "sno",
        pinned: "left",
        width: 72,
        sortable: true,
        headerClass: headerCenter,
        valueFormatter: (p: any) =>
          p.node?.isRowPinned() || p.value === null || p.value === undefined || p.value === ""
            ? ""
            : String(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-center bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-center text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Branch Code",
        field: "branchCode",
        pinned: "left",
        width: 115,
        sortable: true,
        headerClass: headerCenter,
        valueFormatter: (p: any) =>
          p.node?.isRowPinned() || p.value === null || p.value === undefined || p.value === ""
            ? ""
            : String(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-center bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-mono font-bold text-center text-sky-700 dark:text-sky-400 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Branch Name (Click to Drill Down)",
        field: "branchName",
        pinned: "left",
        width: 260,
        sortable: true,
        headerClass: headerLeft,
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-left bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700"
            : "font-bold text-left border-r border-slate-300 dark:border-slate-700",
        cellRenderer: (params: any) => {
          if (params.node.isRowPinned()) return params.value;
          const row = params.data as BranchMonthlySaleRow;
          return (
            <button
              type="button"
              onClick={() => drillDownToBranch(Number(row.branchCode), row.branchName)}
              className="w-full flex items-center justify-between gap-2 text-left text-primary dark:text-sky-400 hover:underline font-bold cursor-pointer group"
              title={`View item-wise monthly sale for ${row.branchName}`}
            >
              <span className="truncate">{params.value}</span>
              <ChevronRight
                size={13}
                className="shrink-0 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"
              />
            </button>
          );
        },
      },
      {
        headerName: "State",
        field: "state",
        width: 135,
        sortable: true,
        headerClass: headerLeft,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "City",
        field: "city",
        width: 130,
        sortable: true,
        headerClass: headerLeft,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Grade",
        field: "storeGrade",
        width: 85,
        sortable: true,
        headerClass: headerCenter,
        cellClass:
          "text-center text-xs font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Unique Items",
        field: "uniqueItems",
        width: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatNumber(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Sale Qty",
        field: "saleQty",
        width: 125,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatNumber(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-emerald-700 dark:text-emerald-300 bg-emerald-50/30 dark:bg-emerald-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Gross Sale",
        field: "grossSaleValue",
        width: 145,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Discount",
        field: "discountValue",
        width: 125,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-medium text-right text-amber-700 dark:text-amber-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Net Sale",
        field: "netSaleInclCoupon",
        width: 155,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-blue-100/80 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-blue-700 dark:text-blue-300 bg-blue-50/30 dark:bg-blue-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "COGS",
        field: "cogsValue",
        width: 145,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Margin",
        field: "marginValueInclCoupon",
        width: 145,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-indigo-700 dark:text-indigo-300 bg-indigo-50/30 dark:bg-indigo-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Margin %",
        field: "marginPercent",
        width: 110,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => {
          if (p.value === null || p.value === undefined || p.value === "") return "";
          const num = Number(p.value);
          return Number.isNaN(num) ? "" : `${num.toFixed(2)}%`;
        },
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800"
            : "font-bold text-right text-slate-700 dark:text-slate-200",
      },
    ],
    [drillDownToBranch]
  );

  const itemColumnDefs: ColDef[] = useMemo(
    () => [
      {
        headerName: "SNO.",
        field: "sno",
        pinned: "left",
        width: 72,
        sortable: true,
        headerClass: headerCenter,
        valueFormatter: (p: any) =>
          p.node?.isRowPinned() || p.value === null || p.value === undefined || p.value === ""
            ? ""
            : String(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-center bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-center text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Item Code",
        field: "userCode",
        pinned: "left",
        width: 140,
        sortable: true,
        headerClass: headerCenter,
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-left bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-mono font-bold text-center text-primary dark:text-sky-400 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Item Name",
        field: "itemName",
        pinned: "left",
        width: 240,
        sortable: true,
        headerClass: headerLeft,
        cellClass:
          "font-semibold text-xs text-slate-800 dark:text-slate-100 border-r border-slate-300 dark:border-slate-700",
      },
      {
        headerName: "Department",
        field: "department",
        width: 145,
        sortable: true,
        headerClass: headerLeft,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Category",
        field: "category",
        width: 150,
        sortable: true,
        headerClass: headerLeft,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Sub Category",
        field: "subCategory",
        width: 160,
        sortable: true,
        headerClass: headerLeft,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Brand",
        field: "brand",
        width: 125,
        sortable: true,
        headerClass: headerLeft,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Size",
        field: "size",
        width: 110,
        sortable: true,
        headerClass: headerCenter,
        cellClass:
          "text-center text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Sourcing",
        field: "itemType",
        width: 100,
        sortable: true,
        headerClass: headerCenter,
        cellClass:
          "text-center text-xs font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Status",
        field: "activeInactive",
        width: 105,
        sortable: true,
        headerClass: headerCenter,
        cellClass:
          "text-center text-xs font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Sale Qty",
        field: "saleQty",
        width: 115,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatNumber(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-emerald-700 dark:text-emerald-300 bg-emerald-50/30 dark:bg-emerald-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Gross Sale",
        field: "grossSaleValue",
        width: 135,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass:
          "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Discount",
        field: "discountValue",
        width: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass:
          "font-medium text-right text-amber-700 dark:text-amber-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Net Sale",
        field: "netSaleInclCoupon",
        width: 145,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-blue-100/80 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-blue-700 dark:text-blue-300 bg-blue-50/30 dark:bg-blue-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "COGS",
        field: "cogsValue",
        width: 135,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass:
          "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Margin",
        field: "marginValueInclCoupon",
        width: 135,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (params: any) =>
          params.node.isRowPinned()
            ? "font-black text-right bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-indigo-700 dark:text-indigo-300 bg-indigo-50/30 dark:bg-indigo-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Margin %",
        field: "marginPercent",
        width: 105,
        sortable: true,
        type: "numericColumn",
        headerClass: headerRight,
        valueFormatter: (p: any) => {
          if (p.value === null || p.value === undefined || p.value === "") return "";
          const num = Number(p.value);
          return Number.isNaN(num) ? "" : `${num.toFixed(2)}%`;
        },
        cellClass: "font-bold text-right text-slate-700 dark:text-slate-200",
      },
    ],
    []
  );

  const activeRows = selectedBranch ? itemRows : branchRows;
  const activeSummaryQty = selectedBranch ? itemSummary.totalQty : branchSummary.totalQty;

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedBranch && (
              <button
                type="button"
                onClick={backToBranches}
                className="flex items-center gap-1 h-7 px-2.5 rounded-md bg-primary text-white text-[11px] font-bold hover:opacity-90 transition-all cursor-pointer"
              >
                <ArrowLeft size={12} />
                <span>All Branches</span>
              </button>
            )}

            {monthYear && (
              <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Month:
                </span>
                <span className="text-slate-800 dark:text-slate-100 font-bold text-[11px]">
                  {monthYear}
                </span>
              </div>
            )}

            {selectedBranch ? (
              <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200">
                <Store size={12} className="text-sky-600 shrink-0" />
                <span className="text-[11px] font-bold truncate max-w-[190px]">
                  {branchDetails?.branchName || selectedBranch.branchName}
                </span>
                <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                  ({itemRows.length.toLocaleString()} /{" "}
                  {itemSummary.totalRecords.toLocaleString()} items)
                </span>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <Store size={12} className="text-primary shrink-0" />
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                    {branchSummary.totalBranches.toLocaleString()} Branches
                  </span>
                </div>
                <div className="hidden md:flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <Package size={12} className="text-slate-500 shrink-0" />
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    {branchSummary.totalUniqueItems.toLocaleString()} SKUs
                  </span>
                </div>
              </>
            )}

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Qty:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                {formatNumber(activeSummaryQty)}
              </span>
            </div>
          </div>
        }
        showFiltersBar={showFiltersBar}
        onToggleFilters={() => setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={activeFiltersCount}
        rowLimit={
          selectedBranch
            ? {
                id: "branch-monthly-sale-item-limit",
                value: limit,
                onChange: setLimit,
                options: [100, 250, 500, 1000, 2000],
              }
            : undefined
        }
        onRefresh={refreshData}
        isRefreshing={isFetching}
        onExport={exportToExcel}
        exportDisabled={activeRows.length === 0 || isExporting}
        isExporting={isExporting}
      />

      <ReportFilterBar
        show={showFiltersBar}
        showDateRange={false}
        showMonthSelect={true}
        monthOptions={availableMonths.map((m) => ({
          value: m.monthYear,
          label: m.monthYear,
        }))}
        selectedMonth={monthYear}
        onMonthChange={setMonthYear}
        showBranches={!selectedBranch}
        showStates={!selectedBranch}
        showCities={!selectedBranch}
        showDepartments={!!selectedBranch}
        showCategories={!!selectedBranch}
        showSubcategories={!!selectedBranch}
        showStatus={!!selectedBranch}
        showSourcing={!!selectedBranch}
        showItemCode={!!selectedBranch}
        values={draftBarValues}
        applied={appliedBarValues}
        onChange={setDraftBarValues}
        onApply={handleApplyBar}
        onReset={handleResetAll}
        onRemoveApplied={handleRemoveApplied}
        onClose={() => setShowFiltersBar(false)}
        hasPendingChanges={hasPendingChanges}
        activeFiltersCount={activeFiltersCount}
      />

      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoading && activeRows.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                {selectedBranch
                  ? `Loading Item-Wise Monthly Sale for ${selectedBranch.branchName}...`
                  : "Loading Branch-Wise Monthly Sale..."}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating monthly sales data from database
              </p>
            </div>
          ) : activeRows.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Store size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Monthly Sale Data Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching records for the selected month and filters.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              {selectedBranch ? (
                <GridTable
                  rowData={itemRows}
                  columnDefs={itemColumnDefs}
                  pinnedBottomRowData={itemPinnedBottomRow ? [itemPinnedBottomRow] : []}
                  compact={true}
                  height="100%"
                  showToolbar={false}
                  autoSizeColumns={false}
                  onLoadMore={loadMoreItems}
                  loading={isLoading}
                  isLoadingMore={isFetching && itemRows.length > 0}
                  getRowId={(params: any) =>
                    params.node?.isRowPinned && params.node.isRowPinned()
                      ? "pinned-bottom-row"
                      : `${params.data?.userCode}_${params.data?.sno}`
                  }
                />
              ) : (
                <GridTable
                  rowData={branchRows}
                  columnDefs={branchColumnDefs}
                  pinnedBottomRowData={branchPinnedBottomRow ? [branchPinnedBottomRow] : []}
                  compact={true}
                  height="100%"
                  showToolbar={false}
                  autoSizeColumns={false}
                  loading={isLoading}
                  getRowId={(params: any) =>
                    params.node?.isRowPinned && params.node.isRowPinned()
                      ? "pinned-bottom-row"
                      : `branch_${params.data?.branchCode}`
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
