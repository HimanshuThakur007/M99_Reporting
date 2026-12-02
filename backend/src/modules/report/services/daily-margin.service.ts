import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache, isAggSaleDaySummaryReady } from "../../../utils/cache";
import {
  OUTLIER_GUARD_SQL,
  parseArrayParam,
  buildIntInSql,
  buildStringInSql,
  joinSqlAnd,
  sanitizeDateStr,
} from "../../../utils/sqlHelpers";

export interface DailyMarginQuery {
  branches?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  startDate?: string;
  endDate?: string;
}

export interface DailyMarginItem {
  local: number | null;
  import: number | null;
  total: number | null;
}

export interface DailyMarginRow {
  date: number | string;
  [monthKey: string]: DailyMarginItem | any;
}

export interface DailyMarginMonthConfig {
  key: string;
  label: string;
  shortName: string;
  yearMonth: string;
}

export interface DailyMarginResponse {
  months: DailyMarginMonthConfig[];
  rows: DailyMarginRow[];
  summaryRow: DailyMarginRow;
  mtdLabelRow: DailyMarginRow;
  summaryMetrics?: {
    currentMonthName: string;
    currentMonthMtd: number;
    avgLocalMargin: number;
    avgImportMargin: number;
    blendedMargin: number;
    activeDaysCount: number;
  };
}

/**
 * Escapes string safely for SQL Server query literals
 */
const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * Fetch Daily Margin report data directly from agg_sale_day and items
 */
export async function getDailyMarginReportData(
  query: DailyMarginQuery = {}
): Promise<DailyMarginResponse> {
  const aggClauses: Prisma.Sql[] = [Prisma.raw(OUTLIER_GUARD_SQL)];
  const itemClauses: Prisma.Sql[] = [];

  const branchSql = buildIntInSql("a.store_code", query.branches);
  if (branchSql) aggClauses.push(branchSql);

  const deptSql = buildStringInSql("i.department", query.departments);
  if (deptSql) itemClauses.push(deptSql);

  const catSql = buildStringInSql("i.category", query.categories);
  if (catSql) itemClauses.push(catSql);

  const subCatSql = buildStringInSql("i.sub_category", query.subcategories);
  if (subCatSql) itemClauses.push(subCatSql);

  const startDate = sanitizeDateStr(query.startDate) || "";
  const endDate = sanitizeDateStr(query.endDate) || "";
  if (startDate) aggClauses.push(Prisma.sql`a.sale_date >= ${startDate}`);
  if (endDate) aggClauses.push(Prisma.sql`a.sale_date <= ${endDate}`);

  const branchList = parseArrayParam(query.branches);
  const deptList = parseArrayParam(query.departments);
  const catList = parseArrayParam(query.categories);
  const subCatList = parseArrayParam(query.subcategories);

  const cacheKey = JSON.stringify({
    type: "daily-margin",
    branches: [...branchList].sort(),
    departments: [...deptList].sort(),
    categories: [...catList].sort(),
    subcategories: [...subCatList].sort(),
    startDate,
    endDate,
  });
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  const hasItemFilters = itemClauses.length > 0;
  const useSummary = isAggSaleDaySummaryReady();

  let rawRows: Array<{ saleDate: string; sourcing: string; netSale: number; marginValue: number }>;

  if (useSummary) {
    const sumClauses: Prisma.Sql[] = [Prisma.sql`outlier_safe = 1`];
    const sumBranch = buildIntInSql("store_code", query.branches);
    if (sumBranch) sumClauses.push(sumBranch);
    const sumDept = buildStringInSql("department", query.departments);
    if (sumDept) sumClauses.push(sumDept);
    const sumCat = buildStringInSql("category", query.categories);
    if (sumCat) sumClauses.push(sumCat);
    const sumSub = buildStringInSql("sub_category", query.subcategories);
    if (sumSub) sumClauses.push(sumSub);
    if (startDate) sumClauses.push(Prisma.sql`sale_date >= ${startDate}`);
    if (endDate) sumClauses.push(Prisma.sql`sale_date <= ${endDate}`);

    rawRows = await prisma.$queryRaw<
      Array<{ saleDate: string; sourcing: string; netSale: number; marginValue: number }>
    >(Prisma.sql`
      SELECT
        CONVERT(varchar(10), sale_date, 120) AS saleDate,
        sourcing,
        SUM(net_sale_incl_coupon) AS netSale,
        SUM(margin_value_incl_coupon) AS marginValue
      FROM agg_sale_day_dept_summary WITH (NOLOCK)
      WHERE ${joinSqlAnd(sumClauses)}
      GROUP BY sale_date, sourcing
      ORDER BY sale_date ASC
    `);
  } else {
    const joinSql = Prisma.raw(hasItemFilters ? "INNER JOIN" : "LEFT JOIN");
    const whereSql = joinSqlAnd([...aggClauses, ...itemClauses]);

    rawRows = await prisma.$queryRaw<
      Array<{ saleDate: string; sourcing: string; netSale: number; marginValue: number }>
    >(Prisma.sql`
      SELECT
        CONVERT(varchar(10), a.sale_date, 120) AS saleDate,
        CASE 
          WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' 
          ELSE 'LOCAL' 
        END AS sourcing,
        SUM(a.net_sale_incl_coupon) AS netSale,
        SUM(a.margin_value_incl_coupon) AS marginValue
      FROM agg_sale_day a WITH (NOLOCK)
      ${joinSql} items i WITH (NOLOCK) ON i.item_code = a.item_code
      WHERE ${whereSql}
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

  // Distinct months in ascending chronological order
  const monthMap = new Map<string, DailyMarginMonthConfig>();
  for (const r of rawRows) {
    const [yrStr, moStr] = r.saleDate.split("-");
    const ym = `${yrStr}-${moStr}`;
    if (!monthMap.has(ym)) {
      const monthNum = Number(moStr);
      const shortM = SHORT_MONTHS[monthNum - 1] || "Mth";
      const twoYr = yrStr.slice(-2);
      const key = `${shortM.toLowerCase()}${twoYr}`;
      const label = `${shortM}-${twoYr}`;
      const shortName = `${shortM} ${yrStr}`;
      monthMap.set(ym, {
        key,
        label,
        shortName,
        yearMonth: ym,
      });
    }
  }

  const monthsList = Array.from(monthMap.values());

  // If no data matches, return default structure with 31 empty rows
  if (monthsList.length === 0) {
    const emptyRows: DailyMarginRow[] = [];
    for (let d = 1; d <= 31; d++) {
      emptyRows.push({ date: d });
    }
    const emptyRes: DailyMarginResponse = {
      months: [],
      rows: emptyRows,
      summaryRow: { date: "1 to 31", label: "MTD MGN%" },
      mtdLabelRow: { date: "", isMtdLabelRow: true, mtdLabel: "MTD MGN%" },
    };
    summaryCache.set(cacheKey, emptyRes);
    return emptyRes;
  }

  // Data structure: Map<yearMonth, Map<day, { localSale, localMargin, importSale, importMargin }>>
  const monthDataMap = new Map<
    string,
    Map<
      number,
      {
        localSale: number;
        localMargin: number;
        importSale: number;
        importMargin: number;
      }
    >
  >();

  // Totals structure: Map<yearMonth, { localSale, localMargin, importSale, importMargin, activeDays: Set<number> }>
  const monthTotalsMap = new Map<
    string,
    {
      localSale: number;
      localMargin: number;
      importSale: number;
      importMargin: number;
      activeDays: Set<number>;
    }
  >();

  for (const m of monthsList) {
    monthDataMap.set(m.yearMonth, new Map());
    monthTotalsMap.set(m.yearMonth, {
      localSale: 0,
      localMargin: 0,
      importSale: 0,
      importMargin: 0,
      activeDays: new Set<number>(),
    });
  }

  for (const r of rawRows) {
    const [yrStr, moStr, dayStr] = r.saleDate.split("-");
    const ym = `${yrStr}-${moStr}`;
    const day = Number(dayStr);
    const dayMap = monthDataMap.get(ym);
    const totals = monthTotalsMap.get(ym);
    if (!dayMap || !totals) continue;

    if (!dayMap.has(day)) {
      dayMap.set(day, {
        localSale: 0,
        localMargin: 0,
        importSale: 0,
        importMargin: 0,
      });
    }

    const dayEntry = dayMap.get(day)!;
    const sale = Number(r.netSale || 0);
    const margin = Number(r.marginValue || 0);

    if (r.sourcing === "IMPORT") {
      dayEntry.importSale += sale;
      dayEntry.importMargin += margin;
      totals.importSale += sale;
      totals.importMargin += margin;
    } else {
      dayEntry.localSale += sale;
      dayEntry.localMargin += margin;
      totals.localSale += sale;
      totals.localMargin += margin;
    }

    if (sale !== 0 || margin !== 0) {
      totals.activeDays.add(day);
    }
  }

  // Helper to round margin % safely
  const calcPct = (marginVal: number, saleVal: number): number | null => {
    if (!saleVal || Math.abs(saleVal) <= 0.01) return null;
    return Number(((marginVal / saleVal) * 100).toFixed(2));
  };

  // Build 31 daily rows
  const rows: DailyMarginRow[] = [];
  for (let day = 1; day <= 31; day++) {
    const rowObj: DailyMarginRow = { date: day };
    for (const m of monthsList) {
      const dayMap = monthDataMap.get(m.yearMonth);
      const dayEntry = dayMap?.get(day);
      if (!dayEntry) {
        rowObj[m.key] = { local: null, import: null, total: null };
      } else {
        const localPct = calcPct(dayEntry.localMargin, dayEntry.localSale);
        const importPct = calcPct(dayEntry.importMargin, dayEntry.importSale);
        const totalSale = dayEntry.localSale + dayEntry.importSale;
        const totalMargin = dayEntry.localMargin + dayEntry.importMargin;
        const totalPct = calcPct(totalMargin, totalSale);
        rowObj[m.key] = {
          local: localPct,
          import: importPct,
          total: totalPct,
        };
      }
    }
    rows.push(rowObj);
  }

  // Build Summary Row ("1 to 31" MTD MGN%)
  const summaryRow: DailyMarginRow = {
    date: "1 to 31",
    label: "MTD MGN%",
  };
  for (const m of monthsList) {
    const totals = monthTotalsMap.get(m.yearMonth);
    if (!totals) {
      summaryRow[m.key] = { local: null, import: null, total: null };
    } else {
      const localPct = calcPct(totals.localMargin, totals.localSale);
      const importPct = calcPct(totals.importMargin, totals.importSale);
      const totalSale = totals.localSale + totals.importSale;
      const totalMargin = totals.localMargin + totals.importMargin;
      const totalPct = calcPct(totalMargin, totalSale);
      summaryRow[m.key] = {
        local: localPct,
        import: importPct,
        total: totalPct,
      };
    }
  }

  // Build MTD Label Row (pinned row with "MTD", "MGN", "%" under last month)
  const lastMonth = monthsList[monthsList.length - 1];
  const mtdLabelRow: DailyMarginRow = {
    date: "",
    isMtdLabelRow: true,
    mtdLabel: "MTD MGN%",
  };
  for (const m of monthsList) {
    if (m.key === lastMonth.key) {
      mtdLabelRow[m.key] = {
        local: null,
        import: "MTD MGN%",
        total: null,
      };
    } else {
      mtdLabelRow[m.key] = { local: null, import: null, total: null };
    }
  }

  // Summary Metrics (based on latest month)
  const latestTotals = monthTotalsMap.get(lastMonth.yearMonth);
  const totalSale = (latestTotals?.localSale || 0) + (latestTotals?.importSale || 0);
  const totalMargin = (latestTotals?.localMargin || 0) + (latestTotals?.importMargin || 0);
  const blendedMargin = calcPct(totalMargin, totalSale) || 0;
  const avgLocalMargin = calcPct(latestTotals?.localMargin || 0, latestTotals?.localSale || 0) || 0;
  const avgImportMargin = calcPct(latestTotals?.importMargin || 0, latestTotals?.importSale || 0) || 0;

  const response: DailyMarginResponse = {
    months: monthsList,
    rows,
    summaryRow,
    mtdLabelRow,
    summaryMetrics: {
      currentMonthName: lastMonth.shortName,
      currentMonthMtd: blendedMargin,
      avgLocalMargin,
      avgImportMargin,
      blendedMargin,
      activeDaysCount: latestTotals?.activeDays.size || 0,
    },
  };
  summaryCache.set(cacheKey, response);
  return response;
}
