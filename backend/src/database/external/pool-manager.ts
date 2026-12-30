import sql from "mssql";
import { getMssqlConfig } from "./config";
import { ExternalDbTarget, HealthCheckResult, PoolStats } from "./types";
import { env } from "../../config/env";

export class ExternalMssqlPoolManager {
  private static instance: ExternalMssqlPoolManager;
  private pools: Map<string, sql.ConnectionPool> = new Map();
  private connectingPromises: Map<string, Promise<sql.ConnectionPool>> = new Map();

  private constructor() {
    this.setupProcessExitHandlers();
  }

  public static getInstance(): ExternalMssqlPoolManager {
    if (!ExternalMssqlPoolManager.instance) {
      ExternalMssqlPoolManager.instance = new ExternalMssqlPoolManager();
    }
    return ExternalMssqlPoolManager.instance;
  }

  /**
   * Normalize database name to prevent duplicate pools due to case-sensitivity.
   */
  private normalizeDbName(targetDb?: ExternalDbTarget): string {
    return (targetDb || env.MSSQL_DATABASE).trim();
  }

  /**
   * Acquire an active, connected MSSQL connection pool for the given database.
   * Concurrent calls are deduplicated so only one connection handshake runs at a time.
   */
  public async getPool(targetDb?: ExternalDbTarget): Promise<sql.ConnectionPool> {
    const dbName = this.normalizeDbName(targetDb);

    // 1. Check if an active, healthy pool already exists
    const existingPool = this.pools.get(dbName);
    if (existingPool && existingPool.connected && (existingPool as any).healthy !== false) {
      return existingPool;
    }
    if (existingPool) {
      this.pools.delete(dbName);
      existingPool.close().catch(() => {});
    }

    // 2. Check if a connection handshake is already in flight
    const pendingPromise = this.connectingPromises.get(dbName);
    if (pendingPromise) {
      return pendingPromise;
    }

    // 3. Initiate a new connection pool
    const connectPromise = this.createAndConnectPool(dbName);
    this.connectingPromises.set(dbName, connectPromise);

    try {
      const pool = await connectPromise;
      this.pools.set(dbName, pool);
      return pool;
    } finally {
      this.connectingPromises.delete(dbName);
    }
  }

  private async createAndConnectPool(dbName: string): Promise<sql.ConnectionPool> {
    const config = getMssqlConfig(dbName);
    const pool = new sql.ConnectionPool(config);

    // Attach pool error listener to prevent process crashes on socket drops
    pool.on("error", (err: any) => {
      console.error(`[External MSSQL] Pool error on database "${dbName}":`, err?.message || err);
      // Remove dead pool from cache so next query re-initializes a fresh connection
      if (this.pools.get(dbName) === pool) {
        this.pools.delete(dbName);
      }
    });

    try {
      console.log(`[External MSSQL] Connecting to ${config.server}:${config.port}/${dbName}...`);
      const connectedPool = await pool.connect();
      console.log(`[External MSSQL] Connected successfully to database "${dbName}".`);
      return connectedPool;
    } catch (error: any) {
      console.error(
        `[External MSSQL] Failed to connect to ${config.server}:${config.port}/${dbName}:`,
        error?.message || error
      );
      // Clean up failed pool instance
      try {
        await pool.close();
      } catch {
        // ignore close error on failed pool
      }
      this.pools.delete(dbName);
      throw error;
    }
  }

  /**
   * Ping the external database to verify responsiveness and latency.
   */
  public async ping(targetDb?: ExternalDbTarget): Promise<HealthCheckResult> {
    const dbName = this.normalizeDbName(targetDb);
    const startTime = Date.now();

    try {
      const pool = await this.getPool(dbName);
      const result = await pool.request().query("SELECT 1 AS alive, @@VERSION AS [version]");
      const latencyMs = Date.now() - startTime;

      const version = result.recordset?.[0]?.version ?? "Unknown";

      return {
        database: dbName,
        host: env.MSSQL_HOST,
        port: env.MSSQL_PORT,
        status: "healthy",
        latencyMs,
        serverVersion: String(version).split("\n")[0]?.trim(),
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      const latencyMs = Date.now() - startTime;
      return {
        database: dbName,
        host: env.MSSQL_HOST,
        port: env.MSSQL_PORT,
        status: "unhealthy",
        latencyMs,
        error: error?.message || String(error),
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Inspect current pool status.
   */
  public getPoolStats(targetDb?: ExternalDbTarget): PoolStats | null {
    const dbName = this.normalizeDbName(targetDb);
    const pool = this.pools.get(dbName);

    if (!pool) return null;

    const internalPool = (pool as any).pool;

    return {
      database: dbName,
      connected: pool.connected,
      connecting: pool.connecting,
      size: internalPool?.size ?? 0,
      available: internalPool?.available ?? 0,
      pending: internalPool?.pending ?? 0,
      borrowed: internalPool?.borrowed ?? 0,
    };
  }

  /**
   * Close a specific pool gracefully.
   */
  public async closePool(targetDb?: ExternalDbTarget): Promise<void> {
    const dbName = this.normalizeDbName(targetDb);
    const pool = this.pools.get(dbName);

    if (pool) {
      try {
        await pool.close();
        console.log(`[External MSSQL] Pool for "${dbName}" closed gracefully.`);
      } catch (err: any) {
        console.warn(`[External MSSQL] Error closing pool for "${dbName}":`, err?.message || err);
      } finally {
        this.pools.delete(dbName);
      }
    }
  }

  /**
   * Close all active connection pools (useful during application shutdown).
   */
  public async closeAllPools(): Promise<void> {
    const closePromises = Array.from(this.pools.keys()).map((dbName) => this.closePool(dbName));
    await Promise.allSettled(closePromises);
  }

  private setupProcessExitHandlers(): void {
    const gracefulExit = async () => {
      await this.closeAllPools();
    };

    process.once("SIGINT", gracefulExit);
    process.once("SIGTERM", gracefulExit);
  }
}

export const poolManager = ExternalMssqlPoolManager.getInstance();
