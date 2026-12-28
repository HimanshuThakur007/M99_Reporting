import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache, isAggSaleDaySummaryReady } from "../../../utils/cache";
import {
  parseArrayParam,
  buildIntInSql,
  buildStringInSql,
  joinSqlAnd,
  sanitizeDateStr,
} from "../../../utils/sqlHelpers";

export interface DailyImportLocalSaleContQuery {
  branches?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  startDate?: string;
  endDate?: string;
}

export interface MonthGrandTotal {
  totalSale: number;
  localSale: number;
  importSale: number;
  localCont: number;
  importCont: number;
}

export interface DailyImportLocalMonthConfig {
  id: string; // e.g. "oct", "nov"
  key: string; // e.g. "October-26"
  label: string; // e.g. "October-26"
  shortMonth: string; // e.g. "Oct"
  twoDigitYear: string; // e.g. "26"
  monthNum: number;
  year: number;
  daysCount: number;
}

export interface DailyImportLocalSaleContRow {
  dayNumber: number;
  [key: string]: any;
}

export interface DailyImportLocalSaleContMetrics {
  totalSaleAllMonths: number;
  totalLocalSaleAllMonths: number;
  totalImportSaleAllMonths: number;
  overallLocalCont: number;
  overallImportCont: number;
  activeMonthsCount: number;
  peakDayDate: string;
  peakDaySale: number;
}

export interface DailyImportLocalSaleContResponse {
  months: DailyImportLocalMonthConfig[];
  grandTotals: Record<string, MonthGrandTotal>;
  rows: DailyImportLocalSaleContRow[];
  pinnedBottomRow: DailyImportLocalSaleContRow;
  summaryMetrics: DailyImportLocalSaleContMetrics;
}

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const FULL_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * Fetch live data for Daily Import-Local Sale Cont% from agg_sale_day and items
 */
export async function getDailyImportLocalSaleContData(
  query: DailyImportLocalSaleContQuery = {}
): Promise<DailyImportLocalSaleContResponse> {
  const aggClauses: Prisma.Sql[] = [];
  const itemClauses: Prisma.Sql[] = [];

  const branchSql = buildIntInSql("a.store_code", query.branches);
  if (branchSql) aggClauses.push(branchSql);

  const deptSql = buildStringInSql("i.department", query.departments);
  if (deptSql) itemClauses.push(deptSql);

  const catSql = buildStringInSql("i.category", query.categories);
  if (catSql) itemClauses.push(catSql);

  const subCatSql = buildStringInSql("i.sub_category", query.subcategories);
  if (subCatSql) itemClauses.push(subCatSql);

  const branchList = parseArrayParam(query.branches);
  const deptList = parseArrayParam(query.departments);
  const catList = parseArrayParam(query.categories);
  const subCatList = parseArrayParam(query.subcategories);

  // 5. Date range filter (defaults to rolling 90 days ending yesterday)
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const defaultStart = new Date(yesterday);
  defaultStart.setDate(defaultStart.getDate() - 89);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const effectiveStartDate = sanitizeDateStr(query.startDate) || fmt(defaultStart);
  const effectiveEndDate = sanitizeDateStr(query.endDate) || fmt(yesterday);

  // Check in-memory summaryCache (automatically invalidated on sync/imports)
  const cacheKey = JSON.stringify({
    type: "daily-import-local-sale-cont",
    branches: [...branchList].sort(),
    departments: [...deptList].sort(),
    categories: [...catList].sort(),
    subcategories: [...subCatList].sort(),
    startDate: effectiveStartDate,
    endDate: effectiveEndDate,
  });
  const cached = summaryCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  aggClauses.push(Prisma.sql`a.sale_date >= ${effectiveStartDate}`);
  aggClauses.push(Prisma.sql`a.sale_date <= ${effectiveEndDate}`);

  const hasItemFilters = itemClauses.length > 0;
  // Query agg_sale_day directly so Daily Import - Local Sale Cont% uses net_sale_value (matching Monthly DCSI Ason),
  // while agg_sale_day_dept_summary remains on net_sale_incl_coupon for Daily Margin Report.
  const useSummary = false && isAggSaleDaySummaryReady();

  let rawRows: Array<{ saleDate: string; sourcing: string; netSale: number }>;

  if (useSummary) {
    const sumClauses: Prisma.Sql[] = [
      Prisma.sql`sale_date >= ${effectiveStartDate}`,
      Prisma.sql`sale_date <= ${effectiveEndDate}`,
    ];
    const sumBranch = buildIntInSql("store_code", query.branches);
    if (sumBranch) sumClauses.push(sumBranch);
    const sumDept = buildStringInSql("department", query.departments);
    if (sumDept) sumClauses.push(sumDept);
    const sumCat = buildStringInSql("category", query.categories);
    if (sumCat) sumClauses.push(sumCat);
    const sumSub = buildStringInSql("sub_category", query.subcategories);
    if (sumSub) sumClauses.push(sumSub);

    rawRows = await prisma.$queryRaw<
      Array<{ saleDate: string; sourcing: string; netSale: number }>
    >(Prisma.sql`
      SELECT
        CONVERT(varchar(10), sale_date, 120) AS saleDate,
        sourcing,
        SUM(net_sale_incl_coupon) AS netSale
      FROM agg_sale_day_dept_summary WITH (NOLOCK)
      WHERE ${joinSqlAnd(sumClauses)}
      GROUP BY sale_date, sourcing
      ORDER BY sale_date ASC
    `);
  } else {
    const joinSql = Prisma.raw(hasItemFilters ? "INNER JOIN" : "LEFT JOIN");
    const allWhereSql = joinSqlAnd([...aggClauses, ...itemClauses]);

    // Optimized parameterized SQL: no CLR FORMAT(), no DATENAME(), HASH GROUP + HASH JOIN
    rawRows = await prisma.$queryRaw<
      Array<{ saleDate: string; sourcing: string; netSale: number }>
    >(Prisma.sql`
      SELECT
        CONVERT(varchar(10), a.sale_date, 120) AS saleDate,
        CASE 
          WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' 
          ELSE 'LOCAL' 
        END AS sourcing,
        SUM(a.net_sale_value) AS netSale
      FROM agg_sale_day a WITH (NOLOCK)
      ${joinSql} items i WITH (NOLOCK) ON i.item_code = a.item_code
      WHERE ${allWhereSql}
      GROUP BY
        a.sale_date,
        CASE 
          WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' 
          ELSE 'LOCAL' 
        END
      ORDER BY a.sale_date ASC
      OPTION (HASH GROUP, HASH JOIN)
    `);
  }

  // Extract distinct months ordered chronologically
  const monthMap = new Map<string, DailyImportLocalMonthConfig>();
  const usedIds = new Set<string>();

  for (const r of rawRows) {
    const [yrStr, moStr] = r.saleDate.split("-");
    const year = Number(yrStr);
    const monthNum = Number(moStr);
    const ym = `${yrStr}-${moStr}`;

    if (!monthMap.has(ym)) {
      const shortM = SHORT_MONTHS[monthNum - 1] || "Mth";
      const fullM = FULL_MONTHS[monthNum - 1] || "Month";
      const twoYr = yrStr.slice(-2);
      const daysCount = new Date(year, monthNum, 0).getDate();
      const baseId = shortM.toLowerCase();
      const id = usedIds.has(baseId) ? `${baseId}_${twoYr}` : baseId;
      usedIds.add(id);
      const label = `${fullM}-${twoYr}`;

      monthMap.set(ym, {
        id,
        key: label,
        label,
        shortMonth: shortM,
        twoDigitYear: twoYr,
        monthNum,
        year,
        daysCount,
      });
    }
  }

  const monthsList = Array.from(monthMap.values());

  // Empty state if no data
  if (monthsList.length === 0) {
    const emptyRows: DailyImportLocalSaleContRow[] = [];
    for (let d = 1; d <= 31; d++) {
      emptyRows.push({ dayNumber: d });
    }
    const emptyRes: DailyImportLocalSaleContResponse = {
      months: [],
      grandTotals: {},
      rows: emptyRows,
      pinnedBottomRow: { _isGrandTotal: true, dayNumber: 0 },
      summaryMetrics: {
        totalSaleAllMonths: 0,
        totalLocalSaleAllMonths: 0,
        totalImportSaleAllMonths: 0,
        overallLocalCont: 0,
        overallImportCont: 0,
        activeMonthsCount: 0,
        peakDayDate: "-",
        peakDaySale: 0,
      },
    };
    summaryCache.set(cacheKey, emptyRes);
    return emptyRes;
  }

  // Data structures for exact day-by-day accumulation (avoid premature rounding drift)
  const daySalesMap = new Map<
    string,
    Map<number, { localSale: number; importSale: number; formattedDate: string }>
  >();

  const monthTotals = new Map<
    string,
    { totalSale: number; localSale: number; importSale: number }
  >();

  for (const m of monthsList) {
    daySalesMap.set(m.id, new Map());
    monthTotals.set(m.id, { totalSale: 0, localSale: 0, importSale: 0 });
  }

  let peakDayDate = "-";
  let peakDaySale = 0;

  for (const r of rawRows) {
    const [yrStr, moStr, dayStr] = r.saleDate.split("-");
    const ym = `${yrStr}-${moStr}`;
    const m = monthMap.get(ym);
    if (!m) continue;

    const day = Number(dayStr);
    const dayMap = daySalesMap.get(m.id)!;
    const totals = monthTotals.get(m.id)!;

    if (!dayMap.has(day)) {
      dayMap.set(day, {
        localSale: 0,
        importSale: 0,
        formattedDate: `${dayStr}-${m.shortMonth}-${m.twoDigitYear}`,
      });
    }

    const dayEntry = dayMap.get(day)!;
    const sale = Number(r.netSale || 0);

    if (r.sourcing === "IMPORT") {
      dayEntry.importSale += sale;
      totals.importSale += sale;
    } else {
      dayEntry.localSale += sale;
      totals.localSale += sale;
    }
    totals.totalSale += sale;
  }

  // Calculate grand totals from exact unrounded sums, then round for display
  const grandTotals: Record<string, MonthGrandTotal> = {};
  let totalSaleAllExact = 0;
  let totalLocalAllExact = 0;
  let totalImportAllExact = 0;

  for (const m of monthsList) {
    const t = monthTotals.get(m.id)!;
    totalSaleAllExact += t.totalSale;
    totalLocalAllExact += t.localSale;
    totalImportAllExact += t.importSale;

    const localCont =
      t.totalSale !== 0 ? Number(((t.localSale / t.totalSale) * 100).toFixed(2)) : 0;
    const importCont =
      t.totalSale !== 0 ? Number(((t.importSale / t.totalSale) * 100).toFixed(2)) : 0;

    grandTotals[m.label] = {
      totalSale: Math.round(t.totalSale),
      localSale: Math.round(t.localSale),
      importSale: Math.round(t.importSale),
      localCont,
      importCont,
    };
  }

  // Build 31 Daily Rows
  const rows: DailyImportLocalSaleContRow[] = [];
  for (let day = 1; day <= 31; day++) {
    const rowObj: DailyImportLocalSaleContRow = { dayNumber: day };

    for (const m of monthsList) {
      const prefix = m.id;
      if (day <= m.daysCount) {
        const dayEntry = daySalesMap.get(m.id)?.get(day);
        const dateStr =
          dayEntry?.formattedDate ||
          `${String(day).padStart(2, "0")}-${m.shortMonth}-${m.twoDigitYear}`;

        const rawLoc = dayEntry?.localSale || 0;
        const rawImp = dayEntry?.importSale || 0;
        const rawTot = rawLoc + rawImp;
        const hasData = Boolean(dayEntry && (rawLoc !== 0 || rawImp !== 0));

        const roundedTot = Math.round(rawTot);
        if (roundedTot > peakDaySale) {
          peakDaySale = roundedTot;
          peakDayDate = dateStr;
        }

        rowObj[`${prefix}_date`] = dateStr;
        rowObj[`${prefix}_totalSale`] = hasData ? roundedTot : null;
        rowObj[`${prefix}_localSale`] = hasData && rawLoc !== 0 ? Math.round(rawLoc) : null;
        rowObj[`${prefix}_importSale`] = hasData && rawImp !== 0 ? Math.round(rawImp) : null;
        rowObj[`${prefix}_localCont`] =
          hasData && rawTot !== 0 ? Number(((rawLoc / rawTot) * 100).toFixed(2)) : null;
        rowObj[`${prefix}_importCont`] =
          hasData && rawTot !== 0 ? Number(((rawImp / rawTot) * 100).toFixed(2)) : null;
      } else {
        // Day out of range for this month
        rowObj[`${prefix}_date`] = "-";
        rowObj[`${prefix}_totalSale`] = null;
        rowObj[`${prefix}_localSale`] = null;
        rowObj[`${prefix}_importSale`] = null;
        rowObj[`${prefix}_localCont`] = null;
        rowObj[`${prefix}_importCont`] = null;
      }
    }

    rows.push(rowObj);
  }

  // Build Pinned Grand Total Row
  const pinnedBottomRow: DailyImportLocalSaleContRow = {
    _isGrandTotal: true,
    dayNumber: 0,
  };

  for (const m of monthsList) {
    const prefix = m.id;
    const g = grandTotals[m.label];
    pinnedBottomRow[`${prefix}_date`] = "Grand Total";
    pinnedBottomRow[`${prefix}_totalSale`] = g.totalSale;
    pinnedBottomRow[`${prefix}_localSale`] = g.localSale;
    pinnedBottomRow[`${prefix}_importSale`] = g.importSale;
    pinnedBottomRow[`${prefix}_localCont`] = g.localCont;
    pinnedBottomRow[`${prefix}_importCont`] = g.importCont;
  }

  const overallLocalCont =
    totalSaleAllExact !== 0
      ? Number(((totalLocalAllExact / totalSaleAllExact) * 100).toFixed(2))
      : 0;
  const overallImportCont =
    totalSaleAllExact !== 0
      ? Number(((totalImportAllExact / totalSaleAllExact) * 100).toFixed(2))
      : 0;

  const result: DailyImportLocalSaleContResponse = {
    months: monthsList,
    grandTotals,
    rows,
    pinnedBottomRow,
    summaryMetrics: {
      totalSaleAllMonths: Math.round(totalSaleAllExact),
      totalLocalSaleAllMonths: Math.round(totalLocalAllExact),
      totalImportSaleAllMonths: Math.round(totalImportAllExact),
      overallLocalCont,
      overallImportCont,
      activeMonthsCount: monthsList.length,
      peakDayDate,
      peakDaySale,
    },
  };

  summaryCache.set(cacheKey, result);
  return result;
}
