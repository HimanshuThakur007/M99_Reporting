import sql from "mssql";
import { env } from "../../config/env";
import { ExternalDbTarget } from "./types";

/**
 * Build the MSSQL connection config for external remote databases.
 */
export function getMssqlConfig(targetDb?: ExternalDbTarget): sql.config {
  const database = targetDb || env.MSSQL_DATABASE;

  return {
    server: env.MSSQL_HOST,
    port: env.MSSQL_PORT,
    user: env.MSSQL_USERNAME,
    password: env.MSSQL_PASSWORD,
    database: database,
    options: {
      encrypt: env.MSSQL_ENCRYPT,
      trustServerCertificate: true, // Always true to match PHP TrustServerCertificate=true
      enableArithAbort: true,
      connectTimeout: env.MSSQL_CONNECT_TIMEOUT || 30000,
      // Keep pool-level requestTimeout high enough for long sync queries (env.MSSQL_TIMEOUT defaults to 60s);
      // per-query timeoutMs is enforced by ExternalMssqlExecutor via request.cancel().
      requestTimeout: Math.max(env.MSSQL_TIMEOUT || 300000, 600000),
      appName: `reporting-app-${database}`,
      abortTransactionOnError: true,
      cryptoCredentialsDetails: {
        minVersion: "TLSv1",
        ciphers: "DEFAULT@SECLEVEL=0",
      },
      packetSize: 4096,
      useUTC: false,
    },
    pool: {
      min: env.MSSQL_POOL_MIN ?? 0,
      max: env.MSSQL_POOL_MAX || 10,
      // Close idle connections quickly so firewalls/NATs don't drop them silently (prevents ECONNRESET)
      idleTimeoutMillis: 15000,
      acquireTimeoutMillis: 30000,
      createRetryIntervalMillis: 500,
    },
  };
}
