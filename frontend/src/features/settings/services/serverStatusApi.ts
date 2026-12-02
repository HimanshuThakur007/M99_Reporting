import { apiRequest } from "../../../services/api";

export interface ServerDatabaseHealth {
  database: string;
  host: string;
  port: number;
  status: "healthy" | "unhealthy";
  latencyMs: number;
  serverVersion?: string;
  error?: string;
  timestamp: string;
}

export interface PoolMetrics {
  database: string;
  connected: boolean;
  connecting: boolean;
  size: number;
  available: number;
  pending: number;
  borrowed: number;
}

export interface DatabaseStatusItem {
  name: string;
  isConnected: boolean;
  health: ServerDatabaseHealth;
  pool: PoolMetrics | null;
}

export interface NetworkDiagnostic {
  isPrivateIp: boolean;
  reason: string;
  guidance: string;
}

export interface ServerStatusResponse {
  success: boolean;
  server: {
    host: string;
    port: number;
    user: string;
    encrypt: boolean;
    trustServerCertificate: boolean;
    overallStatus: "connected" | "partially_connected" | "disconnected";
    lastChecked: string;
    error?: string;
    networkDiagnostic?: NetworkDiagnostic | null;
  };
  databases: Record<string, DatabaseStatusItem>;
}

export interface TableItem {
  schema: string;
  name: string;
  type: string;
  columnCount: number;
  approxRows: number;
}

export interface DatabaseTablesResponse {
  success: boolean;
  database: string;
  totalTables: number;
  executionTimeMs: number;
  tables: TableItem[];
  message?: string;
}

export interface ColumnDefinition {
  columnName: string;
  dataType: string;
  maxLength: number | null;
  isNullable: "YES" | "NO";
  defaultValue: string | null;
  ordinalPosition: number;
}

export interface TableDetailsResponse {
  success: boolean;
  database: string;
  schema: string;
  tableName: string;
  columns: ColumnDefinition[];
  totalColumns: number;
  sampleRows: Record<string, any>[];
  sampleError?: string;
  message?: string;
}

export interface TestConnectionResponse {
  success: boolean;
  status: "connected" | "disconnected";
  latencyMs: number;
  serverVersion?: string;
  currentDb?: string;
  message?: string;
  error?: string;
  troubleshooting?: string;
}

export const serverStatusApi = {
  getServerStatus: async (): Promise<ServerStatusResponse> => {
    return apiRequest<ServerStatusResponse>("/external-server/status");
  },

  testConnection: async (payload?: {
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
  }): Promise<TestConnectionResponse> => {
    return apiRequest<TestConnectionResponse>("/external-server/test-connection", {
      method: "POST",
      body: JSON.stringify(payload || {}),
    });
  },

  getDatabaseTables: async (database: string): Promise<DatabaseTablesResponse> => {
    return apiRequest<DatabaseTablesResponse>(`/external-server/${database}/tables`);
  },

  getTableDetails: async (
    database: string,
    tableName: string,
    schema = "dbo"
  ): Promise<TableDetailsResponse> => {
    return apiRequest<TableDetailsResponse>(
      `/external-server/${database}/tables/${tableName}?schema=${encodeURIComponent(schema)}`
    );
  },
};
