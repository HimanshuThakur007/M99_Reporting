import sql from "mssql";
import { getInternalMssqlPool } from "../database/prisma";

/**
 * Shared database helpers for sync jobs:
 * - Async mutex to serialize concurrent worker writes to the same table (prevents SQL 1205 deadlocks)
 * - Automatic retry on SQL Server deadlocks (1205), lock timeouts (1222), and transient socket errors
 * - Batched multi-row SQL Server INSERT builder and native `mssql` bulk() loader
 */

export interface AsyncMutex {
  runExclusive<T>(fn: () => Promise<T>): Promise<T>;
}

/**
 * Creates a FIFO async mutex to ensure only one database write transaction
 * executes at a time on a shared target table.
 */
export function createAsyncMutex(): AsyncMutex {
  let queue: Promise<void> = Promise.resolve();

  return {
    async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
      let release!: () => void;
      const next = new Promise<void>((resolve) => {
        release = resolve;
      });
      const prev = queue;
      queue = queue.then(() => next);
      await prev;
      try {
        return await fn();
      } finally {
        release();
      }
    },
  };
}

/**
 * Returns true if the error is a SQL Server deadlock (1205), lock timeout (1222),
 * or transient connection/socket drop that is safe to retry.
 */
export function isRetryableDbError(err: any): boolean {
  if (!err) return false;

  const code = String(err?.code || err?.cause?.code || "").toUpperCase();
  const number = Number(err?.number ?? err?.cause?.number ?? NaN);
  const msg = String(err?.message || err?.cause?.message || "").toLowerCase();

  if (number === 1205 || number === 1222) return true;
  if (code === "P2028") return true;
  if (
    ["ESOCKET", "ECONNRESET", "ETIMEDOUT", "EPIPE", "ECONNABORTED"].includes(code)
  ) {
    return true;
  }

  return (
    msg.includes("deadlocked on lock resources") ||
    msg.includes("deadlock victim") ||
    msg.includes("rerun the transaction") ||
    msg.includes("lock request time out") ||
    msg.includes("connection is closed") ||
    msg.includes("connection lost") ||
    msg.includes("transaction api error") ||
    msg.includes("commit cannot be executed") ||
    msg.includes("transaction already closed") ||
    msg.includes("unable to start a transaction")
  );
}

export interface DbRetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
}

/**
 * Executes a database operation and retries automatically on SQL Server deadlocks
 * or transient lock/connection failures using jittered exponential backoff.
 */
export async function withDbRetry<T>(
  fn: () => Promise<T>,
  label: string,
  options: DbRetryOptions = {}
): Promise<T> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 4);
  const baseDelayMs = Math.max(50, options.baseDelayMs ?? 500);

  let lastErr: any;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      if (attempt >= maxAttempts || !isRetryableDbError(err)) {
        throw err;
      }

      const jitter = Math.floor(Math.random() * 350);
      const delayMs = baseDelayMs * Math.pow(2, attempt - 1) + jitter;
      console.warn(
        `[DbRetry] ${label} hit retryable DB error (attempt ${attempt}/${maxAttempts}): ${err?.message || err}. Retrying in ${delayMs}ms...`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastErr;
}

export function toFiniteNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

export function escapeSqlLiteral(val: unknown): string {
  return String(val ?? "").replace(/'/g, "''");
}

export interface BuildSqlInsertBatchesOptions<T> {
  table: string;
  columns: string[];
  rows: T[];
  formatRow: (row: T) => string;
  chunkSize?: number; // SQL Server hard limit per INSERT VALUES is 1000
  statementsPerBatch?: number;
}

/**
 * Builds SQL Server INSERT statements (up to 1,000 rows per VALUES clause) and
 * groups multiple statements into each batch string to minimize round-trips.
 */
export function buildSqlInsertBatches<T>(
  options: BuildSqlInsertBatchesOptions<T>
): string[] {
  const {
    table,
    columns,
    rows,
    formatRow,
    chunkSize = 1000,
    statementsPerBatch = 5,
  } = options;

  if (rows.length === 0) return [];

  const safeChunkSize = Math.min(1000, Math.max(1, chunkSize));
  const safeStatementsPerBatch = Math.max(1, statementsPerBatch);
  const columnList = columns.join(", ");
  const insertStatements: string[] = [];

  for (let i = 0; i < rows.length; i += safeChunkSize) {
    const slice = rows.slice(i, i + safeChunkSize);
    const valuesSql = slice.map(formatRow).join(",\n");
    insertStatements.push(
      `INSERT INTO ${table} (${columnList}) VALUES\n${valuesSql};`
    );
  }

  const batches: string[] = [];
  for (let i = 0; i < insertStatements.length; i += safeStatementsPerBatch) {
    batches.push(
      insertStatements.slice(i, i + safeStatementsPerBatch).join("\n")
    );
  }
  return batches;
}

export interface BulkColumnDef {
  name: string;
  type: sql.ISqlType | (() => sql.ISqlType);
  nullable?: boolean;
}

export interface BulkReplaceTableOptions<T> {
  table: string;
  deleteWhere: string;
  columns: BulkColumnDef[];
  rows: T[];
  mapRow: (row: T, now: Date) => any[];
  bulkChunkSize?: number;
}

/**
 * Parses a YYYY-MM-DD string into a UTC midnight Date for `sql.Date` columns
 * without local-timezone date shifting.
 */
export function parseUtcDateOnly(dateStr: string): Date {
  const clean = String(dateStr || "").split("T")[0].trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) {
    return new Date();
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

/**
 * Replaces matching rows in an internal SQL Server table inside a single transaction
 * using chunked `DELETE TOP (10000)` followed by native `mssql` `request.bulk()`.
 */
export async function bulkReplaceTableRows<T>(
  options: BulkReplaceTableOptions<T>
): Promise<void> {
  const {
    table,
    deleteWhere,
    columns,
    rows,
    mapRow,
    bulkChunkSize = 50000,
  } = options;

  const pool = await getInternalMssqlPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();

  try {
    const deleteReq = new sql.Request(transaction);
    await deleteReq.query(`
      DECLARE @deleted INT = 1;
      WHILE @deleted > 0
      BEGIN
        DELETE TOP (10000) FROM ${table} WHERE ${deleteWhere};
        SET @deleted = @@ROWCOUNT;
      END
    `);

    if (rows.length > 0) {
      const now = new Date();
      const safeChunkSize = Math.max(1000, bulkChunkSize);

      for (let i = 0; i < rows.length; i += safeChunkSize) {
        const slice = rows.slice(i, i + safeChunkSize);
        const bulkTable = new sql.Table(table);
        bulkTable.create = false;

        for (const col of columns) {
          const resolvedType = typeof col.type === "function" ? col.type() : col.type;
          bulkTable.columns.add(col.name, resolvedType, {
            nullable: col.nullable ?? false,
          });
        }

        for (const row of slice) {
          bulkTable.rows.add(...mapRow(row, now));
        }

        const bulkReq = new sql.Request(transaction);
        await bulkReq.bulk(bulkTable);
      }
    }

    await transaction.commit();
  } catch (err) {
    try {
      await transaction.rollback();
    } catch {
      // ignore rollback errors if transaction already aborted
    }
    throw err;
  }
}
