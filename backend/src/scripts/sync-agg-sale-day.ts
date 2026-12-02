import { syncAggSaleDayToInternalDb, getAggSaleDayDbStatus } from "../modules/agg-sale-day/services/agg-sale-day-sync.service";
import { ensureAllTablesExist } from "../database/init";

async function main() {
  console.log("==========================================================");
  console.log("🚀 AGG_SALE_DAY SYNC: LOGIC ERP -> INTERNAL DATABASE");
  console.log("==========================================================\n");

  await ensureAllTablesExist();

  const startDateArg = process.argv[2]; // e.g. "2026-11-01"
  const endDateArg = process.argv[3];   // e.g. "2026-11-11"
  const branchCodeArg = process.argv[4] ? Number(process.argv[4]) : undefined;
  const chunkDaysArg = process.argv[5] ? Number(process.argv[5]) : 1;

  const result = await syncAggSaleDayToInternalDb({
    startDate: startDateArg,
    endDate: endDateArg,
    branchCode: branchCodeArg,
    chunkDays: chunkDaysArg,
  });

  console.log("\nSync Result:", result);

  const status = await getAggSaleDayDbStatus();
  console.log("\nCurrent Table Status:", status);

  process.exit(0);
}

main().catch((err) => {
  console.error("Sync error:", err);
  process.exit(1);
});
