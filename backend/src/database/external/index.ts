import sql from "mssql";
import { env } from "../../config/env";
import { BoundExternalDatabaseClient, ExternalMssqlExecutor } from "./client";
import { poolManager } from "./pool-manager";

// Pre-bound singleton clients for the primary databases
export const cpdb = new BoundExternalDatabaseClient(env.MSSQL_DATABASE);
export const logicDb = new BoundExternalDatabaseClient(env.MSSQL_DATABASE2);

/**
 * Multi-database external MSSQL facade.
 */
export const externalDb = {
  // Bound clients
  cpdb,
  logicDb,

  // Direct access to pool manager
  poolManager,

  // Dynamic targeting methods
  database(name: string) {
    return new BoundExternalDatabaseClient(name);
  },

  query: ExternalMssqlExecutor.query,
  queryOne: ExternalMssqlExecutor.queryOne,
  streamQuery: ExternalMssqlExecutor.streamQuery,
  executeProcedure: ExternalMssqlExecutor.executeProcedure,
  transaction: ExternalMssqlExecutor.transaction,

  ping: (dbName?: string) => poolManager.ping(dbName),
  getStats: (dbName?: string) => poolManager.getPoolStats(dbName),
  closeAll: () => poolManager.closeAllPools(),
};

export {
  BoundExternalDatabaseClient,
  ExternalMssqlExecutor,
  poolManager,
  sql,
};

export * from "./types";
export * from "./config";
export default externalDb;
