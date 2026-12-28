import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { resolveSaleSourceForMonth } from "./branch-monthly-sale.service";
import { summaryCache } from "../../../utils/cache";
import {
  buildIntInSql,
  buildStringInSql,
  joinSqlAnd,
  parseArrayParam,
} from "../../../utils/sqlHelpers";

export interface DeptSaleComparisonQuery {
  month?: number;
  years?: number;
  branches?: string | string[];
  departments?: string | string[];
  sourcing?: string | string[];
}

export interface DeptSalePeriod {
  key: string;
  finYear: number;
  finYearMonth: number;
  label: string;
  storeCount: number;
}

export interface DeptSaleComparisonRow {
  id: string;
  department: string;
  localImport: string;
  values: Record<string, number | null>;
  isTotalRow?: boolean;
}

export interface DeptSaleComparisonResponse {
  selectedMonth: {
    monthNo: number;
    monthName: string;
  };
  availableMonths: Array<{
    monthNo: number;
    monthName: string;
    yearsCount: number;
  }>;
  periods: DeptSalePeriod[];
  rows: DeptSaleComparisonRow[];
  totalRow: DeptSaleComparisonRow;
  summary: {
    rowCount: number;
    departmentCount: number;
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

// Indian Financial Year mapping:
// fin_month_no 1..9  -> Calendar Apr..Dec (calendarMonth = finMonthNo + 3, calendarYear = finYear)
// fin_month_no 10..12 -> Calendar Jan..Mar (calendarMonth = finMonthNo - 9, calendarYear = finYear + 1)
export function finToCalendar(finYear: number, finMonthNo: number) {
  if (finMonthNo <= 9) {
    return { calendarYear: finYear, calendarMonth: finMonthNo + 3 };
  }
  return { calendarYear: finYear + 1, calendarMonth: finMonthNo - 9 };
}

function calendarMonthToFinMonthNo(calendarMonth: number): number {
  return calendarMonth >= 4 ? calendarMonth - 3 : calendarMonth + 9;
}

export async function fetchAvailableComparisonPeriods(): Promise<
  Array<{ finYear: number; finMonthNo: number; finYearMonth: number }>
> {
  const [asmPeriods, asdPeriods] = await Promise.all([
    prisma.$queryRaw<
      Array<{ finYear: number; finMonthNo: number; finYearMonth: number }>
    >(Prisma.sql`
      SELECT DISTINCT
        fin_year AS finYear,
        fin_month_no AS finMonthNo,
        fin_year_month AS finYearMonth
      FROM agg_sale_month WITH (NOLOCK)
      WHERE fin_month_no BETWEEN 1 AND 12
    `),
    prisma.$queryRaw<
      Array<{ finYear: number; finMonthNo: number; finYearMonth: number }>
    >(Prisma.sql`
      SELECT DISTINCT
        fin_year AS finYear,
        fin_month_no AS finMonthNo,
        fin_year_month AS finYearMonth
      FROM agg_sale_day WITH (NOLOCK)
      WHERE fin_month_no BETWEEN 1 AND 12
    `),
  ]);

  const byYm = new Map<
    number,
    { finYear: number; finMonthNo: number; finYearMonth: number }
  >();
  for (const row of [...(asmPeriods || []), ...(asdPeriods || [])]) {
    const ym = Number(row.finYearMonth);
    if (!ym || Number.isNaN(ym)) continue;
    if (!byYm.has(ym)) {
      byYm.set(ym, {
        finYear: Number(row.finYear),
        finMonthNo: Number(row.finMonthNo),
        finYearMonth: ym,
      });
    }
  }
  return Array.from(byYm.values()).sort(
    (a, b) => a.finYearMonth - b.finYearMonth
  );
}

export async function partitionComparisonMonthsBySource(
  ymList: number[]
): Promise<{ asmYms: number[]; asdYms: number[] }> {
  const sources = await Promise.all(
    ymList.map(async (ym) => ({
      ym,
      source: await resolveSaleSourceForMonth(ym),
    }))
  );
  const asmYms: number[] = [];
  const asdYms: number[] = [];
  for (const item of sources) {
    if (item.source === "agg_sale_day") {
      asdYms.push(item.ym);
    } else {
      asmYms.push(item.ym);
    }
  }
  return { asmYms, asdYms };
}

export async function getDeptSaleComparisonData(
  query: DeptSaleComparisonQuery = {},
): Promise<DeptSaleComparisonResponse> {
  const branchList = parseArrayParam(query.branches);
  const deptList = parseArrayParam(query.departments);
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
    type: "dept-sale-comparison",
    month: requestedMonth,
    years: requestedYears,
    branches: [...branchList].sort(),
    departments: [...deptList].sort(),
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

  // Default to the current calendar month if available, otherwise latest multi-year month
  const currentCalMonth = new Date().getMonth() + 1;
  let selectedMonthNo = requestedMonth ?? currentCalMonth;
  if (!requestedMonth) {
    if (!monthYearsMap.has(currentCalMonth) && availableMonths.length > 0) {
      const multiYearMonths = availableMonths.filter((m) => m.yearsCount >= 2);
      const latestMulti =
        multiYearMonths.length > 0
          ? multiYearMonths[multiYearMonths.length - 1]
          : availableMonths[availableMonths.length - 1];
      selectedMonthNo = latestMulti.monthNo;
    }
  } else if (!monthYearsMap.has(selectedMonthNo)) {
    const finFallback = calendarMonthToFinMonthNo(selectedMonthNo);
    void finFallback;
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
    const emptyTotal: DeptSaleComparisonRow = {
      id: "TOTAL_ROW",
      department: "TOTAL",
      localImport: "",
      values: {},
      isTotalRow: true,
    };
    return {
      selectedMonth: {
        monthNo: selectedMonthNo,
        monthName: MONTH_FULL_NAMES[selectedMonthNo - 1] || `Month ${selectedMonthNo}`,
      },
      availableMonths,
      periods: [],
      rows: [],
      totalRow: emptyTotal,
      summary: {
        rowCount: 0,
        departmentCount: 0,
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
            localImport: string;
            netSale: number;
          }>
        >(Prisma.sql`
          SELECT
            a.fin_year_month AS finYearMonth,
            COALESCE(NULLIF(LTRIM(RTRIM(i.department)), ''), 'UNASSIGNED') AS department,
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

  const periods: DeptSalePeriod[] = targetPeriods.map((p) => ({
    key: `y${p.calendarYear}`,
    finYear: p.calendarYear,
    finYearMonth: p.finYearMonth,
    label: `${shortMonth}-${String(p.calendarYear).slice(-2)}`,
    storeCount: storeCountMap.get(p.finYearMonth) ?? 0,
  }));

  const ymToKey = new Map<number, string>();
  for (const p of periods) {
    ymToKey.set(p.finYearMonth, p.key);
  }

  // 3. Pivot by (department, localImport)
  const rowMap = new Map<string, DeptSaleComparisonRow>();
  const totalsByKey: Record<string, number> = {};
  for (const p of periods) {
    totalsByKey[p.key] = 0;
  }

  for (const r of salesRows) {
    const dept = String(r.department || "UNASSIGNED");
    const sourcing = String(r.localImport || "LOCAL");
    const key = ymToKey.get(Number(r.finYearMonth));
    if (!key) continue;

    const val = Math.round(Number(r.netSale || 0) * 100) / 100;
    const rowId = `${dept}||${sourcing}`;

    let existing = rowMap.get(rowId);
    if (!existing) {
      const initValues: Record<string, number | null> = {};
      for (const p of periods) initValues[p.key] = null;
      existing = {
        id: rowId,
        department: dept,
        localImport: sourcing,
        values: initValues,
      };
      rowMap.set(rowId, existing);
    }

    existing.values[key] = Math.round(((existing.values[key] || 0) + val) * 100) / 100;
    totalsByKey[key] = Math.round((totalsByKey[key] + val) * 100) / 100;
  }

  const rows = Array.from(rowMap.values()).sort((a, b) => {
    const deptCmp = a.department.localeCompare(b.department);
    if (deptCmp !== 0) return deptCmp;
    // LOCAL before IMPORT
    if (a.localImport === b.localImport) return 0;
    return a.localImport === "LOCAL" ? -1 : 1;
  });

  const totalRow: DeptSaleComparisonRow = {
    id: "TOTAL_ROW",
    department: "TOTAL",
    localImport: "",
    values: totalsByKey,
    isTotalRow: true,
  };

  const deptSet = new Set(rows.map((r) => r.department));
  const latestPeriod = periods[periods.length - 1];
  const prevPeriod = periods.length >= 2 ? periods[periods.length - 2] : null;
  const latestTotal = latestPeriod ? totalsByKey[latestPeriod.key] || 0 : 0;
  const prevTotal = prevPeriod ? totalsByKey[prevPeriod.key] || 0 : null;
  const yoyGrowthPct =
    prevTotal && prevTotal !== 0
      ? Math.round(((latestTotal - prevTotal) / Math.abs(prevTotal)) * 10000) / 100
      : null;

  const result: DeptSaleComparisonResponse = {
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
      departmentCount: deptSet.size,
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
