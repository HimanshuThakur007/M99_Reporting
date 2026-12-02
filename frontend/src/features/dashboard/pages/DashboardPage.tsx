import { useState, useEffect } from "react";
import { useDashboard } from "../hooks/useDashboard";
import { api } from "../../../services/api";
import {
  TrendingUp,
  Package,
  ShoppingCart,
  CircleDollarSign,
  Loader2,
  ArrowUpRight,
  Database,
  RefreshCw,
  Sparkles,
  Store,
  Tag,
  Archive,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { Sparkline } from "../components/Sparkline";
import { AreaChart } from "../components/AreaChart";
import { DonutChart } from "../components/DonutChart";

const getThemeColor = (themeId: string) => {
  switch (themeId) {
    case "emerald":
      return "#059669";
    case "violet":
      return "#7c3aed";
    case "rose":
      return "#e11d48";
    case "amber":
      return "#d97706";
    default:
      return "#2563eb";
  }
};

export default function DashboardPage() {
  const { dashboardData, isLoadingData, fetchDashboardData } = useDashboard();
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncingEntity, setSyncingEntity] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({
    type: null,
    message: "",
  });

  const handleResync = async (entity: "branches" | "items" | "stock" | "all") => {
    setIsSyncing(true);
    setSyncingEntity(entity);
    setSyncStatus({ type: null, message: "" });
    try {
      const response = await api.post(`/sync/${entity}?force=true`);
      if (response.success) {
        let msg = response.message || `${entity.toUpperCase()} synced successfully!`;
        if (entity === "stock") {
          if (response.totalImported !== undefined) {
            msg = `Stock synced! File: ${response.fileName || "FTP"}, Rows: ${response.totalImported.toLocaleString()}`;
          } else {
            msg = response.message || "Stock synced successfully!";
          }
        } else if (entity === "all") {
          msg = `Full sync complete! Branches, Items, and Stock synced.`;
        }
        setSyncStatus({
          type: "success",
          message: msg,
        });
        fetchDashboardData();
      } else {
        throw new Error(response.message || `Failed to sync ${entity}`);
      }
    } catch (error: any) {
      setSyncStatus({
        type: "error",
        message: error.message || `Failed to sync ${entity}`,
      });
    } finally {
      setIsSyncing(false);
      setSyncingEntity(null);
    }
  };

  const [themeColor, setThemeColor] = useState(() => {
    const active = localStorage.getItem("app-theme") || "default";
    return getThemeColor(active);
  });

  const [isDark, setIsDark] = useState(() => {
    return document.documentElement.classList.contains("dark");
  });

  useEffect(() => {
    const handleThemeChange = () => {
      const active = localStorage.getItem("app-theme") || "default";
      setThemeColor(getThemeColor(active));
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    window.addEventListener("app-theme-change", handleThemeChange);
    return () =>
      window.removeEventListener("app-theme-change", handleThemeChange);
  }, []);

  const summary = dashboardData?.summary || {
    totalOpeningStock: 0,
    totalOpeningStockValue: 0,
    totalSaleQty: 0,
    totalSaleValue: 0,
  };

  const topBranches = dashboardData?.topBranches || [];
  const topCategories = dashboardData?.topCategories || [];
  const trend = dashboardData?.trend || [];

  const maxBranchSales = Math.max(...topBranches.map((b) => b.salesValue), 1);
  const trendValues = trend.map((t) => t.salesValue);
  if (isLoadingData && !dashboardData) {
    return (
      <div className="h-[calc(100vh-140px)] w-full flex flex-col items-center justify-center bg-white dark:bg-[#070a13] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm gap-3">
        <div className="relative flex items-center justify-center">
          <div className="h-10 w-10 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
          <Loader2 className="animate-spin text-primary absolute" size={20} />
        </div>
        <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest animate-pulse">
          Retrieving BI Aggregates...
        </span>
      </div>
    );
  }

  return (
    <div className="font-sans space-y-4 pb-4 animate-fadeIn">
      {/* KPI Cards Section */}
      <div
        className={`space-y-4 transition-all duration-300 ${
          isLoadingData ? "opacity-50 pointer-events-none" : ""
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Sales Value */}
          <div className="bg-white dark:bg-[#0a0f1d] p-4.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 border-t-2 border-t-primary shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-primary/40 transition-all duration-200 group flex flex-col justify-between h-[126px] relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <span className="text-[9.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest block">
                  Total Sales Revenue
                </span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                  ₹
                  {summary.totalSaleValue.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </h3>
              </div>
              <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center group-hover:scale-105 transition-transform shadow-3xs">
                <TrendingUp size={15} />
              </div>
            </div>

            <div className="flex items-end justify-between pt-1">
              <span className="text-[8.5px] text-emerald-600 dark:text-emerald-400 font-extrabold bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 px-2 py-0.5 rounded-md flex items-center gap-0.5 leading-none shadow-3xs">
                <ArrowUpRight size={10} className="stroke-[2.5]" />
                <span>Accumulating</span>
              </span>
              <Sparkline data={trendValues} color={themeColor} />
            </div>
          </div>

          {/* Card 2: Units Sold */}
          <div className="bg-white dark:bg-[#0a0f1d] p-4.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 border-t-2 border-t-emerald-500 shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-emerald-500/40 transition-all duration-200 group flex flex-col justify-between h-[126px] relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <span className="text-[9.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest block">
                  Total Units Sold
                </span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                  {summary.totalSaleQty.toLocaleString()}
                </h3>
              </div>
              <div className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/50 flex items-center justify-center group-hover:scale-105 transition-transform shadow-3xs">
                <ShoppingCart size={15} />
              </div>
            </div>

            <div className="flex items-end justify-between pt-1">
              <span className="text-[8.5px] text-slate-600 dark:text-slate-400 font-extrabold bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 px-2 py-0.5 rounded-md leading-none shadow-3xs">
                Checkout Quantity
              </span>
              <Sparkline
                data={trendValues.map((v, i) => v * (1 + 0.1 * Math.sin(i)))}
                color="#10b981"
              />
            </div>
          </div>

          {/* Card 3: Opening Stock */}
          <div className="bg-white dark:bg-[#0a0f1d] p-4.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 border-t-2 border-t-indigo-500 shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-indigo-500/40 transition-all duration-200 group flex flex-col justify-between h-[126px] relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <span className="text-[9.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest block">
                  Opening Stock Qty
                </span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                  {summary.totalOpeningStock.toLocaleString()}
                </h3>
              </div>
              <div className="h-8 w-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-center group-hover:scale-105 transition-transform shadow-3xs">
                <Package size={15} />
              </div>
            </div>

            <div className="flex items-end justify-between pt-1">
              <span className="text-[8.5px] text-slate-600 dark:text-slate-400 font-extrabold bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 px-2 py-0.5 rounded-md leading-none shadow-3xs">
                Store Balance
              </span>
              <Sparkline
                data={trendValues.map((v, i) => v * (0.8 + 0.15 * Math.cos(i)))}
                color="#6366f1"
              />
            </div>
          </div>

          {/* Card 4: Opening Stock Value */}
          <div className="bg-white dark:bg-[#0a0f1d] p-4.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 border-t-2 border-t-violet-500 shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-violet-500/40 transition-all duration-200 group flex flex-col justify-between h-[126px] relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <span className="text-[9.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest block">
                  Opening Stock Value
                </span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                  ₹
                  {summary.totalOpeningStockValue.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </h3>
              </div>
              <div className="h-8 w-8 rounded-xl bg-violet-50 dark:bg-violet-950/30 text-violet-600 dark:text-violet-400 border border-violet-100 dark:border-violet-900/50 flex items-center justify-center group-hover:scale-105 transition-transform shadow-3xs">
                <CircleDollarSign size={15} />
              </div>
            </div>

            <div className="flex items-end justify-between pt-1">
              <span className="text-[8.5px] text-violet-600 dark:text-violet-400 font-extrabold bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/40 px-2 py-0.5 rounded-md leading-none shadow-3xs">
                Asset Valuation
              </span>
              <Sparkline
                data={trendValues.map(
                  (v, i) => v * (1.2 + 0.1 * Math.sin(i * 1.5)),
                )}
                color="#8b5cf6"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Charts & Visualization Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Daily Trend Line Chart (Spans 2 columns) */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0a0f1d] p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_6px_#3b82f6]" />
              <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Sales Revenue Performance (30 Days)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black text-primary bg-primary/10 border border-primary/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Trendline Analysis
              </span>
            </div>
          </div>

          <div className="h-[230px]">
            <AreaChart trend={trend} color={themeColor} isDark={isDark} />
          </div>
        </div>

        {/* Top Categories Distribution */}
        <div className="bg-white dark:bg-[#0a0f1d] p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-indigo-500 shadow-[0_0_6px_#6366f1]" />
              <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Category Sales Contribution
              </h3>
            </div>
            <span className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Share %
            </span>
          </div>

          <DonutChart categories={topCategories} isDark={isDark} />
        </div>
      </div>
      {/* Bottom Row: Contribution Progress & Operations Control Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Top Branches Bar List (Spans 2 columns) */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0a0f1d] p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
              <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Top Performing Branches
              </h3>
            </div>
            <span className="text-[9px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/40 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Volume Rank
            </span>
          </div>

          {topBranches.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 py-1">
              {topBranches.map((branch, index) => {
                const percent = (branch.salesValue / maxBranchSales) * 100;
                return (
                  <div
                    key={branch.branchCode}
                    className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/40 space-y-2 group hover:border-blue-500/30 hover:bg-white dark:hover:bg-slate-850 transition-all duration-200 shadow-3xs"
                  >
                    <div className="flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className={`h-5 w-5 rounded-lg flex items-center justify-center text-[10px] font-black leading-none ${
                            index === 0
                              ? "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800"
                              : index === 1
                                ? "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700"
                                : index === 2
                                  ? "bg-orange-100 dark:bg-orange-950/50 text-orange-800 dark:text-orange-300 border border-orange-300 dark:border-orange-800"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-transparent"
                          }`}
                        >
                          {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : index + 1}
                        </span>
                        <div className="truncate">
                          <span className="font-extrabold text-slate-850 dark:text-slate-200 truncate block">
                            {branch.branchName}
                          </span>
                          <span className="text-[9px] text-slate-400 font-semibold">
                            Code: #{branch.branchCode}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-slate-900 dark:text-white block">
                          ₹
                          {branch.salesValue.toLocaleString(undefined, {
                            maximumFractionDigits: 0,
                          })}
                        </span>
                        <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold">
                          {percent.toFixed(0)}% of leader
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-200/70 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500 h-full rounded-full transition-all duration-500 group-hover:from-blue-600 group-hover:to-violet-600"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-slate-400 text-xs font-semibold">
              No branch contribution data
            </div>
          )}
        </div>

        {/* Operations & System Sync Deck */}
        <div className="bg-white dark:bg-[#0a0f1d] p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-violet-500 shadow-[0_0_6px_#8b5cf6]" />
                <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  Operations & Live Sync
                </h3>
              </div>
              <Sparkles size={14} className="text-violet-500" />
            </div>

            {/* Executive Highlights */}
            <div className="space-y-2.5 pt-1">
              <div className="p-3 bg-gradient-to-r from-blue-50/80 to-indigo-50/30 dark:from-blue-950/30 dark:to-indigo-950/20 rounded-xl border border-blue-100/60 dark:border-blue-900/40 text-[10px] font-bold text-blue-950 dark:text-blue-200 leading-normal flex items-start gap-2.5 shadow-3xs group hover:scale-[1.01] transition-all">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500 mt-1 shrink-0 animate-ping shadow-[0_0_6px_#3b82f6]" />
                <div>
                  <span className="font-black block uppercase text-[8px] text-blue-600 dark:text-blue-400 tracking-wider">
                    Top Store Leader
                  </span>
                  {topBranches[0]
                    ? `${topBranches[0].branchName} leads performance with ₹${topBranches[0].salesValue.toLocaleString(undefined, { maximumFractionDigits: 0 })} revenue.`
                    : "Retrieving store statistics..."}
                </div>
              </div>

              <div className="p-3 bg-gradient-to-r from-indigo-50/80 to-violet-50/30 dark:from-indigo-950/30 dark:to-violet-950/20 rounded-xl border border-indigo-100/60 dark:border-indigo-900/40 text-[10px] font-bold text-indigo-950 dark:text-indigo-200 leading-normal flex items-start gap-2.5 shadow-3xs group hover:scale-[1.01] transition-all">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 mt-1 shrink-0 shadow-[0_0_6px_#6366f1]" />
                <div>
                  <span className="font-black block uppercase text-[8px] text-indigo-600 dark:text-indigo-400 tracking-wider">
                    Top Segment
                  </span>
                  {topCategories[0]
                    ? `${topCategories[0].category} accounts for ₹${topCategories[0].salesValue.toLocaleString(undefined, { maximumFractionDigits: 0 })} sales.`
                    : "Retrieving category statistics..."}
                </div>
              </div>
            </div>
          </div>

          {/* Sync Trigger Action Controls */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-4 space-y-3">
            {syncStatus.type && (
              <div
                className={`p-2.5 rounded-xl border text-[9.5px] font-bold leading-normal flex items-start gap-2 shadow-2xs animate-fadeIn ${
                  syncStatus.type === "success"
                    ? "bg-emerald-50/80 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800/50 dark:text-emerald-300"
                    : "bg-rose-50/80 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-800/50 dark:text-rose-300"
                }`}
              >
                {syncStatus.type === "success" ? (
                  <CheckCircle2 size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                ) : (
                  <AlertTriangle size={13} className="shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                )}
                <span>{syncStatus.message}</span>
              </div>
            )}

            {/* Sync All button */}
            <button
              onClick={() => handleResync("all")}
              disabled={isSyncing}
              className={`w-full h-8.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md ${
                isSyncing
                  ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed border border-slate-200 dark:border-slate-700"
                  : "bg-primary hover:bg-primary-hover text-white hover:scale-[1.01] shadow-primary/25"
              }`}
            >
              {isSyncing && syncingEntity === "all" ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  <span>Synchronizing All ERP Data...</span>
                </>
              ) : (
                <>
                  <RefreshCw size={12} />
                  <span>Manual Resync All (Branches, Items, Stock)</span>
                </>
              )}
            </button>

            {/* Individual Resync options */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                onClick={() => handleResync("branches")}
                disabled={isSyncing}
                title="Resync Branch Master from API"
                className="h-7.5 px-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-[9.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-3xs hover:border-primary"
              >
                {isSyncing && syncingEntity === "branches" ? (
                  <Loader2 size={10} className="animate-spin text-primary" />
                ) : (
                  <Store size={10} className="text-primary" />
                )}
                <span>Branches</span>
              </button>

              <button
                onClick={() => handleResync("items")}
                disabled={isSyncing}
                title="Resync Item Master from API"
                className="h-7.5 px-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-[9.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-3xs hover:border-indigo-400"
              >
                {isSyncing && syncingEntity === "items" ? (
                  <Loader2 size={10} className="animate-spin text-indigo-600" />
                ) : (
                  <Tag size={10} className="text-indigo-500" />
                )}
                <span>Items</span>
              </button>

              <button
                onClick={() => handleResync("stock")}
                disabled={isSyncing}
                title="Resync Stock Ledger from FTP"
                className="h-7.5 px-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-[9.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-3xs hover:border-violet-400"
              >
                {isSyncing && syncingEntity === "stock" ? (
                  <Loader2 size={10} className="animate-spin text-violet-600" />
                ) : (
                  <Archive size={10} className="text-violet-500" />
                )}
                <span>Stock</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[9px] font-black text-slate-400 dark:text-slate-500 leading-none pt-1">
              <div className="flex items-center gap-1.5">
                <Database size={11} className="text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  MSSQL Real-Time Store
                </span>
              </div>
              <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">Active</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
