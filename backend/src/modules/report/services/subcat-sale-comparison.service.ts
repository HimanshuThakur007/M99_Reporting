import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import {
  buildIntInSql,
  buildStringInSql,
  joinSqlAnd,
  parseArrayParam,
} from "../../../utils/sqlHelpers";
import {
  fetchAvailableComparisonPeriods,
  finToCalendar,
  partitionComparisonMonthsBySource,
} from "./dept-sale-comparison.service";

export interface SubcatSaleComparisonQuery {
  month?: number;
  years?: number;
  branches?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  sourcing?: string | string[];
}

export interface SubcatSalePeriod {
  key: string;
  finYear: number;
  finYearMonth: number;
  label: string;
  storeCount: number;
  totalSale: number;
}

export interface SubcatSaleComparisonRow {
  id: string;
  department: string;
  category: string;
  subCategory: string;
  localImport: string;
  values: Record<string, number | null>;
  isTotalRow?: boolean;
}

export interface SubcatSaleComparisonResponse {
  selectedMonth: {
    monthNo: number;
    monthName: string;
  };
  availableMonths: Array<{
    monthNo: number;
    monthName: string;
    yearsCount: number;
  }>;
  periods: SubcatSalePeriod[];
  rows: SubcatSaleComparisonRow[];
  totalRow: SubcatSaleComparisonRow;
  summary: {
    rowCount: number;
    subcategoryCount: number;
    latestYearLabel: string;
    latestYearTotal: number;
    prevYearLabel: string | null;
    prevYearTotal: number | null;
    yoyGrowthPct: number | null;
  };
}

const MONTH_SHORT_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const MONTH_FULL_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export async function getSubcatSaleComparisonData(
  query: SubcatSaleComparisonQuery = {},
): Promise<SubcatSaleComparisonResponse> {
  const branchList = parseArrayParam(query.branches);
  const deptList = parseArrayParam(query.departments);
  const catList = parseArrayParam(query.categories);
  const subCatList = parseArrayParam(query.subcategories);
  const sourcingList = parseArrayParam(query.sourcing).map((s) =>
    s.toUpperCase(),
  );

  const requestedMonth =
    query.month && query.month >= 1 && query.month <= 12
      ? Math.floor(query.month)
      : null;

  const requestedYears =
    query.years && query.years >= 1 ? Math.floor(query.years) : null;

  const cacheKey = JSON.stringify({
    type: "subcat-sale-comparison",
    month: requestedMonth,
    years: requestedYears,
    branches: [...branchList].sort(),
    departments: [...deptList].sort(),
    categories: [...catList].sort(),
    subcategories: [...subCatList].sort(),
    sourcing: [...sourcingList].sort(),
  });
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  // 1. Discover available (fin_year, fin_month_no, fin_year_month) periods
  const allPeriodRows = await fetchAvailableComparisonPeriods();

  const monthYearsMap = new Map<
    number,
    Array<{ finYear: number; finYearMonth: number; calendarYear: number }>
  >();
  for (const row of allPeriodRows) {
    const finMonthNo = Number(row.finMonthNo);
    const finYear = Number(row.finYear);
    const ym = Number(row.finYearMonth);
    const { calendarYear, calendarMonth } = finToCalendar(finYear, finMonthNo);
    if (!monthYearsMap.has(calendarMonth)) monthYearsMap.set(calendarMonth, []);
    monthYearsMap.get(calendarMonth)!.push({
      finYear,
      finYearMonth: ym,
      calendarYear,
    });
  }

  const availableMonths = Array.from(monthYearsMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([calMonth, yrs]) => ({
      monthNo: calMonth,
      monthName: MONTH_FULL_NAMES[calMonth - 1] || `Month ${calMonth}`,
      yearsCount: yrs.length,
    }));

  const currentCalMonth = new Date().getMonth() + 1;
  let selectedMonthNo = requestedMonth ?? currentCalMonth;
  if (!requestedMonth && !monthYearsMap.has(currentCalMonth) && availableMonths.length > 0) {
    const multiYearMonths = availableMonths.filter((m) => m.yearsCount >= 2);
    const latestMulti =
      multiYearMonths.length > 0
        ? multiYearMonths[multiYearMonths.length - 1]
        : availableMonths[availableMonths.length - 1];
    selectedMonthNo = latestMulti.monthNo;
  }

  const allTargetPeriods = (monthYearsMap.get(selectedMonthNo) || []).sort(
    (a, b) => a.calendarYear - b.calendarYear,
  );
  const targetPeriods =
    requestedYears && requestedYears < allTargetPeriods.length
      ? allTargetPeriods.slice(-requestedYears)
      : allTargetPeriods;
  const shortMonth = MONTH_SHORT_NAMES[selectedMonthNo - 1] || `M${selectedMonthNo}`;

  if (targetPeriods.length === 0) {
    return {
      selectedMonth: {
        monthNo: selectedMonthNo,
        monthName: MONTH_FULL_NAMES[selectedMonthNo - 1] || `Month ${selectedMonthNo}`,
      },
      availableMonths,
      periods: [],
      rows: [],
      totalRow: {
        id: "TOTAL_ROW",
        department: "TOTAL SALE",
        category: "",
        subCategory: "",
        localImport: "",
        values: {},
        isTotalRow: true,
      },
      summary: {
        rowCount: 0,
        subcategoryCount: 0,
        latestYearLabel: shortMonth,
        latestYearTotal: 0,
        prevYearLabel: null,
        prevYearTotal: null,
        yoyGrowthPct: null,
      },
    };
  }

  const ymList = targetPeriods.map((p) => p.finYearMonth);
  const { asmYms, asdYms } = await partitionComparisonMonthsBySource(ymList);

  const branchSql = buildIntInSql("a.store_code", query.branches);
  const deptSql = buildStringInSql("i.department", query.departments);
  const catSql = buildStringInSql("i.category", query.categories);
  const subCatSql = buildStringInSql("i.sub_category", query.subcategories);

  const buildStoreWhere = (yms: number[]) => {
    const clauses: Prisma.Sql[] = [
      Prisma.sql`a.fin_year_month IN (${Prisma.join(yms)})`,
      Prisma.sql`a.net_sale_value <> 0`,
    ];
    if (branchSql) clauses.push(branchSql);
    return joinSqlAnd(clauses);
  };

  const buildAggWhere = (yms: number[]) => {
    const clauses: Prisma.Sql[] = [
      Prisma.sql`a.fin_year_month IN (${Prisma.join(yms)})`,
    ];
    if (branchSql) clauses.push(branchSql);
    if (deptSql) clauses.push(deptSql);
    if (catSql) clauses.push(catSql);
    if (subCatSql) clauses.push(subCatSql);
    if (sourcingList.length > 0) {
      clauses.push(
        Prisma.sql`CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT' ELSE 'LOCAL' END IN (${Prisma.join(sourcingList)})`,
      );
    }
    return joinSqlAnd(clauses);
  };

  const queryStoreCounts = (table: "agg_sale_month" | "agg_sale_day", yms: number[]) =>
    yms.length > 0
      ? prisma.$queryRaw<Array<{ finYearMonth: number; storeCount: number }>>(
          Prisma.sql`
            SELECT
              a.fin_year_month AS finYearMonth,
              COUNT(DISTINCT a.store_code) AS storeCount
            FROM ${Prisma.raw(table)} a WITH (NOLOCK)
            WHERE ${buildStoreWhere(yms)}
            GROUP BY a.fin_year_month
          `,
        )
      : Promise.resolve([]);

  const querySales = (table: "agg_sale_month" | "agg_sale_day", yms: number[]) =>
    yms.length > 0
      ? prisma.$queryRaw<
          Array<{
            finYearMonth: number;
            department: string;
            category: string;
            subCategory: string;
            localImport: string;
            netSale: number;
          }>
        >(Prisma.sql`
          SELECT
            a.fin_year_month AS finYearMonth,
            COALESCE(NULLIF(LTRIM(RTRIM(i.department)), ''), 'UNASSIGNED') AS department,
            COALESCE(NULLIF(LTRIM(RTRIM(i.category)), ''), 'UNASSIGNED') AS category,
            COALESCE(NULLIF(LTRIM(RTRIM(i.sub_category)), ''), 'UNASSIGNED') AS subCategory,
            CASE
              WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
              ELSE 'LOCAL'
            END AS localImport,
            SUM(a.net_sale_value) AS netSale
          FROM ${Prisma.raw(table)} a WITH (NOLOCK)
          LEFT JOIN items i WITH (NOLOCK) ON i.item_code = a.item_code
          WHERE ${buildAggWhere(yms)}
          GROUP BY
            a.fin_year_month,
            COALESCE(NULLIF(LTRIM(RTRIM(i.department)), ''), 'UNASSIGNED'),
            COALESCE(NULLIF(LTRIM(RTRIM(i.category)), ''), 'UNASSIGNED'),
            COALESCE(NULLIF(LTRIM(RTRIM(i.sub_category)), ''), 'UNASSIGNED'),
            CASE
              WHEN UPPER(LTRIM(RTRIM(ISNULL(i.exp_imp_sur, '')))) = 'IMPORT' THEN 'IMPORT'
              ELSE 'LOCAL'
            END
        `)
      : Promise.resolve([]);

  const [asmStoreCounts, asdStoreCounts, asmSalesRows, asdSalesRows] = await Promise.all([
    queryStoreCounts("agg_sale_month", asmYms),
    queryStoreCounts("agg_sale_day", asdYms),
    querySales("agg_sale_month", asmYms),
    querySales("agg_sale_day", asdYms),
  ]);

  const storeCountRows = [...asmStoreCounts, ...asdStoreCounts];
  const salesRows = [...asmSalesRows, ...asdSalesRows];

  const storeCountMap = new Map<number, number>();
  for (const sc of storeCountRows) {
    storeCountMap.set(Number(sc.finYearMonth), Number(sc.storeCount || 0));
  }

  const rowMap = new Map<string, SubcatSaleComparisonRow>();
  const totalsByKey: Record<string, number> = {};
  for (const p of targetPeriods) {
    totalsByKey[`y${p.calendarYear}`] = 0;
  }

  const ymToKey = new Map<number, string>();
  for (const p of targetPeriods) {
    ymToKey.set(p.finYearMonth, `y${p.calendarYear}`);
  }

  for (const r of salesRows) {
    const dept = String(r.department || "UNASSIGNED");
    const cat = String(r.category || "UNASSIGNED");
    const subCat = String(r.subCategory || "UNASSIGNED");
    const sourcing = String(r.localImport || "LOCAL");
    const key = ymToKey.get(Number(r.finYearMonth));
    if (!key) continue;

    const val = Math.round(Number(r.netSale || 0) * 100) / 100;
    const rowId = `${dept}||${cat}||${subCat}||${sourcing}`;

    let existing = rowMap.get(rowId);
    if (!existing) {
      const initValues: Record<string, number | null> = {};
      for (const p of targetPeriods) initValues[`y${p.calendarYear}`] = null;
      existing = {
        id: rowId,
        department: dept,
        category: cat,
        subCategory: subCat,
        localImport: sourcing,
        values: initValues,
      };
      rowMap.set(rowId, existing);
    }

    existing.values[key] =
      Math.round(((existing.values[key] || 0) + val) * 100) / 100;
    totalsByKey[key] = Math.round((totalsByKey[key] + val) * 100) / 100;
  }

  const periods: SubcatSalePeriod[] = targetPeriods.map((p) => {
    const key = `y${p.calendarYear}`;
    return {
      key,
      finYear: p.calendarYear,
      finYearMonth: p.finYearMonth,
      label: `${shortMonth}-${String(p.calendarYear).slice(-2)}`,
      storeCount: storeCountMap.get(p.finYearMonth) ?? 0,
      totalSale: totalsByKey[key] ?? 0,
    };
  });

  const rows = Array.from(rowMap.values()).sort((a, b) => {
    const deptCmp = a.department.localeCompare(b.department);
    if (deptCmp !== 0) return deptCmp;
    const catCmp = a.category.localeCompare(b.category);
    if (catCmp !== 0) return catCmp;
    const subCmp = a.subCategory.localeCompare(b.subCategory);
    if (subCmp !== 0) return subCmp;
    if (a.localImport === b.localImport) return 0;
    return a.localImport === "LOCAL" ? -1 : 1;
  });

  const totalRow: SubcatSaleComparisonRow = {
    id: "TOTAL_ROW",
    department: "TOTAL SALE",
    category: "",
    subCategory: "",
    localImport: "",
    values: totalsByKey,
    isTotalRow: true,
  };

  const subcatSet = new Set(rows.map((r) => `${r.department}||${r.subCategory}`));
  const latestPeriod = periods[periods.length - 1];
  const prevPeriod = periods.length >= 2 ? periods[periods.length - 2] : null;
  const latestTotal = latestPeriod ? totalsByKey[latestPeriod.key] || 0 : 0;
  const prevTotal = prevPeriod ? totalsByKey[prevPeriod.key] || 0 : null;
  const yoyGrowthPct =
    prevTotal && prevTotal !== 0
      ? Math.round(((latestTotal - prevTotal) / Math.abs(prevTotal)) * 10000) / 100
      : null;

  const result: SubcatSaleComparisonResponse = {
    selectedMonth: {
      monthNo: selectedMonthNo,
      monthName: MONTH_FULL_NAMES[selectedMonthNo - 1] || `Month ${selectedMonthNo}`,
    },
    availableMonths,
    periods,
    rows,
    totalRow,
    summary: {
      rowCount: rows.length,
      subcategoryCount: subcatSet.size,
      latestYearLabel: latestPeriod?.label || shortMonth,
      latestYearTotal: latestTotal,
      prevYearLabel: prevPeriod?.label || null,
      prevYearTotal: prevTotal,
      yoyGrowthPct,
    },
  };

  summaryCache.set(cacheKey, result, 5 * 60 * 1000);
  return result;
}
