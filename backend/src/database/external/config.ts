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
      requestTimeout: env.MSSQL_TIMEOUT || 300000,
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
      idleTimeoutMillis: 30000,
      acquireTimeoutMillis: 30000,
      createRetryIntervalMillis: 500,
    },
  };
}
