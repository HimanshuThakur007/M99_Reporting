import type { Response } from "express";
import ExcelJS from "exceljs";
import sql from "mssql";
import { Prisma } from "@prisma/client";
import prisma, { buildMssqlConfig } from "../../../database/prisma";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { toFiniteNumber, withDbRetry } from "../../../utils/syncDbHelpers";

export const DCSI_MONTHS = [
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
  "Jan",
  "Feb",
  "Mar",
] as const;
export type DcsiMonth = (typeof DCSI_MONTHS)[number];

export interface MonthlyDcsiAsonFilters {
  branches?: string | string[];
  states?: string | string[];
  cities?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  sourcing?: string | string[];
  months?: string | string[];
  month?: string;
  search?: string;
  page?: number;
  limit?: number;
  refresh?: boolean;
  isExport?: boolean;
}

export interface DcsiMonthMetrics {
  osq: number | null;
  osv: number | null;
  stockContbPct: number | null;
  deptOsvContbPct: number | null;
  stiq: number | null;
  stiv: number | null;
  saleQty: number;
  saleVal: number;
  saleValContbPct: number;
  deptSaleValContbPct: number;
}

export interface MonthlyDcsiAsonRow {
  id: string;
  branchCode: number | string;
  branchName: string;
  city: string;
  state: string;
  department: string;
  category: string;
  subCategory: string;
  impLocal: string;
  totalSaleQty: number;
  totalSaleVal: number;
  totalSaleValContbPct: number;
  Apr: DcsiMonthMetrics;
  May: DcsiMonthMetrics;
  Jun: DcsiMonthMetrics;
  Jul: DcsiMonthMetrics;
  Aug: DcsiMonthMetrics;
  Sep: DcsiMonthMetrics;
  Oct: DcsiMonthMetrics;
  Nov: DcsiMonthMetrics;
  Dec: DcsiMonthMetrics;
  Jan: DcsiMonthMetrics;
  Feb: DcsiMonthMetrics;
  Mar: DcsiMonthMetrics;
}

function toArray(val?: string | string[]): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : String(val).split(",");
  return raw.map((s) => s.trim()).filter(Boolean);
}

function formatDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Computes the active Indian Financial Year (Apr–Mar) months and date boundaries
 * dynamically from the current date so no month list or year is hardcoded.
 */
export function getDynamicDcsiFiscalContext(now: Date = new Date()) {
  const calMonth = now.getMonth(); // 0=Jan .. 11=Dec
  const fyStartYear = calMonth >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const activeCount = calMonth >= 3 ? calMonth - 3 + 1 : calMonth + 10; // Apr=1 .. Mar=12
  const activeMonths = DCSI_MONTHS.slice(0, activeCount) as DcsiMonth[];

  const closingToOpeningMonth: Record<string, DcsiMonth> = {};
  const asmYmToMonth: Record<number, DcsiMonth> = {};
  const asdYmToMonth: Record<number, DcsiMonth> = {};
  const closingMonthYears: string[] = [];

  // Use agg_sale_day for the current month + previous month (always <= 62 days, safely inside 90-day retention)
  // and agg_sale_month for all earlier FY months.
  const asdStartDateObj = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const fyStartDateObj = new Date(fyStartYear, 3, 1);
  const effectiveAsdStart =
    asdStartDateObj > fyStartDateObj ? asdStartDateObj : fyStartDateObj;
  const asdStartDate = formatDateLocal(effectiveAsdStart);
  const asdEndDate = formatDateLocal(now);
  const asdStartYm =
    effectiveAsdStart.getFullYear() * 100 + (effectiveAsdStart.getMonth() + 1);
  const asmYearMonths: number[] = [];

  for (let i = 0; i < activeMonths.length; i++) {
    const mName = activeMonths[i];
    const calIdx = (3 + i) % 12; // 3=Apr .. 11=Dec, 0=Jan .. 2=Mar
    const year = calIdx >= 3 ? fyStartYear : fyStartYear + 1;
    const calYmNum = year * 100 + (calIdx + 1);
    const finYmNum = fyStartYear * 100 + (i + 1); // agg_sale_month stores fiscal year-month (Apr=01 .. Mar=12)

    if (calYmNum >= asdStartYm) {
      asdYmToMonth[calYmNum] = mName;
    }
    asmYmToMonth[finYmNum] = mName;
    asmYearMonths.push(finYmNum);

    if (i > 0) {
      const prevCalIdx = (3 + i - 1) % 12;
      const prevYear = prevCalIdx >= 3 ? fyStartYear : fyStartYear + 1;
      const prevKey = `${prevYear}-${String(prevCalIdx + 1).padStart(2, "0")}`;
      closingToOpeningMonth[prevKey] = mName;
      closingMonthYears.push(prevKey);
    }
  }

  return {
    fyStartYear,
    activeMonths,
    closingToOpeningMonth,
    asmYmToMonth,
    asdYmToMonth,
    closingMonthYears,
    asmYearMonths,
    asdStartDate,
    asdEndDate,
  };
}

function createEmptyMonthMetrics(month: DcsiMonth): DcsiMonthMetrics {
  const hasOpening = month !== "Apr";
  return {
    osq: hasOpening ? 0 : null,
    osv: hasOpening ? 0 : null,
    stockContbPct: hasOpening ? 0 : null,
    deptOsvContbPct: hasOpening ? 0 : null,
    stiq: null,
    stiv: null,
    saleQty: 0,
    saleVal: 0,
    saleValContbPct: 0,
    deptSaleValContbPct: 0,
  };
}

let tableEnsured = false;
let summaryPopulated = false;
let refreshPromise: Promise<number> | null = null;

function getDcsiSummaryMonthColsSql(): string {
  return DCSI_MONTHS.map((m) => {
    const p = m.toLowerCase();
    return `
      ${p}_osq FLOAT NULL,
      ${p}_osv FLOAT NULL,
      ${p}_stock_contb_pct FLOAT NULL,
      ${p}_dept_osv_contb_pct FLOAT NULL,
      ${p}_stiq FLOAT NULL,
      ${p}_stiv FLOAT NULL,
      ${p}_sale_qty FLOAT NOT NULL DEFAULT 0,
      ${p}_sale_val FLOAT NOT NULL DEFAULT 0,
      ${p}_sale_val_contb_pct FLOAT NOT NULL DEFAULT 0,
      ${p}_dept_sale_val_contb_pct FLOAT NOT NULL DEFAULT 0
    `;
  }).join(",\n");
}

function getDcsiSummaryTableBodySql(): string {
  return `
    id INT IDENTITY(1,1) PRIMARY KEY,
    row_key NVARCHAR(500) NOT NULL,
    branch_code INT NOT NULL,
    branch_name NVARCHAR(255) NULL,
    city NVARCHAR(150) NULL,
    state NVARCHAR(150) NULL,
    department NVARCHAR(150) NOT NULL,
    category NVARCHAR(150) NOT NULL,
    sub_category NVARCHAR(200) NOT NULL,
    imp_local NVARCHAR(50) NOT NULL,
    total_sale_qty FLOAT NOT NULL DEFAULT 0,
    total_sale_val FLOAT NOT NULL DEFAULT 0,
    total_sale_val_contb_pct FLOAT NOT NULL DEFAULT 0,
    ${getDcsiSummaryMonthColsSql()},
    updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
  `;
}

function getDcsiSummaryIndexesSql(tableName: string): string {
  return `
    CREATE INDEX idx_dcsi_summary_branch_val ON ${tableName} (branch_code, total_sale_val DESC);
    CREATE INDEX idx_dcsi_summary_dept ON ${tableName} (department);
    CREATE INDEX idx_dcsi_summary_cat ON ${tableName} (category);
    CREATE INDEX idx_dcsi_summary_subcat ON ${tableName} (sub_category);
    CREATE INDEX idx_dcsi_summary_imp ON ${tableName} (imp_local);
  `;
}

export async function ensureMonthlyDcsiAsonSummaryTable() {
  if (tableEnsured) return;

  await prisma.$executeRaw(
    Prisma.raw(`
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'monthly_dcsi_ason_summary')
    BEGIN
      CREATE TABLE monthly_dcsi_ason_summary (
        ${getDcsiSummaryTableBodySql()}
      );
      ${getDcsiSummaryIndexesSql("monthly_dcsi_ason_summary")}
    END
  `),
  );

  // Upgrade existing tables that were created before Dec–Mar columns existed
  for (const m of ["dec", "jan", "feb", "mar"]) {
    await prisma.$executeRaw(
      Prisma.raw(`
      IF COL_LENGTH('monthly_dcsi_ason_summary', '${m}_sale_qty') IS NULL
      BEGIN
        ALTER TABLE monthly_dcsi_ason_summary ADD
          ${m}_osq FLOAT NULL,
          ${m}_osv FLOAT NULL,
          ${m}_stock_contb_pct FLOAT NULL,
          ${m}_dept_osv_contb_pct FLOAT NULL,
          ${m}_stiq FLOAT NULL,
          ${m}_stiv FLOAT NULL,
          ${m}_sale_qty FLOAT NOT NULL DEFAULT 0,
          ${m}_sale_val FLOAT NOT NULL DEFAULT 0,
          ${m}_sale_val_contb_pct FLOAT NOT NULL DEFAULT 0,
          ${m}_dept_sale_val_contb_pct FLOAT NOT NULL DEFAULT 0;
      END
    `),
    );
  }

  tableEnsured = true;
}

/**
 * Check if `monthly_dcsi_ason_summary` is populated; if empty, build it.
 */
export async function ensureMonthlyDcsiAsonSummaryPopulated(): Promise<void> {
  try {
    await ensureMonthlyDcsiAsonSummaryTable();
    const res = await prisma.$queryRaw<any[]>(
      Prisma.sql`SELECT TOP 1 1 AS hasRow FROM monthly_dcsi_ason_summary WITH (NOLOCK);`,
    );
    if (res && res.length > 0) {
      summaryPopulated = true;
      return;
    }
    await refreshMonthlyDcsiAsonSummary();
  } catch (err: any) {
    console.warn("[MonthlyDcsiAson] Init check notice:", err?.message || err);
  }
}

export async function refreshMonthlyDcsiAsonSummary(): Promise<number> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const startMs = Date.now();
    await ensureMonthlyDcsiAsonSummaryTable();

    const {
      activeMonths,
      closingToOpeningMonth,
      asmYmToMonth,
      asdYmToMonth,
      closingMonthYears,
      asmYearMonths,
      asdStartDate,
      asdEndDate,
    } = getDynamicDcsiFiscalContext();

    const [branchRows, openingRows, asmRows, asdRows] = await Promise.all([
      prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT
          branch_code AS branchCode,
          COALESCE(NULLIF(LTRIM(RTRIM(branch_name)), ''), CONCAT('Branch ', branch_code)) AS branchName,
          ISNULL(city, '') AS city,
          ISNULL(state, '') AS state
        FROM branch_master WITH (NOLOCK);
      `),
      closingMonthYears.length > 0
        ? prisma.$queryRaw<any[]>(Prisma.sql`
            SELECT
              mcs.branch_code AS branchCode,
              COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED') AS department,
              COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED') AS category,
              COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED') AS subCategory,
              CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END AS impLocal,
              mcs.month_year AS monthYear,
              SUM(mcs.cs_qty) AS csQty,
              SUM(mcs.cs_val_sp) AS csValSp
            FROM monthly_closing_stock mcs WITH (NOLOCK)
            LEFT JOIN items it WITH (NOLOCK) ON mcs.user_code = it.item_code
            WHERE mcs.month_year IN (${Prisma.join(closingMonthYears)})
            GROUP BY
              mcs.branch_code,
              COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED'),
              COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED'),
              COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED'),
              CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END,
              mcs.month_year
            OPTION (HASH GROUP, HASH JOIN);
          `)
        : Promise.resolve([]),
      asmYearMonths.length > 0
        ? prisma.$queryRaw<any[]>(Prisma.sql`
            SELECT
              a.store_code AS branchCode,
              COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED') AS department,
              COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED') AS category,
              COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED') AS subCategory,
              CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END AS impLocal,
              a.fin_year_month AS finYearMonth,
              SUM(a.sale_qty) AS saleQty,
              SUM(a.net_sale_value) AS saleVal
            FROM agg_sale_month a WITH (NOLOCK)
            LEFT JOIN items it WITH (NOLOCK) ON a.item_code = it.item_code
            WHERE a.fin_year_month IN (${Prisma.join(asmYearMonths)})
            GROUP BY
              a.store_code,
              COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED'),
              COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED'),
              COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED'),
              CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END,
              a.fin_year_month
            OPTION (HASH GROUP, HASH JOIN);
          `)
        : Promise.resolve([]),
      prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT
          a.store_code AS branchCode,
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED') AS department,
          COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED') AS category,
          COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED') AS subCategory,
          CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END AS impLocal,
          (YEAR(a.sale_date) * 100 + MONTH(a.sale_date)) AS finYearMonth,
          SUM(a.sale_qty) AS saleQty,
          SUM(a.net_sale_value) AS saleVal
        FROM agg_sale_day a WITH (NOLOCK)
        LEFT JOIN items it WITH (NOLOCK) ON a.item_code = it.item_code
        WHERE a.sale_date >= ${asdStartDate} AND a.sale_date <= ${asdEndDate}
        GROUP BY
          a.store_code,
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED'),
          COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED'),
          COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED'),
          CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END,
          (YEAR(a.sale_date) * 100 + MONTH(a.sale_date))
        OPTION (HASH GROUP, HASH JOIN);
      `),
    ]);

    const branchMap = new Map<
      number,
      { branchName: string; city: string; state: string }
    >();
    for (const b of branchRows || []) {
      branchMap.set(Number(b.branchCode), {
        branchName: String(b.branchName || `Branch ${b.branchCode}`),
        city: String(b.city || ""),
        state: String(b.state || ""),
      });
    }

    const rowMap = new Map<string, MonthlyDcsiAsonRow>();
    const getOrCreateRow = (r: any): MonthlyDcsiAsonRow => {
      const branchCode = Number(r.branchCode);
      const department = String(r.department || "UNASSIGNED");
      const category = String(r.category || "UNASSIGNED");
      const subCategory = String(r.subCategory || "UNASSIGNED");
      const impLocal = String(r.impLocal || "UNASSIGNED");
      const key = `${branchCode}||${department}||${category}||${subCategory}||${impLocal}`;

      let existing = rowMap.get(key);
      if (!existing) {
        const bm = branchMap.get(branchCode);
        existing = {
          id: key,
          branchCode,
          branchName: bm?.branchName || `Branch ${branchCode}`,
          city: bm?.city || "",
          state: bm?.state || "",
          department,
          category,
          subCategory,
          impLocal,
          totalSaleQty: 0,
          totalSaleVal: 0,
          totalSaleValContbPct: 0,
          Apr: createEmptyMonthMetrics("Apr"),
          May: createEmptyMonthMetrics("May"),
          Jun: createEmptyMonthMetrics("Jun"),
          Jul: createEmptyMonthMetrics("Jul"),
          Aug: createEmptyMonthMetrics("Aug"),
          Sep: createEmptyMonthMetrics("Sep"),
          Oct: createEmptyMonthMetrics("Oct"),
          Nov: createEmptyMonthMetrics("Nov"),
          Dec: createEmptyMonthMetrics("Dec"),
          Jan: createEmptyMonthMetrics("Jan"),
          Feb: createEmptyMonthMetrics("Feb"),
          Mar: createEmptyMonthMetrics("Mar"),
        };
        rowMap.set(key, existing);
      }
      return existing;
    };

    for (const r of openingRows || []) {
      const m = closingToOpeningMonth[String(r.monthYear)];
      if (!m) continue;
      const row = getOrCreateRow(r);
      row[m].osq =
        Math.round((Number(row[m].osq || 0) + Number(r.csQty || 0)) * 100) /
        100;
      row[m].osv =
        Math.round((Number(row[m].osv || 0) + Number(r.csValSp || 0)) * 100) /
        100;
    }

    // For months covered by both agg_sale_month and agg_sale_day (current + previous month),
    // pick whichever source has higher total saleQty so neither partial daily syncs nor stale monthly syncs undercount.
    const asmMonthTotals = new Map<DcsiMonth, number>();
    for (const r of asmRows || []) {
      const m = asmYmToMonth[Number(r.finYearMonth)];
      if (m)
        asmMonthTotals.set(
          m,
          (asmMonthTotals.get(m) || 0) + Number(r.saleQty || 0),
        );
    }
    const asdMonthTotals = new Map<DcsiMonth, number>();
    for (const r of asdRows || []) {
      const m = asdYmToMonth[Number(r.finYearMonth)];
      if (m)
        asdMonthTotals.set(
          m,
          (asdMonthTotals.get(m) || 0) + Number(r.saleQty || 0),
        );
    }
    const useAsdForMonth = new Set<DcsiMonth>();
    for (const m of Object.values(asdYmToMonth)) {
      if ((asdMonthTotals.get(m) || 0) > (asmMonthTotals.get(m) || 0)) {
        useAsdForMonth.add(m);
      }
    }

    for (const r of asmRows || []) {
      const m = asmYmToMonth[Number(r.finYearMonth)];
      if (!m || useAsdForMonth.has(m)) continue;
      const row = getOrCreateRow(r);
      row[m].saleQty =
        Math.round((row[m].saleQty + Number(r.saleQty || 0)) * 100) / 100;
      row[m].saleVal =
        Math.round((row[m].saleVal + Number(r.saleVal || 0)) * 100) / 100;
    }

    for (const r of asdRows || []) {
      const m = asdYmToMonth[Number(r.finYearMonth)];
      if (!m || !useAsdForMonth.has(m)) continue;
      const row = getOrCreateRow(r);
      row[m].saleQty =
        Math.round((row[m].saleQty + Number(r.saleQty || 0)) * 100) / 100;
      row[m].saleVal =
        Math.round((row[m].saleVal + Number(r.saleVal || 0)) * 100) / 100;
    }

    const allRows = Array.from(rowMap.values());
    const storeTotalSaleVal = new Map<number, number>();
    const storeMonthOsv = new Map<string, number>();
    const storeDeptMonthOsv = new Map<string, number>();
    const storeMonthSaleVal = new Map<string, number>();
    const storeDeptMonthSaleVal = new Map<string, number>();

    for (const row of allRows) {
      const bc = Number(row.branchCode);
      let rowTotalQty = 0;
      let rowTotalVal = 0;

      for (const m of activeMonths) {
        const mm = row[m];
        rowTotalQty += mm.saleQty;
        rowTotalVal += mm.saleVal;

        const smKey = `${bc}||${m}`;
        const sdmKey = `${bc}||${row.department}||${m}`;

        if (mm.osv != null) {
          storeMonthOsv.set(smKey, (storeMonthOsv.get(smKey) || 0) + mm.osv);
          storeDeptMonthOsv.set(
            sdmKey,
            (storeDeptMonthOsv.get(sdmKey) || 0) + mm.osv,
          );
        }
        storeMonthSaleVal.set(
          smKey,
          (storeMonthSaleVal.get(smKey) || 0) + mm.saleVal,
        );
        storeDeptMonthSaleVal.set(
          sdmKey,
          (storeDeptMonthSaleVal.get(sdmKey) || 0) + mm.saleVal,
        );
      }

      row.totalSaleQty = Math.round(rowTotalQty * 100) / 100;
      row.totalSaleVal = Math.round(rowTotalVal * 100) / 100;
      storeTotalSaleVal.set(
        bc,
        (storeTotalSaleVal.get(bc) || 0) + row.totalSaleVal,
      );
    }

    for (const row of allRows) {
      const bc = Number(row.branchCode);
      const stTotalVal = storeTotalSaleVal.get(bc) || 0;
      row.totalSaleValContbPct =
        stTotalVal > 0
          ? Math.round((row.totalSaleVal / stTotalVal) * 100 * 10000) / 10000
          : 0;

      for (const m of DCSI_MONTHS) {
        const mm = row[m];
        const smKey = `${bc}||${m}`;
        const sdmKey = `${bc}||${row.department}||${m}`;

        if (mm.osv != null) {
          const sOsv = storeMonthOsv.get(smKey) || 0;
          const sdOsv = storeDeptMonthOsv.get(sdmKey) || 0;
          mm.stockContbPct =
            sOsv > 0 ? Math.round((mm.osv / sOsv) * 100 * 10000) / 10000 : 0;
          mm.deptOsvContbPct =
            sdOsv > 0 ? Math.round((mm.osv / sdOsv) * 100 * 10000) / 10000 : 0;
        }

        const sSale = storeMonthSaleVal.get(smKey) || 0;
        const sdSale = storeDeptMonthSaleVal.get(sdmKey) || 0;
        mm.saleValContbPct =
          sSale > 0
            ? Math.round((mm.saleVal / sSale) * 100 * 10000) / 10000
            : 0;
        mm.deptSaleValContbPct =
          sdSale > 0
            ? Math.round((mm.saleVal / sdSale) * 100 * 10000) / 10000
            : 0;
      }
    }

    const stagingTable = "monthly_dcsi_ason_summary_staging";

    await prisma.$executeRaw(
      Prisma.raw(`
      IF OBJECT_ID('${stagingTable}', 'U') IS NOT NULL
        DROP TABLE ${stagingTable};
      CREATE TABLE ${stagingTable} (
        ${getDcsiSummaryTableBodySql()}
      );
    `),
    );

    const bulkPool = new sql.ConnectionPool(buildMssqlConfig());
    try {
      const insertStartMs = Date.now();
      await bulkPool.connect();

      const buildBulkTable = (slice: MonthlyDcsiAsonRow[]) => {
        const table = new sql.Table(stagingTable);
        table.create = false;
        table.columns.add("row_key", sql.NVarChar(500), { nullable: false });
        table.columns.add("branch_code", sql.Int, { nullable: false });
        table.columns.add("branch_name", sql.NVarChar(255), { nullable: true });
        table.columns.add("city", sql.NVarChar(150), { nullable: true });
        table.columns.add("state", sql.NVarChar(150), { nullable: true });
        table.columns.add("department", sql.NVarChar(150), { nullable: false });
        table.columns.add("category", sql.NVarChar(150), { nullable: false });
        table.columns.add("sub_category", sql.NVarChar(200), {
          nullable: false,
        });
        table.columns.add("imp_local", sql.NVarChar(50), { nullable: false });
        table.columns.add("total_sale_qty", sql.Float, { nullable: false });
        table.columns.add("total_sale_val", sql.Float, { nullable: false });
        table.columns.add("total_sale_val_contb_pct", sql.Float, {
          nullable: false,
        });

        for (const m of DCSI_MONTHS) {
          const p = m.toLowerCase();
          table.columns.add(`${p}_osq`, sql.Float, { nullable: true });
          table.columns.add(`${p}_osv`, sql.Float, { nullable: true });
          table.columns.add(`${p}_stock_contb_pct`, sql.Float, {
            nullable: true,
          });
          table.columns.add(`${p}_dept_osv_contb_pct`, sql.Float, {
            nullable: true,
          });
          table.columns.add(`${p}_stiq`, sql.Float, { nullable: true });
          table.columns.add(`${p}_stiv`, sql.Float, { nullable: true });
          table.columns.add(`${p}_sale_qty`, sql.Float, { nullable: false });
          table.columns.add(`${p}_sale_val`, sql.Float, { nullable: false });
          table.columns.add(`${p}_sale_val_contb_pct`, sql.Float, {
            nullable: false,
          });
          table.columns.add(`${p}_dept_sale_val_contb_pct`, sql.Float, {
            nullable: false,
          });
        }

        const numOrNull = (v: number | null) =>
          v == null || !Number.isFinite(Number(v)) ? null : Number(v);

        for (const r of slice) {
          const monthVals = DCSI_MONTHS.flatMap((m) => {
            const mm = r[m];
            return [
              numOrNull(mm.osq),
              numOrNull(mm.osv),
              numOrNull(mm.stockContbPct),
              numOrNull(mm.deptOsvContbPct),
              null,
              null,
              toFiniteNumber(mm.saleQty),
              toFiniteNumber(mm.saleVal),
              toFiniteNumber(mm.saleValContbPct),
              toFiniteNumber(mm.deptSaleValContbPct),
            ];
          });

          table.rows.add(
            String(r.id).slice(0, 500),
            toFiniteNumber(r.branchCode),
            String(r.branchName || "").slice(0, 255),
            String(r.city || "").slice(0, 150),
            String(r.state || "").slice(0, 150),
            String(r.department || "UNASSIGNED").slice(0, 150),
            String(r.category || "UNASSIGNED").slice(0, 150),
            String(r.subCategory || "UNASSIGNED").slice(0, 200),
            String(r.impLocal || "LOCAL").slice(0, 50),
            toFiniteNumber(r.totalSaleQty),
            toFiniteNumber(r.totalSaleVal),
            toFiniteNumber(r.totalSaleValContbPct),
            ...monthVals,
          );
        }

        return table;
      };

      const bulkChunkSize = 25000;
      const totalChunks = Math.ceil(allRows.length / bulkChunkSize);
      console.log(
        `[MonthlyDcsiAson] Bulk-loading ${allRows.length} summary rows into staging in ${totalChunks} chunks (query+build ${insertStartMs - startMs}ms)...`,
      );

      for (let i = 0; i < allRows.length; i += bulkChunkSize) {
        const slice = allRows.slice(i, i + bulkChunkSize);
        const chunkIdx = Math.floor(i / bulkChunkSize) + 1;
        await withDbRetry(
          () => bulkPool.request().bulk(buildBulkTable(slice)),
          `monthly_dcsi_ason_summary_staging bulk ${chunkIdx}/${totalChunks}`,
        );
      }

      console.log(
        `[MonthlyDcsiAson] Bulk-loaded ${allRows.length} rows into staging in ${Date.now() - insertStartMs}ms. Building indexes and swapping...`,
      );

      // Build indexes on staging before swap so readers never hit an unindexed table
      await withDbRetry(
        () =>
          prisma.$executeRaw(
            Prisma.raw(getDcsiSummaryIndexesSql(stagingTable)),
          ),
        "monthly_dcsi_ason_summary_staging indexes",
      );

      // Atomic swap: drop live table and rename staging -> live in one transaction
      await withDbRetry(
        () =>
          prisma.$executeRaw(
            Prisma.raw(`
            BEGIN TRAN;
            IF OBJECT_ID('monthly_dcsi_ason_summary', 'U') IS NOT NULL
              DROP TABLE monthly_dcsi_ason_summary;
            EXEC sp_rename '${stagingTable}', 'monthly_dcsi_ason_summary';
            COMMIT TRAN;
          `),
          ),
        "monthly_dcsi_ason_summary swap",
      );
    } catch (err) {
      await prisma
        .$executeRaw(
          Prisma.raw(`
        IF OBJECT_ID('${stagingTable}', 'U') IS NOT NULL
          DROP TABLE ${stagingTable};
      `),
        )
        .catch(() => {});
      throw err;
    } finally {
      await bulkPool.close().catch(() => {});
    }

    summaryPopulated = true;
    console.log(
      `[MonthlyDcsiAson] Refreshed monthly_dcsi_ason_summary with ${allRows.length} rows in ${Date.now() - startMs}ms`,
    );
    return allRows.length;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

function buildSummaryWhere(
  filters: MonthlyDcsiAsonFilters,
  selectedMonths: DcsiMonth[] = [],
): Prisma.Sql {
  const conditions: Prisma.Sql[] = [];

  const branches = toArray(filters.branches)
    .map((b) => Number(b))
    .filter((n) => !Number.isNaN(n));
  if (branches.length > 0) {
    conditions.push(Prisma.sql`branch_code IN (${Prisma.join(branches)})`);
  }

  const states = toArray(filters.states);
  if (states.length > 0) {
    conditions.push(Prisma.sql`state IN (${Prisma.join(states)})`);
  }

  const cities = toArray(filters.cities);
  if (cities.length > 0) {
    conditions.push(Prisma.sql`city IN (${Prisma.join(cities)})`);
  }

  const departments = toArray(filters.departments);
  if (departments.length > 0) {
    conditions.push(Prisma.sql`department IN (${Prisma.join(departments)})`);
  }

  const categories = toArray(filters.categories);
  if (categories.length > 0) {
    conditions.push(Prisma.sql`category IN (${Prisma.join(categories)})`);
  }

  const subcategories = toArray(filters.subcategories);
  if (subcategories.length > 0) {
    conditions.push(
      Prisma.sql`sub_category IN (${Prisma.join(subcategories)})`,
    );
  }

  const sourcingList = toArray(filters.sourcing).map((s) => s.toUpperCase());
  if (sourcingList.length > 0) {
    conditions.push(Prisma.sql`imp_local IN (${Prisma.join(sourcingList)})`);
  }

  if (filters.search && filters.search.trim()) {
    const qPattern = `%${filters.search.trim()}%`;
    conditions.push(Prisma.sql`(
      CAST(branch_code AS varchar(20)) LIKE ${qPattern}
      OR branch_name LIKE ${qPattern}
      OR city LIKE ${qPattern}
      OR state LIKE ${qPattern}
      OR department LIKE ${qPattern}
      OR category LIKE ${qPattern}
      OR sub_category LIKE ${qPattern}
      OR imp_local LIKE ${qPattern}
    )`);
  }

  if (selectedMonths.length > 0) {
    const monthConds = selectedMonths.map((m) => {
      const p = m.toLowerCase();
      return m === "Apr"
        ? `(${p}_sale_qty <> 0 OR ${p}_sale_val <> 0)`
        : `((${p}_osq IS NOT NULL AND ${p}_osq <> 0) OR (${p}_osv IS NOT NULL AND ${p}_osv <> 0) OR ${p}_sale_qty <> 0 OR ${p}_sale_val <> 0)`;
    });
    conditions.push(Prisma.raw(`(${monthConds.join(" OR ")})`));
  }

  return conditions.length > 0
    ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
    : Prisma.empty;
}

function mapSummaryRow(
  r: any,
  selectedMonths: DcsiMonth[] = [],
): MonthlyDcsiAsonRow {
  const hasMonthFilter = selectedMonths.length > 0;
  const totalSaleQty = hasMonthFilter
    ? selectedMonths.reduce(
        (acc, m) => acc + Number(r[`${m.toLowerCase()}_sale_qty`] || 0),
        0,
      )
    : Number(r.total_sale_qty || 0);
  const totalSaleVal = hasMonthFilter
    ? selectedMonths.reduce(
        (acc, m) => acc + Number(r[`${m.toLowerCase()}_sale_val`] || 0),
        0,
      )
    : Number(r.total_sale_val || 0);
  const totalSaleValContbPct =
    selectedMonths.length === 1
      ? Number(r[`${selectedMonths[0].toLowerCase()}_sale_val_contb_pct`] || 0)
      : Number(r.total_sale_val_contb_pct || 0);

  const row: any = {
    id: String(r.row_key),
    branchCode: Number(r.branch_code),
    branchName: String(r.branch_name || ""),
    city: String(r.city || ""),
    state: String(r.state || ""),
    department: String(r.department || ""),
    category: String(r.category || ""),
    subCategory: String(r.sub_category || ""),
    impLocal: String(r.imp_local || ""),
    totalSaleQty: Math.round(totalSaleQty * 100) / 100,
    totalSaleVal: Math.round(totalSaleVal * 100) / 100,
    totalSaleValContbPct,
  };

  for (const m of DCSI_MONTHS) {
    const p = m.toLowerCase();
    row[m] = {
      osq: r[`${p}_osq`] != null ? Number(r[`${p}_osq`]) : null,
      osv: r[`${p}_osv`] != null ? Number(r[`${p}_osv`]) : null,
      stockContbPct:
        r[`${p}_stock_contb_pct`] != null
          ? Number(r[`${p}_stock_contb_pct`])
          : null,
      deptOsvContbPct:
        r[`${p}_dept_osv_contb_pct`] != null
          ? Number(r[`${p}_dept_osv_contb_pct`])
          : null,
      stiq: r[`${p}_stiq`] != null ? Number(r[`${p}_stiq`]) : null,
      stiv: r[`${p}_stiv`] != null ? Number(r[`${p}_stiv`]) : null,
      saleQty: Number(r[`${p}_sale_qty`] || 0),
      saleVal: Number(r[`${p}_sale_val`] || 0),
      saleValContbPct: Number(r[`${p}_sale_val_contb_pct`] || 0),
      deptSaleValContbPct: Number(r[`${p}_dept_sale_val_contb_pct`] || 0),
    };
  }
  return row as MonthlyDcsiAsonRow;
}

async function prepareSummaryQueryContext(
  filters: MonthlyDcsiAsonFilters = {},
) {
  await ensureMonthlyDcsiAsonSummaryTable();

  if (filters.refresh) {
    await refreshMonthlyDcsiAsonSummary();
  } else if (!summaryPopulated) {
    const cntRes = await prisma.$queryRaw<any[]>(
      Prisma.sql`SELECT TOP 1 1 AS hasRow FROM monthly_dcsi_ason_summary WITH (NOLOCK);`,
    );
    if (!cntRes || cntRes.length === 0) {
      await refreshMonthlyDcsiAsonSummary();
    } else {
      summaryPopulated = true;
    }
  }

  const { activeMonths } = getDynamicDcsiFiscalContext();
  const rawMonths = [
    ...toArray(filters.months),
    ...toArray(filters.month),
  ].filter((m) => m.toUpperCase() !== "ALL");
  const requestedSet = new Set(rawMonths.map((m) => m.toLowerCase()));
  const selectedMonths =
    requestedSet.size > 0
      ? activeMonths.filter((m) => requestedSet.has(m.toLowerCase()))
      : [];
  const targetMonths =
    selectedMonths.length > 0 ? selectedMonths : activeMonths;
  const whereSql = buildSummaryWhere(filters, selectedMonths);

  const totalSaleQtyExpr = Prisma.raw(
    selectedMonths.length > 0
      ? `(${selectedMonths.map((m) => `ISNULL(SUM(${m.toLowerCase()}_sale_qty), 0)`).join(" + ")})`
      : `ISNULL(SUM(total_sale_qty), 0)`,
  );
  const totalSaleValExpr = Prisma.raw(
    selectedMonths.length > 0
      ? `(${selectedMonths.map((m) => `ISNULL(SUM(${m.toLowerCase()}_sale_val), 0)`).join(" + ")})`
      : `ISNULL(SUM(total_sale_val), 0)`,
  );
  const orderBySaleValExpr = Prisma.raw(
    selectedMonths.length > 0
      ? `(${selectedMonths.map((m) => `${m.toLowerCase()}_sale_val`).join(" + ")})`
      : `total_sale_val`,
  );

  const sumColsSql = Prisma.raw(
    targetMonths
      .map((m) => {
        const p = m.toLowerCase();
        return `
      ${m === "Apr" ? "NULL" : `SUM(${p}_osq)`} AS ${p}_osq,
      ${m === "Apr" ? "NULL" : `SUM(${p}_osv)`} AS ${p}_osv,
      SUM(${p}_sale_qty) AS ${p}_sale_qty,
      SUM(${p}_sale_val) AS ${p}_sale_val
    `;
      })
      .join(",\n"),
  );

  const totalsRes = await prisma.$queryRaw<any[]>(Prisma.sql`
    SELECT
      COUNT(*) AS totalRecords,
      ${totalSaleQtyExpr} AS total_sale_qty,
      ${totalSaleValExpr} AS total_sale_val,
      ${sumColsSql}
    FROM monthly_dcsi_ason_summary WITH (NOLOCK)
    ${whereSql};
  `);

  const tot = totalsRes?.[0] || {};
  const totalRecords = Number(tot.totalRecords || 0);

  let grandTotal: MonthlyDcsiAsonRow | null = null;
  if (totalRecords > 0) {
    const gt: any = {
      id: "grand-total",
      branchCode: "",
      branchName: `GRAND TOTAL (${totalRecords.toLocaleString()} rows)`,
      city: "",
      state: "",
      department: "",
      category: "",
      subCategory: "",
      impLocal: "",
      totalSaleQty: Math.round(Number(tot.total_sale_qty || 0) * 100) / 100,
      totalSaleVal: Math.round(Number(tot.total_sale_val || 0) * 100) / 100,
      totalSaleValContbPct: 0,
    };
    for (const m of DCSI_MONTHS) {
      const p = m.toLowerCase();
      gt[m] = {
        osq:
          tot[`${p}_osq`] != null
            ? Math.round(Number(tot[`${p}_osq`]) * 100) / 100
            : null,
        osv:
          tot[`${p}_osv`] != null
            ? Math.round(Number(tot[`${p}_osv`]) * 100) / 100
            : null,
        stockContbPct: null,
        deptOsvContbPct: null,
        stiq: null,
        stiv: null,
        saleQty: Math.round(Number(tot[`${p}_sale_qty`] || 0) * 100) / 100,
        saleVal: Math.round(Number(tot[`${p}_sale_val`] || 0) * 100) / 100,
        saleValContbPct: 0,
        deptSaleValContbPct: 0,
      };
    }
    grandTotal = gt as MonthlyDcsiAsonRow;
  }

  return {
    activeMonths,
    selectedMonths,
    targetMonths,
    whereSql,
    orderBySaleValExpr,
    totalRecords,
    grandTotal,
  };
}

export async function getMonthlyDcsiAsonData(
  filters: MonthlyDcsiAsonFilters = {},
) {
  const {
    activeMonths,
    selectedMonths,
    whereSql,
    orderBySaleValExpr,
    totalRecords,
    grandTotal,
  } = await prepareSummaryQueryContext(filters);

  const isExport = Boolean(filters.isExport);
  const page = isExport ? 1 : Math.max(1, Number(filters.page || 1));
  const limit = isExport
    ? 500000
    : Math.min(2000, Math.max(1, Number(filters.limit || 100)));
  const offset = (page - 1) * limit;

  const pageRows = isExport
    ? await prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT *
        FROM monthly_dcsi_ason_summary WITH (NOLOCK)
        ${whereSql}
        ORDER BY branch_code ASC, ${orderBySaleValExpr} DESC;
      `)
    : await prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT *
        FROM monthly_dcsi_ason_summary WITH (NOLOCK)
        ${whereSql}
        ORDER BY branch_code ASC, ${orderBySaleValExpr} DESC
        OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY;
      `);

  const totalPages = Math.ceil(totalRecords / limit);
  const rows = (pageRows || []).map((r) => mapSummaryRow(r, selectedMonths));

  return {
    rows,
    allRowsCount: totalRecords,
    grandTotal,
    summaryMetrics: {
      totalRecords,
      totalSaleQty: grandTotal ? grandTotal.totalSaleQty : 0,
      totalSaleVal: grandTotal ? grandTotal.totalSaleVal : 0,
      currentPage: page,
      totalPages,
      hasMore: page < totalPages,
      limit,
      months: activeMonths,
      selectedMonths,
    },
  };
}

function escapeCsvField(val: any): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportMonthlyDcsiAsonExcelStream(
  res: Response,
  filters: MonthlyDcsiAsonFilters & { format?: string } = {},
) {
  const {
    activeMonths,
    selectedMonths,
    whereSql,
    orderBySaleValExpr,
    totalRecords,
    grandTotal,
  } = await prepareSummaryQueryContext(filters);

  const exportMonths: DcsiMonth[] =
    selectedMonths.length > 0 ? selectedMonths : activeMonths;

  const headers: string[] = [
    "Branch_Code",
    "Branch_Name",
    "City",
    "State",
    "Department",
    "Category",
    "Sub_Category",
    "Imp_Local",
    "Total_Sale_Qty",
    "Total_Sale_Val",
    "Total_Sale_Val_Contb%",
  ];

  const colWidths = [12, 28, 14, 14, 18, 20, 24, 12, 16, 18, 20];

  for (const m of exportMonths) {
    headers.push(
      `${m}_OSQ`,
      `${m}_OSV`,
      `${m}_Stock Contb%`,
      `${m}_Dept OSV Contb%`,
      `${m}_STIQ`,
      `${m}_STIV`,
      `${m}_Sale Qty`,
      `${m}_Sale Val`,
      `${m}_Sale Val Contb%`,
      `${m}_Dept Sale Val Contb%`,
    );
    colWidths.push(12, 16, 16, 18, 12, 16, 14, 16, 18, 20);
  }

  const toRowArray = (r: MonthlyDcsiAsonRow, isTotal = false): any[] => {
    const arr: any[] = [
      isTotal ? "" : r.branchCode,
      isTotal ? "" : r.branchName,
      isTotal ? "" : r.city,
      isTotal ? "" : r.state,
      isTotal ? "" : r.department,
      isTotal ? "" : r.category,
      isTotal ? "" : r.subCategory,
      isTotal ? "" : r.impLocal,
      r.totalSaleQty,
      r.totalSaleVal,
      isTotal ? "" : r.totalSaleValContbPct,
    ];
    for (const m of exportMonths) {
      arr.push(
        r[m].osq ?? "",
        r[m].osv ?? "",
        isTotal ? "" : (r[m].stockContbPct ?? ""),
        isTotal ? "" : (r[m].deptOsvContbPct ?? ""),
        r[m].stiq ?? "",
        r[m].stiv ?? "",
        r[m].saleQty,
        r[m].saleVal,
        isTotal ? "" : r[m].saleValContbPct,
        isTotal ? "" : r[m].deptSaleValContbPct,
      );
    }
    return arr;
  };

  const totalArr = grandTotal
    ? toRowArray(grandTotal, true)
    : headers.map(() => "");
  const CHUNK_SIZE = 2500;
  const isCsv = String(filters.format || "").toLowerCase() === "csv";

  if (isCsv) {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="monthly_dcsi_ason.csv"`,
    );
    res.write("\uFEFF");
    res.write(totalArr.map(escapeCsvField).join(",") + "\r\n");
    res.write(headers.map(escapeCsvField).join(",") + "\r\n");

    for (let offset = 0; offset < totalRecords; offset += CHUNK_SIZE) {
      const chunkRows = await prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT *
        FROM monthly_dcsi_ason_summary WITH (NOLOCK)
        ${whereSql}
        ORDER BY branch_code ASC, ${orderBySaleValExpr} DESC
        OFFSET ${offset} ROWS FETCH NEXT ${CHUNK_SIZE} ROWS ONLY;
      `);
      if (!chunkRows || chunkRows.length === 0) break;
      const lines = chunkRows.map((raw) =>
        toRowArray(mapSummaryRow(raw, selectedMonths), false)
          .map(escapeCsvField)
          .join(","),
      );
      res.write(lines.join("\r\n") + "\r\n");
    }

    res.end();
    return;
  }

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="monthly_dcsi_ason.xlsx"`,
  );

  // Disable sharedStrings so WorkbookWriter streams inline strings in O(1) memory without global deduplication
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: res,
    useStyles: true,
    useSharedStrings: false,
  });
  const sheet = workbook.addWorksheet("Monthly DCSI Ason", {
    views: [{ state: "frozen", xSplit: 2, ySplit: 3 }],
  });

  sheet.columns = colWidths.map((w) => ({ width: w }));

  const filterSummary = formatActiveFiltersSummary([
    { label: "Branches", value: filters.branches },
    { label: "States", value: filters.states },
    { label: "Cities", value: filters.cities },
    { label: "Departments", value: filters.departments },
    { label: "Categories", value: filters.categories },
    { label: "Subcategories", value: filters.subcategories },
    { label: "Sourcing", value: filters.sourcing },
    { label: "Months", value: filters.months || filters.month },
    { label: "Search", value: filters.search },
  ]);
  addActiveFiltersRow(sheet, filterSummary, headers.length, {
    streaming: true,
  });

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFD0D7DE" } },
    left: { style: "thin", color: { argb: "FFD0D7DE" } },
    bottom: { style: "thin", color: { argb: "FFD0D7DE" } },
    right: { style: "thin", color: { argb: "FFD0D7DE" } },
  };

  // Row 1: Grand Total row (grey fill on metric columns)
  const row1 = sheet.addRow(totalArr);
  row1.height = 20;
  row1.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    cell.font = { bold: true, size: 10, color: { argb: "FF111827" } };
    cell.border = thinBorder;
    if (colNumber > 8) {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFD9D9D9" },
      };
      cell.alignment = { horizontal: "right", vertical: "middle" };
    }
  });
  row1.commit();

  // Row 2: Header row (peach fill for cols 1-8, light blue fill for cols 9+)
  const row2 = sheet.addRow(headers);
  row2.height = 26;
  row2.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    cell.font = { bold: true, size: 10, color: { argb: "FF111827" } };
    cell.border = thinBorder;
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: colNumber <= 8 ? "FFF8CBAD" : "FFBDD7EE" },
    };
  });
  row2.commit();

  // Row 3+: Stream all data rows in DB chunks so memory stays flat and bytes flush immediately
  for (let offset = 0; offset < totalRecords; offset += CHUNK_SIZE) {
    const chunkRows = await prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT *
      FROM monthly_dcsi_ason_summary WITH (NOLOCK)
      ${whereSql}
      ORDER BY branch_code ASC, ${orderBySaleValExpr} DESC
      OFFSET ${offset} ROWS FETCH NEXT ${CHUNK_SIZE} ROWS ONLY;
    `);
    if (!chunkRows || chunkRows.length === 0) break;
    for (const raw of chunkRows) {
      const dataRow = sheet.addRow(
        toRowArray(mapSummaryRow(raw, selectedMonths), false),
      );
      dataRow.commit();
    }
  }

  await workbook.commit();
}
