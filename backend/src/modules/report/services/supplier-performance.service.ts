import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import { getDynamicDcsiFiscalContext } from "./monthly-dcsi-ason.service";
import { partitionComparisonMonthsBySource } from "./dept-sale-comparison.service";

export interface SupplierPerformanceQuery {
  sourcing?: string;
}

export interface SupplierPerformanceRow {
  vendorRank: number;
  supplierName: string;
  importLocal: "IMPORT" | "LOCAL";
  activeSkuCount: number;
  inactiveSkuCount: number;
  otherStatusSkuCount: number;
  totalSkuCount: number;
  activeSaleQty: number;
  inactiveSaleQty: number;
  otherStatusSaleQty: number;
  totalSaleQty: number;
  activeSaleValue: number;
  inactiveSaleValue: number;
  otherStatusSaleValue: number;
  totalSaleValue: number;
}

export interface SupplierPerformanceSummary {
  totalSuppliers: number;
  activeSkuCount: number;
  inactiveSkuCount: number;
  otherStatusSkuCount: number;
  totalSkuCount: number;
  activeSaleQty: number;
  inactiveSaleQty: number;
  otherStatusSaleQty: number;
  totalSaleQty: number;
  activeSaleValue: number;
  inactiveSaleValue: number;
  otherStatusSaleValue: number;
  totalSaleValue: number;
  importSuppliersCount: number;
  localSuppliersCount: number;
  importSaleValue: number;
  localSaleValue: number;
}

interface RawSkuRow {
  supplierName: string;
  importLocal: "IMPORT" | "LOCAL";
  activeSkuCount: number;
  inactiveSkuCount: number;
  otherStatusSkuCount: number;
  totalSkuCount: number;
}

interface RawSaleRow {
  supplierName: string;
  importLocal: "IMPORT" | "LOCAL";
  activeSaleQty: number;
  inactiveSaleQty: number;
  otherStatusSaleQty: number;
  activeSaleValue: number;
  inactiveSaleValue: number;
  otherStatusSaleValue: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function getSupplierPerformanceData(
  query: SupplierPerformanceQuery = {}
): Promise<{
  fyStartYear: number;
  rows: SupplierPerformanceRow[];
  summary: SupplierPerformanceSummary;
}> {
  const sourcingFilter = (query.sourcing || "ALL").trim().toUpperCase();
  const { fyStartYear, asmYearMonths } = getDynamicDcsiFiscalContext();

  const cacheKey = `supplier_performance:${fyStartYear}:${sourcingFilter}`;
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  const { asmYms, asdYms } = await partitionComparisonMonthsBySource(asmYearMonths);

  const sourcingSql =
    sourcingFilter === "IMPORT" || sourcingFilter === "LOCAL"
      ? Prisma.sql`AND CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END = ${sourcingFilter}`
      : Prisma.empty;

  const skuSourcingSql =
    sourcingFilter === "IMPORT" || sourcingFilter === "LOCAL"
      ? Prisma.sql`WHERE CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END = ${sourcingFilter}`
      : Prisma.empty;

  const querySales = (table: "agg_sale_month" | "agg_sale_day", yms: number[]) =>
    yms.length > 0
      ? prisma.$queryRaw<RawSaleRow[]>(Prisma.sql`
          SELECT
            COALESCE(NULLIF(LTRIM(RTRIM(CAST(i.supplier_name AS NVARCHAR(500)))), ''), 'UNASSIGNED') AS supplierName,
            CASE
              WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
              ELSE 'LOCAL'
            END AS importLocal,
            SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(i.active_inactive, '')))) = 'ACTIVE' THEN a.sale_qty ELSE 0 END) AS activeSaleQty,
            SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(i.active_inactive, '')))) = 'INACTIVE' THEN a.sale_qty ELSE 0 END) AS inactiveSaleQty,
            SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(i.active_inactive, '')))) NOT IN ('ACTIVE', 'INACTIVE') THEN a.sale_qty ELSE 0 END) AS otherStatusSaleQty,
            SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(i.active_inactive, '')))) = 'ACTIVE' THEN a.net_sale_value ELSE 0 END) AS activeSaleValue,
            SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(i.active_inactive, '')))) = 'INACTIVE' THEN a.net_sale_value ELSE 0 END) AS inactiveSaleValue,
            SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(i.active_inactive, '')))) NOT IN ('ACTIVE', 'INACTIVE') THEN a.net_sale_value ELSE 0 END) AS otherStatusSaleValue
          FROM ${Prisma.raw(table)} a WITH (NOLOCK)
          LEFT JOIN items i WITH (NOLOCK) ON i.item_code = a.item_code
          WHERE a.fin_year_month IN (${Prisma.join(yms)})
            ${sourcingSql}
          GROUP BY
            COALESCE(NULLIF(LTRIM(RTRIM(CAST(i.supplier_name AS NVARCHAR(500)))), ''), 'UNASSIGNED'),
            CASE
              WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
              ELSE 'LOCAL'
            END
          OPTION (HASH GROUP, HASH JOIN)
        `)
      : Promise.resolve([]);

  const [skuRows, asmSaleRows, asdSaleRows] = await Promise.all([
    prisma.$queryRaw<RawSkuRow[]>(Prisma.sql`
      SELECT
        COALESCE(NULLIF(LTRIM(RTRIM(CAST(supplier_name AS NVARCHAR(500)))), ''), 'UNASSIGNED') AS supplierName,
        CASE
          WHEN UPPER(LTRIM(RTRIM(ISNULL(exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
          ELSE 'LOCAL'
        END AS importLocal,
        SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(active_inactive, '')))) = 'ACTIVE' THEN 1 ELSE 0 END) AS activeSkuCount,
        SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(active_inactive, '')))) = 'INACTIVE' THEN 1 ELSE 0 END) AS inactiveSkuCount,
        SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(active_inactive, '')))) NOT IN ('ACTIVE', 'INACTIVE') THEN 1 ELSE 0 END) AS otherStatusSkuCount,
        COUNT(*) AS totalSkuCount
      FROM items WITH (NOLOCK)
      ${skuSourcingSql}
      GROUP BY
        COALESCE(NULLIF(LTRIM(RTRIM(CAST(supplier_name AS NVARCHAR(500)))), ''), 'UNASSIGNED'),
        CASE
          WHEN UPPER(LTRIM(RTRIM(ISNULL(exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
          ELSE 'LOCAL'
        END
    `),
    querySales("agg_sale_month", asmYms),
    querySales("agg_sale_day", asdYms),
  ]);

  const map = new Map<string, SupplierPerformanceRow>();
  const getOrCreate = (
    supplierName: string,
    importLocal: "IMPORT" | "LOCAL"
  ): SupplierPerformanceRow => {
    const key = `${supplierName}||${importLocal}`;
    let row = map.get(key);
    if (!row) {
      row = {
        vendorRank: 0,
        supplierName,
        importLocal,
        activeSkuCount: 0,
        inactiveSkuCount: 0,
        otherStatusSkuCount: 0,
        totalSkuCount: 0,
        activeSaleQty: 0,
        inactiveSaleQty: 0,
        otherStatusSaleQty: 0,
        totalSaleQty: 0,
        activeSaleValue: 0,
        inactiveSaleValue: 0,
        otherStatusSaleValue: 0,
        totalSaleValue: 0,
      };
      map.set(key, row);
    }
    return row;
  };

  for (const r of skuRows || []) {
    const row = getOrCreate(
      String(r.supplierName || "UNASSIGNED"),
      r.importLocal === "IMPORT" ? "IMPORT" : "LOCAL"
    );
    row.activeSkuCount += Number(r.activeSkuCount || 0);
    row.inactiveSkuCount += Number(r.inactiveSkuCount || 0);
    row.otherStatusSkuCount += Number(r.otherStatusSkuCount || 0);
    row.totalSkuCount += Number(r.totalSkuCount || 0);
  }

  for (const r of [...(asmSaleRows || []), ...(asdSaleRows || [])]) {
    const row = getOrCreate(
      String(r.supplierName || "UNASSIGNED"),
      r.importLocal === "IMPORT" ? "IMPORT" : "LOCAL"
    );
    row.activeSaleQty = round2(row.activeSaleQty + Number(r.activeSaleQty || 0));
    row.inactiveSaleQty = round2(row.inactiveSaleQty + Number(r.inactiveSaleQty || 0));
    row.otherStatusSaleQty = round2(
      row.otherStatusSaleQty + Number(r.otherStatusSaleQty || 0)
    );
    row.activeSaleValue = round2(
      row.activeSaleValue + Number(r.activeSaleValue || 0)
    );
    row.inactiveSaleValue = round2(
      row.inactiveSaleValue + Number(r.inactiveSaleValue || 0)
    );
    row.otherStatusSaleValue = round2(
      row.otherStatusSaleValue + Number(r.otherStatusSaleValue || 0)
    );
  }

  const rows = Array.from(map.values())
    .map((r) => ({
      ...r,
      totalSaleQty: round2(
        r.activeSaleQty + r.inactiveSaleQty + r.otherStatusSaleQty
      ),
      totalSaleValue: round2(
        r.activeSaleValue + r.inactiveSaleValue + r.otherStatusSaleValue
      ),
    }))
    .filter((r) => r.totalSkuCount > 0 || r.totalSaleQty !== 0 || r.totalSaleValue !== 0)
    .sort((a, b) => b.totalSaleValue - a.totalSaleValue);

  rows.forEach((r, idx) => {
    r.vendorRank = idx + 1;
  });

  const summary: SupplierPerformanceSummary = {
    totalSuppliers: rows.length,
    activeSkuCount: 0,
    inactiveSkuCount: 0,
    otherStatusSkuCount: 0,
    totalSkuCount: 0,
    activeSaleQty: 0,
    inactiveSaleQty: 0,
    otherStatusSaleQty: 0,
    totalSaleQty: 0,
    activeSaleValue: 0,
    inactiveSaleValue: 0,
    otherStatusSaleValue: 0,
    totalSaleValue: 0,
    importSuppliersCount: 0,
    localSuppliersCount: 0,
    importSaleValue: 0,
    localSaleValue: 0,
  };

  for (const r of rows) {
    summary.activeSkuCount += r.activeSkuCount;
    summary.inactiveSkuCount += r.inactiveSkuCount;
    summary.otherStatusSkuCount += r.otherStatusSkuCount;
    summary.totalSkuCount += r.totalSkuCount;
    summary.activeSaleQty = round2(summary.activeSaleQty + r.activeSaleQty);
    summary.inactiveSaleQty = round2(summary.inactiveSaleQty + r.inactiveSaleQty);
    summary.otherStatusSaleQty = round2(
      summary.otherStatusSaleQty + r.otherStatusSaleQty
    );
    summary.totalSaleQty = round2(summary.totalSaleQty + r.totalSaleQty);
    summary.activeSaleValue = round2(summary.activeSaleValue + r.activeSaleValue);
    summary.inactiveSaleValue = round2(
      summary.inactiveSaleValue + r.inactiveSaleValue
    );
    summary.otherStatusSaleValue = round2(
      summary.otherStatusSaleValue + r.otherStatusSaleValue
    );
    summary.totalSaleValue = round2(summary.totalSaleValue + r.totalSaleValue);
    if (r.importLocal === "IMPORT") {
      summary.importSuppliersCount += 1;
      summary.importSaleValue = round2(summary.importSaleValue + r.totalSaleValue);
    } else {
      summary.localSuppliersCount += 1;
      summary.localSaleValue = round2(summary.localSaleValue + r.totalSaleValue);
    }
  }

  const result = { fyStartYear, rows, summary };
  summaryCache.set(cacheKey, result);
  return result;
}
