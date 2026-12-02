import { useMemo, useState, useCallback, useEffect } from "react";
import {
  CalendarRange,
  Database,
  FileSpreadsheet,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  TrendingUp,
  X,
} from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import ReportFilterBar, {
  type FilterKey,
  type ReportFilterValues,
} from "../../../components/filters/ReportFilterBar";
import { DCSI_MONTHS, type DcsiMonth } from "../data/monthlyDcsiAsonData";
import { useMonthlyDcsiAson } from "../hooks/useMonthlyDcsiAson";

const formatInt = (val: any) => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (Number.isNaN(n)) return "";
  return Math.round(n).toLocaleString("en-IN");
};

const formatCurrency = (val: any) => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (Number.isNaN(n)) return "";
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatPct = (val: any) => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (Number.isNaN(n)) return "";
  return `${n.toFixed(4)}%`;
};

export default function MonthlyDcsiAsonReport() {
  const {
    rows,
    pinnedBottomRowData,
    summaryMetrics,
    limit,
    setLimit,
    loadMore,
    appliedFilters,
    applyFilters,
    resetFilters,
    activeFiltersCount,
    isLoading,
    isFetching,
    isExporting,
    refreshData,
    exportToExcel,
  } = useMonthlyDcsiAson();

  const [selectedMonth, setSelectedMonth] = useState<"ALL" | DcsiMonth>("ALL");
  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [draftSearch, setDraftSearch] = useState(appliedFilters.search);
  const [draftBarValues, setDraftBarValues] = useState<ReportFilterValues>({
    startDate: "",
    endDate: "",
    branches: appliedFilters.branches,
    departments: appliedFilters.departments,
    categories: appliedFilters.categories,
    subcategories: appliedFilters.subcategories,
    sourcing: appliedFilters.sourcing,
  });

  useEffect(() => {
    setDraftSearch(appliedFilters.search);
    setDraftBarValues({
      startDate: "",
      endDate: "",
      branches: appliedFilters.branches,
      departments: appliedFilters.departments,
      categories: appliedFilters.categories,
      subcategories: appliedFilters.subcategories,
      sourcing: appliedFilters.sourcing,
    });
  }, [appliedFilters]);

  const appliedBarValues = useMemo<ReportFilterValues>(
    () => ({
      startDate: "",
      endDate: "",
      branches: appliedFilters.branches,
      departments: appliedFilters.departments,
      categories: appliedFilters.categories,
      subcategories: appliedFilters.subcategories,
      sourcing: appliedFilters.sourcing,
    }),
    [appliedFilters]
  );

  const hasPendingChanges = useMemo(() => {
    const sameList = (a: any[] = [], b: any[] = []) =>
      a.length === b.length && a.every((item, idx) => item.value === b[idx]?.value);
    return (
      draftSearch.trim() !== appliedFilters.search.trim() ||
      !sameList(draftBarValues.branches, appliedFilters.branches) ||
      !sameList(draftBarValues.departments, appliedFilters.departments) ||
      !sameList(draftBarValues.categories, appliedFilters.categories) ||
      !sameList(draftBarValues.subcategories, appliedFilters.subcategories) ||
      !sameList(draftBarValues.sourcing, appliedFilters.sourcing)
    );
  }, [draftSearch, appliedFilters, draftBarValues]);

  const handleApplyFilters = useCallback(() => {
    applyFilters({
      branches: draftBarValues.branches,
      departments: draftBarValues.departments,
      categories: draftBarValues.categories,
      subcategories: draftBarValues.subcategories || [],
      sourcing: draftBarValues.sourcing || [],
      search: draftSearch.trim(),
    });
  }, [applyFilters, draftBarValues, draftSearch]);

  const handleResetFilters = useCallback(() => {
    setDraftSearch("");
    resetFilters();
  }, [resetFilters]);

  const handleRemoveApplied = useCallback(
    (key: FilterKey, value?: string | number) => {
      if (
        key === "branches" ||
        key === "departments" ||
        key === "categories" ||
        key === "subcategories" ||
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

  const visibleMonths: readonly DcsiMonth[] = useMemo(
    () => (selectedMonth === "ALL" ? DCSI_MONTHS : [selectedMonth]),
    [selectedMonth]
  );

  const columnDefs: ColDef[] = useMemo(() => {
    const dimHeader =
      "bg-amber-100 dark:bg-amber-950/60 text-slate-900 dark:text-amber-100 font-bold text-[11px] border-r border-slate-300 dark:border-slate-700 whitespace-nowrap";
    const metricHeader =
      "bg-sky-100 dark:bg-slate-800 text-slate-900 dark:text-sky-100 font-bold text-[11px] text-right border-r border-slate-300 dark:border-slate-700 whitespace-nowrap";
    const pinnedBottomCell =
      "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-300 dark:border-slate-700 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center overflow-hidden whitespace-nowrap";
    const baseCell =
      "text-xs border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center overflow-hidden whitespace-nowrap";

    const dimensionCols: ColDef[] = [
      {
        headerName: "Branch_Code",
        field: "branchCode",
        width: 120,
        minWidth: 115,
        wrapHeaderText: false,
        pinned: "left",
        headerClass: dimHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-center`
            : `${baseCell} font-mono font-semibold !justify-center`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : String(p.value ?? "")),
      },
      {
        headerName: "Branch_Name",
        field: "branchName",
        width: 220,
        minWidth: 200,
        wrapHeaderText: false,
        pinned: "left",
        headerClass: dimHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-start !pl-2.5`
            : `${baseCell} font-bold !justify-start !pl-2.5 truncate`,
      },
      {
        headerName: "City",
        field: "city",
        width: 120,
        minWidth: 100,
        wrapHeaderText: false,
        headerClass: dimHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 uppercase truncate`,
      },
      {
        headerName: "State",
        field: "state",
        width: 120,
        minWidth: 100,
        wrapHeaderText: false,
        headerClass: dimHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 uppercase truncate`,
      },
      {
        headerName: "Department",
        field: "department",
        width: 135,
        minWidth: 120,
        wrapHeaderText: false,
        headerClass: dimHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-start !pl-2`
            : `${baseCell} font-semibold !justify-start !pl-2 uppercase truncate`,
      },
      {
        headerName: "Category",
        field: "category",
        width: 155,
        minWidth: 135,
        wrapHeaderText: false,
        headerClass: dimHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 uppercase truncate`,
      },
      {
        headerName: "Sub_Category",
        field: "subCategory",
        width: 195,
        minWidth: 160,
        wrapHeaderText: false,
        headerClass: dimHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-start !pl-2`
            : `${baseCell} !justify-start !pl-2 uppercase truncate`,
      },
      {
        headerName: "Imp_Local",
        field: "impLocal",
        width: 110,
        minWidth: 95,
        wrapHeaderText: false,
        headerClass: dimHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-center`
            : `${baseCell} font-semibold !justify-center uppercase`,
      },
    ];

    const totalCols: ColDef[] = [
      {
        headerName: "Total_Sale_Qty",
        field: "totalSaleQty",
        width: 140,
        minWidth: 125,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono font-semibold !justify-end !pr-2`,
        valueFormatter: (p: any) => formatInt(p.value),
      },
      {
        headerName: "Total_Sale_Val",
        field: "totalSaleVal",
        width: 170,
        minWidth: 150,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono font-semibold !justify-end !pr-2`,
        valueFormatter: (p: any) => formatCurrency(p.value),
      },
      {
        headerName: "Total_Sale_Val_Contb%",
        field: "totalSaleValContbPct",
        width: 190,
        minWidth: 175,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatPct(p.value)),
      },
    ];

    const monthCols: ColDef[] = visibleMonths.flatMap((m) => [
      {
        headerName: `${m}_OSQ`,
        field: `${m}.osq`,
        width: 115,
        minWidth: 105,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => formatInt(p.value),
      },
      {
        headerName: `${m}_OSV`,
        field: `${m}.osv`,
        width: 155,
        minWidth: 140,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => formatCurrency(p.value),
      },
      {
        headerName: `${m}_Stock Contb%`,
        field: `${m}.stockContbPct`,
        width: 155,
        minWidth: 145,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatPct(p.value)),
      },
      {
        headerName: `${m}_Dept OSV Contb%`,
        field: `${m}.deptOsvContbPct`,
        width: 180,
        minWidth: 165,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatPct(p.value)),
      },
      {
        headerName: `${m}_STIQ`,
        field: `${m}.stiq`,
        width: 115,
        minWidth: 105,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => formatInt(p.value),
      },
      {
        headerName: `${m}_STIV`,
        field: `${m}.stiv`,
        width: 155,
        minWidth: 140,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => formatCurrency(p.value),
      },
      {
        headerName: `${m}_Sale Qty`,
        field: `${m}.saleQty`,
        width: 125,
        minWidth: 115,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono font-semibold !justify-end !pr-2`,
        valueFormatter: (p: any) => formatInt(p.value),
      },
      {
        headerName: `${m}_Sale Val`,
        field: `${m}.saleVal`,
        width: 155,
        minWidth: 140,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono font-semibold !justify-end !pr-2`,
        valueFormatter: (p: any) => formatCurrency(p.value),
      },
      {
        headerName: `${m}_Sale Val Contb%`,
        field: `${m}.saleValContbPct`,
        width: 165,
        minWidth: 155,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatPct(p.value)),
      },
      {
        headerName: `${m}_Dept Sale Val Contb%`,
        field: `${m}.deptSaleValContbPct`,
        width: 195,
        minWidth: 180,
        wrapHeaderText: false,
        headerClass: metricHeader,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? `${pinnedBottomCell} !justify-end !pr-2 font-mono`
            : `${baseCell} font-mono !justify-end !pr-2`,
        valueFormatter: (p: any) => (p.node?.isRowPinned?.() ? "" : formatPct(p.value)),
      },
    ]);

    return [...dimensionCols, ...totalCols, ...monthCols];
  }, [visibleMonths]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Compact Single-Line Top Toolbar */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left Side: Rows Badge + KPI Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Layers size={12} className="text-primary shrink-0" />
              <span className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                {rows.length.toLocaleString()} / {summaryMetrics.totalRecords.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Sale Qty:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                {formatInt(summaryMetrics.totalSaleQty)}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-1 h-7 px-2 rounded-md bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300">
              <Database size={12} className="text-blue-500 shrink-0" />
              <span className="text-[10px] font-medium text-blue-700/80 dark:text-blue-400">
                Sale Val:
              </span>
              <span className="text-[11px] font-black text-blue-900 dark:text-blue-200">
                ₹{formatCurrency(summaryMetrics.totalSaleVal)}
              </span>
            </div>
          </div>

          {/* Right Side: Month Filter + Search + Filters + Rows + Refresh + Excel */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
              <CalendarRange size={12} className="text-primary shrink-0" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value as "ALL" | DcsiMonth)}
                className="bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                title="Filter Displayed Months"
              >
                <option value="ALL">All Months (Apr–Nov)</option>
                {DCSI_MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m} Only
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex items-center">
              <Search size={12} className="absolute left-2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleApplyFilters();
                }}
                placeholder="Search branch, dept, subcat..."
                className="h-7 w-40 sm:w-48 pl-6 pr-6 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-[11px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-primary focus:bg-white dark:focus:bg-slate-900 transition-all"
              />
              {draftSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftSearch("");
                    if (appliedFilters.search) applyFilters({ search: "" });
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

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
              <label
                htmlFor="dcsi-row-limit"
                className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase"
              >
                Rows:
              </label>
              <select
                id="dcsi-row-limit"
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
              disabled={rows.length === 0 || isExporting}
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

      {/* Inline Filter Bar */}
      <ReportFilterBar
        show={showFiltersBar}
        values={draftBarValues}
        applied={appliedBarValues}
        onChange={setDraftBarValues}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        onRemoveApplied={handleRemoveApplied}
        onClose={() => setShowFiltersBar(false)}
        hasPendingChanges={hasPendingChanges}
        activeFiltersCount={activeFiltersCount}
        showDateRange={false}
        showBranches={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showSourcing={true}
      />

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoading && rows.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Loading Monthly DCSI Ason Data...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating monthly stock &amp; sales from internal database
              </p>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Layers size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Monthly DCSI Ason Data Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching records for the selected filters.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <GridTable
                rowData={rows}
                columnDefs={columnDefs}
                pinnedBottomRowData={pinnedBottomRowData}
                compact={true}
                height="100%"
                headerHeight={42}
                showToolbar={false}
                autoSizeColumns={false}
                onLoadMore={loadMore}
                loading={isLoading}
                isLoadingMore={isFetching && rows.length > 0}
                reportHeader={{
                  RptName: "Monthly DCSI Ason Report",
                }}
                getRowId={(params: any) =>
                  params.node?.isRowPinned && params.node.isRowPinned()
                    ? "pinned-bottom-dcsi-grand-total"
                    : String(params.data?.id)
                }
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
