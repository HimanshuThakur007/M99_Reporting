import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FolderTree,
  GitBranch,
  RefreshCw,
  XCircle,
} from "lucide-react";
import {
  dataSyncApi,
  type PipelineBranchIssue,
  type PipelineDatasetHealth,
  type PipelineRunHistoryItem,
  type PipelineSnapshotResponse,
  type PipelineStageState,
} from "../services/dataSyncApi";

function fmtDuration(ms: number | null | undefined): string {
  if (ms == null || Number.isNaN(ms)) return "—";
  if (ms < 1000) return `${ms}ms`;
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const mins = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${mins}m ${rem}s`;
}

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  const styles: Record<string, string> = {
    COMPLETED: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    SYNCED: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    HEALTHY: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    RUNNING: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
    RETRYING: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    DEGRADED: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    STALE: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    FAILED: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    STUCK: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    CRITICAL: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    ABORTED: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
  };
  const cls =
    styles[s] || "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20";

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border ${cls}`}
    >
      {s}
    </span>
  );
}

interface StageTreeNode {
  stageKey: string;
  label: string;
  live: PipelineStageState | null;
  health: PipelineDatasetHealth | null;
  runs: PipelineRunHistoryItem[];
  branches: PipelineBranchIssue[];
  hasIssues: boolean;
}

export default function PipelineMonitorPanel() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [issuesOnly, setIssuesOnly] = useState(false);

  const [snapshot, setSnapshot] = useState<PipelineSnapshotResponse["data"] | null>(null);
  const [health, setHealth] = useState<{
    overallHealth: string;
    stuckCount: number;
    openBranchIssuesCount: number;
    datasets: PipelineDatasetHealth[];
  } | null>(null);
  const [branches, setBranches] = useState<PipelineBranchIssue[]>([]);
  const [history, setHistory] = useState<PipelineRunHistoryItem[]>([]);

  const [expandedRoot, setExpandedRoot] = useState(true);
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set());
  const [expandedRuns, setExpandedRuns] = useState<Set<string>>(new Set());

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const [snapRes, healthRes, branchRes, histRes] = await Promise.all([
        dataSyncApi.getPipeline(),
        dataSyncApi.getPipelineHealth(),
        dataSyncApi.getPipelineBranches({ limit: 300 }),
        dataSyncApi.getPipelineHistory({ limit: 150 }),
      ]);
      if (snapRes?.success) setSnapshot(snapRes.data);
      if (healthRes?.success) setHealth(healthRes.data);
      if (branchRes?.success) setBranches(branchRes.data || []);
      if (histRes?.success) setHistory(histRes.data || []);
    } catch (err) {
      console.error("[PipelineMonitorPanel] Fetch failed:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
    const pollMs = snapshot?.pipeline.isPipelineRunning ? 15000 : 30000;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") loadAll(true);
    }, pollMs);

    const onVis = () => {
      if (document.visibilityState === "visible") loadAll(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loadAll, snapshot?.pipeline.isPipelineRunning]);

  const treeNodes = useMemo<StageTreeNode[]>(() => {
    const liveMap = new Map((snapshot?.pipeline.stages || []).map((s) => [s.stageKey, s]));
    const healthMap = new Map((health?.datasets || []).map((d) => [d.stageKey, d]));

    const runsByStage = new Map<string, PipelineRunHistoryItem[]>();
    for (const r of history) {
      const list = runsByStage.get(r.stage_key) || [];
      list.push(r);
      runsByStage.set(r.stage_key, list);
    }

    const branchesBySync = new Map<string, PipelineBranchIssue[]>();
    for (const b of branches) {
      const list = branchesBySync.get(b.sync_key) || [];
      list.push(b);
      branchesBySync.set(b.sync_key, list);
    }

    const keys = new Set<string>([
      ...liveMap.keys(),
      ...healthMap.keys(),
      ...runsByStage.keys(),
      ...branchesBySync.keys(),
    ]);

    const nodes: StageTreeNode[] = [];
    for (const key of keys) {
      const live = liveMap.get(key) || null;
      const h = healthMap.get(key) || null;
      const runs = (runsByStage.get(key) || []).slice(0, 15);
      const stageBranches = branchesBySync.get(key) || [];
      const openBranches = stageBranches.filter((b) => b.status !== "SYNCED");
      const status = live?.status || h?.latestStatus || "IDLE";
      const hasIssues =
        status === "FAILED" ||
        status === "STUCK" ||
        status === "RETRYING" ||
        h?.healthStatus === "DEGRADED" ||
        h?.healthStatus === "STALE" ||
        openBranches.length > 0;

      if (issuesOnly && !hasIssues) continue;

      nodes.push({
        stageKey: key,
        label: live?.label || h?.label || runs[0]?.stage_label || key,
        live,
        health: h,
        runs,
        branches: stageBranches,
        hasIssues,
      });
    }

    return nodes.sort((a, b) => Number(b.hasIssues) - Number(a.hasIssues));
  }, [snapshot, health, history, branches, issuesOnly]);

  // Auto-expand stages that currently have issues or are stuck/retrying
  useEffect(() => {
    const issueKeys = treeNodes.filter((n) => n.hasIssues).map((n) => n.stageKey);
    if (issueKeys.length > 0) {
      setExpandedStages((prev) => {
        const next = new Set(prev);
        issueKeys.forEach((k) => next.add(k));
        return next;
      });
    }
  }, [treeNodes]);

  const toggleStage = (key: string) => {
    setExpandedStages((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleRun = (id: string) => {
    setExpandedRuns((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedRoot(true);
    setExpandedStages(new Set(treeNodes.map((n) => n.stageKey)));
    setExpandedRuns(new Set(history.map((h) => h.run_id)));
  };

  const collapseAll = () => {
    setExpandedStages(new Set());
    setExpandedRuns(new Set());
  };

  const stuckStages = snapshot?.pipeline.stuckStages || [];
  const problematicCount = snapshot?.problematicBranches.length || 0;

  return (
    <div className="rounded-[4px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120]  overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/50">
        <div className="flex items-center gap-2 flex-wrap">
          <FolderTree className="w-4 h-4 text-sky-500" />
          <span className="text-xs font-extrabold text-slate-800 dark:text-white">
            Sync Pipeline Tree View
          </span>
          {health && <StatusBadge status={health.overallHealth} />}
          {snapshot?.pipeline.isPipelineRunning && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-600 dark:text-sky-400">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-ping" />
              Active ({snapshot.pipeline.currentStageKey || "running"})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setIssuesOnly((v) => !v)}
            className={`px-2 py-1 rounded-[3px] text-[10px] font-bold border cursor-pointer transition-colors ${
              issuesOnly
                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
            }`}
          >
            {issuesOnly ? "Showing Issues Only" : "Issues Only"}
          </button>
          <button
            type="button"
            onClick={expandAll}
            className="px-2 py-1 rounded-[3px] text-[10px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750 cursor-pointer"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-2 py-1 rounded-[3px] text-[10px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750 cursor-pointer"
          >
            Collapse All
          </button>
          <button
            type="button"
            onClick={() => loadAll(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[10px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-750 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Stuck Alert */}
      {(stuckStages.length > 0 || problematicCount > 0) && (
        <div className="px-3.5 py-1.5 bg-amber-500/10 border-b border-amber-500/20 flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-300 font-semibold">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>
            {stuckStages.length > 0
              ? `${stuckStages.length} stage(s) stuck/retrying: ${stuckStages
                  .map((s) => `${s.label} (${s.stuckReason})`)
                  .join(" | ")}`
              : `${problematicCount} branch(es) currently retrying or failed.`}
          </span>
        </div>
      )}

      {/* Tree Body */}
      <div className="p-3 text-xs">
        {loading ? (
          <div className="py-6 text-center text-xs text-slate-400">Loading pipeline tree...</div>
        ) : (
          <div>
            {/* Root Node */}
            <button
              type="button"
              onClick={() => setExpandedRoot((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[3px] hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left cursor-pointer"
            >
              <div className="flex items-center gap-1.5 font-extrabold text-slate-800 dark:text-slate-100">
                {expandedRoot ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
                <span>Sync Pipeline</span>
                <span className="text-[10px] font-mono font-normal text-slate-400">
                  ({treeNodes.length} stages · {problematicCount} branch issues)
                </span>
              </div>
              {snapshot?.pipeline.pipelineLastFinishedAt && (
                <span className="text-[10px] font-mono text-slate-400">
                  Last cycle: {fmtTime(snapshot.pipeline.pipelineLastFinishedAt)} (
                  {fmtDuration(snapshot.pipeline.pipelineLastDurationMs)})
                </span>
              )}
            </button>

            {/* Level 1: Stages */}
            {expandedRoot && (
              <div className="ml-3 pl-3 border-l border-slate-200 dark:border-slate-700/80 space-y-1 mt-1">
                {treeNodes.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    {issuesOnly
                      ? "No stuck stages or branch issues found."
                      : "No pipeline runs recorded yet."}
                  </div>
                ) : (
                  treeNodes.map((node) => {
                    const isStageOpen = expandedStages.has(node.stageKey);
                    const stageStatus =
                      node.live?.status || node.health?.latestStatus || "IDLE";
                    const openStageBranches = node.branches.filter(
                      (b) => b.status !== "SYNCED"
                    );

                    return (
                      <div key={node.stageKey} className="space-y-0.5">
                        {/* Stage Row */}
                        <button
                          type="button"
                          onClick={() => toggleStage(node.stageKey)}
                          className="w-full flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 rounded-[3px] hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            {isStageOpen ? (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            )}
                            <span className="font-bold text-slate-800 dark:text-slate-100">
                              {node.label}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              [{node.stageKey}]
                            </span>
                            <StatusBadge status={stageStatus} />
                            {node.live?.scopeKey && (
                              <span className="text-[10px] font-mono text-slate-500">
                                {node.live.scopeKey}
                              </span>
                            )}
                            {node.live?.currentBranchCode != null && (
                              <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                                Branch {node.live.currentBranchCode}
                                {node.live.attempt > 1 ? ` (try #${node.live.attempt})` : ""}
                              </span>
                            )}
                            {openStageBranches.length > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[9px] font-bold">
                                {openStageBranches.length} branch issue(s)
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                            {node.health && (
                              <span>
                                SLA {node.health.successRatePct}% · avg{" "}
                                {fmtDuration(node.health.avgDurationMs)}
                              </span>
                            )}
                            {node.live?.totalBranches ? (
                              <span>
                                {node.live.processedBranches}/{node.live.totalBranches} branches
                              </span>
                            ) : null}
                          </div>
                        </button>

                        {/* Level 2: Runs & Branch Issues under Stage */}
                        {isStageOpen && (
                          <div className="ml-4 pl-3 border-l border-slate-200 dark:border-slate-700/80 space-y-1 py-0.5">
                            {node.live?.lastError && (
                              <div className="px-2 py-1 rounded bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{node.live.lastError}</span>
                              </div>
                            )}

                            {/* Direct Branch Issues Folder */}
                            {node.branches.length > 0 && (
                              <div className="space-y-0.5">
                                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                  <GitBranch className="w-3 h-3" />
                                  Branch Status ({node.branches.length})
                                </div>
                                <div className="ml-3 pl-3 border-l border-slate-200 dark:border-slate-700/80 space-y-0.5">
                                  {node.branches.slice(0, 50).map((b) => (
                                    <div
                                      key={b.id}
                                      className="px-2 py-1 rounded hover:bg-slate-50 dark:hover:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                    >
                                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                        <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                                          Branch {b.branch_code}
                                        </span>
                                        {b.branch_name && (
                                          <span className="text-slate-500">({b.branch_name})</span>
                                        )}
                                        <span className="text-[10px] font-mono text-slate-400">
                                          {b.scope_key}
                                        </span>
                                        <StatusBadge status={b.status} />
                                        <span className="text-[10px] font-mono text-slate-400">
                                          attempts: {b.attempt_count}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                                        {b.last_error && (
                                          <span
                                            className="text-rose-600 dark:text-rose-400 max-w-md truncate"
                                            title={b.last_error}
                                          >
                                            {b.last_error}
                                          </span>
                                        )}
                                        <span>{fmtTime(b.updated_at)}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Run History Nodes */}
                            {node.runs.length === 0 ? (
                              <div className="px-2 py-1 text-[11px] text-slate-400">
                                No run history for this stage yet.
                              </div>
                            ) : (
                              node.runs.map((r) => {
                                const isRunOpen = expandedRuns.has(r.run_id);
                                return (
                                  <div key={r.run_id} className="space-y-0.5">
                                    <button
                                      type="button"
                                      onClick={() => toggleRun(r.run_id)}
                                      className="w-full flex flex-wrap items-center justify-between gap-2 px-2 py-1 rounded hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left cursor-pointer text-[11px]"
                                    >
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        {isRunOpen ? (
                                          <ChevronDown className="w-3 h-3 text-slate-400" />
                                        ) : (
                                          <ChevronRight className="w-3 h-3 text-slate-400" />
                                        )}
                                        <Clock className="w-3 h-3 text-slate-400" />
                                        <span className="font-mono text-slate-700 dark:text-slate-200">
                                          {fmtTime(r.started_at)}
                                        </span>
                                        <span className="text-[9px] font-mono px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                          {r.trigger_type}
                                        </span>
                                        {r.scope_key && (
                                          <span className="font-mono text-slate-500">
                                            {r.scope_key}
                                          </span>
                                        )}
                                        <StatusBadge status={r.status} />
                                      </div>

                                      <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                                        <span>{r.rows_saved.toLocaleString()} rows</span>
                                        {r.retry_count > 0 && (
                                          <span className="text-amber-500">
                                            {r.retry_count} retries
                                          </span>
                                        )}
                                        <span>{fmtDuration(r.duration_ms)}</span>
                                      </div>
                                    </button>

                                    {isRunOpen && (
                                      <div className="ml-6 pl-3 border-l border-slate-200 dark:border-slate-700/80 px-2 py-1 text-[10px] font-mono text-slate-500 space-y-0.5">
                                        <div>run_id: {r.run_id}</div>
                                        {r.cycle_id && <div>cycle_id: {r.cycle_id}</div>}
                                        {r.branches_total > 0 && (
                                          <div>
                                            branches: {r.branches_processed}/{r.branches_total}
                                          </div>
                                        )}
                                        {r.error_message && (
                                          <div className="text-rose-600 dark:text-rose-400">
                                            error: {r.error_message}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
