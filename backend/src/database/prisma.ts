/// <reference types="node" />
import { PrismaClient } from "@prisma/client";
import { PrismaMssql } from "@prisma/adapter-mssql";
import sql from "mssql";
import { env } from "../config/env";

export function buildMssqlConfig(): sql.config {
  const config: sql.config = {
    server: env.DB_HOST || "127.0.0.1",
    port: env.DB_PORT || 1433,
    user: env.DB_USER || "sa",
    password: env.DB_PASSWORD || "Himanshu1",
    database: env.DB_NAME || "reporting_db",
    options: {
      encrypt: false,
      trustServerCertificate: true,
      enableArithAbort: true,
      requestTimeout: 300000, // 5 minutes (default tedious was only 15000ms)
      cancelTimeout: 30000,   // 30 seconds (default tedious was only 5000ms)
    },
    requestTimeout: 300000,
    connectionTimeout: 60000,
    pool: {
      min: 5,
      max: 50,
      idleTimeoutMillis: 30000,
      acquireTimeoutMillis: 60000,
    },
  };

  // If DATABASE_URL is configured, override parsed fields
  if (env.DATABASE_URL) {
    try {
      const withoutProtocol = env.DATABASE_URL.replace(/^sqlserver:\/\//, "");
      const parts = withoutProtocol.split(";");
      const [hostPart, ...params] = parts;
      if (hostPart && hostPart.trim()) {
        const [h, p] = hostPart.split(":");
        if (h && h.trim()) config.server = h.trim();
        if (p && p.trim()) {
          const portNum = parseInt(p.trim(), 10);
          if (!isNaN(portNum)) config.port = portNum;
        }
      }
      for (const param of params) {
        const [rawKey, ...valueParts] = param.split("=");
        if (!rawKey) continue;
        const key = rawKey.trim().toLowerCase();
        const value = valueParts.join("=").trim();
        if (key === "database" || key === "initial catalog") config.database = value;
        else if (key === "user" || key === "username" || key === "uid") config.user = value;
        else if (key === "password" || key === "pwd") config.password = value;
        else if (key === "encrypt") config.options = { ...config.options, encrypt: value.toLowerCase() === "true" };
        else if (key === "trustservercertificate") config.options = { ...config.options, trustServerCertificate: value.toLowerCase() === "true" };
      }
    } catch {
      // Keep defaults if parsing fails
    }
  }

  return config;
}

/**
 * Connects to SQL Server `master` and creates the target reporting database if it doesn't exist yet.
 */
export async function ensureDatabaseExists(): Promise<void> {
  const baseConfig = buildMssqlConfig();
  const targetDb = (baseConfig.database || "reporting_db").trim();
  if (!targetDb || targetDb.toLowerCase() === "master") return;

  const masterConfig: sql.config = {
    ...baseConfig,
    database: "master",
    pool: { min: 0, max: 2, idleTimeoutMillis: 5000 },
  };

  const escapedLiteral = targetDb.replace(/'/g, "''");
  const escapedIdent = targetDb.replace(/\]/g, "]]");

  const pool = new sql.ConnectionPool(masterConfig);
  try {
    await pool.connect();
    await pool.request().query(`
      IF DB_ID(N'${escapedLiteral}') IS NULL
      BEGIN
        CREATE DATABASE [${escapedIdent}];
      END
    `);
    console.log(`✅ Verified SQL Server database "${targetDb}" exists.`);
  } finally {
    await pool.close().catch(() => {});
  }
}

const adapter = new PrismaMssql(buildMssqlConfig());

export type AppPrismaClient = PrismaClient & {
  storeAchievement: any;
  closingStock: any;
};

const prisma: AppPrismaClient = new PrismaClient({ adapter }) as unknown as AppPrismaClient;

let internalBulkPool: sql.ConnectionPool | null = null;
let internalBulkConnecting: Promise<sql.ConnectionPool> | null = null;

/**
 * Returns a shared `mssql` ConnectionPool for native `request.bulk()` operations
 * against the internal reporting SQL Server database.
 */
export async function getInternalMssqlPool(): Promise<sql.ConnectionPool> {
  if (internalBulkPool && internalBulkPool.connected) {
    return internalBulkPool;
  }
  if (internalBulkConnecting) {
    return internalBulkConnecting;
  }

  const baseConfig = buildMssqlConfig();
  const bulkConfig: sql.config = {
    ...baseConfig,
    pool: {
      min: 0,
      max: 10,
      idleTimeoutMillis: 30000,
      acquireTimeoutMillis: 60000,
    },
  };

  internalBulkConnecting = (async () => {
    const pool = new sql.ConnectionPool(bulkConfig);
    pool.on("error", (err: any) => {
      console.error("[Internal MSSQL Bulk] Pool error:", err?.message || err);
      if (internalBulkPool === pool) {
        internalBulkPool = null;
      }
    });
    const connected = await pool.connect();
    internalBulkPool = connected;
    return connected;
  })();

  try {
    return await internalBulkConnecting;
  } finally {
    internalBulkConnecting = null;
  }
}

/**
 * Gracefully closes the internal `mssql` bulk ConnectionPool during shutdown.
 */
export async function closeInternalMssqlPool(): Promise<void> {
  if (internalBulkPool) {
    try {
      await internalBulkPool.close();
    } catch {
      // ignore close error on shutdown
    } finally {
      internalBulkPool = null;
    }
  }
}

export default prisma;
