import { useMemo } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import { AlertCircle, Layers, RefreshCw, Store, TrendingUp } from "lucide-react";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import GridTable from "../../../components/GridTable/GridTable";
import { formatINR } from "../../targetAchievement/utils/formatters";
import { useVendorSubcatSale } from "../hooks/useVendorSubcatSale";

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

const formatPct = (val: any) => {
  if (val === null || val === undefined || val === "") return "";
  const num = Number(val);
  return Number.isNaN(num) ? "" : `${num.toFixed(1)}%`;
};

export default function VendorSubcatSaleReport() {
  const {
    rowData,
    pinnedBottomRow,
    summary,
    startDate,
    endDate,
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
  } = useVendorSubcatSale();

  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    const hdr = "bg-primary text-white font-bold text-xs border-r border-slate-600";
    const hdrCenter =
      "bg-primary text-white font-bold text-xs text-center border-r border-slate-600";
    const hdrRight =
      "bg-primary text-white font-bold text-xs text-right border-r border-slate-600";

    const detailsGroup: ColGroupDef = {
      headerName: "VENDOR & SUB-CATEGORY DETAILS",
      headerClass:
        "bg-[#E2EFDA] dark:bg-[#152e1c] text-[#1F4E78] dark:text-emerald-300 font-black text-xs tracking-wide text-center border-r-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "SNO.",
          field: "sno",
          pinned: "left",
          width: 70,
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
          headerName: "Vendor Name",
          field: "vendorName",
          pinned: "left",
          width: 240,
          sortable: true,
          headerClass: hdr,
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-left bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-bold text-xs text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Department",
          field: "department",
          width: 155,
          sortable: true,
          headerClass: hdr,
          cellClass:
            "text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Sub Category",
          field: "subCategory",
          pinned: "left",
          width: 185,
          sortable: true,
          headerClass: `${hdr} border-r-2 border-slate-400 dark:border-slate-600`,
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600"
              : "font-semibold text-xs text-slate-700 dark:text-slate-200 border-r-2 border-slate-400 dark:border-slate-600",
        },
      ],
    };

    const localGroup: ColGroupDef = {
      headerName: "LOCAL SALE",
      headerClass:
        "bg-emerald-700 dark:bg-emerald-900 text-white font-black text-xs tracking-wide text-center border-r-2 border-slate-300 dark:border-slate-700",
      children: [
        {
          headerName: "Local Qty",
          field: "localQty",
          width: 115,
          sortable: true,
          type: "numericColumn",
          headerClass: hdrRight,
          valueFormatter: (p: any) => formatNumber(p.value),
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-right bg-emerald-100/80 dark:bg-emerald-950/60 border-r border-slate-200 dark:border-slate-700"
              : "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Local Value",
          field: "localSaleValue",
          width: 150,
          sortable: true,
          type: "numericColumn",
          headerClass: hdrRight,
          valueFormatter: (p: any) => formatCurrency(p.value),
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-right bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-r border-slate-200 dark:border-slate-700"
              : "font-bold text-right text-emerald-700 dark:text-emerald-300 bg-emerald-50/30 dark:bg-emerald-950/10 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Local %",
          field: "localContPct",
          width: 95,
          sortable: true,
          type: "numericColumn",
          headerClass: `${hdrRight} border-r-2 border-slate-300 dark:border-slate-700`,
          valueFormatter: (p: any) => formatPct(p.value),
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700"
              : "font-semibold text-right text-slate-600 dark:text-slate-300 border-r-2 border-slate-300 dark:border-slate-700",
        },
      ],
    };

    const importGroup: ColGroupDef = {
      headerName: "IMPORT SALE",
      headerClass:
        "bg-sky-700 dark:bg-sky-900 text-white font-black text-xs tracking-wide text-center border-r-2 border-slate-300 dark:border-slate-700",
      children: [
        {
          headerName: "Import Qty",
          field: "importQty",
          width: 115,
          sortable: true,
          type: "numericColumn",
          headerClass: hdrRight,
          valueFormatter: (p: any) => formatNumber(p.value),
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-right bg-sky-100/80 dark:bg-sky-950/60 border-r border-slate-200 dark:border-slate-700"
              : "font-semibold text-right text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Import Value",
          field: "importSaleValue",
          width: 150,
          sortable: true,
          type: "numericColumn",
          headerClass: hdrRight,
          valueFormatter: (p: any) => formatCurrency(p.value),
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-right bg-sky-100/80 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 border-r border-slate-200 dark:border-slate-700"
              : "font-bold text-right text-sky-700 dark:text-sky-300 bg-sky-50/30 dark:bg-sky-950/10 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Import %",
          field: "importContPct",
          width: 95,
          sortable: true,
          type: "numericColumn",
          headerClass: `${hdrRight} border-r-2 border-slate-300 dark:border-slate-700`,
          valueFormatter: (p: any) => formatPct(p.value),
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700"
              : "font-semibold text-right text-slate-600 dark:text-slate-300 border-r-2 border-slate-300 dark:border-slate-700",
        },
      ],
    };

    const totalGroup: ColGroupDef = {
      headerName: "TOTAL (LOCAL + IMPORT)",
      headerClass:
        "bg-[#1F4E78] text-white font-black text-xs tracking-wide text-center",
      children: [
        {
          headerName: "Total Qty",
          field: "totalQty",
          width: 120,
          sortable: true,
          type: "numericColumn",
          headerClass: hdrRight,
          valueFormatter: (p: any) => formatNumber(p.value),
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-right bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-bold text-right text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Total Sale Value",
          field: "totalSaleValue",
          width: 165,
          sortable: true,
          type: "numericColumn",
          headerClass: hdrRight,
          valueFormatter: (p: any) => formatCurrency(p.value),
          cellClass: (p: any) =>
            p.node.isRowPinned()
              ? "font-black text-right bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200"
              : "font-black text-right text-indigo-700 dark:text-indigo-300 bg-indigo-50/30 dark:bg-indigo-950/10",
        },
      ],
    };

    return [detailsGroup, localGroup, importGroup, totalGroup];
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Store size={12} className="text-primary shrink-0" />
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {summary.vendorCount.toLocaleString()} Vendors
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Local:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                {formatINR(summary.localSaleTotal)}
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200/80 dark:border-sky-800/40 text-sky-800 dark:text-sky-300">
              <Layers size={12} className="text-sky-500 shrink-0" />
              <span className="text-[10px] font-medium text-sky-700/80 dark:text-sky-400">
                Import:
              </span>
              <span className="text-[11px] font-black text-sky-900 dark:text-sky-200">
                {formatINR(summary.importSaleTotal)}
              </span>
            </div>

            <div className="hidden xl:flex items-center gap-1 h-7 px-2 rounded-md bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/40 text-indigo-800 dark:text-indigo-300">
              <span className="text-[10px] font-medium text-indigo-700/80 dark:text-indigo-400">
                Total:
              </span>
              <span className="text-[11px] font-black text-indigo-900 dark:text-indigo-200">
                {formatINR(summary.grandSaleTotal)}
              </span>
            </div>

            {startDate && endDate && (
              <div className="hidden 2xl:flex items-center gap-1 h-7 px-2 rounded-md bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                <span className="text-[10px] font-semibold">
                  {startDate} → {endDate}
                </span>
              </div>
            )}
          </div>
        }
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        rowLimit={{
          id: "vendor-subcat-sale-limit",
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
        values={localFilters.draft}
        applied={localFilters.applied}
        onChange={localFilters.setDraft}
        onApply={localFilters.apply}
        onReset={localFilters.reset}
        onRemoveApplied={localFilters.removeAppliedFilter}
        onClose={() => localFilters.setShowFiltersBar(false)}
        hasPendingChanges={localFilters.hasPendingChanges}
        activeFiltersCount={localFilters.activeFiltersCount}
        showDateRange={true}
        showBranches={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showSourcing={true}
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
                Loading Vendor &amp; Sub-Category Sale Value...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating Local and Import sales by vendor and sub-category
              </p>
            </div>
          ) : rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Store size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Vendor &amp; Sub-Category Sale Data Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching records for the selected period or filters.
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
                  RptName: "LOCAL - ALL VENDOR & SUB CATEGORY WISE SALE VALUE",
                }}
                getRowId={(params: any) =>
                  params.node?.isRowPinned && params.node.isRowPinned()
                    ? "pinned-bottom-vendor-subcat-total"
                    : `${params.data?.vendorName}__${params.data?.department}__${params.data?.subCategory}`
                }
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
