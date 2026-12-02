import sql from "mssql";

export type ExternalDbTarget = "cpdb" | "LOGICDBS99" | string;

export interface TypedParam {
  type: sql.ISqlType | (() => sql.ISqlType);
  value: any;
}

export type SqlParamValue =
  | string
  | number
  | boolean
  | Date
  | Buffer
  | null
  | undefined
  | TypedParam;

export type SqlParams = Record<string, SqlParamValue>;

export interface QueryOptions {
  timeoutMs?: number;
  maxRows?: number;
}

export interface QueryResult<T = any> {
  recordset: T[];
  rows: T[];
  rowsAffected: number[];
  executionTimeMs: number;
}

export interface HealthCheckResult {
  database: string;
  host: string;
  port: number;
  status: "healthy" | "unhealthy";
  latencyMs: number;
  serverVersion?: string;
  error?: string;
  timestamp: string;
}

export interface PoolStats {
  database: string;
  connected: boolean;
  connecting: boolean;
  size: number;
  available: number;
  pending: number;
  borrowed: number;
}
