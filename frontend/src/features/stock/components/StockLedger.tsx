import { useRef, useMemo } from "react";
import Button from "../../../components/ui/CustomButton";
import GridTable from "../../../components/GridTable/GridTable";
import {
  useColumnVisibility,
  ColumnToggler,
} from "../../../components/GridTable/ColumnToggler";
import { Loader2, FileSpreadsheet, SlidersHorizontal } from "lucide-react";
import type { useStockReports } from "../hooks/useStockReports";
import { triggerExcelExport } from "../../../utils/exportHelper";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";

interface Props {
  reportsState: ReturnType<typeof useStockReports>;
}

export default function StockLedger({ reportsState }: Props) {
  const gridRef = useRef<any>(null);
  const {
    rowData,
    isLoadingGrid,
    totalRecords,
    page,
    limit,
    setLimit,
    summaryData,
    localFilters,
  } = reportsState;

  const rawColumnDefs = useMemo(
    () => [
      {
        headerName: "Status Date",
        field: "statusDate",
        valueFormatter: (params: any) => {
          if (params.value === "Grand Total") return "Grand Total";
          return params.value
            ? new Date(params.value).toLocaleDateString()
            : "-";
        },
        width: 110,
      },
      {
        headerName: "Loc ID",
        field: "locationId",
        width: 70,
      },
      {
        headerName: "Branch Name",
        field: "branchName",
        width: 140,
      },
      {
        headerName: "SKU ID",
        field: "skuId",
        width: 115,
      },
      {
        headerName: "Item Name",
        field: "itemName",
        width: 220,
      },
      {
        headerName: "Category",
        field: "category",
        width: 110,
      },
      {
        headerName: "Subcategory",
        field: "subcategory",
        width: 110,
      },
      {
        headerName: "Department",
        field: "department",
        width: 110,
      },
      {
        headerName: "Opening Stock",
        field: "openingStock",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 100,
      },
      {
        headerName: "Opening Stock Value",
        field: "openingStockValue",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? `₹${params.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : "-",
        width: 140,
      },
      {
        headerName: "Sale Qty",
        field: "saleQty",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 100,
      },
      {
        headerName: "Sale Value",
        field: "saleValue",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? `₹${params.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : "-",
        width: 120,
      },
      {
        headerName: "GIT",
        field: "git",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 80,
      },
      {
        headerName: "DO",
        field: "do",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 80,
      },
      {
        headerName: "STI",
        field: "sti",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 80,
      },
      {
        headerName: "Sale Rate",
        field: "saleRate",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })
            : "-",
        width: 100,
      },
      {
        headerName: "Group Code 11",
        field: "groupCode11",
        width: 120,
      },
      {
        headerName: "Site Qtys",
        field: "siteQtys",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 100,
      },
      {
        headerName: "DO Transit Qtys",
        field: "doTransitQtys",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 125,
      },
      {
        headerName: "GIT Transit Qtys",
        field: "gitTransitQtys",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 130,
      },
      {
        headerName: "Sale Qty (7 Days)",
        field: "saleQty7Days",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 135,
      },
      {
        headerName: "Sale Val (7 Days)",
        field: "saleVal7Days",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? `₹${params.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : "-",
        width: 140,
      },
      {
        headerName: "Sale Qty (MTD)",
        field: "saleQtyMtd",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 125,
      },
      {
        headerName: "Sale Val (MTD)",
        field: "saleValMtd",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? `₹${params.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : "-",
        width: 130,
      },
      {
        headerName: "Sale Qty (PD)",
        field: "saleQtyPd",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 120,
      },
      {
        headerName: "Sale Val (PD)",
        field: "saleValPd",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? `₹${params.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : "-",
        width: 125,
      },
      {
        headerName: "Pending PO Qty",
        field: "pendingPoQty",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 130,
      },
      {
        headerName: "Bal Non Bin Stock",
        field: "balNonBinStock",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 140,
      },
      {
        headerName: "Bal Bin Stock",
        field: "balBinStock",
        type: "numericColumn",
        valueFormatter: (params: any) =>
          params.value !== null && params.value !== undefined
            ? params.value.toLocaleString()
            : "-",
        width: 120,
      },
      {
        headerName: "Last Received Date",
        field: "lastReceivedDate",
        valueFormatter: (params: any) =>
          params.value ? new Date(params.value).toLocaleDateString() : "-",
        width: 140,
      },
    ],
    [],
  );

  const { columnDefs, hiddenColumns, onToggleColumn, toolbarColumns } =
    useColumnVisibility(rawColumnDefs, "column_visibility_stock_ledger");

  const pinnedBottomRowData = useMemo(() => {
    if (!summaryData) return [];
    return [
      {
        statusDate: "Grand Total",
        isHeader: true,
        openingStock: summaryData.totalOpeningStock,
        openingStockValue: summaryData.totalOpeningStockValue,
        saleQty: summaryData.totalSaleQty,
        saleValue: summaryData.totalSaleValue,
        git: summaryData.totalGit,
        do: summaryData.totalDo,
        sti: summaryData.totalSti,
        siteQtys: summaryData.totalSiteQtys,
        doTransitQtys: summaryData.totalDoTransitQtys,
        gitTransitQtys: summaryData.totalGitTransitQtys,
        saleQty7Days: summaryData.totalSaleQty7Days,
        saleVal7Days: summaryData.totalSaleVal7Days,
        saleQtyMtd: summaryData.totalSaleQtyMtd,
        saleValMtd: summaryData.totalSaleValMtd,
        saleQtyPd: summaryData.totalSaleQtyPd,
        saleValPd: summaryData.totalSaleValPd,
        pendingPoQty: summaryData.totalPendingPoQty,
        balNonBinStock: summaryData.totalBalNonBinStock,
        balBinStock: summaryData.totalBalBinStock,
      },
    ];
  }, [summaryData]);

  return (
    <div className="space-y-2 flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn">
      {/* Grid Data Section */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] p-2.5 shadow-2xs relative flex-1 min-h-0 flex flex-col">
        {/* Controls row */}
        <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-bold flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              Loaded {rowData.length} of {totalRecords.toLocaleString()} stock
              transactions
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Page Limit Selector */}
            <div className="flex items-center gap-1.5 text-xs">
              <label
                htmlFor="page-limit"
                className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider whitespace-nowrap"
              >
                Rows:
              </label>
              <select
                id="page-limit"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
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
                <span>Streaming lines...</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => localFilters.setShowFiltersBar((prev) => !prev)}
              className={`flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                localFilters.showFiltersBar || localFilters.activeFiltersCount > 0
                  ? "bg-primary text-white border-transparent shadow-xs"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60"
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Filters</span>
              {localFilters.activeFiltersCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-black text-primary">
                  {localFilters.activeFiltersCount}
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
              onClick={() =>
                triggerExcelExport("ledger", {
                  selectedBranches: localFilters.applied.branches,
                  selectedCategories: localFilters.applied.categories,
                  selectedSubCategories: [],
                  selectedDepartments: localFilters.applied.departments,
                  startDate: localFilters.applied.startDate,
                  endDate: localFilters.applied.endDate,
                })
              }
              className="h-7 px-3 text-[10px] flex items-center gap-1.5 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 cursor-pointer font-black shadow-3xs rounded-lg uppercase tracking-wider"
            >
              <FileSpreadsheet size={12} />
              <span>Excel</span>
            </Button>
          </div>
        </div>

        <ReportFilterBar
          show={localFilters.showFiltersBar}
          values={localFilters.draft}
          applied={localFilters.applied}
          onChange={localFilters.setDraft}
          onApply={localFilters.apply}
          onReset={localFilters.reset}
          onRemoveApplied={localFilters.removeAppliedFilter}
          onClose={() => localFilters.setShowFiltersBar(false)}
          hasPendingChanges={localFilters.hasPendingChanges}
          activeFiltersCount={localFilters.activeFiltersCount}
        />

        {/* Compact Badges Grand Totals */}
        {/* <div className="flex flex-wrap items-center gap-2 shrink-0 py-1.5 px-2 bg-slate-50/50 rounded-xl border border-slate-150 mb-2"> */}
        {/* <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">
            Grand Totals:
          </span> */}

        {/* Opening Stock Badge */}
        {/* <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-xs font-bold shadow-3xs">
            <span className="text-[9px] uppercase font-black tracking-wider text-blue-400">
              OPN Qty
            </span>
            <span className="font-extrabold text-blue-800">
              {summaryData.totalOpeningStock.toLocaleString()}
            </span>
          </div> */}

        {/* Opening Stock Value Badge */}
        {/* <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-bold shadow-3xs">
            <span className="text-[9px] uppercase font-black tracking-wider text-indigo-400">
              OPN Val
            </span>
            <span className="font-extrabold text-indigo-800">
              ₹{summaryData.totalOpeningStockValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div> */}

        {/* Sale Qty Badge */}
        {/* <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 text-xs font-bold shadow-3xs">
            <span className="text-[9px] uppercase font-black tracking-wider text-emerald-400">
              SL Qty
            </span>
            <span className="font-extrabold text-emerald-800">
              {summaryData.totalSaleQty.toLocaleString()}
            </span>
          </div> */}

        {/* Sale Value Badge */}
        {/* <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-violet-50 text-violet-700 border border-violet-100 text-xs font-bold shadow-3xs">
            <span className="text-[9px] uppercase font-black tracking-wider text-violet-400">
              SL Val
            </span>
            <span className="font-extrabold text-violet-800">
              ₹{summaryData.totalSaleValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div> */}
        {/* </div> */}

        {/* AG Grid Table wrapper */}
        <div className="flex-1 min-h-0">
          <GridTable
            ref={gridRef}
            rowData={rowData}
            columnDefs={columnDefs}
            height="100%"
            compact={true}
            onLoadMore={reportsState.loadMore}
            showToolbar={false}
            loading={isLoadingGrid && page === 1}
            isLoadingMore={isLoadingGrid && page > 1}
            pinnedBottomRowData={pinnedBottomRowData}
          />
        </div>
      </div>
    </div>
  );
}
