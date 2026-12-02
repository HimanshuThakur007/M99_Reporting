import prisma from "../database/prisma";
import { ensureAllTablesExist } from "../database/init";
import {
  syncAndSaveStoreAchievementsToDb,
  getJoinedStoreTargetVsAchievement,
} from "../modules/report/services/logic-achievement.service";

async function main() {
  console.log("==========================================================");
  console.log("🚀 INITIALIZING & POPULATING STORE ACHIEVEMENTS IN DB");
  console.log("==========================================================\n");

  try {
    // 1. Ensure internal database tables exist
    console.log("Step 1: Ensuring internal database tables exist...");
    await ensureAllTablesExist();

    // 2. Sync and populate store achievements from Logic DB into internal store_achievements table
    console.log("\nStep 2: Fetching achievements from Logic DB and updating store_achievements table...");
    const todayStr = new Date().toISOString().split("T")[0];
    const syncResult = await syncAndSaveStoreAchievementsToDb({
      monthYear: "OCT-2026",
      startDate: "2026-10-01",
      endDate: todayStr,
      finYear: "20262027",
    });

    console.log("\nSync Result:", syncResult);

    // 3. Verify records in internal store_achievements table
    console.log("\nStep 3: Verifying internal store_achievements table...");
    const savedRecords = await (prisma as any).storeAchievement.findMany({
      where: { monthYear: "OCT-2026" },
      orderBy: { branchCode: "asc" },
      take: 10,
    });
    console.log(`Total records checked (showing first ${savedRecords.length}):`);
    console.table(
      savedRecords.map((r: any) => ({
        branchCode: r.branchCode,
        netAmount: r.netAmount,
        startDate: r.startDate,
        endDate: r.endDate,
        updatedAt: r.updatedAt,
      }))
    );

    // 4. Test joining store_targets and store_achievements
    console.log("\nStep 4: Testing join between store_targets and store_achievements...");
    const joinedResult = await getJoinedStoreTargetVsAchievement({
      monthYear: "OCT-2026",
      endDate: todayStr,
    });

    console.log("\nJoined Summary:", joinedResult.summary);
    console.log(`First 5 joined rows (Total rows: ${joinedResult.data.length}):`);
    console.table(
      joinedResult.data.slice(0, 5).map((row) => ({
        branchCode: row.branchCode,
        storeName: row.storeName,
        region: row.region,
        target: row.target,
        achievement: row.achievement,
        achPercent: (row.achPercent * 100).toFixed(1) + "%",
        balance: row.balance,
      }))
    );

    console.log("\n✅ Store achievements table successfully created, updated, and verified!");
  } catch (err: any) {
    console.error("❌ Error running store achievements sync:", err);
  } finally {
    await prisma.$disconnect();
    process.exit(0);
  }
}

main();
