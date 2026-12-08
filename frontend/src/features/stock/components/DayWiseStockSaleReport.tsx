import { useMemo, useState, useCallback, useEffect } from "react";
import {
  Store,
  TrendingUp,
  FileSpreadsheet,
  Database,
  RefreshCw,
  Loader2,
  Table,
  FolderTree,
  Folder,
  ChevronRight,
  ChevronDown,
  ChevronsUpDown,
  ChevronsDownUp,
  Layers,
  SlidersHorizontal,
  Search,
  X,
} from "lucide-react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useDayWiseStockSale } from "../hooks/useDayWiseStockSale";
import type { OptionType } from "../../../context/FilterContext";
import {
  fetchDayWiseStockSaleStoresSummary,
  fetchDayWiseStockSaleReport,
  type StoreSummaryItem,
  type DayWiseStockSaleFilterParams,
} from "../services/dayWiseStockSale.api";
import type { DayWiseStockSaleItem } from "../data/dayWiseStockSaleDummyData";

interface Props {
  state?: ReturnType<typeof useDayWiseStockSale>;
}

export default function DayWiseStockSaleReport({ state }: Props) {
  const defaultState = useDayWiseStockSale();
  const {
    days,
    rowData,
    summaryMetrics,
    pinnedBottomRowData,
    appliedFilters,
    applyFilters,
    resetFilters,
    activeFiltersCount,
    apiFilterParams,
    page,
    limit,
    setLimit,
    totalRecords,
    loadMore,
    isLoading,
    isFetching,
    isExporting,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  const [showFiltersBar, setShowFiltersBar] = useState(false);

  // Draft (pending) filter states — only committed when user clicks Apply
  const [draftStartDate, setDraftStartDate] = useState<string>(appliedFilters.startDate);
  const [draftEndDate, setDraftEndDate] = useState<string>(appliedFilters.endDate);
  const [draftBranches, setDraftBranches] = useState<OptionType[]>(appliedFilters.branches);
  const [draftDepartments, setDraftDepartments] = useState<OptionType[]>(appliedFilters.departments);
  const [draftCategories, setDraftCategories] = useState<OptionType[]>(appliedFilters.categories);
  const [draftSubcategories, setDraftSubcategories] = useState<OptionType[]>(appliedFilters.subcategories);
  const [draftSearch, setDraftSearch] = useState<string>(appliedFilters.search);

  useEffect(() => {
    setDraftStartDate(appliedFilters.startDate);
    setDraftEndDate(appliedFilters.endDate);
    setDraftBranches(appliedFilters.branches);
    setDraftDepartments(appliedFilters.departments);
    setDraftCategories(appliedFilters.categories);
    setDraftSubcategories(appliedFilters.subcategories);
    setDraftSearch(appliedFilters.search);
  }, [appliedFilters]);

  const hasPendingChanges = useMemo(() => {
    const sameList = (a: OptionType[], b: OptionType[]) =>
      a.length === b.length && a.every((item, idx) => item.value === b[idx]?.value);
    return (
      draftStartDate !== appliedFilters.startDate ||
      draftEndDate !== appliedFilters.endDate ||
      draftSearch.trim() !== appliedFilters.search.trim() ||
      !sameList(draftBranches, appliedFilters.branches) ||
      !sameList(draftDepartments, appliedFilters.departments) ||
      !sameList(draftCategories, appliedFilters.categories) ||
      !sameList(draftSubcategories, appliedFilters.subcategories)
    );
  }, [
    draftStartDate,
    draftEndDate,
    draftSearch,
    draftBranches,
    draftDepartments,
    draftCategories,
    draftSubcategories,
    appliedFilters,
  ]);

  const handleApplyFilters = useCallback(() => {
    applyFilters({
      startDate: draftStartDate,
      endDate: draftEndDate,
      branches: draftBranches,
      departments: draftDepartments,
      categories: draftCategories,
      subcategories: draftSubcategories,
      search: draftSearch.trim(),
    });
  }, [
    applyFilters,
    draftStartDate,
    draftEndDate,
    draftBranches,
    draftDepartments,
    draftCategories,
    draftSubcategories,
    draftSearch,
  ]);

  const handleResetAllFilters = useCallback(() => {
    setDraftStartDate("");
    setDraftEndDate("");
    setDraftBranches([]);
    setDraftDepartments([]);
    setDraftCategories([]);
    setDraftSubcategories([]);
    setDraftSearch("");
    resetFilters();
  }, [resetFilters]);

  const filterParams = useMemo<DayWiseStockSaleFilterParams>(
    () => ({
      branches: apiFilterParams.branches,
      departments: apiFilterParams.departments,
      categories: apiFilterParams.categories,
      subcategories: apiFilterParams.subcategories,
      search: apiFilterParams.search,
      monthYear: apiFilterParams.monthYear,
      startDate: apiFilterParams.startDate,
      endDate: apiFilterParams.endDate,
    }),
    [apiFilterParams]
  );

  // View Mode: 'flat' (untouched standard table) or 'tree' (collapsible hierarchical AG Grid view)
  const [viewMode, setViewMode] = useState<"flat" | "tree">("flat");
  const [treeGroupingMode, setTreeGroupingMode] = useState<"store-dept" | "store">("store-dept");
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  // All 113 Stores summary state for Tree View
  const [allStores, setAllStores] = useState<StoreSummaryItem[]>([]);
  const [isLoadingStores, setIsLoadingStores] = useState<boolean>(false);
  const [loadedStoreItems, setLoadedStoreItems] = useState<Record<string, DayWiseStockSaleItem[]>>({});
  const [loadingStoreKeys, setLoadingStoreKeys] = useState<Set<string>>(new Set());

  // Fetch all stores summary when in Tree View or when filters change
  const loadStoresSummary = useCallback(async () => {
    setIsLoadingStores(true);
    setLoadedStoreItems({});
    try {
      const res = await fetchDayWiseStockSaleStoresSummary(filterParams);
      if (res.success && res.data) {
        setAllStores(res.data.stores || []);
      }
    } catch (err) {
      console.error("[DayWiseStockSaleReport] Failed to load stores summary:", err);
    } finally {
      setIsLoadingStores(false);
    }
  }, [filterParams]);

  useEffect(() => {
    if (viewMode === "tree") {
      loadStoresSummary();
    }
  }, [viewMode, loadStoresSummary]);

  // Toggle single group node expand/collapse with lazy on-demand fetch
  const toggleGroupExpand = useCallback(
    async (key: string, storeCode?: number, storeName?: string) => {
      const isExpanding = !expandedKeys.has(key);

      setExpandedKeys((prev) => {
        const next = new Set(prev);
        if (next.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        return next;
      });

      // If expanding a store and items are not yet loaded, fetch them on demand
      if (isExpanding && key.startsWith("store:")) {
        const sName = storeName || key.replace("store:", "");
        const sCode =
          storeCode ??
          allStores.find((s) => s.storeName === sName)?.storeCode;

        if (sName && sCode != null && !loadedStoreItems[sName]) {
          setLoadingStoreKeys((prev) => new Set(prev).add(key));
          try {
            const res = await fetchDayWiseStockSaleReport({
              ...filterParams,
              branches: [sCode],
              page: 1,
              limit: 5000,
            });
            if (res.success && res.data) {
              setLoadedStoreItems((prev) => ({
                ...prev,
                [sName]: res.data.rows || [],
              }));
            }
          } catch (err) {
            console.error(`Failed to load items for store ${sName}:`, err);
          } finally {
            setLoadingStoreKeys((prev) => {
              const next = new Set(prev);
              next.delete(key);
              return next;
            });
          }
        }
      }
    },
    [expandedKeys, allStores, loadedStoreItems, filterParams]
  );

  // Expand all groups in tree view
  const expandAll = useCallback(() => {
    const allKeys = new Set<string>();

    if (allStores.length > 0) {
      for (const s of allStores) {
        allKeys.add(`store:${s.storeName}`);
        const items = loadedStoreItems[s.storeName];
        if (items && treeGroupingMode === "store-dept") {
          const depts = new Set(items.map((it) => it.department || "GENERAL"));
          for (const d of depts) {
            allKeys.add(`dept:${s.storeName}:${d}`);
          }
        }
      }
    } else {
      const storeMap = new Map<string, DayWiseStockSaleItem[]>();
      for (const item of rowData) {
        const s = item.storeName || "Unassigned Store";
        if (!storeMap.has(s)) storeMap.set(s, []);
        storeMap.get(s)!.push(item);
      }
      for (const [storeName, items] of storeMap.entries()) {
        allKeys.add(`store:${storeName}`);
        if (treeGroupingMode === "store-dept") {
          const depts = new Set(items.map((it) => it.department || "GENERAL"));
          for (const d of depts) {
            allKeys.add(`dept:${storeName}:${d}`);
          }
        }
      }
    }
    setExpandedKeys(allKeys);
  }, [allStores, loadedStoreItems, treeGroupingMode, rowData]);

  // Collapse all groups in tree view
  const collapseAll = useCallback(() => {
    setExpandedKeys(new Set());
  }, []);

  // Build Column Definitions for AG Grid
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    // 1. Static Store & Item Details Group - Perfect Soft Sage Green Parent Header
    const staticGroup: ColGroupDef = {
      headerName: "ITEM & STORE DETAILS",
      headerClass:
        "bg-[#E2EFDA] dark:bg-[#152e1c] text-[#1F4E78] dark:text-emerald-300 font-black text-xs tracking-wider text-center border-r-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "SNO.",
          field: "sno",
          pinned: "left",
          suppressMovable: true,
          width: 75,
          minWidth: 65,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "font-black text-center text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-bold text-center text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
          valueGetter: (params: any) => {
            if (params.node.isRowPinned()) return "";
            return (
              params.data?.sno ??
              (params.node.rowIndex != null ? params.node.rowIndex + 1 : "")
            );
          },
        },
        {
          headerName: "Store Name",
          field: "storeName",
          pinned: "left",
          suppressMovable: true,
          width: 230,
          minWidth: 210,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              return "font-black text-center text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700";
            }
            return "font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
          },
        },
        {
          headerName: "COMPANY NAME",
          field: "companyName",
          pinned: "left",
          width: 155,
          minWidth: 145,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "text-center font-mono font-medium text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "DEPARTMENT",
          field: "department",
          width: 155,
          minWidth: 145,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "CATEGORY",
          field: "category",
          width: 135,
          minWidth: 125,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "SUB CATEGORY",
          field: "subCategory",
          width: 150,
          minWidth: 140,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "NEW COMPANY NAME",
          field: "newCompanyName",
          width: 200,
          minWidth: 185,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "SKU",
          field: "sku",
          width: 140,
          minWidth: 130,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : "font-mono font-bold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "PRODUCT NAME",
          field: "productName",
          width: 250,
          minWidth: 230,
          sortable: true,
          wrapHeaderText: false,
          headerClass:
            "bg-primary text-white font-bold border-r-2 border-slate-400 dark:border-slate-600",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              return "font-black text-right pr-4 text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700";
            }
            return "font-semibold text-slate-900 dark:text-slate-100 border-r-2 border-slate-300 dark:border-slate-700";
          },
        },
      ],
    };

    // 2. Day-Wise Groups (Pairs of Closing Stock & Net Sale Quantity)
    const dayGroups: ColGroupDef[] = days.map((day) => {
      const isWk = day.isWeekend;

      return {
        headerName: `${day.dateStr} (${day.dayName})`,
        headerClass: isWk
          ? "bg-[#F8CBAD] dark:bg-[#5c341b] text-red-700 dark:text-rose-200 font-black text-xs text-center border-l border-orange-200 dark:border-orange-900"
          : "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-100 font-black text-xs text-center border-l border-slate-200 dark:border-slate-800",
        children: [
          {
            field: `c_${day.dateStr}`,
            headerName: "Closing Stock",
            headerTooltip: `${day.dateStr} - Closing Stock`,
            width: 130,
            minWidth: 120,
            sortable: true,
            wrapHeaderText: false,
            type: "numericColumn",
            headerClass: isWk
              ? "bg-[#FCE4D6] dark:bg-[#3d2013] text-red-700 dark:text-amber-200 font-bold text-right text-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-right text-xs",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return isWk
                  ? "font-black text-right text-xs text-slate-900 dark:text-amber-100 bg-[#FCE4D6] dark:bg-[#3d2013] border-r border-orange-200 dark:border-orange-900"
                  : "font-black text-right text-xs text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700";
              }
              return isWk
                ? "font-bold text-right text-xs text-slate-900 dark:text-amber-100 bg-[#FCE4D6]/35 dark:bg-[#3d2013]/25 border-r border-orange-100 dark:border-orange-950"
                : "font-medium text-right text-xs text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-850";
            },
            valueFormatter: (params: any) => {
              if (
                params.value === null ||
                params.value === undefined ||
                params.value === ""
              )
                return "";
              return Number(params.value).toLocaleString();
            },
          },
          {
            field: `s_${day.dateStr}`,
            headerName: "Net Sale Quantity",
            headerTooltip: `${day.dateStr} - Net Sale Quantity`,
            width: 160,
            minWidth: 145,
            sortable: true,
            wrapHeaderText: false,
            type: "numericColumn",
            headerClass: isWk
              ? "bg-[#FCE4D6] dark:bg-[#3d2013] text-red-700 dark:text-amber-200 font-bold text-right text-xs border-r border-orange-300 dark:border-orange-800"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-right text-xs border-r border-slate-300 dark:border-slate-700",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return isWk
                  ? "font-black text-right text-xs text-slate-900 dark:text-amber-100 bg-[#FCE4D6] dark:bg-[#3d2013] border-r-2 border-orange-300 dark:border-orange-800"
                  : "font-black text-right text-xs text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700";
              }
              const val = Number(params.value || 0);
              const isSale = val > 0;
              return isWk
                ? `${isSale ? "font-black text-emerald-700 dark:text-emerald-400" : "font-medium text-slate-400"} text-right text-xs bg-[#FCE4D6]/35 dark:bg-[#3d2013]/25 border-r-2 border-orange-200 dark:border-orange-900`
                : `${isSale ? "font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20" : "font-medium text-slate-400"} text-right text-xs border-r-2 border-slate-200 dark:border-slate-800`;
            },
            valueFormatter: (params: any) => {
              if (
                params.value === null ||
                params.value === undefined ||
                params.value === ""
              )
                return "";
              return Number(params.value).toLocaleString();
            },
          },
        ],
      };
    });

    // 3. Trailing Summary Columns Group
    const summaryGroup: ColGroupDef = {
      headerName: "SUMMARY TOTALS",
      headerClass:
        "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-100 font-black text-xs tracking-wider text-center border-l-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "TOTAL SALE QTY",
          field: "totalSaleQty",
          width: 150,
          minWidth: 140,
          sortable: true,
          wrapHeaderText: false,
          type: "numericColumn",
          headerClass:
            "bg-emerald-600 dark:bg-emerald-800 text-white font-black text-right text-xs",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              return "font-black text-right text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 border-r border-emerald-300 dark:border-emerald-700";
            }
            return "font-black text-right text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20 border-r border-slate-200 dark:border-slate-800";
          },
          valueFormatter: (params: any) => {
            if (
              params.value === null ||
              params.value === undefined ||
              params.value === ""
            )
              return "-";
            return Number(params.value).toLocaleString();
          },
        },
        {
          headerName: "CLOSING STOCK",
          field: "closingStock",
          width: 145,
          minWidth: 135,
          sortable: true,
          wrapHeaderText: false,
          type: "numericColumn",
          headerClass:
            "bg-blue-600 dark:bg-blue-800 text-white font-black text-right text-xs",
          cellClass: (params: any) => {
            if (params.node.isRowPinned()) {
              return "font-black text-right text-sm text-blue-800 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/70 border-r border-blue-300 dark:border-blue-700";
            }
            return "font-black text-right text-sm text-blue-700 dark:text-blue-300 bg-blue-50/50 dark:bg-blue-950/20 border-r border-slate-200 dark:border-slate-800";
          },
          valueFormatter: (params: any) => {
            if (
              params.value === null ||
              params.value === undefined ||
              params.value === ""
            )
              return "-";
            return Number(params.value).toLocaleString();
          },
        },
        {
          headerName: "PURCHASE RATE",
          field: "purchaseRate",
          width: 145,
          minWidth: 135,
          sortable: true,
          wrapHeaderText: false,
          type: "numericColumn",
          headerClass: "bg-primary text-white font-bold text-right text-xs",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 font-bold text-right"
              : "font-semibold text-right text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
          valueFormatter: (params: any) => {
            if (
              params.value === null ||
              params.value === undefined ||
              params.value === ""
            )
              return "";
            return Number(params.value).toFixed(2);
          },
        },
        {
          headerName: "SALE RATE",
          field: "saleRate",
          width: 135,
          minWidth: 125,
          sortable: true,
          wrapHeaderText: false,
          type: "numericColumn",
          headerClass: "bg-primary text-white font-bold text-right text-xs",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "bg-slate-100 dark:bg-slate-800 font-bold text-right"
              : "font-bold text-right text-slate-900 dark:text-white",
          valueFormatter: (params: any) => {
            if (
              params.value === null ||
              params.value === undefined ||
              params.value === ""
            )
              return "";
            return Number(params.value).toFixed(2);
          },
        },
      ],
    };

    return [staticGroup, ...dayGroups, summaryGroup];
  }, [days]);

  // Build Tree View Column Definitions for Collapsible AG Grid
  const treeColumnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    // 1. Static Tree Hierarchy Group
    const treeStaticGroup: ColGroupDef = {
      headerName: "ITEM & STORE HIERARCHY",
      headerClass:
        "bg-[#E2EFDA] dark:bg-[#152e1c] text-[#1F4E78] dark:text-emerald-300 font-black text-xs tracking-wider text-center border-r-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "SNO.",
          field: "sno",
          pinned: "left",
          suppressMovable: true,
          width: 70,
          minWidth: 60,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-600",
          cellClass: (params: any) =>
            params.node.isRowPinned()
              ? "font-black text-center text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700"
              : params.data?._isGroup
                ? "font-black text-center text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700"
                : "font-bold text-center text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800",
          valueGetter: (params: any) => {
            if (params.node.isRowPinned()) return "";
            if (params.data?._isGroup && params.data?._level > 0) return "";
            return (
              params.data?.sno ??
              (params.node.rowIndex != null ? params.node.rowIndex + 1 : "")
            );
          },
        },
        {
          headerName: "Store / Hierarchy",
          field: "storeName",
          pinned: "left",
          suppressMovable: true,
          width: 320,
          minWidth: 280,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellRenderer: (params: any) => {
            if (params.node.isRowPinned()) {
              return "font-black text-center";
            }
            const data = params.data;
            if (!data) return null;

            if (data._isLoadingRow) {
              const indent = (data._level || 1) * 18;
              return (
                <div
                  className="flex items-center gap-2 h-full w-full text-xs font-semibold text-primary animate-pulse"
                  style={{ paddingLeft: `${indent}px` }}
                >
                  <Loader2 size={13} className="animate-spin text-primary shrink-0" />
                  <span className="italic">{data.storeName}</span>
                </div>
              );
            }

            if (data._isGroup) {
              const indent = (data._level || 0) * 18;
              const isStore = data._level === 0;

              return (
                <div
                  className="flex items-center gap-1.5 cursor-pointer select-none h-full w-full py-0.5"
                  style={{ paddingLeft: `${indent}px` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleGroupExpand(data._groupKey, data._storeCode, data.storeName);
                  }}
                >
                  <button
                    type="button"
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {data._isLoading ? (
                      <Loader2 size={14} className="animate-spin text-primary shrink-0" />
                    ) : data._isExpanded ? (
                      <ChevronDown size={14} />
                    ) : (
                      <ChevronRight size={14} />
                    )}
                  </button>
                  {isStore ? (
                    <Store size={14} className="text-primary shrink-0" />
                  ) : (
                    <Folder size={14} className="text-amber-500 shrink-0" />
                  )}
                  <span
                    className={`truncate ${
                      isStore
                        ? "font-black text-slate-900 dark:text-white"
                        : "font-bold text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {data._groupLabel}
                  </span>
                  <span className="ml-auto mr-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20 shrink-0">
                    {Number(data._childCount || 0).toLocaleString()} items
                  </span>
                </div>
              );
            }

            const indent = (data._level || 1) * 18;
            return (
              <div
                className="flex items-center gap-1.5 h-full w-full"
                style={{ paddingLeft: `${indent}px` }}
              >
                <span className="text-slate-400 dark:text-slate-500 font-mono text-xs">
                  └─
                </span>
                <span className="truncate text-slate-700 dark:text-slate-300 font-medium">
                  {data.storeName}
                </span>
              </div>
            );
          },
        },
        {
          headerName: "COMPANY NAME",
          field: "companyName",
          pinned: "left",
          width: 140,
          minWidth: 120,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-600",
          cellClass: (params: any) =>
            params.data?._isGroup
              ? "text-center border-r border-slate-200 dark:border-slate-700"
              : "text-center font-mono font-medium text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "DEPARTMENT",
          field: "department",
          width: 155,
          minWidth: 140,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-600",
          cellClass: (params: any) =>
            params.data?._isGroup
              ? "font-black text-center text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700"
              : "text-center font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "CATEGORY",
          field: "category",
          width: 155,
          minWidth: 140,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-600",
          cellClass: (params: any) =>
            params.data?._isGroup
              ? "text-center font-bold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700"
              : "text-center font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "SUB CATEGORY",
          field: "subCategory",
          width: 155,
          minWidth: 140,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold text-center border-r border-slate-600",
          cellClass:
            "text-center font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "NEW COMPANY NAME",
          field: "newCompanyName",
          width: 180,
          minWidth: 160,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass:
            "font-medium text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "SKU",
          field: "sku",
          width: 140,
          minWidth: 130,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold border-r border-slate-600",
          cellClass: (params: any) =>
            params.data?._isGroup
              ? "text-center border-r border-slate-200 dark:border-slate-700"
              : "font-mono font-bold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
        },
        {
          headerName: "PRODUCT NAME",
          field: "productName",
          width: 250,
          minWidth: 230,
          sortable: true,
          headerClass:
            "bg-primary text-white font-bold border-r-2 border-slate-400 dark:border-slate-600",
          cellClass: (params: any) =>
            params.data?._isGroup
              ? "font-bold text-slate-700 dark:text-slate-300 border-r-2 border-slate-400 dark:border-slate-600"
              : "font-semibold text-slate-900 dark:text-slate-100 border-r-2 border-slate-400 dark:border-slate-600",
        },
      ],
    };

    // Re-use day groups and summary group
    const dayGroupsForTree: ColGroupDef[] = days.map((day) => {
      const isWk = day.isWeekend;

      return {
        headerName: `${day.dateStr} (${day.dayName})`,
        headerClass: isWk
          ? "bg-[#F8CBAD] dark:bg-[#5c341b] text-red-700 dark:text-rose-200 font-black text-xs text-center border-l border-orange-200 dark:border-orange-900"
          : "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-100 font-black text-xs text-center border-l border-slate-200 dark:border-slate-800",
        children: [
          {
            field: `c_${day.dateStr}`,
            headerName: "Closing Stock",
            headerTooltip: `${day.dateStr} - Closing Stock`,
            width: 130,
            minWidth: 120,
            sortable: true,
            type: "numericColumn",
            headerClass: isWk
              ? "bg-[#FCE4D6] dark:bg-[#3d2013] text-red-700 dark:text-amber-200 font-bold text-right text-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-right text-xs",
            cellClass: (params: any) => {
              if (params.node.isRowPinned() || params.data?._isGroup) {
                return "font-bold text-right text-xs border-r border-slate-200 dark:border-slate-700";
              }
              return "font-medium text-right text-xs text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-850";
            },
            valueFormatter: (params: any) => {
              if (
                params.value === null ||
                params.value === undefined ||
                params.value === ""
              )
                return "";
              return Number(params.value).toLocaleString();
            },
          },
          {
            field: `s_${day.dateStr}`,
            headerName: "Net Sale Quantity",
            headerTooltip: `${day.dateStr} - Net Sale Quantity`,
            width: 160,
            minWidth: 145,
            sortable: true,
            type: "numericColumn",
            headerClass: isWk
              ? "bg-[#FCE4D6] dark:bg-[#3d2013] text-red-700 dark:text-amber-200 font-bold text-right text-xs border-r border-orange-300 dark:border-orange-800"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-right text-xs border-r border-slate-300 dark:border-slate-700",
            cellClass: (params: any) => {
              if (params.node.isRowPinned()) {
                return "font-black text-right text-xs text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700";
              }
              if (params.data?._isGroup) {
                return "font-black text-right text-xs text-emerald-800 dark:text-emerald-300 border-r-2 border-slate-300 dark:border-slate-700";
              }
              const val = Number(params.value || 0);
              const isSale = val > 0;
              return `${
                isSale
                  ? "font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20"
                  : "font-medium text-slate-400"
              } text-right text-xs border-r-2 border-slate-200 dark:border-slate-800`;
            },
            valueFormatter: (params: any) => {
              if (
                params.value === null ||
                params.value === undefined ||
                params.value === ""
              )
                return "";
              return Number(params.value).toLocaleString();
            },
          },
        ],
      };
    });

    const summaryGroupForTree: ColGroupDef = {
      headerName: "SUMMARY TOTALS",
      headerClass:
        "bg-[#BDD7EE] dark:bg-[#1e3a5f] text-[#1F4E78] dark:text-slate-100 font-black text-xs tracking-wider text-center border-l-2 border-slate-400 dark:border-slate-600",
      children: [
        {
          headerName: "TOTAL SALE QTY",
          field: "totalSaleQty",
          width: 150,
          minWidth: 140,
          sortable: true,
          type: "numericColumn",
          headerClass:
            "bg-emerald-600 dark:bg-emerald-800 text-white font-black text-right text-xs",
          cellClass: (params: any) => {
            if (params.node.isRowPinned() || params.data?._isGroup) {
              return "font-black text-right text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-100/60 dark:bg-emerald-950/60 border-r border-emerald-300 dark:border-emerald-700";
            }
            return "font-black text-right text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20 border-r border-slate-200 dark:border-slate-800";
          },
          valueFormatter: (params: any) => {
            if (
              params.value === null ||
              params.value === undefined ||
              params.value === ""
            )
              return "-";
            return Number(params.value).toLocaleString();
          },
        },
        {
          headerName: "CLOSING STOCK",
          field: "closingStock",
          width: 145,
          minWidth: 135,
          sortable: true,
          type: "numericColumn",
          headerClass:
            "bg-blue-600 dark:bg-blue-800 text-white font-black text-right text-xs",
          cellClass: "font-black text-right text-sm text-blue-700 dark:text-blue-300 border-r border-slate-200 dark:border-slate-800",
          valueFormatter: (params: any) => {
            if (
              params.value === null ||
              params.value === undefined ||
              params.value === ""
            )
              return "-";
            return Number(params.value).toLocaleString();
          },
        },
        {
          headerName: "PURCHASE RATE",
          field: "purchaseRate",
          width: 145,
          minWidth: 135,
          sortable: true,
          type: "numericColumn",
          headerClass: "bg-primary text-white font-bold text-right text-xs",
          cellClass: "font-semibold text-right text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
          valueFormatter: (params: any) => {
            if (
              params.value === null ||
              params.value === undefined ||
              params.value === ""
            )
              return "";
            return Number(params.value).toFixed(2);
          },
        },
        {
          headerName: "SALE RATE",
          field: "saleRate",
          width: 135,
          minWidth: 125,
          sortable: true,
          type: "numericColumn",
          headerClass: "bg-primary text-white font-bold text-right text-xs",
          cellClass: "font-bold text-right text-slate-900 dark:text-white",
          valueFormatter: (params: any) => {
            if (
              params.value === null ||
              params.value === undefined ||
              params.value === ""
            )
              return "";
            return Number(params.value).toFixed(2);
          },
        },
      ],
    };

    return [treeStaticGroup, ...dayGroupsForTree, summaryGroupForTree];
  }, [days, toggleGroupExpand]);

  // Group and flatten rowData or allStores into a collapsible tree for AG Grid Community
  const treeRowData = useMemo(() => {
    // If allStores is populated, render all 113 branches as Level 0 group rows with on-demand lazy loading
    if (allStores.length > 0) {
      const outputRows: any[] = [];
      let globalSno = 1;

      for (const store of allStores) {
        const storeName = store.storeName;
        const storeCode = store.storeCode;
        const storeKey = `store:${storeName}`;
        const isStoreExpanded = expandedKeys.has(storeKey);
        const isStoreLoading = loadingStoreKeys.has(storeKey);

        const storeRow: any = {
          id: storeKey,
          sno: globalSno++,
          _isGroup: true,
          _level: 0,
          _groupKey: storeKey,
          _groupLabel: storeName,
          _childCount: store.totalItems,
          _isExpanded: isStoreExpanded,
          _isLoading: isStoreLoading,
          _storeCode: storeCode,
          storeName: storeName,
          companyName: "",
          department: "STORE TOTAL",
          category: "",
          subCategory: "",
          newCompanyName: "",
          sku: "",
          productName: `${Number(store.totalItems || 0).toLocaleString()} Products`,
          totalSaleQty: store.totalSaleQty,
          closingStock: store.closingStock ?? null,
          purchaseRate: null,
          saleRate: null,
        };

        for (const d of days) {
          storeRow[`c_${d.dateStr}`] = store[`c_${d.dateStr}`] != null ? store[`c_${d.dateStr}`] : null;
          const sVal = store[`s_${d.dateStr}`];
          storeRow[`s_${d.dateStr}`] = sVal && sVal > 0 ? sVal : null;
        }

        outputRows.push(storeRow);

        if (isStoreExpanded) {
          if (isStoreLoading) {
            outputRows.push({
              id: `${storeKey}:loading`,
              sno: "",
              _isGroup: false,
              _isLoadingRow: true,
              _level: 1,
              storeName: `Loading products for ${storeName}...`,
              companyName: "",
              department: "",
              category: "",
              subCategory: "",
              newCompanyName: "",
              sku: "",
              productName: "Please wait while items are loaded...",
              totalSaleQty: null,
              closingStock: null,
              purchaseRate: null,
              saleRate: null,
            });
          } else {
            const storeItems = loadedStoreItems[storeName] || [];
            if (storeItems.length === 0) {
              outputRows.push({
                id: `${storeKey}:empty`,
                sno: "",
                _isGroup: false,
                _level: 1,
                storeName: `No products found for ${storeName}`,
                companyName: "",
                department: "",
                category: "",
                subCategory: "",
                newCompanyName: "",
                sku: "",
                productName: "",
                totalSaleQty: null,
                closingStock: null,
                purchaseRate: null,
                saleRate: null,
              });
            } else if (treeGroupingMode === "store-dept") {
              const deptMap = new Map<string, DayWiseStockSaleItem[]>();
              for (const it of storeItems) {
                const dept = it.department || "GENERAL";
                if (!deptMap.has(dept)) deptMap.set(dept, []);
                deptMap.get(dept)!.push(it);
              }

              const sortedDepts = Array.from(deptMap.keys()).sort();
              for (const dept of sortedDepts) {
                const deptItems = deptMap.get(dept)!;
                const deptKey = `dept:${storeName}:${dept}`;
                const isDeptExpanded = expandedKeys.has(deptKey);

                let deptTotalSaleQty = 0;
                let deptTotalClosingStock = 0;
                const deptDayTotals: Record<string, number> = {};
                const deptDayStockTotals: Record<string, number> = {};
                for (const d of days) {
                  deptDayTotals[d.dateStr] = 0;
                  deptDayStockTotals[d.dateStr] = 0;
                }

                for (const it of deptItems) {
                  deptTotalSaleQty += Number(it.totalSaleQty || 0);
                  if (it.closingStock != null) {
                    deptTotalClosingStock += Number(it.closingStock);
                  }
                  for (const d of days) {
                    deptDayTotals[d.dateStr] += Number(it[`s_${d.dateStr}`] || 0);
                    if (it[`c_${d.dateStr}`] != null) {
                      deptDayStockTotals[d.dateStr] += Number(it[`c_${d.dateStr}`]);
                    }
                  }
                }

                const deptRow: any = {
                  id: deptKey,
                  sno: "",
                  _isGroup: true,
                  _level: 1,
                  _groupKey: deptKey,
                  _groupLabel: dept,
                  _childCount: deptItems.length,
                  _isExpanded: isDeptExpanded,
                  storeName: "",
                  companyName: "",
                  department: dept,
                  category: "DEPT TOTAL",
                  subCategory: "",
                  newCompanyName: "",
                  sku: "",
                  productName: `${deptItems.length} Products`,
                  totalSaleQty: deptTotalSaleQty,
                  closingStock: deptTotalClosingStock > 0 ? deptTotalClosingStock : null,
                  purchaseRate: null,
                  saleRate: null,
                };

                for (const d of days) {
                  deptRow[`c_${d.dateStr}`] =
                    deptDayStockTotals[d.dateStr] > 0 ? deptDayStockTotals[d.dateStr] : null;
                  deptRow[`s_${d.dateStr}`] =
                    deptDayTotals[d.dateStr] > 0 ? deptDayTotals[d.dateStr] : null;
                }

                outputRows.push(deptRow);

                if (isDeptExpanded) {
                  for (const it of deptItems) {
                    outputRows.push({
                      ...it,
                      _isGroup: false,
                      _level: 2,
                      id: `leaf:${it.storeName}_${it.sku}_${it.sno}`,
                    });
                  }
                }
              }
            } else {
              for (const it of storeItems) {
                outputRows.push({
                  ...it,
                  _isGroup: false,
                  _level: 1,
                  id: `leaf:${it.storeName}_${it.sku}_${it.sno}`,
                });
              }
            }
          }
        }
      }

      return outputRows;
    }

    // Fallback: Group from currently loaded rowData
    if (rowData.length === 0) return [];

    const storeMap = new Map<string, DayWiseStockSaleItem[]>();
    for (const item of rowData) {
      const store = item.storeName || "Unassigned Store";
      if (!storeMap.has(store)) {
        storeMap.set(store, []);
      }
      storeMap.get(store)!.push(item);
    }

    const outputRows: any[] = [];
    let globalSno = 1;
    const sortedStores = Array.from(storeMap.keys()).sort();

    for (const storeName of sortedStores) {
      const storeItems = storeMap.get(storeName)!;
      const storeKey = `store:${storeName}`;
      const isStoreExpanded = expandedKeys.has(storeKey);

      let storeTotalSaleQty = 0;
      let storeTotalClosingStock = 0;
      const storeDayTotals: Record<string, number> = {};
      const storeDayStockTotals: Record<string, number> = {};
      for (const d of days) {
        storeDayTotals[d.dateStr] = 0;
        storeDayStockTotals[d.dateStr] = 0;
      }

      for (const it of storeItems) {
        storeTotalSaleQty += Number(it.totalSaleQty || 0);
        if (it.closingStock != null) {
          storeTotalClosingStock += Number(it.closingStock);
        }
        for (const d of days) {
          storeDayTotals[d.dateStr] += Number(it[`s_${d.dateStr}`] || 0);
          if (it[`c_${d.dateStr}`] != null) {
            storeDayStockTotals[d.dateStr] += Number(it[`c_${d.dateStr}`]);
          }
        }
      }

      const storeRow: any = {
        id: storeKey,
        sno: globalSno++,
        _isGroup: true,
        _level: 0,
        _groupKey: storeKey,
        _groupLabel: storeName,
        _childCount: storeItems.length,
        _isExpanded: isStoreExpanded,
        storeName: storeName,
        companyName: "",
        department: "STORE TOTAL",
        category: "",
        subCategory: "",
        newCompanyName: "",
        sku: "",
        productName: `${storeItems.length} Products`,
        totalSaleQty: storeTotalSaleQty,
        closingStock: storeTotalClosingStock > 0 ? storeTotalClosingStock : null,
        purchaseRate: null,
        saleRate: null,
      };

      for (const d of days) {
        storeRow[`c_${d.dateStr}`] =
          storeDayStockTotals[d.dateStr] > 0 ? storeDayStockTotals[d.dateStr] : null;
        storeRow[`s_${d.dateStr}`] =
          storeDayTotals[d.dateStr] > 0 ? storeDayTotals[d.dateStr] : null;
      }

      outputRows.push(storeRow);

      if (isStoreExpanded) {
        if (treeGroupingMode === "store-dept") {
          const deptMap = new Map<string, DayWiseStockSaleItem[]>();
          for (const it of storeItems) {
            const dept = it.department || "GENERAL";
            if (!deptMap.has(dept)) deptMap.set(dept, []);
            deptMap.get(dept)!.push(it);
          }

          const sortedDepts = Array.from(deptMap.keys()).sort();
          for (const dept of sortedDepts) {
            const deptItems = deptMap.get(dept)!;
            const deptKey = `dept:${storeName}:${dept}`;
            const isDeptExpanded = expandedKeys.has(deptKey);

            let deptTotalSaleQty = 0;
            let deptTotalClosingStock = 0;
            const deptDayTotals: Record<string, number> = {};
            const deptDayStockTotals: Record<string, number> = {};
            for (const d of days) {
              deptDayTotals[d.dateStr] = 0;
              deptDayStockTotals[d.dateStr] = 0;
            }

            for (const it of deptItems) {
              deptTotalSaleQty += Number(it.totalSaleQty || 0);
              if (it.closingStock != null) {
                deptTotalClosingStock += Number(it.closingStock);
              }
              for (const d of days) {
                deptDayTotals[d.dateStr] += Number(it[`s_${d.dateStr}`] || 0);
                if (it[`c_${d.dateStr}`] != null) {
                  deptDayStockTotals[d.dateStr] += Number(it[`c_${d.dateStr}`]);
                }
              }
            }

            const deptRow: any = {
              id: deptKey,
              sno: "",
              _isGroup: true,
              _level: 1,
              _groupKey: deptKey,
              _groupLabel: dept,
              _childCount: deptItems.length,
              _isExpanded: isDeptExpanded,
              storeName: "",
              companyName: "",
              department: dept,
              category: "DEPT TOTAL",
              subCategory: "",
              newCompanyName: "",
              sku: "",
              productName: `${deptItems.length} Products`,
              totalSaleQty: deptTotalSaleQty,
              closingStock: deptTotalClosingStock > 0 ? deptTotalClosingStock : null,
              purchaseRate: null,
              saleRate: null,
            };

            for (const d of days) {
              deptRow[`c_${d.dateStr}`] =
                deptDayStockTotals[d.dateStr] > 0 ? deptDayStockTotals[d.dateStr] : null;
              deptRow[`s_${d.dateStr}`] =
                deptDayTotals[d.dateStr] > 0 ? deptDayTotals[d.dateStr] : null;
            }

            outputRows.push(deptRow);

            if (isDeptExpanded) {
              for (const it of deptItems) {
                outputRows.push({
                  ...it,
                  _isGroup: false,
                  _level: 2,
                  id: `leaf:${it.storeName}_${it.sku}_${it.sno}`,
                });
              }
            }
          }
        } else {
          for (const it of storeItems) {
            outputRows.push({
              ...it,
              _isGroup: false,
              _level: 1,
              id: `leaf:${it.storeName}_${it.sku}_${it.sno}`,
            });
          }
        }
      }
    }

    return outputRows;
  }, [allStores, loadedStoreItems, loadingStoreKeys, rowData, days, expandedKeys, treeGroupingMode]);

  const treeRowClassRules = useMemo(
    () => ({
      "bg-slate-100 dark:bg-slate-800/90 font-bold border-y border-slate-300 dark:border-slate-700 cursor-pointer":
        (params: any) => params.data?._isGroup && params.data?._level === 0,
      "bg-blue-50/70 dark:bg-blue-950/40 font-semibold border-y border-blue-200 dark:border-blue-900 cursor-pointer":
        (params: any) => params.data?._isGroup && params.data?._level === 1,
    }),
    []
  );

  const handleRefresh = useCallback(() => {
    refreshData();
    if (viewMode === "tree") {
      loadStoresSummary();
    }
  }, [refreshData, viewMode, loadStoresSummary]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Compact Single-Line Top Toolbar */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left Side: View Mode Tabs + Loaded items count + KPI Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* View Mode Tab Switcher */}
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode("flat")}
                className={`flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                  viewMode === "flat"
                    ? "bg-white dark:bg-slate-900 text-primary shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Table size={12} />
                <span>Flat</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("tree")}
                className={`flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                  viewMode === "tree"
                    ? "bg-white dark:bg-slate-900 text-primary shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <FolderTree size={12} />
                <span>Tree</span>
              </button>
            </div>

            {/* Tree View Controls */}
            {viewMode === "tree" && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={expandAll}
                  title="Expand All Nodes"
                  className="flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer transition-colors"
                >
                  <ChevronsUpDown size={12} className="text-primary" />
                  <span className="hidden sm:inline">Expand</span>
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  title="Collapse All Nodes"
                  className="flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer transition-colors"
                >
                  <ChevronsDownUp size={12} className="text-slate-500" />
                  <span className="hidden sm:inline">Collapse</span>
                </button>
                <select
                  value={treeGroupingMode}
                  onChange={(e) =>
                    setTreeGroupingMode(e.target.value as "store-dept" | "store")
                  }
                  className="h-7 px-1.5 rounded-md text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none"
                >
                  <option value="store-dept">Store &gt; Dept &gt; Items</option>
                  <option value="store">Store &gt; Items</option>
                </select>
              </div>
            )}

            {/* Compact KPI Badges */}
            {viewMode === "tree" ? (
              <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/40 text-indigo-800 dark:text-indigo-300">
                <Layers size={12} className="text-indigo-500 shrink-0" />
                <span className="text-[11px] font-bold">
                  {allStores.length > 0 ? allStores.length : summaryMetrics.totalStores || 113} Stores
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <Store size={12} className="text-primary shrink-0" />
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {rowData.length.toLocaleString()} / {totalRecords.toLocaleString()}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300">
              <TrendingUp size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Sale:
              </span>
              <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                {summaryMetrics.totalSaleQty.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300">
              <Database size={12} className="text-blue-500 shrink-0" />
              <span className="text-[10px] font-medium text-blue-700/80 dark:text-blue-400">
                Stock:
              </span>
              <span className="text-[11px] font-black text-blue-900 dark:text-blue-200">
                {summaryMetrics.totalClosingStock.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Right Side: Quick Search + Filter Bar Toggle + Rows + Refresh + Export */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Quick Inline Search */}
            {/* Quick Inline Search (press Enter or click Apply) */}
            <div className="relative flex items-center">
              <Search size={12} className="absolute left-2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleApplyFilters();
                  }
                }}
                placeholder="Search SKU, item, store..."
                className="h-7 w-40 sm:w-48 pl-6 pr-6 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-[11px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-primary focus:bg-white dark:focus:bg-slate-900 transition-all"
              />
              {draftSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftSearch("");
                    if (appliedFilters.search) {
                      applyFilters({ ...appliedFilters, search: "" });
                    }
                  }}
                  className="absolute right-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={11} />
                </button>
              )}
            </div>

            {/* Inline Filter Panel Toggle */}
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

            {/* Rows Per Scroll Selector (Only in Flat Mode) */}
            {viewMode === "flat" && (
              <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-[11px]">
                <label
                  htmlFor="stock-sale-row-limit"
                  className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase"
                >
                  Rows:
                </label>
                <select
                  id="stock-sale-row-limit"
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
            )}

            {/* Refresh Button */}
            <button
              type="button"
              onClick={handleRefresh}
              title="Refresh Data"
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
            >
              <RefreshCw
                size={12}
                className={
                  isFetching || isLoadingStores ? "animate-spin text-primary" : ""
                }
              />
            </button>

            {/* Export Button */}
            <button
              type="button"
              onClick={exportToExcel}
              disabled={rowData.length === 0 || isExporting}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isExporting ? (
                <Loader2
                  size={12}
                  className="animate-spin text-emerald-600 dark:text-emerald-400"
                />
              ) : (
                <FileSpreadsheet
                  size={12}
                  className="text-emerald-600 dark:text-emerald-400"
                />
              )}
              <span>{isExporting ? "Exporting..." : "Excel"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Unified Inline Filter Bar + Active Filter Pills */}
      <ReportFilterBar
        show={showFiltersBar}
        showSubcategories={true}
        values={{
          startDate: draftStartDate,
          endDate: draftEndDate,
          branches: draftBranches,
          departments: draftDepartments,
          categories: draftCategories,
          subcategories: draftSubcategories,
        }}
        applied={{
          startDate: appliedFilters.startDate,
          endDate: appliedFilters.endDate,
          branches: appliedFilters.branches,
          departments: appliedFilters.departments,
          categories: appliedFilters.categories,
          subcategories: appliedFilters.subcategories,
        }}
        onChange={(next) => {
          setDraftStartDate(next.startDate);
          setDraftEndDate(next.endDate);
          setDraftBranches(next.branches);
          setDraftDepartments(next.departments);
          setDraftCategories(next.categories);
          setDraftSubcategories(next.subcategories || []);
        }}
        onApply={handleApplyFilters}
        onReset={handleResetAllFilters}
        onRemoveApplied={(key, value) => {
          if (key === "dateRange") {
            setDraftStartDate("");
            setDraftEndDate("");
            applyFilters({ ...appliedFilters, startDate: "", endDate: "" });
          } else if (
            key === "branches" ||
            key === "departments" ||
            key === "categories" ||
            key === "subcategories"
          ) {
            const nextList = appliedFilters[key].filter((item) => item.value !== value);
            if (key === "branches") setDraftBranches(nextList);
            if (key === "departments") setDraftDepartments(nextList);
            if (key === "categories") setDraftCategories(nextList);
            if (key === "subcategories") setDraftSubcategories(nextList);
            applyFilters({ ...appliedFilters, [key]: nextList });
          }
        }}
        onClose={() => setShowFiltersBar(false)}
        hasPendingChanges={hasPendingChanges}
        activeFiltersCount={activeFiltersCount}
      />

      {/* Main Grid View Container - Maximized Viewport Space */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoading && rowData.length === 0 && viewMode === "flat" ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Loading Day Wise Stock &amp; Sale Data...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating daily sales and store information from database
              </p>
            </div>
          ) : viewMode === "tree" && isLoadingStores && allStores.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <RefreshCw size={26} className="animate-spin text-primary mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Loading All 113 Branches for Tree View...
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                Aggregating store totals across all branches
              </p>
            </div>
          ) : rowData.length === 0 && allStores.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Store size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Day Wise Stock &amp; Sale Data Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching records for the selected period. Adjust your filters
                in the drawer to view records.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              {viewMode === "flat" ? (
                <GridTable
                  rowData={rowData}
                  columnDefs={columnDefs}
                  pinnedBottomRowData={pinnedBottomRowData}
                  compact={true}
                  height="100%"
                  showToolbar={false}
                  autoSizeColumns={false}
                  onLoadMore={loadMore}
                  loading={isLoading && page === 1}
                  isLoadingMore={isFetching && page > 1}
                  getRowId={(params: any) =>
                    params.node?.isRowPinned && params.node.isRowPinned()
                      ? "pinned-bottom-row"
                      : params.data?.id
                        ? String(params.data.id)
                        : `${params.data?.storeName}_${params.data?.sku}_${params.data?.sno}`
                  }
                />
              ) : (
                <GridTable
                  rowData={treeRowData}
                  columnDefs={treeColumnDefs}
                  pinnedBottomRowData={pinnedBottomRowData}
                  compact={true}
                  height="100%"
                  showToolbar={false}
                  autoSizeColumns={false}
                  onLoadMore={loadMore}
                  loading={isLoadingStores && allStores.length === 0}
                  isLoadingMore={false}
                  rowClassRules={treeRowClassRules}
                  getRowId={(params: any) =>
                    params.node?.isRowPinned && params.node.isRowPinned()
                      ? "pinned-bottom-row"
                      : params.data?.id ||
                        `${params.data?.storeName}_${params.data?.sku}_${params.data?.sno}`
                  }
                  onRowClick={(params: any) => {
                    if (params?.data?._isGroup) {
                      toggleGroupExpand(
                        params.data._groupKey,
                        params.data._storeCode,
                        params.data.storeName
                      );
                    }
                  }}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
