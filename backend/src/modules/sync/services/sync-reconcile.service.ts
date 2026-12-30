import { logicDb } from "../../../database/external";
import prisma from "../../../database/prisma";
import { detectLogicFinYearSuffix } from "../../report/services/logic-achievement.service";
import { toFiniteNumber } from "../../../utils/syncDbHelpers";

export interface DailyWatermarkRow {
  sale_date: string;
  sale_qty: number;
  net_sale_value: number;
}

export interface MonthlyWatermarkRow {
  fin_year_month: number;
  sale_qty: number;
  net_sale_value: number;
}

const QTY_TOLERANCE = 0.05;
const VALUE_TOLERANCE = 1.0;

/**
 * Pure comparison helper: returns sorted YYYY-MM-DD dates where external vs internal
 * quantity or net sale value differ beyond rounding tolerance.
 */
export function diffDailyWatermarks(
  externalRows: DailyWatermarkRow[],
  internalRows: DailyWatermarkRow[]
): string[] {
  const extMap = new Map<string, { qty: number; val: number }>();
  for (const r of externalRows) {
    const dt = String(r.sale_date || "").slice(0, 10);
    if (!dt) continue;
    extMap.set(dt, {
      qty: toFiniteNumber(r.sale_qty),
      val: toFiniteNumber(r.net_sale_value),
    });
  }

  const intMap = new Map<string, { qty: number; val: number }>();
  for (const r of internalRows) {
    const dt = String(r.sale_date || "").slice(0, 10);
    if (!dt) continue;
    intMap.set(dt, {
      qty: toFiniteNumber(r.sale_qty),
      val: toFiniteNumber(r.net_sale_value),
    });
  }

  const allDates = new Set<string>([...extMap.keys(), ...intMap.keys()]);
  const mismatched: string[] = [];

  for (const dt of allDates) {
    const ext = extMap.get(dt) ?? { qty: 0, val: 0 };
    const intl = intMap.get(dt) ?? { qty: 0, val: 0 };
    if (
      Math.abs(ext.qty - intl.qty) > QTY_TOLERANCE ||
      Math.abs(ext.val - intl.val) > VALUE_TOLERANCE
    ) {
      mismatched.push(dt);
    }
  }

  return mismatched.sort((a, b) => b.localeCompare(a)); // newest first
}

/**
 * Pure comparison helper: returns fin_year_month numbers where external vs internal
 * quantity or net sale value differ beyond rounding tolerance.
 */
export function diffMonthlyWatermarks(
  externalRows: MonthlyWatermarkRow[],
  internalRows: MonthlyWatermarkRow[]
): number[] {
  const extMap = new Map<number, { qty: number; val: number }>();
  for (const r of externalRows) {
    const fym = Number(r.fin_year_month);
    if (!Number.isFinite(fym)) continue;
    extMap.set(fym, {
      qty: toFiniteNumber(r.sale_qty),
      val: toFiniteNumber(r.net_sale_value),
    });
  }

  const intMap = new Map<number, { qty: number; val: number }>();
  for (const r of internalRows) {
    const fym = Number(r.fin_year_month);
    if (!Number.isFinite(fym)) continue;
    intMap.set(fym, {
      qty: toFiniteNumber(r.sale_qty),
      val: toFiniteNumber(r.net_sale_value),
    });
  }

  const allMonths = new Set<number>([...extMap.keys(), ...intMap.keys()]);
  const mismatched: number[] = [];

  for (const fym of allMonths) {
    const ext = extMap.get(fym) ?? { qty: 0, val: 0 };
    const intl = intMap.get(fym) ?? { qty: 0, val: 0 };
    if (
      Math.abs(ext.qty - intl.qty) > QTY_TOLERANCE ||
      Math.abs(ext.val - intl.val) > VALUE_TOLERANCE
    ) {
      mismatched.push(fym);
    }
  }

  return mismatched.sort((a, b) => a - b);
}

/**
 * Computes the Indian FY start date (YYYY-04-01) containing `dateStr`.
 */
export function getFiscalYearStartDate(dateStr: string): string {
  const [yStr, mStr] = dateStr.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const fyStartYear = m >= 4 ? y : y - 1;
  return `${fyStartYear}-04-01`;
}

/**
 * Compares daily qty & net_sale_value watermarks between Logic ERP and internal `agg_sale_day`
 * over the recent lookback window (clamped to the active FY) and returns mismatched dates.
 */
export async function findMismatchedAggSaleDayDates(params: {
  yesterdayStr: string;
  lookbackDays?: number;
}): Promise<string[]> {
  const { yesterdayStr, lookbackDays = 14 } = params;

  try {
    const { activeSuffix } = await detectLogicFinYearSuffix("20262027");
    const fySuffix = activeSuffix || "20262027";
    if (!/^\d{8}$/.test(fySuffix)) return [];

    const endD = new Date(`${yesterdayStr}T00:00:00Z`);
    const startD = new Date(endD);
    startD.setUTCDate(startD.getUTCDate() - Math.max(0, lookbackDays - 1));
    const rawStartStr = startD.toISOString().slice(0, 10);
    const fyStartStr = getFiscalYearStartDate(yesterdayStr);
    const startStr = rawStartStr < fyStartStr ? fyStartStr : rawStartStr;

    const nextDayD = new Date(endD);
    nextDayD.setUTCDate(nextDayD.getUTCDate() + 1);
    const nextDayStr = nextDayD.toISOString().slice(0, 10);

    const extQuery = `
      SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
      SELECT
          CONVERT(varchar(10), CAST(HD.Vouch_Date AS date), 120) AS sale_date,
          SUM(CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END * TXN.Tot_Qty) AS sale_qty,
          SUM(CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END * TXN.Calc_Net_Amt) AS net_sale_value
      FROM SL_Head${fySuffix} AS HD WITH (NOLOCK)
      JOIN SL_Txn${fySuffix}  AS TXN WITH (NOLOCK) ON TXN.Vouch_Code = HD.Vouch_Code
      JOIN Lot_Mst            AS LM  WITH (NOLOCK) ON LM.Lot_Code = TXN.Lot_Code
                                                  AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
      JOIN Godown_Mst         AS GDM WITH (NOLOCK) ON GDM.Godown_Code = TXN.Godown_Code
                                                  AND GDM.Godown_Code IN (1)
      WHERE HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @nextDay
        AND HD.Deleted = 0
        AND HD.Stock_Trans = 0
        AND HD.Vouch_Code > 0
        AND TXN.Deleted = 0
        AND TXN.Vouch_Code > 0
      GROUP BY CAST(HD.Vouch_Date AS date)
    `;

    const intQuery = `
      SELECT
          CONVERT(varchar(10), sale_date, 120) AS sale_date,
          SUM(sale_qty) AS sale_qty,
          SUM(net_sale_value) AS net_sale_value
      FROM agg_sale_day WITH (NOLOCK)
      WHERE sale_date >= '${startStr}' AND sale_date <= '${yesterdayStr}'
      GROUP BY sale_date
    `;

    const [extRes, intRows] = await Promise.all([
      logicDb.query<DailyWatermarkRow>(
        extQuery,
        { startDate: startStr, nextDay: nextDayStr },
        { timeoutMs: 60000 }
      ),
      prisma.$queryRawUnsafe<DailyWatermarkRow[]>(intQuery),
    ]);

    const mismatched = diffDailyWatermarks(extRes.rows || [], intRows || []);
    if (mismatched.length > 0) {
      console.log(
        `[SyncReconcile] Detected ${mismatched.length} mismatched agg_sale_day date(s) in [${startStr}..${yesterdayStr}]: [${mismatched.join(", ")}]`
      );
    }
    return mismatched;
  } catch (err: any) {
    console.warn(
      `[SyncReconcile] Daily watermark check skipped due to error: ${err?.message || err}`
    );
    return [];
  }
}

/**
 * Compares monthly qty & net_sale_value watermarks for recent FY months
 * between Logic ERP and internal `agg_sale_month`.
 */
export async function findMismatchedAggSaleMonthCodes(params: {
  finYearMonths: number[];
}): Promise<number[]> {
  const { finYearMonths } = params;
  if (!finYearMonths || finYearMonths.length === 0) return [];

  try {
    const { activeSuffix } = await detectLogicFinYearSuffix("20262027");
    const fySuffix = activeSuffix || "20262027";
    if (!/^\d{8}$/.test(fySuffix)) return [];

    const activeFyStart = Number(fySuffix.slice(0, 4));
    const targetMonths = finYearMonths.filter(
      (fym) => Math.floor(fym / 100) === activeFyStart
    );
    if (targetMonths.length === 0) return [];

    const minFym = Math.min(...targetMonths);
    const maxFym = Math.max(...targetMonths);

    const fymToStartEnd = (fym: number) => {
      const fy = Math.floor(fym / 100);
      const fm = fym % 100;
      const calMonth = fm <= 9 ? fm + 3 : fm - 9; // 1..12
      const calYear = fm <= 9 ? fy : fy + 1;
      const start = `${calYear}-${String(calMonth).padStart(2, "0")}-01`;
      const nextDate = new Date(Date.UTC(calYear, calMonth, 1)); // 1st of next month
      const nextDay = nextDate.toISOString().slice(0, 10);
      return { start, nextDay };
    };

    const rangeStart = fymToStartEnd(minFym).start;
    const rangeNextDay = fymToStartEnd(maxFym).nextDay;

    const extQuery = `
      SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
      SELECT
          (CASE WHEN MONTH(HD.Vouch_Date) >= 4 THEN YEAR(HD.Vouch_Date) ELSE YEAR(HD.Vouch_Date) - 1 END) * 100
            + (CASE WHEN MONTH(HD.Vouch_Date) >= 4 THEN MONTH(HD.Vouch_Date) - 3 ELSE MONTH(HD.Vouch_Date) + 9 END) AS fin_year_month,
          SUM(CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END * TXN.Tot_Qty) AS sale_qty,
          SUM(CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END * TXN.Calc_Net_Amt) AS net_sale_value
      FROM SL_Head${fySuffix} AS HD WITH (NOLOCK)
      JOIN SL_Txn${fySuffix}  AS TXN WITH (NOLOCK) ON TXN.Vouch_Code = HD.Vouch_Code
      JOIN Lot_Mst            AS LM  WITH (NOLOCK) ON LM.Lot_Code = TXN.Lot_Code
                                                  AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
      JOIN Godown_Mst         AS GDM WITH (NOLOCK) ON GDM.Godown_Code = TXN.Godown_Code
                                                  AND GDM.Godown_Code IN (1)
      WHERE HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @nextDay
        AND HD.Deleted = 0
        AND HD.Stock_Trans = 0
        AND HD.Vouch_Code > 0
        AND TXN.Deleted = 0
        AND TXN.Vouch_Code > 0
      GROUP BY
          (CASE WHEN MONTH(HD.Vouch_Date) >= 4 THEN YEAR(HD.Vouch_Date) ELSE YEAR(HD.Vouch_Date) - 1 END) * 100
            + (CASE WHEN MONTH(HD.Vouch_Date) >= 4 THEN MONTH(HD.Vouch_Date) - 3 ELSE MONTH(HD.Vouch_Date) + 9 END)
    `;

    const fymListSql = targetMonths.join(",");
    const intQuery = `
      SELECT
          fin_year_month,
          SUM(sale_qty) AS sale_qty,
          SUM(net_sale_value) AS net_sale_value
      FROM agg_sale_month WITH (NOLOCK)
      WHERE fin_year_month IN (${fymListSql})
      GROUP BY fin_year_month
    `;

    const [extRes, intRows] = await Promise.all([
      logicDb.query<MonthlyWatermarkRow>(
        extQuery,
        { startDate: rangeStart, nextDay: rangeNextDay },
        { timeoutMs: 60000 }
      ),
      prisma.$queryRawUnsafe<MonthlyWatermarkRow[]>(intQuery),
    ]);

    const extFiltered = (extRes.rows || []).filter((r) =>
      targetMonths.includes(Number(r.fin_year_month))
    );
    const mismatched = diffMonthlyWatermarks(extFiltered, intRows || []);
    if (mismatched.length > 0) {
      console.log(
        `[SyncReconcile] Detected ${mismatched.length} mismatched agg_sale_month period(s): [${mismatched.join(", ")}]`
      );
    }
    return mismatched;
  } catch (err: any) {
    console.warn(
      `[SyncReconcile] Monthly watermark check skipped due to error: ${err?.message || err}`
    );
    return [];
  }
}
