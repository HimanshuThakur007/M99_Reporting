import { Request, Response } from "express";
import sql from "mssql";
import { externalDb, poolManager } from "../../../database/external";
import { env } from "../../../config/env";

export function isPrivateIp(host: string): boolean {
  return (
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)
  );
}

export const getServerStatus = async (_req: Request, res: Response) => {
  try {
    const [cpdbHealth, logicDbHealth] = await Promise.all([
      poolManager.ping(env.MSSQL_DATABASE),
      poolManager.ping(env.MSSQL_DATABASE2),
    ]);

    const cpdbStats = poolManager.getPoolStats(env.MSSQL_DATABASE);
    const logicDbStats = poolManager.getPoolStats(env.MSSQL_DATABASE2);

    const isCpdbConnected = cpdbHealth.status === "healthy";
    const isLogicDbConnected = logicDbHealth.status === "healthy";

    let overallStatus: "connected" | "partially_connected" | "disconnected" = "disconnected";
    if (isCpdbConnected && isLogicDbConnected) {
      overallStatus = "connected";
    } else if (isCpdbConnected || isLogicDbConnected) {
      overallStatus = "partially_connected";
    }

    const hostIsPrivate = isPrivateIp(env.MSSQL_HOST);
    const networkDiagnostic =
      overallStatus === "disconnected" && hostIsPrivate
        ? {
            isPrivateIp: true,
            reason: `Target IP ${env.MSSQL_HOST} is a private internal address (RFC 1918).`,
            guidance:
              "Your computer cannot route to this server unless it is connected to the internal company network (office LAN/WiFi) or an active VPN tunnel (e.g. WireGuard, OpenVPN, FortiClient).",
          }
        : null;

    res.status(200).json({
      success: true,
      server: {
        host: env.MSSQL_HOST,
        port: env.MSSQL_PORT,
        user: env.MSSQL_USERNAME,
        encrypt: env.MSSQL_ENCRYPT,
        trustServerCertificate: env.MSSQL_TRUST_CERT,
        overallStatus,
        lastChecked: new Date().toISOString(),
        networkDiagnostic,
      },
      databases: {
        [env.MSSQL_DATABASE]: {
          name: env.MSSQL_DATABASE,
          isConnected: isCpdbConnected,
          health: cpdbHealth,
          pool: cpdbStats,
        },
        [env.MSSQL_DATABASE2]: {
          name: env.MSSQL_DATABASE2,
          isConnected: isLogicDbConnected,
          health: logicDbHealth,
          pool: logicDbStats,
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve external server status",
      server: {
        host: env.MSSQL_HOST,
        port: env.MSSQL_PORT,
        user: env.MSSQL_USERNAME,
        overallStatus: "disconnected",
        lastChecked: new Date().toISOString(),
        error: error?.message || String(error),
      },
    });
  }
};

export const testCustomConnection = async (req: Request, res: Response) => {
  const {
    host = env.MSSQL_HOST,
    port = env.MSSQL_PORT,
    user = env.MSSQL_USERNAME,
    password = env.MSSQL_PASSWORD,
    database = env.MSSQL_DATABASE,
    encrypt = env.MSSQL_ENCRYPT,
    trustServerCertificate = env.MSSQL_TRUST_CERT,
  } = req.body;

  const testConfig: sql.config = {
    server: host,
    port: Number(port),
    user,
    password,
    database,
    options: {
      encrypt: Boolean(encrypt),
      trustServerCertificate: true,
      enableArithAbort: true,
      connectTimeout: 30000,
      cryptoCredentialsDetails: {
        minVersion: "TLSv1",
        ciphers: "DEFAULT@SECLEVEL=0",
      },
    },
    pool: {
      max: 1,
      min: 0,
      idleTimeoutMillis: 1000,
    },
  };

  const pool = new sql.ConnectionPool(testConfig);
  const startTime = Date.now();
  try {
    await pool.connect();
    const result = await pool
      .request()
      .query("SELECT 1 AS alive, @@VERSION AS [version], DB_NAME() AS [currentDb]");
    const latencyMs = Date.now() - startTime;
    await pool.close();

    res.status(200).json({
      success: true,
      status: "connected",
      latencyMs,
      serverVersion: String(result.recordset?.[0]?.version).split("\n")[0]?.trim(),
      currentDb: result.recordset?.[0]?.currentDb,
      message: `Successfully connected to ${host}:${port}/${database}`,
    });
  } catch (err: any) {
    try {
      await pool.close();
    } catch {
      // ignore
    }
    const latencyMs = Date.now() - startTime;
    res.status(200).json({
      success: false,
      status: "disconnected",
      latencyMs,
      error: err?.message || String(err),
      troubleshooting: isPrivateIp(host)
        ? `Host ${host} is a private network address (RFC 1918). Ensure this machine is connected to the company/office LAN or an active VPN tunnel.`
        : `Could not connect to ${host}:${port}. Verify host, port, firewall rules, and SQL Server status.`,
    });
  }
};

export const getDatabaseTables = async (req: Request, res: Response) => {
  const targetDb = (req.params.database || req.query.database || env.MSSQL_DATABASE) as string;

  try {
    const query = `
      SELECT 
        t.TABLE_SCHEMA AS [schema],
        t.TABLE_NAME AS [name],
        t.TABLE_TYPE AS [type],
        COALESCE(col_counts.columnCount, 0) AS columnCount,
        COALESCE(row_counts.approxRows, 0) AS approxRows
      FROM INFORMATION_SCHEMA.TABLES t
      LEFT JOIN (
        SELECT 
          TABLE_SCHEMA, 
          TABLE_NAME, 
          COUNT(*) AS columnCount
        FROM INFORMATION_SCHEMA.COLUMNS
        GROUP BY TABLE_SCHEMA, TABLE_NAME
      ) col_counts ON col_counts.TABLE_SCHEMA = t.TABLE_SCHEMA AND col_counts.TABLE_NAME = t.TABLE_NAME
      LEFT JOIN (
        SELECT 
          s.name AS schema_name,
          o.name AS table_name,
          SUM(p.rows) AS approxRows
        FROM sys.objects o
        INNER JOIN sys.schemas s ON o.schema_id = s.schema_id
        INNER JOIN sys.partitions p ON o.object_id = p.object_id
        WHERE p.index_id IN (0, 1) AND o.type = 'U'
        GROUP BY s.name, o.name
      ) row_counts ON row_counts.schema_name = t.TABLE_SCHEMA AND row_counts.table_name = t.TABLE_NAME
      WHERE t.TABLE_TYPE = 'BASE TABLE'
      ORDER BY t.TABLE_NAME ASC;
    `;

    const result = await externalDb.query<{
      schema: string;
      name: string;
      type: string;
      columnCount: number;
      approxRows: number;
    }>(targetDb, query);

    res.status(200).json({
      success: true,
      database: targetDb,
      totalTables: result.rows.length,
      executionTimeMs: result.executionTimeMs,
      tables: result.rows,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      database: targetDb,
      message: error?.message || `Failed to fetch tables for database ${targetDb}`,
      tables: [],
    });
  }
};

export const getTableDetails = async (req: Request, res: Response) => {
  const targetDb = (req.params.database || env.MSSQL_DATABASE) as string;
  const tableName = req.params.tableName as string;
  const schemaName = (req.query.schema as string) || "dbo";

  if (!tableName || !/^[a-zA-Z0-9_#$]+$/.test(tableName)) {
    return res.status(400).json({
      success: false,
      message: "Invalid table name provided",
    });
  }

  try {
    // 1. Fetch column metadata
    const columnsQuery = `
      SELECT 
        c.COLUMN_NAME AS columnName,
        c.DATA_TYPE AS dataType,
        c.CHARACTER_MAXIMUM_LENGTH AS maxLength,
        c.IS_NULLABLE AS isNullable,
        c.COLUMN_DEFAULT AS defaultValue,
        c.ORDINAL_POSITION AS ordinalPosition
      FROM INFORMATION_SCHEMA.COLUMNS c
      WHERE c.TABLE_SCHEMA = @schemaName AND c.TABLE_NAME = @tableName
      ORDER BY c.ORDINAL_POSITION ASC;
    `;

    const columnsResult = await externalDb.query(targetDb, columnsQuery, {
      schemaName,
      tableName,
    });

    // 2. Fetch sample preview rows (safely quoting schema and table names)
    // Validate schemaName as well to prevent identifier injection
    const safeSchema = /^[a-zA-Z0-9_]+$/.test(schemaName) ? schemaName : "dbo";
    const sampleQuery = `SELECT TOP 15 * FROM [${safeSchema}].[${tableName}];`;

    let sampleRows: any[] = [];
    let sampleError: string | undefined;

    try {
      const sampleResult = await externalDb.query(targetDb, sampleQuery, undefined, {
        timeoutMs: 8000,
      });
      sampleRows = sampleResult.rows;
    } catch (err: any) {
      sampleError = err?.message || "Could not retrieve sample rows";
    }

    res.status(200).json({
      success: true,
      database: targetDb,
      schema: safeSchema,
      tableName,
      columns: columnsResult.rows,
      totalColumns: columnsResult.rows.length,
      sampleRows,
      sampleError,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || `Failed to fetch details for table ${tableName}`,
    });
  }
};
