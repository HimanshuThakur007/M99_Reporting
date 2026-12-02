import prisma from "../../../database/prisma";
import { ALL_APP_APIS, type ApiCatalogEntry } from "../data/catalogData";

export interface ApiCatalogFilterQuery {
  search?: string;
  module?: string;
  method?: string;
}

export interface ApiCatalogStats {
  totalApis: number;
  totalModules: number;
  byMethod: {
    GET: number;
    POST: number;
    DELETE: number;
    PUT: number;
  };
  modules: string[];
}

function escapeSql(str: string): string {
  return str.replace(/'/g, "''");
}

/**
 * Persists all analyzed APIs into the MSSQL `api_catalog` database table
 */
export async function syncApiCatalogToDb(): Promise<{
  success: boolean;
  syncedCount: number;
  totalCatalog: number;
  message: string;
}> {
  try {
    // 1. Ensure table exists
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'api_catalog')
      BEGIN
        CREATE TABLE api_catalog (
          id INT IDENTITY(1,1) PRIMARY KEY,
          module NVARCHAR(255) NOT NULL,
          name NVARCHAR(255) NOT NULL,
          method NVARCHAR(20) NOT NULL,
          endpoint NVARCHAR(500) NOT NULL,
          description NVARCHAR(MAX),
          query_params NVARCHAR(MAX),
          request_payload NVARCHAR(MAX),
          example_request NVARCHAR(MAX),
          example_response NVARCHAR(MAX),
          headers NVARCHAR(MAX),
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX idx_api_catalog_module ON api_catalog(module);
        CREATE INDEX idx_api_catalog_method ON api_catalog(method);
      END
    `);

    let syncedCount = 0;

    for (const api of ALL_APP_APIS) {
      const qParams = api.queryParams ? JSON.stringify(api.queryParams) : null;
      const rPayload = api.requestPayload ? JSON.stringify(api.requestPayload) : null;
      const exReq = api.exampleRequest ? JSON.stringify(api.exampleRequest) : null;
      const exRes = api.exampleResponse ? JSON.stringify(api.exampleResponse) : null;
      const hdrs = api.headers ? JSON.stringify(api.headers) : null;

      // Upsert based on method + endpoint
      await prisma.$executeRawUnsafe(`
        IF EXISTS (SELECT 1 FROM api_catalog WHERE method = '${escapeSql(api.method)}' AND endpoint = '${escapeSql(api.endpoint)}')
        BEGIN
          UPDATE api_catalog
          SET 
            module = '${escapeSql(api.module)}',
            name = '${escapeSql(api.name)}',
            description = ${api.description ? `'${escapeSql(api.description)}'` : "NULL"},
            query_params = ${qParams ? `'${escapeSql(qParams)}'` : "NULL"},
            request_payload = ${rPayload ? `'${escapeSql(rPayload)}'` : "NULL"},
            example_request = ${exReq ? `'${escapeSql(exReq)}'` : "NULL"},
            example_response = ${exRes ? `'${escapeSql(exRes)}'` : "NULL"},
            headers = ${hdrs ? `'${escapeSql(hdrs)}'` : "NULL"},
            updated_at = CURRENT_TIMESTAMP
          WHERE method = '${escapeSql(api.method)}' AND endpoint = '${escapeSql(api.endpoint)}';
        END
        ELSE
        BEGIN
          INSERT INTO api_catalog (
            module, name, method, endpoint, description, 
            query_params, request_payload, example_request, example_response, headers,
            created_at, updated_at
          ) VALUES (
            '${escapeSql(api.module)}',
            '${escapeSql(api.name)}',
            '${escapeSql(api.method)}',
            '${escapeSql(api.endpoint)}',
            ${api.description ? `'${escapeSql(api.description)}'` : "NULL"},
            ${qParams ? `'${escapeSql(qParams)}'` : "NULL"},
            ${rPayload ? `'${escapeSql(rPayload)}'` : "NULL"},
            ${exReq ? `'${escapeSql(exReq)}'` : "NULL"},
            ${exRes ? `'${escapeSql(exRes)}'` : "NULL"},
            ${hdrs ? `'${escapeSql(hdrs)}'` : "NULL"},
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
          );
        END
      `);

      syncedCount++;
    }

    console.log(`✅ [ApiCatalogService] Successfully synced ${syncedCount} APIs to MSSQL database.`);
    return {
      success: true,
      syncedCount,
      totalCatalog: ALL_APP_APIS.length,
      message: `Successfully synchronized and stored ${syncedCount} application APIs in the database.`,
    };
  } catch (error: any) {
    console.error("[ApiCatalogService] Error syncing APIs to DB:", error);
    throw error;
  }
}

/**
 * Retrieves all stored APIs from the database with filtering and search
 */
export async function getApiCatalogFromDb(query: ApiCatalogFilterQuery = {}): Promise<{
  success: boolean;
  total: number;
  apis: ApiCatalogEntry[];
  stats: ApiCatalogStats;
}> {
  try {
    // Check if table exists
    const checkTable = await prisma.$queryRawUnsafe<any[]>(`
      SELECT 1 FROM sys.tables WHERE name = 'api_catalog'
    `);

    if (checkTable.length === 0) {
      // If table doesn't exist yet, seed it!
      await syncApiCatalogToDb();
    }

    let sqlQuery = `
      SELECT 
        id,
        module,
        name,
        method,
        endpoint,
        description,
        query_params,
        request_payload,
        example_request,
        example_response,
        headers,
        created_at,
        updated_at
      FROM api_catalog
      WHERE 1=1
    `;

    if (query.module && query.module !== "ALL") {
      sqlQuery += ` AND module = '${escapeSql(query.module)}'`;
    }

    if (query.method && query.method !== "ALL") {
      sqlQuery += ` AND method = '${escapeSql(query.method.toUpperCase())}'`;
    }

    if (query.search && query.search.trim()) {
      const s = escapeSql(query.search.trim().toLowerCase());
      sqlQuery += ` AND (LOWER(name) LIKE '%${s}%' OR LOWER(endpoint) LIKE '%${s}%' OR LOWER(description) LIKE '%${s}%' OR LOWER(module) LIKE '%${s}%')`;
    }

    sqlQuery += ` ORDER BY module ASC, method ASC, endpoint ASC`;

    const rawRows = await prisma.$queryRawUnsafe<any[]>(sqlQuery);

    const apis: ApiCatalogEntry[] = rawRows.map((r) => {
      let queryParams: any = undefined;
      let requestPayload: any = undefined;
      let exampleRequest: any = undefined;
      let exampleResponse: any = undefined;
      let headers: any = undefined;

      try {
        if (r.query_params) queryParams = JSON.parse(r.query_params);
      } catch {}

      try {
        if (r.request_payload) requestPayload = JSON.parse(r.request_payload);
      } catch {}

      try {
        if (r.example_request) exampleRequest = JSON.parse(r.example_request);
      } catch {}

      try {
        if (r.example_response) exampleResponse = JSON.parse(r.example_response);
      } catch {}

      try {
        if (r.headers) headers = JSON.parse(r.headers);
      } catch {}

      return {
        id: r.id,
        module: r.module,
        name: r.name,
        method: r.method,
        endpoint: r.endpoint,
        description: r.description,
        queryParams,
        requestPayload,
        exampleRequest: exampleRequest || { url: r.endpoint },
        exampleResponse: exampleResponse || { success: true },
        headers,
      };
    });

    // Compute stats
    const allModulesSet = new Set<string>();
    let getCount = 0;
    let postCount = 0;
    let delCount = 0;
    let putCount = 0;

    for (const a of ALL_APP_APIS) {
      allModulesSet.add(a.module);
      if (a.method === "GET") getCount++;
      else if (a.method === "POST") postCount++;
      else if (a.method === "DELETE") delCount++;
      else if (a.method === "PUT") putCount++;
    }

    const stats: ApiCatalogStats = {
      totalApis: ALL_APP_APIS.length,
      totalModules: allModulesSet.size,
      byMethod: {
        GET: getCount,
        POST: postCount,
        DELETE: delCount,
        PUT: putCount,
      },
      modules: Array.from(allModulesSet).sort(),
    };

    return {
      success: true,
      total: apis.length,
      apis,
      stats,
    };
  } catch (error: any) {
    console.error("[ApiCatalogService] Error fetching APIs:", error);
    // Graceful fallback to static ALL_APP_APIS if DB is temporarily unreachable
    const allModulesSet = new Set(ALL_APP_APIS.map((a) => a.module));
    return {
      success: true,
      total: ALL_APP_APIS.length,
      apis: ALL_APP_APIS,
      stats: {
        totalApis: ALL_APP_APIS.length,
        totalModules: allModulesSet.size,
        byMethod: {
          GET: ALL_APP_APIS.filter((a) => a.method === "GET").length,
          POST: ALL_APP_APIS.filter((a) => a.method === "POST").length,
          DELETE: ALL_APP_APIS.filter((a) => a.method === "DELETE").length,
          PUT: ALL_APP_APIS.filter((a) => a.method === "PUT").length,
        },
        modules: Array.from(allModulesSet).sort(),
      },
    };
  }
}
