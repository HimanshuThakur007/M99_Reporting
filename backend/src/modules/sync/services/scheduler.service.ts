import cron from "node-cron";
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
import { syncAggSaleMonthToInternalDb } from "../../agg-sale-month/services/agg-sale-month-sync.service";
import { syncAggSaleDayToInternalDb } from "../../agg-sale-day/services/agg-sale-day-sync.service";
import { syncClosingStockToReportingDb } from "../../stock/services/stock-closing-sync.service";
import { syncWarehouseInventoryToReportingDb } from "../../stock/services/warehouse-inventory-sync.service";
import prisma from "../../../database/prisma";
import {
  tryAcquireSyncLock,
  releaseSyncLock,
  getCompletedScopes,
  isScopeCompleted,
} from "./sync-checkpoint.service";

let isSchedulerPipelineRunning = false;
let stockSyncAttemptCount = 0;
let lastStockSyncAttemptDate = "";
let lastStockSyncAttemptTime = 0;
const MAX_DAILY_STOCK_ATTEMPTS = 3;
const RETRY_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes cooldown between failed retries

function formatDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function hasSucceededToday(syncType: string): Promise<boolean> {
  try {
    const lastLog = await getLastSyncLog(syncType);
    if (lastLog && lastLog.createdAt) {
      const lastSyncDate = new Date(lastLog.createdAt).toDateString();
      const today = new Date().toDateString();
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

    const todayKey = formatDateLocal(new Date());
    const checkpointDone = await isScopeCompleted("stock", todayKey);
    if (checkpointDone) return true;
  } catch (error: any) {
    console.error("⏰ Scheduler: Failed to query stock status:", error.message);
  }
  return false;
}

/**
 * Acquires the shared sync lock for a stage, runs it sequentially, and guarantees
 * lock release and error isolation so one failed stage never blocks later stages.
 */
async function runStageWithLock(
  lockKey: string,
  label: string,
  fn: () => Promise<void>,
): Promise<void> {
  if (!tryAcquireSyncLock(lockKey)) {
    console.log(
      `⏰ Scheduler: ${label} is already locked (manual sync in progress). Skipping.`,
    );
    return;
  }

  try {
    await fn();
  } catch (err: any) {
    console.error(`⏰ Scheduler: ${label} failed:`, err?.message || err);
  } finally {
    releaseSyncLock(lockKey);
  }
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

    const checkD = new Date(yesterdayStr);
    const limitD = new Date(cutoffStr);
    while (checkD >= limitD) {
      const checkStr = formatDateLocal(checkD);
      const isDone = useCheckpoints
        ? completedDays.has(checkStr)
        : existingSet.has(checkStr);
      if (!isDone) {
        missing.push(checkStr);
      }
      checkD.setDate(checkD.getDate() - 1);
    }
  } catch (err: any) {
    console.warn(
      `⏰ Scheduler: Could not query existing days for ${datasetKey}:`,
      err?.message,
    );
  }
  return missing;
}

/** Stage 1: Daily Branch, Item & Scheme Master Sync (9:00 AM+) */
async function runMasterDataStage(now: Date, todayStr: string): Promise<void> {
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const isBranchTimePassed =
    currentHour > 9 || (currentHour === 9 && currentMinute >= 0);
  if (!isBranchTimePassed) return;

  const [branchesDone, itemsDone, schemesDone] = await Promise.all([
    hasSucceededToday("SUCCESS_BRANCHES"),
    hasSucceededToday("SUCCESS_ITEMS"),
    hasSucceededToday("SUCCESS_SCHEMES"),
  ]);

  if (branchesDone && itemsDone && schemesDone) {
    console.log(
      "⏰ Scheduler: Daily Branch, Item & Scheme sync already completed today.",
    );
    return;
  }

  console.log(
    `⏰ Scheduler: Pending Branch, Item & Scheme sync detected for today (${todayStr}). Starting sequential master sync...`,
  );

  if (!branchesDone) {
    await runStageWithLock("branches", "Daily Branch sync", async () => {
      const branchResult = await syncBranchesData(false);
      console.log(
        `⏰ Scheduler: Daily Branch sync finished. Result: ${branchResult.message}`,
      );
    });
  }

  if (!(await hasSucceededToday("SUCCESS_ITEMS"))) {
    await runStageWithLock("items", "Daily Item sync", async () => {
      const itemResult = await syncItemsData(false);
      console.log(
        `⏰ Scheduler: Daily Item sync finished. Result: ${itemResult.message}`,
      );
    });
  }

  if (!(await hasSucceededToday("SUCCESS_SCHEMES"))) {
    await runStageWithLock("schemes", "Daily Scheme sync", async () => {
      const schemeResult = await syncSchemesData(false);
      console.log(
        `⏰ Scheduler: Daily Scheme sync finished. Result: ${schemeResult.message}`,
      );
    });
  }
}

/** Stage 2: Daily FTP Stock Sync (9:30 AM+, with daily retry limit & cooldown) */
async function runFtpStockStage(now: Date, todayStr: string): Promise<void> {
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const isStockTimePassed =
    currentHour > 9 || (currentHour === 9 && currentMinute >= 30);
  if (!isStockTimePassed) return;

  if (await hasStockSucceededToday()) {
    console.log(
      "⏰ Scheduler: Daily FTP Stock Sync already completed successfully today.",
    );
    return;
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
      `⏰ Scheduler: Max daily FTP stock sync attempts (${MAX_DAILY_STOCK_ATTEMPTS}) reached for today (${todayStr}). Will not retry until tomorrow.`,
    );
    return;
  }

  if (inCooldown) {
    const waitMins = Math.ceil(
      (RETRY_COOLDOWN_MS - timeSinceLastAttempt) / 60000,
    );
    console.log(
      `⏰ Scheduler: Stock sync cooldown active. Next retry attempt allowed in ${waitMins} minute(s).`,
    );
    return;
  }

  console.log(
    `⏰ Scheduler: Pending FTP Stock sync detected for today (${todayStr}). Starting sync (attempt ${stockSyncAttemptCount + 1}/${MAX_DAILY_STOCK_ATTEMPTS})...`,
  );

  await runStageWithLock("stock", "Daily FTP Stock sync", async () => {
    lastStockSyncAttemptTime = Date.now();
    stockSyncAttemptCount++;

    const result = await syncStockFromFtp(true, false);
    if (result.alreadySynced) {
      console.log(
        `⏰ Scheduler: Stock data already synced today (${result.message}). Skipped duplicate.`,
      );
    } else {
      console.log(
        `⏰ Scheduler: Daily FTP Stock Sync finished successfully. File: ${result.fileName}, Imported: ${result.totalImported} rows.`,
      );
    }
  });
}

/** Stage 3: Daily Store Achievements Sync from Logic ERP */
async function runStoreAchievementsStage(): Promise<void> {
  if (await hasSucceededToday("SUCCESS_STORE_ACHIEVEMENTS")) return;

  await runStageWithLock(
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

      for (const t of activeTargets) {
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
          console.warn(
            `⏰ Scheduler: Store Achievements daily sync for ${t.monthYear} returned:`,
            result?.message,
          );
        }
      }

      if (totalSynced > 0) {
        await insertSyncLog(
          "SUCCESS_STORE_ACHIEVEMENTS",
          `Synced ${totalSynced} store achievements for ${lastSyncSummary}`,
        );
        console.log(
          `⏰ Scheduler: Store Achievements daily sync completed successfully. Synced ${totalSynced} records.`,
        );
      }
    },
  );
}

/** Stage 4: Daily Day-Wise Store Sales Sync from Logic ERP (90-day rolling) */
async function runDayWiseStoreSalesStage(now: Date): Promise<void> {
  const dayWiseDoneToday = await hasSucceededToday(
    "SUCCESS_DAY_WISE_STORE_SALES",
  );
  const missingDayWiseMonths: string[] = [];

  try {
    const dwCutoff = new Date(now);
    dwCutoff.setDate(dwCutoff.getDate() - 90);
    const dwCutoffStr = formatDateLocal(dwCutoff);
    const existingDwMonths = await prisma.$queryRawUnsafe<any[]>(
      `SELECT DISTINCT CONVERT(varchar(7), [date], 120) AS ym FROM day_wise_store_sale_days WHERE [date] >= '${dwCutoffStr}'`,
    );
    const existingDwSet = new Set(
      existingDwMonths.map((r: any) => String(r.ym)),
    );
    const cur = new Date(dwCutoff.getFullYear(), dwCutoff.getMonth(), 1);
    const curMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    while (cur < curMonthStart) {
      const ym = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}`;
      if (!existingDwSet.has(ym)) {
        missingDayWiseMonths.push(ym);
      }
      cur.setMonth(cur.getMonth() + 1);
    }
  } catch (err: any) {
    console.warn(
      "⏰ Scheduler: Could not check missing months in day_wise_store_sale_days:",
      err?.message,
    );
  }

  if (missingDayWiseMonths.length === 0 && dayWiseDoneToday) return;

  await runStageWithLock(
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
        if (res?.success) lastRes = res;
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
      } else {
        console.warn(
          "⏰ Scheduler: Day-Wise Store Sales sync returned no data.",
        );
      }
    },
  );
}

/** Stage 5: Daily AGG_SALE_MONTH Sync from Logic ERP */
async function runAggSaleMonthStage(now: Date): Promise<void> {
  const missingPastMonths: number[] = [];
  const currentMonth = now.getMonth() + 1; // 1-12
  const currentFinMonthNo =
    currentMonth >= 4 ? currentMonth - 3 : currentMonth + 9;

  try {
    const existingMonths = await prisma.$queryRawUnsafe<any[]>(
      `SELECT DISTINCT fin_month_no FROM agg_sale_month WITH (NOLOCK) WHERE fin_year = 2026`,
    );
    const existingSet = new Set(
      existingMonths.map((m: any) => Number(m.fin_month_no)),
    );

    for (let m = 1; m < currentFinMonthNo; m++) {
      if (!existingSet.has(m)) {
        missingPastMonths.push(m);
      }
    }
  } catch (err: any) {
    console.warn(
      "⏰ Scheduler: Could not query existing months in agg_sale_month:",
      err?.message,
    );
  }

  const aggMonthDoneToday = await hasSucceededToday("SUCCESS_AGG_SALE_MONTH");
  if (missingPastMonths.length === 0 && aggMonthDoneToday) return;

  await runStageWithLock(
    "agg_sale_month",
    "AGG_SALE_MONTH daily sync",
    async () => {
      const monthsToRun: number[] = [...missingPastMonths];
      if (!aggMonthDoneToday && !monthsToRun.includes(currentFinMonthNo)) {
        monthsToRun.push(currentFinMonthNo);
      }

      console.log(
        `⏰ Scheduler: Running AGG_SALE_MONTH automated sync from Logic ERP for months: [${monthsToRun.join(", ")}]...`,
      );

      const result = await syncAggSaleMonthToInternalDb({
        months: monthsToRun,
      });

      if (result && result.success) {
        console.log(
          `⏰ Scheduler: AGG_SALE_MONTH daily sync completed successfully. Synced ${result.totalSyncedRows} rows for months [${monthsToRun.join(", ")}] in ${result.totalDurationMs}ms.`,
        );
      } else {
        console.warn(
          "⏰ Scheduler: AGG_SALE_MONTH daily sync returned:",
          result?.message,
        );
      }
    },
  );
}

/** Stage 6: Daily AGG_SALE_DAY Sync from Logic ERP (90-day rolling, 1 missing day per cycle) */
async function runAggSaleDayStage(
  yesterdayStr: string,
  cutoffStr: string,
): Promise<void> {
  const [missingDaysToSync, aggDayDoneToday] = await Promise.all([
    getMissingRollingDates(
      "agg_sale_day",
      "sale_date",
      "agg_sale_day",
      yesterdayStr,
      cutoffStr,
    ),
    hasSucceededToday("SUCCESS_AGG_SALE_DAY"),
  ]);

  if (missingDaysToSync.length === 0 && aggDayDoneToday) return;

  await runStageWithLock(
    "agg_sale_day",
    "AGG_SALE_DAY daily sync",
    async () => {
      const targetDates =
        missingDaysToSync.length > 0
          ? [missingDaysToSync[0]]
          : !aggDayDoneToday
            ? [yesterdayStr]
            : [];

      for (const targetDate of targetDates) {
        console.log(
          `⏰ Scheduler: Running AGG_SALE_DAY sync for date ${targetDate} (${missingDaysToSync.length} day(s) pending in 90-day window)...`,
        );
        const result = await syncAggSaleDayToInternalDb({
          startDate: targetDate,
          endDate: targetDate,
          retentionDays: 90,
        });

        if (result && result.success) {
          console.log(
            `⏰ Scheduler: AGG_SALE_DAY sync completed for ${targetDate}. Synced ${result.totalSyncedRows} rows.`,
          );
        } else {
          console.warn(
            "⏰ Scheduler: AGG_SALE_DAY sync returned:",
            result?.message,
          );
        }
      }
    },
  );
}

/** Stage 7: Daily Closing Stock Sync from Logic ERP (90-day rolling, 1 missing day per cycle) */
async function runClosingStockStage(
  yesterdayStr: string,
  cutoffStr: string,
): Promise<void> {
  const [missingClosingDays, closingStockDoneToday] = await Promise.all([
    getMissingRollingDates(
      "closing_stock WITH (NOLOCK)",
      "report_date",
      "closing_stock",
      yesterdayStr,
      cutoffStr,
    ),
    hasSucceededToday("SUCCESS_CLOSING_STOCK"),
  ]);

  if (missingClosingDays.length === 0 && closingStockDoneToday) return;

  await runStageWithLock(
    "closing_stock",
    "Closing Stock sync",
    async () => {
      const targetDates =
        missingClosingDays.length > 0
          ? [missingClosingDays[0]]
          : !closingStockDoneToday
            ? [yesterdayStr]
            : [];

      for (const targetDate of targetDates) {
        console.log(
          `⏰ Scheduler: Running Closing Stock sync for date ${targetDate} (${missingClosingDays.length} day(s) missing in 90-day window)...`,
        );
        const result = await syncClosingStockToReportingDb({
          reportEndDate: targetDate,
          retentionDays: 90,
        });

        if (result && result.success) {
          console.log(
            `⏰ Scheduler: Closing Stock sync completed for ${targetDate}. Synced ${result.rowsSaved} rows across ${result.branchesWithStock} branches.`,
          );
          await insertSyncLog(
            "SUCCESS_CLOSING_STOCK",
            `Closing Stock sync completed for ${targetDate}: ${result.rowsSaved} rows across ${result.branchesWithStock} branches.`,
          );
        } else {
          console.warn(
            "⏰ Scheduler: Closing Stock sync returned:",
            result?.message,
          );
        }
      }
    },
  );
}

/** Stage 8: Warehouse Inventory Sync from Logic ERP (90-day rolling, 1 missing day per cycle) */
async function runWarehouseInventoryStage(
  yesterdayStr: string,
  cutoffStr: string,
): Promise<void> {
  const [missingWarehouseDays, warehouseInventoryDoneToday] = await Promise.all([
    getMissingRollingDates(
      "daily_warehouse_inventory WITH (NOLOCK)",
      "closing_date",
      "warehouse_inventory",
      yesterdayStr,
      cutoffStr,
    ),
    hasSucceededToday("SUCCESS_WAREHOUSE_INVENTORY"),
  ]);

  if (missingWarehouseDays.length === 0 && warehouseInventoryDoneToday) return;

  await runStageWithLock(
    "warehouse_inventory",
    "Warehouse Inventory sync",
    async () => {
      const targetDates =
        missingWarehouseDays.length > 0
          ? [missingWarehouseDays[0]]
          : !warehouseInventoryDoneToday
            ? [yesterdayStr]
            : [];

      for (const targetDate of targetDates) {
        console.log(
          `⏰ Scheduler: Running Warehouse Inventory sync for date ${targetDate} (${missingWarehouseDays.length} day(s) missing in 90-day window)...`,
        );
        const result = await syncWarehouseInventoryToReportingDb({
          closingDate: targetDate,
          retentionDays: 90,
        });

        if (result && result.success) {
          console.log(
            `⏰ Scheduler: Warehouse Inventory sync completed for ${targetDate}. Synced ${result.rowsSaved} rows.`,
          );
          await insertSyncLog(
            "SUCCESS_WAREHOUSE_INVENTORY",
            `Warehouse Inventory sync completed for ${targetDate}: ${result.rowsSaved} rows.`,
          );
        } else {
          console.warn(
            "⏰ Scheduler: Warehouse Inventory sync returned:",
            result?.message,
          );
        }
      }
    },
  );
}

/**
 * Sequential sync pipeline: runs one stage at a time in priority order
 * (Master Data -> FTP Stock -> Achievements -> Sales -> Aggregations -> Inventory)
 * to avoid DB connection pool exhaustion, ERP load spikes, and memory contention.
 */
export async function checkAndRunScheduledJobs() {
  if (isSchedulerPipelineRunning) {
    console.log(
      "⏰ Scheduler: Sync pipeline is already running. Skipping overlapping tick.",
    );
    return;
  }

  isSchedulerPipelineRunning = true;
  const now = new Date();
  const todayStr = now.toDateString();

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDateLocal(yesterday);

  const ninetyDaysAgo = new Date(now);
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const cutoffStr = formatDateLocal(ninetyDaysAgo);

  console.log(
    `⏰ Scheduler: Starting sequential sync pipeline check at ${now.toLocaleTimeString()}...`,
  );

  try {
    await runMasterDataStage(now, todayStr);
    await runFtpStockStage(now, todayStr);
    await runStoreAchievementsStage();
    await runDayWiseStoreSalesStage(now);
    await runAggSaleMonthStage(now);
    await runAggSaleDayStage(yesterdayStr, cutoffStr);
    await runClosingStockStage(yesterdayStr, cutoffStr);
    await runWarehouseInventoryStage(yesterdayStr, cutoffStr);
  } finally {
    isSchedulerPipelineRunning = false;
  }
}

export function startScheduler() {
  console.log("⏰ Scheduler: Starting cron scheduler service...");

  // Run the check every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    try {
      await checkAndRunScheduledJobs();
    } catch (err: any) {
      console.error("⏰ Scheduler: Error during periodic check:", err.message);
    }
  });

  // Run a startup check after 30 seconds to allow DB warm-up
  console.log("⏰ Scheduler: Queued warm-up startup check in 30 seconds...");
  setTimeout(async () => {
    console.log("⏰ Scheduler: Executing warm-up startup check...");
    try {
      await checkAndRunScheduledJobs();
    } catch (err: any) {
      console.error(
        "⏰ Scheduler: Error during startup warm-up check:",
        err.message,
      );
    }
  }, 30000);
}
