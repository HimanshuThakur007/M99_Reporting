import sql from "mssql";
import { poolManager } from "./pool-manager";
import {
  ExternalDbTarget,
  QueryOptions,
  QueryResult,
  SqlParams,
  SqlParamValue,
} from "./types";

/**
 * Automatically bind parameters to an MSSQL request.
 * Supports auto-inferred JavaScript types or explicit { type, value } objects.
 */
export function bindParameters(request: sql.Request, params?: SqlParams): void {
  if (!params) return;

  for (const [key, rawValue] of Object.entries(params)) {
    if (rawValue === undefined || rawValue === null) {
      request.input(key, sql.NVarChar, null);
      continue;
    }

    // Explicitly typed parameter: { type: sql.ISqlType, value: any }
    if (
      typeof rawValue === "object" &&
      "type" in rawValue &&
      "value" in rawValue
    ) {
      const type =
        typeof rawValue.type === "function" ? rawValue.type() : rawValue.type;
      request.input(key, type, rawValue.value);
      continue;
    }

    // Auto-infer type from value
    if (typeof rawValue === "string") {
      request.input(key, sql.NVarChar, rawValue);
    } else if (typeof rawValue === "number") {
      if (Number.isInteger(rawValue)) {
        if (rawValue > 2147483647 || rawValue < -2147483648) {
          request.input(key, sql.BigInt, rawValue);
        } else {
          request.input(key, sql.Int, rawValue);
        }
      } else {
        request.input(key, sql.Float, rawValue);
      }
    } else if (typeof rawValue === "boolean") {
      request.input(key, sql.Bit, rawValue);
    } else if (rawValue instanceof Date) {
      request.input(key, sql.DateTime2, rawValue);
    } else if (Buffer.isBuffer(rawValue)) {
      request.input(key, sql.VarBinary, rawValue);
    } else {
      // Fallback for complex objects: JSON string
      request.input(key, sql.NVarChar, JSON.stringify(rawValue));
    }
  }
}

export function isTransientExternalConnectionError(err: any): boolean {
  if (!err) return false;
  const code = String(err?.code || err?.originalError?.code || "").toUpperCase();
  const msg = String(err?.message || err?.originalError?.message || "").toLowerCase();

  return (
    [
      "ESOCKET",
      "ECONNRESET",
      "ETIMEDOUT",
      "ECONNREFUSED",
      "EPIPE",
      "ECONNABORTED",
      "ENOTFOUND",
      "EHOSTUNREACH",
    ].includes(code) ||
    err?.name === "ConnectionError" ||
    msg.includes("econnreset") ||
    msg.includes("socket hang up") ||
    msg.includes("connection is closed") ||
    msg.includes("connection lost") ||
    msg.includes("failed to connect") ||
    msg.includes("aborted") ||
    msg.includes("broken pipe")
  );
}

/**
 * Simple async semaphore to cap concurrent queries against the external MSSQL server
 * so heavy syncs and live queries don't saturate the remote DB or cause ECONNRESET/timeouts.
 */
class QuerySemaphore {
  private active = 0;
  private queue: Array<() => void> = [];

  constructor(private readonly maxConcurrent: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

const externalQuerySemaphore = new QuerySemaphore(4);

/**
 * Execute an MSSQL request with proper per-query timeout enforcement via request.cancel()
 * (tedious ignores ad-hoc `request.timeout` mutations on pooled requests).
 */
async function executeWithTimeout<T>(
  request: sql.Request,
  timeoutMs: number | undefined,
  run: () => Promise<T>
): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) {
    return run();
  }

  let timer: NodeJS.Timeout | undefined;
  let timedOut = false;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      try {
        request.cancel();
      } catch {
        // ignore cancel error if socket already closed
      }
      const err: any = new Error(`External MSSQL query timed out after ${timeoutMs}ms`);
      err.code = "ETIMEOUT";
      reject(err);
    }, timeoutMs);
  });

  const promise = run();

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
    if (timedOut) {
      // Prevent unhandled rejection from the cancelled in-flight request
      promise.catch(() => {});
    }
  }
}

/**
 * Core query executor for external MSSQL queries.
 */
export class ExternalMssqlExecutor {
  private static async runWithConnectionRetry<T>(
    targetDb: ExternalDbTarget,
    run: (pool: sql.ConnectionPool) => Promise<T>,
    maxAttempts = 3
  ): Promise<T> {
    return externalQuerySemaphore.run(async () => {
      let lastErr: any;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const pool = await poolManager.getPool(targetDb);
          return await run(pool);
        } catch (err: any) {
          lastErr = err;
          if (attempt >= maxAttempts || !isTransientExternalConnectionError(err)) {
            throw err;
          }
          const backoffMs = attempt * 2000;
          console.warn(
            `[External MSSQL] Transient connection error on "${targetDb}" (attempt ${attempt}/${maxAttempts}): ${err?.message || err}. Resetting pool & retrying in ${backoffMs / 1000}s...`
          );
          await poolManager.closePool(targetDb).catch(() => {});
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
        }
      }
      throw lastErr;
    });
  }

  /**
   * Execute a parameterized SQL query and return results.
   */
  public static async query<T = any>(
    targetDb: ExternalDbTarget,
    queryText: string,
    params?: SqlParams,
    options?: QueryOptions
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();
    const result = await this.runWithConnectionRetry(targetDb, async (pool) => {
      const request = pool.request();
      bindParameters(request, params);
      return executeWithTimeout(request, options?.timeoutMs, () =>
        request.query<T>(queryText)
      );
    });
    const executionTimeMs = Date.now() - startTime;

    return {
      recordset: result.recordset || [],
      rows: result.recordset || [],
      rowsAffected: result.rowsAffected || [],
      executionTimeMs,
    };
  }

  /**
   * Execute a query and return only the first row (or null if not found).
   */
  public static async queryOne<T = any>(
    targetDb: ExternalDbTarget,
    queryText: string,
    params?: SqlParams,
    options?: QueryOptions
  ): Promise<T | null> {
    const result = await this.query<T>(targetDb, queryText, params, options);
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Execute a stored procedure.
   */
  public static async executeProcedure<T = any>(
    targetDb: ExternalDbTarget,
    procedureName: string,
    params?: SqlParams,
    options?: QueryOptions
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();
    const result = await this.runWithConnectionRetry(targetDb, async (pool) => {
      const request = pool.request();
      bindParameters(request, params);
      return executeWithTimeout(request, options?.timeoutMs, () =>
        request.execute<T>(procedureName)
      );
    });
    const executionTimeMs = Date.now() - startTime;

    return {
      recordset: result.recordset || [],
      rows: result.recordset || [],
      rowsAffected: result.rowsAffected || [],
      executionTimeMs,
    };
  }

  /**
   * High-performance stream processing for large datasets.
   * Emits rows one-by-one without buffering everything in Node.js memory.
   */
  public static async streamQuery<T = any>(
    targetDb: ExternalDbTarget,
    queryText: string,
    params?: SqlParams,
    onRow?: (row: T) => void | Promise<void>,
    options?: QueryOptions
  ): Promise<{ totalRows: number; executionTimeMs: number }> {
    const startTime = Date.now();
    const pool = await poolManager.getPool(targetDb);
    const request = pool.request();
    request.stream = true;

    if (options?.timeoutMs) {
      (request as any).timeout = options.timeoutMs;
    }

    bindParameters(request, params);

    return new Promise<{ totalRows: number; executionTimeMs: number }>(
      (resolve, reject) => {
        let totalRows = 0;
        let isPaused = false;

        request.on("row", async (row: T) => {
          totalRows++;
          if (onRow) {
            try {
              const res = onRow(row);
              if (res && typeof (res as any).then === "function") {
                // Handle async backpressure if callback is slow
                if (!isPaused) {
                  request.pause();
                  isPaused = true;
                }
                await res;
                if (isPaused) {
                  request.resume();
                  isPaused = false;
                }
              }
            } catch (cbErr) {
              request.cancel();
              reject(cbErr);
            }
          }
        });

        request.on("error", (err: any) => {
          reject(err);
        });

        request.on("done", () => {
          const executionTimeMs = Date.now() - startTime;
          resolve({ totalRows, executionTimeMs });
        });

        // Trigger query execution
        request.query(queryText).catch((err) => {
          reject(err);
        });
      }
    );
  }

  /**
   * Run operations inside a dedicated MSSQL transaction.
   * Automatically commits on success and rolls back on error.
   */
  public static async transaction<T>(
    targetDb: ExternalDbTarget,
    callback: (txRequest: sql.Request, transaction: sql.Transaction) => Promise<T>
  ): Promise<T> {
    const pool = await poolManager.getPool(targetDb);
    const transaction = new sql.Transaction(pool);

    await transaction.begin();

    try {
      const txRequest = new sql.Request(transaction);
      const result = await callback(txRequest, transaction);
      await transaction.commit();
      return result;
    } catch (error) {
      try {
        await transaction.rollback();
      } catch (rbErr) {
        console.warn("[External MSSQL] Error during transaction rollback:", rbErr);
      }
      throw error;
    }
  }
}

/**
 * Pre-bound database client wrapper for convenient querying.
 */
export class BoundExternalDatabaseClient {
  constructor(private readonly defaultDb: string) {}

  public get databaseName(): string {
    return this.defaultDb;
  }

  public async getPool(): Promise<sql.ConnectionPool> {
    return poolManager.getPool(this.defaultDb);
  }

  public async query<T = any>(
    queryText: string,
    params?: SqlParams,
    options?: QueryOptions
  ): Promise<QueryResult<T>> {
    return ExternalMssqlExecutor.query<T>(this.defaultDb, queryText, params, options);
  }

  public async queryOne<T = any>(
    queryText: string,
    params?: SqlParams,
    options?: QueryOptions
  ): Promise<T | null> {
    return ExternalMssqlExecutor.queryOne<T>(this.defaultDb, queryText, params, options);
  }

  public async executeProcedure<T = any>(
    procedureName: string,
    params?: SqlParams,
    options?: QueryOptions
  ): Promise<QueryResult<T>> {
    return ExternalMssqlExecutor.executeProcedure<T>(
      this.defaultDb,
      procedureName,
      params,
      options
    );
  }

  public async stream<T = any>(
    queryText: string,
    onRow: (row: T) => void | Promise<void>,
    params?: SqlParams,
    options?: QueryOptions
  ): Promise<{ totalRows: number; executionTimeMs: number }> {
    return ExternalMssqlExecutor.streamQuery<T>(
      this.defaultDb,
      queryText,
      params,
      onRow,
      options
    );
  }

  public async transaction<T>(
    callback: (txRequest: sql.Request, transaction: sql.Transaction) => Promise<T>
  ): Promise<T> {
    return ExternalMssqlExecutor.transaction<T>(this.defaultDb, callback);
  }

  public async ping() {
    return poolManager.ping(this.defaultDb);
  }

  public getStats() {
    return poolManager.getPoolStats(this.defaultDb);
  }

  public async close(): Promise<void> {
    return poolManager.closePool(this.defaultDb);
  }
}
