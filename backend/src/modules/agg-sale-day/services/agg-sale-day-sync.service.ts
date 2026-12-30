import sql from "mssql";
import { logicDb } from "../../../database/external";
import prisma from "../../../database/prisma";
import {
  refreshAggSaleDayDeptSummary,
  clearAndWarmCaches,
} from "../../report/services/summary-refresh.service";
import { detectLogicFinYearSuffix } from "../../report/services/logic-achievement.service";
import {
  markCheckpointInProgress,
  markCheckpointCompleted,
  markCheckpointFailed,
} from "../../sync/services/sync-checkpoint.service";
import {
  createAsyncMutex,
  withDbRetry,
  toFiniteNumber,
  bulkReplaceTableRows,
  parseUtcDateOnly,
  BulkColumnDef,
} from "../../../utils/syncDbHelpers";

const AGG_SALE_DAY_BULK_COLUMNS: BulkColumnDef[] = [
  { name: "sale_date", type: sql.Date },
  { name: "day_no", type: sql.Int },
  { name: "week_no", type: sql.Int },
  { name: "fin_month_no", type: sql.Int },
  { name: "fin_year", type: sql.Int },
  { name: "fin_year_month", type: sql.Int },
  { name: "store_code", type: sql.Int },
  { name: "item_code", type: sql.NVarChar(1000) },
  { name: "sale_qty", type: sql.Float },
  { name: "gross_sale_value", type: sql.Float },
  { name: "discount_value", type: sql.Float },
  { name: "coupon_value", type: sql.Float },
  { name: "net_sale_value", type: sql.Float },
  { name: "gst_value", type: sql.Float },
  { name: "cogs_value", type: sql.Float },
  { name: "net_sale_incl_coupon", type: sql.Float },
  { name: "margin_value_incl_coupon", type: sql.Float },
  { name: "margin_pct_incl_coupon", type: sql.Float, nullable: true },
  { name: "created_at", type: sql.DateTime2 },
  { name: "updated_at", type: sql.DateTime2 },
];

const aggSaleDayWriteMutex = createAsyncMutex();

export interface SyncAggSaleDayOptions {
  finYear?: string;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  branchCode?: number; // Optional store filter
  chunkDays?: number; // Days per query batch, default 1
  retentionDays?: number; // Retention window in days, default 90
}

export interface SyncAggSaleDayResult {
  success: boolean;
  message: string;
  totalSyncedRows: number;
  purgedOldRows: number;
  retentionCutoffDate: string;
  datesProcessed: {
    startDate: string;
    endDate: string;
    rowsCount: number;
    durationMs: number;
  }[];
  totalDurationMs: number;
}

let isSyncingAggSaleDayGlobal = false;
let currentSyncProgress: {
  startedAt: string;
  currentDateRange: string;
  chunkIndex: number;
  totalChunks: number;
  rowsSyncedSoFar: number;
} | null = null;

export function getIsSyncingAggSaleDay(): boolean {
  return isSyncingAggSaleDayGlobal;
}

export function getCurrentSyncProgress() {
  return currentSyncProgress;
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Automatically delete AGG_SALE_DAY records older than retentionDays (default: 90 days).
 * Keeps strictly up to 90 days of daily data in internal database.
 */
export async function cleanupOldAggSaleDay(retentionDays = 90): Promise<{
  deletedRowsCount: number;
  cutoffDate: string;
}> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - retentionDays);
  const cutoffStr = formatDate(cutoff);

  try {
    let deletedRowsCount = 0;
    while (true) {
      const deleteRes = await aggSaleDayWriteMutex.runExclusive(() =>
        withDbRetry(
          () =>
            prisma.$executeRawUnsafe(
              `DELETE TOP (5000) FROM agg_sale_day WHERE sale_date < '${cutoffStr}'`
            ),
          "[AggSaleDaySync] cleanupOldAggSaleDay"
        )
      );
      const count = Number(deleteRes || 0);
      deletedRowsCount += count;
      if (count === 0) break;
    }

    if (deletedRowsCount > 0) {
      console.log(`[AggSaleDaySync] 🧹 Auto-purged ${deletedRowsCount} rows older than ${retentionDays} days (before ${cutoffStr})`);
    } else {
      console.log(`[AggSaleDaySync] 🧹 Retention check: No rows older than ${retentionDays} days (${cutoffStr}) to purge.`);
    }
    return { deletedRowsCount, cutoffDate: cutoffStr };
  } catch (err: any) {
    console.error(`[AggSaleDaySync] Failed to purge records older than ${retentionDays} days:`, err?.message);
    return { deletedRowsCount: 0, cutoffDate: cutoffStr };
  }
}

/**
 * Sync AGG_SALE_DAY data from Logic ERP into internal DB table `agg_sale_day`
 * Only syncs within the rolling 90-day window and automatically purges older data.
 */
export async function syncAggSaleDayToInternalDb(
  options: SyncAggSaleDayOptions = {}
): Promise<SyncAggSaleDayResult> {
  const globalStart = Date.now();
  const retentionDays = options.retentionDays || 90;

  isSyncingAggSaleDayGlobal = true;

  try {
    // 1. Detect FY table suffix
    const { activeSuffix } = await detectLogicFinYearSuffix(options.finYear || "20262027");
    const fySuffix = activeSuffix || "20262027";

    // 2. Default date bounds (strictly within rolling 90-day window)
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const defaultEndDate = formatDate(yesterday);

    // 90 days cutoff
    const ninetyDaysAgo = new Date(now);
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - retentionDays);
    const cutoffDateStr = formatDate(ninetyDaysAgo);

    // If user does not provide startDate, default to 90 days ago
    let startDateStr = options.startDate ? options.startDate.trim() : cutoffDateStr;
    const endDateStr = options.endDate ? options.endDate.trim() : defaultEndDate;

    // Ensure startDate is not older than 90 days retention window
    if (startDateStr < cutoffDateStr) {
      console.log(`[AggSaleDaySync] Adjusted requested startDate ${startDateStr} to 90-day retention cutoff ${cutoffDateStr}`);
      startDateStr = cutoffDateStr;
    }

    const storeFilterSql = options.branchCode ? `AND HD.Branch_Code = ${options.branchCode}` : `AND HD.Branch_Code > 5002`;
    const chunkDays = Math.max(1, Math.min(options.chunkDays || 1, 31));

    console.log(`[AggSaleDaySync] Starting sync for FY ${fySuffix}, Range: [${startDateStr} to ${endDateStr}], Store: ${options.branchCode || "ALL (> 5002)"}, ChunkDays: ${chunkDays}, Retention: ${retentionDays} days...`);

    const datesProcessed: SyncAggSaleDayResult["datesProcessed"] = [];
    let totalSyncedRows = 0;

    // Build list of date chunks
    const chunks: { chunkStart: string; chunkEnd: string; nextDay: string }[] = [];
    let curr = new Date(startDateStr);
    const endLimit = new Date(endDateStr);

    while (curr <= endLimit) {
      const chunkStartStr = formatDate(curr);
      
      // Chunk end is curr + (chunkDays - 1), capped at endLimit
      const chunkEndD = new Date(curr);
      chunkEndD.setDate(chunkEndD.getDate() + (chunkDays - 1));
      const effectiveEndD = chunkEndD > endLimit ? endLimit : chunkEndD;
      const chunkEndStr = formatDate(effectiveEndD);

      // Next day for SQL < condition
      const nextDayD = new Date(effectiveEndD);
      nextDayD.setDate(nextDayD.getDate() + 1);
      const nextDayStr = formatDate(nextDayD);

      chunks.push({
        chunkStart: chunkStartStr,
        chunkEnd: chunkEndStr,
        nextDay: nextDayStr,
      });

      // Advance curr to next day after effectiveEndD
      curr = new Date(nextDayD);
    }

    console.log(`[AggSaleDaySync] Prepared ${chunks.length} date chunk(s) to process.`);

    for (let c = 0; c < chunks.length; c++) {
      const { chunkStart, chunkEnd, nextDay } = chunks[c];
      const chunkStartT = Date.now();

      currentSyncProgress = {
        startedAt: new Date(globalStart).toISOString(),
        currentDateRange: `${chunkStart} to ${chunkEnd}`,
        chunkIndex: c + 1,
        totalChunks: chunks.length,
        rowsSyncedSoFar: totalSyncedRows,
      };

      console.log(`[AggSaleDaySync] [${c + 1}/${chunks.length}] Querying Logic ERP for [${chunkStart} to ${chunkEnd}]...`);

    const query = `
DECLARE @StartDate date = '${chunkStart}';
DECLARE @EndDate   date = '${chunkEnd}';
DECLARE @NextDay   date = '${nextDay}';

;WITH Agg AS (
    SELECT
          CAST(HD.Vouch_Date AS date)                                                   AS SALE_DATE
        , HD.Branch_Code                                                                AS STORE_CODE
        , IMD.User_Code                                                                 AS ITEM_CODE
        , SUM(S.Sgn * TXN.Tot_Qty)                                                      AS SALE_QTY
        , SUM(S.Sgn * TXN.Calc_Gross_Amt)                                               AS GROSS_SALE_VALUE
        , SUM(S.Sgn * -1 * ( TXN.Calc_Commission + TXN.Calc_Sp_Commission + TXN.Calc_Rdf
                           + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs ))                  AS DISCOUNT_VALUE   -- coupon NOT included
        , SUM(S.Sgn * -1 * TXN.Calc_Adjust_Rs)                                          AS COUPON_VALUE
        , SUM(S.Sgn * TXN.Calc_Net_Amt)                                                 AS NET_SALE_VALUE
        , SUM(S.Sgn * (TXN.Calc_Tax_1 + TXN.Calc_Tax_3 + TXN.Calc_Sur_On_Tax3))         AS GST_VALUE
        , SUM(S.Sgn * LM.Sp_rate1 * TXN.Tot_Qty)                                        AS COGS_VALUE       -- BCP
    FROM SL_Head${fySuffix}      AS HD
    JOIN SL_Txn${fySuffix}       AS TXN ON TXN.Vouch_Code = HD.Vouch_Code
    JOIN Lot_Mst              AS LM  ON LM.Lot_Code = TXN.Lot_Code
                                    AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
    JOIN It_Mst_Det           AS IMD ON IMD.Item_Det_Code = LM.Item_Det_Code
    JOIN Godown_Mst           AS GDM ON GDM.Godown_Code = TXN.Godown_Code
                                    AND GDM.Godown_Code IN (1)
    CROSS APPLY (SELECT CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END AS Sgn) AS S
    WHERE HD.Vouch_Date >= @StartDate AND HD.Vouch_Date < @NextDay
      AND HD.Deleted     = 0
      AND HD.Stock_Trans = 0
      ${storeFilterSql}
      AND HD.Vouch_Code  > 0
      AND TXN.Deleted    = 0
      AND TXN.Vouch_Code > 0
    GROUP BY CAST(HD.Vouch_Date AS date), HD.Branch_Code, IMD.User_Code
    HAVING SUM(S.Sgn * TXN.Tot_Qty)                                              <> 0
        OR SUM(S.Sgn * TXN.Calc_Gross_Amt)                                       <> 0
        OR SUM(S.Sgn * ( TXN.Calc_Commission + TXN.Calc_Sp_Commission + TXN.Calc_Rdf
                       + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs ))               <> 0
        OR SUM(S.Sgn * TXN.Calc_Adjust_Rs)                                       <> 0
        OR SUM(S.Sgn * TXN.Calc_Net_Amt)                                         <> 0
        OR SUM(S.Sgn * (TXN.Calc_Tax_1 + TXN.Calc_Tax_3 + TXN.Calc_Sur_On_Tax3)) <> 0
        OR SUM(S.Sgn * LM.Sp_rate1 * TXN.Tot_Qty)                                <> 0
)
SELECT
      CONVERT(varchar(10), A.SALE_DATE, 120)                                   AS SALE_DATE
    , (DATEDIFF(day, '19000101', A.SALE_DATE) % 7) + 1                         AS DAY_NO          -- Mon=1 .. Sun=7
    , CASE WHEN DAY(A.SALE_DATE) <= 7  THEN 1
           WHEN DAY(A.SALE_DATE) <= 14 THEN 2
           WHEN DAY(A.SALE_DATE) <= 21 THEN 3
           WHEN DAY(A.SALE_DATE) <= 28 THEN 4
           ELSE 5 END                                                          AS WEEK_NO         -- 1-7,8-14,15-21,22-28,29-end
    , D.FIN_MONTH_NO                                                                              -- Apr=1 .. Mar=12
    , D.FIN_YEAR                                                                                  -- 2026 = FY 2026-27
    , D.FIN_YEAR * 100 + D.FIN_MONTH_NO                                        AS FIN_YEAR_MONTH  -- 202601
    , A.STORE_CODE
    , A.ITEM_CODE
    , A.SALE_QTY
    , A.GROSS_SALE_VALUE
    , A.DISCOUNT_VALUE
    , A.COUPON_VALUE
    , A.NET_SALE_VALUE
    , A.GST_VALUE
    , A.COGS_VALUE
    , A.NET_SALE_VALUE + A.COUPON_VALUE                                        AS NET_SALE_INCL_COUPON
    , A.NET_SALE_VALUE + A.COUPON_VALUE - A.GST_VALUE - A.COGS_VALUE           AS MARGIN_VALUE_INCL_COUPON
    , ROUND( (A.NET_SALE_VALUE + A.COUPON_VALUE - A.GST_VALUE - A.COGS_VALUE)
             / NULLIF(A.NET_SALE_VALUE + A.COUPON_VALUE, 0) * 100, 2)          AS MARGIN_PCT_INCL_COUPON
FROM Agg AS A
CROSS APPLY (
    SELECT CASE WHEN MONTH(A.SALE_DATE) >= 4 THEN MONTH(A.SALE_DATE) - 3 ELSE MONTH(A.SALE_DATE) + 9 END AS FIN_MONTH_NO
         , YEAR(A.SALE_DATE) - CASE WHEN MONTH(A.SALE_DATE) < 4 THEN 1 ELSE 0 END                       AS FIN_YEAR
) AS D
OPTION (RECOMPILE);
`;

    await markCheckpointInProgress("agg_sale_day", chunkStart);

    try {
      const queryRes = await logicDb.query(query, {}, { timeoutMs: 300000 });
      const rows = queryRes.rows || [];
      console.log(`[AggSaleDaySync] Chunk [${chunkStart} to ${chunkEnd}] query returned ${rows.length} rows in ${Date.now() - chunkStartT}ms`);

      if (rows.length > 0) {
        const deleteWhere = options.branchCode
          ? `sale_date >= '${chunkStart}' AND sale_date <= '${chunkEnd}' AND store_code = ${options.branchCode}`
          : `sale_date >= '${chunkStart}' AND sale_date <= '${chunkEnd}'`;

        await aggSaleDayWriteMutex.runExclusive(() =>
          withDbRetry(
            () =>
              bulkReplaceTableRows({
                table: "agg_sale_day",
                deleteWhere,
                columns: AGG_SALE_DAY_BULK_COLUMNS,
                rows,
                mapRow: (r: any, now: Date) => {
                  const dateObj = parseUtcDateOnly(String(r.SALE_DATE || chunkStart));
                  const dayNo = toFiniteNumber(r.DAY_NO, 1);
                  const weekNo = toFiniteNumber(r.WEEK_NO, 1);
                  const finMonthNo = toFiniteNumber(r.FIN_MONTH_NO, 1);
                  const finYear = toFiniteNumber(r.FIN_YEAR, 2026);
                  const finYearMonth = toFiniteNumber(r.FIN_YEAR_MONTH, finYear * 100 + finMonthNo);
                  const storeCode = toFiniteNumber(r.STORE_CODE);
                  const itemCode = String(r.ITEM_CODE ?? "");

                  const saleQty = toFiniteNumber(r.SALE_QTY);
                  const grossVal = toFiniteNumber(r.GROSS_SALE_VALUE);
                  const discVal = toFiniteNumber(r.DISCOUNT_VALUE);
                  const cpnVal = toFiniteNumber(r.COUPON_VALUE);
                  const netVal = toFiniteNumber(r.NET_SALE_VALUE);
                  const gstVal = toFiniteNumber(r.GST_VALUE);
                  const cogsVal = toFiniteNumber(r.COGS_VALUE);
                  const netInclCpn = toFiniteNumber(r.NET_SALE_INCL_COUPON);
                  const marginVal = toFiniteNumber(r.MARGIN_VALUE_INCL_COUPON);
                  const marginPctNum =
                    r.MARGIN_PCT_INCL_COUPON != null ? Number(r.MARGIN_PCT_INCL_COUPON) : NaN;
                  const marginPct = Number.isFinite(marginPctNum) ? marginPctNum : null;

                  return [
                    dateObj,
                    dayNo,
                    weekNo,
                    finMonthNo,
                    finYear,
                    finYearMonth,
                    storeCode,
                    itemCode,
                    saleQty,
                    grossVal,
                    discVal,
                    cpnVal,
                    netVal,
                    gstVal,
                    cogsVal,
                    netInclCpn,
                    marginVal,
                    marginPct,
                    now,
                    now,
                  ];
                },
              }),
            `[AggSaleDaySync] Chunk ${chunkStart}..${chunkEnd}`
          )
        );
      }

      await markCheckpointCompleted("agg_sale_day", chunkStart, rows.length);

      const durationMs = Date.now() - chunkStartT;
      datesProcessed.push({
        startDate: chunkStart,
        endDate: chunkEnd,
        rowsCount: rows.length,
        durationMs,
      });
      totalSyncedRows += rows.length;
    } catch (chunkErr: any) {
      await markCheckpointFailed("agg_sale_day", chunkStart, chunkErr?.message || "Chunk sync failed");
      throw chunkErr;
    }
  }

  // 3. Automatically purge records that cross the 90-day retention window
  const purgeResult = await cleanupOldAggSaleDay(retentionDays);

  // 4. Refresh pre-aggregated summary table and pre-warm report caches
  try {
    await refreshAggSaleDayDeptSummary(startDateStr, endDateStr);
    clearAndWarmCaches();
  } catch (sumErr: any) {
    console.warn("[AggSaleDaySync] Summary refresh notice:", sumErr?.message);
  }

  // Record in sync_logs
  try {
    await prisma.syncLog.create({
      data: {
        syncType: "SUCCESS_AGG_SALE_DAY",
        message: `Synced ${totalSyncedRows} rows into agg_sale_day for [${startDateStr} to ${endDateStr}]. Auto-purged ${purgeResult.deletedRowsCount} rows older than ${retentionDays} days (before ${purgeResult.cutoffDate}) in ${Date.now() - globalStart}ms.`,
      },
    });
  } catch (err: any) {
    console.warn("[AggSaleDaySync] Notice writing to sync_logs:", err?.message);
  }

  const totalDurationMs = Date.now() - globalStart;
  console.log(`[AggSaleDaySync] Completed successfully! Saved ${totalSyncedRows} rows, auto-purged ${purgeResult.deletedRowsCount} old rows in ${totalDurationMs}ms.`);

  return {
    success: true,
    message: `Successfully synced ${totalSyncedRows} records into agg_sale_day within 90-day window. Auto-purged ${purgeResult.deletedRowsCount} rows older than ${retentionDays} days.`,
    totalSyncedRows,
    purgedOldRows: purgeResult.deletedRowsCount,
    retentionCutoffDate: purgeResult.cutoffDate,
    datesProcessed,
    totalDurationMs,
  };
  } finally {
    isSyncingAggSaleDayGlobal = false;
    currentSyncProgress = null;
  }
}

/**
 * Get current sync status from internal table agg_sale_day
 */
export async function getAggSaleDayDbStatus() {
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const cutoffDateStr = formatDate(ninetyDaysAgo);

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDate(yesterday);

  const [totalRowsResult, storeCountResult, dateRangeResult, syncedDaysResult, recentLogs] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(`SELECT COUNT(*) AS totalRows FROM agg_sale_day WITH (NOLOCK)`),
    prisma.$queryRawUnsafe<any[]>(`SELECT COUNT(DISTINCT store_code) AS totalStores FROM agg_sale_day WITH (NOLOCK)`),
    prisma.$queryRawUnsafe<any[]>(`
      SELECT
        CONVERT(varchar(10), MIN(sale_date), 120) AS minDate,
        CONVERT(varchar(10), MAX(sale_date), 120) AS maxDate,
        COUNT(DISTINCT sale_date) AS totalDaysWithData,
        MAX(updated_at) AS lastUpdated
      FROM agg_sale_day WITH (NOLOCK)
    `),
    prisma.$queryRawUnsafe<any[]>(`
      SELECT
        CONVERT(varchar(10), sale_date, 120) AS saleDate,
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT store_code) AS storeCount,
        ROUND(SUM(sale_qty), 0) AS totalQty,
        ROUND(SUM(net_sale_value), 2) AS totalNetSale
      FROM agg_sale_day WITH (NOLOCK)
      GROUP BY sale_date
      ORDER BY sale_date DESC
    `),
    prisma.syncLog.findMany({
      where: { syncType: { in: ["SUCCESS_AGG_SALE_DAY", "AGG_SALE_DAY"] } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const totalRows = Number(totalRowsResult?.[0]?.totalRows || 0);
  const totalStores = Number(storeCountResult?.[0]?.totalStores || 0);
  const minDate = dateRangeResult?.[0]?.minDate || null;
  const maxDate = dateRangeResult?.[0]?.maxDate || null;
  const totalDaysWithData = Number(dateRangeResult?.[0]?.totalDaysWithData || 0);

  // Compute missing dates in rolling 90 days window (cutoffDateStr to yesterdayStr)
  const existingDatesSet = new Set((syncedDaysResult || []).map((r: any) => String(r.saleDate)));
  const missingDates: string[] = [];
  let d = new Date(cutoffDateStr);
  const endLimit = new Date(yesterdayStr);
  while (d <= endLimit) {
    const dStr = formatDate(d);
    if (!existingDatesSet.has(dStr)) {
      missingDates.push(dStr);
    }
    d.setDate(d.getDate() + 1);
  }

  const latestSync = recentLogs?.[0];
  const durationMatch = latestSync?.message?.match(/in (\d+)ms/i);
  const lastSyncDurationMs = durationMatch ? Number(durationMatch[1]) : null;

  return {
    table: "agg_sale_day",
    isSyncing: isSyncingAggSaleDayGlobal,
    currentSyncProgress,
    totalRows,
    totalStores,
    minDate,
    maxDate,
    totalDaysWithData,
    retentionDays: 90,
    retentionCutoffDate: cutoffDateStr,
    syncedDates: syncedDaysResult || [],
    missingDaysCount: missingDates.length,
    missingDates,
    lastSyncTime: latestSync?.createdAt || null,
    lastSyncDurationMs,
    lastSyncMessage: latestSync?.message || null,
    recentSyncLogs: recentLogs || [],
  };
}
