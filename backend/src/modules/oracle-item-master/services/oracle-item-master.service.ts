import sql from "mssql";
import type { Response } from "express";
import type ExcelJS from "exceljs";
import prisma, { buildMssqlConfig } from "../../../database/prisma";

export interface OracleItemMasterQuery {
  page?: number;
  limit?: number;
  departments?: string;
  brands?: string;
  statuses?: string;
  impLocals?: string;
  itemType?: string;
}

function parseMultiValues(raw?: string): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

export function buildOracleItemMasterWhere(query: OracleItemMasterQuery) {
  const where: any = {};

  const depts = parseMultiValues(query.departments);
  if (depts.length > 0) {
    where.catDepartment = depts.length === 1 ? depts[0] : { in: depts };
  }

  const brands = parseMultiValues(query.brands);
  if (brands.length > 0) {
    where.effiBrand = brands.length === 1 ? brands[0] : { in: brands };
  }

  const statuses = parseMultiValues(query.statuses);
  if (statuses.length > 0) {
    where.itmInventoryItemStatusCode =
      statuses.length === 1 ? statuses[0] : { in: statuses };
  }

  const impLocals = parseMultiValues(query.impLocals);
  if (impLocals.length > 0) {
    where.effiImpLocal = impLocals.length === 1 ? impLocals[0] : { in: impLocals };
  }

  const itemType = String(query.itemType || "").trim().toLowerCase();
  if (itemType === "trading") {
    where.itemType = "Trading";
  } else if (
    itemType === "non_trading" ||
    itemType === "non-trading" ||
    itemType === "nontrading" ||
    itemType === "non trading"
  ) {
    where.itemType = { contains: "Non" };
  } else if (query.itemType && query.itemType.trim()) {
    where.itemType = query.itemType.trim();
  }

  return where;
}

interface OracleMetaCache {
  filterOptions: {
    departments: string[];
    brands: string[];
    statuses: string[];
    impLocals: string[];
  };
  latestSync: {
    syncedAt: Date | null;
    uploadBatchId: string | null;
  };
  cachedAt: number;
}

const META_CACHE_TTL_MS = 5 * 60 * 1000;
let oracleMetaCache: OracleMetaCache | null = null;
let oracleMetaPromise: Promise<OracleMetaCache> | null = null;

export function invalidateOracleItemMasterMetaCache(): void {
  oracleMetaCache = null;
}

async function getOracleMeta(): Promise<OracleMetaCache> {
  if (oracleMetaCache && Date.now() - oracleMetaCache.cachedAt < META_CACHE_TTL_MS) {
    return oracleMetaCache;
  }
  if (oracleMetaPromise) {
    return oracleMetaPromise;
  }

  oracleMetaPromise = Promise.all([
    prisma.oracleItemMaster.groupBy({
      by: ["catDepartment"],
      where: { catDepartment: { not: null } },
      orderBy: { catDepartment: "asc" },
    }),
    prisma.oracleItemMaster.groupBy({
      by: ["effiBrand"],
      where: { effiBrand: { not: null } },
      orderBy: { effiBrand: "asc" },
    }),
    prisma.oracleItemMaster.groupBy({
      by: ["itmInventoryItemStatusCode"],
      where: { itmInventoryItemStatusCode: { not: null } },
      orderBy: { itmInventoryItemStatusCode: "asc" },
    }),
    prisma.oracleItemMaster.groupBy({
      by: ["effiImpLocal"],
      where: { effiImpLocal: { not: null } },
      orderBy: { effiImpLocal: "asc" },
    }),
    prisma.oracleItemMaster.findFirst({
      orderBy: { syncedAt: "desc" },
      select: { syncedAt: true, uploadBatchId: true },
    }),
  ])
    .then(([deptGroups, brandGroups, statusGroups, impLocalGroups, latestSync]) => {
      const result: OracleMetaCache = {
        filterOptions: {
          departments: deptGroups
            .map((d) => d.catDepartment)
            .filter((v): v is string => Boolean(v)),
          brands: brandGroups
            .map((b) => b.effiBrand)
            .filter((v): v is string => Boolean(v)),
          statuses: statusGroups
            .map((s) => s.itmInventoryItemStatusCode)
            .filter((v): v is string => Boolean(v)),
          impLocals: impLocalGroups
            .map((i) => i.effiImpLocal)
            .filter((v): v is string => Boolean(v)),
        },
        latestSync: {
          syncedAt: latestSync?.syncedAt ?? null,
          uploadBatchId: latestSync?.uploadBatchId ?? null,
        },
        cachedAt: Date.now(),
      };
      oracleMetaCache = result;
      return result;
    })
    .finally(() => {
      oracleMetaPromise = null;
    });

  return oracleMetaPromise;
}

function buildPrismaSelect(allowedColumns?: string[] | null) {
  if (!allowedColumns || allowedColumns.length === 0) {
    return undefined;
  }
  const select: Record<string, true> = { id: true };
  for (const col of allowedColumns) {
    const trimmed = String(col).trim();
    if (trimmed) {
      select[trimmed] = true;
    }
  }
  return select;
}

export async function getOracleItemMasterData(
  query: OracleItemMasterQuery,
  allowedColumns?: string[] | null
) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(1000, Math.max(1, Number(query.limit) || 100));
  const skip = (page - 1) * limit;

  const where = buildOracleItemMasterWhere(query);
  const select = buildPrismaSelect(allowedColumns);

  const [totalRecords, data, meta] = await Promise.all([
    prisma.oracleItemMaster.count({ where }),
    prisma.oracleItemMaster.findMany({
      where,
      ...(select ? { select } : {}),
      skip,
      take: limit,
      orderBy: { id: "desc" },
    }),
    getOracleMeta(),
  ]);

  const { filterOptions, latestSync } = meta;

  return {
    success: true,
    data,
    totalRecords,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalRecords / limit)),
    summary: {
      totalItems: totalRecords,
      activeItems: 0,
      uniqueDepartments: filterOptions.departments.length,
      uniqueBrands: filterOptions.brands.length,
      lastSyncedAt: latestSync.syncedAt,
      uploadBatchId: latestSync.uploadBatchId,
    },
    filterOptions,
  };
}

function addInClause(
  request: sql.Request,
  conditions: string[],
  column: string,
  values: string[],
  prefix: string
) {
  if (values.length === 0) return;
  if (values.length === 1) {
    const paramName = `${prefix}0`;
    request.input(paramName, sql.NVarChar, values[0]);
    conditions.push(`[${column}] = @${paramName}`);
    return;
  }
  const placeholders = values.map((val, idx) => {
    const paramName = `${prefix}${idx}`;
    request.input(paramName, sql.NVarChar, val);
    return `@${paramName}`;
  });
  conditions.push(`[${column}] IN (${placeholders.join(", ")})`);
}

let sharedExportPool: sql.ConnectionPool | null = null;
let sharedExportPoolPromise: Promise<sql.ConnectionPool> | null = null;

async function getSharedExportPool(): Promise<sql.ConnectionPool> {
  if (sharedExportPool && sharedExportPool.connected) {
    return sharedExportPool;
  }
  if (!sharedExportPoolPromise) {
    sharedExportPoolPromise = new sql.ConnectionPool(buildMssqlConfig())
      .connect()
      .then((pool) => {
        sharedExportPool = pool;
        pool.on("error", () => {
          if (sharedExportPool === pool) {
            sharedExportPool = null;
          }
        });
        return pool;
      })
      .finally(() => {
        sharedExportPoolPromise = null;
      });
  }
  return sharedExportPoolPromise;
}

export async function streamOracleItemMasterExcel(params: {
  query: OracleItemMasterQuery;
  exportCols: string[];
  worksheet: ExcelJS.Worksheet;
  res: Response;
}): Promise<void> {
  const { query, exportCols, worksheet, res } = params;
  const pool = await getSharedExportPool();

  const request = pool.request();
  request.stream = true;

  const conditions: string[] = [];
  addInClause(request, conditions, "cat_department", parseMultiValues(query.departments), "dept");
  addInClause(request, conditions, "effi_brand", parseMultiValues(query.brands), "brand");
  addInClause(
    request,
    conditions,
    "itm_inventory_item_status_code",
    parseMultiValues(query.statuses),
    "status"
  );
  addInClause(request, conditions, "effi_imp_local", parseMultiValues(query.impLocals), "implocal");

  const itemType = String(query.itemType || "").trim().toLowerCase();
  if (itemType === "trading") {
    request.input("itemType", sql.NVarChar, "Trading");
    conditions.push("[item_type] = @itemType");
  } else if (
    itemType === "non_trading" ||
    itemType === "non-trading" ||
    itemType === "nontrading" ||
    itemType === "non trading"
  ) {
    conditions.push("[item_type] LIKE '%Non%'");
  } else if (query.itemType && query.itemType.trim()) {
    request.input("itemType", sql.NVarChar, query.itemType.trim());
    conditions.push("[item_type] = @itemType");
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const selectColsSql = exportCols.map((c) => `[${c}]`).join(", ");
  const sqlText = `SELECT ${selectColsSql} FROM oracle_item_master ${whereSql} ORDER BY id DESC`;

  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      request.removeAllListeners();
    };

    request.on("row", (row: Record<string, unknown>) => {
      const values = exportCols.map((col) => row[col] ?? "");
      worksheet.addRow(values).commit();
    });

    request.on("error", (err: Error) => {
      cleanup();
      reject(err);
    });

    request.on("done", () => {
      cleanup();
      resolve();
    });

    res.once("close", () => {
      request.cancel();
    });

    request.query(sqlText);
  });
}
