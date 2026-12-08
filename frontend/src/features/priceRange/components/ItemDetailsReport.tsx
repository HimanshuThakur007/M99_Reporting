import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Database,
  FileSpreadsheet,
  Layers,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import ReportFilterBar, {
  type FilterKey,
  type ReportFilterValues,
} from "../../../components/filters/ReportFilterBar";
import { useItemDetails } from "../hooks/useItemDetails";

interface Props {
  state?: ReturnType<typeof useItemDetails>;
}

export default function ItemDetailsReport({ state }: Props) {
  const defaultState = useItemDetails();
  const {
    rowData,
    totalCount,
    limit,
    setLimit,
    loadMore,
    summaryMetrics,
    pinnedBottomRowData,
    priceRangeOptions,
    appliedFilters,
    applyFilters,
    resetFilters,
    activeFiltersCount,
    isLoading,
    isFetching,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [draftBarValues, setDraftBarValues] = useState<ReportFilterValues>({
    startDate: appliedFilters.startDate,
    endDate: appliedFilters.endDate,
    branches: [],
    departments: appliedFilters.departments,
    categories: appliedFilters.categories,
    subcategories: appliedFilters.subcategories,
    priceRanges: appliedFilters.priceRanges,
    sourcing: appliedFilters.sourcing,
  });

  useEffect(() => {
    setDraftBarValues({
      startDate: appliedFilters.startDate,
      endDate: appliedFilters.endDate,
      branches: [],
      departments: appliedFilters.departments,
      categories: appliedFilters.categories,
      subcategories: appliedFilters.subcategories,
      priceRanges: appliedFilters.priceRanges,
      sourcing: appliedFilters.sourcing,
    });
  }, [appliedFilters]);

  const appliedBarValues = useMemo<ReportFilterValues>(
    () => ({
      startDate: appliedFilters.startDate,
      endDate: appliedFilters.endDate,
      branches: [],
      departments: appliedFilters.departments,
      categories: appliedFilters.categories,
      subcategories: appliedFilters.subcategories,
      priceRanges: appliedFilters.priceRanges,
      sourcing: appliedFilters.sourcing,
    }),
    [appliedFilters]
  );

  const hasPendingChanges = useMemo(() => {
    const sameList = (a: any[] = [], b: any[] = []) =>
      a.length === b.length && a.every((item, idx) => item.value === b[idx]?.value);
    return (
      draftBarValues.startDate !== appliedFilters.startDate ||
      draftBarValues.endDate !== appliedFilters.endDate ||
      !sameList(draftBarValues.departments, appliedFilters.departments) ||
      !sameList(draftBarValues.categories, appliedFilters.categories) ||
      !sameList(draftBarValues.subcategories, appliedFilters.subcategories) ||
      !sameList(draftBarValues.priceRanges, appliedFilters.priceRanges) ||
      !sameList(draftBarValues.sourcing, appliedFilters.sourcing)
    );
  }, [appliedFilters, draftBarValues]);

  const handleApplyFilters = useCallback(() => {
    applyFilters({
      startDate: draftBarValues.startDate || "",
      endDate: draftBarValues.endDate || "",
      departments: draftBarValues.departments || [],
      categories: draftBarValues.categories || [],
      subcategories: draftBarValues.subcategories || [],
      priceRanges: draftBarValues.priceRanges || [],
      sourcing: draftBarValues.sourcing || [],
    });
  }, [applyFilters, draftBarValues]);

  const handleResetFilters = useCallback(() => {
    setDraftBarValues({
      startDate: "",
      endDate: "",
      branches: [],
      departments: [],
      categories: [],
      subcategories: [],
      priceRanges: [],
      sourcing: [],
    });
    resetFilters();
  }, [resetFilters]);

  const handleRemoveApplied = useCallback(
    (key: FilterKey, value?: string | number) => {
      const removeVal = (list: any[] = []) =>
        value !== undefined ? list.filter((x) => x.value !== value) : [];
      const next = {
        startDate: key === "dateRange" ? "" : appliedFilters.startDate,
        endDate: key === "dateRange" ? "" : appliedFilters.endDate,
        departments:
          key === "departments"
            ? removeVal(appliedFilters.departments)
            : appliedFilters.departments,
        categories:
          key === "categories"
            ? removeVal(appliedFilters.categories)
            : appliedFilters.categories,
        subcategories:
          key === "subcategories"
            ? removeVal(appliedFilters.subcategories)
            : appliedFilters.subcategories,
        priceRanges:
          key === "priceRanges"
            ? removeVal(appliedFilters.priceRanges)
            : appliedFilters.priceRanges,
        sourcing:
          key === "sourcing"
            ? removeVal(appliedFilters.sourcing)
            : appliedFilters.sourcing,
      };
      applyFilters(next);
    },
    [appliedFilters, applyFilters]
  );

  // Teal Header Classes matching PO Tracking structure and user reference colors
  const tealHeaderClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-center border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderLeftClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-left border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderRightClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-right border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderLastClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-right border-r-0 ag-header-cell-nowrap !whitespace-nowrap";

  const pinnedTotalCellClass =
    "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

  const columnDefs: ColDef[] = useMemo(() => {
    return [
      {
        headerName: "DEPARTMENT",
        field: "department",
        width: 170,
        minWidth: 150,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-slate-900 dark:text-slate-100 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "CATEGORY",
        field: "category",
        width: 170,
        minWidth: 150,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-semibold text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SUBCATEGORY",
        field: "subcategory",
        width: 180,
        minWidth: 160,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "MATERIAL",
        field: "material",
        width: 140,
        minWidth: 120,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-medium text-xs text-slate-600 dark:text-slate-400 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "IMPORT/LOCAL",
        field: "importLocal",
        width: 130,
        minWidth: 110,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center uppercase";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM NAME",
        field: "itemName",
        width: 330,
        minWidth: 280,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3 !font-black !text-sky-700 dark:!text-sky-300`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM CODE",
        field: "itemCode",
        width: 150,
        minWidth: 130,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM DESCRIPTION",
        field: "itemDescription",
        width: 330,
        minWidth: 280,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "text-xs text-slate-600 dark:text-slate-400 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SALE QTY",
        field: "saleQty",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "SALE VALUE",
        field: "saleValue",
        width: 130,
        minWidth: 115,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-black text-emerald-600 dark:text-emerald-400`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "STOCK QTY",
        field: "stockQty",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "STOCK VALUE (CP)",
        field: "stockValueCp",
        width: 140,
        minWidth: 125,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold text-blue-600 dark:text-blue-400`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "STOCK VALUE (SP)",
        field: "stockValueSp",
        width: 140,
        minWidth: 125,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-black text-indigo-600 dark:text-indigo-400`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "SALE RATE",
        field: "saleRate",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned() || params.value == null || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "PURCHASE RATE",
        field: "purchaseRate",
        width: 125,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned() || params.value == null || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "BASIC RATE",
        field: "basicRate",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned() || params.value == null || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "MRP",
        field: "mrp",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-bold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned() || params.value == null || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "MRP PRICE RANGE",
        field: "mrpPriceRange",
        width: 150,
        minWidth: 130,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SKU COUNT",
        field: "skuCount",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderLastClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} border-r-0 !justify-end !pr-3.5 font-black text-rose-600 dark:text-rose-400`;
          }
          return "font-bold text-xs text-slate-900 dark:text-white border-r-0 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "1";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
    ];
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Compact Single-Line Top Toolbar (matching Monthly DCSI Ason) */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left Side: Rows Badge + KPI Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Layers size={12} className="text-primary shrink-0" />
              <span className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                {rowData.length.toLocaleString("en-IN")} / {totalCount.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Sale Qty:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                {Math.round(summaryMetrics.totalSaleQty).toLocaleString("en-IN")}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-1 h-7 px-2 rounded-md bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300">
              <Database size={12} className="text-blue-500 shrink-0" />
              <span className="text-[10px] font-medium text-blue-700/80 dark:text-blue-400">
                Sale Val:
              </span>
              <span className="text-[11px] font-black text-blue-900 dark:text-blue-200">
                ₹{summaryMetrics.totalSaleValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Right Side: Filters + Rows + Refresh + Excel */}
          <div className="flex flex-wrap items-center gap-1.5">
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
                htmlFor="price-range-row-limit"
                className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase"
              >
                Rows:
              </label>
              <select
                id="price-range-row-limit"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value={100}>100</option>
                <option value={250}>250</option>
                <option value={500}>500</option>
                <option value={1000}>1000</option>
                <option value={2000}>2000</option>
                <option value={5000}>5000</option>
              </select>
            </div>

            <button
              type="button"
              onClick={refreshData}
              disabled={isFetching}
              title="Refresh Data"
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={12} className={isFetching ? "animate-spin text-primary" : ""} />
            </button>

            <button
              type="button"
              onClick={exportToExcel}
              disabled={rowData.length === 0}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer disabled:opacity-60"
              title="Export to Excel (.xlsx)"
            >
              <FileSpreadsheet size={12} className="text-emerald-600 dark:text-emerald-400" />
              <span>Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Multi-Select Filter Bar (matching Monthly DCSI Ason) */}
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
        showDateRange={true}
        showBranches={false}
        showDepartments={true}
        showCategories={true}
        showSubcategories={true}
        showPriceRanges={true}
        priceRangeOptions={priceRangeOptions}
        showSourcing={true}
      />

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoading && rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Loading Price Range Item Details...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating item master, sales &amp; closing stock from internal database
              </p>
            </div>
          ) : rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Layers size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Item Details Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching records for the selected filters.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <GridTable
                columnDefs={columnDefs}
                rowData={rowData}
                pinnedBottomRowData={pinnedBottomRowData}
                loading={isLoading}
                isLoadingMore={isFetching && rowData.length > 0}
                onLoadMore={loadMore}
                compact={true}
                headerHeight={42}
                height="100%"
                showToolbar={false}
                autoSizeColumns={false}
                reportHeader={{
                  RptName: "Price Range - Item Details Report",
                }}
                getRowId={(params: any) =>
                  params.node?.isRowPinned && params.node.isRowPinned()
                    ? "pinned-bottom-price-range-total"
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
