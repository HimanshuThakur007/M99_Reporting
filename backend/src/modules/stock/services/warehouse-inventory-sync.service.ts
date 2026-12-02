import { externalDb } from "../../../database/external";
import prisma from "../../../database/prisma";
import { ensureAllTablesExist } from "../../../database/init";
import {
  markCheckpointInProgress,
  markCheckpointCompleted,
  markCheckpointFailed,
} from "../../sync/services/sync-checkpoint.service";
import {
  createAsyncMutex,
  withDbRetry,
  buildSqlInsertBatches,
} from "../../../utils/syncDbHelpers";

const warehouseWriteMutex = createAsyncMutex();

export interface WarehouseInventorySyncOptions {
  closingDate?: string; // YYYY-MM-DD, defaults to yesterday
  retentionDays?: number; // Rolling retention in days, default 90 days
  branchCodes?: number[]; // Specific branches (defaults to all)
  limit?: number; // Optional row limit per query
  skipCleanup?: boolean; // Skip cleanup to avoid repeated executions in bulk/loop
}

let tablesEnsured = false;

export interface RawWarehouseInventoryRow {
  Closing_Inventory_Date: Date | string;
  Branch_Code: number;
  Godown_Code: number;
  Item_Det_Code: number;
  Item_Code: string;
  Lot_Count: number;
  Lots_Not_In_Lot_Mst: number;

  WH_Closing_Stk_Qty: number;
  Non_Bin_Reserve_Qty: number;
  Non_Bin_Assigned_Qty: number;
  Bin_Stock: number;
  Balance_Non_Bin_Stock: number;
  BIN_Reserve_Qty: number;
  BIN_Assigned_Qty: number;
  Balance_Bin_Stock: number;

  WH_Closing_Stk_Val_BCP: number;
  Non_Bin_Reserve_Val_BCP: number;
  Non_Bin_Assigned_Val_BCP: number;
  Bin_Stock_Val_BCP: number;
  Balance_Non_Bin_Val_BCP: number;
  BIN_Reserve_Val_BCP: number;
  BIN_Assigned_Val_BCP: number;
  Balance_Bin_Val_BCP: number;

  WH_Closing_Stk_Val_CP: number;
  Non_Bin_Reserve_Val_CP: number;
  Non_Bin_Assigned_Val_CP: number;
  Bin_Stock_Val_CP: number;
  Balance_Non_Bin_Val_CP: number;
  BIN_Reserve_Val_CP: number;
  BIN_Assigned_Val_CP: number;
  Balance_Bin_Val_CP: number;

  WH_Closing_Stk_Val_SP: number;
  Non_Bin_Reserve_Val_SP: number;
  Non_Bin_Assigned_Val_SP: number;
  Bin_Stock_Val_SP: number;
  Balance_Non_Bin_Val_SP: number;
  BIN_Reserve_Val_SP: number;
  BIN_Assigned_Val_SP: number;
  Balance_Bin_Val_SP: number;
}

export interface SyncWarehouseInventoryResult {
  success: boolean;
  message: string;
  closingDate: string;
  rowsExtracted: number;
  rowsSaved: number;
  durationMs: number;
  summary: {
    totalWhClosingQty: number;
    totalBinStock: number;
    totalBalanceBinStock: number;
    totalValBcp: number;
    totalValCp: number;
    totalValSp: number;
    uniqueBranches: number;
    uniqueItems: number;
  };
}

/**
 * Format a Date object to YYYY-MM-DD
 */
function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Escape single quotes for SQL Server literal
 */
function escapeSql(str: string): string {
  return str.replace(/'/g, "''");
}

/**
 * Clean numeric values ensuring finite floats
 */
function cleanNum(val: any): number {
  if (val == null) return 0;
  const num = Number(val);
  return isNaN(num) || !isFinite(num) ? 0 : Number(num.toFixed(4));
}

/**
 * Build the Warehouse Inventory extraction query
 */
export function buildWarehouseInventoryQuery(
  closingDate: string,
  options: {
    branchCodes?: number[];
    limit?: number;
  } = {}
): string {
  const topClause = options.limit && options.limit > 0 ? `TOP ${options.limit}` : "";
  let branchFilter = "";
  if (options.branchCodes && options.branchCodes.length > 0) {
    branchFilter = `AND D.Branch_Code IN (${options.branchCodes.join(",")})`;
  }

  return `
    SELECT ${topClause}
          D.Closing_Inventory_Date
        , D.Branch_Code
        , ISNULL(LM.godown_code, 0)                                AS Godown_Code
        , ISNULL(LM.item_det_code, 0)                              AS Item_Det_Code
        , MAX(D.Item_Code)                                         AS Item_Code
        , COUNT(*)                                                 AS Lot_Count
        , SUM(CASE WHEN LM.lot_code IS NULL THEN 1 ELSE 0 END)     AS Lots_Not_In_Lot_Mst

        -- ===== Quantities =====
        , SUM(D.WH_Closing_Stk_Qty)                                AS WH_Closing_Stk_Qty
        , SUM(D.Non_Bin_Reserve_Qty)                               AS Non_Bin_Reserve_Qty
        , SUM(D.Non_Bin_Assigned_Qty)                              AS Non_Bin_Assigned_Qty
        , SUM(D.Bin_Stock)                                         AS Bin_Stock
        , SUM(D.Balance_Non_Bin_Stock)                             AS Balance_Non_Bin_Stock
        , SUM(D.BIN_Reserve_Qty)                                   AS BIN_Reserve_Qty
        , SUM(D.BIN_Assigned_Qty)                                  AS BIN_Assigned_Qty
        , SUM(D.Balance_Bin_Stock)                                 AS Balance_Bin_Stock

        -- ===== Values @ BCP (Sp_Rate1) =====
        , SUM(D.WH_Closing_Stk_Qty    * LM.sp_rate1)               AS WH_Closing_Stk_Val_BCP
        , SUM(D.Non_Bin_Reserve_Qty   * LM.sp_rate1)               AS Non_Bin_Reserve_Val_BCP
        , SUM(D.Non_Bin_Assigned_Qty  * LM.sp_rate1)               AS Non_Bin_Assigned_Val_BCP
        , SUM(D.Bin_Stock             * LM.sp_rate1)               AS Bin_Stock_Val_BCP
        , SUM(D.Balance_Non_Bin_Stock * LM.sp_rate1)               AS Balance_Non_Bin_Val_BCP
        , SUM(D.BIN_Reserve_Qty       * LM.sp_rate1)               AS BIN_Reserve_Val_BCP
        , SUM(D.BIN_Assigned_Qty      * LM.sp_rate1)               AS BIN_Assigned_Val_BCP
        , SUM(D.Balance_Bin_Stock     * LM.sp_rate1)               AS Balance_Bin_Val_BCP

        -- ===== Values @ CP (Sp_Rate2) =====
        , SUM(D.WH_Closing_Stk_Qty    * LM.sp_rate2)               AS WH_Closing_Stk_Val_CP
        , SUM(D.Non_Bin_Reserve_Qty   * LM.sp_rate2)               AS Non_Bin_Reserve_Val_CP
        , SUM(D.Non_Bin_Assigned_Qty  * LM.sp_rate2)               AS Non_Bin_Assigned_Val_CP
        , SUM(D.Bin_Stock             * LM.sp_rate2)               AS Bin_Stock_Val_CP
        , SUM(D.Balance_Non_Bin_Stock * LM.sp_rate2)               AS Balance_Non_Bin_Val_CP
        , SUM(D.BIN_Reserve_Qty       * LM.sp_rate2)               AS BIN_Reserve_Val_CP
        , SUM(D.BIN_Assigned_Qty      * LM.sp_rate2)               AS BIN_Assigned_Val_CP
        , SUM(D.Balance_Bin_Stock     * LM.sp_rate2)               AS Balance_Bin_Val_CP

        -- ===== Values @ SP (Lot_Mst.Mrp) =====
        , SUM(D.WH_Closing_Stk_Qty    * LM.mrp)                    AS WH_Closing_Stk_Val_SP
        , SUM(D.Non_Bin_Reserve_Qty   * LM.mrp)                    AS Non_Bin_Reserve_Val_SP
        , SUM(D.Non_Bin_Assigned_Qty  * LM.mrp)                    AS Non_Bin_Assigned_Val_SP
        , SUM(D.Bin_Stock             * LM.mrp)                    AS Bin_Stock_Val_SP
        , SUM(D.Balance_Non_Bin_Stock * LM.mrp)                    AS Balance_Non_Bin_Val_SP
        , SUM(D.BIN_Reserve_Qty       * LM.mrp)                    AS BIN_Reserve_Val_SP
        , SUM(D.BIN_Assigned_Qty      * LM.mrp)                    AS BIN_Assigned_Val_SP
        , SUM(D.Balance_Bin_Stock     * LM.mrp)                    AS Balance_Bin_Val_SP

    FROM dbo.DailyWarehouseInventory AS D WITH (NOLOCK)
    LEFT JOIN LOGICDBS99.dbo.Lot_Mst AS LM WITH (NOLOCK)
           ON LM.lot_code = D.lot_code
    WHERE D.Closing_Inventory_Date = '${escapeSql(closingDate)}'
      ${branchFilter}
    GROUP BY
          D.Closing_Inventory_Date
        , D.Branch_Code
        , LM.godown_code
        , ISNULL(LM.item_det_code, 0)
        , CASE WHEN LM.item_det_code IS NULL THEN D.Item_Code END
    ORDER BY D.Branch_Code, Godown_Code, Item_Code
    OPTION (RECOMPILE);
  `;
}

/**
 * Remove warehouse inventory data older than retentionDays (default 90 days).
 */
export async function cleanupOldWarehouseInventory(retentionDays: number = 90): Promise<number> {
  let totalDeleted = 0;
  let batchDeleted = 0;

  do {
    const res = await warehouseWriteMutex.runExclusive(() =>
      withDbRetry(
        () =>
          prisma.$executeRawUnsafe(`
            DELETE TOP (5000)
            FROM daily_warehouse_inventory
            WHERE closing_date < DATEADD(day, -${retentionDays}, CAST(GETDATE() AS DATE))
          `),
        "[WarehouseInventorySync] cleanupOldWarehouseInventory"
      )
    );
    batchDeleted = Number(res) || 0;
    totalDeleted += batchDeleted;
  } while (batchDeleted >= 5000);

  if (totalDeleted > 0) {
    console.log(`[WarehouseInventorySync] 🧹 Cleaned up ${totalDeleted.toLocaleString()} warehouse records older than ${retentionDays} days.`);
  }

  return totalDeleted;
}

/**
 * Sync warehouse inventory data from M99_Master + LOGICDBS99 into internal DB reporting_db.
 */
export async function syncWarehouseInventoryToReportingDb(
  options: WarehouseInventorySyncOptions = {}
): Promise<SyncWarehouseInventoryResult> {
  const startTime = Date.now();
  if (!tablesEnsured) {
    await ensureAllTablesExist();
    tablesEnsured = true;
  }

  // 1. Determine target closing date (default: yesterday)
  let targetDateStr: string;
  if (options.closingDate) {
    targetDateStr = options.closingDate;
  } else {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    targetDateStr = formatDate(yesterday);
  }

  const retentionDays = options.retentionDays ?? 90;
  console.log(`[WarehouseInventorySync] 🚀 Starting sync for Closing Date: ${targetDateStr}...`);
  await markCheckpointInProgress("warehouse_inventory", targetDateStr);

  try {
  // 2. Query external database M99_Master
  const m99 = externalDb.database("M99_Master");
  const query = buildWarehouseInventoryQuery(targetDateStr, {
    branchCodes: options.branchCodes,
    limit: options.limit,
  });

  const extractStart = Date.now();
  const queryRes = await m99.query(query);
  const rows: RawWarehouseInventoryRow[] = (queryRes.recordset || queryRes.rows || []) as any[];
  const extractDuration = Date.now() - extractStart;

  console.log(`[WarehouseInventorySync] 📥 Extracted ${rows.length.toLocaleString()} rows in ${extractDuration}ms.`);

  if (rows.length === 0) {
    await markCheckpointCompleted("warehouse_inventory", targetDateStr, 0);
    return {
      success: true,
      message: `No warehouse inventory records found in external DB for date ${targetDateStr}`,
      closingDate: targetDateStr,
      rowsExtracted: 0,
      rowsSaved: 0,
      durationMs: Date.now() - startTime,
      summary: {
        totalWhClosingQty: 0,
        totalBinStock: 0,
        totalBalanceBinStock: 0,
        totalValBcp: 0,
        totalValCp: 0,
        totalValSp: 0,
        uniqueBranches: 0,
        uniqueItems: 0,
      },
    };
  }

  // 3. Prepare delete statement to run inside the same atomic transaction
  let deleteFilter = `closing_date = '${escapeSql(targetDateStr)}'`;
  if (options.branchCodes && options.branchCodes.length > 0) {
    deleteFilter += ` AND branch_code IN (${options.branchCodes.join(",")})`;
  }

  // 4. Batch insert into reporting DB in chunks of 1000 rows (5 statements/round-trip) inside an atomic transaction
  const rowsSaved = rows.length;

  let totalWhClosingQty = 0;
  let totalBinStock = 0;
  let totalBalanceBinStock = 0;
  let totalValBcp = 0;
  let totalValCp = 0;
  let totalValSp = 0;
  const uniqueBranches = new Set<number>();
  const uniqueItems = new Set<string>();

  const insertBatches = buildSqlInsertBatches({
    table: "daily_warehouse_inventory",
    columns: [
      "closing_date",
      "branch_code",
      "godown_code",
      "item_det_code",
      "item_code",
      "lot_count",
      "lots_not_in_lot_mst",
      "wh_closing_stk_qty",
      "non_bin_reserve_qty",
      "non_bin_assigned_qty",
      "bin_stock",
      "balance_non_bin_stock",
      "bin_reserve_qty",
      "bin_assigned_qty",
      "balance_bin_stock",
      "wh_closing_stk_val_bcp",
      "non_bin_reserve_val_bcp",
      "non_bin_assigned_val_bcp",
      "bin_stock_val_bcp",
      "balance_non_bin_val_bcp",
      "bin_reserve_val_bcp",
      "bin_assigned_val_bcp",
      "balance_bin_val_bcp",
      "wh_closing_stk_val_cp",
      "non_bin_reserve_val_cp",
      "non_bin_assigned_val_cp",
      "bin_stock_val_cp",
      "balance_non_bin_val_cp",
      "bin_reserve_val_cp",
      "bin_assigned_val_cp",
      "balance_bin_val_cp",
      "wh_closing_stk_val_sp",
      "non_bin_reserve_val_sp",
      "non_bin_assigned_val_sp",
      "bin_stock_val_sp",
      "balance_non_bin_val_sp",
      "bin_reserve_val_sp",
      "bin_assigned_val_sp",
      "balance_bin_val_sp",
      "created_at",
      "updated_at",
    ],
    rows,
    formatRow: (r) => {
      const branchCode = Number(r.Branch_Code || 0);
      const godownCode = Number(r.Godown_Code || 0);
      const itemDetCode = Number(r.Item_Det_Code || 0);
      const itemCode = r.Item_Code ? `'${escapeSql(String(r.Item_Code).trim())}'` : "NULL";
      const lotCount = cleanNum(r.Lot_Count);
      const lotsNotInLotMst = cleanNum(r.Lots_Not_In_Lot_Mst);

      const whClosingQty = cleanNum(r.WH_Closing_Stk_Qty);
      const nonBinReserveQty = cleanNum(r.Non_Bin_Reserve_Qty);
      const nonBinAssignedQty = cleanNum(r.Non_Bin_Assigned_Qty);
      const binStock = cleanNum(r.Bin_Stock);
      const balanceNonBinStock = cleanNum(r.Balance_Non_Bin_Stock);
      const binReserveQty = cleanNum(r.BIN_Reserve_Qty);
      const binAssignedQty = cleanNum(r.BIN_Assigned_Qty);
      const balanceBinStock = cleanNum(r.Balance_Bin_Stock);

      const whValBcp = cleanNum(r.WH_Closing_Stk_Val_BCP);
      const nonBinReserveValBcp = cleanNum(r.Non_Bin_Reserve_Val_BCP);
      const nonBinAssignedValBcp = cleanNum(r.Non_Bin_Assigned_Val_BCP);
      const binStockValBcp = cleanNum(r.Bin_Stock_Val_BCP);
      const balanceNonBinValBcp = cleanNum(r.Balance_Non_Bin_Val_BCP);
      const binReserveValBcp = cleanNum(r.BIN_Reserve_Val_BCP);
      const binAssignedValBcp = cleanNum(r.BIN_Assigned_Val_BCP);
      const balanceBinValBcp = cleanNum(r.Balance_Bin_Val_BCP);

      const whValCp = cleanNum(r.WH_Closing_Stk_Val_CP);
      const nonBinReserveValCp = cleanNum(r.Non_Bin_Reserve_Val_CP);
      const nonBinAssignedValCp = cleanNum(r.Non_Bin_Assigned_Val_CP);
      const binStockValCp = cleanNum(r.Bin_Stock_Val_CP);
      const balanceNonBinValCp = cleanNum(r.Balance_Non_Bin_Val_CP);
      const binReserveValCp = cleanNum(r.BIN_Reserve_Val_CP);
      const binAssignedValCp = cleanNum(r.BIN_Assigned_Val_CP);
      const balanceBinValCp = cleanNum(r.Balance_Bin_Val_CP);

      const whValSp = cleanNum(r.WH_Closing_Stk_Val_SP);
      const nonBinReserveValSp = cleanNum(r.Non_Bin_Reserve_Val_SP);
      const nonBinAssignedValSp = cleanNum(r.Non_Bin_Assigned_Val_SP);
      const binStockValSp = cleanNum(r.Bin_Stock_Val_SP);
      const balanceNonBinValSp = cleanNum(r.Balance_Non_Bin_Val_SP);
      const binReserveValSp = cleanNum(r.BIN_Reserve_Val_SP);
      const binAssignedValSp = cleanNum(r.BIN_Assigned_Val_SP);
      const balanceBinValSp = cleanNum(r.Balance_Bin_Val_SP);

      totalWhClosingQty += whClosingQty;
      totalBinStock += binStock;
      totalBalanceBinStock += balanceBinStock;
      totalValBcp += whValBcp;
      totalValCp += whValCp;
      totalValSp += whValSp;
      uniqueBranches.add(branchCode);
      if (r.Item_Code) uniqueItems.add(String(r.Item_Code).trim());

      return `(
        '${escapeSql(targetDateStr)}',
        ${branchCode},
        ${godownCode},
        ${itemDetCode},
        ${itemCode},
        ${lotCount},
        ${lotsNotInLotMst},
        ${whClosingQty},
        ${nonBinReserveQty},
        ${nonBinAssignedQty},
        ${binStock},
        ${balanceNonBinStock},
        ${binReserveQty},
        ${binAssignedQty},
        ${balanceBinStock},
        ${whValBcp},
        ${nonBinReserveValBcp},
        ${nonBinAssignedValBcp},
        ${binStockValBcp},
        ${balanceNonBinValBcp},
        ${binReserveValBcp},
        ${binAssignedValBcp},
        ${balanceBinValBcp},
        ${whValCp},
        ${nonBinReserveValCp},
        ${nonBinAssignedValCp},
        ${binStockValCp},
        ${balanceNonBinValCp},
        ${binReserveValCp},
        ${binAssignedValCp},
        ${balanceBinValCp},
        ${whValSp},
        ${nonBinReserveValSp},
        ${nonBinAssignedValSp},
        ${binStockValSp},
        ${balanceNonBinValSp},
        ${binReserveValSp},
        ${binAssignedValSp},
        ${balanceBinValSp},
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )`;
    },
  });

  if (insertBatches.length > 0) {
    await warehouseWriteMutex.runExclusive(() =>
      withDbRetry(
        () =>
          prisma.$transaction(
            async (tx) => {
              await tx.$executeRawUnsafe(`
                DECLARE @deleted INT = 1;
                WHILE @deleted > 0
                BEGIN
                  DELETE TOP (10000) FROM daily_warehouse_inventory WHERE ${deleteFilter};
                  SET @deleted = @@ROWCOUNT;
                END
              `);

              for (const batchSql of insertBatches) {
                await tx.$executeRawUnsafe(batchSql);
              }
            },
            { timeout: 600000, maxWait: 60000 }
          ),
        `[WarehouseInventorySync] ${targetDateStr}`
      )
    );
  }

  await markCheckpointCompleted("warehouse_inventory", targetDateStr, rowsSaved);

  // 5. Cleanup rolling retention older than retentionDays
  if (!options.skipCleanup) {
    await cleanupOldWarehouseInventory(retentionDays).catch((err) => {
      console.warn(`[WarehouseInventorySync] Retention cleanup warning: ${err?.message}`);
    });
  }

  const totalDuration = Date.now() - startTime;
  console.log(`[WarehouseInventorySync] ✅ Successfully saved ${rowsSaved.toLocaleString()} rows for ${targetDateStr} in ${totalDuration}ms.`);

  return {
    success: true,
    message: `Successfully synced ${rowsSaved.toLocaleString()} warehouse inventory rows for date ${targetDateStr}`,
    closingDate: targetDateStr,
    rowsExtracted: rows.length,
    rowsSaved,
    durationMs: totalDuration,
    summary: {
      totalWhClosingQty: Number(totalWhClosingQty.toFixed(2)),
      totalBinStock: Number(totalBinStock.toFixed(2)),
      totalBalanceBinStock: Number(totalBalanceBinStock.toFixed(2)),
      totalValBcp: Number(totalValBcp.toFixed(2)),
      totalValCp: Number(totalValCp.toFixed(2)),
      totalValSp: Number(totalValSp.toFixed(2)),
      uniqueBranches: uniqueBranches.size,
      uniqueItems: uniqueItems.size,
    },
  };
  } catch (err: any) {
    await markCheckpointFailed("warehouse_inventory", targetDateStr, err?.message || "Warehouse inventory sync failed");
    throw err;
  }
}

/**
 * Identify missing warehouse inventory dates between startDate and endDate
 */
export async function getMissingWarehouseInventoryDates(
  startDate: string,
  endDate: string
): Promise<string[]> {
  const m99 = externalDb.database("M99_Master");

  const extRes = await m99.query(`
    SELECT DISTINCT CONVERT(varchar(10), Closing_Inventory_Date, 120) AS dateStr
    FROM dbo.DailyWarehouseInventory WITH (NOLOCK)
    WHERE Closing_Inventory_Date >= '${escapeSql(startDate)}'
      AND Closing_Inventory_Date <= '${escapeSql(endDate)}'
    ORDER BY dateStr ASC
  `);

  const externalDates: string[] = (extRes.rows || []).map((r: any) => String(r.dateStr));

  const intRes = await prisma.$queryRawUnsafe<any[]>(`
    SELECT DISTINCT CONVERT(varchar(10), closing_date, 120) AS dateStr
    FROM daily_warehouse_inventory WITH (NOLOCK)
    WHERE closing_date >= '${escapeSql(startDate)}'
      AND closing_date <= '${escapeSql(endDate)}'
  `);

  const internalDates = new Set(intRes.map((r) => String(r.dateStr)));
  return externalDates.filter((d) => !internalDates.has(d));
}

/**
 * Backfill warehouse inventory across a date range
 */
export async function backfillWarehouseInventory(
  startDate: string,
  endDate: string,
  retentionDays: number = 90
): Promise<{
  datesProcessed: string[];
  totalRowsSaved: number;
  totalDurationMs: number;
}> {
  const t0 = Date.now();
  const missingDates = await getMissingWarehouseInventoryDates(startDate, endDate);
  console.log(`[WarehouseInventorySync] 📅 Found ${missingDates.length} missing dates between ${startDate} and ${endDate}.`);

  let totalRows = 0;
  for (let i = 0; i < missingDates.length; i++) {
    const dateStr = missingDates[i];
    console.log(`[WarehouseInventorySync] [${i + 1}/${missingDates.length}] Syncing date ${dateStr}...`);
    const res = await syncWarehouseInventoryToReportingDb({
      closingDate: dateStr,
      skipCleanup: true,
      retentionDays,
    });
    totalRows += res.rowsSaved;
  }

  // Cleanup once after all dates are synced
  await cleanupOldWarehouseInventory(retentionDays);

  return {
    datesProcessed: missingDates,
    totalRowsSaved: totalRows,
    totalDurationMs: Date.now() - t0,
  };
}

/**
 * Query warehouse inventory data from the internal reporting database
 */
export async function getWarehouseInventoryFromReportingDb(filters: {
  closingDate?: string;
  branchCode?: number;
  itemCode?: string;
  itemDetCode?: number;
  godownCode?: number;
  page?: number;
  pageSize?: number;
}): Promise<{
  rows: any[];
  totalRecords: number;
  page: number;
  pageSize: number;
  summary: {
    totalWhClosingQty: number;
    totalBinStock: number;
    totalBalanceBinStock: number;
    totalValBcp: number;
    totalValCp: number;
    totalValSp: number;
  };
}> {
  const page = Math.max(Number(filters.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(filters.pageSize) || 100, 1), 1000);
  const offset = (page - 1) * pageSize;

  const whereParts: string[] = [];
  if (filters.closingDate) {
    whereParts.push(`w.closing_date = '${escapeSql(filters.closingDate)}'`);
  }
  if (filters.branchCode) {
    whereParts.push(`w.branch_code = ${filters.branchCode}`);
  }
  if (filters.itemCode) {
    whereParts.push(`w.item_code = '${escapeSql(filters.itemCode)}'`);
  }
  if (filters.itemDetCode != null) {
    whereParts.push(`w.item_det_code = ${filters.itemDetCode}`);
  }
  if (filters.godownCode != null) {
    whereParts.push(`w.godown_code = ${filters.godownCode}`);
  }

  const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : "";

  const [countRes, rowsRes] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(`
      SELECT 
        COUNT(*) AS totalRecords,
        SUM(wh_closing_stk_qty) AS totalWhClosingQty,
        SUM(bin_stock) AS totalBinStock,
        SUM(balance_bin_stock) AS totalBalanceBinStock,
        SUM(wh_closing_stk_val_bcp) AS totalValBcp,
        SUM(wh_closing_stk_val_cp) AS totalValCp,
        SUM(wh_closing_stk_val_sp) AS totalValSp
      FROM daily_warehouse_inventory w WITH (NOLOCK)
      ${whereSql}
    `),
    prisma.$queryRawUnsafe<any[]>(`
      SELECT 
        w.*,
        ISNULL(i.item_name, w.item_code) AS product_name,
        ISNULL(i.department, 'GENERAL') AS department,
        ISNULL(i.category, 'GENERAL') AS category,
        ISNULL(i.sub_category, 'GENERAL') AS sub_category,
        ISNULL(b.branch_name, CONCAT('Branch ', w.branch_code)) AS branch_name
      FROM daily_warehouse_inventory w WITH (NOLOCK)
      LEFT JOIN items i WITH (NOLOCK) ON i.item_code = w.item_code
      LEFT JOIN branch_master b WITH (NOLOCK) ON b.branch_code = w.branch_code
      ${whereSql}
      ORDER BY w.branch_code ASC, w.godown_code ASC, w.item_code ASC
      OFFSET ${offset} ROWS
      FETCH NEXT ${pageSize} ROWS ONLY
    `),
  ]);

  const summary = countRes[0] || {};

  return {
    rows: rowsRes,
    totalRecords: Number(summary.totalRecords || 0),
    page,
    pageSize,
    summary: {
      totalWhClosingQty: Number(summary.totalWhClosingQty || 0),
      totalBinStock: Number(summary.totalBinStock || 0),
      totalBalanceBinStock: Number(summary.totalBalanceBinStock || 0),
      totalValBcp: Number(summary.totalValBcp || 0),
      totalValCp: Number(summary.totalValCp || 0),
      totalValSp: Number(summary.totalValSp || 0),
    },
  };
}
