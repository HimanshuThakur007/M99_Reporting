import { Fragment, useState, useEffect, useMemo, useCallback } from "react";
import {
  Code2,
  Search,
  Database,
  RefreshCw,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  Send,
  Loader2,
  Layers,
  ArrowUpRight,
  Terminal,
  FileCode,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  fetchApiCatalog,
  triggerSyncApiCatalog,
  type ApiCatalogItem,
  type ApiCatalogStats,
} from "../services/apiCatalog.api";
import { API_BASE_URL } from "../../../services/api";
import { useTheme } from "../../../context/ThemeContext";

const API_CATALOG_CACHE_KEY = "api_catalog_cache_v1";
let apiCatalogMemoryCache: {
  date: string;
  apis: ApiCatalogItem[];
  stats: ApiCatalogStats | null;
} | null = null;

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function ApiCatalogPage() {
  const { activeAccent } = useTheme();
  const [allApis, setAllApis] = useState<ApiCatalogItem[]>([]);
  const [stats, setStats] = useState<ApiCatalogStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedMethod, setSelectedMethod] = useState<string>("ALL");
  const [selectedModule, setSelectedModule] = useState<string>("ALL");

  // Expanded rows & sub-tabs
  const [expandedApis, setExpandedApis] = useState<Set<string>>(new Set());
  const [activeSubTab, setActiveSubTab] = useState<
    Record<string, "params" | "request" | "response" | "dataSource" | "try">
  >({});

  // Copy feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Live Try It Out runner state
  const [testResponses, setTestResponses] = useState<
    Record<string, { loading: boolean; status?: number; data?: any; error?: string; timeMs?: number }>
  >({});

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  }, []);

  const loadCatalog = useCallback(
    async (forceRefresh = false) => {
      const today = getTodayKey();

      if (!forceRefresh) {
        if (apiCatalogMemoryCache && apiCatalogMemoryCache.date === today) {
          setAllApis(apiCatalogMemoryCache.apis);
          setStats(apiCatalogMemoryCache.stats);
          setIsLoading(false);
          return;
        }
        try {
          const raw = localStorage.getItem(API_CATALOG_CACHE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.date === today && Array.isArray(parsed?.apis)) {
              apiCatalogMemoryCache = parsed;
              setAllApis(parsed.apis);
              setStats(parsed.stats || null);
              setIsLoading(false);
              return;
            }
          }
        } catch {
          // Ignore storage errors
        }
      }

      setIsLoading(true);
      try {
        const res = await fetchApiCatalog({});

        if (res.success) {
          const nextApis = res.apis || [];
          const nextStats = res.stats || null;
          setAllApis(nextApis);
          setStats(nextStats);
          apiCatalogMemoryCache = { date: today, apis: nextApis, stats: nextStats };
          try {
            localStorage.setItem(API_CATALOG_CACHE_KEY, JSON.stringify(apiCatalogMemoryCache));
          } catch {
            // Ignore storage quota errors
          }
        }
      } catch (err: any) {
        console.error("Failed to load API catalog:", err);
        showToast("error", err?.message || "Failed to load API catalog");
      } finally {
        setIsLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadCatalog(false);
  }, [loadCatalog]);

  const apis = useMemo(() => {
    return allApis.filter((a) => {
      if (selectedMethod !== "ALL" && a.method !== selectedMethod) return false;
      if (selectedModule !== "ALL" && a.module !== selectedModule) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          a.endpoint.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.module.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allApis, selectedMethod, selectedModule, searchQuery]);

  const handleSyncToDb = async () => {
    setIsSyncing(true);
    try {
      const res = await triggerSyncApiCatalog();
      if (res.success) {
        showToast("success", res.message);
        await loadCatalog(true);
      } else {
        showToast("error", "Failed to sync APIs to database");
      }
    } catch (err: any) {
      showToast("error", err?.message || "Sync failed");
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleApiExpand = (itemKey: string) => {
    setExpandedApis((prev) => {
      const next = new Set(prev);
      if (next.has(itemKey)) next.delete(itemKey);
      else next.add(itemKey);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedApis(new Set(apis.map((a) => `${a.method}:${a.endpoint}`)));
  };

  const collapseAll = () => {
    setExpandedApis(new Set());
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleRunLiveTest = async (apiItem: ApiCatalogItem) => {
    const key = `${apiItem.method}:${apiItem.endpoint}`;
    setExpandedApis((prev) => new Set(prev).add(key));
    setActiveSubTab((prev) => ({ ...prev, [key]: "try" }));
    setTestResponses((prev) => ({
      ...prev,
      [key]: { loading: true },
    }));

    const startTime = Date.now();
    try {
      let testUrl = `${API_BASE_URL.replace("/api", "")}${apiItem.endpoint}`;
      testUrl = testUrl
        .replace(":database", "logicDb")
        .replace(":tableName", "Branch_Mst")
        .replace(":id", "1");

      const options: RequestInit = {
        method: apiItem.method,
        headers: {
          "Content-Type": "application/json",
          ...(apiItem.headers || {}),
        },
      };

      if ((apiItem.method === "POST" || apiItem.method === "PUT") && apiItem.exampleRequest?.body) {
        options.body = JSON.stringify(apiItem.exampleRequest.body);
      }

      const res = await fetch(testUrl, options);
      const timeMs = Date.now() - startTime;
      const json = await res.json().catch(() => null);

      setTestResponses((prev) => ({
        ...prev,
        [key]: {
          loading: false,
          status: res.status,
          data: json,
          timeMs,
        },
      }));
    } catch (err: any) {
      const timeMs = Date.now() - startTime;
      setTestResponses((prev) => ({
        ...prev,
        [key]: {
          loading: false,
          status: 500,
          error: err?.message || "Request failed",
          timeMs,
        },
      }));
    }
  };

  const availableModules = useMemo(() => {
    if (stats?.modules && stats.modules.length > 0) return stats.modules;
    return Array.from(new Set(apis.map((a) => a.module))).sort();
  }, [stats, apis]);

  const getCount = apis.filter((a) => a.method === "GET").length;
  const postCount = apis.filter((a) => a.method === "POST").length;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-2 gap-2.5 animate-fadeIn">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-xl shadow-2xl border text-xs font-bold animate-slideIn backdrop-blur-md max-w-md ${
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
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center gap-2.5">
          <div
            className="p-2 rounded-lg text-white shrink-0 shadow-2xs"
            style={{ backgroundColor: activeAccent.primary }}
          >
            <FileCode size={15} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              Total APIs
            </span>
            <div className="text-base font-black text-slate-900 dark:text-white leading-tight mt-0.5 tabular-nums">
              {stats?.totalApis ?? apis.length}
            </div>
          </div>
        </div>

        <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
            <ArrowUpRight size={15} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              GET Endpoints
            </span>
            <div className="text-base font-black font-mono text-slate-900 dark:text-white leading-tight mt-0.5 tabular-nums">
              {stats?.byMethod?.GET ?? getCount}
            </div>
          </div>
        </div>

        <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
            <Send size={15} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              POST Endpoints
            </span>
            <div className="text-base font-black font-mono text-slate-900 dark:text-white leading-tight mt-0.5 tabular-nums">
              {stats?.byMethod?.POST ?? postCount}
            </div>
          </div>
        </div>

        <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
            <Layers size={15} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              Modules
            </span>
            <div className="text-base font-black font-mono text-slate-900 dark:text-white leading-tight mt-0.5 tabular-nums">
              {stats?.totalModules ?? availableModules.length}
            </div>
          </div>
        </div>

        <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center gap-2.5 col-span-2 sm:col-span-1">
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
            <Database size={15} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
              Catalog Table
            </span>
            <div className="text-xs font-mono font-extrabold text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
              api_catalog
            </div>
          </div>
        </div>
      </div>

      {/* 2. Compact Filter & Action Bar */}
      <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          {/* Search + Method Pills */}
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search endpoint, title, module..."
                className="w-full pl-7 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-accent/40"
              />
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800">
              {(["ALL", "GET", "POST", "DELETE"] as const).map((method) => {
                const isActive = selectedMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setSelectedMethod(method)}
                    style={isActive ? { backgroundColor: activeAccent.primary } : undefined}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                      isActive
                        ? "text-white shadow-2xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {method}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer"
            >
              Collapse
            </button>
            <button
              type="button"
              onClick={() => loadCatalog(true)}
              disabled={isLoading}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={12} className={isLoading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleSyncToDb}
              disabled={isSyncing}
              style={{ backgroundColor: activeAccent.primary }}
              title="Synchronize and persist all application APIs into MSSQL table 'api_catalog'"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-[11px] font-bold shadow-sm hover:opacity-90 cursor-pointer disabled:opacity-60"
            >
              {isSyncing ? (
                <Loader2 size={12} className="animate-spin text-white" />
              ) : (
                <Database size={12} />
              )}
              <span>{isSyncing ? "Saving..." : "Sync to DB"}</span>
            </button>
          </div>
        </div>

        {/* Module Filter Pills */}
        <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider mr-1">
            Module:
          </span>
          <button
            type="button"
            onClick={() => setSelectedModule("ALL")}
            style={selectedModule === "ALL" ? { backgroundColor: activeAccent.primary } : undefined}
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
              selectedModule === "ALL"
                ? "text-white shadow-2xs"
                : "bg-slate-100 dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            }`}
          >
            All ({stats?.totalApis ?? apis.length})
          </button>
          {availableModules.map((mod) => {
            const isActive = selectedModule === mod;
            const count = apis.filter((a) => a.module === mod).length;
            return (
              <button
                key={mod}
                type="button"
                onClick={() => setSelectedModule(mod)}
                style={isActive ? { backgroundColor: activeAccent.primary } : undefined}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                  isActive
                    ? "text-white shadow-2xs"
                    : "bg-slate-100 dark:bg-slate-850 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                }`}
              >
                {mod} {selectedModule === "ALL" ? `(${count})` : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. High-Density API Catalog Table */}
      <div className="flex-1 min-h-0 flex flex-col rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden">
        {isLoading && apis.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 size={22} className="animate-spin text-accent" />
            <span className="text-xs font-semibold">
              Loading API Catalog from MSSQL (`api_catalog`)...
            </span>
          </div>
        ) : apis.length === 0 ? (
          <div className="py-10 text-center text-slate-400">
            <Code2 size={24} className="mx-auto mb-1.5 opacity-30" />
            <p className="text-xs font-semibold">No matching APIs found</p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-20">
                <tr className="bg-slate-50 dark:bg-[#0b1120] border-b border-slate-200/80 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2 px-3 w-[82px]">Method</th>
                  <th className="py-2 px-3">Endpoint</th>
                  <th className="py-2 px-3">Name & Description</th>
                  <th className="py-2 px-3">Module</th>
                  <th className="py-2 px-3 text-right">Inputs</th>
                  <th className="py-2 px-3 text-right w-[160px] sticky right-0 z-30 bg-slate-50 dark:bg-[#0b1120] border-l border-slate-200/60 dark:border-slate-800/80">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {apis.map((apiItem) => {
                  const itemKey = `${apiItem.method}:${apiItem.endpoint}`;
                  const isExpanded = expandedApis.has(itemKey);
                  const subTab = activeSubTab[itemKey] || "params";
                  const isGet = apiItem.method === "GET";
                  const isPost = apiItem.method === "POST";
                  const isDelete = apiItem.method === "DELETE";

                  const methodBadgeClass = isGet
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                    : isPost
                    ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25"
                    : isDelete
                    ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25"
                    : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25";

                  const inputCount = isGet
                    ? apiItem.queryParams?.length || 0
                    : apiItem.requestPayload?.length || 0;

                  return (
                    <Fragment key={itemKey}>
                      <tr
                        onClick={() => toggleApiExpand(itemKey)}
                        className={`cursor-pointer transition-colors ${
                          isExpanded
                            ? "bg-slate-50/90 dark:bg-slate-850/60"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-850/40"
                        }`}
                      >
                        {/* Method */}
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-center min-w-[54px] px-2 py-0.5 text-[10px] font-black rounded-md border tracking-wider ${methodBadgeClass}`}
                          >
                            {apiItem.method}
                          </span>
                        </td>

                        {/* Endpoint + Copy */}
                        <td className="py-2 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <code className="font-mono text-[11px] font-bold text-slate-900 dark:text-white">
                              {apiItem.endpoint}
                            </code>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopy(apiItem.endpoint, `endpoint:${itemKey}`);
                              }}
                              title="Copy endpoint URL"
                              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              {copiedKey === `endpoint:${itemKey}` ? (
                                <Check size={12} className="text-emerald-500" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Name & Description */}
                        <td className="py-2 px-3 min-w-[220px]">
                          <div className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[320px]">
                            {apiItem.name}
                          </div>
                          <div
                            className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[320px]"
                            title={apiItem.description}
                          >
                            {apiItem.description}
                          </div>
                        </td>

                        {/* Module */}
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700">
                            {apiItem.module}
                          </span>
                        </td>

                        {/* Inputs Count */}
                        <td className="py-2 px-3 text-right whitespace-nowrap tabular-nums text-[11px] text-slate-600 dark:text-slate-300 font-semibold">
                          {inputCount > 0 ? (
                            <span>
                              {inputCount} {isGet ? "param" : "field"}
                              {inputCount > 1 ? "s" : ""}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        {/* Sticky Actions Column */}
                        <td
                          onClick={(e) => e.stopPropagation()}
                          className="py-2 px-3 whitespace-nowrap text-right sticky right-0 bg-white/95 dark:bg-[#0d1424]/95 border-l border-slate-100 dark:border-slate-800/80"
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRunLiveTest(apiItem)}
                              disabled={testResponses[itemKey]?.loading}
                              title="Send live test request"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {testResponses[itemKey]?.loading ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : (
                                <Send size={10} />
                              )}
                              <span>Test</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleApiExpand(itemKey)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer ${
                                isExpanded
                                  ? "border-accent bg-accent/10 text-accent"
                                  : "border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750"
                              }`}
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronDown size={11} />
                                  <span>Hide</span>
                                </>
                              ) : (
                                <>
                                  <ChevronRight size={11} />
                                  <span>Docs</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Inline Docs & Live Runner */}
                      {isExpanded && (
                        <tr className="bg-slate-50/70 dark:bg-slate-900/40">
                          <td colSpan={6} className="p-3 border-b border-slate-200/70 dark:border-slate-800">
                            <div className="space-y-2.5">
                              {/* Sub-tabs Navigation */}
                              <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                                <div className="flex items-center gap-1">
                                  {(
                                    [
                                      {
                                        id: "params",
                                        label: isGet ? "Query Parameters" : "Request Payload",
                                      },
                                      { id: "request", label: "Example Request" },
                                      { id: "response", label: "Example Response" },
                                      { id: "dataSource", label: "Summary, Joins & Formulas" },
                                      { id: "try", label: "Try It Out (Live)" },
                                    ] as const
                                  ).map((t) => {
                                    const active = subTab === t.id;
                                    return (
                                      <button
                                        key={t.id}
                                        type="button"
                                        onClick={() =>
                                          setActiveSubTab((prev) => ({
                                            ...prev,
                                            [itemKey]: t.id,
                                          }))
                                        }
                                        style={
                                          active
                                            ? { backgroundColor: activeAccent.primary }
                                            : undefined
                                        }
                                        className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                                          active
                                            ? "text-white shadow-2xs"
                                            : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                                        }`}
                                      >
                                        {t.label}
                                      </button>
                                    );
                                  })}
                                </div>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {apiItem.description}
                                </span>
                              </div>

                              {/* Sub-tab 1: Params / Payload */}
                              {subTab === "params" && (
                                <div>
                                  {isGet ? (
                                    apiItem.queryParams && apiItem.queryParams.length > 0 ? (
                                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424]">
                                        <table className="w-full text-left text-xs border-collapse">
                                          <thead>
                                            <tr className="bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase">
                                              <th className="py-1.5 px-3">Parameter</th>
                                              <th className="py-1.5 px-3">Type</th>
                                              <th className="py-1.5 px-3">Required</th>
                                              <th className="py-1.5 px-3">Default</th>
                                              <th className="py-1.5 px-3">Description</th>
                                              <th className="py-1.5 px-3">Example</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                                            {apiItem.queryParams.map((param) => (
                                              <tr key={param.name}>
                                                <td className="py-1.5 px-3 font-mono font-bold text-primary">
                                                  {param.name}
                                                </td>
                                                <td className="py-1.5 px-3 font-mono text-slate-500">
                                                  {param.type}
                                                </td>
                                                <td className="py-1.5 px-3">
                                                  {param.required ? (
                                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                                      Required
                                                    </span>
                                                  ) : (
                                                    <span className="text-slate-400">Optional</span>
                                                  )}
                                                </td>
                                                <td className="py-1.5 px-3 font-mono text-slate-400">
                                                  {param.defaultValue || "—"}
                                                </td>
                                                <td className="py-1.5 px-3 text-slate-600 dark:text-slate-400">
                                                  {param.description}
                                                </td>
                                                <td className="py-1.5 px-3 font-mono text-emerald-600 dark:text-emerald-400">
                                                  {param.example || "—"}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    ) : (
                                      <div className="p-3 text-center text-xs text-slate-400 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800">
                                        No query parameters required for this endpoint.
                                      </div>
                                    )
                                  ) : apiItem.requestPayload && apiItem.requestPayload.length > 0 ? (
                                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424]">
                                      <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                          <tr className="bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase">
                                            <th className="py-1.5 px-3">Field</th>
                                            <th className="py-1.5 px-3">Type</th>
                                            <th className="py-1.5 px-3">Required</th>
                                            <th className="py-1.5 px-3">Description</th>
                                            <th className="py-1.5 px-3">Example</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                                          {apiItem.requestPayload.map((field) => (
                                            <tr key={field.field}>
                                              <td className="py-1.5 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                                                {field.field}
                                              </td>
                                              <td className="py-1.5 px-3 font-mono text-slate-500">
                                                {field.type}
                                              </td>
                                              <td className="py-1.5 px-3">
                                                {field.required ? (
                                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                                    Required
                                                  </span>
                                                ) : (
                                                  <span className="text-slate-400">Optional</span>
                                                )}
                                              </td>
                                              <td className="py-1.5 px-3 text-slate-600 dark:text-slate-400">
                                                {field.description}
                                              </td>
                                              <td className="py-1.5 px-3 font-mono text-emerald-600 dark:text-emerald-400">
                                                {field.example !== undefined
                                                  ? String(field.example)
                                                  : "—"}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  ) : (
                                    <div className="p-3 text-center text-xs text-slate-400 bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800">
                                      No body payload required for this endpoint.
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Sub-tab 2: Example Request */}
                              {subTab === "request" && (
                                <div className="space-y-2">
                                  <div className="rounded-lg bg-slate-900 text-slate-100 p-2.5 font-mono text-[11px] overflow-x-auto">
                                    <div className="flex items-center justify-between text-slate-400 text-[10px] pb-1.5 border-b border-slate-800 mb-1.5">
                                      <span>cURL Command</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleCopy(
                                            apiItem.exampleRequest?.curl ||
                                              `curl -X ${apiItem.method} ${API_BASE_URL.replace(/\/api\/?$/, "")}${apiItem.endpoint}`,
                                            `curl:${itemKey}`
                                          )
                                        }
                                        className="flex items-center gap-1 hover:text-white cursor-pointer"
                                      >
                                        {copiedKey === `curl:${itemKey}` ? (
                                          <>
                                            <Check size={11} className="text-emerald-400" />
                                            <span>Copied</span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy size={11} />
                                            <span>Copy</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                    <pre className="whitespace-pre-wrap text-emerald-400">
                                      {apiItem.exampleRequest?.curl ||
                                        `curl -X ${apiItem.method} "${API_BASE_URL.replace(/\/api\/?$/, "")}${apiItem.endpoint}"`}
                                    </pre>
                                  </div>

                                  {apiItem.exampleRequest?.body && (
                                    <div className="rounded-lg bg-slate-900 text-slate-100 p-2.5 font-mono text-[11px] overflow-x-auto">
                                      <div className="flex items-center justify-between text-slate-400 text-[10px] pb-1.5 border-b border-slate-800 mb-1.5">
                                        <span>Request Body (JSON)</span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleCopy(
                                              JSON.stringify(apiItem.exampleRequest.body, null, 2),
                                              `body:${itemKey}`
                                            )
                                          }
                                          className="flex items-center gap-1 hover:text-white cursor-pointer"
                                        >
                                          {copiedKey === `body:${itemKey}` ? (
                                            <>
                                              <Check size={11} className="text-emerald-400" />
                                              <span>Copied</span>
                                            </>
                                          ) : (
                                            <>
                                              <Copy size={11} />
                                              <span>Copy</span>
                                            </>
                                          )}
                                        </button>
                                      </div>
                                      <pre className="whitespace-pre-wrap text-blue-300">
                                        {JSON.stringify(apiItem.exampleRequest.body, null, 2)}
                                      </pre>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Sub-tab 3: Example Response */}
                              {subTab === "response" && (
                                <div className="rounded-lg bg-slate-900 text-slate-100 p-2.5 font-mono text-[11px] overflow-x-auto">
                                  <div className="flex items-center justify-between text-slate-400 text-[10px] pb-1.5 border-b border-slate-800 mb-1.5">
                                    <span className="flex items-center gap-1.5">
                                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                      <span>Response Example (200 OK - JSON)</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopy(
                                          JSON.stringify(apiItem.exampleResponse, null, 2),
                                          `res:${itemKey}`
                                        )
                                      }
                                      className="flex items-center gap-1 hover:text-white cursor-pointer"
                                    >
                                      {copiedKey === `res:${itemKey}` ? (
                                        <>
                                          <Check size={11} className="text-emerald-400" />
                                          <span>Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy size={11} />
                                          <span>Copy JSON</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                  <pre className="whitespace-pre-wrap max-h-60 overflow-y-auto text-slate-200">
                                    {JSON.stringify(apiItem.exampleResponse, null, 2)}
                                  </pre>
                                </div>
                              )}

                              {/* Sub-tab 4: Try It Out */}
                              {subTab === "try" && (
                                <div className="bg-white dark:bg-[#0d1424] rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white">
                                      <Terminal size={13} className="text-primary" />
                                      <span>Live Request Runner</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleRunLiveTest(apiItem)}
                                      disabled={testResponses[itemKey]?.loading}
                                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
                                    >
                                      {testResponses[itemKey]?.loading ? (
                                        <Loader2 size={12} className="animate-spin" />
                                      ) : (
                                        <Send size={11} />
                                      )}
                                      <span>
                                        {testResponses[itemKey]?.loading
                                          ? "Executing..."
                                          : "Send Request"}
                                      </span>
                                    </button>
                                  </div>

                                  {testResponses[itemKey] && !testResponses[itemKey].loading && (
                                    <div className="rounded-lg bg-slate-900 text-slate-100 p-2.5 font-mono text-[11px] space-y-1.5">
                                      <div className="flex items-center justify-between text-[10px] pb-1 border-b border-slate-800">
                                        <div className="flex items-center gap-2">
                                          <span
                                            className={`px-1.5 py-0.2 rounded font-bold ${
                                              (testResponses[itemKey].status || 500) < 400
                                                ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                                                : "bg-rose-950 text-rose-400 border border-rose-800"
                                            }`}
                                          >
                                            Status: {testResponses[itemKey].status}
                                          </span>
                                          <span className="text-slate-400">
                                            {testResponses[itemKey].timeMs}ms
                                          </span>
                                        </div>
                                        <span className="text-slate-400">Live Result</span>
                                      </div>
                                      <pre className="whitespace-pre-wrap max-h-56 overflow-y-auto text-slate-200">
                                        {testResponses[itemKey].data
                                          ? JSON.stringify(testResponses[itemKey].data, null, 2)
                                          : testResponses[itemKey].error || "No response body"}
                                      </pre>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Tab 5: Data Source & Tables */}
                              {subTab === "dataSource" && (
                                <div className="space-y-2.5">
                                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] p-2.5">
                                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                                      Overall Summary &amp; How It Works
                                    </div>
                                    <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
                                      {apiItem.dataSource?.summary ||
                                        `Served by the ${apiItem.module} module from the reporting database.`}
                                    </p>
                                    {apiItem.dataSource?.notes && (
                                      <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1.5 font-medium">
                                        Note: {apiItem.dataSource.notes}
                                      </p>
                                    )}
                                  </div>

                                  {apiItem.dataSource?.tables && apiItem.dataSource.tables.length > 0 && (
                                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424]">
                                      <table className="w-full text-left border-collapse text-[11px]">
                                        <thead>
                                          <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                                            <th className="py-1.5 px-2.5">Database</th>
                                            <th className="py-1.5 px-2.5">Table(s)</th>
                                            <th className="py-1.5 px-2.5">Role / Purpose</th>
                                            <th className="py-1.5 px-2.5">Key Columns</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                          {apiItem.dataSource.tables.map((tbl, idx) => (
                                            <tr key={idx}>
                                              <td className="py-1.5 px-2.5 whitespace-nowrap font-semibold text-indigo-600 dark:text-indigo-400">
                                                {tbl.database}
                                              </td>
                                              <td className="py-1.5 px-2.5 font-mono font-bold text-slate-800 dark:text-slate-100">
                                                {tbl.table}
                                              </td>
                                              <td className="py-1.5 px-2.5 text-slate-600 dark:text-slate-300">
                                                {tbl.role}
                                              </td>
                                              <td className="py-1.5 px-2.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                                {tbl.columns || "-"}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}

                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                    {apiItem.dataSource?.joins && apiItem.dataSource.joins.length > 0 && (
                                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] p-2.5">
                                        <div className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1.5">
                                          Joins &amp; Relationships
                                        </div>
                                        <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 list-disc pl-4">
                                          {apiItem.dataSource.joins.map((j, idx) => (
                                            <li key={idx} className="font-mono text-[10px] leading-relaxed">
                                              {j}
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}

                                    {apiItem.dataSource?.calculations && apiItem.dataSource.calculations.length > 0 && (
                                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] p-2.5">
                                        <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1.5">
                                          Calculations &amp; Formulas
                                        </div>
                                        <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 list-disc pl-4">
                                          {apiItem.dataSource.calculations.map((c, idx) => (
                                            <li key={idx} className="leading-relaxed">
                                              {c}
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}

                                    {apiItem.dataSource?.filtersAndRules && apiItem.dataSource.filtersAndRules.length > 0 && (
                                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] p-2.5">
                                        <div className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5">
                                          Filters, Fallbacks &amp; Rules
                                        </div>
                                        <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 list-disc pl-4">
                                          {apiItem.dataSource.filtersAndRules.map((f, idx) => (
                                            <li key={idx} className="leading-relaxed">
                                              {f}
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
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
    </div>
  );
}
