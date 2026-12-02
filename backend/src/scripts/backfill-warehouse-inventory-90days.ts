import { externalDb } from "../database/external";
import prisma from "../database/prisma";
import {
  syncWarehouseInventoryToReportingDb,
  cleanupOldWarehouseInventory,
} from "../modules/stock/services/warehouse-inventory-sync.service";

async function runBackfill() {
  const t0 = Date.now();
  console.log("============================================================");
  console.log("🚀 STARTING 90-DAY WAREHOUSE INVENTORY BACKFILL");
  console.log("============================================================");

  // 1. Calculate 90-day cutoff date
  const today = new Date();
  const cutoff = new Date();
  cutoff.setDate(today.getDate() - 90);

  const todayStr = today.toISOString().split("T")[0];
  const cutoffStr = cutoff.toISOString().split("T")[0];
  console.log(`📅 Target window: ${cutoffStr} to ${todayStr} (90 days)`);

  // 2. Query available dates in M99_Master
  const m99 = externalDb.database("M99_Master");
  const extRes = await m99.query(`
    SELECT DISTINCT CONVERT(varchar(10), Closing_Inventory_Date, 120) AS dateStr
    FROM dbo.DailyWarehouseInventory WITH (NOLOCK)
    WHERE Closing_Inventory_Date >= '${cutoffStr}'
    ORDER BY dateStr DESC
  `);
  const availableDates: string[] = (extRes.rows || []).map((r: any) => String(r.dateStr));
  console.log(`📦 Found ${availableDates.length} dates available in M99_Master within 90 days.`);

  // 3. Query existing dates in reporting_db
  const intRes = await prisma.$queryRawUnsafe<any[]>(`
    SELECT DISTINCT CONVERT(varchar(10), closing_date, 120) AS dateStr
    FROM daily_warehouse_inventory WITH (NOLOCK)
    WHERE closing_date >= '${cutoffStr}'
  `);
  const existingDates = new Set(intRes.map((r: any) => String(r.dateStr)));
  console.log(`💾 Found ${existingDates.size} dates already synced in reporting_db.`);

  // 4. Identify missing dates (sorted newest to oldest)
  const missingDates = availableDates.filter((d) => !existingDates.has(d));
  console.log(`⚡ Missing dates to sync: ${missingDates.length}`);

  if (missingDates.length === 0) {
    console.log("✅ All 90 days are already fully synced! Running retention cleanup...");
    await cleanupOldWarehouseInventory(90);
    console.log("🎉 Done!");
    return;
  }

  // 5. Sync missing dates with concurrency = 3
  const CONCURRENCY = 3;
  let totalSavedRows = 0;
  let processedCount = 0;

  for (let i = 0; i < missingDates.length; i += CONCURRENCY) {
    const chunk = missingDates.slice(i, i + CONCURRENCY);
    const chunkT0 = Date.now();

    const results = await Promise.all(
      chunk.map(async (dateStr) => {
        try {
          const res = await syncWarehouseInventoryToReportingDb({
            closingDate: dateStr,
            skipCleanup: true,
          });
          return res;
        } catch (err: any) {
          console.error(`❌ Error syncing date ${dateStr}:`, err?.message);
          return null;
        }
      })
    );

    const chunkSaved = results.reduce((acc, r) => acc + (r ? r.rowsSaved : 0), 0);
    totalSavedRows += chunkSaved;
    processedCount += chunk.length;

    const chunkElapsed = Date.now() - chunkT0;
    const totalElapsedSec = Math.round((Date.now() - t0) / 1000);
    const percent = Math.round((processedCount / missingDates.length) * 100);

    console.log(
      `[${processedCount}/${missingDates.length}] (${percent}%) Synced [${chunk.join(", ")}] -> ${chunkSaved.toLocaleString()} rows (${chunkElapsed}ms) | Total so far: ${totalSavedRows.toLocaleString()} rows (${totalElapsedSec}s)`
    );
  }

  // 6. Final cleanup of any data older than 90 days
  console.log("🧹 Running final 90-day retention cleanup...");
  const purged = await cleanupOldWarehouseInventory(90);
  console.log(`🧹 Purged ${purged} records older than 90 days.`);

  const grandDurationSec = Math.round((Date.now() - t0) / 1000);
  console.log("============================================================");
  console.log(`🎉 90-DAY BACKFILL COMPLETE in ${grandDurationSec}s!`);
  console.log(`📊 Total Dates Synced: ${missingDates.length}`);
  console.log(`📊 Total Rows Saved: ${totalSavedRows.toLocaleString()}`);
  console.log("============================================================");
}

runBackfill()
  .catch((err) => {
    console.error("FATAL ERROR in backfill script:", err);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
