import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache, setAggSaleDaySummaryReady } from "../../../utils/cache";
import { getDailyMarginReportData } from "./daily-margin.service";
import { getDailyImportLocalSaleContData } from "./daily-import-local-sale-cont.service";
import { fetchItemMarginComparisonData } from "./item-margin-comparison.service";

let isRefreshingSummary = false;

/**
 * Refresh `agg_sale_day_dept_summary` from `agg_sale_day` + `items`.
 * If startDate/endDate are provided, only refreshes that date window (fast incremental update).
 */
export async function refreshAggSaleDayDeptSummary(
  startDate?: string,
  endDate?: string
): Promise<{ rowsInserted: number; durationMs: number }> {
  if (isRefreshingSummary) return { rowsInserted: 0, durationMs: 0 };
  isRefreshingSummary = true;
  const t0 = Date.now();

  try {
    if (startDate && endDate) {
      await prisma.$executeRaw(
        Prisma.sql`DELETE FROM agg_sale_day_dept_summary WHERE sale_date >= ${startDate} AND sale_date <= ${endDate}`
      );
      await prisma.$executeRaw(Prisma.sql`
        INSERT INTO agg_sale_day_dept_summary (
          sale_date, store_code, department, category, sub_category,
          sourcing, net_sale_incl_coupon, margin_value_incl_coupon, outlier_safe
        )
        SELECT
          a.sale_date,
          a.store_code,
          LEFT(ISNULL(i.department, ''), 150) AS department,
          LEFT(ISNULL(i.category, ''), 150) AS category,
          LEFT(ISNULL(i.sub_category, ''), 150) AS sub_category,
          CASE
            WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
            ELSE 'LOCAL'
          END AS sourcing,
          SUM(a.net_sale_incl_coupon) AS net_sale_incl_coupon,
          SUM(a.margin_value_incl_coupon) AS margin_value_incl_coupon,
          CASE
            WHEN ABS(a.cogs_value) < 100000000 AND ABS(a.margin_value_incl_coupon) < 100000000 THEN 1
            ELSE 0
          END AS outlier_safe
        FROM agg_sale_day a WITH (NOLOCK)
        LEFT JOIN items i WITH (NOLOCK) ON i.item_code = a.item_code
        WHERE a.sale_date >= ${startDate} AND a.sale_date <= ${endDate}
        GROUP BY
          a.sale_date,
          a.store_code,
          LEFT(ISNULL(i.department, ''), 150),
          LEFT(ISNULL(i.category, ''), 150),
          LEFT(ISNULL(i.sub_category, ''), 150),
          CASE
            WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
            ELSE 'LOCAL'
          END,
          CASE
            WHEN ABS(a.cogs_value) < 100000000 AND ABS(a.margin_value_incl_coupon) < 100000000 THEN 1
            ELSE 0
          END
        OPTION (HASH GROUP, HASH JOIN)
      `);
    } else {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE agg_sale_day_dept_summary`);
      const rangeRes = await prisma.$queryRawUnsafe<Array<{ minD: Date | null; maxD: Date | null }>>(
        `SELECT MIN(sale_date) AS minD, MAX(sale_date) AS maxD FROM agg_sale_day WITH (NOLOCK)`
      );
      const minD = rangeRes?.[0]?.minD ? new Date(rangeRes[0].minD) : null;
      const maxD = rangeRes?.[0]?.maxD ? new Date(rangeRes[0].maxD) : null;

      if (minD && maxD) {
        const fmt = (d: Date) => d.toISOString().slice(0, 10);
        const cur = new Date(Date.UTC(minD.getUTCFullYear(), minD.getUTCMonth(), minD.getUTCDate()));
        const endUtc = new Date(Date.UTC(maxD.getUTCFullYear(), maxD.getUTCMonth(), maxD.getUTCDate()));
        while (cur <= endUtc) {
          const chunkStart = fmt(cur);
          cur.setUTCDate(cur.getUTCDate() + 14);
          const chunkEnd = fmt(cur > endUtc ? endUtc : cur);
          cur.setUTCDate(cur.getUTCDate() + 1);

          await prisma.$executeRaw(Prisma.sql`
            INSERT INTO agg_sale_day_dept_summary (
              sale_date, store_code, department, category, sub_category,
              sourcing, net_sale_incl_coupon, margin_value_incl_coupon, outlier_safe
            )
            SELECT
              a.sale_date,
              a.store_code,
              LEFT(ISNULL(i.department, ''), 150) AS department,
              LEFT(ISNULL(i.category, ''), 150) AS category,
              LEFT(ISNULL(i.sub_category, ''), 150) AS sub_category,
              CASE
                WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
                ELSE 'LOCAL'
              END AS sourcing,
              SUM(a.net_sale_incl_coupon) AS net_sale_incl_coupon,
              SUM(a.margin_value_incl_coupon) AS margin_value_incl_coupon,
              CASE
                WHEN ABS(a.cogs_value) < 100000000 AND ABS(a.margin_value_incl_coupon) < 100000000 THEN 1
                ELSE 0
              END AS outlier_safe
            FROM agg_sale_day a WITH (NOLOCK)
            LEFT JOIN items i WITH (NOLOCK) ON i.item_code = a.item_code
            WHERE a.sale_date >= ${chunkStart} AND a.sale_date <= ${chunkEnd}
            GROUP BY
              a.sale_date,
              a.store_code,
              LEFT(ISNULL(i.department, ''), 150),
              LEFT(ISNULL(i.category, ''), 150),
              LEFT(ISNULL(i.sub_category, ''), 150),
              CASE
                WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
                ELSE 'LOCAL'
              END,
              CASE
                WHEN ABS(a.cogs_value) < 100000000 AND ABS(a.margin_value_incl_coupon) < 100000000 THEN 1
                ELSE 0
              END
            OPTION (HASH GROUP, HASH JOIN)
          `);
        }
      }
    }

    const cntRes = await prisma.$queryRawUnsafe<Array<{ cnt: number }>>(
      `SELECT COUNT(*) AS cnt FROM agg_sale_day_dept_summary WITH (NOLOCK)`
    );
    const rowsInserted = Number(cntRes?.[0]?.cnt || 0);
    setAggSaleDaySummaryReady(rowsInserted > 0);
    const durationMs = Date.now() - t0;
    console.log(
      `[SummaryTable] agg_sale_day_dept_summary refreshed (${rowsInserted} rows) in ${durationMs}ms`
    );
    return { rowsInserted, durationMs };
  } catch (err: any) {
    console.warn("[SummaryTable] Refresh notice:", err?.message || err);
    return { rowsInserted: 0, durationMs: Date.now() - t0 };
  } finally {
    isRefreshingSummary = false;
  }
}

/**
 * Check if `agg_sale_day_dept_summary` is populated; if empty, build it in background.
 */
export async function ensureAggSaleDayDeptSummaryPopulated(): Promise<void> {
  try {
    const res = await prisma.$queryRawUnsafe<Array<{ cnt: number }>>(
      `SELECT TOP 1 1 AS cnt FROM agg_sale_day_dept_summary WITH (NOLOCK)`
    );
    if (res && res.length > 0) {
      setAggSaleDaySummaryReady(true);
      return;
    }
    await refreshAggSaleDayDeptSummary();
  } catch (err: any) {
    console.warn("[SummaryTable] Init check notice:", err?.message || err);
  }
}

/**
 * Pre-warm default report caches in background so initial dashboard/report opens are instant.
 */
export async function warmReportCaches(): Promise<void> {
  try {
    await Promise.allSettled([
      getDailyMarginReportData({}),
      getDailyImportLocalSaleContData({}),
      fetchItemMarginComparisonData({ page: 1, limit: 100 }),
    ]);
    console.log("🔥 Report caches pre-warmed.");
  } catch (err: any) {
    console.warn("[CacheWarm] Notice:", err?.message || err);
  }
}

export function clearAndWarmCaches(): void {
  summaryCache.clear();
  warmReportCaches().catch(() => {});
}
