import {
  syncBranchesData,
  syncItemsData,
  syncSchemesData,
  getLastSyncLog,
  insertSyncLog,
} from "./sync.service";
import { syncStockFromFtp } from "../../stock/services/stock.service";
import {
  syncAndSaveStoreAchievementsToDb,
  getCurrentMonthYearStr,
} from "../../report/services/logic-achievement.service";
import {
  syncDayWiseStoreSalesFromLogicDb,
  cleanupOldDayWiseStoreSales,
} from "../../report/services/day-wise-store-sale.service";
import {
  syncAggSaleMonthToInternalDb,
  getExpectedFinYearMonthsFrom2024ToNow,
} from "../../agg-sale-month/services/agg-sale-month-sync.service";
import { syncAggSaleDayToInternalDb } from "../../agg-sale-day/services/agg-sale-day-sync.service";
import {
  syncClosingStockToReportingDb,
  syncMonthlyClosingStockToReportingDb,
} from "../../stock/services/stock-closing-sync.service";
import { syncWarehouseInventoryToReportingDb } from "../../stock/services/warehouse-inventory-sync.service";
import { refreshMonthlyDcsiAsonSummary } from "../../report/services/monthly-dcsi-ason.service";
import { syncOracleItemMasterToDb } from "../../oracle-item-master/services/oracle-item-master-sync.service";
import prisma from "../../../database/prisma";
import {
  tryAcquireSyncLock,
  releaseSyncLock,
  getCompletedScopes,
  isScopeCompleted,
  getLockedSyncCount,
  getLockedSyncKeys,
} from "./sync-checkpoint.service";
import {
  markPipelineCycleStarted,
  markPipelineCycleFinished,
  recordStageStart,
  recordStageHeartbeat,
  recordStageFinish,
} from "./sync-pipeline-monitor.service";
import {
  findMismatchedAggSaleDayDates,
  findMismatchedAggSaleMonthCodes,
} from "./sync-reconcile.service";

let isSchedulerPipelineRunning = false;
let schedulerTimer: NodeJS.Timeout | null = null;
let isSchedulerActive = false;
let stockSyncAttemptCount = 0;
let lastStockSyncAttemptDate = "";
let lastStockSyncAttemptTime = 0;
let lastAggSaleDayReconcileAt = 0;
let lastAggSaleMonthReconcileAt = 0;
const RECONCILE_INTERVAL_MS = 60 * 60 * 1000; // Hourly value/watermark reconciliation check
const MAX_DAILY_STOCK_ATTEMPTS = 3;
const RETRY_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes cooldown between failed retries
const STARTUP_DELAY_MS = 30 * 1000; // 30 seconds warm-up delay before first run
const NEXT_CYCLE_DELAY_MS = 5 * 60 * 1000; // 5 minutes after previous cycle finishes
const SCHEDULER_START_HOUR = 4; // Daily sync pipeline starts at 04:00 AM IST
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000; // Asia/Kolkata (UTC+05:30, no DST)

function getIstParts(date: Date = new Date()) {
  const d = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hours: d.getUTCHours(),
    minutes: d.getUTCMinutes(),
    seconds: d.getUTCSeconds(),
  };
}

function formatDateIst(date: Date = new Date()): string {
  const { year, month, day } = getIstParts(date);
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatTimeIst(date: Date = new Date()): string {
  const { hours, minutes, seconds } = getIstParts(date);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} IST`;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function isBeforeSchedulerStartHour(now: Date = new Date()): boolean {
  return getIstParts(now).hours < SCHEDULER_START_HOUR;
}

export function getNextCycleDelayMs(now: Date = new Date()): number {
  if (!isBeforeSchedulerStartHour(now)) {
    return NEXT_CYCLE_DELAY_MS;
  }
  const { year, month, day } = getIstParts(now);
  const targetUtcMs =
    Date.UTC(year, month, day, SCHEDULER_START_HOUR, 0, 0, 0) - IST_OFFSET_MS;
  return Math.max(1000, Math.min(NEXT_CYCLE_DELAY_MS, targetUtcMs - now.getTime()));
}

async function hasSucceededToday(syncType: string): Promise<boolean> {
  try {
    const lastLog = await getLastSyncLog(syncType);
    if (lastLog && lastLog.createdAt) {
      const lastSyncDate = formatDateIst(new Date(lastLog.createdAt));
      const today = formatDateIst(new Date());
      return lastSyncDate === today;
    }
  } catch (error: any) {
    console.error(
      `⏰ Scheduler: Failed to query sync log for ${syncType}:`,
      error.message,
    );
  }
  return false;
}

async function hasStockSucceededToday(): Promise<boolean> {
  try {
    const syncLogDone = await hasSucceededToday("SUCCESS_FTP_STOCK");
    if (syncLogDone) return true;

    const todayKey = formatDateIst(new Date());
    const checkpointDone = await isScopeCompleted("stock", todayKey);
    if (checkpointDone) return true;
  } catch (error: any) {
    console.error("⏰ Scheduler: Failed to query stock status:", error.message);
  }
  return false;
}

/**
 * Acquires the shared sync lock for a stage and runs it sequentially.
 * Returns true if the stage completed successfully, false if deferred or failed
 * so the pipeline stops and waits before moving to the next stage.
 */
async function runStageWithLock(
  lockKey: string,
  label: string,
  fn: () => Promise<boolean | void>,
): Promise<boolean> {
  if (getLockedSyncCount() > 0) {
    console.log(
      `⏰ Scheduler: Active sync (${getLockedSyncKeys().join(", ")}) in progress. Deferring ${label} until next cycle.`,
    );
    return false;
  }

  if (!tryAcquireSyncLock(lockKey)) {
    console.log(
      `⏰ Scheduler: ${label} is already locked (manual sync in progress). Skipping.`,
    );
    return false;
  }

  await recordStageStart(lockKey, label);
  try {
    const completed = await fn();
    const ok = completed !== false;
    await recordStageFinish(lockKey, ok, ok ? null : `${label} did not complete`);
    return ok;
  } catch (err: any) {
    console.error(`⏰ Scheduler: ${label} failed:`, err?.message || err);
    await recordStageFinish(lockKey, false, err?.message || String(err));
    return false;
  } finally {
    releaseSyncLock(lockKey);
  }
}

function hasOtherActiveLock(ownLockKey: string): boolean {
  return getLockedSyncKeys().some((k) => k !== ownLockKey);
}

/**
 * Scans backwards from yesterday to cutoffStr and returns missing YYYY-MM-DD dates
 * using sync_checkpoints when available, falling back to existing table rows.
 */
async function getMissingRollingDates(
  tableWithHint: string,
  dateColumn: string,
  datasetKey: string,
  yesterdayStr: string,
  cutoffStr: string,
): Promise<string[]> {
  const missing: string[] = [];
  try {
    const [existingDays, completedDays] = await Promise.all([
      prisma.$queryRawUnsafe<any[]>(
        `SELECT DISTINCT CONVERT(varchar(10), ${dateColumn}, 120) AS dt FROM ${tableWithHint} WHERE ${dateColumn} >= '${cutoffStr}'`,
      ),
      getCompletedScopes(datasetKey),
    ]);
    const existingSet = new Set(existingDays.map((row: any) => String(row.dt)));
    const useCheckpoints = completedDays.size > 0;

    const checkD = new Date(`${yesterdayStr}T00:00:00Z`);
    const limitD = new Date(`${cutoffStr}T00:00:00Z`);
    while (checkD >= limitD) {
      const checkStr = checkD.toISOString().slice(0, 10);
      const isDone = useCheckpoints
        ? completedDays.has(checkStr)
        : existingSet.has(checkStr);
      if (!isDone) {
        missing.push(checkStr);
      }
      checkD.setUTCDate(checkD.getUTCDate() - 1);
    }
  } catch (err: any) {
    console.warn(
      `⏰ Scheduler: Could not query existing days for ${datasetKey}:`,
      err?.message,
    );
  }
  return missing;
}

export function isIstTimeReached(
  now: Date,
  targetHour: number,
  targetMinute: number = 0,
): boolean {
  const { hours, minutes } = getIstParts(now);
  return hours > targetHour || (hours === targetHour && minutes >= targetMinute);
}

/** Stage 1: Daily Branch, Item & Scheme Master Sync (9:00 AM IST+) */
async function runMasterDataStage(now: Date, todayStr: string): Promise<boolean> {
  if (!isIstTimeReached(now, 9, 0)) return true;

  const [branchesDone, itemsDone, schemesDone] = await Promise.all([
    hasSucceededToday("SUCCESS_BRANCHES"),
    hasSucceededToday("SUCCESS_ITEMS"),
    hasSucceededToday("SUCCESS_SCHEMES"),
  ]);

  if (branchesDone && itemsDone && schemesDone) {
    console.log(
      "⏰ Scheduler: Daily Branch, Item & Scheme sync already completed today.",
    );
    return true;
  }

  console.log(
    `⏰ Scheduler: Pending Branch, Item & Scheme sync detected for today (${todayStr}). Starting sequential master sync...`,
  );

  if (!branchesDone) {
    const ok = await runStageWithLock("branches", "Daily Branch sync", async () => {
      const branchResult = await syncBranchesData(false);
      console.log(
        `⏰ Scheduler: Daily Branch sync finished. Result: ${branchResult.message}`,
      );
      return Boolean(branchResult?.success);
    });
    if (!ok) return false;
  }

  if (!(await hasSucceededToday("SUCCESS_ITEMS"))) {
    const ok = await runStageWithLock("items", "Daily Item sync", async () => {
      const itemResult = await syncItemsData(false);
      console.log(
        `⏰ Scheduler: Daily Item sync finished. Result: ${itemResult.message}`,
      );
      return Boolean(itemResult?.success);
    });
    if (!ok) return false;
  }

  if (!(await hasSucceededToday("SUCCESS_SCHEMES"))) {
    const ok = await runStageWithLock("schemes", "Daily Scheme sync", async () => {
      const schemeResult = await syncSchemesData(false);
      console.log(
        `⏰ Scheduler: Daily Scheme sync finished. Result: ${schemeResult.message}`,
      );
      return Boolean(schemeResult?.success);
    });
    if (!ok) return false;
  }

  return true;
}

/** Stage 2: Daily FTP Stock Sync (9:30 AM IST+, with daily retry limit & cooldown) */
async function runFtpStockStage(now: Date, todayStr: string): Promise<boolean> {
  const { hours: currentHour, minutes: currentMinute } = getIstParts(now);
  const isStockTimePassed =
    currentHour > 9 || (currentHour === 9 && currentMinute >= 30);
  if (!isStockTimePassed) return true;

  if (await hasStockSucceededToday()) {
    console.log(
      "⏰ Scheduler: Daily FTP Stock Sync already completed successfully today.",
    );
    return true;
  }

  if (lastStockSyncAttemptDate !== todayStr) {
    stockSyncAttemptCount = 0;
    lastStockSyncAttemptDate = todayStr;
  }

  const timeSinceLastAttempt = Date.now() - lastStockSyncAttemptTime;
  const inCooldown =
    lastStockSyncAttemptTime > 0 && timeSinceLastAttempt < RETRY_COOLDOWN_MS;

  if (stockSyncAttemptCount >= MAX_DAILY_STOCK_ATTEMPTS) {
    console.log(
      `⏰ Scheduler: Max daily FTP stock sync attempts (${MAX_DAILY_STOCK_ATTEMPTS}) reached for today (${todayStr}). Proceeding to ERP stages.`,
    );
    return true;
  }

  if (inCooldown) {
    const waitMins = Math.ceil(
      (RETRY_COOLDOWN_MS - timeSinceLastAttempt) / 60000,
    );
    console.log(
      `⏰ Scheduler: Stock sync cooldown active (${waitMins}m remaining). Proceeding to ERP stages.`,
    );
    return true;
  }

  console.log(
    `⏰ Scheduler: Pending FTP Stock sync detected for today (${todayStr}). Starting sync (attempt ${stockSyncAttemptCount + 1}/${MAX_DAILY_STOCK_ATTEMPTS})...`,
  );

  return runStageWithLock("stock", "Daily FTP Stock sync", async () => {
    lastStockSyncAttemptTime = Date.now();
    stockSyncAttemptCount++;

    const result = await syncStockFromFtp(true, false);
    if (result.alreadySynced) {
      console.log(
        `⏰ Scheduler: Stock data already synced today (${result.message}). Skipped duplicate.`,
      );
      return true;
    }
    console.log(
      `⏰ Scheduler: Daily FTP Stock Sync finished successfully. File: ${result.fileName}, Imported: ${result.totalImported} rows.`,
    );
    return Boolean(result?.success);
  });
}

/** Stage 3: Daily Store Achievements Sync from Logic ERP */
async function runStoreAchievementsStage(): Promise<boolean> {
  if (await hasSucceededToday("SUCCESS_STORE_ACHIEVEMENTS")) return true;

  return runStageWithLock(
    "store_achievements",
    "Store Achievements daily sync",
    async () => {
      console.log(
        "⏰ Scheduler: Running automated Store Achievements daily sync from Logic ERP...",
      );

      const targetMonths = await prisma.storeTarget.findMany({
        select: { monthYear: true, periodName: true },
        distinct: ["monthYear"],
      });

      const activeTargets =
        targetMonths.length > 0
          ? targetMonths
          : [{ monthYear: getCurrentMonthYearStr(), periodName: undefined }];

      let totalSynced = 0;
      let lastSyncSummary = "";
      let failedTargets = 0;

      for (const t of activeTargets) {
        try {
          const result = await syncAndSaveStoreAchievementsToDb({
            monthYear: t.monthYear,
            periodName: t.periodName || undefined,
          });
          if (result && result.success) {
            totalSynced += result.count;
            lastSyncSummary = `${result.monthYear} (${result.startDate} to ${result.endDate})`;
            console.log(
              `⏰ Scheduler: Synced ${result.count} store achievements for ${t.monthYear} (${result.startDate} to ${result.endDate}).`,
            );
          } else {
            failedTargets++;
            console.warn(
              `⏰ Scheduler: Store Achievements daily sync for ${t.monthYear} returned:`,
              result?.message,
            );
          }
        } catch (err: any) {
          failedTargets++;
          console.warn(
            `⏰ Scheduler: Store Achievements daily sync for ${t.monthYear} threw:`,
            err?.message || err,
          );
        }
      }

      if (totalSynced > 0 && failedTargets === 0) {
        await insertSyncLog(
          "SUCCESS_STORE_ACHIEVEMENTS",
          `Synced ${totalSynced} store achievements for ${lastSyncSummary}`,
        );
        console.log(
          `⏰ Scheduler: Store Achievements daily sync completed successfully. Synced ${totalSynced} records.`,
        );
        return true;
      }
      if (totalSynced > 0) {
        await insertSyncLog(
          "SUCCESS_STORE_ACHIEVEMENTS",
          `Synced ${totalSynced} store achievements for ${lastSyncSummary} (${failedTargets} target month(s) had no data)`,
        );
        console.warn(
          `⏰ Scheduler: Store Achievements daily sync partially completed (${totalSynced} records, ${failedTargets} target month(s) failed/empty).`,
        );
        return true;
      }
      return false;
    },
  );
}

/** Stage 4: Daily Day-Wise Store Sales Sync from Logic ERP (90-day rolling) */
async function runDayWiseStoreSalesStage(now: Date): Promise<boolean> {
  const dayWiseDoneToday = await hasSucceededToday(
    "SUCCESS_DAY_WISE_STORE_SALES",
  );
  const missingDayWiseMonths: string[] = [];

  try {
    const dwCutoff = addDays(now, -90);
    const dwCutoffStr = formatDateIst(dwCutoff);
    const existingDwMonths = await prisma.$queryRawUnsafe<any[]>(
      `SELECT DISTINCT CONVERT(varchar(7), [date], 120) AS ym FROM day_wise_store_sale_days WHERE [date] >= '${dwCutoffStr}'`,
    );
    const existingDwSet = new Set(
      existingDwMonths.map((r: any) => String(r.ym)),
    );
    const cutoffParts = getIstParts(dwCutoff);
    const nowParts = getIstParts(now);
    const cur = new Date(Date.UTC(cutoffParts.year, cutoffParts.month, 1));
    const curMonthStart = new Date(Date.UTC(nowParts.year, nowParts.month, 1));
    while (cur < curMonthStart) {
      const ym = `${cur.getUTCFullYear()}-${String(cur.getUTCMonth() + 1).padStart(2, "0")}`;
      if (!existingDwSet.has(ym)) {
        missingDayWiseMonths.push(ym);
      }
      cur.setUTCMonth(cur.getUTCMonth() + 1);
    }
  } catch (err: any) {
    console.warn(
      "⏰ Scheduler: Could not check missing months in day_wise_store_sale_days:",
      err?.message,
    );
  }

  if (missingDayWiseMonths.length === 0 && dayWiseDoneToday) return true;

  return runStageWithLock(
    "day_wise_store_sales",
    "Day-Wise Store Sales daily sync",
    async () => {
      console.log(
        `⏰ Scheduler: Running automated Day-Wise Store Sales sync (missing previous months: [${missingDayWiseMonths.join(", ")}])...`,
      );
      const monthsToRun = [...missingDayWiseMonths];
      if (!dayWiseDoneToday) {
        monthsToRun.push(getCurrentMonthYearStr());
      }

      let lastRes: any = null;
      for (const m of monthsToRun) {
        const res = await syncDayWiseStoreSalesFromLogicDb({ monthYear: m });
        if (!res?.success) {
          console.warn(
            `⏰ Scheduler: Day-Wise Store Sales sync failed/incomplete for ${m}.`,
          );
          return false;
        }
        lastRes = res;
      }
      const cleanupRes = await cleanupOldDayWiseStoreSales(90);
      if (lastRes && lastRes.success) {
        await insertSyncLog(
          "SUCCESS_DAY_WISE_STORE_SALES",
          `Synced ${lastRes.count} stores day-wise sales for [${monthsToRun.join(", ")}] (source: ${lastRes.source}). Purged ${cleanupRes.deletedDaysCount} records older than 90 days.`,
        );
        console.log(
          `⏰ Scheduler: Day-Wise Store Sales sync completed successfully for [${monthsToRun.join(", ")}].`,
        );
        return true;
      }
      console.warn(
        "⏰ Scheduler: Day-Wise Store Sales sync returned no data.",
      );
      return false;
    },
  );
}

/** Stage 5: Daily AGG_SALE_MONTH Sync from Logic ERP (2024-04 to till now) */
async function runAggSaleMonthStage(now: Date): Promise<boolean> {
  const expectedFinYearMonths = getExpectedFinYearMonthsFrom2024ToNow(now);
  const currentFinYearMonth =
    expectedFinYearMonths[expectedFinYearMonths.length - 1];
  const missingPastMonths: number[] = [];

  try {
    const existingMonths = await prisma.$queryRawUnsafe<any[]>(
      `SELECT DISTINCT fin_year_month FROM agg_sale_month WITH (NOLOCK) WHERE fin_year >= 2024`,
    );
    const existingSet = new Set(
      existingMonths.map((m: any) => Number(m.fin_year_month)),
    );

    for (const fym of expectedFinYearMonths) {
      if (fym < currentFinYearMonth && !existingSet.has(fym)) {
        missingPastMonths.push(fym);
      }
    }
  } catch (err: any) {
    console.warn(
      "⏰ Scheduler: Could not query existing months in agg_sale_month:",
      err?.message,
    );
  }

  const aggMonthDoneToday = await hasSucceededToday("SUCCESS_AGG_SALE_MONTH");
  let reconciledMonths: number[] = [];
  if (Date.now() - lastAggSaleMonthReconcileAt >= RECONCILE_INTERVAL_MS) {
    lastAggSaleMonthReconcileAt = Date.now();
    reconciledMonths = await findMismatchedAggSaleMonthCodes({
      finYearMonths: expectedFinYearMonths.slice(-2),
    });
  }

  if (missingPastMonths.length === 0 && aggMonthDoneToday && reconciledMonths.length === 0) {
    return true;
  }

  return runStageWithLock(
    "agg_sale_month",
    "AGG_SALE_MONTH daily sync",
    async () => {
      const monthsSet = new Set<number>([...missingPastMonths, ...reconciledMonths]);
      if (!aggMonthDoneToday) {
        monthsSet.add(currentFinYearMonth);
      }
      const monthsToRun = Array.from(monthsSet).sort((a, b) => a - b);

      console.log(
        `⏰ Scheduler: Running AGG_SALE_MONTH automated sync from Logic ERP for finYearMonths: [${monthsToRun.join(", ")}]...`,
      );

      const result = await syncAggSaleMonthToInternalDb({
        finYearMonths: monthsToRun,
      });

      if (result && result.success) {
        console.log(
          `⏰ Scheduler: AGG_SALE_MONTH daily sync completed successfully. Synced ${result.totalSyncedRows} rows for months [${monthsToRun.join(", ")}] in ${result.totalDurationMs}ms.`,
        );
        return true;
      }
      console.warn(
        "⏰ Scheduler: AGG_SALE_MONTH daily sync returned:",
        result?.message,
      );
      return false;
    },
  );
}

/**
 * Shared sequential runner for 90-day rolling datasets (AGG_SALE_DAY, Closing Stock, Warehouse Inventory).
 * Processes ALL pending dates one-by-one before returning true so downstream stages
 * never start while this dataset still has incomplete days.
 */
async function runRollingDateStage(options: {
  lockKey: string;
  label: string;
  tableWithHint: string;
  dateColumn: string;
  datasetKey: string;
  successSyncType: string;
  yesterdayStr: string;
  cutoffStr: string;
  extraDates?: string[];
  syncOneDate: (targetDate: string) => Promise<{
    success: boolean;
    message?: string;
    logSummary?: string;
  }>;
  writeSuccessLog?: boolean;
}): Promise<boolean> {
  const {
    lockKey,
    label,
    tableWithHint,
    dateColumn,
    datasetKey,
    successSyncType,
    yesterdayStr,
    cutoffStr,
    extraDates = [],
    syncOneDate,
    writeSuccessLog = false,
  } = options;

  const [missingDays, doneToday] = await Promise.all([
    getMissingRollingDates(
      tableWithHint,
      dateColumn,
      datasetKey,
      yesterdayStr,
      cutoffStr,
    ),
    hasSucceededToday(successSyncType),
  ]);

  const targetDates = [...missingDays];
  for (const dt of extraDates) {
    if (dt && !targetDates.includes(dt)) {
      targetDates.push(dt);
    }
  }
  if (!doneToday && !targetDates.includes(yesterdayStr)) {
    targetDates.unshift(yesterdayStr);
  }

  if (targetDates.length === 0) return true;

  return runStageWithLock(lockKey, label, async () => {
    let lastLogSummary = "";

    for (let i = 0; i < targetDates.length; i++) {
      if (hasOtherActiveLock(lockKey)) {
        console.log(
          `⏰ Scheduler: Stopping ${label} at [${i + 1}/${targetDates.length}] because another sync started (${getLockedSyncKeys().join(", ")}).`,
        );
        return false;
      }

      const targetDate = targetDates[i];
      recordStageHeartbeat(lockKey, { scopeKey: targetDate });
      console.log(
        `⏰ Scheduler: Running ${label} for date ${targetDate} [${i + 1}/${targetDates.length}]...`,
      );

      const result = await syncOneDate(targetDate);
      if (!result || !result.success) {
        console.warn(
          `⏰ Scheduler: ${label} failed/incomplete on ${targetDate}:`,
          result?.message,
        );
        return false;
      }

      lastLogSummary =
        result.logSummary || `${label} completed for ${targetDate}.`;
      console.log(`⏰ Scheduler: ${lastLogSummary}`);
    }

    if (writeSuccessLog && lastLogSummary) {
      await insertSyncLog(successSyncType, lastLogSummary);
    }
    return true;
  });
}

/** Stage 6: Daily AGG_SALE_DAY Sync from Logic ERP (all pending days in 90-day rolling window) */
async function runAggSaleDayStage(
  yesterdayStr: string,
  cutoffStr: string,
): Promise<boolean> {
  let reconciledDates: string[] = [];
  if (Date.now() - lastAggSaleDayReconcileAt >= RECONCILE_INTERVAL_MS) {
    lastAggSaleDayReconcileAt = Date.now();
    reconciledDates = await findMismatchedAggSaleDayDates({
      yesterdayStr,
      lookbackDays: 14,
    });
  }

  return runRollingDateStage({
    lockKey: "agg_sale_day",
    label: "AGG_SALE_DAY sync",
    tableWithHint: "agg_sale_day",
    dateColumn: "sale_date",
    datasetKey: "agg_sale_day",
    successSyncType: "SUCCESS_AGG_SALE_DAY",
    yesterdayStr,
    cutoffStr,
    extraDates: reconciledDates,
    syncOneDate: async (targetDate) => {
      const res = await syncAggSaleDayToInternalDb({
        startDate: targetDate,
        endDate: targetDate,
        retentionDays: 90,
      });
      return {
        success: Boolean(res?.success),
        message: res?.message,
        logSummary: `AGG_SALE_DAY sync completed for ${targetDate}. Synced ${res?.totalSyncedRows ?? 0} rows.`,
      };
    },
  });
}

/** Stage 7: Daily Closing Stock Sync from Logic ERP (all pending days in 90-day rolling window) */
async function runClosingStockStage(
  yesterdayStr: string,
  cutoffStr: string,
): Promise<boolean> {
  return runRollingDateStage({
    lockKey: "closing_stock",
    label: "Closing Stock sync",
    tableWithHint: "closing_stock WITH (NOLOCK)",
    dateColumn: "report_date",
    datasetKey: "closing_stock",
    successSyncType: "SUCCESS_CLOSING_STOCK",
    yesterdayStr,
    cutoffStr,
    writeSuccessLog: true,
    syncOneDate: async (targetDate) => {
      const res = await syncClosingStockToReportingDb({
        reportEndDate: targetDate,
        retentionDays: 90,
      });
      return {
        success: Boolean(res?.success),
        message: res?.message,
        logSummary: `Closing Stock sync completed for ${targetDate}: ${res?.rowsSaved ?? 0} rows across ${res?.branchesWithStock ?? 0} branches.`,
      };
    },
  });
}

/** Stage 8: Warehouse Inventory Sync from Logic ERP (all pending days in 90-day rolling window) */
async function runWarehouseInventoryStage(
  yesterdayStr: string,
  cutoffStr: string,
): Promise<boolean> {
  return runRollingDateStage({
    lockKey: "warehouse_inventory",
    label: "Warehouse Inventory sync",
    tableWithHint: "daily_warehouse_inventory WITH (NOLOCK)",
    dateColumn: "closing_date",
    datasetKey: "warehouse_inventory",
    successSyncType: "SUCCESS_WAREHOUSE_INVENTORY",
    yesterdayStr,
    cutoffStr,
    writeSuccessLog: true,
    syncOneDate: async (targetDate) => {
      const res = await syncWarehouseInventoryToReportingDb({
        closingDate: targetDate,
        retentionDays: 90,
      });
      return {
        success: Boolean(res?.success),
        message: res?.message,
        logSummary: `Warehouse Inventory sync completed for ${targetDate}: ${res?.rowsSaved ?? 0} rows.`,
      };
    },
  });
}

/** Stage 9: Daily Monthly Closing Stock Sync from Logic ERP (2024-04 to current month) */
async function runMonthlyClosingStockStage(): Promise<boolean> {
  if (await hasSucceededToday("SUCCESS_MONTHLY_CLOSING_STOCK")) {
    return true;
  }

  return runStageWithLock(
    "monthly_closing_stock",
    "Monthly Closing Stock sync",
    async () => {
      console.log(
        "⏰ Scheduler: Running Monthly Closing Stock automated sync from Logic ERP...",
      );
      const result = await syncMonthlyClosingStockToReportingDb({});
      if (result && result.success) {
        console.log(
          `⏰ Scheduler: Monthly Closing Stock sync completed: ${result.message}`,
        );
        return true;
      }
      console.warn(
        "⏰ Scheduler: Monthly Closing Stock sync returned:",
        result?.message,
      );
      return false;
    },
  );
}

/** Stage 10: Refresh Monthly DCSI As-On Summary after daily sales & monthly data are synced */
async function runMonthlyDcsiSummaryStage(): Promise<boolean> {
  if (await hasSucceededToday("SUCCESS_MONTHLY_DCSI_SUMMARY")) {
    return true;
  }

  return runStageWithLock(
    "monthly_dcsi_summary",
    "Monthly DCSI Summary refresh",
    async () => {
      const rowCount = await refreshMonthlyDcsiAsonSummary();
      const summary = `Refreshed monthly_dcsi_ason_summary with ${rowCount} rows.`;
      console.log(`⏰ Scheduler: ${summary}`);
      await insertSyncLog("SUCCESS_MONTHLY_DCSI_SUMMARY", summary);
      return true;
    },
  );
}

/**
 * Sequential sync pipeline: runs one stage at a time starting at 04:00 AM IST
 * (Master Data at 09:00 AM IST+ -> Achievements -> Sales -> Aggregations -> Inventory -> DCSI Summary).
 * If a stage fails or returns incomplete, logs a warning and continues to the remaining stages
 * unless an external/manual sync acquired a lock.
 */
export async function checkAndRunScheduledJobs() {
  if (isSchedulerPipelineRunning) {
    console.log(
      "⏰ Scheduler: Sync pipeline is already running. Skipping overlapping run.",
    );
    return;
  }

  const now = new Date();
  if (isBeforeSchedulerStartHour(now)) {
    console.log(
      `⏰ Scheduler: Current time is ${formatTimeIst(now)} (before ${String(SCHEDULER_START_HOUR).padStart(2, "0")}:00 IST). Waiting until 04:00 AM IST to start daily syncs.`,
    );
    return;
  }

  if (getLockedSyncCount() > 0) {
    console.log(
      `⏰ Scheduler: Manual sync in progress (${getLockedSyncKeys().join(", ")}). Waiting until it finishes.`,
    );
    return;
  }

  isSchedulerPipelineRunning = true;
  markPipelineCycleStarted();
  const startedAt = Date.now();
  const todayStr = formatDateIst(now);
  const yesterdayStr = formatDateIst(addDays(now, -1));
  const cutoffStr = formatDateIst(addDays(now, -90));

  console.log(
    `⏰ Scheduler: Starting sequential sync pipeline check at ${formatTimeIst(now)}...`,
  );

  const tasks: Array<{ name: string; run: () => Promise<boolean> }> = [
    { name: "Master Data Sync", run: () => runMasterDataStage(now, todayStr) },
    // Disabled: Stock Ledger FTP Stock Sync turned off
    // { name: "FTP Stock Sync", run: () => runFtpStockStage(now, todayStr) },
    { name: "Store Achievements Sync", run: () => runStoreAchievementsStage() },
    { name: "Day-Wise Store Sales Sync", run: () => runDayWiseStoreSalesStage(now) },
    { name: "AGG_SALE_MONTH Sync", run: () => runAggSaleMonthStage(now) },
    { name: "AGG_SALE_DAY Sync", run: () => runAggSaleDayStage(yesterdayStr, cutoffStr) },
    { name: "Closing Stock Sync", run: () => runClosingStockStage(yesterdayStr, cutoffStr) },
    { name: "Warehouse Inventory Sync", run: () => runWarehouseInventoryStage(yesterdayStr, cutoffStr) },
    { name: "Monthly Closing Stock Sync", run: () => runMonthlyClosingStockStage() },
    { name: "Monthly DCSI Summary Refresh", run: () => runMonthlyDcsiSummaryStage() },
    { name: "Oracle Item Master Sync", run: () => runOracleItemMasterStage(todayStr) },
  ];

  try {
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      const stageNow = new Date();
      if (isBeforeSchedulerStartHour(stageNow)) {
        console.log(
          `⏰ Scheduler: Current time is ${formatTimeIst(stageNow)} (before ${String(SCHEDULER_START_HOUR).padStart(2, "0")}:00 IST). Waiting until 04:00 AM IST to start daily syncs.`,
        );
        break;
      }

      if (getLockedSyncCount() > 0) {
        console.log(
          `⏰ Scheduler: Stopping pipeline before [${i + 1}/${tasks.length}] ${task.name} because an external sync started (${getLockedSyncKeys().join(", ")}).`,
        );
        break;
      }
      const completed = await task.run();
      if (!completed) {
        if (getLockedSyncCount() > 0) {
          console.log(
            `⏰ Scheduler: Stopping pipeline after [${i + 1}/${tasks.length}] ${task.name} because an external sync is active (${getLockedSyncKeys().join(", ")}).`,
          );
          break;
        }
        console.warn(
          `⏰ Scheduler: [${i + 1}/${tasks.length}] ${task.name} did not complete. Continuing to remaining stages...`,
        );
      }
    }
    console.log(
      `⏰ Scheduler: Sequential sync pipeline cycle finished in ${Date.now() - startedAt}ms.`,
    );
  } finally {
    isSchedulerPipelineRunning = false;
    markPipelineCycleFinished(Date.now() - startedAt);
  }
}

function scheduleNextCycle(delayMs: number) {
  if (!isSchedulerActive) return;
  if (schedulerTimer) {
    clearTimeout(schedulerTimer);
    schedulerTimer = null;
  }

  schedulerTimer = setTimeout(async () => {
    schedulerTimer = null;
    try {
      await checkAndRunScheduledJobs();
    } catch (err: any) {
      console.error("⏰ Scheduler: Error during scheduled cycle:", err?.message || err);
    } finally {
      scheduleNextCycle(getNextCycleDelayMs());
    }
  }, delayMs);
}

export function stopScheduler() {
  isSchedulerActive = false;
  if (schedulerTimer) {
    clearTimeout(schedulerTimer);
    schedulerTimer = null;
  }
  console.log("⏰ Scheduler: Stopped sequential scheduler service.");
}

export function startScheduler() {
  if (isSchedulerActive) {
    console.log("⏰ Scheduler: Sequential scheduler service is already active.");
    return;
  }
  isSchedulerActive = true;
  console.log(
    `⏰ Scheduler: Starting sequential scheduler service (daily start ${String(SCHEDULER_START_HOUR).padStart(2, "0")}:00 AM IST, first check in ${STARTUP_DELAY_MS / 1000}s, then ${NEXT_CYCLE_DELAY_MS / 60000}m after each cycle finishes)...`,
  );
  scheduleNextCycle(STARTUP_DELAY_MS);
}

async function runOracleItemMasterStage(todayStr: string): Promise<boolean> {
  const alreadyDone = await hasSucceededToday("ORACLE_ITEM_MASTER");
  if (alreadyDone) {
    return true;
  }

  console.log(
    `⏰ Scheduler: Starting daily Oracle Item Master sync for ${todayStr} (replacing old data with fresh API data)...`,
  );

  return runStageWithLock(
    "oracle_item_master",
    "Daily Oracle Item Master sync",
    async () => {
      const result = await syncOracleItemMasterToDb();
      console.log(
        `⏰ Scheduler: Daily Oracle Item Master sync finished: ${result.message}`,
      );
      return result.success;
    },
  );
}
