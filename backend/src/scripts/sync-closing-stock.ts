import { syncClosingStockToReportingDb } from "../modules/stock/services/stock-closing-sync.service";
import { ensureAllTablesExist } from "../database/init";

async function main() {
  console.log("==========================================================");
  console.log("📦 RUNNING CLOSING STOCK EXTRACTION & SYNC SCRIPT");
  console.log("==========================================================\n");

  await ensureAllTablesExist();

  // CLI Arguments support:
  // arg 2: reportEndDate (e.g. "2026-11-22" or "default" for yesterday)
  // arg 3: branchFrom (e.g. "all", or "5003", or omit for ALL branches)
  // arg 4: branchTo (e.g. "5010", or omit)
  // arg 5: items (comma-separated, e.g. "90034,70273" or "all" / omit for ALL items)
  // arg 6: godowns (comma-separated, e.g. "1,23,29")
  // arg 7: concurrency (default 3)

  const reportEndDateArg = process.argv[2] && process.argv[2] !== "default"
    ? process.argv[2]
    : undefined;

  const isAllBranches = !process.argv[3] || process.argv[3] === "all";
  const branchFromArg = !isAllBranches && process.argv[3] ? Number(process.argv[3]) : undefined;
  const branchToArg = !isAllBranches && process.argv[4] ? Number(process.argv[4]) : branchFromArg;

  // Default to ALL items unless explicitly specified!
  const itemsArg = process.argv[5] && process.argv[5] !== "all"
    ? process.argv[5].split(",").map((s) => Number(s.trim())).filter((n) => !isNaN(n))
    : [];

  // Default to ALL godowns unless explicitly specified!
  const godownsArg = process.argv[6] && process.argv[6] !== "all"
    ? process.argv[6].split(",").map((s) => Number(s.trim())).filter((n) => !isNaN(n))
    : undefined;

  const concurrencyArg = process.argv[7] ? Number(process.argv[7]) : 3;

  console.log("Execution Arguments:");
  console.log(`  Report End Date: ${reportEndDateArg || "Yesterday (Auto)"}`);
  console.log(`  Branches:        ${isAllBranches ? "ALL BRANCHES (> 5002)" : `${branchFromArg} to ${branchToArg}`}`);
  console.log(`  Items:           ${itemsArg.length > 0 ? itemsArg.join(", ") : "ALL (Full Catalog)"}`);
  console.log(`  Godowns:         ${godownsArg && godownsArg.length > 0 ? godownsArg.join(", ") : "ALL GODOWNS"}`);
  console.log(`  Concurrency:     ${concurrencyArg} parallel workers`);
  console.log("----------------------------------------------------------\n");

  const result = await syncClosingStockToReportingDb({
    reportEndDate: reportEndDateArg,
    branchFrom: branchFromArg,
    branchTo: branchToArg,
    items: itemsArg,
    godowns: godownsArg,
    concurrency: concurrencyArg,
  });

  console.log("\n==========================================================");
  console.log("🎯 SYNC EXECUTION RESULT:");
  console.log("==========================================================");
  console.log({
    success: result.success,
    message: result.message,
    reportDate: result.reportDate,
    totalBranchesProcessed: result.totalBranchesProcessed,
    branchesWithStock: result.branchesWithStock,
    rowsExtracted: result.rowsExtracted,
    rowsSaved: result.rowsSaved,
    summary: result.summary,
    durationMs: result.durationMs,
  });

  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Sync Error:", err);
  process.exit(1);
});
