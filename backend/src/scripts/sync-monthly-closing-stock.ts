import { syncMonthlyClosingStockToReportingDb } from "../modules/stock/services/stock-closing-sync.service";
import { ensureAllTablesExist } from "../database/init";

async function main() {
  console.log("==========================================================");
  console.log("📦 RUNNING MONTHLY CLOSING STOCK SYNC (2024-04 TO TILL NOW)");
  console.log("==========================================================\n");

  await ensureAllTablesExist();

  // Optional CLI args:
  // arg 2: startMonthYear (e.g. "2024-04" or "default")
  // arg 3: endMonthYear (e.g. "2026-11" or "default")
  // arg 4: force ("true" to re-sync completed months)
  // arg 5: branchFrom (e.g. "5003" or "all")
  // arg 6: branchTo (e.g. "5010")
  // arg 7: concurrency (default 3)
  const startMonthYear =
    process.argv[2] && process.argv[2] !== "default" ? process.argv[2] : undefined;
  const endMonthYear =
    process.argv[3] && process.argv[3] !== "default" ? process.argv[3] : undefined;
  const force = process.argv[4] === "true";

  const isAllBranches = !process.argv[5] || process.argv[5] === "all";
  const branchFrom = !isAllBranches && process.argv[5] ? Number(process.argv[5]) : undefined;
  const branchTo = !isAllBranches && process.argv[6] ? Number(process.argv[6]) : branchFrom;
  const concurrency = process.argv[7] ? Number(process.argv[7]) : 3;

  const result = await syncMonthlyClosingStockToReportingDb({
    startMonthYear,
    endMonthYear,
    force,
    branchFrom,
    branchTo,
    concurrency,
  });

  console.log("\n==========================================================");
  console.log("🎯 MONTHLY CLOSING STOCK SYNC RESULT:");
  console.log("==========================================================");
  console.log(JSON.stringify(result, null, 2));

  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Monthly Closing Stock Sync Error:", err);
  process.exit(1);
});
