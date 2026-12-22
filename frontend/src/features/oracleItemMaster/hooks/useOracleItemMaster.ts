import { useCallback, useEffect, useState } from "react";
import {
  downloadOracleItemMasterExcel,
  fetchOracleItemMaster,
  syncOracleItemMaster,
} from "../services/oracleItemMasterApi";
import type {
  OracleItemMasterFilterOptions,
  OracleItemMasterFilters,
  OracleItemMasterRow,
  OracleItemMasterSummary,
  OracleItemTypeTab,
} from "../types/oracleItemMaster.types";

const DEFAULT_FILTERS: OracleItemMasterFilters = {
  page: 1,
  limit: 100,
  itemType: "trading",
  departments: [],
  brands: [],
  statuses: [],
  impLocals: [],
};

export function useOracleItemMaster() {
  const [filters, setFilters] = useState<OracleItemMasterFilters>(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState<OracleItemMasterFilters>(DEFAULT_FILTERS);
  const [rowData, setRowData] = useState<OracleItemMasterRow[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState<OracleItemMasterSummary>({
    totalItems: 0,
    activeItems: 0,
    uniqueDepartments: 0,
    uniqueBrands: 0,
    lastSyncedAt: null,
    uploadBatchId: null,
  });
  const [filterOptions, setFilterOptions] = useState<OracleItemMasterFilterOptions>({
    departments: [],
    brands: [],
    statuses: [],
    impLocals: [],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [allowedColumns, setAllowedColumns] = useState<string[] | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [syncMessage, setSyncMessage] = useState("");

  const loadData = useCallback(async (activeFilters: OracleItemMasterFilters) => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await fetchOracleItemMaster(activeFilters);
      if (res.success) {
        const incoming = res.data || [];
        if (activeFilters.page <= 1) {
          setRowData(incoming);
        } else {
          setRowData((prev) => {
            const seen = new Set(prev.map((r) => r.id));
            const next = incoming.filter((r) => !seen.has(r.id));
            return [...prev, ...next];
          });
        }
        setTotalRecords(res.totalRecords || 0);
        setTotalPages(res.totalPages || 1);
        if (res.summary) setSummary(res.summary);
        if (res.filterOptions) setFilterOptions(res.filterOptions);
        if (res.allowedColumns !== undefined) setAllowedColumns(res.allowedColumns);
      } else if (activeFilters.page <= 1) {
        setRowData([]);
        setTotalRecords(0);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to load Oracle Item Master from database.");
      if (activeFilters.page <= 1) {
        setRowData([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(filters);
  }, [filters, loadData]);

  const updateDraftFilter = useCallback(
    <K extends keyof OracleItemMasterFilters>(
      key: K,
      value: OracleItemMasterFilters[K]
    ) => {
      setDraftFilters((prev) => ({
        ...prev,
        [key]: value,
      }));
    },
    []
  );

  const applyFilters = useCallback(() => {
    setFilters((prev) => ({
      ...draftFilters,
      limit: prev.limit,
      page: 1,
    }));
  }, [draftFilters]);

  const updateLimit = useCallback((limit: number) => {
    setDraftFilters((prev) => ({ ...prev, limit }));
    setFilters((prev) => ({ ...prev, limit, page: 1 }));
  }, []);

  const setItemTypeTab = useCallback((itemType: OracleItemTypeTab) => {
    setDraftFilters((prev) => ({ ...prev, itemType }));
    setFilters((prev) => ({ ...prev, itemType, page: 1 }));
  }, []);

  const loadMore = useCallback(() => {
    if (filters.page < totalPages && !isLoading) {
      setFilters((prev) => ({ ...prev, page: prev.page + 1 }));
    }
  }, [filters.page, totalPages, isLoading]);

  const resetFilters = useCallback(() => {
    setDraftFilters((prev) => ({
      ...DEFAULT_FILTERS,
      itemType: prev.itemType,
      limit: prev.limit,
    }));
    setFilters((prev) => ({
      ...DEFAULT_FILTERS,
      itemType: prev.itemType,
      limit: prev.limit,
    }));
  }, []);

  const handleSync = useCallback(async () => {
    setIsSyncing(true);
    setErrorMessage("");
    setSyncMessage("");
    try {
      const res = await syncOracleItemMaster();
      setSyncMessage(res.message);
      setFilters((prev) => ({ ...prev, page: 1 }));
      await loadData({ ...filters, page: 1 });
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to sync Oracle Item Master from API.");
    } finally {
      setIsSyncing(false);
    }
  }, [filters, loadData]);

  const handleExport = useCallback(async () => {
    setIsExporting(true);
    setErrorMessage("");
    try {
      await downloadOracleItemMasterExcel(filters);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to export Oracle Item Master.");
    } finally {
      setIsExporting(false);
    }
  }, [filters]);

  const refresh = useCallback(() => {
    if (filters.page === 1) {
      loadData(filters);
    } else {
      setFilters((prev) => ({ ...prev, page: 1 }));
    }
  }, [filters, loadData]);

  return {
    filters,
    draftFilters,
    updateDraftFilter,
    applyFilters,
    updateLimit,
    setItemTypeTab,
    resetFilters,
    loadMore,
    rowData,
    totalRecords,
    totalPages,
    summary,
    filterOptions,
    allowedColumns,
    isLoading,
    isLoadingMore: isLoading && filters.page > 1,
    isSyncing,
    isExporting,
    errorMessage,
    syncMessage,
    refresh,
    handleSync,
    handleExport,
  };
}
