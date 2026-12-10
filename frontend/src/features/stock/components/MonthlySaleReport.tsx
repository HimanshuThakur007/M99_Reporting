import { useRef, useMemo, useState } from "react";
import GridTable from "../../../components/GridTable/GridTable";
import {
  ColumnToggler,
  useColumnVisibility,
} from "../../../components/GridTable/ColumnToggler";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import {
  Package,
  ShoppingCart,
  TrendingUp,
  LayoutGrid,
  BarChart2,
  Layers,
  Loader2,
} from "lucide-react";
import type { useMonthlySaleReport } from "../hooks/useMonthlySaleReport";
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

  const {
    serverHeaders,
    rowData,
    isLoadingGrid,
    totalRecords,
    page,
    limit,
    summaryData,
    handleLimitChange,
    loadMore,
  } = reportsState;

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

      {/* Grid Data Section */}
      <div className="bg-white dark:bg-[#070a13] relative flex-1 min-h-0 flex flex-col">
        {/* Controls Header Row */}
        <ReportToolbar
          leftContent={
            <div className="text-xs text-slate-500 dark:text-slate-400 font-bold flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span>
                Loaded {rowData.length} of {totalRecords.toLocaleString()} monthly
                sale lines
              </span>
            </div>
          }
          extraRight={
            <>
              <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-850 p-0.5 rounded-md border border-slate-200 dark:border-slate-750 shrink-0">
                <button
                  onClick={() => setViewMode("table")}
                  className={`h-6 px-2 rounded text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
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
                  className={`h-6 px-2 rounded text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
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
                  className={`h-6 px-2 rounded text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
                    viewMode === "bands"
                      ? "bg-white dark:bg-slate-750 text-primary shadow-3xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  }`}
                >
                  <Layers size={11} />
                  <span className="hidden sm:inline">Bands</span>
                </button>
              </div>
              {isLoadingGrid && (
                <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  <Loader2 size={12} className="animate-spin text-primary" />
                  <span>Loading...</span>
                </div>
              )}
            </>
          }
          columnsControl={
            <ColumnToggler
              columns={toolbarColumns}
              hiddenColumns={hiddenColumns}
              onToggleColumn={onToggleColumn}
            />
          }
          showFiltersBar={reportsState.localFilters.showFiltersBar}
          onToggleFilters={() =>
            reportsState.localFilters.setShowFiltersBar((prev) => !prev)
          }
          activeFiltersCount={reportsState.localFilters.activeFiltersCount}
          rowLimit={{
            id: "page-limit-monthly-sale",
            value: limit,
            onChange: handleLimitChange,
            options: [50, 100, 200, 500],
          }}
          onExport={handleExport}
        />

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
              showColumnToggler={false}
              loading={isLoadingGrid && page === 1}
              isLoadingMore={isLoadingGrid && page > 1}
              onGridReady={(api: any) => {
                gridApiRef.current = api;
              }}
            />
          </div>

          {viewMode === "cards" && (
            <SummaryCards
              data={rowData}
              totalLoaded={totalRecords}
              type="monthly-sale-report"
              onLoadMore={loadMore}
              isLoadingMore={isLoadingGrid && page > 1}
            />
          )}

          {viewMode === "bands" && (
            <SummaryBands
              data={rowData}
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
