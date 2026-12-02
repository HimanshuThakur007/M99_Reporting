import prisma from "../../../database/prisma";
import { withDbRetry } from "../../../utils/syncDbHelpers";

export type CheckpointStatus = "IN_PROGRESS" | "COMPLETED" | "FAILED";

let checkpointTableEnsured = false;

// Unified in-memory lock shared between scheduler.service.ts and manual syncs
const activeSyncLocks = new Set<string>();

export function tryAcquireSyncLock(key: string): boolean {
  if (activeSyncLocks.has(key)) return false;
  activeSyncLocks.add(key);
  return true;
}

export function releaseSyncLock(key: string): void {
  activeSyncLocks.delete(key);
}

export function isSyncLocked(key: string): boolean {
  return activeSyncLocks.has(key);
}

export function getLockedSyncCount(): number {
  return activeSyncLocks.size;
}

export function getLockedSyncKeys(): string[] {
  return Array.from(activeSyncLocks);
}

function esc(val: string): string {
  return val.replace(/'/g, "''");
}

export async function ensureSyncCheckpointsTable(): Promise<void> {
  if (checkpointTableEnsured) return;
  try {
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'sync_checkpoints')
      BEGIN
        CREATE TABLE sync_checkpoints (
          id INT IDENTITY(1,1) PRIMARY KEY,
          dataset_key NVARCHAR(100) NOT NULL,
          scope_key NVARCHAR(100) NOT NULL,
          status NVARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS',
          rows_count INT NOT NULL DEFAULT 0,
          error_message NVARCHAR(MAX) NULL,
          started_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          completed_at DATETIME2 NULL,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_sync_checkpoints_unique ON sync_checkpoints (dataset_key, scope_key);
        CREATE INDEX idx_sync_checkpoints_status ON sync_checkpoints (dataset_key, status);
      END
    `);
    checkpointTableEnsured = true;
  } catch (err: any) {
    console.warn(`[SyncCheckpoint] Table check warning: ${err?.message}`);
  }
}

export async function markCheckpointInProgress(
  datasetKey: string,
  scopeKey: string
): Promise<void> {
  await ensureSyncCheckpointsTable();
  const dk = esc(datasetKey);
  const sk = esc(scopeKey);
  await withDbRetry(
    () =>
      prisma.$executeRawUnsafe(`
        MERGE sync_checkpoints AS target
        USING (SELECT '${dk}' AS dataset_key, '${sk}' AS scope_key) AS src
        ON target.dataset_key = src.dataset_key AND target.scope_key = src.scope_key
        WHEN MATCHED THEN
          UPDATE SET
            status = 'IN_PROGRESS',
            error_message = NULL,
            started_at = CURRENT_TIMESTAMP,
            completed_at = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHEN NOT MATCHED THEN
          INSERT (dataset_key, scope_key, status, rows_count, started_at, updated_at)
          VALUES ('${dk}', '${sk}', 'IN_PROGRESS', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
      `),
    `[SyncCheckpoint] markInProgress(${datasetKey}:${scopeKey})`
  );
}

export async function markCheckpointCompleted(
  datasetKey: string,
  scopeKey: string,
  rowsCount = 0
): Promise<void> {
  await ensureSyncCheckpointsTable();
  const dk = esc(datasetKey);
  const sk = esc(scopeKey);
  const rc = Number(rowsCount) || 0;
  await withDbRetry(
    () =>
      prisma.$executeRawUnsafe(`
        MERGE sync_checkpoints AS target
        USING (SELECT '${dk}' AS dataset_key, '${sk}' AS scope_key) AS src
        ON target.dataset_key = src.dataset_key AND target.scope_key = src.scope_key
        WHEN MATCHED THEN
          UPDATE SET
            status = 'COMPLETED',
            rows_count = ${rc},
            error_message = NULL,
            completed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHEN NOT MATCHED THEN
          INSERT (dataset_key, scope_key, status, rows_count, started_at, completed_at, updated_at)
          VALUES ('${dk}', '${sk}', 'COMPLETED', ${rc}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
      `),
    `[SyncCheckpoint] markCompleted(${datasetKey}:${scopeKey})`
  );
}

export async function markCheckpointFailed(
  datasetKey: string,
  scopeKey: string,
  errorMessage: string
): Promise<void> {
  try {
    await ensureSyncCheckpointsTable();
    const dk = esc(datasetKey);
    const sk = esc(scopeKey);
    const errEsc = esc(String(errorMessage || "Unknown error").slice(0, 2000));
    await withDbRetry(
      () =>
        prisma.$executeRawUnsafe(`
          MERGE sync_checkpoints AS target
          USING (SELECT '${dk}' AS dataset_key, '${sk}' AS scope_key) AS src
          ON target.dataset_key = src.dataset_key AND target.scope_key = src.scope_key
          WHEN MATCHED THEN
            UPDATE SET
              status = 'FAILED',
              error_message = '${errEsc}',
              updated_at = CURRENT_TIMESTAMP
          WHEN NOT MATCHED THEN
            INSERT (dataset_key, scope_key, status, rows_count, error_message, started_at, updated_at)
            VALUES ('${dk}', '${sk}', 'FAILED', 0, '${errEsc}', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
        `),
      `[SyncCheckpoint] markFailed(${datasetKey}:${scopeKey})`
    );
  } catch (err: any) {
    console.warn(`[SyncCheckpoint] Failed to mark failure: ${err?.message}`);
  }
}

export async function getCompletedScopes(datasetKey: string): Promise<Set<string>> {
  await ensureSyncCheckpointsTable();
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ scope_key: string }>>(`
      SELECT scope_key
      FROM sync_checkpoints
      WHERE dataset_key = '${esc(datasetKey)}' AND status = 'COMPLETED'
    `);
    return new Set(rows.map((r) => String(r.scope_key)));
  } catch {
    return new Set();
  }
}

export async function isScopeCompleted(
  datasetKey: string,
  scopeKey: string
): Promise<boolean> {
  await ensureSyncCheckpointsTable();
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ cnt: number }>>(`
      SELECT COUNT(*) AS cnt
      FROM sync_checkpoints
      WHERE dataset_key = '${esc(datasetKey)}'
        AND scope_key = '${esc(scopeKey)}'
        AND status = 'COMPLETED'
    `);
    return Number(rows?.[0]?.cnt || 0) > 0;
  } catch {
    return false;
  }
}
