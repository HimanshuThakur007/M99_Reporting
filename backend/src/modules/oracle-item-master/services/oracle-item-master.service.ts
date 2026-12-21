import prisma from "../../../database/prisma";

export interface OracleItemMasterQuery {
  page?: number;
  limit?: number;
  departments?: string;
  brands?: string;
  statuses?: string;
  impLocals?: string;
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

  return where;
}

export async function getOracleItemMasterData(query: OracleItemMasterQuery) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(1000, Math.max(1, Number(query.limit) || 100));
  const skip = (page - 1) * limit;

  const where = buildOracleItemMasterWhere(query);

  const [
    totalRecords,
    data,
    activeCount,
    deptGroups,
    brandGroups,
    statusGroups,
    impLocalGroups,
    latestSync,
  ] = await Promise.all([
    prisma.oracleItemMaster.count({ where }),
    prisma.oracleItemMaster.findMany({
      where,
      skip,
      take: limit,
      orderBy: { id: "desc" },
    }),
    prisma.oracleItemMaster.count({
      where: {
        ...where,
        itmInventoryItemStatusCode: "Active",
      },
    }),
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
  ]);

  const departments = deptGroups
    .map((d) => d.catDepartment)
    .filter((v): v is string => Boolean(v));
  const brands = brandGroups
    .map((b) => b.effiBrand)
    .filter((v): v is string => Boolean(v));
  const statuses = statusGroups
    .map((s) => s.itmInventoryItemStatusCode)
    .filter((v): v is string => Boolean(v));
  const impLocals = impLocalGroups
    .map((i) => i.effiImpLocal)
    .filter((v): v is string => Boolean(v));

  return {
    success: true,
    data,
    totalRecords,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalRecords / limit)),
    summary: {
      totalItems: totalRecords,
      activeItems: activeCount,
      uniqueDepartments: departments.length,
      uniqueBrands: brands.length,
      lastSyncedAt: latestSync?.syncedAt || null,
      uploadBatchId: latestSync?.uploadBatchId || null,
    },
    filterOptions: {
      departments,
      brands,
      statuses,
      impLocals,
    },
  };
}

export async function getOracleItemMasterExportRows(
  query: OracleItemMasterQuery
) {
  const where = buildOracleItemMasterWhere(query);
  return prisma.oracleItemMaster.findMany({
    where,
    orderBy: { id: "desc" },
  });
}
