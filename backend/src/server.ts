import { env } from "./config/env";
import app from "./app";
import { startScheduler } from "./modules/sync/services/scheduler.service";
import { ensureAllTablesExist } from "./database/init";
import { cpdb, logicDb } from "./database/external";
import {
  ensureAggSaleDayDeptSummaryPopulated,
  warmReportCaches,
} from "./modules/report/services/summary-refresh.service";
import { ensureMonthlyDcsiAsonSummaryPopulated } from "./modules/report/services/monthly-dcsi-ason.service";

async function bootstrap() {
  // ── 1. Local DB init + summary table & cache warming ─────────────────────
  ensureAllTablesExist()
    .then(() => ensureAggSaleDayDeptSummaryPopulated())
    .then(() => ensureMonthlyDcsiAsonSummaryPopulated())
    .then(() => warmReportCaches())
    .catch((err) => {
      console.warn("Database initialization notice:", err?.message || err);
    });

  // ── 2. External MSSQL Auto-Connect ───────────────────────────────────────
  // Automatically pre-connect and warm up connection pools on startup
  (async () => {
    try {
      console.log(`[External MSSQL] Auto-connecting to external databases (${env.MSSQL_HOST}:${env.MSSQL_PORT})...`);
      const results = await Promise.allSettled([
        cpdb.getPool().then(() => console.log(`[External MSSQL] ✅ Connected to "${env.MSSQL_DATABASE}"`)),
        logicDb.getPool().then(() => console.log(`[External MSSQL] ✅ Connected to "${env.MSSQL_DATABASE2}"`)),
      ]);
      results.forEach((r, idx) => {
        if (r.status === "rejected") {
          const dbName = idx === 0 ? env.MSSQL_DATABASE : env.MSSQL_DATABASE2;
          console.warn(`[External MSSQL] Initial background connection to "${dbName}" deferred:`, r.reason?.message || r.reason);
        }
      });
    } catch (err: any) {
      console.warn("[External MSSQL] Auto-connect notice:", err?.message || err);
    }
  })();

  // ── 3. Cron / sync scheduler ─────────────────────────────────────────────
  startScheduler();

  // ── 4. HTTP server ───────────────────────────────────────────────────────
  app.listen(env.PORT, () => {
    console.log(`Server running on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error("[Bootstrap] Fatal error:", err?.message || err);
  process.exit(1);
});
