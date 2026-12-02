import { logicDb, sql } from "../../../database/external";
import prisma from "../../../database/prisma";
import { detectLogicFinYearSuffix } from "../../report/services/logic-achievement.service";
import {
  markCheckpointInProgress,
  markCheckpointCompleted,
  markCheckpointFailed,
} from "../../sync/services/sync-checkpoint.service";
import {
  createAsyncMutex,
  withDbRetry,
  buildSqlInsertBatches,
  toFiniteNumber,
  escapeSqlLiteral,
} from "../../../utils/syncDbHelpers";

export interface SyncAggSaleMonthOptions {
  finYear?: string;
  startDate?: string;
  endDate?: string;
  months?: number[]; // Specific finMonthNos e.g. [8] for Nov, or empty for all
  branchCode?: number; // Optional: specific store, or omitted for ALL stores
}

export interface SyncAggSaleMonthResult {
  success: boolean;
  message: string;
  totalSyncedRows: number;
  monthsProcessed: {
    finMonthNo: number;
    finYearMonth: number;
    rowsCount: number;
    durationMs: number;
  }[];
  totalDurationMs: number;
}

const TX_TIMEOUT_MS = 600000; // 10 minutes for ~370k+ row months
const TX_MAX_WAIT_MS = 60000;
const aggSaleMonthWriteMutex = createAsyncMutex();

function buildAggSaleMonthInsertBatches(rows: any[]): string[] {
  return buildSqlInsertBatches({
    table: "agg_sale_month",
    columns: [
      "fin_year",
      "fin_month_no",
      "fin_year_month",
      "store_code",
      "item_code",
      "sale_qty",
      "gross_sale_value",
      "discount_value",
      "coupon_value",
      "net_sale_value",
      "gst_value",
      "cogs_value",
      "net_sale_incl_coupon",
      "margin_value_incl_coupon",
      "margin_pct_incl_coupon",
      "created_at",
      "updated_at",
    ],
    rows,
    formatRow: (r: any) => {
      const itemCodeEsc = escapeSqlLiteral(r.ITEM_CODE);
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
      const marginPct = Number.isFinite(marginPctNum) ? marginPctNum : "NULL";

      return `(${toFiniteNumber(r.FIN_YEAR)}, ${toFiniteNumber(r.FIN_MONTH_NO)}, ${toFiniteNumber(r.FIN_YEAR_MONTH)}, ${toFiniteNumber(r.STORE_CODE)}, '${itemCodeEsc}', ${saleQty}, ${grossVal}, ${discVal}, ${cpnVal}, ${netVal}, ${gstVal}, ${cogsVal}, ${netInclCpn}, ${marginVal}, ${marginPct}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    },
  });
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Get date range for a specific financial month number in Indian Financial Year.
 * Fin Month 1 = April (year), Fin Month 12 = March (year + 1)
 */
function getFinMonthDateRange(
  finYearStart: number,
  finMonthNo: number,
  maxEndDate?: string
): { startDate: string; nextDay: string; finYearMonth: number } {
  let calMonth: number; // 0-11
  let calYear: number;

  if (finMonthNo >= 1 && finMonthNo <= 9) {
    calMonth = finMonthNo + 2; // Apr=3, May=4, ..., Dec=11
    calYear = finYearStart;
  } else {
    calMonth = finMonthNo - 10; // Jan=0, Feb=1, Mar=2
    calYear = finYearStart + 1;
  }

  const startD = new Date(calYear, calMonth, 1);
  const nextMonthD = new Date(calYear, calMonth + 1, 1);

  const startDateStr = formatDate(startD);
  let nextDayStr = formatDate(nextMonthD);

  if (maxEndDate) {
    const maxEndD = new Date(maxEndDate);
    const maxNextDayD = new Date(maxEndD);
    maxNextDayD.setDate(maxNextDayD.getDate() + 1);
    const maxNextDayStr = formatDate(maxNextDayD);

    if (nextDayStr > maxNextDayStr) {
      nextDayStr = maxNextDayStr;
    }
  }

  const finYearMonth = finYearStart * 100 + finMonthNo;

  return {
    startDate: startDateStr,
    nextDay: nextDayStr,
    finYearMonth,
  };
}

/**
 * Sync ALL store data for AGG_SALE_MONTH from Logic ERP into internal DB
 */
export async function syncAggSaleMonthToInternalDb(
  options: SyncAggSaleMonthOptions = {}
): Promise<SyncAggSaleMonthResult> {
  const globalStart = Date.now();

  // 1. Detect FY table
  const { activeSuffix } = await detectLogicFinYearSuffix(options.finYear || "20262027");
  const fySuffix = activeSuffix || "20262027";
  const startYearNum = parseInt(fySuffix.slice(0, 4), 10) || 2026;

  // 2. Default date bounds
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const defaultEndDate = formatDate(yesterday);
  const endDate = options.endDate ? options.endDate.trim() : defaultEndDate;

  // 3. Determine which financial months to process
  // Current fin month:
  const currentMonth = now.getMonth() + 1; // 1-12
  const currentFinMonthNo = currentMonth >= 4 ? currentMonth - 3 : currentMonth + 9;

  let monthsToSync: number[] = [];
  if (options.months && options.months.length > 0) {
    monthsToSync = options.months;
  } else if (options.startDate && options.endDate) {
    const sDate = new Date(options.startDate);
    const sM = sDate.getMonth() + 1;
    const startFinMonth = sM >= 4 ? sM - 3 : sM + 9;

    const eDate = new Date(options.endDate);
    const eM = eDate.getMonth() + 1;
    const endFinMonth = eM >= 4 ? eM - 3 : eM + 9;

    for (let m = startFinMonth; m <= endFinMonth; m++) {
      monthsToSync.push(m);
    }
  } else {
    // By default, sync all months from Month 1 (April) up to currentFinMonthNo (Nov)
    for (let m = 1; m <= currentFinMonthNo; m++) {
      monthsToSync.push(m);
    }
  }

  console.log(`[AggSaleMonthSync] Starting sync for FY ${fySuffix}, Months: [${monthsToSync.join(", ")}], ALL Stores (> 5002)...`);

  const monthsProcessed: SyncAggSaleMonthResult["monthsProcessed"] = [];
  let totalSyncedRows = 0;

  for (const finMonthNo of monthsToSync) {
    const monthStartT = Date.now();
    const { startDate, nextDay, finYearMonth } = getFinMonthDateRange(startYearNum, finMonthNo, endDate);

    // Skip if start date is in the future
    if (startDate > endDate) {
      console.log(`[AggSaleMonthSync] Skipping future month ${finMonthNo} (starts ${startDate})`);
      continue;
    }

    console.log(`[AggSaleMonthSync] Processing Month ${finMonthNo} (${startDate} to < ${nextDay}) for ALL stores...`);

    // Build the Logic ERP query for this month
    const storeFilterSql = options.branchCode ? `AND HD.Branch_Code = ${options.branchCode}` : `AND HD.Branch_Code > 5002`;

    const query = `
DECLARE @StartDate date = '${startDate}';
DECLARE @NextDay   date = '${nextDay}';

;WITH Agg AS (
    SELECT
          D.FIN_YEAR
        , D.FIN_MONTH_NO
        , (D.FIN_YEAR * 100 + D.FIN_MONTH_NO)                                          AS FIN_YEAR_MONTH
        , HD.Branch_Code                                                                AS STORE_CODE
        , IMD.User_Code                                                                 AS ITEM_CODE
        , SUM(S.Sgn * TXN.Tot_Qty)                                                      AS SALE_QTY
        , SUM(S.Sgn * TXN.Calc_Gross_Amt)                                               AS GROSS_SALE_VALUE
        , SUM(S.Sgn * -1 * ( TXN.Calc_Commission + TXN.Calc_Sp_Commission + TXN.Calc_Rdf
                           + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs ))                  AS DISCOUNT_VALUE
        , SUM(S.Sgn * -1 * TXN.Calc_Adjust_Rs)                                          AS COUPON_VALUE
        , SUM(S.Sgn * TXN.Calc_Net_Amt)                                                 AS NET_SALE_VALUE
        , SUM(S.Sgn * (TXN.Calc_Tax_1 + TXN.Calc_Tax_3 + TXN.Calc_Sur_On_Tax3))         AS GST_VALUE
        , SUM(S.Sgn * LM.Sp_rate1 * TXN.Tot_Qty)                                        AS COGS_VALUE
    FROM SL_Head${fySuffix}      AS HD
    JOIN SL_Txn${fySuffix}       AS TXN ON TXN.Vouch_Code = HD.Vouch_Code
    JOIN Lot_Mst              AS LM  ON LM.Lot_Code = TXN.Lot_Code
                                    AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
    JOIN It_Mst_Det           AS IMD ON IMD.Item_Det_Code = LM.Item_Det_Code
    JOIN Godown_Mst           AS GDM ON GDM.Godown_Code = TXN.Godown_Code
                                    AND GDM.Godown_Code IN (1)
    CROSS APPLY (SELECT CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END AS Sgn) AS S
    CROSS APPLY (
        SELECT CASE WHEN MONTH(HD.Vouch_Date) >= 4 THEN MONTH(HD.Vouch_Date) - 3 ELSE MONTH(HD.Vouch_Date) + 9 END AS FIN_MONTH_NO
             , YEAR(HD.Vouch_Date) - CASE WHEN MONTH(HD.Vouch_Date) < 4 THEN 1 ELSE 0 END                        AS FIN_YEAR
    ) AS D
    WHERE HD.Vouch_Date >= @StartDate AND HD.Vouch_Date < @NextDay
      AND HD.Deleted     = 0
      AND HD.Stock_Trans = 0
      ${storeFilterSql}
      AND HD.Vouch_Code  > 0
      AND TXN.Deleted    = 0
      AND TXN.Vouch_Code > 0
    GROUP BY D.FIN_YEAR, D.FIN_MONTH_NO, HD.Branch_Code, IMD.User_Code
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
      A.FIN_YEAR
    , A.FIN_MONTH_NO
    , A.FIN_YEAR_MONTH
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
OPTION (RECOMPILE);
`;

    await markCheckpointInProgress("agg_sale_month", String(finYearMonth));

    try {
      const queryRes = await logicDb.query(query, {}, { timeoutMs: 300000 });
      const rows = queryRes.rows || [];
      console.log(`[AggSaleMonthSync] Month ${finMonthNo} query returned ${rows.length} rows in ${Date.now() - monthStartT}ms`);

      if (rows.length > 0) {
        const writeStartT = Date.now();
        const deleteWhere = options.branchCode
          ? `fin_year_month = ${finYearMonth} AND store_code = ${options.branchCode}`
          : `fin_year_month = ${finYearMonth}`;
        const insertBatches = buildAggSaleMonthInsertBatches(rows);

        await aggSaleMonthWriteMutex.runExclusive(() =>
          withDbRetry(
            () =>
              prisma.$transaction(
                async (tx) => {
                  await tx.$executeRawUnsafe(`
                    DECLARE @deleted INT = 1;
                    WHILE @deleted > 0
                    BEGIN
                      DELETE TOP (10000) FROM agg_sale_month WHERE ${deleteWhere};
                      SET @deleted = @@ROWCOUNT;
                    END
                  `);

                  for (const batchSql of insertBatches) {
                    await tx.$executeRawUnsafe(batchSql);
                  }
                },
                { timeout: TX_TIMEOUT_MS, maxWait: TX_MAX_WAIT_MS }
              ),
            `[AggSaleMonthSync] Month ${finMonthNo}`
          )
        );
        console.log(
          `[AggSaleMonthSync] Month ${finMonthNo} saved ${rows.length} rows in ${Date.now() - writeStartT}ms (${insertBatches.length} insert batches)`
        );
      }

      await markCheckpointCompleted("agg_sale_month", String(finYearMonth), rows.length);

      const durationMs = Date.now() - monthStartT;
      monthsProcessed.push({
        finMonthNo,
        finYearMonth,
        rowsCount: rows.length,
        durationMs,
      });
      totalSyncedRows += rows.length;
    } catch (monthErr: any) {
      await markCheckpointFailed("agg_sale_month", String(finYearMonth), monthErr?.message || "Month sync failed");
      throw monthErr;
    }
  }

  // Record in sync_logs
  try {
    await prisma.syncLog.create({
      data: {
        syncType: "SUCCESS_AGG_SALE_MONTH",
        message: `Synced ${totalSyncedRows} rows across all stores for months [${monthsToSync.join(",")}] in ${Date.now() - globalStart}ms.`,
      },
    });
  } catch (err: any) {
    console.warn("[AggSaleMonthSync] Notice writing to sync_logs:", err?.message);
  }

  const totalDurationMs = Date.now() - globalStart;
  console.log(`[AggSaleMonthSync] Completed successfully! Saved ${totalSyncedRows} rows in ${totalDurationMs}ms.`);

  return {
    success: true,
    message: `Successfully synced ${totalSyncedRows} records across all stores into internal backend table agg_sale_month.`,
    totalSyncedRows,
    monthsProcessed,
    totalDurationMs,
  };
}

/**
 * Get current sync status from internal table agg_sale_month
 */
export async function getAggSaleMonthDbStatus() {
  const [totalRowsResult, storeCountResult, monthListResult, latestSync] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(`SELECT COUNT(*) AS totalRows FROM agg_sale_month WITH (NOLOCK)`),
    prisma.$queryRawUnsafe<any[]>(`SELECT COUNT(DISTINCT store_code) AS totalStores FROM agg_sale_month WITH (NOLOCK)`),
    prisma.$queryRawUnsafe<any[]>(`
      SELECT fin_year_month, fin_month_no, COUNT(*) as rowsCount, MAX(updated_at) as lastUpdated
      FROM agg_sale_month WITH (NOLOCK)
      GROUP BY fin_year_month, fin_month_no
      ORDER BY fin_year_month DESC
    `),
    prisma.syncLog.findFirst({
      where: { syncType: { in: ["SUCCESS_AGG_SALE_MONTH", "AGG_SALE_MONTH"] } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const totalRows = Number(totalRowsResult?.[0]?.totalRows || 0);
  const totalStores = Number(storeCountResult?.[0]?.totalStores || 0);
  const isAllStoresSynced = totalStores >= 100;
  const durationMatch = latestSync?.message?.match(/in (\d+)ms/i);
  const lastSyncDurationMs = durationMatch ? Number(durationMatch[1]) : null;

  return {
    table: "agg_sale_month",
    totalRows,
    totalStores,
    isAllStoresSynced,
    lastSyncDurationMs,
    months: monthListResult || [],
    lastSyncTime: latestSync?.createdAt || null,
    lastSyncMessage: latestSync?.message || null,
  };
}
