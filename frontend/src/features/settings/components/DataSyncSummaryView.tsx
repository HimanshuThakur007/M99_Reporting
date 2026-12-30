import { Fragment, useState, useEffect, useMemo, useCallback } from "react";
import ErpLoader from "../../../components/ui/ErpLoader";
import {
  RefreshCw,
  Database,
  CalendarRange,
  CheckCircle2,
  XCircle,
  Clock,
  Layers,
  Play,
  Search,
  AlertTriangle,
  History,
  SlidersHorizontal,
  Store,
  Calendar,
  Check,
} from "lucide-react";
import {
  dataSyncApi,
  type SyncDatasetKey,
  type SyncDatasetSummary,
  type SyncLogEntry,
  type TriggerSyncPayload,
  type ExternalCountDatasetKey,
  type ExternalCountResult,
} from "../services/dataSyncApi";

const EXTERNAL_COUNT_KEYS: ExternalCountDatasetKey[] = [
  "store_achievements",
  "day_wise_store_sales",
  "agg_sale_month",
  "agg_sale_day",
  "closing_stock",
  "monthly_closing_stock",
  "warehouse_inventory",
];
import { useTheme } from "../../../context/ThemeContext";
import PipelineMonitorPanel from "./PipelineMonitorPanel";

type CategoryFilter =
  | "All"
  | "Master Data"
  | "Stock & Inventory"
  | "Sales & Margin"
  | "Targets & Achievements";

const CATEGORIES: CategoryFilter[] = [
  "All",
  "Master Data",
  "Stock & Inventory",
  "Sales & Margin",
  "Targets & Achievements",
];

function formatDateTime(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  if (diffMs < 0 || Number.isNaN(diffMs)) return "";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getYesterdayYmd(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function DataSyncSummaryView() {
  const { activeAccent } = useTheme();
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [datasets, setDatasets] = useState<SyncDatasetSummary[]>([]);
  const [recentLogs, setRecentLogs] = useState<SyncLogEntry[]>([]);
  const [totals, setTotals] = useState({
    totalDatasets: 0,
    totalRows: 0,
    datasetsWithData: 0,
    currentlySyncing: 0,
    lastGlobalSyncAt: null as string | null,
  });

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [logFilter, setLogFilter] = useState<"all" | "errors">("all");
  const [syncingKeys, setSyncingKeys] = useState<Set<SyncDatasetKey>>(new Set());
  const [backendActiveKeys, setBackendActiveKeys] = useState<Set<SyncDatasetKey>>(new Set());
  const [syncAllProgress, setSyncAllProgress] = useState<{
    active: boolean;
    current: number;
    total: number;
    currentName: string;
  } | null>(null);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [expandedOptionsKey, setExpandedOptionsKey] = useState<SyncDatasetKey | null>(null);
  const [customDates, setCustomDates] = useState<
    Partial<Record<SyncDatasetKey, TriggerSyncPayload>>
  >({});
  const [externalCounts, setExternalCounts] = useState<
    Partial<Record<ExternalCountDatasetKey, ExternalCountResult>>
  >({});
  const [loadingExternalKeys, setLoadingExternalKeys] = useState<
    Set<ExternalCountDatasetKey>
  >(new Set());
  const [syncingMissingKeys, setSyncingMissingKeys] = useState<
    Set<ExternalCountDatasetKey>
  >(new Set());

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  }, []);

  const fetchSummary = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await dataSyncApi.getSummary(isRefresh);
        if (res.success && res.data) {
          setDatasets(res.data.datasets);
          setTotals(res.data.totals);
          setRecentLogs(res.data.recentLogs || []);
        }
      } catch (err: any) {
        console.error("Failed to fetch sync summary:", err);
        showToast("error", err?.message || "Failed to load data sync summary");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchSummary(false);
  }, [fetchSummary]);

  const fetchExternalCounts = useCallback(
    async (keys?: ExternalCountDatasetKey[]) => {
      const targetKeys = keys && keys.length > 0 ? keys : EXTERNAL_COUNT_KEYS;
      setLoadingExternalKeys((prev) => {
        const next = new Set(prev);
        targetKeys.forEach((k) => next.add(k));
        return next;
      });
      try {
        await dataSyncApi.startExternalCounts(targetKeys);

        const pending = new Set<ExternalCountDatasetKey>(targetKeys);
        let hasError = false;

        // Poll every 2.5s until all requested keys complete (avoids reverse-proxy 504 timeouts)
        while (pending.size > 0) {
          await new Promise((r) => setTimeout(r, 2500));
          const statusRes = await dataSyncApi.getExternalCountsStatus(Array.from(pending));
          if (!statusRes.success || !Array.isArray(statusRes.data)) break;

          for (const job of statusRes.data) {
            if (job.status === "DONE" || job.status === "ERROR") {
              pending.delete(job.key);
              if (job.result) {
                setExternalCounts((prev) => ({ ...prev, [job.key]: job.result! }));
                if (job.result.error) {
                  hasError = true;
                  showToast(
                    "error",
                    `External DB count error (${job.key}): ${job.result.error}`
                  );
                }
              }
              setLoadingExternalKeys((prev) => {
                const next = new Set(prev);
                next.delete(job.key);
                return next;
              });
            }
          }
        }

        if (!hasError) {
          showToast("success", "External DB counts updated.");
        }
      } catch (err: any) {
        console.error("Failed to fetch external DB counts:", err);
        showToast("error", err?.message || "Failed to query external DB counts");
        setLoadingExternalKeys((prev) => {
          const next = new Set(prev);
          targetKeys.forEach((k) => next.delete(k));
          return next;
        });
      }
    },
    [showToast]
  );

  const handleSyncMissing = useCallback(
    async (key: ExternalCountDatasetKey) => {
      setSyncingMissingKeys((prev) => new Set(prev).add(key));
      try {
        const res = await dataSyncApi.syncMissingExternal(key, true);
        if (res.success) {
          showToast("success", res.message || `Sync missing started for ${key}.`);
          // Poll /sync/active until the background sync finishes (avoids 504 timeouts)
          while (true) {
            await new Promise((r) => setTimeout(r, 3000));
            const activeRes = await dataSyncApi.getActiveSyncs();
            if (!activeRes?.activeKeys?.includes(key)) break;
          }
          await fetchSummary(true);
          await fetchExternalCounts([key]);
        } else {
          showToast("error", res.message || `Failed to sync missing data for ${key}.`);
        }
      } catch (err: any) {
        console.error(`Sync missing failed for ${key}:`, err);
        showToast("error", err?.message || `Failed to sync missing data for ${key}.`);
      } finally {
        setSyncingMissingKeys((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
    },
    [fetchSummary, fetchExternalCounts, showToast]
  );

  // Lightweight in-memory check for active background/scheduled syncs
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let wasActive = false;

    const checkActive = async () => {
      try {
        const res = await dataSyncApi.getActiveSyncs();
        if (res?.success && Array.isArray(res.activeKeys)) {
          const nextSet = new Set<SyncDatasetKey>(res.activeKeys);
          setBackendActiveKeys(nextSet);

          if (wasActive && nextSet.size === 0) {
            // A background sync just finished — refresh summary counts once
            fetchSummary(true);
          }
          wasActive = nextSet.size > 0;
        }
      } catch {
        // Ignore transient errors
      }
    };

    checkActive();
    let idleTick = 0;
    timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (wasActive || syncingKeys.size > 0) {
        idleTick = 0;
        checkActive();
      } else {
        // Check every ~16s when idle so scheduled syncs starting in the background are picked up
        idleTick += 1;
        if (idleTick >= 4) {
          idleTick = 0;
          checkActive();
        }
      }
    }, 4000);

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [fetchSummary, syncingKeys.size]);

  const handleSyncSingle = async (dataset: SyncDatasetSummary) => {
    if (syncingKeys.has(dataset.key) || dataset.isSyncing) return;

    setSyncingKeys((prev) => new Set(prev).add(dataset.key));
    try {
      const payload = customDates[dataset.key] || {};
      const res = await dataSyncApi.triggerSync(dataset.key, payload);
      if (res.success) {
        showToast("success", `${dataset.name}: ${res.message}`);
      } else {
        showToast("error", `${dataset.name}: ${res.message}`);
      }
      await fetchSummary(true);
    } catch (err: any) {
      showToast("error", `${dataset.name} sync failed: ${err?.message || "Unknown error"}`);
      await fetchSummary(true);
    } finally {
      setSyncingKeys((prev) => {
        const next = new Set(prev);
        next.delete(dataset.key);
        return next;
      });
    }
  };

  const handleSyncAll = async () => {
    if (syncAllProgress?.active || datasets.length === 0) return;

    const list = [...datasets];
    let successCount = 0;
    let failCount = 0;

    setSyncAllProgress({
      active: true,
      current: 0,
      total: list.length,
      currentName: list[0].name,
    });

    for (let i = 0; i < list.length; i++) {
      const ds = list[i];
      setSyncAllProgress({
        active: true,
        current: i + 1,
        total: list.length,
        currentName: ds.name,
      });
      setSyncingKeys((prev) => new Set(prev).add(ds.key));

      try {
        const res = await dataSyncApi.triggerSync(ds.key, customDates[ds.key] || {});
        if (res.success) successCount++;
        else failCount++;
      } catch {
        failCount++;
      } finally {
        setSyncingKeys((prev) => {
          const next = new Set(prev);
          next.delete(ds.key);
          return next;
        });
      }

      await fetchSummary(true);
    }

    setSyncAllProgress(null);
    if (failCount === 0) {
      showToast("success", `All ${successCount} datasets synced successfully.`);
    } else {
      showToast(
        "error",
        `Sync All finished: ${successCount} succeeded, ${failCount} failed. Check logs below.`
      );
    }
  };

  const filteredDatasets = useMemo(() => {
    return datasets.filter((d) => {
      if (categoryFilter !== "All" && d.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          d.name.toLowerCase().includes(q) ||
          d.tableName.toLowerCase().includes(q) ||
          d.source.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [datasets, categoryFilter, searchQuery]);

  const filteredLogs = useMemo(() => {
    if (logFilter === "errors") {
      return recentLogs.filter((l) => l.syncType.startsWith("ERROR"));
    }
    return recentLogs;
  }, [recentLogs, logFilter]);

  const updateCustomOption = (
    key: SyncDatasetKey,
    field: keyof TriggerSyncPayload,
    value: string
  ) => {
    setCustomDates((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        [field]: value || undefined,
      },
    }));
  };

  const yesterdayYmd = useMemo(() => getYesterdayYmd(), []);
  const combinedActiveCount = useMemo(() => {
    const merged = new Set<SyncDatasetKey>([...syncingKeys, ...backendActiveKeys]);
    datasets.forEach((d) => {
      if (d.isSyncing) merged.add(d.key);
    });
    return merged.size;
  }, [syncingKeys, backendActiveKeys, datasets]);
  const isAnySyncing = combinedActiveCount > 0 || totals.currentlySyncing > 0;

  return (
    <div className="space-y-2.5">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-[4px] shadow-2xl border text-xs font-bold animate-slideIn backdrop-blur-md max-w-md ${
            toast.type === "success"
              ? "bg-emerald-950/95 text-emerald-100 border-emerald-700/60"
              : "bg-rose-950/95 text-rose-100 border-rose-700/60"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
          ) : (
            <XCircle size={14} className="text-rose-400 shrink-0" />
          )}
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}

      {/* 1. Compact KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="px-3 py-2 rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 flex items-center gap-2.5">
          <div
            className="p-2 rounded-[3px] text-white shrink-0 "
            style={{ backgroundColor: activeAccent.primary }}
          >
            <Layers size={15} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              Datasets Populated
            </span>
            <div className="text-base font-black text-slate-900 dark:text-white leading-tight mt-0.5 tabular-nums">
              {totals.datasetsWithData}
              <span className="text-xs font-bold text-slate-400"> / {totals.totalDatasets}</span>
            </div>
          </div>
        </div>

        <div className="px-3 py-2 rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 flex items-center gap-2.5">
          <div className="p-2 rounded-[3px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
            <Database size={15} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              Total Backend Records
            </span>
            <div className="text-base font-black font-mono text-slate-900 dark:text-white leading-tight mt-0.5 tabular-nums">
              {totals.totalRows.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="px-3 py-2 rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 flex items-center gap-2.5">
          <div className="p-2 rounded-[3px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shrink-0">
            <Clock size={15} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              Last Sync Activity
            </span>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
              {formatDateTime(totals.lastGlobalSyncAt)}
              {totals.lastGlobalSyncAt && (
                <span className="text-[10px] font-semibold text-slate-400 ml-1">
                  ({formatRelativeTime(totals.lastGlobalSyncAt)})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-3 py-2 rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 flex items-center gap-2.5">
          <div
            className={`p-2 rounded-[3px] border shrink-0 ${
              isAnySyncing
                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
            }`}
          >
            <RefreshCw size={15} className={isAnySyncing ? "animate-spin" : ""} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              Engine Status
            </span>
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
              <span
                className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                  isAnySyncing ? "bg-amber-500 animate-ping" : "bg-emerald-500"
                }`}
              />
              <span className="truncate">
                {syncAllProgress?.active
                  ? `Syncing ${syncAllProgress.current}/${syncAllProgress.total}: ${syncAllProgress.currentName}`
                  : isAnySyncing
                  ? `${Math.max(combinedActiveCount, totals.currentlySyncing)} Job Running`
                  : "Ready & Idle"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Compact Filter & Action Bar */}
      <div className="px-3 py-2 rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 space-y-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            {CATEGORIES.map((cat) => {
              const isActive = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  style={isActive ? { backgroundColor: activeAccent.primary } : undefined}
                  className={`px-2.5 py-1 rounded-[3px] text-[11px] font-bold transition-all cursor-pointer ${
                    isActive
                      ? "text-white "
                      : "bg-slate-100 dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 sm:flex-initial sm:w-52">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter dataset, table, source..."
                className="w-full pl-7 pr-2.5 py-1.5 rounded-[3px] border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-accent/40"
              />
            </div>

            <button
              onClick={() => fetchExternalCounts()}
              disabled={loadingExternalKeys.size > 0 || loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              title="Query external Logic ERP DB for total counts of Aggregated Monthly/Daily Sales & Branch/Monthly Closing Stock"
            >
              <Database
                size={12}
                className={loadingExternalKeys.size > 0 ? "animate-pulse text-amber-500" : ""}
              />
              <span>
                {loadingExternalKeys.size > 0 ? "Checking External DB..." : "External DB Count"}
              </span>
            </button>

            <button
              onClick={() => fetchSummary(true)}
              disabled={refreshing || loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleSyncAll}
              disabled={Boolean(syncAllProgress?.active) || loading}
              style={{ backgroundColor: activeAccent.primary }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-white text-xs font-bold shadow-sm hover:opacity-90 transition-all cursor-pointer disabled:opacity-50"
            >
              {syncAllProgress?.active ? (
                <>
                  <RefreshCw size={12} className="animate-spin" />
                  <span>
                    Syncing {syncAllProgress.current}/{syncAllProgress.total}...
                  </span>
                </>
              ) : (
                <>
                  <Play size={12} className="fill-current" />
                  <span>Sync All</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sync All Progress Bar */}
        {syncAllProgress?.active && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
              <span>
                Running sequential sync ({syncAllProgress.current} of {syncAllProgress.total}):{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {syncAllProgress.currentName}
                </strong>
              </span>
              <span className="font-mono">
                {Math.round((syncAllProgress.current / syncAllProgress.total) * 100)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round((syncAllProgress.current / syncAllProgress.total) * 100)}%`,
                  backgroundColor: activeAccent.primary,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. High-Density Data Inventory & Manual Sync Table */}
      <div className="rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <ErpLoader
            variant="section"
            message="Loading backend table counts & date ranges..."
          />
        ) : filteredDatasets.length === 0 ? (
          <div className="py-10 text-center text-slate-400">
            <Database size={22} className="mx-auto mb-1.5 opacity-30" />
            <p className="text-xs font-semibold">No matching datasets found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2 px-3">Dataset & Table</th>
                  <th className="py-2 px-3">Source</th>
                  <th className="py-2 px-3 text-right">Records</th>
                  <th className="py-2 px-3 text-right">External DB</th>
                  <th className="py-2 px-3">Coverage</th>
                  <th className="py-2 px-3">Available (From → To)</th>
                  <th className="py-2 px-3">Last Sync</th>
                  <th className="py-2 px-3 text-right w-[155px] sticky right-0 bg-slate-50/95 dark:bg-[#0b1120] border-l border-slate-200/60 dark:border-slate-800/80">
                    Manual Sync
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredDatasets.map((ds) => {
                  const isRowSyncing =
                    syncingKeys.has(ds.key) || backendActiveKeys.has(ds.key) || ds.isSyncing;
                  const hasErrorNewerThanSuccess =
                    ds.lastSyncErrorAt &&
                    (!ds.lastSyncSuccessAt ||
                      new Date(ds.lastSyncErrorAt).getTime() >
                        new Date(ds.lastSyncSuccessAt).getTime());
                  const isExpanded = expandedOptionsKey === ds.key;
                  const hasCustomParams =
                    ds.supportsDateRange || ds.supportsSingleDate || ds.supportsMonthYear;
                  const customVal = customDates[ds.key] || {};
                  const hasCustomSelected = Boolean(
                    customVal.date || customVal.startDate || customVal.endDate || customVal.monthYear
                  );

                  return (
                    <Fragment key={ds.key}>
                      <tr
                        className={`transition-colors ${
                          isRowSyncing
                            ? "bg-amber-50/50 dark:bg-amber-950/15"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-850/40"
                        }`}
                      >
                        {/* Dataset & Table */}
                        <td className="py-2 px-3 min-w-[230px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-slate-900 dark:text-white">
                              {ds.name}
                            </span>
                            <code className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700">
                              {ds.tableName}
                            </code>
                            {ds.retentionDays && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                {ds.retentionDays}d
                              </span>
                            )}
                            {isRowSyncing && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.2 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                                Syncing{ds.activeScope ? `: ${ds.activeScope}` : ""}
                              </span>
                            )}
                          </div>
                          <div
                            className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[280px]"
                            title={ds.description}
                          >
                            {ds.description}
                          </div>
                        </td>

                        {/* Source */}
                        <td className="py-2 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                            {ds.source}
                          </div>
                          <div className="text-[10px] text-slate-400">{ds.category}</div>
                        </td>

                        {/* Records Count */}
                        <td className="py-2 px-3 text-right whitespace-nowrap tabular-nums">
                          <span className="font-mono font-black text-[13px] text-slate-900 dark:text-white">
                            {ds.rowCount.toLocaleString()}
                          </span>
                        </td>

                        {/* External DB Count */}
                        <td className="py-2 px-3 text-right whitespace-nowrap tabular-nums">
                          {EXTERNAL_COUNT_KEYS.includes(ds.key as ExternalCountDatasetKey) ? (
                            (() => {
                              const extKey = ds.key as ExternalCountDatasetKey;
                              const isChecking = loadingExternalKeys.has(extKey);
                              const extData = externalCounts[extKey];

                              if (isChecking) {
                                return (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                    <RefreshCw size={11} className="animate-spin" />
                                    Querying...
                                  </span>
                                );
                              }

                              if (!extData) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => fetchExternalCounts([extKey])}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                                  >
                                    <Database size={10} />
                                    Check
                                  </button>
                                );
                              }

                              if (extData.error) {
                                return (
                                  <div className="flex flex-col items-end gap-0.5 max-w-[200px]">
                                    <button
                                      type="button"
                                      onClick={() => fetchExternalCounts([extKey])}
                                      title={extData.error}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                                    >
                                      <XCircle size={11} />
                                      Error (Retry)
                                    </button>
                                    <span
                                      className="text-[10px] text-rose-500/90 dark:text-rose-400/90 truncate max-w-full"
                                      title={extData.error}
                                    >
                                      {extData.error}
                                    </span>
                                  </div>
                                );
                              }

                              const extCount = extData.externalCount ?? 0;
                              const intCount = extData.internalScopeCount ?? ds.rowCount;
                              const diff = extCount - intCount;
                              const isSyncingMissing = syncingMissingKeys.has(extKey);

                              return (
                                <div className="flex flex-col items-end gap-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono font-black text-[13px] text-sky-700 dark:text-sky-300">
                                      {extCount.toLocaleString()}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => fetchExternalCounts([extKey])}
                                      title="Re-check external DB count"
                                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                    >
                                      <RefreshCw size={10} />
                                    </button>
                                  </div>
                                  <div className="flex items-center gap-1 text-[10px]">
                                    <span className="text-slate-400">{extData.scopeLabel}</span>
                                    <span
                                      className={`font-bold ${
                                        diff === 0
                                          ? "text-emerald-600 dark:text-emerald-400"
                                          : "text-amber-600 dark:text-amber-400"
                                      }`}
                                      title={`Internal (${extData.scopeLabel}): ${intCount.toLocaleString()}`}
                                    >
                                      {diff === 0
                                        ? "• Match"
                                        : `• ${diff > 0 ? "+" : ""}${diff.toLocaleString()}`}
                                    </span>
                                  </div>
                                  {diff !== 0 && (
                                    <button
                                      type="button"
                                      disabled={isSyncingMissing || isRowSyncing}
                                      onClick={() => handleSyncMissing(extKey)}
                                      className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[10px] font-extrabold text-amber-700 dark:text-amber-300 cursor-pointer disabled:opacity-50"
                                    >
                                      <RefreshCw
                                        size={9}
                                        className={isSyncingMissing ? "animate-spin" : ""}
                                      />
                                      {isSyncingMissing ? "Syncing Missing..." : "Sync Missing"}
                                    </button>
                                  )}
                                </div>
                              );
                            })()
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>

                        {/* Coverage (Stores / Days) */}
                        <td className="py-2 px-3 whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                          <div className="flex items-center gap-2">
                            {ds.distinctStores !== null && ds.distinctStores > 0 && (
                              <span
                                className="inline-flex items-center gap-1"
                                title="Distinct stores"
                              >
                                <Store size={11} className="text-slate-400" />
                                {ds.distinctStores.toLocaleString()}
                              </span>
                            )}
                            {ds.distinctDays !== null && ds.distinctDays > 0 && (
                              <span
                                className="inline-flex items-center gap-1"
                                title="Distinct days / periods"
                              >
                                <Calendar size={11} className="text-slate-400" />
                                {ds.distinctDays}
                                {ds.key === "agg_sale_month"
                                  ? " mo"
                                  : ds.key === "store_achievements"
                                  ? " per"
                                  : "d"}
                              </span>
                            )}
                            {(ds.distinctStores === null || ds.distinctStores === 0) &&
                              (ds.distinctDays === null || ds.distinctDays === 0) && (
                                <span className="text-slate-400">—</span>
                              )}
                          </div>
                        </td>

                        {/* Available Date Range */}
                        <td className="py-2 px-3 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            {ds.fromDate && ds.toDate ? (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                                <CalendarRange size={11} className="shrink-0" />
                                {ds.fromDate} → {ds.toDate}
                              </span>
                            ) : ds.dateLabel ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                {ds.dateLabel}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                <AlertTriangle size={11} />
                                No data
                              </span>
                            )}
                            {isRowSyncing && ds.activeScope && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-amber-500/10 border border-amber-500/25 text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300">
                                Currently syncing: {ds.activeScope}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Last Sync */}
                        <td className="py-2 px-3 whitespace-nowrap text-[11px]">
                          {hasErrorNewerThanSuccess ? (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 font-semibold max-w-[190px] truncate"
                              title={ds.lastSyncErrorMessage || undefined}
                            >
                              <XCircle size={11} className="shrink-0" />
                              <span className="truncate">
                                Err {formatRelativeTime(ds.lastSyncErrorAt)}
                              </span>
                            </span>
                          ) : ds.lastSyncSuccessAt ? (
                            <span
                              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300"
                              title={ds.lastSyncMessage || undefined}
                            >
                              <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                              <span>{formatDateTime(ds.lastSyncSuccessAt)}</span>
                              <span className="text-slate-400 text-[10px]">
                                ({formatRelativeTime(ds.lastSyncSuccessAt)})
                              </span>
                            </span>
                          ) : ds.lastUpdatedAt ? (
                            <span className="text-slate-400">
                              {formatDateTime(ds.lastUpdatedAt)}
                            </span>
                          ) : (
                            <span className="text-slate-400">Never</span>
                          )}
                        </td>

                        {/* Manual Sync Column (Sticky Right) */}
                        <td className="py-2 px-3 whitespace-nowrap text-right sticky right-0 bg-white/95 dark:bg-[#0b1120]/95 border-l border-slate-100 dark:border-slate-800/80">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {hasCustomParams && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedOptionsKey(isExpanded ? null : ds.key)
                                }
                                title="Select custom date or period"
                                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-[3px] border text-[10px] font-bold transition-all cursor-pointer ${
                                  isExpanded || hasCustomSelected
                                    ? "border-accent bg-accent/10 text-accent"
                                    : "border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750"
                                }`}
                              >
                                <SlidersHorizontal size={11} />
                                {hasCustomSelected && <Check size={10} />}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSyncSingle(ds)}
                              disabled={isRowSyncing}
                              style={
                                !isRowSyncing
                                  ? { backgroundColor: activeAccent.primary }
                                  : undefined
                              }
                              className={`inline-flex items-center justify-center gap-1.5 min-w-[82px] px-2.5 py-1.5 rounded-[3px] text-[11px] font-bold transition-all ${
                                isRowSyncing
                                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 cursor-wait"
                                  : "text-white  hover:opacity-90 active:scale-97 cursor-pointer"
                              }`}
                            >
                              <RefreshCw
                                size={11}
                                className={isRowSyncing ? "animate-spin" : ""}
                              />
                              <span>{isRowSyncing ? "Syncing" : "Sync Now"}</span>
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Inline Custom Options Row */}
                      {isExpanded && hasCustomParams && (
                        <tr className="bg-slate-50/90 dark:bg-slate-900/50">
                          <td colSpan={8} className="py-2 px-3">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                Custom Sync Scope:
                              </span>
                              {ds.supportsDateRange && (
                                <>
                                  <div className="flex items-center gap-1.5">
                                    <label className="text-[11px] font-semibold text-slate-500">
                                      From:
                                    </label>
                                    <input
                                      type="date"
                                      value={customVal.startDate || ""}
                                      max={yesterdayYmd}
                                      onChange={(e) =>
                                        updateCustomOption(ds.key, "startDate", e.target.value)
                                      }
                                      className="px-2 py-1 rounded-[3px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200"
                                    />
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <label className="text-[11px] font-semibold text-slate-500">
                                      To:
                                    </label>
                                    <input
                                      type="date"
                                      value={customVal.endDate || ""}
                                      max={yesterdayYmd}
                                      onChange={(e) =>
                                        updateCustomOption(ds.key, "endDate", e.target.value)
                                      }
                                      className="px-2 py-1 rounded-[3px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200"
                                    />
                                  </div>
                                </>
                              )}

                              {ds.supportsSingleDate && (
                                <div className="flex items-center gap-1.5">
                                  <label className="text-[11px] font-semibold text-slate-500">
                                    Date (default {yesterdayYmd}):
                                  </label>
                                  <input
                                    type="date"
                                    value={customVal.date || ""}
                                    max={yesterdayYmd}
                                    onChange={(e) =>
                                      updateCustomOption(ds.key, "date", e.target.value)
                                    }
                                    className="px-2 py-1 rounded-[3px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200"
                                  />
                                </div>
                              )}

                              {ds.supportsMonthYear && (
                                <div className="flex items-center gap-1.5">
                                  <label className="text-[11px] font-semibold text-slate-500">
                                    Month-Year:
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="NOV-2026"
                                    value={customVal.monthYear || ""}
                                    onChange={(e) =>
                                      updateCustomOption(ds.key, "monthYear", e.target.value)
                                    }
                                    className="px-2 py-1 rounded-[3px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200 w-28"
                                  />
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => handleSyncSingle(ds)}
                                disabled={isRowSyncing}
                                style={{ backgroundColor: activeAccent.primary }}
                                className="px-3 py-1 rounded-[3px] text-white text-[11px] font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
                              >
                                Run Custom Sync
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pipeline Monitor & Telemetry (Live Stages, Stuck, Branch Issues, Health, History) */}
      <PipelineMonitorPanel />

      {/* 4. Compact Recent Sync Activity Logs */}
      <div className="rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 overflow-hidden">
        <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <History size={13} className="text-slate-500" />
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-white">
              Recent Sync Logs
            </h3>
            <div className="flex items-center gap-1 ml-2">
              <button
                type="button"
                onClick={() => setLogFilter("all")}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  logFilter === "all"
                    ? "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900"
                    : "text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                }`}
              >
                All ({recentLogs.length})
              </button>
              <button
                type="button"
                onClick={() => setLogFilter("errors")}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  logFilter === "errors"
                    ? "bg-rose-600 text-white"
                    : "text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                }`}
              >
                Errors ({recentLogs.filter((l) => l.syncType.startsWith("ERROR")).length})
              </button>
            </div>
          </div>
          <span className="text-[10px] font-semibold text-slate-400">
            Showing {filteredLogs.length} events
          </span>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">No matching sync logs.</p>
        ) : (
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 sidebar-scrollbar">
            {filteredLogs.map((log) => {
              const isErr = log.syncType.startsWith("ERROR");
              return (
                <div
                  key={log.id}
                  className="px-3 py-1.5 flex items-center justify-between gap-3 text-[11px] hover:bg-slate-50/80 dark:hover:bg-slate-850/40"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold shrink-0 ${
                        isErr
                          ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                          : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                      }`}
                    >
                      {log.syncType}
                    </span>
                    <span
                      className="text-slate-700 dark:text-slate-300 truncate"
                      title={log.message}
                    >
                      {log.message}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 whitespace-nowrap shrink-0">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
