import { useMemo } from "react";
import type { ColDef } from "ag-grid-community";
import { AlertCircle, Package, RefreshCw, Store, TrendingUp } from "lucide-react";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import GridTable from "../../../components/GridTable/GridTable";
import { formatINR } from "../../targetAchievement/utils/formatters";
import { useMonthlySaleQtyValue } from "../hooks/useMonthlySaleQtyValue";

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

export default function MonthlySaleQtyValueReport() {
  const {
    rowData,
    pinnedBottomRow,
    monthYear,
    availableMonths,
    setMonthYear,
    summary,
    limit,
    setLimit,
    loadMore,
    isLoading,
    isFetching,
    isExporting,
    errorMessage,
    refreshData,
    exportToExcel,
    localFilters,
  } = useMonthlySaleQtyValue();

  const columnDefs: ColDef[] = useMemo(() => {
    const hdr = "bg-primary text-white font-bold text-xs border-r border-slate-600";
    const hdrCenter =
      "bg-primary text-white font-bold text-xs text-center border-r border-slate-600";
    const hdrRight =
      "bg-primary text-white font-bold text-xs text-right border-r border-slate-600";

    return [
      {
        headerName: "SNO.",
        field: "sno",
        pinned: "left",
        width: 72,
        sortable: true,
        headerClass: hdrCenter,
        valueFormatter: (p: any) =>
          p.node?.isRowPinned() || p.value === null || p.value === undefined || p.value === ""
            ? ""
            : String(p.value),
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-center bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-center text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Branch Code",
        field: "branchCode",
        pinned: "left",
        width: 110,
        sortable: true,
        headerClass: hdrCenter,
        valueFormatter: (p: any) =>
          p.node?.isRowPinned() || p.value === null || p.value === undefined || p.value === ""
            ? ""
            : String(p.value),
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-center bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-mono font-bold text-center text-sky-700 dark:text-sky-400 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Branch Name",
        field: "branchName",
        pinned: "left",
        width: 220,
        sortable: true,
        headerClass: hdr,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-left bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-xs text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Item Code",
        field: "itemCode",
        pinned: "left",
        width: 130,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700"
            : "font-mono font-bold text-center text-primary dark:text-sky-400 border-r border-slate-300 dark:border-slate-700",
      },
      {
        headerName: "Item Name",
        field: "itemName",
        width: 235,
        sortable: true,
        headerClass: hdr,
        cellClass:
          "font-semibold text-xs text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Department",
        field: "department",
        width: 145,
        sortable: true,
        headerClass: hdr,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Category",
        field: "category",
        width: 150,
        sortable: true,
        headerClass: hdr,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Sub Category",
        field: "subCategory",
        width: 165,
        sortable: true,
        headerClass: hdr,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Brand",
        field: "brand",
        width: 125,
        sortable: true,
        headerClass: hdr,
        cellClass:
          "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Sourcing",
        field: "sourcing",
        width: 100,
        sortable: true,
        headerClass: hdrCenter,
        cellClass:
          "text-center text-xs font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Status",
        field: "status",
        width: 105,
        sortable: true,
        headerClass: hdrCenter,
        cellClass:
          "text-center text-xs font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Sale Qty",
        field: "saleQty",
        width: 115,
        sortable: true,
        type: "numericColumn",
        headerClass: hdrRight,
        valueFormatter: (p: any) => formatNumber(p.value),
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-right bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-emerald-700 dark:text-emerald-300 bg-emerald-50/30 dark:bg-emerald-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Gross Sale",
        field: "grossSaleValue",
        width: 135,
        sortable: true,
        type: "numericColumn",
        headerClass: hdrRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Discount",
        field: "discountValue",
        width: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: hdrRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-medium text-right text-amber-700 dark:text-amber-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Net Sale Value",
        field: "netSaleInclCoupon",
        width: 150,
        sortable: true,
        type: "numericColumn",
        headerClass: hdrRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-right bg-blue-100/80 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-blue-700 dark:text-blue-300 bg-blue-50/30 dark:bg-blue-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "COGS",
        field: "cogsValue",
        width: 135,
        sortable: true,
        type: "numericColumn",
        headerClass: hdrRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
            : "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Margin",
        field: "marginValueInclCoupon",
        width: 135,
        sortable: true,
        type: "numericColumn",
        headerClass: hdrRight,
        valueFormatter: (p: any) => formatCurrency(p.value),
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-right bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border-r border-slate-200 dark:border-slate-700"
            : "font-bold text-right text-indigo-700 dark:text-indigo-300 bg-indigo-50/30 dark:bg-indigo-950/10 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Margin %",
        field: "marginPercent",
        width: 105,
        sortable: true,
        type: "numericColumn",
        headerClass: hdrRight,
        valueFormatter: (p: any) => {
          if (p.value === null || p.value === undefined || p.value === "") return "";
          const num = Number(p.value);
          return Number.isNaN(num) ? "" : `${num.toFixed(2)}%`;
        },
        cellClass: (p: any) =>
          p.node.isRowPinned()
            ? "font-black text-right bg-slate-100 dark:bg-slate-800"
            : "font-bold text-right text-slate-700 dark:text-slate-200",
      },
    ];
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5">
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

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Package size={12} className="text-primary shrink-0" />
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {rowData.length.toLocaleString()} / {summary.totalRecords.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Qty:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                {formatNumber(summary.totalQty)}
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300">
              <span className="text-[10px] font-medium text-blue-700/80 dark:text-blue-400">
                Value:
              </span>
              <span className="text-[11px] font-black text-blue-900 dark:text-blue-200">
                {formatINR(summary.totalNetSale)}
              </span>
            </div>
          </div>
        }
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        rowLimit={{
          id: "monthly-sale-qty-value-limit",
          value: limit,
          onChange: setLimit,
          options: [100, 250, 500, 1000, 2000],
        }}
        onRefresh={refreshData}
        isRefreshing={isFetching}
        onExport={exportToExcel}
        exportDisabled={rowData.length === 0 || isExporting}
        isExporting={isExporting}
      />

      <ReportFilterBar
        show={localFilters.showFiltersBar}
        showDateRange={false}
        showMonthSelect={true}
        monthOptions={availableMonths.map((m) => ({
          value: m.monthYear,
          label: m.monthYear,
        }))}
        selectedMonth={monthYear}
        onMonthChange={setMonthYear}
        showBranches={true}
        showStates={true}
        showCities={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showStatus={true}
        showSourcing={true}
        showItemCode={true}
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

      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        {errorMessage && (
          <div className="mx-3 mb-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoading && rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Loading Monthly Sale Report...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating monthly sale quantity and value from database
              </p>
            </div>
          ) : rowData.length === 0 ? (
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
              <GridTable
                rowData={rowData}
                columnDefs={columnDefs}
                pinnedBottomRowData={pinnedBottomRow ? [pinnedBottomRow] : []}
                compact={true}
                height="100%"
                showToolbar={false}
                autoSizeColumns={false}
                onLoadMore={loadMore}
                loading={isLoading}
                isLoadingMore={isFetching && rowData.length > 0}
                reportHeader={{
                  RptName: `MONTHLY SALE REPORT (${monthYear || ""})`,
                }}
                getRowId={(params: any) =>
                  params.node?.isRowPinned && params.node.isRowPinned()
                    ? "pinned-bottom-monthly-sale-total"
                    : `${params.data?.branchCode}__${params.data?.itemCode}`
                }
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
