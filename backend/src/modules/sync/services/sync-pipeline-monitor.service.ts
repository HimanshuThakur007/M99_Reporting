import crypto from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { withDbRetry } from "../../../utils/syncDbHelpers";
import { getLockedSyncKeys } from "./sync-checkpoint.service";

export type PipelineStageStatus =
  | "IDLE"
  | "RUNNING"
  | "RETRYING"
  | "STUCK"
  | "COMPLETED"
  | "FAILED";

export type TriggerType = "SCHEDULER" | "MANUAL";
export type BranchSyncStatus = "RETRYING" | "FAILED" | "SYNCED";

export interface LiveStageState {
  runId: string | null;
  cycleId: string | null;
  triggerType: TriggerType;
  stageKey: string;
  label: string;
  status: PipelineStageStatus;
  scopeKey: string | null;
  currentBranchCode: number | null;
  currentBranchName: string | null;
  processedBranches: number;
  totalBranches: number;
  rowsSaved: number;
  attempt: number;
  lastError: string | null;
  startedAt: string | null;
  heartbeatAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
}

export interface PipelineRunSnapshot {
  isPipelineRunning: boolean;
  currentCycleId: string | null;
  pipelineStartedAt: string | null;
  pipelineLastFinishedAt: string | null;
  pipelineLastDurationMs: number | null;
  currentStageKey: string | null;
  activeLocks: string[];
  stages: LiveStageState[];
  stuckStages: Array<LiveStageState & { idleSeconds: number; stuckReason: string }>;
}

const STUCK_THRESHOLD_MS = 3 * 60 * 1000; // 3 minutes without heartbeat = STUCK
const STALE_SLA_HOURS = 26; // Daily datasets older than 26h are flagged STALE

let tablesEnsured = false;
let orphanedChecked = false;

const liveStages = new Map<string, LiveStageState>();
let isPipelineRunning = false;
let currentCycleId: string | null = null;
let pipelineStartedAt: string | null = null;
let pipelineLastFinishedAt: string | null = null;
let pipelineLastDurationMs: number | null = null;
let currentStageKey: string | null = null;

function esc(val: unknown): string {
  return String(val ?? "").replace(/'/g, "''");
}

export async function ensurePipelineMonitorTables(): Promise<void> {
  if (tablesEnsured) return;
  try {
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'sync_pipeline_runs')
      BEGIN
        CREATE TABLE sync_pipeline_runs (
          id INT IDENTITY(1,1) PRIMARY KEY,
          stage_key NVARCHAR(100) NOT NULL,
          stage_label NVARCHAR(150) NOT NULL,
          scope_key NVARCHAR(100) NULL,
          status NVARCHAR(30) NOT NULL,
          current_branch_code INT NULL,
          current_branch_name NVARCHAR(200) NULL,
          processed_branches INT NOT NULL DEFAULT 0,
          total_branches INT NOT NULL DEFAULT 0,
          attempt INT NOT NULL DEFAULT 1,
          error_message NVARCHAR(MAX) NULL,
          started_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          heartbeat_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          finished_at DATETIME2 NULL,
          duration_ms INT NULL
        );
        CREATE UNIQUE INDEX idx_spr_stage_key ON sync_pipeline_runs (stage_key);
      END

      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'sync_run_history')
      BEGIN
        CREATE TABLE sync_run_history (
          id INT IDENTITY(1,1) PRIMARY KEY,
          run_id NVARCHAR(64) NOT NULL,
          cycle_id NVARCHAR(64) NULL,
          trigger_type NVARCHAR(20) NOT NULL DEFAULT 'SCHEDULER',
          stage_key NVARCHAR(100) NOT NULL,
          stage_label NVARCHAR(150) NOT NULL,
          scope_key NVARCHAR(100) NULL,
          status NVARCHAR(30) NOT NULL,
          rows_saved INT NOT NULL DEFAULT 0,
          branches_total INT NOT NULL DEFAULT 0,
          branches_processed INT NOT NULL DEFAULT 0,
          retry_count INT NOT NULL DEFAULT 0,
          error_message NVARCHAR(MAX) NULL,
          started_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          finished_at DATETIME2 NULL,
          duration_ms INT NULL
        );
        CREATE UNIQUE INDEX idx_srh_run_id ON sync_run_history (run_id);
        CREATE INDEX idx_srh_stage_started ON sync_run_history (stage_key, started_at DESC);
        CREATE INDEX idx_srh_status ON sync_run_history (status, started_at DESC);
      END

      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'sync_branch_status')
      BEGIN
        CREATE TABLE sync_branch_status (
          id INT IDENTITY(1,1) PRIMARY KEY,
          sync_key NVARCHAR(100) NOT NULL,
          scope_key NVARCHAR(100) NOT NULL,
          branch_code INT NOT NULL,
          branch_name NVARCHAR(200) NULL,
          status NVARCHAR(30) NOT NULL,
          attempt_count INT NOT NULL DEFAULT 1,
          rows_saved INT NOT NULL DEFAULT 0,
          last_error NVARCHAR(MAX) NULL,
          last_attempt_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          resolved_at DATETIME2 NULL,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_sbs_unique ON sync_branch_status (sync_key, scope_key, branch_code);
        CREATE INDEX idx_sbs_status ON sync_branch_status (status, sync_key, scope_key);
      END
    `);

    if (!orphanedChecked) {
      orphanedChecked = true;
      await prisma.$executeRawUnsafe(`
        UPDATE sync_run_history
        SET status = 'ABORTED',
            error_message = COALESCE(error_message, 'Process restarted while run was in progress'),
            finished_at = CURRENT_TIMESTAMP
        WHERE status = 'RUNNING';
        UPDATE sync_pipeline_runs
        SET status = 'FAILED',
            error_message = COALESCE(error_message, 'Process restarted while stage was running'),
            finished_at = CURRENT_TIMESTAMP
        WHERE status IN ('RUNNING', 'RETRYING');
      `).catch(() => {});
    }

    tablesEnsured = true;
  } catch (err: any) {
    console.warn(`[PipelineMonitor] Table init warning: ${err?.message}`);
  }
}

async function persistStageState(state: LiveStageState): Promise<void> {
  try {
    await ensurePipelineMonitorTables();
    const sk = esc(state.stageKey);
    const lbl = esc(state.label);
    const scope = state.scopeKey ? `'${esc(state.scopeKey)}'` : "NULL";
    const status = esc(state.status);
    const bCode = state.currentBranchCode != null ? Number(state.currentBranchCode) : "NULL";
    const bName = state.currentBranchName ? `'${esc(state.currentBranchName)}'` : "NULL";
    const errSql = state.lastError ? `'${esc(state.lastError.slice(0, 2000))}'` : "NULL";
    const finishedSql = state.finishedAt ? `'${esc(state.finishedAt)}'` : "NULL";
    const durationSql = state.durationMs != null ? Number(state.durationMs) : "NULL";

    await withDbRetry(
      () =>
        prisma.$executeRawUnsafe(`
          MERGE sync_pipeline_runs AS target
          USING (SELECT '${sk}' AS stage_key) AS src
          ON target.stage_key = src.stage_key
          WHEN MATCHED THEN
            UPDATE SET
              stage_label = '${lbl}',
              scope_key = ${scope},
              status = '${status}',
              current_branch_code = ${bCode},
              current_branch_name = ${bName},
              processed_branches = ${Number(state.processedBranches) || 0},
              total_branches = ${Number(state.totalBranches) || 0},
              attempt = ${Number(state.attempt) || 1},
              error_message = ${errSql},
              heartbeat_at = CURRENT_TIMESTAMP,
              finished_at = ${finishedSql},
              duration_ms = ${durationSql}
          WHEN NOT MATCHED THEN
            INSERT (
              stage_key, stage_label, scope_key, status,
              current_branch_code, current_branch_name, processed_branches, total_branches,
              attempt, error_message, started_at, heartbeat_at, finished_at, duration_ms
            ) VALUES (
              '${sk}', '${lbl}', ${scope}, '${status}',
              ${bCode}, ${bName}, ${Number(state.processedBranches) || 0}, ${Number(state.totalBranches) || 0},
              ${Number(state.attempt) || 1}, ${errSql}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ${finishedSql}, ${durationSql}
            );
        `),
      `[PipelineMonitor] persistStage(${state.stageKey})`
    );
  } catch (err: any) {
    console.warn(`[PipelineMonitor] Persist stage notice: ${err?.message}`);
  }
}

async function persistRunHistory(state: LiveStageState): Promise<void> {
  if (!state.runId) return;
  try {
    await ensurePipelineMonitorTables();
    const runId = esc(state.runId);
    const cycleId = state.cycleId ? `'${esc(state.cycleId)}'` : "NULL";
    const trig = esc(state.triggerType);
    const sk = esc(state.stageKey);
    const lbl = esc(state.label);
    const scope = state.scopeKey ? `'${esc(state.scopeKey)}'` : "NULL";
    const status = esc(state.status);
    const errSql = state.lastError ? `'${esc(state.lastError.slice(0, 2000))}'` : "NULL";
    const finishedSql = state.finishedAt ? `'${esc(state.finishedAt)}'` : "NULL";
    const durationSql = state.durationMs != null ? Number(state.durationMs) : "NULL";
    const retryCount = Math.max(0, (Number(state.attempt) || 1) - 1);

    await withDbRetry(
      () =>
        prisma.$executeRawUnsafe(`
          MERGE sync_run_history AS target
          USING (SELECT '${runId}' AS run_id) AS src
          ON target.run_id = src.run_id
          WHEN MATCHED THEN
            UPDATE SET
              scope_key = COALESCE(${scope}, target.scope_key),
              status = '${status}',
              rows_saved = ${Number(state.rowsSaved) || 0},
              branches_total = ${Number(state.totalBranches) || 0},
              branches_processed = ${Number(state.processedBranches) || 0},
              retry_count = ${retryCount},
              error_message = ${errSql},
              finished_at = ${finishedSql},
              duration_ms = ${durationSql}
          WHEN NOT MATCHED THEN
            INSERT (
              run_id, cycle_id, trigger_type, stage_key, stage_label, scope_key, status,
              rows_saved, branches_total, branches_processed, retry_count, error_message,
              started_at, finished_at, duration_ms
            ) VALUES (
              '${runId}', ${cycleId}, '${trig}', '${sk}', '${lbl}', ${scope}, '${status}',
              ${Number(state.rowsSaved) || 0}, ${Number(state.totalBranches) || 0},
              ${Number(state.processedBranches) || 0}, ${retryCount}, ${errSql},
              CURRENT_TIMESTAMP, ${finishedSql}, ${durationSql}
            );
        `),
      `[PipelineMonitor] persistHistory(${state.stageKey}:${state.runId})`
    );
  } catch (err: any) {
    console.warn(`[PipelineMonitor] Persist history notice: ${err?.message}`);
  }
}

export function markPipelineCycleStarted(): string {
  isPipelineRunning = true;
  currentCycleId = crypto.randomUUID();
  pipelineStartedAt = new Date().toISOString();
  return currentCycleId;
}

export function markPipelineCycleFinished(durationMs: number): void {
  isPipelineRunning = false;
  currentStageKey = null;
  currentCycleId = null;
  pipelineLastFinishedAt = new Date().toISOString();
  pipelineLastDurationMs = durationMs;
}

export async function recordStageStart(
  stageKey: string,
  label: string,
  scopeKey: string | null = null,
  totalBranches = 0,
  triggerType: TriggerType = "SCHEDULER"
): Promise<string> {
  const nowIso = new Date().toISOString();
  const runId = crypto.randomUUID();
  currentStageKey = stageKey;
  const state: LiveStageState = {
    runId,
    cycleId: triggerType === "SCHEDULER" ? currentCycleId : null,
    triggerType,
    stageKey,
    label,
    status: "RUNNING",
    scopeKey,
    currentBranchCode: null,
    currentBranchName: null,
    processedBranches: 0,
    totalBranches,
    rowsSaved: 0,
    attempt: 1,
    lastError: null,
    startedAt: nowIso,
    heartbeatAt: nowIso,
    finishedAt: null,
    durationMs: null,
  };
  liveStages.set(stageKey, state);
  await Promise.all([persistStageState(state), persistRunHistory(state)]);
  return runId;
}

export function recordStageHeartbeat(
  stageKey: string,
  patch: Partial<
    Pick<
      LiveStageState,
      | "status"
      | "scopeKey"
      | "currentBranchCode"
      | "currentBranchName"
      | "processedBranches"
      | "totalBranches"
      | "rowsSaved"
      | "attempt"
      | "lastError"
    >
  >
): void {
  const existing = liveStages.get(stageKey);
  if (!existing) return;
  const updated: LiveStageState = {
    ...existing,
    ...patch,
    heartbeatAt: new Date().toISOString(),
  };
  liveStages.set(stageKey, updated);
}

export async function recordStageFinish(
  stageKey: string,
  success: boolean,
  errorMessage: string | null = null,
  extra?: { rowsSaved?: number; scopeKey?: string | null }
): Promise<void> {
  const existing = liveStages.get(stageKey);
  const now = new Date();
  const nowIso = now.toISOString();
  const durationMs = existing?.startedAt
    ? Math.max(0, now.getTime() - new Date(existing.startedAt).getTime())
    : null;

  const finalState: LiveStageState = {
    runId: existing?.runId ?? crypto.randomUUID(),
    cycleId: existing?.cycleId ?? null,
    triggerType: existing?.triggerType ?? "SCHEDULER",
    stageKey,
    label: existing?.label || stageKey,
    status: success ? "COMPLETED" : "FAILED",
    scopeKey: extra?.scopeKey !== undefined ? extra.scopeKey : (existing?.scopeKey ?? null),
    currentBranchCode: success ? null : existing?.currentBranchCode ?? null,
    currentBranchName: success ? null : existing?.currentBranchName ?? null,
    processedBranches: existing?.processedBranches ?? 0,
    totalBranches: existing?.totalBranches ?? 0,
    rowsSaved: extra?.rowsSaved ?? existing?.rowsSaved ?? 0,
    attempt: existing?.attempt ?? 1,
    lastError: success ? null : errorMessage || existing?.lastError || "Stage did not complete",
    startedAt: existing?.startedAt ?? nowIso,
    heartbeatAt: nowIso,
    finishedAt: nowIso,
    durationMs,
  };
  liveStages.set(stageKey, finalState);
  if (currentStageKey === stageKey) {
    currentStageKey = null;
  }
  await Promise.all([persistStageState(finalState), persistRunHistory(finalState)]);
}

export async function recordBranchSyncStatus(params: {
  syncKey: string;
  scopeKey: string;
  branchCode: number;
  branchName?: string | null;
  status: BranchSyncStatus;
  attemptCount: number;
  rowsSaved?: number;
  errorMessage?: string | null;
}): Promise<void> {
  const {
    syncKey,
    scopeKey,
    branchCode,
    branchName = null,
    status,
    attemptCount,
    rowsSaved = 0,
    errorMessage = null,
  } = params;

  try {
    await ensurePipelineMonitorTables();
    const sk = esc(syncKey);
    const sc = esc(scopeKey);
    const bc = Number(branchCode);
    const bn = branchName ? `'${esc(branchName)}'` : "NULL";
    const st = esc(status);
    const errSql = errorMessage ? `'${esc(String(errorMessage).slice(0, 2000))}'` : "NULL";
    const resolvedSql = status === "SYNCED" ? "CURRENT_TIMESTAMP" : "NULL";

    await withDbRetry(
      () =>
        prisma.$executeRawUnsafe(`
          MERGE sync_branch_status AS target
          USING (SELECT '${sk}' AS sync_key, '${sc}' AS scope_key, ${bc} AS branch_code) AS src
          ON target.sync_key = src.sync_key
            AND target.scope_key = src.scope_key
            AND target.branch_code = src.branch_code
          WHEN MATCHED THEN
            UPDATE SET
              branch_name = COALESCE(${bn}, target.branch_name),
              status = '${st}',
              attempt_count = ${Number(attemptCount) || 1},
              rows_saved = ${Number(rowsSaved) || 0},
              last_error = ${errSql},
              last_attempt_at = CURRENT_TIMESTAMP,
              resolved_at = ${resolvedSql},
              updated_at = CURRENT_TIMESTAMP
          WHEN NOT MATCHED THEN
            INSERT (
              sync_key, scope_key, branch_code, branch_name, status,
              attempt_count, rows_saved, last_error, last_attempt_at, resolved_at, updated_at
            ) VALUES (
              '${sk}', '${sc}', ${bc}, ${bn}, '${st}',
              ${Number(attemptCount) || 1}, ${Number(rowsSaved) || 0}, ${errSql},
              CURRENT_TIMESTAMP, ${resolvedSql}, CURRENT_TIMESTAMP
            );
        `),
      `[PipelineMonitor] branchStatus(${syncKey}:${scopeKey}:${branchCode})`
    );
  } catch (err: any) {
    console.warn(`[PipelineMonitor] Branch status notice: ${err?.message}`);
  }
}

export async function getPipelineSnapshot(): Promise<{
  pipeline: PipelineRunSnapshot;
  problematicBranches: any[];
  failedCheckpoints: any[];
  recentRuns: any[];
}> {
  await ensurePipelineMonitorTables();

  const [dbStages, problematicBranches, failedCheckpoints, recentRuns] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(`
      SELECT * FROM sync_pipeline_runs WITH (NOLOCK) ORDER BY heartbeat_at DESC;
    `).catch(() => []),
    prisma.$queryRawUnsafe<any[]>(`
      SELECT TOP 500 *
      FROM sync_branch_status WITH (NOLOCK)
      WHERE status IN ('RETRYING', 'FAILED')
      ORDER BY updated_at DESC;
    `).catch(() => []),
    prisma.$queryRawUnsafe<any[]>(`
      SELECT TOP 200 dataset_key, scope_key, status, rows_count, error_message, started_at, updated_at
      FROM sync_checkpoints WITH (NOLOCK)
      WHERE status IN ('FAILED', 'IN_PROGRESS')
      ORDER BY updated_at DESC;
    `).catch(() => []),
    prisma.$queryRawUnsafe<any[]>(`
      SELECT TOP 30 *
      FROM sync_run_history WITH (NOLOCK)
      ORDER BY started_at DESC;
    `).catch(() => []),
  ]);

  const nowMs = Date.now();
  const mergedMap = new Map<string, LiveStageState>();

  for (const r of dbStages) {
    mergedMap.set(String(r.stage_key), {
      runId: null,
      cycleId: null,
      triggerType: "SCHEDULER",
      stageKey: String(r.stage_key),
      label: String(r.stage_label || r.stage_key),
      status: String(r.status || "IDLE") as PipelineStageStatus,
      scopeKey: r.scope_key ? String(r.scope_key) : null,
      currentBranchCode: r.current_branch_code != null ? Number(r.current_branch_code) : null,
      currentBranchName: r.current_branch_name ? String(r.current_branch_name) : null,
      processedBranches: Number(r.processed_branches || 0),
      totalBranches: Number(r.total_branches || 0),
      rowsSaved: 0,
      attempt: Number(r.attempt || 1),
      lastError: r.error_message ? String(r.error_message) : null,
      startedAt: r.started_at ? new Date(r.started_at).toISOString() : null,
      heartbeatAt: r.heartbeat_at ? new Date(r.heartbeat_at).toISOString() : null,
      finishedAt: r.finished_at ? new Date(r.finished_at).toISOString() : null,
      durationMs: r.duration_ms != null ? Number(r.duration_ms) : null,
    });
  }

  for (const [key, val] of liveStages.entries()) {
    mergedMap.set(key, { ...val });
  }

  const stages = Array.from(mergedMap.values());
  const stuckStages: Array<LiveStageState & { idleSeconds: number; stuckReason: string }> = [];

  for (const s of stages) {
    if (s.status === "RUNNING" || s.status === "RETRYING") {
      const hbMs = s.heartbeatAt ? new Date(s.heartbeatAt).getTime() : 0;
      const idleMs = hbMs > 0 ? Math.max(0, nowMs - hbMs) : 0;
      if (s.status === "RETRYING" || idleMs >= STUCK_THRESHOLD_MS) {
        if (idleMs >= STUCK_THRESHOLD_MS) {
          s.status = "STUCK";
        }
        stuckStages.push({
          ...s,
          idleSeconds: Math.round(idleMs / 1000),
          stuckReason:
            s.status === "RETRYING"
              ? `Retrying branch ${s.currentBranchCode ?? ""} (attempt ${s.attempt}): ${s.lastError || "transient error"}`
              : `No heartbeat for ${Math.round(idleMs / 1000)}s`,
        });
      }
    }
  }

  return {
    pipeline: {
      isPipelineRunning,
      currentCycleId,
      pipelineStartedAt,
      pipelineLastFinishedAt,
      pipelineLastDurationMs,
      currentStageKey,
      activeLocks: getLockedSyncKeys(),
      stages,
      stuckStages,
    },
    problematicBranches,
    failedCheckpoints,
    recentRuns,
  };
}

export async function getRunHistory(filters: {
  stageKey?: string;
  status?: string;
  triggerType?: string;
  limit?: number;
}) {
  await ensurePipelineMonitorTables();
  const conds: Prisma.Sql[] = [Prisma.sql`1=1`];
  if (filters.stageKey) conds.push(Prisma.sql`stage_key = ${filters.stageKey}`);
  if (filters.status) conds.push(Prisma.sql`status = ${filters.status.toUpperCase()}`);
  if (filters.triggerType) conds.push(Prisma.sql`trigger_type = ${filters.triggerType.toUpperCase()}`);

  const limit = Math.min(500, Math.max(1, Number(filters.limit || 50)));

  return prisma.$queryRaw<any[]>(Prisma.sql`
    SELECT TOP (${limit}) *
    FROM sync_run_history WITH (NOLOCK)
    WHERE ${Prisma.join(conds, " AND ")}
    ORDER BY started_at DESC;
  `);
}

export async function getPipelineHealth() {
  await ensurePipelineMonitorTables();
  const [historyStats, openBranches, snapshot] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(`
      WITH Ranked AS (
        SELECT
          stage_key,
          stage_label,
          status,
          duration_ms,
          retry_count,
          error_message,
          started_at,
          finished_at,
          ROW_NUMBER() OVER (PARTITION BY stage_key ORDER BY started_at DESC) AS rn
        FROM sync_run_history WITH (NOLOCK)
      )
      SELECT
        stage_key,
        MAX(stage_label) AS stage_label,
        COUNT(*) AS total_runs,
        SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_runs,
        SUM(CASE WHEN status IN ('FAILED', 'ABORTED') THEN 1 ELSE 0 END) AS failed_runs,
        SUM(ISNULL(retry_count, 0)) AS total_retries,
        AVG(CASE WHEN status = 'COMPLETED' AND duration_ms IS NOT NULL THEN CAST(duration_ms AS FLOAT) END) AS avg_duration_ms,
        MAX(CASE WHEN status = 'COMPLETED' THEN finished_at END) AS last_success_at,
        MAX(CASE WHEN rn = 1 THEN status END) AS latest_status,
        MAX(CASE WHEN rn = 1 THEN error_message END) AS latest_error
      FROM Ranked
      WHERE rn <= 30
      GROUP BY stage_key
      ORDER BY stage_key;
    `).catch(() => []),
    prisma.$queryRawUnsafe<any[]>(`
      SELECT sync_key, COUNT(*) AS open_issues
      FROM sync_branch_status WITH (NOLOCK)
      WHERE status IN ('RETRYING', 'FAILED')
      GROUP BY sync_key;
    `).catch(() => []),
    getPipelineSnapshot(),
  ]);

  const branchIssueMap = new Map<string, number>();
  for (const b of openBranches) {
    branchIssueMap.set(String(b.sync_key), Number(b.open_issues || 0));
  }

  const liveMap = new Map(snapshot.pipeline.stages.map((s) => [s.stageKey, s]));
  const nowMs = Date.now();

  const datasets = historyStats.map((r) => {
    const key = String(r.stage_key);
    const live = liveMap.get(key);
    const total = Number(r.total_runs || 0);
    const completed = Number(r.completed_runs || 0);
    const lastSuccessAt = r.last_success_at ? new Date(r.last_success_at).toISOString() : null;
    const hoursSinceLastSuccess = lastSuccessAt
      ? Math.round(((nowMs - new Date(lastSuccessAt).getTime()) / 3600000) * 10) / 10
      : null;

    let healthStatus = "HEALTHY";
    if (live?.status === "STUCK") healthStatus = "STUCK";
    else if (live?.status === "RETRYING") healthStatus = "RETRYING";
    else if (live?.status === "RUNNING") healthStatus = "RUNNING";
    else if (r.latest_status === "FAILED" || r.latest_status === "ABORTED") healthStatus = "DEGRADED";
    else if (hoursSinceLastSuccess == null) healthStatus = "NEVER_RUN";
    else if (hoursSinceLastSuccess > STALE_SLA_HOURS) healthStatus = "STALE";

    return {
      stageKey: key,
      label: String(r.stage_label || key),
      healthStatus,
      latestStatus: live?.status || String(r.latest_status || "IDLE"),
      lastSuccessAt,
      hoursSinceLastSuccess,
      successRatePct: total > 0 ? Math.round((completed / total) * 1000) / 10 : 0,
      totalRunsSampled: total,
      failedRunsSampled: Number(r.failed_runs || 0),
      totalRetries: Number(r.total_retries || 0),
      avgDurationMs: r.avg_duration_ms != null ? Math.round(Number(r.avg_duration_ms)) : null,
      openBranchIssues: branchIssueMap.get(key) || 0,
      latestError: r.latest_error ? String(r.latest_error) : null,
    };
  });

  const overallHealth = datasets.some((d) => d.healthStatus === "STUCK")
    ? "CRITICAL"
    : datasets.some((d) => d.healthStatus === "DEGRADED" || d.healthStatus === "STALE")
      ? "DEGRADED"
      : "HEALTHY";

  return {
    overallHealth,
    isPipelineRunning: snapshot.pipeline.isPipelineRunning,
    stuckCount: snapshot.pipeline.stuckStages.length,
    openBranchIssuesCount: snapshot.problematicBranches.length,
    datasets,
  };
}

export async function getBranchSyncIssues(filters: {
  syncKey?: string;
  scopeKey?: string;
  status?: string;
  limit?: number;
}) {
  await ensurePipelineMonitorTables();
  const conds: Prisma.Sql[] = [Prisma.sql`1=1`];
  if (filters.syncKey) conds.push(Prisma.sql`sync_key = ${filters.syncKey}`);
  if (filters.scopeKey) conds.push(Prisma.sql`scope_key = ${filters.scopeKey}`);
  if (filters.status) conds.push(Prisma.sql`status = ${filters.status.toUpperCase()}`);

  const limit = Math.min(2000, Math.max(1, Number(filters.limit || 200)));

  return prisma.$queryRaw<any[]>(Prisma.sql`
    SELECT TOP (${limit}) *
    FROM sync_branch_status WITH (NOLOCK)
    WHERE ${Prisma.join(conds, " AND ")}
    ORDER BY updated_at DESC;
  `);
}
