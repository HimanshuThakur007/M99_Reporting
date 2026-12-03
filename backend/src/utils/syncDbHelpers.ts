/**
 * Shared database helpers for sync jobs:
 * - Async mutex to serialize concurrent worker writes to the same table (prevents SQL 1205 deadlocks)
 * - Automatic retry on SQL Server deadlocks (1205), lock timeouts (1222), and transient socket errors
 * - Batched multi-row SQL Server INSERT builder (1,000 rows/INSERT, multiple statements/round-trip)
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
