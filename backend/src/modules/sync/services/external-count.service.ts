import { externalDb, logicDb } from "../../../database/external";
import prisma from "../../../database/prisma";
import {
  detectLogicFinYearSuffix,
  fetchStoreAchievementsFromLogicDb,
  getCurrentMonthYearStr,
  getLogicFinYear,
  syncAndSaveStoreAchievementsToDb,
} from "../../report/services/logic-achievement.service";
import {
  generateMonthDays,
  normalizeMonthYearVariants,
  syncDayWiseStoreSalesFromLogicDb,
} from "../../report/services/day-wise-store-sale.service";
import {
  getExpectedFinYearMonthsFrom2024ToNow,
  getFinMonthDateRange,
  syncAggSaleMonthToInternalDb,
} from "../../agg-sale-month/services/agg-sale-month-sync.service";
import { syncAggSaleDayToInternalDb } from "../../agg-sale-day/services/agg-sale-day-sync.service";
import {
  syncClosingStockToReportingDb,
  syncMonthlyClosingStockToReportingDb,
} from "../../stock/services/stock-closing-sync.service";
import { syncWarehouseInventoryToReportingDb } from "../../stock/services/warehouse-inventory-sync.service";
import { insertSyncLog } from "./sync.service";
import { tryAcquireSyncLock, releaseSyncLock } from "./sync-checkpoint.service";
import { recordStageStart, recordStageFinish } from "./sync-pipeline-monitor.service";
import {
  formatDate,
  getMonthlyClosingDatesFromAprilToNow,
} from "../../stock/services/stock-closing-sync.helpers";

export type ExternalCountDatasetKey =
  | "store_achievements"
  | "day_wise_store_sales"
  | "agg_sale_month"
  | "agg_sale_day"
  | "closing_stock"
  | "monthly_closing_stock"
  | "warehouse_inventory";

export const EXTERNAL_COUNT_KEYS: ExternalCountDatasetKey[] = [
  "store_achievements",
  "day_wise_store_sales",
  "agg_sale_month",
  "agg_sale_day",
  "closing_stock",
  "monthly_closing_stock",
  "warehouse_inventory",
];

export interface ExternalCountResult {
  key: ExternalCountDatasetKey;
  externalCount: number | null;
  internalScopeCount: number | null;
  scopeLabel: string;
  checkedAt: string;
  durationMs: number;
  error: string | null;
}

function getFinYearStartForDate(d: Date): number {
  const m = d.getMonth() + 1;
  return m >= 4 ? d.getFullYear() : d.getFullYear() - 1;
}

function splitRangeByFinYear(
  startDateStr: string,
  endDateStr: string
): Array<{ startDate: string; nextDay: string; expectedFy: string }> {
  const startD = new Date(`${startDateStr}T00:00:00`);
  const endD = new Date(`${endDateStr}T00:00:00`);
  const startFy = getFinYearStartForDate(startD);
  const endFy = getFinYearStartForDate(endD);

  const segments: Array<{ startDate: string; nextDay: string; expectedFy: string }> = [];
  for (let fy = startFy; fy <= endFy; fy++) {
    const fyStartD = new Date(fy, 3, 1); // Apr 1
    const fyEndD = new Date(fy + 1, 2, 31); // Mar 31
    const segStart = startD > fyStartD ? startD : fyStartD;
    const segEnd = endD < fyEndD ? endD : fyEndD;
    if (segStart <= segEnd) {
      const nextDayD = new Date(segEnd);
      nextDayD.setDate(nextDayD.getDate() + 1);
      segments.push({
        startDate: formatDate(segStart),
        nextDay: formatDate(nextDayD),
        expectedFy: `${fy}${fy + 1}`,
      });
    }
  }
  return segments;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;

  async function worker() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await fn(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

/**
 * Count total rows in Logic ERP for Aggregated Monthly Sales (2024-04 to yesterday).
 * Queries month-by-month with concurrency 2 so individual SQL queries stay well under timeoutMs.
 */
async function countExternalAggSaleMonth(): Promise<{
  externalCount: number;
  internalScopeCount: number;
  scopeLabel: string;
}> {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const endDate = formatDate(yesterday);

  const targetFinYearMonths = getExpectedFinYearMonthsFrom2024ToNow(now);

  const monthCounts = await mapWithConcurrency(targetFinYearMonths, 2, async (targetFym) => {
    const startYearNum = Math.floor(targetFym / 100);
    const finMonthNo = targetFym % 100;
    const expectedFy = `${startYearNum}${startYearNum + 1}`;
    const { activeSuffix } = await detectLogicFinYearSuffix(expectedFy);
    const fySuffix = activeSuffix || expectedFy;

    const { startDate, nextDay } = getFinMonthDateRange(startYearNum, finMonthNo, endDate);
    if (startDate > endDate) return 0;

    const query = `
DECLARE @StartDate date = '${startDate}';
DECLARE @NextDay   date = '${nextDay}';

;WITH Agg AS (
    SELECT
          D.FIN_YEAR
        , D.FIN_MONTH_NO
        , HD.Branch_Code AS STORE_CODE
        , IMD.User_Code  AS ITEM_CODE
    FROM SL_Head${fySuffix}      AS HD  WITH (NOLOCK)
    JOIN SL_Txn${fySuffix}       AS TXN WITH (NOLOCK) ON TXN.Vouch_Code = HD.Vouch_Code
    JOIN Lot_Mst                 AS LM  WITH (NOLOCK) ON LM.Lot_Code = TXN.Lot_Code
                                                     AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
    JOIN It_Mst_Det              AS IMD WITH (NOLOCK) ON IMD.Item_Det_Code = LM.Item_Det_Code
    CROSS APPLY (SELECT CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END AS Sgn) AS S
    CROSS APPLY (
        SELECT CASE WHEN MONTH(HD.Vouch_Date) >= 4 THEN MONTH(HD.Vouch_Date) - 3 ELSE MONTH(HD.Vouch_Date) + 9 END AS FIN_MONTH_NO
             , YEAR(HD.Vouch_Date) - CASE WHEN MONTH(HD.Vouch_Date) < 4 THEN 1 ELSE 0 END                        AS FIN_YEAR
    ) AS D
    WHERE HD.Vouch_Date >= @StartDate AND HD.Vouch_Date < @NextDay
      AND HD.Deleted     = 0
      AND HD.Stock_Trans = 0
      AND HD.Branch_Code > 5002
      AND HD.Vouch_Code  > 0
      AND TXN.Deleted    = 0
      AND TXN.Vouch_Code > 0
      AND TXN.Godown_Code = 1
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
SELECT COUNT(*) AS cnt FROM Agg OPTION (RECOMPILE);
`;
    const res = await logicDb.query<{ cnt: number }>(query, {}, { timeoutMs: 300000 });
    return Number(res.rows?.[0]?.cnt || 0);
  });

  const total = monthCounts.reduce((acc, n) => acc + n, 0);

  const internalRes = await prisma.$queryRaw<Array<{ cnt: number }>>`
    SELECT COUNT(*) AS cnt FROM agg_sale_month WITH (NOLOCK)
  `;

  return {
    externalCount: total,
    internalScopeCount: Number(internalRes?.[0]?.cnt || 0),
    scopeLabel: `2024-04 to ${endDate}`,
  };
}

/**
 * Count total rows in Logic ERP for Aggregated Daily Sales (90-day rolling window up to yesterday).
 */
async function countExternalAggSaleDay(): Promise<{
  externalCount: number;
  internalScopeCount: number;
  scopeLabel: string;
}> {
  const retentionDays = 90;
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const endDateStr = formatDate(yesterday);

  const ninetyDaysAgo = new Date(now);
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - retentionDays);
  const startDateStr = formatDate(ninetyDaysAgo);

  const segments = splitRangeByFinYear(startDateStr, endDateStr);

  const segmentCounts = await mapWithConcurrency(segments, 2, async (seg) => {
    const { activeSuffix } = await detectLogicFinYearSuffix(seg.expectedFy);
    const fySuffix = activeSuffix || seg.expectedFy;

    const query = `
DECLARE @StartDate date = '${seg.startDate}';
DECLARE @NextDay   date = '${seg.nextDay}';

;WITH Agg AS (
    SELECT
          CAST(HD.Vouch_Date AS date) AS SALE_DATE
        , HD.Branch_Code              AS STORE_CODE
        , IMD.User_Code               AS ITEM_CODE
    FROM SL_Head${fySuffix}      AS HD  WITH (NOLOCK)
    JOIN SL_Txn${fySuffix}       AS TXN WITH (NOLOCK) ON TXN.Vouch_Code = HD.Vouch_Code
    JOIN Lot_Mst                 AS LM  WITH (NOLOCK) ON LM.Lot_Code = TXN.Lot_Code
                                                     AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
    JOIN It_Mst_Det              AS IMD WITH (NOLOCK) ON IMD.Item_Det_Code = LM.Item_Det_Code
    CROSS APPLY (SELECT CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END AS Sgn) AS S
    WHERE HD.Vouch_Date >= @StartDate AND HD.Vouch_Date < @NextDay
      AND HD.Deleted     = 0
      AND HD.Stock_Trans = 0
      AND HD.Branch_Code > 5002
      AND HD.Vouch_Code  > 0
      AND TXN.Deleted    = 0
      AND TXN.Vouch_Code > 0
      AND TXN.Godown_Code = 1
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
SELECT COUNT(*) AS cnt FROM Agg OPTION (RECOMPILE);
`;
    const res = await logicDb.query<{ cnt: number }>(query, {}, { timeoutMs: 300000 });
    return Number(res.rows?.[0]?.cnt || 0);
  });

  const total = segmentCounts.reduce((acc, n) => acc + n, 0);

  const internalRes = await prisma.$queryRaw<Array<{ cnt: number }>>`
    SELECT COUNT(*) AS cnt
    FROM agg_sale_day WITH (NOLOCK)
    WHERE sale_date >= ${startDateStr} AND sale_date <= ${endDateStr}
  `;

  return {
    externalCount: total,
    internalScopeCount: Number(internalRes?.[0]?.cnt || 0),
    scopeLabel: `${startDateStr} to ${endDateStr}`,
  };
}

function buildClosingStockCountQuery(nextDay: string, fySuffix: string): string {
  return `
DECLARE @NextDay date = '${nextDay}';

WITH Stk AS (
    SELECT  SD.Lot_Code, SD.Branch_Code, SD.Godown_Code,
            SUM(SD.Net_Qty) AS CS_Qty
    FROM STK_Dtxn${fySuffix} AS SD WITH (NOLOCK)
    WHERE SD.Date_ < @NextDay
      AND SD.Branch_Code >= 5003
      AND SD.Godown_Code IS NOT NULL
    GROUP BY SD.Lot_Code, SD.Branch_Code, SD.Godown_Code
    HAVING SUM(SD.Net_Qty) <> 0
),
Grouped AS (
    SELECT
        S.Branch_Code,
        LM.Item_Det_Code,
        S.Godown_Code
    FROM Stk AS S
    JOIN Lot_Mst    AS LM  WITH (NOLOCK) ON LM.Lot_Code = S.Lot_Code AND LM.Exp_dmg IN ('N', 'E', 'D')
    JOIN Branch_Mst AS BM  WITH (NOLOCK) ON BM.Branch_Code = S.Branch_Code
    JOIN Godown_Mst AS GDM WITH (NOLOCK) ON GDM.Godown_Code = S.Godown_Code
    JOIN It_Mst_Det AS IMD WITH (NOLOCK) ON IMD.Item_Det_Code = LM.Item_Det_Code
    GROUP BY S.Branch_Code, LM.Item_Det_Code, S.Godown_Code
    HAVING SUM(S.CS_Qty) <> 0
)
SELECT COUNT(*) AS cnt FROM Grouped OPTION (RECOMPILE);
`;
}

/**
 * Count total rows in Logic ERP for Branch Closing Stock (as on yesterday's snapshot date).
 */
async function countExternalBranchClosingStock(): Promise<{
  externalCount: number;
  internalScopeCount: number;
  scopeLabel: string;
}> {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const reportDate = formatDate(yesterday);
  const nextDay = formatDate(now);

  const fyStart = getFinYearStartForDate(yesterday);
  const expectedFy = `${fyStart}${fyStart + 1}`;
  const { activeSuffix } = await detectLogicFinYearSuffix(expectedFy);
  const fySuffix = activeSuffix || expectedFy;

  const query = buildClosingStockCountQuery(nextDay, fySuffix);
  const res = await logicDb.query<{ cnt: number }>(query, {}, { timeoutMs: 300000 });

  const internalRes = await prisma.$queryRaw<Array<{ cnt: number }>>`
    SELECT COUNT(*) AS cnt
    FROM closing_stock WITH (NOLOCK)
    WHERE report_date = ${reportDate}
  `;

  return {
    externalCount: Number(res.rows?.[0]?.cnt || 0),
    internalScopeCount: Number(internalRes?.[0]?.cnt || 0),
    scopeLabel: `as on ${reportDate}`,
  };
}

/**
 * Count total rows in Logic ERP for Monthly Closing Stock (2024-04 to current month).
 */
async function countExternalMonthlyClosingStock(): Promise<{
  externalCount: number;
  internalScopeCount: number;
  scopeLabel: string;
}> {
  const monthTargets = getMonthlyClosingDatesFromAprilToNow();

  const monthCounts = await mapWithConcurrency(monthTargets, 4, async (target) => {
    const [mYearStr, mMonthStr] = target.monthYear.split("-");
    const fyStart = Number(mMonthStr) >= 4 ? Number(mYearStr) : Number(mYearStr) - 1;
    const expectedFy = `${fyStart}${fyStart + 1}`;
    const { activeSuffix } = await detectLogicFinYearSuffix(expectedFy);
    const fySuffix = activeSuffix || expectedFy;

    const query = buildClosingStockCountQuery(target.nextDay, fySuffix);
    const res = await logicDb.query<{ cnt: number }>(query, {}, { timeoutMs: 600000 });
    return Number(res.rows?.[0]?.cnt || 0);
  });

  const total = monthCounts.reduce((acc, n) => acc + n, 0);

  const internalRes = await prisma.$queryRaw<Array<{ cnt: number }>>`
    SELECT COUNT(*) AS cnt FROM monthly_closing_stock WITH (NOLOCK)
  `;

  const firstMonth = monthTargets[0]?.monthYear || "";
  const lastMonth = monthTargets[monthTargets.length - 1]?.monthYear || "";

  return {
    externalCount: total,
    internalScopeCount: Number(internalRes?.[0]?.cnt || 0),
    scopeLabel: firstMonth && lastMonth ? `${firstMonth} to ${lastMonth}` : "All months",
  };
}

/**
 * Count branches with Store Achievements in Logic ERP for the current month.
 */
async function countExternalStoreAchievements(): Promise<{
  externalCount: number;
  internalScopeCount: number;
  scopeLabel: string;
}> {
  const currentMonth = getCurrentMonthYearStr();
  const res = await fetchStoreAchievementsFromLogicDb({ monthYear: currentMonth });
  if (!res || (res as any).error) {
    throw new Error((res as any)?.error || "Failed to query Store Achievements from Logic ERP");
  }

  const internalRes = await prisma.$queryRaw<Array<{ cnt: number }>>`
    SELECT COUNT(*) AS cnt
    FROM store_achievements WITH (NOLOCK)
    WHERE month_year = ${currentMonth}
  `;

  return {
    externalCount: res.achievements?.size || 0,
    internalScopeCount: Number(internalRes?.[0]?.cnt || 0),
    scopeLabel: currentMonth,
  };
}

/**
 * Count Day-Wise Store Sales (branch x day) rows in Logic ERP for the current month.
 */
async function countExternalDayWiseStoreSales(): Promise<{
  externalCount: number;
  internalScopeCount: number;
  scopeLabel: string;
}> {
  const currentMonth = getCurrentMonthYearStr();
  const norm = normalizeMonthYearVariants(currentMonth);
  const days = generateMonthDays(norm.year, norm.month);
  const startDate = days[0].dateStr;
  const lastDayParts = days[days.length - 1].dateStr.split("-").map(Number);
  const endExclObj = new Date(lastDayParts[0], lastDayParts[1] - 1, lastDayParts[2] + 1);
  const endDate = formatDate(endExclObj);

  const preferredFy = getLogicFinYear(startDate);
  const { activeSuffix: finYear } = await detectLogicFinYearSuffix(preferredFy);

  const querySql = `
SELECT COUNT(*) AS cnt FROM (
  SELECT
      BM.Branch_Code,
      CONVERT(VARCHAR(10), HD.Vouch_Date, 120) AS Sale_Date
  FROM SL_Head${finYear} AS HD WITH (NOLOCK)
  JOIN SL_Txn${finYear} AS TXN WITH (NOLOCK) ON HD.Vouch_Code = TXN.Vouch_Code
  JOIN Branch_Mst AS BM WITH (NOLOCK) ON HD.Branch_Code = BM.Branch_Code
  WHERE HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @endDate
    AND HD.Deleted = 0
    AND HD.Stock_Trans = 0
    AND HD.Branch_Code > 5002
    AND HD.Vouch_Code > 0
    AND TXN.Deleted = 0
    AND TXN.Vouch_Code > 0
    AND TXN.Godown_Code = 1
  GROUP BY BM.Branch_Code, CONVERT(VARCHAR(10), HD.Vouch_Date, 120)
) AS T
OPTION (RECOMPILE);
`;
  const res = await logicDb.query<{ cnt: number }>(
    querySql,
    { startDate, endDate },
    { timeoutMs: 60000 }
  );

  const internalRes = await prisma.$queryRaw<Array<{ cnt: number }>>`
    SELECT COUNT(*) AS cnt
    FROM day_wise_store_sale_days WITH (NOLOCK)
    WHERE [date] >= ${startDate} AND [date] < ${endDate}
  `;

  return {
    externalCount: Number(res.rows?.[0]?.cnt || 0),
    internalScopeCount: Number(internalRes?.[0]?.cnt || 0),
    scopeLabel: norm.textFormat,
  };
}

/**
 * Count Warehouse Inventory grouped rows in External DB (M99_Master + Logic) as on yesterday.
 */
async function countExternalWarehouseInventory(): Promise<{
  externalCount: number;
  internalScopeCount: number;
  scopeLabel: string;
}> {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const closingDate = formatDate(yesterday);

  const query = `
SELECT COUNT(*) AS cnt FROM (
  SELECT
        D.Closing_Inventory_Date
      , D.Branch_Code
      , LM.godown_code
      , ISNULL(LM.item_det_code, 0) AS Item_Det_Code
      , CASE WHEN LM.item_det_code IS NULL THEN D.Item_Code END AS NullItemCode
  FROM dbo.DailyWarehouseInventory AS D WITH (NOLOCK)
  LEFT JOIN LOGICDBS99.dbo.Lot_Mst AS LM WITH (NOLOCK)
         ON LM.lot_code = D.lot_code
  WHERE D.Closing_Inventory_Date = '${closingDate}'
  GROUP BY
        D.Closing_Inventory_Date
      , D.Branch_Code
      , LM.godown_code
      , ISNULL(LM.item_det_code, 0)
      , CASE WHEN LM.item_det_code IS NULL THEN D.Item_Code END
) AS T
OPTION (RECOMPILE);
`;
  const m99 = externalDb.database("M99_Master");
  const res = await m99.query<{ cnt: number }>(query, {}, { timeoutMs: 120000 });

  const internalRes = await prisma.$queryRaw<Array<{ cnt: number }>>`
    SELECT COUNT(*) AS cnt
    FROM daily_warehouse_inventory WITH (NOLOCK)
    WHERE closing_date = ${closingDate}
  `;

  return {
    externalCount: Number(res.rows?.[0]?.cnt || 0),
    internalScopeCount: Number(internalRes?.[0]?.cnt || 0),
    scopeLabel: `as on ${closingDate}`,
  };
}

const COUNT_RUNNERS: Record<
  ExternalCountDatasetKey,
  () => Promise<{ externalCount: number; internalScopeCount: number; scopeLabel: string }>
> = {
  store_achievements: countExternalStoreAchievements,
  day_wise_store_sales: countExternalDayWiseStoreSales,
  agg_sale_month: countExternalAggSaleMonth,
  agg_sale_day: countExternalAggSaleDay,
  closing_stock: countExternalBranchClosingStock,
  monthly_closing_stock: countExternalMonthlyClosingStock,
  warehouse_inventory: countExternalWarehouseInventory,
};

export interface ExternalCountJobState {
  key: ExternalCountDatasetKey;
  status: "IDLE" | "RUNNING" | "DONE" | "ERROR";
  startedAt: string | null;
  result: ExternalCountResult | null;
}

const externalCountJobs = new Map<ExternalCountDatasetKey, ExternalCountJobState>();

function getOrInitJobState(key: ExternalCountDatasetKey): ExternalCountJobState {
  const existing = externalCountJobs.get(key);
  if (existing) return existing;
  const init: ExternalCountJobState = {
    key,
    status: "IDLE",
    startedAt: null,
    result: null,
  };
  externalCountJobs.set(key, init);
  return init;
}

export function startExternalCountJobs(
  requestedKeys?: ExternalCountDatasetKey[]
): ExternalCountJobState[] {
  const keys =
    requestedKeys && requestedKeys.length > 0
      ? requestedKeys.filter((k) => EXTERNAL_COUNT_KEYS.includes(k))
      : EXTERNAL_COUNT_KEYS;

  for (const key of keys) {
    const current = getOrInitJobState(key);
    if (current.status === "RUNNING") continue;

    const started = Date.now();
    externalCountJobs.set(key, {
      key,
      status: "RUNNING",
      startedAt: new Date(started).toISOString(),
      result: current.result,
    });

    void (async () => {
      try {
        const data = await COUNT_RUNNERS[key]();
        const result: ExternalCountResult = {
          key,
          externalCount: data.externalCount,
          internalScopeCount: data.internalScopeCount,
          scopeLabel: data.scopeLabel,
          checkedAt: new Date().toISOString(),
          durationMs: Date.now() - started,
          error: null,
        };
        externalCountJobs.set(key, {
          key,
          status: "DONE",
          startedAt: externalCountJobs.get(key)?.startedAt || null,
          result,
        });
      } catch (err: any) {
        console.error(`[ExternalCount] Failed for ${key}:`, err?.message || err);
        const result: ExternalCountResult = {
          key,
          externalCount: null,
          internalScopeCount: null,
          scopeLabel: "",
          checkedAt: new Date().toISOString(),
          durationMs: Date.now() - started,
          error: err?.message || "Failed to query external database",
        };
        externalCountJobs.set(key, {
          key,
          status: "ERROR",
          startedAt: externalCountJobs.get(key)?.startedAt || null,
          result,
        });
      }
    })();
  }

  return keys.map((k) => getOrInitJobState(k));
}

export function getExternalCountJobStatuses(
  requestedKeys?: ExternalCountDatasetKey[]
): ExternalCountJobState[] {
  const keys =
    requestedKeys && requestedKeys.length > 0
      ? requestedKeys.filter((k) => EXTERNAL_COUNT_KEYS.includes(k))
      : EXTERNAL_COUNT_KEYS;

  return keys.map((k) => getOrInitJobState(k));
}

export async function getExternalDatasetCounts(
  requestedKeys?: ExternalCountDatasetKey[]
): Promise<ExternalCountResult[]> {
  const keys =
    requestedKeys && requestedKeys.length > 0
      ? requestedKeys.filter((k) => EXTERNAL_COUNT_KEYS.includes(k))
      : EXTERNAL_COUNT_KEYS;

  return Promise.all(
    keys.map(async (key): Promise<ExternalCountResult> => {
      const started = Date.now();
      try {
        const data = await COUNT_RUNNERS[key]();
        return {
          key,
          externalCount: data.externalCount,
          internalScopeCount: data.internalScopeCount,
          scopeLabel: data.scopeLabel,
          checkedAt: new Date().toISOString(),
          durationMs: Date.now() - started,
          error: null,
        };
      } catch (err: any) {
        console.error(`[ExternalCount] Failed for ${key}:`, err?.message || err);
        return {
          key,
          externalCount: null,
          internalScopeCount: null,
          scopeLabel: "",
          checkedAt: new Date().toISOString(),
          durationMs: Date.now() - started,
          error: err?.message || "Failed to query external database",
        };
      }
    })
  );
}

export interface SyncMissingResult {
  success: boolean;
  key: ExternalCountDatasetKey;
  message: string;
  syncedScopes: string[];
  rowsSynced: number;
}

function groupContiguousDates(sortedDates: string[]): Array<{ startDate: string; endDate: string }> {
  if (sortedDates.length === 0) return [];
  const ranges: Array<{ startDate: string; endDate: string }> = [];
  let start = sortedDates[0];
  let prev = sortedDates[0];

  for (let i = 1; i < sortedDates.length; i++) {
    const curr = sortedDates[i];
    const prevD = new Date(`${prev}T00:00:00`);
    prevD.setDate(prevD.getDate() + 1);
    if (formatDate(prevD) === curr) {
      prev = curr;
    } else {
      ranges.push({ startDate: start, endDate: prev });
      start = curr;
      prev = curr;
    }
  }
  ranges.push({ startDate: start, endDate: prev });
  return ranges;
}

async function syncMissingAggSaleMonth(): Promise<Omit<SyncMissingResult, "key">> {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const endDate = formatDate(yesterday);

  const targetFinYearMonths = getExpectedFinYearMonthsFrom2024ToNow(now);
  const extByFym = new Map<number, number>();

  const perMonthCounts = await mapWithConcurrency(targetFinYearMonths, 2, async (targetFym) => {
    const startYearNum = Math.floor(targetFym / 100);
    const finMonthNo = targetFym % 100;
    const expectedFy = `${startYearNum}${startYearNum + 1}`;
    const { activeSuffix } = await detectLogicFinYearSuffix(expectedFy);
    const fySuffix = activeSuffix || expectedFy;

    const { startDate, nextDay, finYearMonth } = getFinMonthDateRange(
      startYearNum,
      finMonthNo,
      endDate
    );
    if (startDate > endDate) return null;

    const query = `
DECLARE @StartDate date = '${startDate}';
DECLARE @NextDay   date = '${nextDay}';

;WITH Agg AS (
    SELECT
          D.FIN_YEAR * 100 + D.FIN_MONTH_NO AS FIN_YEAR_MONTH
        , HD.Branch_Code AS STORE_CODE
        , IMD.User_Code  AS ITEM_CODE
    FROM SL_Head${fySuffix}      AS HD  WITH (NOLOCK)
    JOIN SL_Txn${fySuffix}       AS TXN WITH (NOLOCK) ON TXN.Vouch_Code = HD.Vouch_Code
    JOIN Lot_Mst                 AS LM  WITH (NOLOCK) ON LM.Lot_Code = TXN.Lot_Code
                                                     AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
    JOIN It_Mst_Det              AS IMD WITH (NOLOCK) ON IMD.Item_Det_Code = LM.Item_Det_Code
    CROSS APPLY (SELECT CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END AS Sgn) AS S
    CROSS APPLY (
        SELECT CASE WHEN MONTH(HD.Vouch_Date) >= 4 THEN MONTH(HD.Vouch_Date) - 3 ELSE MONTH(HD.Vouch_Date) + 9 END AS FIN_MONTH_NO
             , YEAR(HD.Vouch_Date) - CASE WHEN MONTH(HD.Vouch_Date) < 4 THEN 1 ELSE 0 END                        AS FIN_YEAR
    ) AS D
    WHERE HD.Vouch_Date >= @StartDate AND HD.Vouch_Date < @NextDay
      AND HD.Deleted     = 0
      AND HD.Stock_Trans = 0
      AND HD.Branch_Code > 5002
      AND HD.Vouch_Code  > 0
      AND TXN.Deleted    = 0
      AND TXN.Vouch_Code > 0
      AND TXN.Godown_Code = 1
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
SELECT COUNT(*) AS cnt FROM Agg OPTION (RECOMPILE);
`;
    const res = await logicDb.query<{ cnt: number }>(query, {}, { timeoutMs: 300000 });
    return { finYearMonth, cnt: Number(res.rows?.[0]?.cnt || 0) };
  });

  for (const item of perMonthCounts) {
    if (item) {
      extByFym.set(item.finYearMonth, item.cnt);
    }
  }

  const intRows = await prisma.$queryRaw<Array<{ fin_year_month: number; cnt: number }>>`
    SELECT fin_year_month, COUNT(*) AS cnt
    FROM agg_sale_month WITH (NOLOCK)
    GROUP BY fin_year_month
  `;
  const intByFym = new Map<number, number>();
  for (const r of intRows) {
    intByFym.set(Number(r.fin_year_month), Number(r.cnt || 0));
  }

  const allFyms = new Set<number>([...extByFym.keys(), ...intByFym.keys()]);
  const mismatchedFyms = Array.from(allFyms)
    .filter((fym) => (extByFym.get(fym) || 0) !== (intByFym.get(fym) || 0))
    .sort((a, b) => a - b);

  if (mismatchedFyms.length === 0) {
    return {
      success: true,
      message: "All Aggregated Monthly Sales months already match external DB.",
      syncedScopes: [],
      rowsSynced: 0,
    };
  }

  const result = await syncAggSaleMonthToInternalDb({
    finYearMonths: mismatchedFyms,
    force: true,
  });
  await insertSyncLog("SUCCESS_AGG_SALE_MONTH", result.message);

  return {
    success: result.success,
    message: `Synced ${mismatchedFyms.length} mismatched month(s): ${mismatchedFyms.join(", ")}. ${result.message}`,
    syncedScopes: mismatchedFyms.map(String),
    rowsSynced: result.totalSyncedRows || 0,
  };
}

async function syncMissingAggSaleDay(): Promise<Omit<SyncMissingResult, "key">> {
  const retentionDays = 90;
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const endDateStr = formatDate(yesterday);

  const ninetyDaysAgo = new Date(now);
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - retentionDays);
  const startDateStr = formatDate(ninetyDaysAgo);

  const segments = splitRangeByFinYear(startDateStr, endDateStr);
  const extByDate = new Map<string, number>();

  const perSegRows = await mapWithConcurrency(segments, 2, async (seg) => {
    const { activeSuffix } = await detectLogicFinYearSuffix(seg.expectedFy);
    const fySuffix = activeSuffix || seg.expectedFy;
    const query = `
DECLARE @StartDate date = '${seg.startDate}';
DECLARE @NextDay   date = '${seg.nextDay}';

;WITH Agg AS (
    SELECT
          CONVERT(varchar(10), CAST(HD.Vouch_Date AS date), 120) AS SALE_DATE
        , HD.Branch_Code AS STORE_CODE
        , IMD.User_Code  AS ITEM_CODE
    FROM SL_Head${fySuffix}      AS HD  WITH (NOLOCK)
    JOIN SL_Txn${fySuffix}       AS TXN WITH (NOLOCK) ON TXN.Vouch_Code = HD.Vouch_Code
    JOIN Lot_Mst                 AS LM  WITH (NOLOCK) ON LM.Lot_Code = TXN.Lot_Code
                                                     AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
    JOIN It_Mst_Det              AS IMD WITH (NOLOCK) ON IMD.Item_Det_Code = LM.Item_Det_Code
    CROSS APPLY (SELECT CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END AS Sgn) AS S
    WHERE HD.Vouch_Date >= @StartDate AND HD.Vouch_Date < @NextDay
      AND HD.Deleted     = 0
      AND HD.Stock_Trans = 0
      AND HD.Branch_Code > 5002
      AND HD.Vouch_Code  > 0
      AND TXN.Deleted    = 0
      AND TXN.Vouch_Code > 0
      AND TXN.Godown_Code = 1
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
SELECT SALE_DATE, COUNT(*) AS cnt FROM Agg GROUP BY SALE_DATE OPTION (RECOMPILE);
`;
    const res = await logicDb.query<{ SALE_DATE: string; cnt: number }>(
      query,
      {},
      { timeoutMs: 300000 }
    );
    return res.rows || [];
  });

  for (const rows of perSegRows) {
    for (const r of rows) {
      const d = String(r.SALE_DATE).slice(0, 10);
      extByDate.set(d, (extByDate.get(d) || 0) + Number(r.cnt || 0));
    }
  }

  const intRows = await prisma.$queryRaw<Array<{ saleDate: string; cnt: number }>>`
    SELECT CONVERT(varchar(10), sale_date, 120) AS saleDate, COUNT(*) AS cnt
    FROM agg_sale_day WITH (NOLOCK)
    WHERE sale_date >= ${startDateStr} AND sale_date <= ${endDateStr}
    GROUP BY sale_date
  `;
  const intByDate = new Map<string, number>();
  for (const r of intRows) {
    intByDate.set(String(r.saleDate).slice(0, 10), Number(r.cnt || 0));
  }

  const allDates = new Set<string>([...extByDate.keys(), ...intByDate.keys()]);
  const mismatchedDates = Array.from(allDates)
    .filter((d) => (extByDate.get(d) || 0) !== (intByDate.get(d) || 0))
    .sort();

  if (mismatchedDates.length === 0) {
    return {
      success: true,
      message: "All 90-day Aggregated Daily Sales dates already match external DB.",
      syncedScopes: [],
      rowsSynced: 0,
    };
  }

  const ranges = groupContiguousDates(mismatchedDates);
  let totalSyncedRows = 0;
  for (const range of ranges) {
    const res = await syncAggSaleDayToInternalDb({
      startDate: range.startDate,
      endDate: range.endDate,
    });
    totalSyncedRows += res.totalSyncedRows || 0;
  }

  const msg = `Synced ${mismatchedDates.length} mismatched day(s) (${ranges.map((r) => `${r.startDate}..${r.endDate}`).join(", ")}): ${totalSyncedRows.toLocaleString()} rows.`;
  await insertSyncLog("SUCCESS_AGG_SALE_DAY", msg);

  return {
    success: true,
    message: msg,
    syncedScopes: mismatchedDates,
    rowsSynced: totalSyncedRows,
  };
}

async function syncMissingBranchClosingStock(): Promise<Omit<SyncMissingResult, "key">> {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const reportDate = formatDate(yesterday);

  const res = await syncClosingStockToReportingDb({ reportEndDate: reportDate });
  await insertSyncLog("SUCCESS_CLOSING_STOCK", res.message);

  return {
    success: res.success,
    message: res.message,
    syncedScopes: [reportDate],
    rowsSynced: res.rowsSaved || 0,
  };
}

async function syncMissingMonthlyClosingStock(): Promise<Omit<SyncMissingResult, "key">> {
  const monthTargets = getMonthlyClosingDatesFromAprilToNow();

  const intRows = await prisma.$queryRaw<Array<{ month_year: string; cnt: number }>>`
    SELECT month_year, COUNT(*) AS cnt
    FROM monthly_closing_stock WITH (NOLOCK)
    GROUP BY month_year
  `;
  const intByMonth = new Map<string, number>();
  for (const r of intRows) {
    intByMonth.set(String(r.month_year), Number(r.cnt || 0));
  }

  const extCounts = await mapWithConcurrency(monthTargets, 4, async (target) => {
    const [mYearStr, mMonthStr] = target.monthYear.split("-");
    const fyStart = Number(mMonthStr) >= 4 ? Number(mYearStr) : Number(mYearStr) - 1;
    const expectedFy = `${fyStart}${fyStart + 1}`;
    const { activeSuffix } = await detectLogicFinYearSuffix(expectedFy);
    const fySuffix = activeSuffix || expectedFy;

    const query = buildClosingStockCountQuery(target.nextDay, fySuffix);
    const res = await logicDb.query<{ cnt: number }>(query, {}, { timeoutMs: 600000 });
    return {
      monthYear: target.monthYear,
      extCount: Number(res.rows?.[0]?.cnt || 0),
    };
  });

  const mismatchedMonths = extCounts
    .filter((m) => m.extCount !== (intByMonth.get(m.monthYear) || 0))
    .map((m) => m.monthYear);

  if (mismatchedMonths.length === 0) {
    return {
      success: true,
      message: "All Monthly Closing Stock months already match external DB.",
      syncedScopes: [],
      rowsSynced: 0,
    };
  }

  let totalRowsSaved = 0;
  for (const monthYear of mismatchedMonths) {
    const res = await syncMonthlyClosingStockToReportingDb({
      startMonthYear: monthYear,
      endMonthYear: monthYear,
      force: true,
    });
    totalRowsSaved += res.totalRowsSaved || 0;
  }

  const msg = `Synced ${mismatchedMonths.length} mismatched month(s): ${mismatchedMonths.join(", ")} (${totalRowsSaved.toLocaleString()} rows).`;
  await insertSyncLog("SUCCESS_MONTHLY_CLOSING_STOCK", msg);

  return {
    success: true,
    message: msg,
    syncedScopes: mismatchedMonths,
    rowsSynced: totalRowsSaved,
  };
}

async function syncMissingStoreAchievements(): Promise<Omit<SyncMissingResult, "key">> {
  const currentMonth = getCurrentMonthYearStr();
  const res = await syncAndSaveStoreAchievementsToDb({ monthYear: currentMonth });
  if (res.success) {
    await insertSyncLog("SUCCESS_STORE_ACHIEVEMENTS", res.message);
  }
  return {
    success: Boolean(res.success),
    message: res.message,
    syncedScopes: [currentMonth],
    rowsSynced: Number((res as any).count || 0),
  };
}

async function syncMissingDayWiseStoreSales(): Promise<Omit<SyncMissingResult, "key">> {
  const currentMonth = getCurrentMonthYearStr();
  const res = await syncDayWiseStoreSalesFromLogicDb({ monthYear: currentMonth });
  const count = Number(res?.count || 0);
  const msg = `Synced Day-Wise Store Sales for ${currentMonth} (${count.toLocaleString()} rows).`;
  if (res?.success) {
    await insertSyncLog("SUCCESS_DAY_WISE_STORE_SALES", msg);
  }
  return {
    success: Boolean(res?.success),
    message: msg,
    syncedScopes: [currentMonth],
    rowsSynced: count,
  };
}

async function syncMissingWarehouseInventory(): Promise<Omit<SyncMissingResult, "key">> {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const closingDate = formatDate(yesterday);
  const res = await syncWarehouseInventoryToReportingDb({ closingDate });
  if (res.success) {
    await insertSyncLog("SUCCESS_WAREHOUSE_INVENTORY", res.message);
  }
  return {
    success: res.success,
    message: res.message,
    syncedScopes: [closingDate],
    rowsSynced: res.rowsSaved || 0,
  };
}

export async function syncMissingExternalDataset(
  key: ExternalCountDatasetKey
): Promise<SyncMissingResult> {
  if (!tryAcquireSyncLock(key)) {
    return {
      success: false,
      key,
      message: `Sync for '${key}' is already in progress. Please wait for it to finish.`,
      syncedScopes: [],
      rowsSynced: 0,
    };
  }

  await recordStageStart(key, `Sync missing ${key}`, "mismatch-check", 0, "MANUAL");

  try {
    let outcome: Omit<SyncMissingResult, "key">;
    switch (key) {
      case "store_achievements":
        outcome = await syncMissingStoreAchievements();
        break;
      case "day_wise_store_sales":
        outcome = await syncMissingDayWiseStoreSales();
        break;
      case "agg_sale_month":
        outcome = await syncMissingAggSaleMonth();
        break;
      case "agg_sale_day":
        outcome = await syncMissingAggSaleDay();
        break;
      case "closing_stock":
        outcome = await syncMissingBranchClosingStock();
        break;
      case "monthly_closing_stock":
        outcome = await syncMissingMonthlyClosingStock();
        break;
      case "warehouse_inventory":
        outcome = await syncMissingWarehouseInventory();
        break;
      default:
        return {
          success: false,
          key,
          message: `Unsupported key: ${key}`,
          syncedScopes: [],
          rowsSynced: 0,
        };
    }

    await recordStageFinish(key, outcome.success, outcome.success ? null : outcome.message, {
      rowsSaved: outcome.rowsSynced,
      scopeKey: outcome.syncedScopes.join(",").slice(0, 100) || null,
    });
    return { key, ...outcome };
  } catch (err: any) {
    const errMsg = err?.message || `Failed to sync missing data for ${key}`;
    await recordStageFinish(key, false, errMsg);
    return {
      success: false,
      key,
      message: errMsg,
      syncedScopes: [],
      rowsSynced: 0,
    };
  } finally {
    releaseSyncLock(key);
  }
}
