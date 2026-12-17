import { logicDb } from "../../../database/external";
import prisma from "../../../database/prisma";

export interface LogicAchievementOptions {
  startDate?: string | Date;
  endDate?: string | Date;
  finYear?: string;
  monthYear?: string;
  periodName?: string;
  branchCodes?: number[];
}

export interface StoreAchievementRecord {
  branchCode: number;
  branchName?: string;
  netAmount: number; // Net Sales Amount (Sale - Return)
  achievement?: number;
  source: "logicdb" | "fallback";
}

/**
 * Determine Financial Year string (e.g. "20262027" for FY 2026-2027)
 * In Logic ERP database, the financial year pattern is YYYY(YYYY+1), e.g. "20262027",
 * corresponding to tables like SL_Head20262027, SL_Txn20262027, SL_Head120262027.
 */
export function getLogicFinYear(dateOrStr?: string | Date): string {
  const d = dateOrStr ? new Date(dateOrStr) : new Date();
  const year = isNaN(d.getFullYear())
    ? new Date().getFullYear()
    : d.getFullYear();
  const month = isNaN(d.getMonth())
    ? new Date().getMonth() + 1
    : d.getMonth() + 1; // 1-based (1-12)

  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;

  // 8-digit financial year pattern: e.g. "20262027"
  return `${startYear}${endYear}`;
}

/**
 * Normalizes input finYear into the 8-digit pattern (e.g. "26" -> "20262027", "2026" -> "20262027")
 */
export function normalizeLogicFinYear(input?: string): string {
  if (!input) return "";
  const clean = input.trim();
  // Already 8 digits, e.g. 20262027
  if (/^\d{8}$/.test(clean)) {
    return clean;
  }
  // 4 digits, e.g. 2026 -> 20262027
  if (/^\d{4}$/.test(clean)) {
    const y = parseInt(clean, 10);
    return `${y}${y + 1}`;
  }
  // 2 digits, e.g. 26 -> 20262027
  if (/^\d{2}$/.test(clean)) {
    const y = 2000 + parseInt(clean, 10);
    return `${y}${y + 1}`;
  }
  return clean;
}

/**
 * Dynamically discover available SL_Head / SL_Head1 tables in LOGICDBS99
 * and pick the matching financial year suffix (e.g. "20262027").
 */
let cachedTableSuffixes: string[] | null = null;
let lastCacheTime = 0;

export async function detectLogicFinYearSuffix(
  preferredFinYear?: string,
): Promise<{
  activeSuffix: string;
  availableTables: string[];
}> {
  const now = Date.now();
  // Cache for 5 minutes
  if (!cachedTableSuffixes || now - lastCacheTime > 300000) {
    try {
      const res = await logicDb.query<{ TABLE_NAME: string }>(
        "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE (TABLE_NAME LIKE 'SL_Head%' OR TABLE_NAME LIKE 'sl_head%') AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME DESC",
      );
      if (res && res.rows && res.rows.length > 0) {
        cachedTableSuffixes = res.rows.map((r) => r.TABLE_NAME);
        lastCacheTime = now;
        console.log(
          "[LogicDB] Discovered SL_Head tables in LOGICDBS99:",
          cachedTableSuffixes,
        );
      } else {
        cachedTableSuffixes = [];
      }
    } catch (err: any) {
      console.warn(
        "[LogicDB] Could not list SL_Head tables from INFORMATION_SCHEMA:",
        err?.message,
      );
      cachedTableSuffixes = [];
    }
  }

  const available = cachedTableSuffixes || [];
  const normalizedPreferred =
    normalizeLogicFinYear(preferredFinYear) || "20262027";

  // 1. Direct match for preferred finYear (e.g. "20262027" -> sl_head20262027 or Sl_Head120262027)
  const directMatch =
    available.find(
      (t) => t.toLowerCase() === `sl_head${normalizedPreferred.toLowerCase()}`,
    ) ||
    available.find(
      (t) => t.toLowerCase() === `sl_head1${normalizedPreferred.toLowerCase()}`,
    ) ||
    available.find((t) =>
      t.toLowerCase().includes(normalizedPreferred.toLowerCase()),
    );

  if (directMatch) {
    console.log(
      `[LogicDB] Direct match found: '${directMatch}' -> using FY '${normalizedPreferred}'`,
    );
    return { activeSuffix: normalizedPreferred, availableTables: available };
  }

  // 2. If no tables discovered from INFORMATION_SCHEMA, use normalized preferred
  if (available.length === 0) {
    return {
      activeSuffix: normalizedPreferred,
      availableTables: [],
    };
  }

  // 2. Find all tables with year numbers
  const candidateTables = available.filter((t) => /\d{4,8}/.test(t));
  if (candidateTables.length > 0) {
    // Pick highest year table (e.g. sl_head120262027 -> 20262027)
    const bestTable = candidateTables[0];
    const numMatch = bestTable.match(/\d{8}/) || bestTable.match(/\d+/);
    let suffix = numMatch ? numMatch[0] : "";
    // If table was sl_head120262027 and matched 120262027, strip the '1' prefix
    if (suffix.length === 9 && suffix.startsWith("1")) {
      suffix = suffix.slice(1);
    }
    console.log(
      `[LogicDB] Auto-selected table '${bestTable}' with FY suffix '${suffix}'`,
    );
    return {
      activeSuffix: suffix || normalizedPreferred || "20262027",
      availableTables: available,
    };
  }

  return {
    activeSuffix: normalizedPreferred || "20262027",
    availableTables: available,
  };
}

let storeAchievementsTableEnsured = false;

export function getCurrentMonthYearStr(): string {
  const d = new Date();
  const months = [
    "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
    "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
  ];
  return `${months[d.getMonth()]}-${d.getFullYear()}`;
}

/**
 * Resolve start and end dates from month-year (e.g. "OCT-2026" or "2026-10")
 * Start date: 1st of that month (e.g. "2026-10-01")
 * End date: Current date ("till now", e.g. "2026-11-06"), never tomorrow.
 */
export function resolvePeriodDates(
  monthYear?: string,
  periodName?: string,
): {
  startDate: string;
  endDate: string;
  periodStartLabel: string;
} {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const monthNames = [
    "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
    "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
  ];

  let year = now.getFullYear();
  let month = now.getMonth() + 1; // 1-12
  let monthName = monthNames[now.getMonth()];

  if (monthYear) {
    const ymMatch = monthYear.match(/(\d{4})[-_](\d{2})/);
    if (ymMatch) {
      year = parseInt(ymMatch[1], 10);
      month = parseInt(ymMatch[2], 10);
      monthName = monthNames[month - 1] || monthName;
    } else {
      const match = monthYear.match(
        /(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[a-z]*[-_\s]*(\d{4})?/i,
      );
      if (match) {
        monthName = match[1].toUpperCase();
        month = monthNames.indexOf(monthName) + 1;
        if (match[2]) {
          year = parseInt(match[2], 10);
        }
      }
    }
  }

  // Check periodName for custom start day, e.g. "1st OCT - 15th NOV"
  let startDay = 1;
  if (periodName) {
    const pMatch = periodName.match(
      /(\d+)(?:st|nd|rd|th)?\s+(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)/i,
    );
    if (pMatch) {
      startDay = parseInt(pMatch[1], 10);
      const mIdx = monthNames.indexOf(pMatch[2].toUpperCase());
      if (mIdx !== -1) {
        month = mIdx + 1;
        monthName = pMatch[2].toUpperCase();
      }
    }
  }

  const startDate = `${year}-${String(month).padStart(2, "0")}-${String(startDay).padStart(2, "0")}`;
  const periodStartLabel = `${startDay === 1 ? "1st" : `${startDay}th`} ${monthName}`;

  // End Date logic:
  // For active / ongoing periods, data "till now" is strictly today's date!
  let endDate = todayStr;
  const lastDayOfMonth = new Date(year, month, 0).toISOString().split("T")[0];

  // If the target is strictly in the past (historical month) and not an extended ongoing target
  if (lastDayOfMonth < todayStr && !periodName?.toLowerCase().includes("nov")) {
    endDate = lastDayOfMonth;
  } else {
    // Current / ongoing target: always today's date ("till now")
    endDate = todayStr;
  }

  return { startDate, endDate, periodStartLabel };
}

/**
 * Fetch branch achievement aggregated data from Logic DB using the exact Logic ERP query logic.
 * Calculates Net Achievement = (Sale Net Amt - Sale Return Net Amt) per branch.
 */
export async function fetchStoreAchievementsFromLogicDb(
  options: LogicAchievementOptions,
): Promise<{
  success: boolean;
  source: "logicdb" | "fallback";
  startDate: string;
  endDate: string;
  periodStartLabel: string;
  finYear: string;
  achievements: Map<number, StoreAchievementRecord>;
  error?: string;
}> {
  const dates = resolvePeriodDates(options.monthYear, options.periodName);
  const startDate = options.startDate
    ? typeof options.startDate === "string"
      ? options.startDate
      : options.startDate.toISOString().split("T")[0]
    : dates.startDate;

  const endDate = options.endDate
    ? typeof options.endDate === "string"
      ? options.endDate
      : options.endDate.toISOString().split("T")[0]
    : dates.endDate;

  // In SQL Server, HD.Vouch_Date is a DATETIME. To include all vouchers on `endDate` (including today up to 23:59:59.997),
  // the SQL upper bound `< @queryEndDate` must be 1 day after `endDate`.
  // Meanwhile, `endDate` remains strictly the user-facing/stored end date (today's date, never tomorrow).
  const endObj = new Date(endDate);
  endObj.setDate(endObj.getDate() + 1);
  const queryEndDate = endObj.toISOString().split("T")[0];

  const preferredYear = options.finYear || getLogicFinYear(startDate);
  const { activeSuffix: finYear, availableTables } =
    await detectLogicFinYearSuffix(preferredYear);

  // Build branch filter if specified
  let branchFilter = "";
  if (options.branchCodes && options.branchCodes.length > 0) {
    const safeCodes = options.branchCodes
      .map((c) => parseInt(String(c), 10))
      .filter((n) => !isNaN(n));
    if (safeCodes.length > 0) {
      branchFilter = `AND HD.Branch_Code IN (${safeCodes.join(",")})`;
    }
  }

  const achievementsMap = new Map<number, StoreAchievementRecord>();
  let lastError: string | undefined = undefined;

  // Attempt to query Logic DB with optimized indexed temp table
  try {
    const querySql = `
IF OBJECT_ID('tempdb..#ActiveHeads') IS NOT NULL DROP TABLE #ActiveHeads;

SELECT HD.Vouch_Code, HD.Branch_Code
INTO #ActiveHeads
FROM SL_Head${finYear} AS HD
JOIN Comm_Calc_Info AS CciBm ON HD.Comm_Calc_Code = CciBm.Code
JOIN Branch_Mst AS BM1 ON CciBm.ST_Branch_Code = BM1.Branch_Code
WHERE HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @queryEndDate
  AND HD.Deleted = 0
  AND (HD.Stock_Trans = 0 OR (HD.Stock_Trans = 1 AND BM1.Show_ST_As_Sale = 1))
  ${branchFilter};

CREATE CLUSTERED INDEX CIX_ActiveHeads ON #ActiveHeads (Vouch_Code);

SELECT
    BM.Branch_Code,
    BM.Branch_Name,
    SUM(CASE WHEN TXN.Sale_Or_Sr = 'SL' THEN TXN.Calc_Net_Amt ELSE -TXN.Calc_Net_Amt END) AS TotalAchievement
FROM #ActiveHeads AS H
JOIN SL_Txn${finYear} AS TXN ON H.Vouch_Code = TXN.Vouch_Code
JOIN Branch_Mst AS BM ON H.Branch_Code = BM.Branch_Code
GROUP BY BM.Branch_Code, BM.Branch_Name
ORDER BY BM.Branch_Code ASC;

IF OBJECT_ID('tempdb..#ActiveHeads') IS NOT NULL DROP TABLE #ActiveHeads;
    `;

    const result = await logicDb.query<{
      Branch_Code: number;
      Branch_Name: string;
      TotalAchievement: number;
    }>(
      querySql,
      {
        startDate,
        queryEndDate,
      },
      { timeoutMs: 300000 },
    );

    if (result && result.rows && result.rows.length > 0) {
      for (const row of result.rows) {
        const netAch = Math.round(Number(row.TotalAchievement || 0));
        achievementsMap.set(row.Branch_Code, {
          branchCode: row.Branch_Code,
          branchName: row.Branch_Name,
          achievement: netAch,
          netAmount: netAch,
          source: "logicdb",
        });
      }

      return {
        success: true,
        source: "logicdb",
        startDate,
        endDate,
        periodStartLabel: dates.periodStartLabel,
        finYear,
        achievements: achievementsMap,
      };
    }
  } catch (err: any) {
    lastError = err?.message || String(err);
    console.warn(
      `[LogicDB Achievement] Query error on table SL_Head${finYear} (${err?.message}). Available tables in LOGICDBS99: [${availableTables.join(", ")}]. Falling back to internal data.`,
    );
  }

  // Graceful fallback: return empty map with "fallback" source indicator
  return {
    success: false,
    source: "fallback",
    startDate,
    endDate,
    periodStartLabel: dates.periodStartLabel,
    finYear,
    achievements: achievementsMap,
    error: lastError,
  };
}

/**
 * Update and maintain store achievements in internal DB table `store_achievements`
 * according to fetchStoreAchievementsFromLogicDb.
 * Preserves history per [monthYear, branchCode, endDate] so snapshots across dates are maintained.
 */
export async function syncAndSaveStoreAchievementsToDb(
  options: LogicAchievementOptions = {},
) {
  const result = await fetchStoreAchievementsFromLogicDb(options);
  const activeMonth = options.monthYear?.trim().toUpperCase() || getCurrentMonthYearStr();

  if (!result || !result.achievements || result.achievements.size === 0) {
    return {
      success: false,
      message: (result as any)?.error
        ? `Logic DB query failed: ${(result as any).error}`
        : "No store achievements returned from Logic DB query.",
      count: 0,
      startDate: result?.startDate,
      endDate: result?.endDate,
      source: result?.source,
    };
  }

  // Ensure table exists in internal DB once per process
  if (!storeAchievementsTableEnsured) {
    try {
      await prisma.$executeRawUnsafe(`
        IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'store_achievements')
        BEGIN
          CREATE TABLE store_achievements (
            id INT IDENTITY(1,1) PRIMARY KEY,
            month_year NVARCHAR(100) NOT NULL,
            branch_code INT NOT NULL,
            net_amount FLOAT NOT NULL DEFAULT 0,
            start_date NVARCHAR(50) NOT NULL DEFAULT '',
            end_date NVARCHAR(50) NOT NULL DEFAULT '',
            created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE UNIQUE INDEX idx_store_ach_unique ON store_achievements (month_year, branch_code, start_date, end_date);
          CREATE INDEX idx_store_ach_month ON store_achievements (month_year);
          CREATE INDEX idx_store_ach_branch ON store_achievements (branch_code);
        END
        ELSE
        BEGIN
          IF COL_LENGTH('store_achievements', 'start_date') IS NULL
          BEGIN
            ALTER TABLE store_achievements ADD start_date NVARCHAR(50) NOT NULL DEFAULT '';
          END
          IF COL_LENGTH('store_achievements', 'end_date') IS NULL
          BEGIN
            ALTER TABLE store_achievements ADD end_date NVARCHAR(50) NOT NULL DEFAULT '';
          END

          IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_store_ach_unique' AND object_id = OBJECT_ID('store_achievements'))
          BEGIN
            DROP INDEX idx_store_ach_unique ON store_achievements;
          END

          IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_store_ach_unique_dates' AND object_id = OBJECT_ID('store_achievements'))
          BEGIN
            CREATE UNIQUE INDEX idx_store_ach_unique_dates ON store_achievements (month_year, branch_code, start_date, end_date);
          END
        END
      `);
      storeAchievementsTableEnsured = true;
    } catch (tErr: any) {
      console.warn(
        "[StoreAchievement Sync] Notice creating table / updating index:",
        tErr?.message,
      );
    }
  }

  const sDate = result.startDate || "";
  const eDate = result.endDate || "";
  const existingRows = await (prisma as any).storeAchievement.findMany({
    where: {
      monthYear: activeMonth,
      startDate: sDate,
      endDate: eDate,
    },
    select: { id: true, branchCode: true },
  });
  const existingByBranch = new Map<number, number>(
    existingRows.map((r: { id: number; branchCode: number }) => [r.branchCode, r.id]),
  );

  const toCreate: Array<{
    monthYear: string;
    branchCode: number;
    netAmount: number;
    startDate: string;
    endDate: string;
  }> = [];
  const updateOps: Array<Promise<any>> = [];

  for (const [branchCode, item] of result.achievements.entries()) {
    const existingId = existingByBranch.get(branchCode);
    if (existingId != null) {
      updateOps.push(
        (prisma as any).storeAchievement.update({
          where: { id: existingId },
          data: { netAmount: item.netAmount },
        }),
      );
    } else {
      toCreate.push({
        monthYear: activeMonth,
        branchCode,
        netAmount: item.netAmount,
        startDate: sDate,
        endDate: eDate,
      });
    }
  }

  if (toCreate.length > 0) {
    await (prisma as any).storeAchievement.createMany({ data: toCreate });
  }
  if (updateOps.length > 0) {
    await Promise.all(updateOps);
  }
  const savedCount = result.achievements.size;

  return {
    success: true,
    message: `Updated and preserved ${savedCount} records in store_achievements table for period ${result.startDate} to ${result.endDate}.`,
    count: savedCount,
    monthYear: activeMonth,
    startDate: result.startDate,
    endDate: result.endDate,
    source: result.source,
  };
}

/**
 * Joins internal `store_targets` and `store_achievements` tables
 * to return Target vs Achievement comparison data with complete metrics.
 */
export async function getJoinedStoreTargetVsAchievement(query: {
  monthYear?: string;
  startDate?: string;
  endDate?: string;
}) {
  const activeMonth = query.monthYear?.trim().toUpperCase() || "OCT-2026";

  // Query store targets for the month
  const targets = await prisma.storeTarget.findMany({
    where: { monthYear: activeMonth },
    orderBy: [{ srNo: "asc" }, { branchCode: "asc" }],
  });

  // Query store achievements preserving historical date ranges
  const achWhere: any = { monthYear: activeMonth };
  if (query.startDate && query.endDate) {
    achWhere.startDate = query.startDate;
    achWhere.endDate = query.endDate;
  }

  let achievements = await (prisma as any).storeAchievement.findMany({
    where: achWhere,
    orderBy: [{ endDate: "desc" }, { updatedAt: "desc" }],
  });

  if (achievements.length === 0 && (query.startDate || query.endDate)) {
    achievements = await (prisma as any).storeAchievement.findMany({
      where: { monthYear: activeMonth },
      orderBy: [{ endDate: "desc" }, { updatedAt: "desc" }],
    });
  }

  const achMap = new Map<number, any>();
  for (const ach of achievements) {
    // Only pick latest per branch
    if (!achMap.has(ach.branchCode)) {
      achMap.set(ach.branchCode, ach);
    }
  }

  // Pre-fetch branch masters for region / city / state
  const branchMasters = await prisma.branchMaster.findMany({
    select: { branchCode: true, branchName: true, state: true, city: true },
  });
  const branchMap = new Map<
    number,
    { branchName?: string | null; region: string }
  >();
  branchMasters.forEach((b) => {
    branchMap.set(b.branchCode, {
      branchName: b.branchName,
      region: (b.state || b.city || "GENERAL").trim().toUpperCase(),
    });
  });

  let totalTarget = 0;
  let totalAchievement = 0;

  const joinedRows = targets.map((t) => {
    const ach = achMap.get(t.branchCode);
    const netVal = ach ? Math.round(Number(ach.netAmount || 0)) : 0;
    const achPercent = t.target > 0 ? netVal / t.target : 0;
    const balance = netVal - t.target;

    totalTarget += t.target;
    totalAchievement += netVal;

    return {
      targetId: t.id,
      monthYear: t.monthYear,
      periodName: t.periodName,
      targetDays: t.targetDays,
      srNo: t.srNo,
      branchCode: t.branchCode,
      storeName: t.storeName,
      region: t.region,
      target: t.target,
      achievement: netVal,
      netAmount: netVal,
      net_amount: netVal,
      achPercent,
      balance,
      startDate: ach?.startDate || null,
      endDate: ach?.endDate || null,
      updatedAt: ach?.updatedAt || null,
    };
  });

  // If any branch exists in store_achievements but not in store_targets, include it
  const targetBranchCodes = new Set(targets.map((t) => t.branchCode));
  const additionalRows: any[] = [];
  let nextSr = targets.length + 1;

  for (const [code, ach] of achMap.entries()) {
    if (!targetBranchCodes.has(code)) {
      const bInfo = branchMap.get(code);
      const netVal = Math.round(Number(ach.netAmount || 0));

      totalAchievement += netVal;

      additionalRows.push({
        targetId: -code,
        monthYear: activeMonth,
        periodName: targets[0]?.periodName || `TARGET (${activeMonth})`,
        targetDays: targets[0]?.targetDays || 31,
        srNo: nextSr++,
        branchCode: code,
        storeName: bInfo?.branchName || `Branch ${code}`,
        region: bInfo?.region || "GENERAL",
        target: 0,
        achievement: netVal,
        netAmount: netVal,
        net_amount: netVal,
        achPercent: 0,
        balance: netVal,
        startDate: ach?.startDate || null,
        endDate: ach?.endDate || null,
        updatedAt: ach?.updatedAt || null,
      });
    }
  }

  const allRows = [...joinedRows, ...additionalRows];
  const totalStores = allRows.length;
  const overallAchPercent =
    totalTarget > 0 ? totalAchievement / totalTarget : 0;
  const totalBalance = totalAchievement - totalTarget;

  return {
    success: true,
    monthYear: activeMonth,
    summary: {
      totalStores,
      totalTarget,
      totalAchievement,
      overallAchPercent,
      totalBalance,
      periodName: targets[0]?.periodName || `TARGET (${activeMonth})`,
      targetDays: targets[0]?.targetDays || 31,
    },
    data: allRows,
  };
}
