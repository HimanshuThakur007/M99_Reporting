import prisma from "../../../database/prisma";
import { syncBranchesData, syncItemsData, syncSchemesData, insertSyncLog } from "./sync.service";
import { syncStockFromFtp } from "../../stock/services/stock.service";
import {
  syncAndSaveStoreAchievementsToDb,
  getCurrentMonthYearStr,
} from "../../report/services/logic-achievement.service";
import {
  syncDayWiseStoreSalesFromLogicDb,
  cleanupOldDayWiseStoreSales,
} from "../../report/services/day-wise-store-sale.service";
import {
  syncAggSaleMonthToInternalDb,
  getExpectedFinYearMonthsFrom2024ToNow,
} from "../../agg-sale-month/services/agg-sale-month-sync.service";
import { syncAggSaleDayToInternalDb } from "../../agg-sale-day/services/agg-sale-day-sync.service";
import {
  syncClosingStockToReportingDb,
  syncMonthlyClosingStockToReportingDb,
} from "../../stock/services/stock-closing-sync.service";
import { syncWarehouseInventoryToReportingDb } from "../../stock/services/warehouse-inventory-sync.service";
import { refreshMonthlyDcsiAsonSummary } from "../../report/services/monthly-dcsi-ason.service";
import { syncOracleItemMasterToDb } from "../../oracle-item-master/services/oracle-item-master-sync.service";
import {
  tryAcquireSyncLock,
  releaseSyncLock,
  isSyncLocked,
  getLockedSyncCount,
} from "./sync-checkpoint.service";
import {
  recordStageStart,
  recordStageFinish,
} from "./sync-pipeline-monitor.service";

export type SyncDatasetKey =
  | "branches"
  | "items"
  | "schemes"
  | "stock"
  | "store_achievements"
  | "day_wise_store_sales"
  | "agg_sale_month"
  | "agg_sale_day"
  | "closing_stock"
  | "monthly_closing_stock"
  | "warehouse_inventory"
  | "monthly_dcsi_summary"
  | "oracle_item_master";

export interface SyncDatasetSummary {
  key: SyncDatasetKey;
  name: string;
  tableName: string;
  category: "Master Data" | "Stock & Inventory" | "Sales & Margin" | "Targets & Achievements";
  source: string;
  description: string;
  rowCount: number;
  distinctDays: number | null;
  distinctStores: number | null;
  fromDate: string | null;
  toDate: string | null;
  dateLabel: string | null;
  lastUpdatedAt: string | null;
  lastSyncSuccessAt: string | null;
  lastSyncMessage: string | null;
  lastSyncErrorAt: string | null;
  lastSyncErrorMessage: string | null;
  isSyncing: boolean;
  activeScope?: string | null;
  retentionDays: number | null;
  supportsDateRange: boolean;
  supportsSingleDate: boolean;
  supportsMonthYear: boolean;
}

export interface TriggerSyncOptions {
  date?: string; // YYYY-MM-DD for closing_stock / warehouse_inventory
  startDate?: string; // YYYY-MM-DD for agg_sale_day
  endDate?: string; // YYYY-MM-DD for agg_sale_day
  monthYear?: string; // e.g. NOV-2026 for store_achievements / day_wise_store_sales
  force?: boolean; // for FTP stock
}

function formatDateYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getYesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatDateYmd(d);
}

function formatFinYearMonth(fym: number | null): string | null {
  if (!fym || fym < 200001) return null;
  const finYear = Math.floor(fym / 100);
  const finMonthNo = fym % 100;
  // Indian FY: 1=Apr .. 9=Dec (finYear), 10=Jan .. 12=Mar (finYear+1)
  const monthNames = [
    "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    "Jan", "Feb", "Mar",
  ];
  const calMonthIdx = finMonthNo >= 1 && finMonthNo <= 12 ? finMonthNo - 1 : -1;
  if (calMonthIdx === -1) return String(fym);
  const calYear = finMonthNo <= 9 ? finYear : finYear + 1;
  return `${monthNames[calMonthIdx]} ${calYear}`;
}

async function safeQuery<T = any>(label: string, sql: string): Promise<T[]> {
  try {
    return await prisma.$queryRawUnsafe<T[]>(sql);
  } catch (err: any) {
    console.warn(`[SyncSummary] Query warning (${label}): ${err?.message}`);
    return [];
  }
}

async function getLatestLogsMap(syncTypes: string[]) {
  const logs = await prisma.syncLog.findMany({
    where: { syncType: { in: syncTypes } },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  const map = new Map<string, { createdAt: Date; message: string }>();
  for (const log of logs) {
    if (!map.has(log.syncType)) {
      map.set(log.syncType, { createdAt: log.createdAt, message: log.message });
    }
  }
  return map;
}

export async function getAllSyncSummaries(): Promise<{
  datasets: SyncDatasetSummary[];
  totals: {
    totalDatasets: number;
    totalRows: number;
    datasetsWithData: number;
    currentlySyncing: number;
    lastGlobalSyncAt: string | null;
  };
  recentLogs: Array<{
    id: number;
    syncType: string;
    message: string;
    createdAt: string;
  }>;
}> {
  const logTypes = [
    "SUCCESS_BRANCHES", "ERROR_BRANCHES",
    "SUCCESS_ITEMS", "ERROR_ITEMS",
    "SUCCESS_SCHEMES", "ERROR_SCHEMES",
    "SUCCESS_FTP_STOCK", "ERROR_FTP_STOCK",
    "SUCCESS_STORE_ACHIEVEMENTS", "ERROR_STORE_ACHIEVEMENTS",
    "SUCCESS_DAY_WISE_STORE_SALES", "ERROR_DAY_WISE_STORE_SALES",
    "SUCCESS_AGG_SALE_MONTH", "ERROR_AGG_SALE_MONTH",
    "SUCCESS_AGG_SALE_DAY", "ERROR_AGG_SALE_DAY",
    "SUCCESS_CLOSING_STOCK", "ERROR_CLOSING_STOCK",
    "SUCCESS_MONTHLY_CLOSING_STOCK", "ERROR_MONTHLY_CLOSING_STOCK",
    "SUCCESS_WAREHOUSE_INVENTORY", "ERROR_WAREHOUSE_INVENTORY",
    "SUCCESS_MONTHLY_DCSI_SUMMARY", "ERROR_MONTHLY_DCSI_SUMMARY",
    "ORACLE_ITEM_MASTER", "ERROR_ORACLE_ITEM_MASTER",
  ];

  const [
    branchStats,
    itemStats,
    schemeStats,
    oracleItemMasterStats,
    stockStats,
    achStats,
    dayWiseStats,
    aggMonthStats,
    aggDayStats,
    closingStockStats,
    monthlyClosingStockStats,
    whInvStats,
    dcsiSummaryStats,
    logsMap,
    recentLogsRaw,
    activeCheckpointRows,
  ] = await Promise.all([
    safeQuery<any>("branch_master", `
      SELECT COUNT(*) AS [rowCount], MAX(updated_at) AS lastUpdated
      FROM branch_master
    `),
    safeQuery<any>("items", `
      SELECT COUNT(*) AS [rowCount], MAX(updated_at) AS lastUpdated
      FROM items
    `),
    safeQuery<any>("scheme_master", `
      SELECT COUNT(*) AS [rowCount], MAX(updated_at) AS lastUpdated
      FROM scheme_master
    `),
    safeQuery<any>("oracle_item_master", `
      SELECT COUNT(*) AS [rowCount], MAX(synced_at) AS lastUpdated
      FROM oracle_item_master
    `),
    safeQuery<any>("stock_reports", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT CONVERT(varchar(10), status_date, 120)) AS distinctDays,
        COUNT(DISTINCT location_id) AS distinctStores,
        CONVERT(varchar(10), MIN(status_date), 120) AS minDate,
        CONVERT(varchar(10), MAX(status_date), 120) AS maxDate,
        MAX(created_at) AS lastUpdated
      FROM stock_reports
    `),
    safeQuery<any>("store_achievements", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT month_year) AS distinctPeriods,
        COUNT(DISTINCT branch_code) AS distinctStores,
        MIN(NULLIF(start_date, '')) AS minDate,
        MAX(NULLIF(end_date, '')) AS maxDate,
        MAX(updated_at) AS lastUpdated
      FROM store_achievements
    `),
    safeQuery<any>("day_wise_store_sale_days", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT CONVERT(varchar(10), [date], 120)) AS distinctDays,
        COUNT(DISTINCT store_sale_id) AS distinctStores,
        CONVERT(varchar(10), MIN([date]), 120) AS minDate,
        CONVERT(varchar(10), MAX([date]), 120) AS maxDate,
        MAX(updated_at) AS lastUpdated
      FROM day_wise_store_sale_days WITH (NOLOCK)
    `),
    safeQuery<any>("agg_sale_month", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT fin_year_month) AS distinctMonths,
        COUNT(DISTINCT store_code) AS distinctStores,
        MIN(fin_year_month) AS minFym,
        MAX(fin_year_month) AS maxFym,
        MAX(updated_at) AS lastUpdated
      FROM agg_sale_month WITH (NOLOCK)
    `),
    safeQuery<any>("agg_sale_day", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT CONVERT(varchar(10), sale_date, 120)) AS distinctDays,
        COUNT(DISTINCT store_code) AS distinctStores,
        CONVERT(varchar(10), MIN(sale_date), 120) AS minDate,
        CONVERT(varchar(10), MAX(sale_date), 120) AS maxDate,
        MAX(updated_at) AS lastUpdated
      FROM agg_sale_day WITH (NOLOCK)
    `),
    safeQuery<any>("closing_stock", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT CONVERT(varchar(10), report_date, 120)) AS distinctDays,
        COUNT(DISTINCT branch_code) AS distinctStores,
        CONVERT(varchar(10), MIN(report_date), 120) AS minDate,
        CONVERT(varchar(10), MAX(report_date), 120) AS maxDate,
        MAX(updated_at) AS lastUpdated
      FROM closing_stock WITH (NOLOCK)
    `),
    safeQuery<any>("monthly_closing_stock", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT month_year) AS distinctMonths,
        COUNT(DISTINCT branch_code) AS distinctStores,
        CONVERT(varchar(10), MIN(report_date), 120) AS minDate,
        CONVERT(varchar(10), MAX(report_date), 120) AS maxDate,
        MAX(updated_at) AS lastUpdated
      FROM monthly_closing_stock WITH (NOLOCK)
    `),
    safeQuery<any>("daily_warehouse_inventory", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT CONVERT(varchar(10), closing_date, 120)) AS distinctDays,
        COUNT(DISTINCT branch_code) AS distinctStores,
        CONVERT(varchar(10), MIN(closing_date), 120) AS minDate,
        CONVERT(varchar(10), MAX(closing_date), 120) AS maxDate,
        MAX(updated_at) AS lastUpdated
      FROM daily_warehouse_inventory WITH (NOLOCK)
    `),
    safeQuery<any>("monthly_dcsi_ason_summary", `
      SELECT
        COUNT(*) AS [rowCount],
        COUNT(DISTINCT branch_code) AS distinctStores,
        MAX(updated_at) AS lastUpdated
      FROM monthly_dcsi_ason_summary WITH (NOLOCK)
    `),
    getLatestLogsMap(logTypes),
    prisma.syncLog.findMany({
      take: 25,
      orderBy: { createdAt: "desc" },
    }),
    safeQuery<any>("sync_checkpoints", `
      SELECT dataset_key, scope_key
      FROM sync_checkpoints WITH (NOLOCK)
      WHERE status = 'IN_PROGRESS'
      ORDER BY updated_at DESC
    `),
  ]);

  const activeScopeMap = new Map<string, string>();
  for (const cp of activeCheckpointRows || []) {
    const dk = String(cp.dataset_key || "");
    if (dk && !activeScopeMap.has(dk) && cp.scope_key) {
      activeScopeMap.set(dk, String(cp.scope_key));
    }
  }

  const buildLogFields = (successType: string, errorType: string) => {
    const s = logsMap.get(successType);
    const e = logsMap.get(errorType);
    return {
      lastSyncSuccessAt: s ? s.createdAt.toISOString() : null,
      lastSyncMessage: s ? s.message : null,
      lastSyncErrorAt: e ? e.createdAt.toISOString() : null,
      lastSyncErrorMessage: e ? e.message : null,
    };
  };

  const bRow = branchStats[0] || {};
  const iRow = itemStats[0] || {};
  const scRow = schemeStats[0] || {};
  const oimRow = oracleItemMasterStats[0] || {};
  const stRow = stockStats[0] || {};
  const achRow = achStats[0] || {};
  const dwRow = dayWiseStats[0] || {};
  const amRow = aggMonthStats[0] || {};
  const adRow = aggDayStats[0] || {};
  const csRow = closingStockStats[0] || {};
  const mcsRow = monthlyClosingStockStats[0] || {};
  const whRow = whInvStats[0] || {};
  const dcsiRow = dcsiSummaryStats[0] || {};

  const minFym = amRow.minFym ? Number(amRow.minFym) : null;
  const maxFym = amRow.maxFym ? Number(amRow.maxFym) : null;
  const minFymLabel = formatFinYearMonth(minFym);
  const maxFymLabel = formatFinYearMonth(maxFym);

  const datasets: SyncDatasetSummary[] = [
    {
      key: "branches",
      name: "Branch Master",
      tableName: "branch_master",
      category: "Master Data",
      source: "External API (branchmaster)",
      description: "Store & warehouse master directory, regions, GST & opening dates.",
      rowCount: Number(bRow.rowCount || 0),
      distinctDays: null,
      distinctStores: Number(bRow.rowCount || 0),
      fromDate: null,
      toDate: null,
      dateLabel: "Snapshot Master",
      lastUpdatedAt: bRow.lastUpdated ? new Date(bRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_BRANCHES", "ERROR_BRANCHES"),
      isSyncing: isSyncLocked("branches"),
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
    {
      key: "items",
      name: "Item Master",
      tableName: "items",
      category: "Master Data",
      source: "External API (item_master)",
      description: "Full SKU catalog with department, category, supplier, MRP & tax metadata.",
      rowCount: Number(iRow.rowCount || 0),
      distinctDays: null,
      distinctStores: null,
      fromDate: null,
      toDate: null,
      dateLabel: "Snapshot Master",
      lastUpdatedAt: iRow.lastUpdated ? new Date(iRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_ITEMS", "ERROR_ITEMS"),
      isSyncing: isSyncLocked("items"),
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
    {
      key: "schemes",
      name: "Scheme Master",
      tableName: "scheme_master",
      category: "Master Data",
      source: "External API (reg_offer)",
      description: "Active promotional schemes, campaign groups, item codes & validity dates.",
      rowCount: Number(scRow.rowCount || 0),
      distinctDays: null,
      distinctStores: null,
      fromDate: null,
      toDate: null,
      dateLabel: "Snapshot Master",
      lastUpdatedAt: scRow.lastUpdated ? new Date(scRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_SCHEMES", "ERROR_SCHEMES"),
      isSyncing: isSyncLocked("schemes"),
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
    {
      key: "oracle_item_master",
      name: "Oracle Item Master",
      tableName: "oracle_item_master",
      category: "Master Data",
      source: "Market99 API (item-master-format)",
      description: "Daily Oracle Item Master catalog synced from Market99 API (replaces old snapshot on each sync).",
      rowCount: Number(oimRow.rowCount || 0),
      distinctDays: null,
      distinctStores: null,
      fromDate: null,
      toDate: null,
      dateLabel: "Daily Snapshot",
      lastUpdatedAt: oimRow.lastUpdated ? new Date(oimRow.lastUpdated).toISOString() : null,
      ...buildLogFields("ORACLE_ITEM_MASTER", "ERROR_ORACLE_ITEM_MASTER"),
      isSyncing: isSyncLocked("oracle_item_master"),
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
    {
      key: "stock",
      name: "FTP Stock Reports",
      tableName: "stock_reports",
      category: "Stock & Inventory",
      source: "FTP Server",
      description: "Daily stock ledger, opening stock, MTD/7-day sales & transit quantities.",
      rowCount: Number(stRow.rowCount || 0),
      distinctDays: stRow.distinctDays != null ? Number(stRow.distinctDays) : null,
      distinctStores: stRow.distinctStores != null ? Number(stRow.distinctStores) : null,
      fromDate: stRow.minDate || null,
      toDate: stRow.maxDate || null,
      dateLabel: stRow.minDate && stRow.maxDate ? `${stRow.minDate} to ${stRow.maxDate}` : null,
      lastUpdatedAt: stRow.lastUpdated ? new Date(stRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_FTP_STOCK", "ERROR_FTP_STOCK"),
      isSyncing: isSyncLocked("stock"),
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
    {
      key: "store_achievements",
      name: "Store Achievements",
      tableName: "store_achievements",
      category: "Targets & Achievements",
      source: "Logic ERP (LOGICDBS99)",
      description: "Store-wise net sales achievement snapshots against configured monthly targets.",
      rowCount: Number(achRow.rowCount || 0),
      distinctDays: achRow.distinctPeriods != null ? Number(achRow.distinctPeriods) : null,
      distinctStores: achRow.distinctStores != null ? Number(achRow.distinctStores) : null,
      fromDate: achRow.minDate || null,
      toDate: achRow.maxDate || null,
      dateLabel: achRow.minDate && achRow.maxDate ? `${achRow.minDate} to ${achRow.maxDate}` : null,
      lastUpdatedAt: achRow.lastUpdated ? new Date(achRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_STORE_ACHIEVEMENTS", "ERROR_STORE_ACHIEVEMENTS"),
      isSyncing: isSyncLocked("store_achievements"),
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: true,
    },
    {
      key: "day_wise_store_sales",
      name: "Day-Wise Store Sales",
      tableName: "day_wise_store_sale_days",
      category: "Targets & Achievements",
      source: "Logic ERP (LOGICDBS99)",
      description: "Daily store-level net sales & achievement tracking (90-day rolling retention).",
      rowCount: Number(dwRow.rowCount || 0),
      distinctDays: dwRow.distinctDays != null ? Number(dwRow.distinctDays) : null,
      distinctStores: dwRow.distinctStores != null ? Number(dwRow.distinctStores) : null,
      fromDate: dwRow.minDate || null,
      toDate: dwRow.maxDate || null,
      dateLabel: dwRow.minDate && dwRow.maxDate ? `${dwRow.minDate} to ${dwRow.maxDate}` : null,
      lastUpdatedAt: dwRow.lastUpdated ? new Date(dwRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_DAY_WISE_STORE_SALES", "ERROR_DAY_WISE_STORE_SALES"),
      isSyncing: isSyncLocked("day_wise_store_sales"),
      retentionDays: 90,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: true,
    },
    {
      key: "agg_sale_month",
      name: "Aggregated Monthly Sales",
      tableName: "agg_sale_month",
      category: "Sales & Margin",
      source: "Logic ERP (LOGICDBS99)",
      description: "Monthly Item × Store aggregated sales, COGS, discounts & margin metrics.",
      rowCount: Number(amRow.rowCount || 0),
      distinctDays: amRow.distinctMonths != null ? Number(amRow.distinctMonths) : null,
      distinctStores: amRow.distinctStores != null ? Number(amRow.distinctStores) : null,
      fromDate: minFymLabel,
      toDate: maxFymLabel,
      dateLabel: minFymLabel && maxFymLabel ? `${minFymLabel} to ${maxFymLabel}` : null,
      lastUpdatedAt: amRow.lastUpdated ? new Date(amRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_AGG_SALE_MONTH", "ERROR_AGG_SALE_MONTH"),
      isSyncing: isSyncLocked("agg_sale_month"),
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
    {
      key: "agg_sale_day",
      name: "Aggregated Daily Sales",
      tableName: "agg_sale_day",
      category: "Sales & Margin",
      source: "Logic ERP (LOGICDBS99)",
      description: "Daily Item × Store aggregated sales & margin (90-day rolling retention).",
      rowCount: Number(adRow.rowCount || 0),
      distinctDays: adRow.distinctDays != null ? Number(adRow.distinctDays) : null,
      distinctStores: adRow.distinctStores != null ? Number(adRow.distinctStores) : null,
      fromDate: adRow.minDate || null,
      toDate: adRow.maxDate || null,
      dateLabel: adRow.minDate && adRow.maxDate ? `${adRow.minDate} to ${adRow.maxDate}` : null,
      lastUpdatedAt: adRow.lastUpdated ? new Date(adRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_AGG_SALE_DAY", "ERROR_AGG_SALE_DAY"),
      isSyncing: isSyncLocked("agg_sale_day"),
      activeScope: isSyncLocked("agg_sale_day") ? activeScopeMap.get("agg_sale_day") || null : null,
      retentionDays: 90,
      supportsDateRange: true,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
    {
      key: "closing_stock",
      name: "Branch Closing Stock",
      tableName: "closing_stock",
      category: "Stock & Inventory",
      source: "Logic ERP (LOGICDBS99)",
      description: "Daily branch & godown closing stock qty and BCP/SP values (90-day rolling).",
      rowCount: Number(csRow.rowCount || 0),
      distinctDays: csRow.distinctDays != null ? Number(csRow.distinctDays) : null,
      distinctStores: csRow.distinctStores != null ? Number(csRow.distinctStores) : null,
      fromDate: csRow.minDate || null,
      toDate: csRow.maxDate || null,
      dateLabel: csRow.minDate && csRow.maxDate ? `${csRow.minDate} to ${csRow.maxDate}` : null,
      lastUpdatedAt: csRow.lastUpdated ? new Date(csRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_CLOSING_STOCK", "ERROR_CLOSING_STOCK"),
      isSyncing: isSyncLocked("closing_stock"),
      activeScope: isSyncLocked("closing_stock") ? activeScopeMap.get("closing_stock") || null : null,
      retentionDays: 90,
      supportsDateRange: false,
      supportsSingleDate: true,
      supportsMonthYear: false,
    },
    {
      key: "monthly_closing_stock",
      name: "Monthly Closing Stock",
      tableName: "monthly_closing_stock",
      category: "Stock & Inventory",
      source: "Logic ERP (LOGICDBS99)",
      description: "Month-end closing stock snapshots from April to current month (no auto-purge).",
      rowCount: Number(mcsRow.rowCount || 0),
      distinctDays: mcsRow.distinctMonths != null ? Number(mcsRow.distinctMonths) : null,
      distinctStores: mcsRow.distinctStores != null ? Number(mcsRow.distinctStores) : null,
      fromDate: mcsRow.minDate || null,
      toDate: mcsRow.maxDate || null,
      dateLabel: mcsRow.minDate && mcsRow.maxDate ? `${mcsRow.minDate} to ${mcsRow.maxDate}` : null,
      lastUpdatedAt: mcsRow.lastUpdated ? new Date(mcsRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_MONTHLY_CLOSING_STOCK", "ERROR_MONTHLY_CLOSING_STOCK"),
      isSyncing: isSyncLocked("monthly_closing_stock"),
      activeScope: isSyncLocked("monthly_closing_stock")
        ? activeScopeMap.get("monthly_closing_stock") || null
        : null,
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
    {
      key: "warehouse_inventory",
      name: "Warehouse Inventory",
      tableName: "daily_warehouse_inventory",
      category: "Stock & Inventory",
      source: "External DB (M99_Master + Logic)",
      description: "Daily warehouse bin & non-bin closing stock & reserve quantities (90-day rolling).",
      rowCount: Number(whRow.rowCount || 0),
      distinctDays: whRow.distinctDays != null ? Number(whRow.distinctDays) : null,
      distinctStores: whRow.distinctStores != null ? Number(whRow.distinctStores) : null,
      fromDate: whRow.minDate || null,
      toDate: whRow.maxDate || null,
      dateLabel: whRow.minDate && whRow.maxDate ? `${whRow.minDate} to ${whRow.maxDate}` : null,
      lastUpdatedAt: whRow.lastUpdated ? new Date(whRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_WAREHOUSE_INVENTORY", "ERROR_WAREHOUSE_INVENTORY"),
      isSyncing: isSyncLocked("warehouse_inventory"),
      retentionDays: 90,
      supportsDateRange: false,
      supportsSingleDate: true,
      supportsMonthYear: false,
    },
    {
      key: "monthly_dcsi_summary",
      name: "Monthly DCSI Ason Summary",
      tableName: "monthly_dcsi_ason_summary",
      category: "Sales & Margin",
      source: "Internal Summary (Aggregations + Stock)",
      description: "Pre-aggregated Monthly DCSI As-On summary across branches, departments, categories & months.",
      rowCount: Number(dcsiRow.rowCount || 0),
      distinctDays: null,
      distinctStores: dcsiRow.distinctStores != null ? Number(dcsiRow.distinctStores) : null,
      fromDate: null,
      toDate: null,
      dateLabel: "Apr–Mar FY Summary",
      lastUpdatedAt: dcsiRow.lastUpdated ? new Date(dcsiRow.lastUpdated).toISOString() : null,
      ...buildLogFields("SUCCESS_MONTHLY_DCSI_SUMMARY", "ERROR_MONTHLY_DCSI_SUMMARY"),
      isSyncing: isSyncLocked("monthly_dcsi_summary"),
      retentionDays: null,
      supportsDateRange: false,
      supportsSingleDate: false,
      supportsMonthYear: false,
    },
  ];

  const totalRows = datasets.reduce((sum, d) => sum + d.rowCount, 0);
  const datasetsWithData = datasets.filter((d) => d.rowCount > 0).length;
  const lastGlobalSyncAt = recentLogsRaw.length > 0 ? recentLogsRaw[0].createdAt.toISOString() : null;

  return {
    datasets,
    totals: {
      totalDatasets: datasets.length,
      totalRows,
      datasetsWithData,
      currentlySyncing: getLockedSyncCount(),
      lastGlobalSyncAt,
    },
    recentLogs: recentLogsRaw.map((l) => ({
      id: l.id,
      syncType: l.syncType,
      message: l.message,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

export async function triggerDatasetSync(
  key: SyncDatasetKey,
  options: TriggerSyncOptions = {},
): Promise<{ success: boolean; key: SyncDatasetKey; message: string; details?: any }> {
  if (!tryAcquireSyncLock(key)) {
    return {
      success: false,
      key,
      message: `Sync for '${key}' is already in progress. Please wait for it to finish.`,
    };
  }

  const yesterdayStr = getYesterdayStr();
  const initialScope = options.date?.trim() || options.startDate?.trim() || options.monthYear?.trim() || null;
  await recordStageStart(key, `Manual ${key} sync`, initialScope, 0, "MANUAL");

  let outcome: { success: boolean; key: SyncDatasetKey; message: string; details?: any } = {
    success: false,
    key,
    message: `Manual sync did not complete for ${key}`,
  };

  try {
    outcome = await (async () => {
      switch (key) {
      case "branches": {
        const res = await syncBranchesData(true);
        return { success: res.success, key, message: res.message, details: res };
      }

      case "items": {
        const res = await syncItemsData(true);
        return { success: res.success, key, message: res.message, details: res };
      }

      case "schemes": {
        const res = await syncSchemesData(true);
        return { success: res.success, key, message: res.message, details: res };
      }

      case "oracle_item_master": {
        const res = await syncOracleItemMasterToDb();
        return { success: res.success, key, message: res.message, details: res };
      }

      case "stock": {
        const force = options.force !== false;
        const res = await syncStockFromFtp(true, force);
        return {
          success: Boolean(res?.success ?? true),
          key,
          message: res?.message || `FTP Stock synced (${res?.totalImported ?? 0} rows).`,
          details: res,
        };
      }

      case "store_achievements": {
        let targetsToSync: Array<{ monthYear: string; periodName?: string }> = [];
        if (options.monthYear?.trim()) {
          targetsToSync = [{ monthYear: options.monthYear.trim().toUpperCase() }];
        } else {
          const targetMonths = await prisma.storeTarget.findMany({
            select: { monthYear: true, periodName: true },
            distinct: ["monthYear"],
          });
          targetsToSync =
            targetMonths.length > 0
              ? targetMonths.map((t) => ({
                  monthYear: t.monthYear,
                  periodName: t.periodName || undefined,
                }))
              : [{ monthYear: getCurrentMonthYearStr() }];
        }

        let totalSynced = 0;
        let lastSummary = "";
        for (const t of targetsToSync) {
          const result = await syncAndSaveStoreAchievementsToDb({
            monthYear: t.monthYear,
            periodName: t.periodName,
          });
          if (result?.success) {
            totalSynced += result.count;
            lastSummary = `${result.monthYear} (${result.startDate} to ${result.endDate})`;
          }
        }

        const msg =
          totalSynced > 0
            ? `Synced ${totalSynced} store achievements for ${lastSummary}`
            : "No store achievements returned from Logic ERP.";
        if (totalSynced > 0) {
          await insertSyncLog("SUCCESS_STORE_ACHIEVEMENTS", msg);
        } else {
          await insertSyncLog("ERROR_STORE_ACHIEVEMENTS", msg);
        }
        return { success: totalSynced > 0, key, message: msg, details: { totalSynced } };
      }

      case "day_wise_store_sales": {
        if (options.monthYear?.trim()) {
          const monthYear = options.monthYear.trim();
          const result = await syncDayWiseStoreSalesFromLogicDb({ monthYear });
          const cleanupRes = await cleanupOldDayWiseStoreSales(90);
          if (result?.success) {
            const msg = `Synced ${result.count} stores day-wise sales for ${result.monthYear} (purged ${cleanupRes.deletedDaysCount} old days).`;
            await insertSyncLog("SUCCESS_DAY_WISE_STORE_SALES", msg);
            return { success: true, key, message: msg, details: { result, cleanupRes } };
          }
          const errMsg = (result as any)?.message || "Day-wise store sales sync returned no data.";
          await insertSyncLog("ERROR_DAY_WISE_STORE_SALES", errMsg);
          return { success: false, key, message: errMsg, details: result };
        }

        // Default manual sync: ensure all months in the rolling 90-day window are synced + current month
        const now = new Date();
        const cutoff = new Date(now);
        cutoff.setDate(cutoff.getDate() - 90);
        const cutoffStr = formatDateYmd(cutoff);

        const existingMonthRows = await safeQuery<{ ym: string }>(
          "day_wise_months",
          `SELECT DISTINCT CONVERT(varchar(7), [date], 120) AS ym FROM day_wise_store_sale_days WHERE [date] >= '${cutoffStr}'`
        );
        const existingMonths = new Set(existingMonthRows.map((r) => String(r.ym)));

        const monthsToSync: string[] = [];
        const cursor = new Date(cutoff.getFullYear(), cutoff.getMonth(), 1);
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        while (cursor <= currentMonthStart) {
          const ym = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
          const isCurrent =
            cursor.getFullYear() === now.getFullYear() && cursor.getMonth() === now.getMonth();
          if (isCurrent || !existingMonths.has(ym)) {
            monthsToSync.push(ym);
          }
          cursor.setMonth(cursor.getMonth() + 1);
        }

        let lastResult: any = null;
        let syncedMonths: string[] = [];
        for (const ym of monthsToSync) {
          const res = await syncDayWiseStoreSalesFromLogicDb({ monthYear: ym });
          if (res?.success) {
            syncedMonths.push(res.monthYear || ym);
            lastResult = res;
          }
        }
        const cleanupRes = await cleanupOldDayWiseStoreSales(90);

        if (syncedMonths.length > 0 && lastResult) {
          const msg = `Synced ${lastResult.count} stores day-wise sales for [${syncedMonths.join(", ")}] (purged ${cleanupRes.deletedDaysCount} old days).`;
          await insertSyncLog("SUCCESS_DAY_WISE_STORE_SALES", msg);
          return { success: true, key, message: msg, details: { syncedMonths, cleanupRes } };
        }
        const errMsg = "Day-wise store sales sync returned no data.";
        await insertSyncLog("ERROR_DAY_WISE_STORE_SALES", errMsg);
        return { success: false, key, message: errMsg };
      }

      case "agg_sale_month": {
        if (options.force === true) {
          const result = await syncAggSaleMonthToInternalDb({ force: true });
          return {
            success: result.success,
            key,
            message: result.message,
            details: result,
          };
        }

        const expected = getExpectedFinYearMonthsFrom2024ToNow(new Date());
        const currentFym = expected[expected.length - 1];
        const existingRows = await prisma.$queryRawUnsafe<any[]>(
          `SELECT DISTINCT fin_year_month FROM agg_sale_month WITH (NOLOCK) WHERE fin_year >= 2024`
        );
        const existingSet = new Set(existingRows.map((r: any) => Number(r.fin_year_month)));
        const monthsToSync = expected.filter((fym) => fym === currentFym || !existingSet.has(fym));

        const result = await syncAggSaleMonthToInternalDb({
          finYearMonths: monthsToSync,
        });
        return {
          success: result.success,
          key,
          message: result.message,
          details: result,
        };
      }

      case "agg_sale_day": {
        const startDate = options.startDate?.trim() || yesterdayStr;
        const endDate = options.endDate?.trim() || startDate;
        const result = await syncAggSaleDayToInternalDb({
          startDate,
          endDate,
          retentionDays: 90,
        });
        if (!result.success) {
          await insertSyncLog("ERROR_AGG_SALE_DAY", result.message);
        }
        return {
          success: result.success,
          key,
          message: result.message,
          details: result,
        };
      }

      case "closing_stock": {
        const targetDate = options.date?.trim() || yesterdayStr;
        const result = await syncClosingStockToReportingDb({
          reportEndDate: targetDate,
          retentionDays: 90,
        });
        if (result?.success) {
          const msg = `Closing Stock sync completed for ${targetDate}: ${result.rowsSaved} rows across ${result.branchesWithStock} branches.`;
          await insertSyncLog("SUCCESS_CLOSING_STOCK", msg);
          return { success: true, key, message: msg, details: result };
        }
        const errMsg = result?.message || `Closing stock sync failed for ${targetDate}.`;
        await insertSyncLog("ERROR_CLOSING_STOCK", errMsg);
        return { success: false, key, message: errMsg, details: result };
      }

      case "monthly_closing_stock": {
        const result = await syncMonthlyClosingStockToReportingDb({
          force: options.force === true,
        });
        return {
          success: Boolean(result?.success),
          key,
          message: result?.message || "Monthly closing stock sync completed.",
          details: result,
        };
      }

      case "warehouse_inventory": {
        const targetDate = options.date?.trim() || yesterdayStr;
        const result = await syncWarehouseInventoryToReportingDb({
          closingDate: targetDate,
          retentionDays: 90,
        });
        if (result?.success) {
          const msg = `Warehouse Inventory sync completed for ${targetDate}: ${result.rowsSaved} rows.`;
          await insertSyncLog("SUCCESS_WAREHOUSE_INVENTORY", msg);
          return { success: true, key, message: msg, details: result };
        }
        const errMsg = result?.message || `Warehouse inventory sync failed for ${targetDate}.`;
        await insertSyncLog("ERROR_WAREHOUSE_INVENTORY", errMsg);
        return { success: false, key, message: errMsg, details: result };
      }

      case "monthly_dcsi_summary": {
        const rowCount = await refreshMonthlyDcsiAsonSummary();
        const msg = `Refreshed monthly_dcsi_ason_summary with ${rowCount} rows.`;
        await insertSyncLog("SUCCESS_MONTHLY_DCSI_SUMMARY", msg);
        return {
          success: true,
          key,
          message: msg,
          details: { rowsSaved: rowCount },
        };
      }

      default:
        return { success: false, key, message: `Unknown sync dataset key: ${key}` };
      }
    })();

    const d = outcome.details || {};
    const rowsSaved = Number(
      d.rowsSaved ?? d.totalSyncedRows ?? d.totalImported ?? d.syncedCount ?? d.count ?? 0
    ) || 0;
    await recordStageFinish(key, outcome.success, outcome.success ? null : outcome.message, {
      rowsSaved,
      scopeKey: initialScope,
    });
    return outcome;
  } catch (err: any) {
    const errMsg = err?.message || `Manual sync failed for ${key}`;
    await recordStageFinish(key, false, errMsg);
    const errorLogMap: Record<SyncDatasetKey, string> = {
      branches: "ERROR_BRANCHES",
      items: "ERROR_ITEMS",
      schemes: "ERROR_SCHEMES",
      stock: "ERROR_FTP_STOCK",
      store_achievements: "ERROR_STORE_ACHIEVEMENTS",
      day_wise_store_sales: "ERROR_DAY_WISE_STORE_SALES",
      agg_sale_month: "ERROR_AGG_SALE_MONTH",
      agg_sale_day: "ERROR_AGG_SALE_DAY",
      closing_stock: "ERROR_CLOSING_STOCK",
      monthly_closing_stock: "ERROR_MONTHLY_CLOSING_STOCK",
      warehouse_inventory: "ERROR_WAREHOUSE_INVENTORY",
      monthly_dcsi_summary: "ERROR_MONTHLY_DCSI_SUMMARY",
      oracle_item_master: "ERROR_ORACLE_ITEM_MASTER",
    };
    await insertSyncLog(errorLogMap[key], errMsg).catch(() => {});
    return { success: false, key, message: errMsg };
  } finally {
    releaseSyncLock(key);
  }
}
