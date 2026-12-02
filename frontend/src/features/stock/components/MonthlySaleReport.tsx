import { useRef, useMemo, useState } from "react";
import GridTable from "../../../components/GridTable/GridTable";
import {
  ColumnToggler,
  useColumnVisibility,
} from "../../../components/GridTable/ColumnToggler";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import {
  Package,
  ShoppingCart,
  Search,
  RefreshCw,
  FileSpreadsheet,
  TrendingUp,
  LayoutGrid,
  BarChart2,
  Layers,
  Loader2,
  SlidersHorizontal,
} from "lucide-react";
import type { useMonthlySaleReport } from "../hooks/useMonthlySaleReport";
import Button from "../../../components/ui/CustomButton";
import MetricCard from "../../../components/ui/MetricCard";
import SummaryCards from "./SummaryCards";
import SummaryBands from "./SummaryBands";
import { triggerExcelExport } from "../../../utils/exportHelper";

interface Props {
  reportsState: ReturnType<typeof useMonthlySaleReport>;
}

export default function MonthlySaleReport({ reportsState }: Props) {
  const gridRef = useRef<any>(null);
  const gridApiRef = useRef<any>(null);

  const [viewMode, setViewMode] = useState<"table" | "cards" | "bands">(
    "table",
  );
  const [cardSearch, setCardSearch] = useState("");

  const {
    serverHeaders,
    rowData,
    isLoadingGrid,
    totalRecords,
    page,
    limit,
    summaryData,
    filterSku,
    setFilterSku,
    handleApplyFilter,
    handleResetFilter,
    handleLimitChange,
    loadMore,
  } = reportsState;

  const searchedRows = useMemo(() => {
    if (!cardSearch.trim()) return rowData;
    const term = cardSearch.toLowerCase().trim();
    return rowData.filter((row: any) => {
      return (
        String(row.Department || "")
          .toLowerCase()
          .includes(term) ||
        String(row.Category || "")
          .toLowerCase()
          .includes(term) ||
        String(row.Sub_category || "")
          .toLowerCase()
          .includes(term) ||
        String(row.Item_Det_Code || "")
          .toLowerCase()
          .includes(term) ||
        String(row.Branch_Code || "")
          .toLowerCase()
          .includes(term)
      );
    });
  }, [rowData, cardSearch]);

  const rawColumnDefs = useMemo(() => {
    if (!serverHeaders || serverHeaders.length === 0) {
      return [
        {
          headerName: "Department",
          field: "Department",
          width: 140,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "Category",
          field: "Category",
          width: 140,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "Sub_category",
          field: "Sub_category",
          width: 140,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "Origin",
          field: "Oigin",
          width: 120,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "Branch_Code",
          field: "Branch_Code",
          width: 130,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "User_Code",
          field: "User_Code",
          width: 120,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "Item_Det_Code",
          field: "Item_Det_Code",
          width: 150,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "Fin_Year",
          field: "Fin_Year",
          width: 120,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "Month_Key",
          field: "Month_Key",
          width: 120,
          sortable: true,
          filter: "agTextColumnFilter",
        },
        {
          headerName: "Opening",
          field: "Opening",
          width: 130,
          sortable: true,
          type: "numericColumn",
          filter: "agNumberColumnFilter",
        },
        {
          headerName: "SaleQty",
          field: "SaleQty",
          width: 130,
          sortable: true,
          type: "numericColumn",
          filter: "agNumberColumnFilter",
        },
        {
          headerName: "SaleVal",
          field: "SaleVal",
          width: 140,
          sortable: true,
          type: "numericColumn",
          filter: "agNumberColumnFilter",
        },
      ];
    }

    return serverHeaders.map((hdr) => {
      const lower = hdr.toLowerCase();
      const isNumberCol =
        lower.includes("qty") ||
        lower.includes("val") ||
        lower.includes("stock") ||
        lower.includes("opening") ||
        lower.includes("sale") ||
        lower.includes("closing") ||
        lower.includes("amount");

      return {
        headerName: hdr,
        field: hdr,
        width: 140,
        sortable: true,
        filter: isNumberCol ? "agNumberColumnFilter" : "agTextColumnFilter",
        type: isNumberCol ? "numericColumn" : undefined,
        cellRenderer: (params: any) => {
          const val = params.data?.[hdr] ?? params.value;
          if (val === null || val === undefined) return "-";
          if (typeof val === "number") {
            return (
              <span
                className={`font-semibold ${lower.includes("sale") ? "text-emerald-600 font-bold" : "text-slate-800"}`}
              >
                {val.toLocaleString()}
              </span>
            );
          }
          return (
            <span className="font-medium text-slate-800">{String(val)}</span>
          );
        },
      };
    });
  }, [serverHeaders]);

  const { columnDefs, hiddenColumns, onToggleColumn, toolbarColumns } =
    useColumnVisibility(rawColumnDefs, "column_visibility_monthly_sale");

  const activeColumnDefs = useMemo(() => {
    return columnDefs.map((col: any) => {
      const hasDataInGrid =
        rowData.length === 0 ||
        rowData.some(
          (row: any) =>
            row[col.field] !== null &&
            row[col.field] !== undefined &&
            row[col.field] !== "",
        );
      return {
        ...col,
        hide: col.hide || !hasDataInGrid,
      };
    });
  }, [columnDefs, rowData]);

  const handleExport = () => {
    triggerExcelExport("monthly-sale", {
      selectedBranches: reportsState.localFilters.applied.branches,
      selectedCategories: reportsState.localFilters.applied.categories,
      selectedSubCategories: [],
      selectedDepartments: reportsState.localFilters.applied.departments,
      startDate: reportsState.localFilters.applied.startDate,
      endDate: reportsState.localFilters.applied.endDate,
    });
  };

  return (
    <div className="space-y-2 flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn">
      {/* Metrics Header Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <MetricCard
          title="Total Opening"
          count={summaryData?.totalOpening || 0}
          icon={<Package size={15} />}
          color="blue"
        />
        <MetricCard
          title="Total Sale Qty"
          count={summaryData?.totalSaleQty || 0}
          icon={<ShoppingCart size={15} />}
          color="emerald"
        />
        <MetricCard
          title="Total Sale Val"
          count={summaryData?.totalSaleVal || 0}
          prefix="₹"
          icon={<TrendingUp size={15} />}
          color="violet"
        />
      </div>

      {/* Grid Data Section - Styled identically to Summary */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] p-2.5 shadow-2xs relative flex-1 min-h-0 flex flex-col">
        {/* Controls Header Row */}
        <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0 flex-wrap gap-2">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-bold flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            <span>
              Loaded {rowData.length} of {totalRecords.toLocaleString()} monthly
              sale lines
            </span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Search Input for Cards / Bands view */}
            {viewMode === "cards" || viewMode === "bands" ? (
              <div className="relative shrink-0 w-44 sm:w-56">
                <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-slate-400 dark:text-slate-500">
                  <Search size={11} />
                </span>
                <input
                  type="text"
                  placeholder="Filter records..."
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  className="w-full h-7 pl-7 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-850 text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-primary transition-all shadow-3xs"
                />
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <div className="relative shrink-0 w-44 sm:w-56">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-slate-400 dark:text-slate-500">
                    <Search size={11} />
                  </span>
                  <input
                    type="text"
                    placeholder="Search SKU, Dept..."
                    value={filterSku}
                    onChange={(e) => setFilterSku(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleApplyFilter()}
                    className="w-full h-7 pl-7 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-850 text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-primary transition-all shadow-3xs"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={handleApplyFilter}
                  className="h-7 px-2.5 text-[10px] bg-primary hover:bg-primary-hover text-white font-black uppercase tracking-wider flex items-center gap-1 rounded-lg"
                >
                  <Search size={11} />
                  <span>Search</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleResetFilter}
                  className="h-7 px-2.5 text-[10px] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-750 font-black uppercase tracking-wider flex items-center gap-1 rounded-lg"
                >
                  <RefreshCw size={11} />
                  <span>Reset</span>
                </Button>
              </div>
            )}

            {/* View Mode Toggle */}
            <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-850 p-0.5 rounded-lg border border-slate-200 dark:border-slate-750 shrink-0">
              <button
                onClick={() => setViewMode("table")}
                className={`h-7 px-2.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
                  viewMode === "table"
                    ? "bg-white dark:bg-slate-750 text-primary shadow-3xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                }`}
              >
                <LayoutGrid size={11} />
                <span className="hidden sm:inline">Table</span>
              </button>
              <button
                onClick={() => setViewMode("cards")}
                className={`h-7 px-2.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
                  viewMode === "cards"
                    ? "bg-white dark:bg-slate-750 text-primary shadow-3xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                }`}
              >
                <BarChart2 size={11} />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                onClick={() => setViewMode("bands")}
                className={`h-7 px-2.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
                  viewMode === "bands"
                    ? "bg-white dark:bg-slate-750 text-primary shadow-3xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                }`}
              >
                <Layers size={11} />
                <span className="hidden sm:inline">Bands</span>
              </button>
            </div>

            {/* Page Limit Selector */}
            <div className="flex items-center gap-1.5 text-xs">
              <label
                htmlFor="page-limit-monthly-sale"
                className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider whitespace-nowrap"
              >
                Rows:
              </label>
              <select
                id="page-limit-monthly-sale"
                value={limit}
                onChange={(e) => handleLimitChange(Number(e.target.value))}
                className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/30 dark:bg-slate-850 text-xs font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-primary"
              >
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
                <option value={500}>500</option>
              </select>
            </div>

            {isLoadingGrid && (
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                <Loader2 size={12} className="animate-spin text-primary" />
                <span>Loading...</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => reportsState.localFilters.setShowFiltersBar((prev) => !prev)}
              className={`flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                reportsState.localFilters.showFiltersBar || reportsState.localFilters.activeFiltersCount > 0
                  ? "bg-primary text-white border-transparent shadow-xs"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60"
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Filters</span>
              {reportsState.localFilters.activeFiltersCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-black text-primary">
                  {reportsState.localFilters.activeFiltersCount}
                </span>
              )}
            </button>

            <ColumnToggler
              columns={toolbarColumns}
              hiddenColumns={hiddenColumns}
              onToggleColumn={onToggleColumn}
            />

            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="h-7 px-3 text-[10px] flex items-center gap-1.5 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 cursor-pointer font-black shadow-3xs rounded-lg uppercase tracking-wider"
            >
              <FileSpreadsheet size={12} />
              <span>Excel</span>
            </Button>
          </div>
        </div>

        <ReportFilterBar
          show={reportsState.localFilters.showFiltersBar}
          values={reportsState.localFilters.draft}
          applied={reportsState.localFilters.applied}
          onChange={reportsState.localFilters.setDraft}
          onApply={reportsState.localFilters.apply}
          onReset={reportsState.localFilters.reset}
          onRemoveApplied={reportsState.localFilters.removeAppliedFilter}
          onClose={() => reportsState.localFilters.setShowFiltersBar(false)}
          hasPendingChanges={reportsState.localFilters.hasPendingChanges}
          activeFiltersCount={reportsState.localFilters.activeFiltersCount}
        />

        {/* View Mode Grid Container with Infinite Scroll */}
        <div className="flex-grow flex-1 min-h-0 relative flex flex-col">
          <div
            className={
              viewMode === "table"
                ? "flex-grow flex-1 min-h-0 flex flex-col"
                : "hidden"
            }
          >
            <GridTable
              ref={gridRef}
              rowData={rowData}
              columnDefs={activeColumnDefs}
              height="100%"
              compact={true}
              onLoadMore={loadMore}
              showToolbar={false}
              loading={isLoadingGrid && page === 1}
              isLoadingMore={isLoadingGrid && page > 1}
              onGridReady={(api: any) => {
                gridApiRef.current = api;
              }}
            />
          </div>

          {viewMode === "cards" && (
            <SummaryCards
              data={searchedRows}
              totalLoaded={totalRecords}
              type="monthly-sale-report"
              onLoadMore={loadMore}
              isLoadingMore={isLoadingGrid && page > 1}
            />
          )}

          {viewMode === "bands" && (
            <SummaryBands
              data={searchedRows}
              totalLoaded={totalRecords}
              type="monthly-sale-report"
              onLoadMore={loadMore}
              isLoadingMore={isLoadingGrid && page > 1}
            />
          )}
        </div>
      </div>
    </div>
  );
}
