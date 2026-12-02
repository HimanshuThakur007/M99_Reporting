import { useMemo, useState } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import {
  FileSpreadsheet,
  RefreshCw,
  Search,
  Code2,
  Calendar,
  Store,
  Layers,
  TrendingUp,
  Percent,
  DollarSign,
  Package,
  X,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Database,
  CheckCircle2,
  HardDrive,
  Clock,
} from "lucide-react";
import GridTable from "../../../components/GridTable/GridTable";
import { useAggSaleMonth } from "../hooks/useAggSaleMonth";

interface Props {
  state?: ReturnType<typeof useAggSaleMonth>;
}

const MONTH_NAMES = [
  { no: 1, name: "Apr (Month 1)" },
  { no: 2, name: "May (Month 2)" },
  { no: 3, name: "Jun (Month 3)" },
  { no: 4, name: "Jul (Month 4)" },
  { no: 5, name: "Aug (Month 5)" },
  { no: 6, name: "Sep (Month 6)" },
  { no: 7, name: "Oct (Month 7)" },
  { no: 8, name: "Nov (Month 8)" },
  { no: 9, name: "Dec (Month 9)" },
  { no: 10, name: "Jan (Month 10)" },
  { no: 11, name: "Feb (Month 11)" },
  { no: 12, name: "Mar (Month 12)" },
];

function formatCurrency(val: number | null | undefined): string {
  if (val == null || isNaN(val)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

function formatQty(val: number | null | undefined): string {
  if (val == null || isNaN(val)) return "0";
  return new Intl.NumberFormat("en-IN").format(val);
}

export default function AggSaleMonthReport({ state }: Props) {
  const defaultState = useAggSaleMonth();
  const {
    filters,
    updateFilter,
    resetFilters,
    goToPage,
    changeLimit,
    data,
    summary,
    pinnedBottomRowData,
    pagination,
    filterMeta,
    sqlQuery,
    isLoading,
    isFetching,
    error,
    refetch,
    exportExcel,
    branchOptions,
    showSqlModal,
    setShowSqlModal,
    dbStatus,
  } = state || defaultState;

  const [copiedSql, setCopiedSql] = useState(false);

  const handleCopySql = () => {
    navigator.clipboard.writeText(sqlQuery);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  // AG Grid Column Definitions
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    const commonHeaderClass =
      "bg-slate-800 text-white font-bold text-xs text-center border-r border-slate-600 ag-header-cell-nowrap !whitespace-nowrap";
    const metaHeaderClass =
      "bg-sky-800 text-sky-50 font-bold text-xs text-center border-r border-sky-600 ag-header-cell-nowrap !whitespace-nowrap";
    const salesHeaderClass =
      "bg-emerald-800 text-emerald-50 font-bold text-xs text-center border-r border-emerald-600 ag-header-cell-nowrap !whitespace-nowrap";
    const marginHeaderClass =
      "bg-indigo-800 text-indigo-50 font-bold text-xs text-center border-r border-indigo-600 ag-header-cell-nowrap !whitespace-nowrap";

    return [
      // 1. DIMENSIONS GROUP
      {
        headerName: "GRAIN & IDENTIFIERS",
        headerClass: metaHeaderClass,
        children: [
          {
            headerName: "FY",
            field: "FIN_YEAR",
            width: 85,
            pinned: "left",
            sortable: true,
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-center bg-yellow-100 dark:bg-yellow-900/40 text-slate-900 dark:text-yellow-200 border-r border-slate-300"
                : "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300",
            valueFormatter: (p: any) => (p.node.isRowPinned() ? "" : String(p.value ?? "")),
          },
          {
            headerName: "MONTH NO",
            field: "FIN_MONTH_NO",
            width: 95,
            pinned: "left",
            sortable: true,
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-center bg-yellow-100 dark:bg-yellow-900/40 text-slate-900 dark:text-yellow-200 border-r border-slate-300"
                : "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300",
            valueFormatter: (p: any) => (p.node.isRowPinned() ? "" : String(p.value ?? "")),
          },
          {
            headerName: "FY_MONTH",
            field: "FIN_YEAR_MONTH",
            width: 110,
            pinned: "left",
            sortable: true,
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-center bg-yellow-100 dark:bg-yellow-900/40 text-slate-900 dark:text-yellow-200 border-r border-slate-300"
                : "font-mono font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 text-blue-600 dark:text-blue-400",
            valueFormatter: (p: any) => (p.node.isRowPinned() ? "" : String(p.value ?? "")),
          },
          {
            headerName: "STORE CODE",
            field: "STORE_CODE",
            width: 105,
            pinned: "left",
            sortable: true,
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-center bg-yellow-100 dark:bg-yellow-900/40 text-slate-900 dark:text-yellow-200 border-r border-slate-300"
                : "font-mono font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200",
            valueFormatter: (p: any) => (p.node.isRowPinned() ? "" : String(p.value ?? "")),
          },
          {
            headerName: "STORE NAME",
            field: "STORE_NAME",
            width: 180,
            sortable: true,
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-left pl-3 bg-yellow-100 dark:bg-yellow-900/40 text-slate-900 dark:text-yellow-200 border-r border-slate-300"
                : "font-medium text-xs text-left pl-3 border-r border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200",
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "ITEM CODE",
            field: "ITEM_CODE",
            width: 160,
            sortable: true,
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-center bg-yellow-100 dark:bg-yellow-900/40 text-slate-900 dark:text-yellow-200 border-r border-slate-300"
                : "font-mono font-bold text-xs text-left pl-3 border-r border-slate-200 dark:border-slate-800 text-indigo-700 dark:text-indigo-400",
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
        ],
      },

      // 2. SALES VALUES GROUP
      {
        headerName: "SALES & VALUES",
        headerClass: salesHeaderClass,
        children: [
          {
            headerName: "SALE QTY",
            field: "SALE_QTY",
            width: 105,
            sortable: true,
            type: "numericColumn",
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-100 dark:bg-yellow-900/40 text-slate-950 dark:text-yellow-200 border-r border-slate-300"
                : "font-bold text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100",
            valueFormatter: (p: any) => formatQty(p.value),
          },
          {
            headerName: "GROSS SALE",
            field: "GROSS_SALE_VALUE",
            width: 125,
            sortable: true,
            type: "numericColumn",
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-100 dark:bg-yellow-900/40 text-slate-950 dark:text-yellow-200 border-r border-slate-300"
                : "font-medium text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300",
            valueFormatter: (p: any) => formatCurrency(p.value),
          },
          {
            headerName: "DISCOUNT",
            field: "DISCOUNT_VALUE",
            width: 115,
            sortable: true,
            type: "numericColumn",
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-100 dark:bg-yellow-900/40 text-red-600 dark:text-red-400 border-r border-slate-300"
                : "font-medium text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 text-red-600 dark:text-red-400",
            valueFormatter: (p: any) => formatCurrency(p.value),
          },
          {
            headerName: "COUPON",
            field: "COUPON_VALUE",
            width: 110,
            sortable: true,
            type: "numericColumn",
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-100 dark:bg-yellow-900/40 text-orange-600 dark:text-orange-400 border-r border-slate-300"
                : "font-medium text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 text-orange-600 dark:text-orange-400",
            valueFormatter: (p: any) => formatCurrency(p.value),
          },
          {
            headerName: "NET SALE",
            field: "NET_SALE_VALUE",
            width: 125,
            sortable: true,
            type: "numericColumn",
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-100 dark:bg-yellow-900/40 text-slate-950 dark:text-yellow-200 border-r border-slate-300"
                : "font-bold text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100",
            valueFormatter: (p: any) => formatCurrency(p.value),
          },
          {
            headerName: "GST VALUE",
            field: "GST_VALUE",
            width: 110,
            sortable: true,
            type: "numericColumn",
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-100 dark:bg-yellow-900/40 text-slate-900 dark:text-yellow-200 border-r border-slate-300"
                : "font-medium text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400",
            valueFormatter: (p: any) => formatCurrency(p.value),
          },
          {
            headerName: "NET SALE (INCL COUPON)",
            field: "NET_SALE_INCL_COUPON",
            width: 165,
            sortable: true,
            type: "numericColumn",
            headerClass: salesHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-200 dark:bg-yellow-900/60 text-slate-950 dark:text-yellow-100 border-r border-slate-400"
                : "font-black text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300",
            valueFormatter: (p: any) => formatCurrency(p.value),
          },
        ],
      },

      // 3. COGS & MARGIN GROUP
      {
        headerName: "COST & MARGIN (HOD RULE)",
        headerClass: marginHeaderClass,
        children: [
          {
            headerName: "COGS VALUE",
            field: "COGS_VALUE",
            width: 125,
            sortable: true,
            type: "numericColumn",
            headerClass: commonHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-100 dark:bg-yellow-900/40 text-slate-950 dark:text-yellow-200 border-r border-slate-300"
                : "font-medium text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300",
            valueFormatter: (p: any) => formatCurrency(p.value),
          },
          {
            headerName: "MARGIN VALUE (INCL COUPON)",
            field: "MARGIN_VALUE_INCL_COUPON",
            width: 180,
            sortable: true,
            type: "numericColumn",
            headerClass: marginHeaderClass,
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-xs text-right pr-3 bg-yellow-200 dark:bg-yellow-900/60 text-slate-950 dark:text-yellow-100 border-r border-slate-400"
                : "font-black text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-800 dark:text-indigo-300",
            valueFormatter: (p: any) => formatCurrency(p.value),
          },
          {
            headerName: "MARGIN % (INCL COUPON)",
            field: "MARGIN_PCT_INCL_COUPON",
            width: 160,
            sortable: true,
            type: "numericColumn",
            headerClass: marginHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return "font-black text-xs text-right pr-3 bg-yellow-200 dark:bg-yellow-900/60 text-slate-950 dark:text-yellow-100 border-r border-slate-400";
              }
              const val = params.value;
              if (val == null) return "text-xs text-right pr-3 text-slate-400 border-r border-slate-200";
              let color = "text-emerald-700 dark:text-emerald-400 bg-emerald-50/50";
              if (val < 15) color = "text-rose-700 dark:text-rose-400 bg-rose-50/50";
              else if (val < 30) color = "text-amber-700 dark:text-amber-400 bg-amber-50/50";
              return `font-black text-xs text-right pr-3 border-r border-slate-200 dark:border-slate-800 ${color}`;
            },
            valueFormatter: (p: any) => (p.value != null ? `${p.value}%` : "-"),
          },
        ],
      },
    ];
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-slate-950 overflow-hidden font-sans">
      {/* 1. TOP HEADER BANNER */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-lg">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                  AGG_SALE_MONTH
                </h1>
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                  Item × Store × Month Grain
                </span>

                {/* Internal DB Performance Pill */}
                <span className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shadow-xs">
                  <HardDrive className="w-3.5 h-3.5 text-emerald-600" />
                  Internal DB Table: agg_sale_month ({filterMeta?.executionTimeMs || 0}ms)
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                SL = +1, SR = -1 | Margin excludes coupon effect (HOD Rule) | Data automatically synced daily by background scheduler
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSqlModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors shadow-xs"
            title="View Raw SQL Query"
          >
            <Code2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            View SQL Query
          </button>

          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors shadow-xs disabled:opacity-50"
            title="Refresh Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin text-blue-600" : ""}`} />
            Refresh
          </button>

          <button
            onClick={exportExcel}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-xs"
            title="Export data to Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>

      {/* Sync Status / Info banner if present */}
      {dbStatus && (
        <div className="px-6 py-2 bg-indigo-50/70 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-indigo-900/50 flex flex-wrap items-center justify-between text-xs text-indigo-900 dark:text-indigo-200">
          <div className="flex items-center gap-2 flex-wrap">
            <Database className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>
              Internal Table <strong className="font-mono">agg_sale_month</strong>:{" "}
              <strong className="font-extrabold">{dbStatus.totalRows.toLocaleString()} rows</strong> across{" "}
              <strong className="font-extrabold">{dbStatus.totalStores} stores</strong>.
            </span>
            {dbStatus.isAllStoresSynced ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                All 113 Stores Synced (100%)
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                ⏳ {dbStatus.totalStores} / 113 Stores Synced
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200 flex items-center gap-1">
              <Clock className="w-3 h-3 text-indigo-600" />
              Auto-Synced Daily via Scheduler
            </span>
          </div>
          {dbStatus.lastSyncTime && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Last synced: {new Date(dbStatus.lastSyncTime).toLocaleString()}
            </div>
          )}
        </div>
      )}

      {/* 2. KPI METRICS CARDS */}
      <div className="px-6 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-slate-100/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800">
        <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Net Sale (Incl Cpn)
            </span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
            {formatCurrency(summary.totalNetSaleInclCoupon)}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            Net: {formatCurrency(summary.totalNetSaleValue)}
          </div>
        </div>

        <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Sale Qty
            </span>
            <Package className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
            {formatQty(summary.totalSaleQty)}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            {summary.totalRows} records in page
          </div>
        </div>

        <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Gross Sale & Disc
            </span>
            <TrendingUp className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
            {formatCurrency(summary.totalGrossSaleValue)}
          </div>
          <div className="text-[10px] text-red-500 dark:text-red-400 mt-0.5">
            Disc: {formatCurrency(summary.totalDiscountValue)}
          </div>
        </div>

        <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Coupon Value
            </span>
            <Percent className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-base font-extrabold text-orange-600 dark:text-orange-400 mt-1">
            {formatCurrency(summary.totalCouponValue)}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            Adjusted in Net Incl Cpn
          </div>
        </div>

        <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total COGS (BCP)
            </span>
            <Layers className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
            {formatCurrency(summary.totalCogsValue)}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            GST: {formatCurrency(summary.totalGstValue)}
          </div>
        </div>

        <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Margin (Incl Cpn)
            </span>
            <span className="px-1.5 py-0.5 text-[10px] font-black rounded-sm bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
              {summary.overallMarginPctInclCoupon}%
            </span>
          </div>
          <div className="text-base font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
            {formatCurrency(summary.totalMarginValueInclCoupon)}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            Net + Cpn - GST - COGS
          </div>
        </div>
      </div>

      {/* 3. INTERACTIVE FILTER TOOLBAR */}
      <div className="px-6 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Start Date */}
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <label className="font-medium text-slate-600 dark:text-slate-300">Start:</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => updateFilter("startDate", e.target.value)}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* End Date */}
          <div className="flex items-center gap-1.5">
            <label className="font-medium text-slate-600 dark:text-slate-300">End (T-1):</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => updateFilter("endDate", e.target.value)}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Month No Selector */}
          <div className="flex items-center gap-1.5">
            <label className="font-medium text-slate-600 dark:text-slate-300">Month:</label>
            <select
              value={filters.finMonthNo}
              onChange={(e) => updateFilter("finMonthNo", e.target.value)}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">All Fin Months</option>
              {MONTH_NAMES.map((m) => (
                <option key={m.no} value={m.no}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Store / Branch Selector */}
          <div className="flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5 text-slate-400" />
            <label className="font-medium text-slate-600 dark:text-slate-300">Store:</label>
            <select
              value={filters.storeCode}
              onChange={(e) => updateFilter("storeCode", e.target.value)}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs max-w-[200px] focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">All Stores (&gt; 5002)</option>
              {branchOptions.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          {/* Item Code search */}
          <div className="flex items-center gap-1.5">
            <div className="relative">
              <input
                type="text"
                placeholder="Search Item / SKU Code..."
                value={filters.itemCode}
                onChange={(e) => updateFilter("itemCode", e.target.value)}
                className="pl-7 pr-3 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs w-44 focus:ring-1 focus:ring-indigo-500"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
            </div>
          </div>

          <button
            onClick={resetFilters}
            className="px-2.5 py-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 text-xs underline cursor-pointer"
          >
            Reset
          </button>
        </div>

        {/* Page Size & Row Counts */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <span>Show:</span>
            <select
              value={filters.limit}
              onChange={(e) => changeLimit(Number(e.target.value))}
              className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs"
            >
              <option value={50}>50 rows</option>
              <option value={100}>100 rows</option>
              <option value={250}>250 rows</option>
              <option value={500}>500 rows</option>
            </select>
          </div>

          {pagination && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                Page <span className="font-bold text-slate-800 dark:text-slate-200">{pagination.page}</span> of{" "}
                <span className="font-bold text-slate-800 dark:text-slate-200">{pagination.totalPages}</span>
                {pagination.totalRows > 0 && ` (${pagination.totalRows.toLocaleString()} rows)`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={pagination.page <= 1 || isFetching}
                  onClick={() => goToPage(pagination.page - 1)}
                  className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  title="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={!pagination.hasMore || isFetching}
                  onClick={() => goToPage(pagination.page + 1)}
                  className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  title="Next Page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mx-6 mt-3 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-md flex items-center gap-3 text-red-700 dark:text-red-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>Error loading query: {(error as any)?.message || "Failed to query database"}</span>
          <button onClick={() => refetch()} className="ml-auto underline font-bold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* 4. MAIN AG-GRID DATA TABLE */}
      <div className="flex-1 min-h-0 w-full pt-1">
        <div className="relative h-full w-full bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
          {isLoading && (
            <div className="absolute inset-0 z-20 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xs flex flex-col items-center justify-center gap-3">
              <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Loading AGG_SALE_MONTH Data...
              </span>
            </div>
          )}
          <GridTable
            rowData={data}
            columnDefs={columnDefs}
            pinnedBottomRowData={pinnedBottomRowData}
            height="100%"
            headerHeight={34}
            reportHeader={{ RptName: "AGG_SALE_MONTH (Item x Store x Month)" }}
            showToolbar={true}
          />
        </div>
      </div>



      {/* 6. SQL QUERY MODAL / DRAWER */}
      {showSqlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
              <div className="flex items-center gap-2.5">
                <Code2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Raw SQL Query: AGG_SALE_MONTH
                  </h3>
                  <p className="text-xs text-slate-500">
                    Executing directly against Logic ERP database with parameterization and HOD margin rule
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopySql}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-600" />
                      Copy SQL
                    </>
                  )}
                </button>
                <button
                  onClick={() => setShowSqlModal(false)}
                  className="p-1 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-auto flex-1 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed selection:bg-indigo-500 selection:text-white">
              <pre className="whitespace-pre">{sqlQuery || "No query available"}</pre>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-xs text-slate-500">
              <span>Grain: 1 row per FIN_YEAR_MONTH + STORE_CODE + ITEM_CODE</span>
              <button
                onClick={() => setShowSqlModal(false)}
                className="px-4 py-1.5 rounded-md bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
