import { useMemo } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import {
  Package,
  TrendingUp,
  Percent,
} from "lucide-react";
import GridTable from "../../../components/GridTable/GridTable";
import {
  ColumnToggler,
  useColumnVisibility,
} from "../../../components/GridTable/ColumnToggler";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useDayWiseOpeningStockSale } from "../hooks/useDayWiseOpeningStockSale";

const fmtInt = (v: any) => {
  if (v === null || v === undefined || v === "") return "";
  return Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 });
};

const fmtCurrency = (v: any) => {
  if (v === null || v === undefined || v === "") return "";
  return `₹${Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

export default function DayWiseOpeningStockSaleReport() {
  const {
    localFilters,
    days,
    rows,
    pinnedBottomRow,
    metrics,
    page,
    limit,
    setLimit,
    isLoading,
    isFetching,
    isExporting,
    loadMore,
    refresh,
    exportToExcel,
  } = useDayWiseOpeningStockSale();

  const rawColumnDefs = useMemo<(ColDef | ColGroupDef)[]>(() => {
    const itemGroup: ColGroupDef = {
      headerName: "ITEM DETAILS",
      headerClass:
        "bg-[#E2EFDA] dark:bg-[#152e1c] text-[#1F4E78] dark:text-emerald-300 font-black text-xs tracking-wider text-center border-r-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "S.No",
          field: "sno",
          width: 62,
          pinned: "left",
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-600",
          valueFormatter: (p) =>
            p.node?.isRowPinned?.() ||
            p.value === null ||
            p.value === undefined ||
            p.value === ""
              ? ""
              : String(p.value),
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "font-black text-center text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-bold text-center text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Item Code",
          field: "itemCode",
          width: 118,
          pinned: "left",
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-mono font-bold text-primary border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Item Name",
          field: "itemName",
          width: 225,
          pinned: "left",
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "font-black text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700"
              : "font-semibold text-slate-800 dark:text-slate-200 border-r-2 border-slate-300 dark:border-slate-700",
        },
        {
          headerName: "Department",
          field: "department",
          width: 120,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Category",
          field: "category",
          width: 120,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Sub Category",
          field: "subCategory",
          width: 130,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "Sourcing",
          field: "sourcing",
          width: 90,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-400 dark:border-slate-600"
              : "text-slate-700 dark:text-slate-300 border-r-2 border-slate-300 dark:border-slate-700",
        },
      ],
    };

    const dayGroups: ColGroupDef[] = days.map((d) => {
      const isWk = d.isWeekend;
      const childHdr = isWk
        ? "bg-[#FCE4D6] dark:bg-[#3d2013] text-red-700 dark:text-amber-200 font-bold text-right text-xs"
        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-right text-xs";
      const stockCell = (p: any) => {
        if (p.node?.isRowPinned?.()) {
          return isWk
            ? "font-black text-right text-xs text-slate-900 dark:text-amber-100 bg-[#FCE4D6] dark:bg-[#3d2013] border-r border-orange-200 dark:border-orange-900"
            : "font-black text-right text-xs text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700";
        }
        return isWk
          ? "font-bold text-right text-xs text-slate-900 dark:text-amber-100 bg-[#FCE4D6]/35 dark:bg-[#3d2013]/25 border-r border-orange-100 dark:border-orange-950"
          : "font-medium text-right text-xs text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-850";
      };
      const saleCell = (p: any) => {
        if (p.node?.isRowPinned?.()) {
          return isWk
            ? "font-black text-right text-xs text-emerald-800 dark:text-emerald-300 bg-[#FCE4D6] dark:bg-[#3d2013] border-r border-orange-200 dark:border-orange-900"
            : "font-black text-right text-xs text-emerald-800 dark:text-emerald-300 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700";
        }
        const hasVal = Number(p.value || 0) > 0;
        return isWk
          ? `${hasVal ? "font-black text-emerald-700 dark:text-emerald-400" : "font-medium text-slate-400"} text-right text-xs bg-[#FCE4D6]/35 dark:bg-[#3d2013]/25 border-r border-orange-100 dark:border-orange-950`
          : `${hasVal ? "font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20" : "font-medium text-slate-400"} text-right text-xs border-r border-slate-100 dark:border-slate-850`;
      };
      const discCell = (p: any) => {
        if (p.node?.isRowPinned?.()) {
          return isWk
            ? "font-black text-right text-xs text-amber-800 dark:text-amber-200 bg-[#FCE4D6] dark:bg-[#3d2013] border-r-2 border-orange-300 dark:border-orange-800"
            : "font-black text-right text-xs text-amber-800 dark:text-amber-200 bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700";
        }
        const hasVal = Number(p.value || 0) > 0;
        return isWk
          ? `${hasVal ? "font-bold text-amber-700 dark:text-amber-300" : "font-medium text-slate-400"} text-right text-xs bg-[#FCE4D6]/35 dark:bg-[#3d2013]/25 border-r-2 border-orange-200 dark:border-orange-900`
          : `${hasVal ? "font-semibold text-amber-700 dark:text-amber-400 bg-amber-50/35 dark:bg-amber-950/20" : "font-medium text-slate-400"} text-right text-xs border-r-2 border-slate-200 dark:border-slate-800`;
      };

      return {
        headerName: `${d.dateStr} (${d.dayName})`,
        headerClass: isWk
          ? "bg-[#F8CBAD] dark:bg-[#5c341b] text-red-700 dark:text-rose-200 font-black text-xs text-center border-l border-orange-200 dark:border-orange-900"
          : "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-100 font-black text-xs text-center border-l border-slate-200 dark:border-slate-800",
        children: [
          {
            headerName: "Op. Qty",
            field: `oq_${d.isoDate}`,
            width: 80,
            type: "numericColumn",
            headerClass: childHdr,
            cellClass: stockCell,
            valueFormatter: (p) => fmtInt(p.value),
          },
          {
            headerName: "Op. Val",
            field: `ov_${d.isoDate}`,
            width: 94,
            type: "numericColumn",
            headerClass: childHdr,
            cellClass: stockCell,
            valueFormatter: (p) => fmtCurrency(p.value),
          },
          {
            headerName: "Sale Qty",
            field: `sq_${d.isoDate}`,
            width: 80,
            type: "numericColumn",
            headerClass: childHdr,
            cellClass: saleCell,
            valueFormatter: (p) => fmtInt(p.value),
          },
          {
            headerName: "Sale Val",
            field: `sv_${d.isoDate}`,
            width: 94,
            type: "numericColumn",
            headerClass: childHdr,
            cellClass: saleCell,
            valueFormatter: (p) => fmtCurrency(p.value),
          },
          {
            headerName: "Discount",
            field: `dc_${d.isoDate}`,
            width: 86,
            type: "numericColumn",
            headerClass: isWk
              ? "bg-[#FCE4D6] dark:bg-[#3d2013] text-red-700 dark:text-amber-200 font-bold text-right text-xs border-r border-orange-300 dark:border-orange-800"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-right text-xs border-r border-slate-300 dark:border-slate-700",
            cellClass: discCell,
            valueFormatter: (p) => fmtCurrency(p.value),
          },
        ],
      };
    });

    const summaryGroup: ColGroupDef = {
      headerName: "SUMMARY TOTALS",
      headerClass:
        "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-100 font-black text-xs tracking-wider text-center border-l-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "TOTAL SALE QTY",
          field: "totalSaleQty",
          width: 125,
          type: "numericColumn",
          headerClass:
            "bg-emerald-600 dark:bg-emerald-800 text-white font-black text-right text-xs",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "font-black text-right text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 border-r border-emerald-300 dark:border-emerald-700"
              : "font-black text-right text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20 border-r border-slate-200 dark:border-slate-800",
          valueFormatter: (p) => fmtInt(p.value),
        },
        {
          headerName: "TOTAL SALE VAL",
          field: "totalSaleVal",
          width: 135,
          type: "numericColumn",
          headerClass:
            "bg-blue-600 dark:bg-blue-800 text-white font-black text-right text-xs",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "font-black text-right text-sm text-blue-800 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/70 border-r border-blue-300 dark:border-blue-700"
              : "font-black text-right text-sm text-blue-700 dark:text-blue-300 bg-blue-50/50 dark:bg-blue-950/20 border-r border-slate-200 dark:border-slate-800",
          valueFormatter: (p) => fmtCurrency(p.value),
        },
        {
          headerName: "TOTAL DISCOUNT",
          field: "totalDiscount",
          width: 130,
          type: "numericColumn",
          headerClass:
            "bg-amber-600 dark:bg-amber-800 text-white font-black text-right text-xs",
          cellClass: (p: any) =>
            p.node?.isRowPinned?.()
              ? "font-black text-right text-sm text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70"
              : "font-black text-right text-sm text-amber-700 dark:text-amber-300 bg-amber-50/50 dark:bg-amber-950/20",
          valueFormatter: (p) => fmtCurrency(p.value),
        },
      ],
    };

    return [itemGroup, summaryGroup, ...dayGroups];
  }, [days]);

  const { columnDefs: baseProcessedDefs, hiddenColumns, onToggleColumn } =
    useColumnVisibility(rawColumnDefs, "day_wise_opening_stock_sale_cols_v1");

  // Apply global day-metric visibility (`day_oq`, `day_ov`, `day_sq`, `day_sv`, `day_dc`) across all dates
  const columnDefs = useMemo(() => {
    const metricPrefixToKey: Record<string, string> = {
      oq_: "day_oq",
      ov_: "day_ov",
      sq_: "day_sq",
      sv_: "day_sv",
      dc_: "day_dc",
    };

    const applyMetricHide = (col: ColDef | ColGroupDef): ColDef | ColGroupDef => {
      if ("children" in col && Array.isArray(col.children)) {
        return { ...col, children: col.children.map(applyMetricHide) };
      }
      const leaf = col as ColDef;
      if (leaf.field) {
        const prefix = leaf.field.slice(0, 3);
        const metricKey = metricPrefixToKey[prefix];
        if (metricKey && hiddenColumns.has(metricKey)) {
          return { ...leaf, hide: true };
        }
      }
      return leaf;
    };

    return baseProcessedDefs.map(applyMetricHide);
  }, [baseProcessedDefs, hiddenColumns]);

  // Show only base/summary columns + the 5 global daily metric toggles (not every dynamic date)
  const toolbarColumns = useMemo(
    () => [
      { field: "sno", headerName: "S.No" },
      { field: "itemCode", headerName: "Item Code" },
      { field: "itemName", headerName: "Item Name" },
      { field: "department", headerName: "Department" },
      { field: "category", headerName: "Category" },
      { field: "subCategory", headerName: "Sub Category" },
      { field: "sourcing", headerName: "Sourcing" },
      { field: "totalSaleQty", headerName: "TOTAL SALE QTY" },
      { field: "totalSaleVal", headerName: "TOTAL SALE VAL" },
      { field: "totalDiscount", headerName: "TOTAL DISCOUNT" },
      { field: "day_oq", headerName: "Daily: Op. Qty" },
      { field: "day_ov", headerName: "Daily: Op. Val" },
      { field: "day_sq", headerName: "Daily: Sale Qty" },
      { field: "day_sv", headerName: "Daily: Sale Val" },
      { field: "day_dc", headerName: "Daily: Discount" },
    ],
    []
  );

  const pinnedBottomRowData = useMemo(
    () => (pinnedBottomRow ? [pinnedBottomRow] : []),
    [pinnedBottomRow]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-[#070a13] overflow-hidden">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Package size={12} className="text-primary shrink-0" />
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {rows.length.toLocaleString()} / {metrics.totalRecords.toLocaleString()} Items
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Sale:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                {fmtInt(metrics.totalSaleQty)} ({fmtCurrency(metrics.totalSaleVal)})
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 text-amber-800 dark:text-amber-300">
              <Percent size={12} className="text-amber-500 shrink-0" />
              <span className="text-[10px] font-medium text-amber-700/80 dark:text-amber-400">
                Discount:
              </span>
              <span className="text-[11px] font-black text-amber-900 dark:text-amber-200">
                {fmtCurrency(metrics.totalDiscount)}
              </span>
            </div>
          </div>
        }
        columnsControl={
          <ColumnToggler
            columns={toolbarColumns}
            hiddenColumns={hiddenColumns}
            onToggleColumn={onToggleColumn}
          />
        }
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        rowLimit={{
          id: "op-stock-sale-limit",
          value: limit,
          onChange: setLimit,
          options: [50, 100, 200],
        }}
        onRefresh={refresh}
        isRefreshing={isLoading || isFetching}
        refreshDisabled={isLoading || isFetching}
        onExport={() => exportToExcel(hiddenColumns)}
        exportDisabled={rows.length === 0 || isExporting}
        isExporting={isExporting}
      />

      {/* Unified Inline Filter Bar */}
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
        showItemCode={true}
        showBranches={true}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showSourcing={true}
        showStatus={false}
      />

      {/* Full-Bleed ERP AG-Grid with Infinite Scroll */}
      <div className="flex-1 min-h-0 relative">
        <div className="h-full w-full bg-white dark:bg-[#070a13] overflow-hidden flex flex-col">
          <GridTable
            columnDefs={columnDefs}
            rowData={rows}
            pinnedBottomRowData={pinnedBottomRowData}
            compact={true}
            showToolbar={false}
            showColumnToggler={false}
            height="100%"
            autoSizeColumns={false}
            onLoadMore={loadMore}
            loading={isLoading && page === 1}
            isLoadingMore={isFetching && page > 1}
            getRowId={(params: any) =>
              params.node?.isRowPinned && params.node.isRowPinned()
                ? "pinned-bottom-row"
                : `${params.data?.itemCode}_${params.data?.sno}`
            }
          />
        </div>
      </div>
    </div>
  );
}
