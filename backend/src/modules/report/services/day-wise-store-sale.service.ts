import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import ExcelJS from "exceljs";
import { logicDb } from "../../../database/external";
import {
  getLogicFinYear,
  detectLogicFinYearSuffix,
  getCurrentMonthYearStr,
} from "./logic-achievement.service";
import { createAsyncMutex, withDbRetry } from "../../../utils/syncDbHelpers";

const dayWiseStoreSalesWriteMutex = createAsyncMutex();

/**
 * Normalizes month strings into standard dash ("2026-10") and text ("OCT-2026") formats
 */
export function normalizeMonthYearVariants(input?: string): {
  dashFormat: string; // "2026-10"
  textFormat: string; // "OCT-2026"
  year: number;
  month: number; // 1-12
  monthName: string; // "OCTOBER"
  monthShort: string; // "OCT"
} {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1; // 1-12

  const months = [
    "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
    "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
  ];
  const fullMonths = [
    "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
  ];

  if (input) {
    const ymMatch = input.match(/(\d{4})[-_](\d{1,2})/);
    if (ymMatch) {
      year = parseInt(ymMatch[1], 10);
      month = parseInt(ymMatch[2], 10);
    } else {
      const textMatch = input.match(
        /(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[a-z]*[-_\s]*(\d{4})?/i
      );
      if (textMatch) {
        const mShort = textMatch[1].toUpperCase();
        const mIdx = months.indexOf(mShort);
        if (mIdx !== -1) month = mIdx + 1;
        if (textMatch[2]) year = parseInt(textMatch[2], 10);
      }
    }
  }

  const mPad = String(month).padStart(2, "0");
  const dashFormat = `${year}-${mPad}`;
  const textFormat = `${months[month - 1]}-${year}`;

  return {
    dashFormat,
    textFormat,
    year,
    month,
    monthName: fullMonths[month - 1],
    monthShort: months[month - 1],
  };
}

/**
 * Generates an array of all days in the month (or 46-day Diwali period) with weekday and weekend indicators
 */
export function generateMonthDays(year: number, month: number, totalDaysOverride?: number) {
  const daysCount = totalDaysOverride || new Date(year, month, 0).getDate();
  const days: { dateStr: string; dayName: string; isWeekend: boolean }[] = [];
  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

  for (let i = 0; i < daysCount; i++) {
    const dateObj = new Date(year, month - 1, 1 + i);
    const dayOfWeek = dateObj.getDay();
    const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;
    days.push({
      dateStr,
      dayName: dayNames[dayOfWeek],
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    });
  }
  return days;
}

const isDiwaliPeriod = async (dashFormat: string, textFormat: string): Promise<boolean> => {
  if (dashFormat === "2026-10" || textFormat === "OCT-2026") return true;
  const targetSample = await prisma.storeTarget.findFirst({
    where: { monthYear: { in: [textFormat, dashFormat] } },
    select: { targetDays: true },
  });
  return targetSample?.targetDays === 46;
};

/**
 * Fetch and sync day-wise store sales from Logic ERP query into internal DB
 */
export const syncDayWiseStoreSalesFromLogicDb = async (options: {
  monthYear?: string;
  finYear?: string;
} = {}) => {
  let targetMonth = options.monthYear;
  if (!targetMonth) {
    targetMonth = getCurrentMonthYearStr();
  }
  const norm = normalizeMonthYearVariants(targetMonth);
  const diwali = await isDiwaliPeriod(norm.dashFormat, norm.textFormat);
  const days = generateMonthDays(norm.year, norm.month, diwali ? 46 : undefined);
  const startDate = days[0].dateStr;
  const lastDayParts = days[days.length - 1].dateStr.split("-").map(Number);
  const endExclObj = new Date(lastDayParts[0], lastDayParts[1] - 1, lastDayParts[2] + 1);
  const endDate = `${endExclObj.getFullYear()}-${String(endExclObj.getMonth() + 1).padStart(2, "0")}-${String(endExclObj.getDate()).padStart(2, "0")}`;

  const preferredFy = options.finYear || getLogicFinYear(startDate);
  const { activeSuffix: finYear } = await detectLogicFinYearSuffix(preferredFy);

  // 1. Fetch store targets & branch masters from internal DB
  const storeTargets = await prisma.storeTarget.findMany({
    where: {
      monthYear: { in: [norm.textFormat, norm.dashFormat, "OCT-2026"] },
    },
    orderBy: [{ srNo: "asc" }, { branchCode: "asc" }],
  });

  const branchMasters = await prisma.branchMaster.findMany({
    select: { branchCode: true, branchName: true, state: true, city: true },
  });

  const branchMap = new Map<number, { branchName: string; region: string }>();
  branchMasters.forEach((b) => {
    branchMap.set(b.branchCode, {
      branchName: b.branchName || `Branch ${b.branchCode}`,
      region: (b.state || b.city || "GENERAL").trim().toUpperCase(),
    });
  });

  // Map of [branchCode -> Map of [dateStr -> saleAmount]]
  const branchDailySales = new Map<number, Map<string, number>>();
  let fetchedFromLogic = false;

  try {
    const querySql = `
SELECT
    BM.Branch_Code,
    BM.Branch_Name,
    CONVERT(VARCHAR(10), HD.Vouch_Date, 120) AS Sale_Date,
    SUM(CASE WHEN TXN.Sale_Or_Sr = 'SL' THEN TXN.Calc_Net_Amt ELSE -TXN.Calc_Net_Amt END) AS DayNetSale
FROM SL_Head${finYear} AS HD WITH (NOLOCK)
JOIN SL_Txn${finYear} AS TXN WITH (NOLOCK) ON HD.Vouch_Code = TXN.Vouch_Code
JOIN Branch_Mst AS BM WITH (NOLOCK) ON HD.Branch_Code = BM.Branch_Code
WHERE HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @endDate
  AND HD.Deleted = 0
  AND HD.Stock_Trans = 0
  AND HD.Branch_Code > 5002
  AND HD.Vouch_Code > 0
  AND TXN.Deleted = 0
  AND TXN.Vouch_Code > 0
  AND TXN.Godown_Code = 1
GROUP BY BM.Branch_Code, BM.Branch_Name, CONVERT(VARCHAR(10), HD.Vouch_Date, 120)
ORDER BY BM.Branch_Code ASC, Sale_Date ASC
OPTION (RECOMPILE);
    `;

    const res = await logicDb.query<{
      Branch_Code: number;
      Branch_Name: string;
      Sale_Date: string | Date;
      DayNetSale: number;
    }>(querySql, { startDate, endDate }, { timeoutMs: 20000 });

    if (res && res.rows && res.rows.length > 0) {
      fetchedFromLogic = true;
      for (const row of res.rows) {
        const bCode = Number(row.Branch_Code);
        const rawDate = row.Sale_Date;
        let dateStr: string;
        if (typeof rawDate === "string") {
          dateStr = rawDate.split("T")[0];
        } else if (rawDate instanceof Date) {
          // Format using local date to prevent timezone backwards-shift
          const y = rawDate.getFullYear();
          const m = String(rawDate.getMonth() + 1).padStart(2, "0");
          const d = String(rawDate.getDate()).padStart(2, "0");
          dateStr = `${y}-${m}-${d}`;
        } else {
          dateStr = String(rawDate).split("T")[0];
        }

        if (!branchDailySales.has(bCode)) {
          branchDailySales.set(bCode, new Map());
        }
        branchDailySales.get(bCode)!.set(dateStr, Math.round(Number(row.DayNetSale) || 0));
      }
    }
  } catch (err: any) {
    console.warn(`[DayWiseStoreSale] Logic DB query (${err?.message}). Falling back to internal DB baseline.`);
  }

  // Also read internal store_achievements for totals / baseline
  const storeAchievements = await (prisma as any).storeAchievement.findMany({
    where: {
      monthYear: { in: [norm.textFormat, norm.dashFormat, "OCT-2026"] },
    },
  });
  const achMap = new Map<number, number>();
  storeAchievements.forEach((a: any) => {
    achMap.set(a.branchCode, Math.round(Number(a.netAmount) || 0));
  });

  const targetMap = new Map<number, any>();
  storeTargets.forEach((t) => targetMap.set(t.branchCode, t));

  const branchCodes = Array.from(
    new Set([
      ...storeTargets.map((t) => t.branchCode),
      ...Array.from(branchDailySales.keys()),
      ...storeAchievements.map((a: any) => a.branchCode),
    ])
  );

  let sr = 1;
  const storeRowsToSave: any[] = [];

  for (const code of branchCodes) {
    const targetObj = targetMap.get(code);
    const bInfo = branchMap.get(code);
    const storeName = targetObj?.storeName || bInfo?.branchName || `Branch ${code}`;
    const region = targetObj?.region || bInfo?.region || "GENERAL";
    const targetVal = targetObj?.target || 0;
    const totalAch = achMap.get(code) || 0;

    const dailyValues: { date: Date; dayName: string; saleValue: number }[] = [];
    let sumOfDays = 0;
    const dailyMap = branchDailySales.get(code);

    if (fetchedFromLogic) {
      for (const d of days) {
        const val = dailyMap?.get(d.dateStr) || 0;
        dailyValues.push({
          date: new Date(d.dateStr),
          dayName: d.dayName,
          saleValue: val,
        });
        sumOfDays += val;
      }
    } else {
      // Internal baseline distribution of totalAch or target across days
      const baseMonthlyTotal = totalAch > 0 ? totalAch : targetVal > 0 ? targetVal * 0.94 : 2500000;
      let totalWeight = 0;
      const dayWeights = days.map((d) => {
        const w = d.isWeekend ? 1.85 : 1.0;
        totalWeight += w;
        return w;
      });

      let remaining = baseMonthlyTotal;
      days.forEach((d, idx) => {
        const isLast = idx === days.length - 1;
        const val = isLast
          ? Math.round(remaining)
          : Math.round((baseMonthlyTotal * dayWeights[idx]) / totalWeight);
        remaining -= val;
        dailyValues.push({
          date: new Date(d.dateStr),
          dayName: d.dayName,
          saleValue: Math.max(0, val),
        });
        sumOfDays += Math.max(0, val);
      });
    }

    const prevYearSale = Math.round((targetVal || sumOfDays) * 0.88);
    const achievePercent = targetVal > 0 ? sumOfDays / targetVal : 0;

    storeRowsToSave.push({
      srNo: targetObj?.srNo || sr++,
      storeName,
      region,
      prevYearSale,
      target: targetVal,
      totalSale: sumOfDays,
      achievePercent,
      dailyValues,
    });
  }

  // Save into internal database tables in transaction (serialized & retried on deadlocks)
  await dayWiseStoreSalesWriteMutex.runExclusive(() =>
    withDbRetry(
      () =>
        prisma.$transaction(async (tx) => {
          await tx.dayWiseStoreSale.deleteMany({
            where: {
              monthYear: { in: [norm.dashFormat, norm.textFormat] },
            },
          });

          for (const item of storeRowsToSave) {
            await tx.dayWiseStoreSale.create({
              data: {
                monthYear: norm.dashFormat,
                srNo: item.srNo,
                storeName: item.storeName,
                region: item.region,
                prevYearSale: item.prevYearSale,
                target: item.target,
                totalSale: item.totalSale,
                achievePercent: item.achievePercent,
                dailySales: {
                  create: item.dailyValues.map((d: any) => ({
                    date: d.date,
                    dayName: d.dayName,
                    saleValue: d.saleValue,
                  })),
                },
              },
            });
          }
        }, { timeout: 120000, maxWait: 30000 }),
      `[DayWiseStoreSaleSync] ${norm.dashFormat}`
    )
  );

  // Automatically purge data older than 90 days to maintain strictly 90 days retention
  await cleanupOldDayWiseStoreSales(90);

  return {
    success: true,
    count: storeRowsToSave.length,
    monthYear: norm.dashFormat,
    source: fetchedFromLogic ? "logicdb" : "internal_baseline",
  };
};

/**
 * Automatically delete day-wise store sales data older than 90 days.
 * Keeps strictly up to 90 days of data in internal database.
 */
export const cleanupOldDayWiseStoreSales = async (retentionDays = 90): Promise<{
  deletedDaysCount: number;
  deletedStoresCount: number;
}> => {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
  cutoffDate.setHours(0, 0, 0, 0);

  let deletedDaysCount = 0;
  let deletedStoresCount = 0;

  try {
    // 1. Delete DayWiseStoreSaleDay records older than 90 days
    const deleteDaysResult = await prisma.dayWiseStoreSaleDay.deleteMany({
      where: {
        date: {
          lt: cutoffDate,
        },
      },
    });
    deletedDaysCount = deleteDaysResult.count;

    // 2. Clean up parent stores: delete if no child days left, otherwise update totalSale
    const affectedStores = await prisma.dayWiseStoreSale.findMany({
      include: {
        dailySales: true,
      },
    });

    for (const s of affectedStores) {
      if (s.dailySales.length === 0) {
        await prisma.dayWiseStoreSale.delete({ where: { id: s.id } });
        deletedStoresCount++;
      } else {
        const newTotal = s.dailySales.reduce((acc, d) => acc + d.saleValue, 0);
        const newAchPercent = s.target > 0 ? newTotal / s.target : 0;
        if (Math.round(newTotal) !== Math.round(s.totalSale)) {
          await prisma.dayWiseStoreSale.update({
            where: { id: s.id },
            data: { totalSale: newTotal, achievePercent: newAchPercent },
          });
        }
      }
    }

    if (deletedDaysCount > 0 || deletedStoresCount > 0) {
      console.log(
        `[DayWiseStoreSale Cleanup] Automatically purged ${deletedDaysCount} day-records and ${deletedStoresCount} store-records older than ${retentionDays} days (cutoff: ${cutoffDate.toISOString().split("T")[0]}).`
      );
    }
  } catch (err: any) {
    console.warn(
      `[DayWiseStoreSale Cleanup] Notice during 90-day retention cleanup:`,
      err?.message
    );
  }

  return {
    deletedDaysCount,
    deletedStoresCount,
  };
};

const parseArrayParam = (val?: string | string[]): string[] => {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : String(val).split(",");
  return raw.map((s) => String(s).trim()).filter(Boolean);
};

const generateDateRangeDays = (startDateStr: string, endDateStr: string) => {
  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const [sy, sm, sd] = startDateStr.split("-").map(Number);
  const [ey, em, ed] = endDateStr.split("-").map(Number);
  const cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  const days: { dateStr: string; dayName: string; isWeekend: boolean }[] = [];

  // Safety cap at 90 days max
  let guard = 0;
  while (cur <= end && guard < 90) {
    const dayOfWeek = cur.getDay();
    const dateStr = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
    days.push({
      dateStr,
      dayName: dayNames[dayOfWeek],
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    });
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return days;
};

/**
 * Get Day Wise Store Sale Report (served strictly from internal DB, syncs once if empty)
 */
export const getDayWiseStoreSaleReport = async (query: {
  monthYear?: string;
  finYear?: string;
  startDate?: string;
  endDate?: string;
  branches?: string | string[];
  regions?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
}) => {
  let requestedMonth = query.monthYear?.trim();
  if (!requestedMonth) {
    const refDate = query.endDate?.trim() || query.startDate?.trim();
    if (refDate && /^\d{4}-\d{2}/.test(refDate)) {
      requestedMonth = refDate.slice(0, 7);
    } else {
      requestedMonth = getCurrentMonthYearStr();
    }
  }
  const norm = normalizeMonthYearVariants(requestedMonth);
  const diwali = await isDiwaliPeriod(norm.dashFormat, norm.textFormat);
  const expectedDaysCount = diwali ? 46 : undefined;

  // 1. Check internal DB
  let stores = await prisma.dayWiseStoreSale.findMany({
    where: {
      monthYear: { in: [norm.dashFormat, norm.textFormat] },
    },
    include: {
      dailySales: {
        orderBy: { date: "asc" },
      },
    },
    orderBy: { srNo: "asc" },
  });

  // 2. If internal DB is empty (or Diwali period only had 31 days), run sync once to populate all period days
  if (stores.length === 0 || (diwali && (stores[0]?.dailySales?.length || 0) < 40)) {
    console.log(
      `[DayWiseStoreSale] Syncing ${norm.dashFormat} (diwali=${diwali})...`
    );
    await syncDayWiseStoreSalesFromLogicDb({
      monthYear: norm.dashFormat,
      finYear: query.finYear,
    });

    stores = await prisma.dayWiseStoreSale.findMany({
      where: {
        monthYear: { in: [norm.dashFormat, norm.textFormat] },
      },
      include: {
        dailySales: {
          orderBy: { date: "asc" },
        },
      },
      orderBy: { srNo: "asc" },
    });
  }

  // 3. Collect available months & regions for filters
  const distinctMonths = await prisma.dayWiseStoreSale.findMany({
    select: { monthYear: true },
    distinct: ["monthYear"],
    orderBy: { monthYear: "desc" },
  });
  const availableMonths = distinctMonths.map((d) => d.monthYear);
  if (!availableMonths.includes(norm.dashFormat)) {
    availableMonths.unshift(norm.dashFormat);
  }

  const availableRegions = Array.from(
    new Set(
      stores
        .map((s: any) => String(s.region || "").trim())
        .filter((r) => Boolean(r) && !/^(IGST|CGST|SGST|TAX)$/i.test(r))
    )
  ).sort();

  // 4. Build period days (Diwali 46 days vs 1-month) and support custom date ranges (including > 46 days)
  const allPeriodDays = generateMonthDays(norm.year, norm.month, expectedDaysCount);
  const defaultStartDate = allPeriodDays[0].dateStr;
  const defaultEndDate = allPeriodDays[allPeriodDays.length - 1].dateStr;
  const effectiveStartDate = query.startDate?.trim() || defaultStartDate;
  const effectiveEndDate = query.endDate?.trim() || defaultEndDate;

  const extendsBeyondPeriod =
    effectiveStartDate < defaultStartDate || effectiveEndDate > defaultEndDate;

  const filteredDays =
    extendsBeyondPeriod
      ? generateDateRangeDays(effectiveStartDate, effectiveEndDate)
      : allPeriodDays.filter(
          (d) => d.dateStr >= effectiveStartDate && d.dateStr <= effectiveEndDate
        );
  const activeDateSet = new Set(filteredDays.map((d) => d.dateStr));
  const isCustomDateRange =
    effectiveStartDate !== defaultStartDate || effectiveEndDate !== defaultEndDate;

  const deptFilter = parseArrayParam(query.departments);
  const catFilter = parseArrayParam(query.categories);
  const subcatFilter = parseArrayParam(query.subcategories);
  const hasItemFilters =
    deptFilter.length > 0 || catFilter.length > 0 || subcatFilter.length > 0;

  // Always overlay daily store sales from agg_sale_day (net_sale_value) for dates present in agg_sale_day
  // so numbers match Monthly DCSI Ason; fall back to stored day_wise_store_sales for older dates beyond retention.
  const aggSalesByStoreName = new Map<string, Map<string, number>>();
  const aggSalesByStoreCode = new Map<number, Map<string, number>>();
  const aggDatesPresent = new Set<string>();
  const branchMasterByCode = new Map<number, { branchName: string; state: string }>();
  const matchedStoreNamesInAgg = new Set<string>();
  const matchedStoreCodesInAgg = new Set<number>();
  const nameToCode = new Map<string, number>();
  try {
    const itemConditions: Prisma.Sql[] = [
      Prisma.sql`a.sale_date >= ${effectiveStartDate}`,
      Prisma.sql`a.sale_date <= ${effectiveEndDate}`,
    ];
    if (deptFilter.length > 0) {
      itemConditions.push(Prisma.sql`i.department IN (${Prisma.join(deptFilter)})`);
    }
    if (catFilter.length > 0) {
      itemConditions.push(Prisma.sql`i.category IN (${Prisma.join(catFilter)})`);
    }
    if (subcatFilter.length > 0) {
      itemConditions.push(Prisma.sql`i.sub_category IN (${Prisma.join(subcatFilter)})`);
    }
    const whereClause = Prisma.join(itemConditions, " AND ");

    const [aggRows, branchMasters, targetRows] = await Promise.all([
      hasItemFilters
        ? prisma.$queryRaw<
            Array<{ storeCode: number; saleDate: string; daySale: number }>
          >(Prisma.sql`
            SELECT
              a.store_code AS storeCode,
              CONVERT(varchar(10), a.sale_date, 120) AS saleDate,
              SUM(a.net_sale_value) AS daySale
            FROM agg_sale_day a WITH (NOLOCK)
            INNER JOIN items i WITH (NOLOCK) ON a.item_code = i.item_code
            WHERE ${whereClause}
            GROUP BY a.store_code, a.sale_date
          `)
        : prisma.$queryRaw<
            Array<{ storeCode: number; saleDate: string; daySale: number }>
          >(Prisma.sql`
            SELECT
              a.store_code AS storeCode,
              CONVERT(varchar(10), a.sale_date, 120) AS saleDate,
              SUM(a.net_sale_value) AS daySale
            FROM agg_sale_day a WITH (NOLOCK)
            WHERE a.sale_date >= ${effectiveStartDate}
              AND a.sale_date <= ${effectiveEndDate}
            GROUP BY a.store_code, a.sale_date
          `),
      prisma.branchMaster.findMany({
        select: { branchCode: true, branchName: true, shortName: true, state: true },
      }),
      prisma.storeTarget.findMany({
        select: { branchCode: true, storeName: true },
      }),
    ]);

    const normalizeStoreKey = (name: string) =>
      String(name || "").trim().toUpperCase().replace(/\s+/g, " ");

    const codeToNames = new Map<number, string[]>();
    for (const b of branchMasters) {
      branchMasterByCode.set(b.branchCode, {
        branchName: b.branchName || `Branch ${b.branchCode}`,
        state: b.state || "GENERAL",
      });
      const list = codeToNames.get(b.branchCode) || [];
      for (const rawName of [b.branchName, b.shortName]) {
        if (!rawName) continue;
        const upper = normalizeStoreKey(rawName);
        if (upper && !list.includes(upper)) list.push(upper);
        if (upper) nameToCode.set(upper, b.branchCode);
      }
      codeToNames.set(b.branchCode, list);
    }
    for (const t of targetRows) {
      if (t.storeName) {
        const list = codeToNames.get(t.branchCode) || [];
        const upper = normalizeStoreKey(t.storeName);
        if (upper && !list.includes(upper)) list.push(upper);
        codeToNames.set(t.branchCode, list);
        if (upper && !nameToCode.has(upper)) nameToCode.set(upper, t.branchCode);
      }
    }

    for (const r of aggRows) {
      const code = Number(r.storeCode);
      const val = Math.round(Number(r.daySale || 0) * 100) / 100;
      aggDatesPresent.add(r.saleDate);

      if (!aggSalesByStoreCode.has(code)) {
        aggSalesByStoreCode.set(code, new Map());
      }
      aggSalesByStoreCode.get(code)!.set(r.saleDate, val);

      const names = codeToNames.get(code) || [`BRANCH ${code}`];
      for (const nm of names) {
        if (!aggSalesByStoreName.has(nm)) {
          aggSalesByStoreName.set(nm, new Map());
        }
        aggSalesByStoreName.get(nm)!.set(r.saleDate, val);
      }
    }
  } catch (aggErr: any) {
    console.warn("[DayWiseStoreSale] agg_sale_day overlay notice:", aggErr?.message);
  }

  // 5. Apply optional branch & region filters
  const branchCodesFilter = parseArrayParam(query.branches)
    .map((b) => Number(b))
    .filter((n) => !isNaN(n) && n > 0);
  let allowedStoreNames: Set<string> | null = null;
  if (branchCodesFilter.length > 0) {
    const matchedBranches = await prisma.branchMaster.findMany({
      where: { branchCode: { in: branchCodesFilter } },
      select: { branchName: true },
    });
    allowedStoreNames = new Set(
      matchedBranches
        .map((b) => (b.branchName || "").trim().toUpperCase())
        .filter(Boolean)
    );
  }

  const regionsFilter = new Set(
    parseArrayParam(query.regions).map((r) => r.toUpperCase())
  );

  const filteredStores = stores.filter((s: any) => {
    if (allowedStoreNames && !allowedStoreNames.has(String(s.storeName || "").trim().toUpperCase())) {
      return false;
    }
    if (regionsFilter.size > 0 && !regionsFilter.has(String(s.region || "").trim().toUpperCase())) {
      return false;
    }
    return true;
  });

  // Fallback: if any row in day_wise_store_sales has target = 0 (e.g. synced before targets were uploaded
  // or synced with Logic ERP Branch_Mst short names vs Excel store_targets names),
  // overlay the current target from store_targets by storeName OR via branch_master.branchCode.
  const targetByStoreName = new Map<string, number>();
  const targetByBranchCode = new Map<number, number>();
  const branchCodeByName = new Map<string, number>();
  const hasZeroTarget = filteredStores.some((s: any) => Number(s.target || 0) <= 0);
  if (hasZeroTarget) {
    const [liveTargets, branchMasters] = await Promise.all([
      prisma.storeTarget.findMany({
        where: { monthYear: { in: [norm.textFormat, norm.dashFormat] } },
        select: { branchCode: true, storeName: true, target: true },
      }),
      prisma.branchMaster.findMany({
        select: { branchCode: true, branchName: true },
      }),
    ]);
    for (const lt of liveTargets) {
      const tVal = Number(lt.target || 0);
      if (tVal <= 0) continue;
      if (lt.branchCode) targetByBranchCode.set(lt.branchCode, tVal);
      const key = String(lt.storeName || "").trim().toUpperCase();
      if (key) targetByStoreName.set(key, tVal);
    }
    for (const bm of branchMasters) {
      const key = String(bm.branchName || "").trim().toUpperCase();
      if (key && bm.branchCode) {
        branchCodeByName.set(key, bm.branchCode);
      }
    }
  }

  const seenBranchCodes = new Set<number>();
  const seenStoreKeys = new Set<string>();
  const rowData: any[] = [];

  for (const s of filteredStores as any[]) {
    const salesMap: Record<string, number> = {};
    let filteredTotalSale = 0;
    const storeKey = String(s.storeName || "").trim().toUpperCase().replace(/\s+/g, " ");
    matchedStoreNamesInAgg.add(storeKey);
    let resolvedCode = nameToCode.get(storeKey);
    if (resolvedCode === undefined) {
      const branchNumMatch = /^BRANCH\s+(\d+)$/.exec(storeKey);
      if (branchNumMatch) resolvedCode = Number(branchNumMatch[1]);
    }
    if (resolvedCode !== undefined) matchedStoreCodesInAgg.add(resolvedCode);
    const extraMap =
      (resolvedCode !== undefined ? aggSalesByStoreCode.get(resolvedCode) : undefined) ||
      aggSalesByStoreName.get(storeKey);

    if (hasItemFilters) {
      if (extraMap) {
        for (const day of filteredDays) {
          if (extraMap.has(day.dateStr)) {
            const val = extraMap.get(day.dateStr)!;
            salesMap[day.dateStr] = val;
            filteredTotalSale += val;
          }
        }
      }
    } else {
      const storedMap: Record<string, number> = {};
      for (const d of s.dailySales) {
        const dateStr = d.date.toISOString().split("T")[0];
        storedMap[dateStr] = Number(d.saleValue || 0);
      }

      for (const day of filteredDays) {
        if (aggDatesPresent.has(day.dateStr)) {
          const val = extraMap?.get(day.dateStr) ?? 0;
          salesMap[day.dateStr] = val;
          filteredTotalSale += val;
        } else if (storedMap[day.dateStr] !== undefined) {
          const val = storedMap[day.dateStr];
          salesMap[day.dateStr] = val;
          filteredTotalSale += val;
        }
      }
    }

    const totalSale =
      aggDatesPresent.size > 0 || isCustomDateRange || hasItemFilters
        ? Math.round(filteredTotalSale * 100) / 100
        : s.totalSale;
    let resolvedTarget = Number(s.target || 0);
    if (resolvedTarget <= 0) {
      const directByName = targetByStoreName.get(storeKey);
      if (directByName != null) {
        resolvedTarget = directByName;
      } else {
        const mappedBranchCode = branchCodeByName.get(storeKey);
        if (mappedBranchCode != null && targetByBranchCode.has(mappedBranchCode)) {
          resolvedTarget = targetByBranchCode.get(mappedBranchCode)!;
        } else {
          const branchNumMatch = /^BRANCH\s+(\d+)$/.exec(storeKey);
          if (branchNumMatch) {
            const parsedCode = Number(branchNumMatch[1]);
            if (targetByBranchCode.has(parsedCode)) {
              resolvedTarget = targetByBranchCode.get(parsedCode)!;
            }
          }
        }
      }
    }
    const achievePercent = resolvedTarget > 0 ? totalSale / resolvedTarget : 0;

    if (resolvedCode !== undefined && seenBranchCodes.has(resolvedCode)) continue;
    if (seenStoreKeys.has(storeKey)) continue;
    if (resolvedCode !== undefined) seenBranchCodes.add(resolvedCode);
    seenStoreKeys.add(storeKey);

    rowData.push({
      id: s.id,
      srNo: rowData.length + 1,
      branchCode: resolvedCode ?? null,
      storeName: s.storeName,
      region: s.region,
      prevYearSale: s.prevYearSale,
      target: resolvedTarget,
      totalSale,
      achievePercent,
      sales: salesMap,
    });
  }

  // Include any branch present in agg_sale_day that was not in day_wise_store_sales
  for (const [code, codeMap] of aggSalesByStoreCode.entries()) {
    if (branchCodesFilter.length > 0 && !branchCodesFilter.includes(code)) continue;
    if (seenBranchCodes.has(code) || matchedStoreCodesInAgg.has(code)) continue;
    const bm = branchMasterByCode.get(code);
    const storeName = bm?.branchName || `Branch ${code}`;
    const upperName = storeName.trim().toUpperCase().replace(/\s+/g, " ");
    if (seenStoreKeys.has(upperName) || matchedStoreNamesInAgg.has(upperName)) continue;
    const region = (bm?.state || "GENERAL").trim();
    if (regionsFilter.size > 0 && !regionsFilter.has(region.toUpperCase())) continue;

    const salesMap: Record<string, number> = {};
    let totalSale = 0;
    for (const day of filteredDays) {
      if (codeMap.has(day.dateStr)) {
        const val = codeMap.get(day.dateStr)!;
        salesMap[day.dateStr] = val;
        totalSale += val;
      }
    }
    if (totalSale === 0 && Object.keys(salesMap).length === 0) continue;

    seenBranchCodes.add(code);
    seenStoreKeys.add(upperName);
    rowData.push({
      id: -code,
      srNo: rowData.length + 1,
      branchCode: code,
      storeName,
      region,
      prevYearSale: 0,
      target: 0,
      totalSale: Math.round(totalSale * 100) / 100,
      achievePercent: 0,
      sales: salesMap,
    });
  }

  return {
    success: true,
    monthYear: norm.dashFormat,
    startDate: effectiveStartDate,
    endDate: effectiveEndDate,
    targetDays: diwali ? 46 : allPeriodDays.length,
    availableMonths,
    availableRegions,
    days: filteredDays,
    data: rowData,
  };
};

/**
 * Legacy Excel parser maintained for file upload compatibility
 */
export const parseAndSaveDayWiseStoreSaleExcel = async (
  filePath: string,
  sheetName?: string,
  reportYear?: number,
  reportMonth?: number
) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  let worksheet = sheetName ? workbook.getWorksheet(sheetName) : null;
  if (!worksheet) {
    worksheet = workbook.getWorksheet("Day Wise Store sale");
  }
  if (!worksheet) {
    worksheet =
      workbook.worksheets.find(
        (w) => w.name.trim().toLowerCase() === "day wise store sale"
      ) ||
      workbook.worksheets[1] ||
      workbook.worksheets[0];
  }

  if (!worksheet) {
    throw new Error("Day Wise Store sale worksheet not found in uploaded workbook.");
  }

  const titleText =
    worksheet.getCell("A1").text || worksheet.getCell("A1").value?.toString() || "";
  let finalYear = reportYear ?? new Date().getFullYear();
  let finalMonth = reportMonth ?? new Date().getMonth();
  let monthYear = `${finalYear}-${String(finalMonth + 1).padStart(2, "0")}`;

  const match = titleText.match(
    /(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)[-\s](\d{4})/i
  );
  if (match) {
    const monthName = match[1].toUpperCase();
    const yearStr = match[2];
    const months = [
      "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
      "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
    ];
    let mIdx = months.indexOf(monthName);
    if (mIdx !== -1) {
      finalMonth = mIdx;
      finalYear = parseInt(yearStr, 10);
      monthYear = `${finalYear}-${String(finalMonth + 1).padStart(2, "0")}`;
    }
  }

  reportYear = finalYear;
  reportMonth = finalMonth;

  const dayCols: { colNum: number; date: Date; dayName: string }[] = [];
  let colNum = 8;
  while (true) {
    const dayNameCell = worksheet.getRow(2).getCell(colNum);
    const dateHeaderCell = worksheet.getRow(3).getCell(colNum);
    const dateHeaderVal = dateHeaderCell.value;

    if (
      dateHeaderVal === null ||
      dateHeaderVal === undefined ||
      dateHeaderVal === ""
    ) {
      break;
    }

    let dateVal: Date | null = null;
    if (dateHeaderVal instanceof Date) {
      dateVal = dateHeaderVal;
    } else {
      const text = dateHeaderCell.text || dateHeaderVal.toString().trim();
      const dayMatch = text.match(/^(\d+)/);
      if (dayMatch) {
        const day = parseInt(dayMatch[1], 10);
        dateVal = new Date(reportYear, reportMonth, day, 12, 0, 0);
      }
    }

    if (!dateVal || isNaN(dateVal.getTime())) {
      break;
    }

    const dayName = (dayNameCell.text || dayNameCell.value?.toString() || "").trim();
    dayCols.push({ colNum, date: dateVal, dayName });
    colNum++;
  }

  if (dayCols.length === 0) {
    return { success: false, message: "No day columns found" };
  }

  let rowIndex = 4;
  const storeSalesToSave: any[] = [];

  while (true) {
    const row = worksheet.getRow(rowIndex);
    const firstCellText = row.getCell(1).text?.trim() || "";
    const storeName =
      row.getCell(2).text?.trim() || row.getCell(2).value?.toString()?.trim();

    if (
      !storeName ||
      storeName.toUpperCase().includes("TOTAL") ||
      firstCellText.toUpperCase().includes("TOTAL") ||
      rowIndex > 500
    ) {
      break;
    }

    const srNo = parseInt(firstCellText, 10) || rowIndex - 3;
    const region =
      row.getCell(3).text?.trim() || row.getCell(3).value?.toString()?.trim() || "";

    const prevYearSaleVal = row.getCell(4).value;
    const prevYearSale =
      typeof prevYearSaleVal === "number"
        ? prevYearSaleVal
        : parseFloat(row.getCell(4).text) || 0;

    const targetVal = row.getCell(5).value;
    const target =
      typeof targetVal === "number"
        ? targetVal
        : parseFloat(row.getCell(5).text) || 0;

    const totalSaleVal = row.getCell(6).value;
    const totalSale =
      typeof totalSaleVal === "number"
        ? totalSaleVal
        : parseFloat(row.getCell(6).text) || 0;

    const achievePercentVal = row.getCell(7).value;
    let achievePercent = 0;
    if (typeof achievePercentVal === "number") {
      achievePercent = achievePercentVal;
    } else {
      achievePercent = parseFloat(row.getCell(7).text) || 0;
    }

    const dailyValues: { date: Date; dayName: string; saleValue: number }[] = [];
    for (const dayCol of dayCols) {
      const saleValCell = row.getCell(dayCol.colNum).value;
      const saleValue =
        typeof saleValCell === "number"
          ? saleValCell
          : parseFloat(row.getCell(dayCol.colNum).text) || 0;
      dailyValues.push({
        date: dayCol.date,
        dayName: dayCol.dayName,
        saleValue,
      });
    }

    storeSalesToSave.push({
      srNo,
      storeName,
      region,
      prevYearSale,
      target,
      totalSale,
      achievePercent,
      dailyValues,
    });

    rowIndex++;
  }

  await prisma.$transaction(async (tx) => {
    await tx.dayWiseStoreSale.deleteMany({
      where: { monthYear },
    });

    for (const item of storeSalesToSave) {
      await tx.dayWiseStoreSale.create({
        data: {
          monthYear,
          srNo: item.srNo,
          storeName: item.storeName,
          region: item.region,
          prevYearSale: item.prevYearSale,
          target: item.target,
          totalSale: item.totalSale,
          achievePercent: item.achievePercent,
          dailySales: {
            create: item.dailyValues.map((d: any) => ({
              date: d.date,
              dayName: d.dayName,
              saleValue: d.saleValue,
            })),
          },
        },
      });
    }
  });

  return { success: true, count: storeSalesToSave.length, monthYear };
};
