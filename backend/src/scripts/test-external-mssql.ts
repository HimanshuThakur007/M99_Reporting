import { cpdb, logicDb, externalDb } from "../database/external";
import { env } from "../config/env";

async function runConnectivityTest() {
  console.log("==================================================");
  console.log("🚀 Testing External MSSQL Server Connectivity");
  console.log("==================================================");
  console.log(`📡 Host:     ${env.MSSQL_HOST}:${env.MSSQL_PORT}`);
  console.log(`👤 User:     ${env.MSSQL_USERNAME}`);
  console.log(`🗄️  DB 1:     ${env.MSSQL_DATABASE}`);
  console.log(`🗄️  DB 2:     ${env.MSSQL_DATABASE2}`);
  console.log(`🔒 Encrypt:  ${env.MSSQL_ENCRYPT}`);
  console.log(`🛡️  Trust:    ${env.MSSQL_TRUST_CERT}`);
  console.log("--------------------------------------------------\n");

  // 1. Test CPDB
  console.log(`▶ Testing Connection to Database 1: "${env.MSSQL_DATABASE}"...`);
  try {
    const health1 = await cpdb.ping();
    if (health1.status === "healthy") {
      console.log(`✅ [${health1.database}] Status: Healthy (${health1.latencyMs}ms)`);
      console.log(`   Version: ${health1.serverVersion}`);

      const sample1 = await cpdb.queryOne<{
        currentDb: string;
        serverTime: Date;
        user: string;
      }>(
        "SELECT DB_NAME() AS currentDb, GETDATE() AS serverTime, SYSTEM_USER AS [user]"
      );
      console.log(`   Connected As: ${sample1?.user} | Active DB: ${sample1?.currentDb} | Time: ${sample1?.serverTime}`);

      // Parameterized test
      const paramTest = await cpdb.queryOne<{ resultVal: string }>(
        "SELECT @testMsg AS resultVal",
        { testMsg: "MSSQL parameterized query is fast and secure!" }
      );
      console.log(`   Parameter Test: "${paramTest?.resultVal}"`);

      // List sample tables
      const tables1 = await cpdb.query<{ TABLE_SCHEMA: string; TABLE_NAME: string }>(
        "SELECT TOP 5 TABLE_SCHEMA, TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE'"
      );
      if (tables1.rows.length > 0) {
        console.log(`   Sample Tables in ${env.MSSQL_DATABASE}:`);
        tables1.rows.forEach((t) => console.log(`    - ${t.TABLE_SCHEMA}.${t.TABLE_NAME}`));
      }
    } else {
      console.error(`❌ [${health1.database}] Ping Failed:`, health1.error);
    }
  } catch (err: any) {
    console.error(`❌ Failed to query "${env.MSSQL_DATABASE}":`, err?.message || err);
  }

  console.log("\n--------------------------------------------------\n");

  // 2. Test LOGICDBS99
  console.log(`▶ Testing Connection to Database 2: "${env.MSSQL_DATABASE2}"...`);
  try {
    const health2 = await logicDb.ping();
    if (health2.status === "healthy") {
      console.log(`✅ [${health2.database}] Status: Healthy (${health2.latencyMs}ms)`);
      console.log(`   Version: ${health2.serverVersion}`);

      const sample2 = await logicDb.queryOne<{
        currentDb: string;
        serverTime: Date;
        user: string;
      }>(
        "SELECT DB_NAME() AS currentDb, GETDATE() AS serverTime, SYSTEM_USER AS [user]"
      );
      console.log(`   Connected As: ${sample2?.user} | Active DB: ${sample2?.currentDb} | Time: ${sample2?.serverTime}`);

      // List sample tables
      const tables2 = await logicDb.query<{ TABLE_SCHEMA: string; TABLE_NAME: string }>(
        "SELECT TOP 5 TABLE_SCHEMA, TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE'"
      );
      if (tables2.rows.length > 0) {
        console.log(`   Sample Tables in ${env.MSSQL_DATABASE2}:`);
        tables2.rows.forEach((t) => console.log(`    - ${t.TABLE_SCHEMA}.${t.TABLE_NAME}`));
      }
    } else {
      console.error(`❌ [${health2.database}] Ping Failed:`, health2.error);
    }
  } catch (err: any) {
    console.error(`❌ Failed to query "${env.MSSQL_DATABASE2}":`, err?.message || err);
  }

  console.log("\n--------------------------------------------------");
  console.log("🏁 Connectivity test complete. Closing pools...");
  await externalDb.closeAll();
  console.log("✨ Done!");
}

runConnectivityTest().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
