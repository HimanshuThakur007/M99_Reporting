import type { Response } from "express";
import ExcelJS from "exceljs";
import prisma from "../../../database/prisma";

export const DCSI_MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"] as const;
export type DcsiMonth = (typeof DCSI_MONTHS)[number];

export interface MonthlyDcsiAsonFilters {
  branches?: string | string[];
  states?: string | string[];
  cities?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  sourcing?: string | string[];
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
}

function escapeSql(val: string): string {
  return String(val).replace(/'/g, "''");
}

function toArray(val?: string | string[]): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : String(val).split(",");
  return raw.map((s) => s.trim()).filter(Boolean);
}

const CLOSING_TO_OPENING_MONTH: Record<string, DcsiMonth> = {
  "2026-04": "May",
  "2026-05": "Jun",
  "2026-06": "Jul",
  "2026-07": "Aug",
  "2026-08": "Sep",
  "2026-09": "Oct",
  "2026-10": "Nov",
};

const SALE_YM_TO_MONTH: Record<number, DcsiMonth> = {
  202604: "Apr",
  202605: "May",
  202606: "Jun",
  202607: "Jul",
  202608: "Aug",
  202609: "Sep",
  202610: "Oct",
  202611: "Nov",
};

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

export async function ensureMonthlyDcsiAsonSummaryTable() {
  if (tableEnsured) return;
  const monthColsSql = DCSI_MONTHS.map((m) => {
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

  await prisma.$executeRawUnsafe(`
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'monthly_dcsi_ason_summary')
    BEGIN
      CREATE TABLE monthly_dcsi_ason_summary (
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
        ${monthColsSql},
        updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX idx_dcsi_summary_branch_val ON monthly_dcsi_ason_summary (branch_code, total_sale_val DESC);
      CREATE INDEX idx_dcsi_summary_dept ON monthly_dcsi_ason_summary (department);
      CREATE INDEX idx_dcsi_summary_cat ON monthly_dcsi_ason_summary (category);
      CREATE INDEX idx_dcsi_summary_subcat ON monthly_dcsi_ason_summary (sub_category);
      CREATE INDEX idx_dcsi_summary_imp ON monthly_dcsi_ason_summary (imp_local);
    END
  `);
  tableEnsured = true;
}

export async function refreshMonthlyDcsiAsonSummary(): Promise<number> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const startMs = Date.now();
    await ensureMonthlyDcsiAsonSummaryTable();

    const [branchRows, openingRows, asmRows, asdRows] = await Promise.all([
      prisma.$queryRawUnsafe<any[]>(`
        SELECT
          branch_code AS branchCode,
          COALESCE(NULLIF(LTRIM(RTRIM(branch_name)), ''), CONCAT('Branch ', branch_code)) AS branchName,
          ISNULL(city, '') AS city,
          ISNULL(state, '') AS state
        FROM branch_master WITH (NOLOCK);
      `),
      prisma.$queryRawUnsafe<any[]>(`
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
        WHERE mcs.month_year IN ('2026-04','2026-05','2026-06','2026-07','2026-08','2026-09','2026-10')
        GROUP BY
          mcs.branch_code,
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED'),
          COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED'),
          COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED'),
          CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END,
          mcs.month_year
        OPTION (HASH GROUP, HASH JOIN);
      `),
      prisma.$queryRawUnsafe<any[]>(`
        SELECT
          a.store_code AS branchCode,
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED') AS department,
          COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED') AS category,
          COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED') AS subCategory,
          CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END AS impLocal,
          a.fin_year_month AS finYearMonth,
          SUM(a.sale_qty) AS saleQty,
          SUM(a.net_sale_incl_coupon) AS saleVal
        FROM agg_sale_month a WITH (NOLOCK)
        LEFT JOIN items it WITH (NOLOCK) ON a.item_code = it.item_code
        WHERE a.fin_year_month IN (202604, 202605, 202606, 202607, 202608)
        GROUP BY
          a.store_code,
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED'),
          COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED'),
          COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED'),
          CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END,
          a.fin_year_month
        OPTION (HASH GROUP, HASH JOIN);
      `),
      prisma.$queryRawUnsafe<any[]>(`
        SELECT
          a.store_code AS branchCode,
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED') AS department,
          COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'UNASSIGNED') AS category,
          COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED') AS subCategory,
          CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END AS impLocal,
          (YEAR(a.sale_date) * 100 + MONTH(a.sale_date)) AS finYearMonth,
          SUM(a.sale_qty) AS saleQty,
          SUM(a.net_sale_incl_coupon) AS saleVal
        FROM agg_sale_day a WITH (NOLOCK)
        LEFT JOIN items it WITH (NOLOCK) ON a.item_code = it.item_code
        WHERE a.sale_date >= '2026-09-01' AND a.sale_date <= '2026-11-30'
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

    const branchMap = new Map<number, { branchName: string; city: string; state: string }>();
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
        };
        rowMap.set(key, existing);
      }
      return existing;
    };

    for (const r of openingRows || []) {
      const m = CLOSING_TO_OPENING_MONTH[String(r.monthYear)];
      if (!m) continue;
      const row = getOrCreateRow(r);
      row[m].osq = Math.round((Number(row[m].osq || 0) + Number(r.csQty || 0)) * 100) / 100;
      row[m].osv = Math.round((Number(row[m].osv || 0) + Number(r.csValSp || 0)) * 100) / 100;
    }

    for (const r of [...(asmRows || []), ...(asdRows || [])]) {
      const m = SALE_YM_TO_MONTH[Number(r.finYearMonth)];
      if (!m) continue;
      const row = getOrCreateRow(r);
      row[m].saleQty = Math.round((row[m].saleQty + Number(r.saleQty || 0)) * 100) / 100;
      row[m].saleVal = Math.round((row[m].saleVal + Number(r.saleVal || 0)) * 100) / 100;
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

      for (const m of DCSI_MONTHS) {
        const mm = row[m];
        rowTotalQty += mm.saleQty;
        rowTotalVal += mm.saleVal;

        const smKey = `${bc}||${m}`;
        const sdmKey = `${bc}||${row.department}||${m}`;

        if (mm.osv != null) {
          storeMonthOsv.set(smKey, (storeMonthOsv.get(smKey) || 0) + mm.osv);
          storeDeptMonthOsv.set(sdmKey, (storeDeptMonthOsv.get(sdmKey) || 0) + mm.osv);
        }
        storeMonthSaleVal.set(smKey, (storeMonthSaleVal.get(smKey) || 0) + mm.saleVal);
        storeDeptMonthSaleVal.set(sdmKey, (storeDeptMonthSaleVal.get(sdmKey) || 0) + mm.saleVal);
      }

      row.totalSaleQty = Math.round(rowTotalQty * 100) / 100;
      row.totalSaleVal = Math.round(rowTotalVal * 100) / 100;
      storeTotalSaleVal.set(bc, (storeTotalSaleVal.get(bc) || 0) + row.totalSaleVal);
    }

    for (const row of allRows) {
      const bc = Number(row.branchCode);
      const stTotalVal = storeTotalSaleVal.get(bc) || 0;
      row.totalSaleValContbPct =
        stTotalVal > 0 ? Math.round((row.totalSaleVal / stTotalVal) * 100 * 10000) / 10000 : 0;

      for (const m of DCSI_MONTHS) {
        const mm = row[m];
        const smKey = `${bc}||${m}`;
        const sdmKey = `${bc}||${row.department}||${m}`;

        if (mm.osv != null) {
          const sOsv = storeMonthOsv.get(smKey) || 0;
          const sdOsv = storeDeptMonthOsv.get(sdmKey) || 0;
          mm.stockContbPct = sOsv > 0 ? Math.round((mm.osv / sOsv) * 100 * 10000) / 10000 : 0;
          mm.deptOsvContbPct = sdOsv > 0 ? Math.round((mm.osv / sdOsv) * 100 * 10000) / 10000 : 0;
        }

        const sSale = storeMonthSaleVal.get(smKey) || 0;
        const sdSale = storeDeptMonthSaleVal.get(sdmKey) || 0;
        mm.saleValContbPct = sSale > 0 ? Math.round((mm.saleVal / sSale) * 100 * 10000) / 10000 : 0;
        mm.deptSaleValContbPct =
          sdSale > 0 ? Math.round((mm.saleVal / sdSale) * 100 * 10000) / 10000 : 0;
      }
    }

    const monthColNames = DCSI_MONTHS.flatMap((m) => {
      const p = m.toLowerCase();
      return [
        `${p}_osq`,
        `${p}_osv`,
        `${p}_stock_contb_pct`,
        `${p}_dept_osv_contb_pct`,
        `${p}_stiq`,
        `${p}_stiv`,
        `${p}_sale_qty`,
        `${p}_sale_val`,
        `${p}_sale_val_contb_pct`,
        `${p}_dept_sale_val_contb_pct`,
      ];
    }).join(", ");

    const numOrNull = (v: number | null) => (v == null ? "NULL" : Number(v));

    await prisma.$executeRawUnsafe(`TRUNCATE TABLE monthly_dcsi_ason_summary;`);

    const chunkSize = 500;
    const totalChunks = Math.ceil(allRows.length / chunkSize);
    console.log(`[MonthlyDcsiAson] Inserting ${allRows.length} summary rows in ${totalChunks} sequential chunks...`);

    for (let i = 0; i < allRows.length; i += chunkSize) {
      const slice = allRows.slice(i, i + chunkSize);
      const valuesSql = slice
        .map((r) => {
          const mVals = DCSI_MONTHS.map((m) => {
            const mm = r[m];
            return `${numOrNull(mm.osq)}, ${numOrNull(mm.osv)}, ${numOrNull(mm.stockContbPct)}, ${numOrNull(mm.deptOsvContbPct)}, NULL, NULL, ${mm.saleQty}, ${mm.saleVal}, ${mm.saleValContbPct}, ${mm.deptSaleValContbPct}`;
          }).join(", ");

          return `('${escapeSql(r.id)}', ${Number(r.branchCode)}, '${escapeSql(r.branchName)}', '${escapeSql(r.city)}', '${escapeSql(r.state)}', '${escapeSql(r.department)}', '${escapeSql(r.category)}', '${escapeSql(r.subCategory)}', '${escapeSql(r.impLocal)}', ${r.totalSaleQty}, ${r.totalSaleVal}, ${r.totalSaleValContbPct}, ${mVals})`;
        })
        .join(",\n");

      await prisma.$executeRawUnsafe(`
        INSERT INTO monthly_dcsi_ason_summary (
          row_key, branch_code, branch_name, city, state, department, category, sub_category, imp_local,
          total_sale_qty, total_sale_val, total_sale_val_contb_pct, ${monthColNames}
        ) VALUES
        ${valuesSql};
      `);
    }

    summaryPopulated = true;
    console.log(
      `[MonthlyDcsiAson] Refreshed monthly_dcsi_ason_summary with ${allRows.length} rows in ${Date.now() - startMs}ms`
    );
    return allRows.length;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

function buildSummaryWhere(filters: MonthlyDcsiAsonFilters): string {
  const conditions: string[] = [];

  const branches = toArray(filters.branches)
    .map((b) => Number(b))
    .filter((n) => !Number.isNaN(n));
  if (branches.length > 0) {
    conditions.push(`branch_code IN (${branches.join(",")})`);
  }

  const states = toArray(filters.states);
  if (states.length > 0) {
    conditions.push(`state IN (${states.map((s) => `'${escapeSql(s)}'`).join(",")})`);
  }

  const cities = toArray(filters.cities);
  if (cities.length > 0) {
    conditions.push(`city IN (${cities.map((c) => `'${escapeSql(c)}'`).join(",")})`);
  }

  const departments = toArray(filters.departments);
  if (departments.length > 0) {
    conditions.push(`department IN (${departments.map((d) => `'${escapeSql(d)}'`).join(",")})`);
  }

  const categories = toArray(filters.categories);
  if (categories.length > 0) {
    conditions.push(`category IN (${categories.map((c) => `'${escapeSql(c)}'`).join(",")})`);
  }

  const subcategories = toArray(filters.subcategories);
  if (subcategories.length > 0) {
    conditions.push(`sub_category IN (${subcategories.map((s) => `'${escapeSql(s)}'`).join(",")})`);
  }

  const sourcingList = toArray(filters.sourcing);
  if (sourcingList.length > 0) {
    conditions.push(
      `imp_local IN (${sourcingList.map((s) => `'${escapeSql(s.toUpperCase())}'`).join(",")})`
    );
  }

  if (filters.search && filters.search.trim()) {
    const q = escapeSql(filters.search.trim());
    conditions.push(`(
      CAST(branch_code AS varchar(20)) LIKE '%${q}%'
      OR branch_name LIKE '%${q}%'
      OR city LIKE '%${q}%'
      OR state LIKE '%${q}%'
      OR department LIKE '%${q}%'
      OR category LIKE '%${q}%'
      OR sub_category LIKE '%${q}%'
      OR imp_local LIKE '%${q}%'
    )`);
  }

  return conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
}

function mapSummaryRow(r: any): MonthlyDcsiAsonRow {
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
    totalSaleQty: Number(r.total_sale_qty || 0),
    totalSaleVal: Number(r.total_sale_val || 0),
    totalSaleValContbPct: Number(r.total_sale_val_contb_pct || 0),
  };

  for (const m of DCSI_MONTHS) {
    const p = m.toLowerCase();
    row[m] = {
      osq: r[`${p}_osq`] != null ? Number(r[`${p}_osq`]) : null,
      osv: r[`${p}_osv`] != null ? Number(r[`${p}_osv`]) : null,
      stockContbPct: r[`${p}_stock_contb_pct`] != null ? Number(r[`${p}_stock_contb_pct`]) : null,
      deptOsvContbPct:
        r[`${p}_dept_osv_contb_pct`] != null ? Number(r[`${p}_dept_osv_contb_pct`]) : null,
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

export async function getMonthlyDcsiAsonData(filters: MonthlyDcsiAsonFilters = {}) {
  await ensureMonthlyDcsiAsonSummaryTable();

  if (filters.refresh) {
    await refreshMonthlyDcsiAsonSummary();
  } else if (!summaryPopulated) {
    const cntRes = await prisma.$queryRawUnsafe<any[]>(
      `SELECT TOP 1 1 AS hasRow FROM monthly_dcsi_ason_summary WITH (NOLOCK);`
    );
    if (!cntRes || cntRes.length === 0) {
      await refreshMonthlyDcsiAsonSummary();
    } else {
      summaryPopulated = true;
    }
  }

  const isExport = Boolean(filters.isExport);
  const page = isExport ? 1 : Math.max(1, Number(filters.page || 1));
  const limit = isExport ? 500000 : Math.min(2000, Math.max(1, Number(filters.limit || 100)));
  const offset = (page - 1) * limit;
  const whereSql = buildSummaryWhere(filters);

  const sumColsSql = DCSI_MONTHS.map((m) => {
    const p = m.toLowerCase();
    return `
      ${m === "Apr" ? "NULL" : `SUM(${p}_osq)`} AS ${p}_osq,
      ${m === "Apr" ? "NULL" : `SUM(${p}_osv)`} AS ${p}_osv,
      SUM(${p}_sale_qty) AS ${p}_sale_qty,
      SUM(${p}_sale_val) AS ${p}_sale_val
    `;
  }).join(",\n");

  const [totalsRes, pageRows] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(`
      SELECT
        COUNT(*) AS totalRecords,
        ISNULL(SUM(total_sale_qty), 0) AS total_sale_qty,
        ISNULL(SUM(total_sale_val), 0) AS total_sale_val,
        ${sumColsSql}
      FROM monthly_dcsi_ason_summary WITH (NOLOCK)
      ${whereSql};
    `),
    prisma.$queryRawUnsafe<any[]>(
      isExport
        ? `
          SELECT *
          FROM monthly_dcsi_ason_summary WITH (NOLOCK)
          ${whereSql}
          ORDER BY branch_code ASC, total_sale_val DESC;
        `
        : `
          SELECT *
          FROM monthly_dcsi_ason_summary WITH (NOLOCK)
          ${whereSql}
          ORDER BY branch_code ASC, total_sale_val DESC
          OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY;
        `
    ),
  ]);

  const tot = totalsRes?.[0] || {};
  const totalRecords = Number(tot.totalRecords || 0);
  const totalPages = Math.ceil(totalRecords / limit);
  const rows = (pageRows || []).map(mapSummaryRow);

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
        osq: tot[`${p}_osq`] != null ? Math.round(Number(tot[`${p}_osq`]) * 100) / 100 : null,
        osv: tot[`${p}_osv`] != null ? Math.round(Number(tot[`${p}_osv`]) * 100) / 100 : null,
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
    },
  };
}

export async function exportMonthlyDcsiAsonExcelStream(
  res: Response,
  filters: MonthlyDcsiAsonFilters = {}
) {
  const result = await getMonthlyDcsiAsonData({ ...filters, isExport: true });

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="monthly_dcsi_ason.xlsx"`);

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: res,
    useStyles: true,
    useSharedStrings: true,
  });
  const sheet = workbook.addWorksheet("Monthly DCSI Ason", {
    views: [{ state: "frozen", xSplit: 2, ySplit: 2 }],
  });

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

  for (const m of DCSI_MONTHS) {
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
      `${m}_Dept Sale Val Contb%`
    );
    colWidths.push(12, 16, 16, 18, 12, 16, 14, 16, 18, 20);
  }

  sheet.columns = colWidths.map((w) => ({ width: w }));

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFD0D7DE" } },
    left: { style: "thin", color: { argb: "FFD0D7DE" } },
    bottom: { style: "thin", color: { argb: "FFD0D7DE" } },
    right: { style: "thin", color: { argb: "FFD0D7DE" } },
  };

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
    for (const m of DCSI_MONTHS) {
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
        isTotal ? "" : r[m].deptSaleValContbPct
      );
    }
    return arr;
  };

  // Row 1: Grand Total row (grey fill on metric columns, matching the screenshot)
  const totalArr = result.grandTotal
    ? toRowArray(result.grandTotal, true)
    : headers.map(() => "");
  const row1 = sheet.addRow(totalArr);
  row1.height = 20;
  row1.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    cell.font = { bold: true, size: 10, color: { argb: "FF111827" } };
    cell.border = thinBorder;
    if (colNumber > 8) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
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
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: colNumber <= 8 ? "FFF8CBAD" : "FFBDD7EE" },
    };
  });
  row2.commit();

  // Row 3+: All data rows
  for (const r of result.rows) {
    const dataRow = sheet.addRow(toRowArray(r, false));
    dataRow.commit();
  }

  await workbook.commit();
}
