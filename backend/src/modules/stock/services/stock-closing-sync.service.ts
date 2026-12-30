import sql from "mssql";
import { logicDb } from "../../../database/external";
import prisma from "../../../database/prisma";
import { ensureAllTablesExist } from "../../../database/init";
import { detectLogicFinYearSuffix } from "../../report/services/logic-achievement.service";
import {
  markCheckpointInProgress,
  markCheckpointCompleted,
  markCheckpointFailed,
  isScopeCompleted,
} from "../../sync/services/sync-checkpoint.service";
import {
  recordStageHeartbeat,
  recordBranchSyncStatus,
} from "../../sync/services/sync-pipeline-monitor.service";
import {
  createAsyncMutex,
  withDbRetry,
  toFiniteNumber,
  bulkReplaceTableRows,
  parseUtcDateOnly,
  BulkColumnDef,
} from "../../../utils/syncDbHelpers";
import {
  RawClosingStockRow,
  NON_RETRYABLE_SQL_NUMBERS,
  formatDate,
  getMonthlyClosingDatesFromAprilToNow,
  buildClosingStockQuery,
  fetchTargetBranches,
} from "./stock-closing-sync.helpers";

export {
  RawClosingStockRow,
  getMonthlyClosingDatesFromAprilToNow,
  buildClosingStockQuery,
};

const closingStockWriteMutex = createAsyncMutex();
const monthlyClosingStockWriteMutex = createAsyncMutex();

const CLOSING_STOCK_BASE_COLUMNS: BulkColumnDef[] = [
  { name: "report_date", type: sql.Date },
  { name: "branch_code", type: sql.Int },
  { name: "item_det_code", type: sql.Int },
  { name: "user_code", type: sql.NVarChar(1000) },
  { name: "godown_code", type: sql.Int },
  { name: "godown_name", type: sql.NVarChar(1000), nullable: true },
  { name: "item_sp", type: sql.Float, nullable: true },
  { name: "item_bcp", type: sql.Float, nullable: true },
  { name: "cs_qty", type: sql.Float },
  { name: "cs_val_bcp", type: sql.Float },
  { name: "cs_val_sp", type: sql.Float },
  { name: "created_at", type: sql.DateTime2 },
  { name: "updated_at", type: sql.DateTime2 },
];

const MONTHLY_CLOSING_STOCK_COLUMNS: BulkColumnDef[] = [
  { name: "month_year", type: sql.NVarChar(1000) },
  ...CLOSING_STOCK_BASE_COLUMNS,
];

/**
 * Serializes internal SQL Server writes across concurrent branch workers and
 * retries on SQL Server deadlocks (1205) / transient lock errors using native mssql bulk().
 */
async function saveClosingStockBranchRows(params: {
  table: "closing_stock" | "monthly_closing_stock";
  mutex: ReturnType<typeof createAsyncMutex>;
  deleteWhere: string;
  rows: RawClosingStockRow[];
  fallbackBranchCode: number;
  defaultReportDate: string;
  monthYear?: string;
  label: string;
}): Promise<void> {
  const {
    table,
    mutex,
    deleteWhere,
    rows,
    fallbackBranchCode,
    defaultReportDate,
    monthYear,
    label,
  } = params;

  const columns =
    table === "monthly_closing_stock"
      ? MONTHLY_CLOSING_STOCK_COLUMNS
      : CLOSING_STOCK_BASE_COLUMNS;

  await mutex.runExclusive(() =>
    withDbRetry(
      () =>
        bulkReplaceTableRows({
          table,
          deleteWhere,
          columns,
          rows,
          mapRow: (r, now) => {
            let dateStr = defaultReportDate;
            if (table === "closing_stock") {
              if (r.Report_End_Date instanceof Date) {
                dateStr = formatDate(r.Report_End_Date);
              } else if (typeof r.Report_End_Date === "string") {
                dateStr = r.Report_End_Date.split("T")[0];
              }
            }

            const branchCode = toFiniteNumber(r.Branch_Code, fallbackBranchCode);
            const itemDetCode = toFiniteNumber(r.Item_Det_Code);
            const userCode = String(r.User_Code ?? "");
            const godownCode = toFiniteNumber(r.Godown_Code);
            const godownName = r.Godown_Name != null ? String(r.Godown_Name) : null;
            const itemSpNum = r.Item_SP != null ? Number(r.Item_SP) : NaN;
            const itemSp = Number.isFinite(itemSpNum) ? itemSpNum : null;
            const itemBcpNum = r.Item_BCP != null ? Number(r.Item_BCP) : NaN;
            const itemBcp = Number.isFinite(itemBcpNum) ? itemBcpNum : null;
            const csQty = toFiniteNumber(r.CS_Qty);
            const csValBcp = toFiniteNumber(r.CS_Val_BCP);
            const csValSp = toFiniteNumber(r.CS_Val_SP);

            const commonValues = [
              parseUtcDateOnly(dateStr),
              branchCode,
              itemDetCode,
              userCode,
              godownCode,
              godownName,
              itemSp,
              itemBcp,
              csQty,
              csValBcp,
              csValSp,
              now,
              now,
            ];

            return table === "monthly_closing_stock"
              ? [String(monthYear || ""), ...commonValues]
              : commonValues;
          },
        }),
      label
    )
  );
}

export interface ClosingStockExtractOptions {
  reportEndDate?: string; // YYYY-MM-DD, defaults to yesterday
  retentionDays?: number; // Rolling retention in days, default 90 days
  branchFrom?: number;
  branchTo?: number;
  branches?: number[]; // Specific branches (if empty/omitted and no range, runs for ALL branches)
  items?: number[]; // If empty/omitted, extracts ALL items
  godowns?: number[]; // Specific godowns. If empty/omitted, extracts ALL godowns!
  includeWarehouses?: boolean; // If true, includes HO & Warehouses (branches 5000, 5001, 5002)
  finYear?: string;
  limit?: number; // Optional row limit per query
  concurrency?: number; // Concurrency for querying branches (default 3)
}

export interface SyncClosingStockResult {
  success: boolean;
  message: string;
  reportDate: string;
  totalBranchesProcessed: number;
  branchesWithStock: number;
  rowsExtracted: number;
  rowsSaved: number;
  dataTypes: FieldTypeInfo[];
  durationMs: number;
  summary: {
    totalQty: number;
    totalValBcp: number;
    totalValSp: number;
    uniqueBranches: number;
    uniqueItems: number;
  };
}

export interface FieldTypeInfo {
  column: string;
  jsType: string;
  constructorName: string;
  sampleValue: any;
  sqlTargetType: string;
}

/**
 * Inspect raw data from Logic ERP and print comprehensive type & schema info to console
 */
export function inspectAndLogDataTypes(rows: RawClosingStockRow[]): FieldTypeInfo[] {
  console.log("\n============================================================");
  console.log("📊 CLOSING STOCK DATA TYPE & SCHEMA ANALYSIS (EXTERNAL DB)");
  console.log("============================================================");

  if (!rows || rows.length === 0) {
    console.log("⚠️ No rows returned by the query to inspect.");
    return [];
  }

  const sample = rows[0];
  const fieldMappings: Record<string, string> = {
    Report_End_Date: "DATE (maps to report_date in reporting DB)",
    CS_Qty: "FLOAT / DECIMAL (maps to cs_qty in reporting DB)",
    CS_Val_BCP: "FLOAT / DECIMAL (maps to cs_val_bcp in reporting DB)",
    CS_Val_SP: "FLOAT / DECIMAL (maps to cs_val_sp in reporting DB)",
    User_Code: "NVARCHAR(100) (maps to user_code / barcode in reporting DB)",
    Item_Det_Code: "INT (maps to item_det_code in reporting DB)",
    Item_SP: "FLOAT (maps to item_sp in reporting DB)",
    Item_BCP: "FLOAT (maps to item_bcp in reporting DB)",
    Godown_Code: "INT (maps to godown_code in reporting DB)",
    Godown_Name: "NVARCHAR(255) (maps to godown_name in reporting DB)",
    Branch_Code: "INT (maps to branch_code in reporting DB)",
  };

  const analysis: FieldTypeInfo[] = [];

  for (const [key, val] of Object.entries(sample)) {
    const jsType = typeof val;
    const constructorName =
      val != null && val !== undefined ? val.constructor?.name || typeof val : "null";
    const sqlTargetType = fieldMappings[key] || "NVARCHAR(MAX)";

    analysis.push({
      column: key,
      jsType,
      constructorName,
      sampleValue: val,
      sqlTargetType,
    });
  }

  console.log(`Total Rows in Sample Batch: ${rows.length}`);
  console.log("\nColumns & Types breakdown:");
  console.table(
    analysis.map((f) => ({
      "Column Name": f.column,
      "JS Type": f.jsType,
      "Class / Constructor": f.constructorName,
      "Sample Value": String(f.sampleValue),
      "Target DB Type": f.sqlTargetType,
    }))
  );

  console.log("\n📋 Sample Data Preview (First 5 Rows):");
  console.table(
    rows.slice(0, 5).map((r, idx) => ({
      "#": idx + 1,
      Branch: r.Branch_Code,
      Godown: `${r.Godown_Code} (${r.Godown_Name})`,
      "Item Det": r.Item_Det_Code,
      "User Code": r.User_Code,
      Qty: r.CS_Qty,
      "BCP Val": Number(r.CS_Val_BCP).toFixed(2),
      "SP Val": Number(r.CS_Val_SP).toFixed(2),
      "Item BCP": r.Item_BCP,
      "Item SP": r.Item_SP,
      "Report Date": r.Report_End_Date instanceof Date
        ? r.Report_End_Date.toISOString().split("T")[0]
        : String(r.Report_End_Date).split("T")[0],
    }))
  );

  return analysis;
}

/**
 * Automatically delete closing_stock records older than retentionDays (default: 90 days).
 * Keeps strictly up to 90 days of daily closing stock in internal database.
 */
export async function cleanupOldClosingStock(retentionDays = 90): Promise<{
  deletedRowsCount: number;
  cutoffDate: string;
}> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - retentionDays);
  const cutoffStr = formatDate(cutoff);

  try {
    let deletedRowsCount = 0;
    while (true) {
      const deleteRes = await closingStockWriteMutex.runExclusive(() =>
        withDbRetry(
          () =>
            prisma.$executeRawUnsafe(
              `DELETE TOP (5000) FROM closing_stock WHERE report_date < '${cutoffStr}'`
            ),
          "[ClosingStockSync] cleanupOldClosingStock"
        )
      );
      const count = Number(deleteRes || 0);
      deletedRowsCount += count;
      if (count === 0) break;
    }

    if (deletedRowsCount > 0) {
      console.log(`[ClosingStockSync] 🧹 Auto-purged ${deletedRowsCount} rows older than ${retentionDays} days (before ${cutoffStr})`);
    } else {
      console.log(`[ClosingStockSync] 🧹 Retention check: No rows older than ${retentionDays} days (${cutoffStr}) to purge.`);
    }
    return { deletedRowsCount, cutoffDate: cutoffStr };
  } catch (err: any) {
    console.error(`[ClosingStockSync] Failed to purge records older than ${retentionDays} days:`, err?.message);
    return { deletedRowsCount: 0, cutoffDate: cutoffStr };
  }
}

/**
 * Extract Closing Stock from Logic ERP for ALL branches (or specified branches)
 * and save it into our Reporting Database.
 */
export async function syncClosingStockToReportingDb(
  options: ClosingStockExtractOptions = {}
): Promise<SyncClosingStockResult> {
  const startTime = Date.now();
  console.log("============================================================");
  console.log("🚀 EXTRACTING CLOSING STOCK FROM LOGIC ERP & SAVING TO REPORTING DB");
  console.log("============================================================");

  // 1. Ensure all reporting DB tables exist (including closing_stock)
  await ensureAllTablesExist();

  // 2. Detect Financial Year suffix (e.g. 20262027)
  const { activeSuffix } = await detectLogicFinYearSuffix(options.finYear || "20262027");
  const fySuffix = activeSuffix || "20262027";
  console.log(`[ClosingStockSync] Using Financial Year table: STK_Dtxn${fySuffix}`);

  // 3. Determine effective report date
  let effectiveReportDate: string;
  if (options.reportEndDate) {
    effectiveReportDate = options.reportEndDate;
  } else {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    effectiveReportDate = formatDate(yesterday);
  }

  const repDate = new Date(effectiveReportDate);
  const nextDay = new Date(repDate);
  nextDay.setDate(nextDay.getDate() + 1);
  const nextDayStr = formatDate(nextDay);

  console.log(`[ClosingStockSync] Target Report End Date: ${effectiveReportDate}`);
  await markCheckpointInProgress("closing_stock", effectiveReportDate);

  // 4. Fetch list of branches to process
  const branchList = await fetchTargetBranches(options);

  console.log(`[ClosingStockSync] Target: ${branchList.length} branch(es) to process.`);
  if (options.items && options.items.length > 0) {
    console.log(`[ClosingStockSync] Items: Filtered to ${options.items.length} item(s):`, options.items.slice(0, 5));
  } else {
    console.log("[ClosingStockSync] Items: ALL (extracting full closing stock catalog)");
  }

  // 5. Query and save branches with concurrency
  const concurrency = Math.min(6, Math.max(1, options.concurrency || 3));
  console.log(`[ClosingStockSync] Executing with concurrency of ${concurrency} worker(s)...`);

  let currentIndex = 0;
  let totalRowsExtracted = 0;
  let totalRowsSaved = 0;
  let branchesWithStockCount = 0;
  let failedBranchCount = 0;
  let firstBatchLogged = false;
  let dataTypes: FieldTypeInfo[] = [];

  let totalQty = 0;
  let totalValBcp = 0;
  let totalValSp = 0;
  const uniqueItemsSet = new Set<number>();
  const uniqueBranchesSet = new Set<number>();

  const MAX_RETRY_DELAY_MS = 30_000;
  const MAX_BRANCH_RETRY_MS = 15 * 60 * 1000; // 15 min cap so a hard outage doesn't hold the lock forever
  let activeRetryCount = 0;
  let abortRemainingBranches = false;

  const waitIfAnyBranchRetrying = async () => {
    while (activeRetryCount > 0 && !abortRemainingBranches) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };

  let processedBranchCount = 0;
  recordStageHeartbeat("closing_stock", {
    scopeKey: effectiveReportDate,
    totalBranches: branchList.length,
    processedBranches: 0,
    status: "RUNNING",
  });

  const processBranch = async (b: { code: number; name: string }, index: number) => {
    const query = buildClosingStockQuery(
      {
        reportEndDate: effectiveReportDate,
        nextDay: nextDayStr,
        branchCodes: [b.code],
        items: options.items,
        godowns: options.godowns,
        includeWarehouses: options.includeWarehouses,
        limit: options.limit,
      },
      fySuffix
    );

    const branchStartMs = Date.now();
    let attempt = 0;
    let isInRetry = false;

    try {
      while (!abortRemainingBranches) {
        attempt++;
        const t0 = Date.now();
        recordStageHeartbeat("closing_stock", {
          status: attempt > 1 ? "RETRYING" : "RUNNING",
          scopeKey: effectiveReportDate,
          currentBranchCode: b.code,
          currentBranchName: b.name,
          processedBranches: processedBranchCount,
          totalBranches: branchList.length,
          attempt,
        });

        try {
          const res = await logicDb.query<RawClosingStockRow>(query, {}, { timeoutMs: 300000 });
          const rows = res.rows || [];
          const queryMs = Date.now() - t0;

          if (rows.length > 0) {
            // Atomic per-branch transaction: serialized via mutex & retried on deadlocks/transaction errors
            let deleteWhere = `report_date = '${effectiveReportDate}' AND branch_code = ${b.code}`;
            if (options.items && options.items.length > 0) {
              deleteWhere += ` AND item_det_code IN (${options.items.join(",")})`;
            }

            await saveClosingStockBranchRows({
              table: "closing_stock",
              mutex: closingStockWriteMutex,
              deleteWhere,
              rows,
              fallbackBranchCode: b.code,
              defaultReportDate: effectiveReportDate,
              label: `[ClosingStockSync] Branch ${b.code}`,
            });

            // Only accumulate metrics after the DB write succeeds so retries never double-count
            branchesWithStockCount++;
            totalRowsExtracted += rows.length;
            totalRowsSaved += rows.length;
            uniqueBranchesSet.add(b.code);

            if (!firstBatchLogged) {
              dataTypes = inspectAndLogDataTypes(rows);
              firstBatchLogged = true;
            }

            for (const r of rows) {
              totalQty += toFiniteNumber(r.CS_Qty);
              totalValBcp += toFiniteNumber(r.CS_Val_BCP);
              totalValSp += toFiniteNumber(r.CS_Val_SP);
              uniqueItemsSet.add(toFiniteNumber(r.Item_Det_Code));
            }

            console.log(
              `[${index + 1}/${branchList.length}] Branch ${b.code} (${b.name}) -> ${rows.length.toLocaleString()} rows saved (${queryMs}ms)${attempt > 1 ? ` [resolved on attempt ${attempt}]` : ""} | Total so far: ${totalRowsSaved.toLocaleString()} rows`
            );
          } else {
            console.log(
              `[${index + 1}/${branchList.length}] Branch ${b.code} (${b.name}) -> 0 stock rows (${queryMs}ms)${attempt > 1 ? ` [resolved on attempt ${attempt}]` : ""}`
            );
          }

          processedBranchCount++;
          recordStageHeartbeat("closing_stock", {
            status: "RUNNING",
            processedBranches: processedBranchCount,
            rowsSaved: totalRowsSaved,
            lastError: null,
          });
          if (attempt > 1) {
            await recordBranchSyncStatus({
              syncKey: "closing_stock",
              scopeKey: effectiveReportDate,
              branchCode: b.code,
              branchName: b.name,
              status: "SYNCED",
              attemptCount: attempt,
              rowsSaved: rows.length,
            });
          }
          return;
        } catch (err: any) {
          const sqlErrNum = Number(err?.number ?? err?.cause?.number ?? NaN);
          const isPermanentSqlError = NON_RETRYABLE_SQL_NUMBERS.has(sqlErrNum);
          const elapsedMs = Date.now() - branchStartMs;
          const errMsg = err?.message || String(err);

          if (isPermanentSqlError || elapsedMs >= MAX_BRANCH_RETRY_MS) {
            failedBranchCount++;
            abortRemainingBranches = true;
            recordStageHeartbeat("closing_stock", {
              status: "FAILED",
              currentBranchCode: b.code,
              currentBranchName: b.name,
              attempt,
              lastError: errMsg,
            });
            await recordBranchSyncStatus({
              syncKey: "closing_stock",
              scopeKey: effectiveReportDate,
              branchCode: b.code,
              branchName: b.name,
              status: "FAILED",
              attemptCount: attempt,
              errorMessage: errMsg,
            });
            console.error(
              `[ClosingStockSync] ❌ Branch ${b.code} (${b.name}) aborted after ${attempt} attempt(s) (${Math.round(elapsedMs / 1000)}s): ${errMsg}. Stopping remaining branches so none are skipped.`
            );
            return;
          }

          if (!isInRetry) {
            isInRetry = true;
            activeRetryCount++;
          }
          recordStageHeartbeat("closing_stock", {
            status: "RETRYING",
            currentBranchCode: b.code,
            currentBranchName: b.name,
            attempt,
            lastError: errMsg,
          });
          await recordBranchSyncStatus({
            syncKey: "closing_stock",
            scopeKey: effectiveReportDate,
            branchCode: b.code,
            branchName: b.name,
            status: "RETRYING",
            attemptCount: attempt,
            errorMessage: errMsg,
          });
          const delayMs = Math.min(MAX_RETRY_DELAY_MS, 2000 * Math.pow(2, Math.min(attempt - 1, 4)));
          console.warn(
            `[ClosingStockSync] ⚠️ Branch ${b.code} (${b.name}) failed on attempt ${attempt}: ${errMsg}. Holding other branches and retrying in ${delayMs}ms...`
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    } finally {
      if (isInRetry) {
        activeRetryCount = Math.max(0, activeRetryCount - 1);
      }
    }
  };

  const workers = Array.from({ length: concurrency }, async () => {
    while (!abortRemainingBranches) {
      await waitIfAnyBranchRetrying();
      if (abortRemainingBranches || currentIndex >= branchList.length) break;
      const idx = currentIndex++;
      await processBranch(branchList[idx], idx);
    }
  });

  await Promise.all(workers);

  if (failedBranchCount === 0) {
    await markCheckpointCompleted("closing_stock", effectiveReportDate, totalRowsSaved);
  } else {
    await markCheckpointFailed(
      "closing_stock",
      effectiveReportDate,
      `${failedBranchCount} branch(es) failed during closing stock sync`
    );
  }

  const summary = {
    totalQty: Math.round(totalQty * 100) / 100,
    totalValBcp: Math.round(totalValBcp * 100) / 100,
    totalValSp: Math.round(totalValSp * 100) / 100,
    uniqueBranches: uniqueBranchesSet.size,
    uniqueItems: uniqueItemsSet.size,
  };

  console.log("\n📈 Overall Closing Stock Summary (ALL BRANCHES):");
  console.log(`  Total Branches Processed: ${branchList.length}`);
  console.log(`  Branches With Stock:      ${branchesWithStockCount}`);
  console.log(`  Total Extracted Rows:     ${totalRowsExtracted.toLocaleString()}`);
  console.log(`  Total Saved Rows:         ${totalRowsSaved.toLocaleString()}`);
  console.log(`  Total CS Qty:             ${summary.totalQty.toLocaleString()}`);
  console.log(`  Total CS Val (BCP):       ₹${summary.totalValBcp.toLocaleString()}`);
  console.log(`  Total CS Val (SP):        ₹${summary.totalValSp.toLocaleString()}`);
  console.log(`  Unique Items in Stock:    ${summary.uniqueItems.toLocaleString()}`);

  // Verification from reporting DB
  const verifyRes: any = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*) AS totalRows, COUNT(DISTINCT branch_code) AS totalBranches FROM closing_stock WITH (NOLOCK) WHERE report_date = '${effectiveReportDate}'`
  );
  const countInDb = verifyRes?.[0]?.totalRows ?? totalRowsSaved;
  const branchesInDb = verifyRes?.[0]?.totalBranches ?? branchesWithStockCount;
  console.log(`\n🔍 Reporting DB Verification: Total records for date ${effectiveReportDate} = ${Number(countInDb).toLocaleString()} across ${branchesInDb} branches.`);

  const totalDurationMs = Date.now() - startTime;
  console.log(`[ClosingStockSync] 🏁 Completed in ${(totalDurationMs / 1000).toFixed(1)}s.`);
  console.log("============================================================\n");

  // Auto-purge records older than retentionDays (default: 90 days)
  const retentionDays = options.retentionDays || 90;
  const purgeResult = await cleanupOldClosingStock(retentionDays);

  const hasFailures = failedBranchCount > 0;
  const resultMessage = hasFailures
    ? `Closing stock sync completed with ${failedBranchCount} failed branch(es): ${totalRowsSaved.toLocaleString()} rows saved across ${branchesWithStockCount} branches for ${effectiveReportDate}.`
    : `Successfully extracted and saved ${totalRowsSaved.toLocaleString()} closing stock records across ${branchesWithStockCount} branches into reporting DB.`;

  // Record in sync_logs
  try {
    await prisma.syncLog.create({
      data: {
        syncType: hasFailures ? "ERROR_CLOSING_STOCK" : "SUCCESS_CLOSING_STOCK",
        message: hasFailures
          ? resultMessage
          : `Synced ${totalRowsSaved} closing stock records across ${branchesWithStockCount} branches for date ${effectiveReportDate}. Auto-purged ${purgeResult.deletedRowsCount} rows older than ${retentionDays} days in ${totalDurationMs}ms.`,
      },
    });
  } catch (err: any) {
    console.warn("[ClosingStockSync] Notice writing to sync_logs:", err?.message);
  }

  return {
    success: !hasFailures,
    message: resultMessage,
    reportDate: effectiveReportDate,
    totalBranchesProcessed: branchList.length,
    branchesWithStock: branchesWithStockCount,
    rowsExtracted: totalRowsExtracted,
    rowsSaved: totalRowsSaved,
    dataTypes,
    durationMs: totalDurationMs,
    summary,
  };
}

/**
 * Query closing stock records from reporting DB with filtering & pagination
 */
export async function getClosingStockFromReportingDb(filters: {
  reportDate?: string;
  branchCode?: number;
  userCode?: string;
  itemDetCode?: number;
  godownCode?: number;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.min(500, Math.max(1, Number(filters.pageSize) || 50));
  const skip = (page - 1) * pageSize;

  const whereConditions: string[] = ["1=1"];
  if (filters.reportDate) {
    whereConditions.push(`report_date = '${filters.reportDate}'`);
  }
  if (filters.branchCode) {
    whereConditions.push(`branch_code = ${Number(filters.branchCode)}`);
  }
  if (filters.userCode) {
    const esc = String(filters.userCode).replace(/'/g, "''");
    whereConditions.push(`user_code LIKE '%${esc}%'`);
  }
  if (filters.itemDetCode) {
    whereConditions.push(`item_det_code = ${Number(filters.itemDetCode)}`);
  }
  if (filters.godownCode) {
    whereConditions.push(`godown_code = ${Number(filters.godownCode)}`);
  }

  const whereSql = whereConditions.join(" AND ");

  const totalRes: any = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*) AS totalCount, COUNT(DISTINCT branch_code) AS uniqueBranches FROM closing_stock WITH (NOLOCK) WHERE ${whereSql}`
  );
  const totalCount = Number(totalRes?.[0]?.totalCount || 0);
  const uniqueBranches = Number(totalRes?.[0]?.uniqueBranches || 0);

  const rows: any = await prisma.$queryRawUnsafe(`
    SELECT
      id,
      CONVERT(varchar(10), report_date, 120) AS report_date,
      branch_code,
      item_det_code,
      user_code,
      godown_code,
      godown_name,
      item_sp,
      item_bcp,
      cs_qty,
      cs_val_bcp,
      cs_val_sp,
      created_at,
      updated_at
    FROM closing_stock WITH (NOLOCK)
    WHERE ${whereSql}
    ORDER BY branch_code ASC, user_code ASC
    OFFSET ${skip} ROWS FETCH NEXT ${pageSize} ROWS ONLY
  `);

  return {
    page,
    pageSize,
    totalCount,
    uniqueBranches,
    totalPages: Math.ceil(totalCount / pageSize),
    data: rows,
  };
}

export interface MonthlyClosingStockExtractOptions {
  startMonthYear?: string; // YYYY-MM, defaults to 2024-04 (01-04-2024)
  endMonthYear?: string; // YYYY-MM, defaults to current month
  branchFrom?: number;
  branchTo?: number;
  branches?: number[];
  items?: number[];
  godowns?: number[];
  includeWarehouses?: boolean;
  finYear?: string;
  concurrency?: number;
  force?: boolean; // If true, re-syncs even already-completed past months
}

export interface MonthlyClosingMonthSummary {
  monthYear: string;
  reportDate: string;
  skipped: boolean;
  branchesWithStock: number;
  rowsSaved: number;
  totalQty: number;
  totalValBcp: number;
  totalValSp: number;
  durationMs: number;
}

/**
 * Extract Monthly Closing Stock from Logic ERP (from 2024-04 to current month)
 * and save into `monthly_closing_stock` in our Reporting DB.
 */
export async function syncMonthlyClosingStockToReportingDb(
  options: MonthlyClosingStockExtractOptions = {}
) {
  const overallStart = Date.now();
  console.log("============================================================");
  console.log("🚀 EXTRACTING MONTHLY CLOSING STOCK (2024-04 TO TILL NOW)");
  console.log("============================================================");

  await ensureAllTablesExist();

  const monthTargets = getMonthlyClosingDatesFromAprilToNow(
    options.startMonthYear,
    options.endMonthYear
  );
  console.log(
    `[MonthlyClosingStockSync] Target months (${monthTargets.length}): ${monthTargets
      .map((t) => `${t.monthYear} (${t.reportEndDate})`)
      .join(", ")}`
  );

  // Fetch branch list once from Logic ERP
  const branchList = await fetchTargetBranches(options);

  console.log(`[MonthlyClosingStockSync] Target branches: ${branchList.length}`);
  // Keep default concurrency at 2 to avoid overloading Logic ERP during heavy FY STK_Dtxn scans
  const concurrency = Math.min(6, Math.max(1, options.concurrency || 2));
  const MAX_MONTHLY_BRANCH_ATTEMPTS = 3;

  const monthSummaries: MonthlyClosingMonthSummary[] = [];
  let grandTotalRowsSaved = 0;
  let totalFailedBranches = 0;
  let abortedDueToConnection = false;

  for (const target of monthTargets) {
    if (abortedDueToConnection) {
      break;
    }
    const monthStart = Date.now();

    if (!options.force && !target.isCurrentMonth) {
      const done = await isScopeCompleted("monthly_closing_stock", target.monthYear);
      if (done) {
        const existingCountRes = await prisma.$queryRaw<Array<{ cnt: number }>>`
          SELECT COUNT(*) AS cnt FROM monthly_closing_stock WITH (NOLOCK) WHERE month_year = ${target.monthYear}
        `;
        const existingCnt = Number(existingCountRes?.[0]?.cnt || 0);
        if (existingCnt > 0) {
          console.log(
            `⏭️  [${target.monthYear}] Already synced (${existingCnt.toLocaleString()} rows). Skipping (pass force=true to re-sync).`
          );
          monthSummaries.push({
            monthYear: target.monthYear,
            reportDate: target.reportEndDate,
            skipped: true,
            branchesWithStock: 0,
            rowsSaved: existingCnt,
            totalQty: 0,
            totalValBcp: 0,
            totalValSp: 0,
            durationMs: Date.now() - monthStart,
          });
          continue;
        }
      }
    }

    console.log(`\n📅 [${target.monthYear}] Syncing Closing Stock as on ${target.reportEndDate}...`);
    await markCheckpointInProgress("monthly_closing_stock", target.monthYear);

    // Resolve the Logic ERP Financial Year table suffix for this specific month
    const [mYearStr, mMonthStr] = target.monthYear.split("-");
    const mYear = Number(mYearStr);
    const mMonth = Number(mMonthStr);
    const fyStart = mMonth >= 4 ? mYear : mYear - 1;
    const expectedFy = options.finYear || `${fyStart}${fyStart + 1}`;
    const { activeSuffix } = await detectLogicFinYearSuffix(expectedFy);
    const monthFySuffix = activeSuffix || expectedFy;
    console.log(`[MonthlyClosingStockSync] [${target.monthYear}] Using Financial Year table: STK_Dtxn${monthFySuffix}`);

    let currentIndex = 0;
    let processedBranchCount = 0;
    let monthRowsSaved = 0;
    let branchesWithStock = 0;
    let failedBranchCount = 0;
    let consecutiveFailures = 0;
    let totalQty = 0;
    let totalValBcp = 0;
    let totalValSp = 0;

    recordStageHeartbeat("monthly_closing_stock", {
      scopeKey: target.monthYear,
      totalBranches: branchList.length,
      processedBranches: 0,
      rowsSaved: grandTotalRowsSaved,
      status: "RUNNING",
    });

    const processBranch = async (b: { code: number; name: string }, index: number) => {
      if (abortedDueToConnection) return;

      const query = buildClosingStockQuery(
        {
          reportEndDate: target.reportEndDate,
          nextDay: target.nextDay,
          branchCodes: [b.code],
          items: options.items,
          godowns: options.godowns,
          includeWarehouses: options.includeWarehouses,
        },
        monthFySuffix
      );

      for (let attempt = 1; attempt <= MAX_MONTHLY_BRANCH_ATTEMPTS; attempt++) {
        if (abortedDueToConnection) return;

        recordStageHeartbeat("monthly_closing_stock", {
          status: attempt > 1 ? "RETRYING" : "RUNNING",
          scopeKey: target.monthYear,
          currentBranchCode: b.code,
          currentBranchName: b.name,
          processedBranches: processedBranchCount,
          totalBranches: branchList.length,
          rowsSaved: grandTotalRowsSaved + monthRowsSaved,
          attempt,
        });

        try {
          const res = await logicDb.query<RawClosingStockRow>(query, {}, { timeoutMs: 600000 });
          const rows = res.rows || [];
          consecutiveFailures = 0;

          if (rows.length > 0) {
            let deleteWhere = `month_year = '${target.monthYear}' AND branch_code = ${b.code}`;
            if (options.items && options.items.length > 0) {
              deleteWhere += ` AND item_det_code IN (${options.items.join(",")})`;
            }

            await saveClosingStockBranchRows({
              table: "monthly_closing_stock",
              mutex: monthlyClosingStockWriteMutex,
              deleteWhere,
              rows,
              fallbackBranchCode: b.code,
              defaultReportDate: target.reportEndDate,
              monthYear: target.monthYear,
              label: `[MonthlyClosingStockSync] (${target.monthYear}) branch ${b.code}`,
            });

            // Accumulate metrics only after DB write succeeds so retries never double-count
            branchesWithStock++;
            for (const r of rows) {
              totalQty += toFiniteNumber(r.CS_Qty);
              totalValBcp += toFiniteNumber(r.CS_Val_BCP);
              totalValSp += toFiniteNumber(r.CS_Val_SP);
            }
            monthRowsSaved += rows.length;
            console.log(
              `  [${target.monthYear}] [${index + 1}/${branchList.length}] Branch ${b.code} -> ${rows.length.toLocaleString()} rows saved`
            );
          }

          processedBranchCount++;
          recordStageHeartbeat("monthly_closing_stock", {
            status: "RUNNING",
            scopeKey: target.monthYear,
            processedBranches: processedBranchCount,
            rowsSaved: grandTotalRowsSaved + monthRowsSaved,
            lastError: null,
          });
          if (attempt > 1) {
            await recordBranchSyncStatus({
              syncKey: "monthly_closing_stock",
              scopeKey: target.monthYear,
              branchCode: b.code,
              branchName: b.name,
              status: "SYNCED",
              attemptCount: attempt,
              rowsSaved: rows.length,
            });
          }
          return;
        } catch (err: any) {
          const sqlErrNum = Number(err?.number ?? err?.cause?.number ?? NaN);
          const isPermanentSqlError = NON_RETRYABLE_SQL_NUMBERS.has(sqlErrNum);
          const errMsg = err?.message || String(err);

          if (isPermanentSqlError || attempt >= MAX_MONTHLY_BRANCH_ATTEMPTS) {
            failedBranchCount++;
            consecutiveFailures++;
            await recordBranchSyncStatus({
              syncKey: "monthly_closing_stock",
              scopeKey: target.monthYear,
              branchCode: b.code,
              branchName: b.name,
              status: "FAILED",
              attemptCount: attempt,
              errorMessage: errMsg,
            });
            console.error(
              `[MonthlyClosingStockSync] ⚠️ Error (${target.monthYear}) branch ${b.code} after ${attempt} attempt(s):`,
              errMsg
            );
            if (consecutiveFailures >= 15 && !abortedDueToConnection) {
              abortedDueToConnection = true;
              console.error(
                `[MonthlyClosingStockSync] 🛑 Aborting remaining branches/months after ${consecutiveFailures} consecutive failures.`
              );
            }
            return;
          }

          await recordBranchSyncStatus({
            syncKey: "monthly_closing_stock",
            scopeKey: target.monthYear,
            branchCode: b.code,
            branchName: b.name,
            status: "RETRYING",
            attemptCount: attempt,
            errorMessage: errMsg,
          });
          const delayMs = 3000 * attempt;
          console.warn(
            `[MonthlyClosingStockSync] ⚠️ (${target.monthYear}) branch ${b.code} failed on attempt ${attempt}: ${errMsg}. Retrying in ${delayMs}ms...`
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    };

    const workers = Array.from({ length: concurrency }, async () => {
      while (currentIndex < branchList.length && !abortedDueToConnection) {
        const idx = currentIndex++;
        await processBranch(branchList[idx], idx);
      }
    });

    await Promise.all(workers);
    totalFailedBranches += failedBranchCount;

    if (failedBranchCount === 0 && !abortedDueToConnection) {
      await prisma.$executeRaw`
        UPDATE sync_branch_status
        SET status = 'SYNCED',
            last_error = NULL,
            resolved_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE sync_key = 'monthly_closing_stock'
          AND scope_key = ${target.monthYear}
          AND status <> 'SYNCED'
      `.catch(() => {});
      await markCheckpointCompleted("monthly_closing_stock", target.monthYear, monthRowsSaved);
    } else {
      await markCheckpointFailed(
        "monthly_closing_stock",
        target.monthYear,
        abortedDueToConnection
          ? `Aborted after ${consecutiveFailures} consecutive failures (${failedBranchCount} branch(es) failed)`
          : `${failedBranchCount} branch(es) failed during monthly closing stock sync`
      );
    }

    grandTotalRowsSaved += monthRowsSaved;
    const monthDurationMs = Date.now() - monthStart;
    if (failedBranchCount === 0) {
      console.log(
        `✅ [${target.monthYear}] Completed in ${(monthDurationMs / 1000).toFixed(1)}s: ${monthRowsSaved.toLocaleString()} rows saved across ${branchesWithStock} branches.`
      );
    } else {
      console.warn(
        `⚠️ [${target.monthYear}] Partial/Failed in ${(monthDurationMs / 1000).toFixed(1)}s: ${monthRowsSaved.toLocaleString()} rows saved, ${failedBranchCount} branch(es) failed.`
      );
    }

    monthSummaries.push({
      monthYear: target.monthYear,
      reportDate: target.reportEndDate,
      skipped: false,
      branchesWithStock,
      rowsSaved: monthRowsSaved,
      totalQty: Math.round(totalQty * 100) / 100,
      totalValBcp: Math.round(totalValBcp * 100) / 100,
      totalValSp: Math.round(totalValSp * 100) / 100,
      durationMs: monthDurationMs,
    });
  }

  const totalDurationMs = Date.now() - overallStart;
  const hasFailures = totalFailedBranches > 0 || abortedDueToConnection;
  const message = hasFailures
    ? `Monthly closing stock sync stopped/incomplete: ${grandTotalRowsSaved.toLocaleString()} rows saved, ${totalFailedBranches} branch failure(s) (${monthTargets[0]?.monthYear} to ${monthTargets[monthTargets.length - 1]?.monthYear}) in ${(totalDurationMs / 1000).toFixed(1)}s.`
    : `Synced ${grandTotalRowsSaved.toLocaleString()} monthly closing stock records across ${monthTargets.length} month(s) (${monthTargets[0]?.monthYear} to ${monthTargets[monthTargets.length - 1]?.monthYear}) in ${(totalDurationMs / 1000).toFixed(1)}s.`;

  try {
    await prisma.syncLog.create({
      data: {
        syncType: hasFailures ? "ERROR_MONTHLY_CLOSING_STOCK" : "SUCCESS_MONTHLY_CLOSING_STOCK",
        message,
      },
    });
  } catch (err: any) {
    console.warn("[MonthlyClosingStockSync] Notice writing to sync_logs:", err?.message);
  }

  return {
    success: !hasFailures,
    message,
    monthsProcessed: monthSummaries.length,
    totalRowsSaved: grandTotalRowsSaved,
    totalFailedBranches,
    durationMs: totalDurationMs,
    monthSummaries,
  };
}
