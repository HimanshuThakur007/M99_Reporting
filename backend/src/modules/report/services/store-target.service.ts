import prisma from "../../../database/prisma";
import ExcelJS from "exceljs";
import { summaryCache } from "../../../utils/cache";
import {
  fetchStoreAchievementsFromLogicDb,
  syncAndSaveStoreAchievementsToDb,
} from "./logic-achievement.service";

const STORE_TARGET_CACHE_PREFIX = "store_targets:";
const invalidateStoreTargetCache = () => summaryCache.clear();

interface TargetRowInput {
  srNo?: number;
  branchCode: number;
  storeName: string;
  region?: string;
  target: number;
  monthYear: string;
  periodName?: string;
  targetDays?: number;
}

export const getDaysInMonth = (monthYearStr?: string): number => {
  if (!monthYearStr) return 31;
  const match = monthYearStr.match(
    /(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[a-z]*[-_\s]*(\d{4})?/i,
  );
  if (match) {
    const monthNames = [
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAY",
      "JUN",
      "JUL",
      "AUG",
      "SEP",
      "OCT",
      "NOV",
      "DEC",
    ];
    const mIdx = monthNames.indexOf(match[1].toUpperCase());
    const year = match[2] ? parseInt(match[2], 10) : new Date().getFullYear();
    if (mIdx !== -1) {
      return new Date(year, mIdx + 1, 0).getDate();
    }
  }
  const ymMatch = monthYearStr.match(/(\d{4})[-_](\d{2})/);
  if (ymMatch) {
    return new Date(
      parseInt(ymMatch[1], 10),
      parseInt(ymMatch[2], 10),
      0,
    ).getDate();
  }
  return 31;
};

export const parseAndSaveStoreTargetExcel = async (
  filePath: string,
  sheetName?: string,
  overrideMonthYear?: string,
  overridePeriodName?: string,
  overrideDays?: number,
) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  let worksheet = sheetName ? workbook.getWorksheet(sheetName) : null;
  if (!worksheet) {
    // Look for worksheet with "TARGET" in name or fallback to first
    worksheet =
      workbook.worksheets.find((w) =>
        w.name.trim().toLowerCase().includes("target"),
      ) || workbook.worksheets[0];
  }

  if (!worksheet) {
    throw new Error(
      "No valid worksheet found in the uploaded target workbook.",
    );
  }

  let monthYear = overrideMonthYear?.trim() || "";
  let targetDays = overrideDays || 0;
  let periodName = overridePeriodName?.trim() || "";

  // 1. Inspect Rows 1-3 for Title / Month / Days / Period Name
  for (let r = 1; r <= 3; r++) {
    const row = worksheet.getRow(r);
    for (let c = 1; c <= 10; c++) {
      const cellVal = (
        row.getCell(c).text ||
        row.getCell(c).value?.toString() ||
        ""
      ).trim();
      if (!cellVal) continue;

      // Extract month-year e.g. "TARGET ( OCT-2026)" or "TARGET (OCT-2026)"
      if (!monthYear) {
        const mMatch = cellVal.match(/TARGET\s*\(\s*([^)]+)\s*\)/i);
        if (
          mMatch &&
          !mMatch[1].toLowerCase().includes("nov") &&
          !mMatch[1].toLowerCase().includes("1st")
        ) {
          monthYear = mMatch[1].trim().toUpperCase();
        } else {
          // Direct check for MMM-YYYY or YYYY-MM
          const ymMatch = cellVal.match(
            /(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[a-z]*[-_\s]+(\d{4})/i,
          );
          if (ymMatch) {
            monthYear = `${ymMatch[1].toUpperCase()}-${ymMatch[2]}`;
          }
        }
      }

      // Extract days e.g. "46 DAYS"
      if (!targetDays) {
        const dMatch = cellVal.match(/(\d+)\s*DAYS/i);
        if (dMatch) {
          targetDays = parseInt(dMatch[1], 10);
        }
      }
    }
  }

  // Fallback defaults if not detected
  if (!monthYear) {
    const now = new Date();
    const months = [
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAY",
      "JUN",
      "JUL",
      "AUG",
      "SEP",
      "OCT",
      "NOV",
      "DEC",
    ];
    monthYear = `${months[now.getMonth()]}-${now.getFullYear()}`;
  }

  if (!targetDays) {
    targetDays = getDaysInMonth(monthYear);
  }

  // 2. Identify Header Row (scanning rows 1 to 5)
  let headerRowIndex = 2;
  let srNoCol = 1;
  let branchCodeCol = 2;
  let storeNameCol = 3;
  let regionCol = 4;
  let targetCol = 5;
  let foundHeaders = false;

  for (let r = 1; r <= 5; r++) {
    const row = worksheet.getRow(r);
    for (let c = 1; c <= 10; c++) {
      const headerText = (
        row.getCell(c).text ||
        row.getCell(c).value?.toString() ||
        ""
      )
        .trim()
        .toUpperCase();
      if (
        headerText.includes("BRANCH CODE") ||
        (headerText.includes("BRANCH") && headerText.includes("CODE"))
      ) {
        headerRowIndex = r;
        branchCodeCol = c;
        foundHeaders = true;
      } else if (
        headerText.includes("STORE") ||
        headerText.includes("STORES") ||
        headerText.includes("BRANCH NAME")
      ) {
        storeNameCol = c;
      } else if (
        headerText.includes("REGION") ||
        headerText.includes("STATE") ||
        headerText.includes("ZONE")
      ) {
        regionCol = c;
      } else if (
        headerText.startsWith("TARGET") ||
        headerText.includes("TARGET (")
      ) {
        targetCol = c;
        // Check if header itself has period name, e.g. "TARGET (1st OCT - 15th NOV)"
        if (!periodName) {
          const pMatch = headerText.match(/TARGET\s*\(\s*([^)]+)\s*\)/i);
          if (pMatch) {
            periodName = pMatch[1].trim();
          }
        }
      } else if (
        headerText.includes("SR") ||
        headerText.includes("S.NO") ||
        headerText.includes("SL")
      ) {
        srNoCol = c;
      }
    }
    if (foundHeaders) break;
  }

  if (!periodName) {
    periodName = `TARGET (${monthYear})`;
  }

  // 3. Parse Data Rows
  const parsedRows: TargetRowInput[] = [];
  let currentRow = headerRowIndex + 1;

  while (currentRow <= 2000) {
    const row = worksheet.getRow(currentRow);
    const firstCellText = (
      row.getCell(srNoCol).text ||
      row.getCell(srNoCol).value?.toString() ||
      ""
    ).trim();
    const branchCellVal = row.getCell(branchCodeCol).value;
    const branchText = (
      row.getCell(branchCodeCol).text ||
      branchCellVal?.toString() ||
      ""
    ).trim();
    const storeName = (
      row.getCell(storeNameCol).text ||
      row.getCell(storeNameCol).value?.toString() ||
      ""
    ).trim();
    const region = (
      row.getCell(regionCol).text ||
      row.getCell(regionCol).value?.toString() ||
      ""
    ).trim();
    const targetCellVal = row.getCell(targetCol).value;

    // Check termination
    if (
      firstCellText.toUpperCase().includes("TOTAL") ||
      branchText.toUpperCase().includes("TOTAL") ||
      storeName.toUpperCase().includes("TOTAL")
    ) {
      break;
    }

    // Stop if multiple critical cells are blank
    if (!branchText && !storeName && targetCellVal === null) {
      // Check next row to see if it's just a single empty spacing row
      const nextRow = worksheet.getRow(currentRow + 1);
      const nextStore = (
        nextRow.getCell(storeNameCol).text ||
        nextRow.getCell(storeNameCol).value?.toString() ||
        ""
      ).trim();
      if (!nextStore) {
        break;
      } else {
        currentRow++;
        continue;
      }
    }

    // Parse branch code
    const branchCode = parseInt(branchText.replace(/[^\d]/g, ""), 10);
    if (isNaN(branchCode) || branchCode <= 0) {
      currentRow++;
      continue;
    }

    // Parse target value
    let targetNum = 0;
    if (typeof targetCellVal === "number") {
      targetNum = targetCellVal;
    } else if (targetCellVal) {
      const cleanTargetStr = targetCellVal.toString().replace(/[^\d.-]/g, "");
      targetNum = parseFloat(cleanTargetStr) || 0;
    }

    const srNo = parseInt(firstCellText, 10) || parsedRows.length + 1;

    parsedRows.push({
      srNo,
      branchCode,
      storeName: storeName || `Branch ${branchCode}`,
      region: region || "GENERAL",
      target: targetNum,
      monthYear,
      periodName,
      targetDays: targetDays || 0,
    });

    currentRow++;
  }

  if (parsedRows.length === 0) {
    throw new Error(
      "No valid store target rows found in the sheet. Please ensure columns include BRANCH CODE, STORES, REGION, and TARGET.",
    );
  }

  // 4. Pre-fetch branch state mappings from BranchMaster to ensure region is always State, not IGST/CGST
  const branchCodes = parsedRows.map((r) => r.branchCode);
  const branches = await prisma.branchMaster.findMany({
    where: { branchCode: { in: branchCodes } },
    select: { branchCode: true, state: true, city: true },
  });
  const branchStateMap = new Map<number, string>();
  branches.forEach((b) => {
    const s = (b.state || b.city || "").trim();
    if (s) branchStateMap.set(b.branchCode, s);
  });

  // Save to Database using upsert logic
  const savedRecords = await prisma.$transaction(async (tx) => {
    const results = [];
    for (const r of parsedRows) {
      let finalRegion = (r.region || "").trim();
      const isTaxTerm =
        !finalRegion || /^(IGST|CGST|SGST|TAX|GENERAL)$/i.test(finalRegion);
      if (isTaxTerm) {
        const stateFromDb = branchStateMap.get(r.branchCode);
        if (stateFromDb) {
          finalRegion = stateFromDb;
        }
      }
      finalRegion = finalRegion || "GENERAL";

      const saved = await tx.storeTarget.upsert({
        where: {
          monthYear_branchCode: {
            monthYear: r.monthYear,
            branchCode: r.branchCode,
          },
        },
        create: {
          monthYear: r.monthYear,
          periodName: r.periodName,
          targetDays: r.targetDays,
          srNo: r.srNo,
          branchCode: r.branchCode,
          storeName: r.storeName,
          region: finalRegion,
          target: r.target,
        },
        update: {
          periodName: r.periodName,
          targetDays: r.targetDays,
          srNo: r.srNo,
          storeName: r.storeName,
          region: finalRegion,
          target: r.target,
        },
      });
      results.push(saved);
    }
    return results;
  });

  const totalTarget = parsedRows.reduce((acc, r) => acc + r.target, 0);
  invalidateStoreTargetCache();

  return {
    success: true,
    count: savedRecords.length,
    monthYear,
    periodName,
    targetDays,
    totalTarget,
    records: savedRecords,
  };
};

export const saveIndividualStoreTarget = async (payload: {
  monthYear: string;
  periodName?: string;
  targetDays?: number;
  branchCode: number;
  storeName: string;
  region?: string;
  target: number;
  srNo?: number;
}) => {
  const {
    monthYear,
    periodName,
    targetDays,
    branchCode,
    storeName,
    region,
    target,
    srNo,
  } = payload;

  if (!monthYear || !monthYear.trim()) {
    throw new Error("Target Month / Period is required (e.g. OCT-2026).");
  }
  if (!branchCode || isNaN(Number(branchCode))) {
    throw new Error("Valid Branch Code is required.");
  }
  if (!storeName || !storeName.trim()) {
    throw new Error("Store Name is required.");
  }

  const cleanMonthYear = monthYear.trim().toUpperCase();
  const cleanBranchCode = Number(branchCode);
  const cleanTarget = Number(target) || 0;

  // Determine srNo if not provided
  let finalSrNo = srNo;
  if (!finalSrNo) {
    const maxRecord = await prisma.storeTarget.findFirst({
      where: { monthYear: cleanMonthYear },
      orderBy: { srNo: "desc" },
    });
    finalSrNo = (maxRecord?.srNo || 0) + 1;
  }

  // Ensure region is State, not IGST/CGST
  let finalRegion = region?.trim() || "";
  const isTaxTerm =
    !finalRegion || /^(IGST|CGST|SGST|TAX|GENERAL)$/i.test(finalRegion);
  if (isTaxTerm) {
    const branchInfo = await prisma.branchMaster.findUnique({
      where: { branchCode: cleanBranchCode },
      select: { state: true, city: true },
    });
    if (branchInfo?.state || branchInfo?.city) {
      finalRegion = (branchInfo.state || branchInfo.city || "").trim();
    }
  }
  finalRegion = finalRegion || "GENERAL";

  const saved = await prisma.storeTarget.upsert({
    where: {
      monthYear_branchCode: {
        monthYear: cleanMonthYear,
        branchCode: cleanBranchCode,
      },
    },
    create: {
      monthYear: cleanMonthYear,
      periodName: periodName?.trim() || `TARGET (${cleanMonthYear})`,
      targetDays: targetDays ? Number(targetDays) : null,
      srNo: finalSrNo,
      branchCode: cleanBranchCode,
      storeName: storeName.trim(),
      region: finalRegion,
      target: cleanTarget,
    },
    update: {
      periodName: periodName?.trim() || `TARGET (${cleanMonthYear})`,
      targetDays: targetDays ? Number(targetDays) : undefined,
      storeName: storeName.trim(),
      region: finalRegion,
      target: cleanTarget,
    },
  });

  invalidateStoreTargetCache();
  return { success: true, target: saved };
};

const parseArrayFilter = (val?: string | string[]): string[] => {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : String(val).split(",");
  return raw.map((s) => String(s).trim()).filter(Boolean);
};

export const getStoreTargets = async (query: {
  monthYear?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  finYear?: string;
  branches?: string | string[];
  regions?: string | string[];
}) => {
  const forceSync =
    (query as any).sync === true ||
    (query as any).sync === "true" ||
    (query as any).forceSync === true;

  const cacheKey = `${STORE_TARGET_CACHE_PREFIX}${JSON.stringify({
    monthYear: query.monthYear?.trim().toUpperCase() || "",
    search: query.search?.trim() || "",
    startDate: query.startDate || "",
    endDate: query.endDate || "",
    finYear: query.finYear || "",
    branches: parseArrayFilter(query.branches),
    regions: parseArrayFilter(query.regions),
  })}`;

  if (!forceSync) {
    const cached = summaryCache.get(cacheKey);
    if (cached) return cached;
  }

  // 1. Fetch available months from StoreTarget
  const distinctMonths = await prisma.storeTarget.findMany({
    select: { monthYear: true },
    distinct: ["monthYear"],
    orderBy: { monthYear: "desc" },
  });

  const availableMonths = distinctMonths.map((d) => d.monthYear);

  let activeMonth = query.monthYear?.trim().toUpperCase();
  if (!activeMonth) {
    activeMonth = availableMonths[0] || "OCT-2026";
  }

  // 2. Build filter clause & fetch distinct regions + targets in parallel
  const whereClause: any = {
    monthYear: activeMonth,
  };

  const branchCodesFilter = parseArrayFilter(query.branches)
    .map((b) => Number(b))
    .filter((n) => !isNaN(n) && n > 0);
  if (branchCodesFilter.length > 0) {
    whereClause.branchCode = { in: branchCodesFilter };
  }

  const regionsFilter = parseArrayFilter(query.regions);
  if (regionsFilter.length > 0) {
    whereClause.region = { in: regionsFilter };
  }

  if (query.search && query.search.trim()) {
    const term = query.search.trim();
    const termNum = parseInt(term, 10);
    whereClause.OR = [
      { storeName: { contains: term } },
      { region: { contains: term } },
      ...(isNaN(termNum) ? [] : [{ branchCode: termNum }]),
    ];
  }

  const [distinctRegionsRows, targets] = await Promise.all([
    prisma.storeTarget.findMany({
      where: { monthYear: activeMonth },
      select: { region: true },
      distinct: ["region"],
      orderBy: { region: "asc" },
    }),
    prisma.storeTarget.findMany({
      where: whereClause,
      orderBy: [{ srNo: "asc" }, { branchCode: "asc" }],
    }),
  ]);
  const availableRegions = distinctRegionsRows
    .map((r) => (r.region || "").trim())
    .filter((r) => Boolean(r) && !/^(IGST|CGST|SGST|TAX)$/i.test(r));

  // Automatically replace any IGST/CGST/SGST with actual State from BranchMaster
  const needsStateFix = targets.filter(
    (t) => !t.region || /^(IGST|CGST|SGST|TAX|GENERAL)$/i.test(t.region),
  );

  let enrichedTargets = targets;
  if (needsStateFix.length > 0) {
    const branchCodesToLookup = Array.from(
      new Set(needsStateFix.map((t) => t.branchCode)),
    );
    const branchMasters = await prisma.branchMaster.findMany({
      where: { branchCode: { in: branchCodesToLookup } },
      select: { branchCode: true, state: true, city: true },
    });
    const stateLookup = new Map<number, string>();
    branchMasters.forEach((b) => {
      const s = (b.state || b.city || "").trim();
      if (s) stateLookup.set(b.branchCode, s);
    });

    enrichedTargets = targets.map((t) => {
      if (!t.region || /^(IGST|CGST|SGST|TAX|GENERAL)$/i.test(t.region)) {
        const correctState = stateLookup.get(t.branchCode);
        if (correctState) {
          // Asynchronously update in DB to permanently fix the record
          prisma.storeTarget
            .update({
              where: { id: t.id },
              data: { region: correctState },
            })
            .catch(() => {});
          return { ...t, region: correctState };
        }
      }
      return t;
    });
  }

  const targetDays =
    enrichedTargets[0]?.targetDays ?? getDaysInMonth(activeMonth);
  const periodName =
    enrichedTargets[0]?.periodName ?? `TARGET (${activeMonth})`;

  // Resolve default date range for activeMonth (Diwali 46-day special case vs standard 1-month)
  const resolveMonthDateDefaults = (mStr: string, tDays: number) => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    let yr = now.getFullYear();
    let mo = now.getMonth() + 1;
    const mMatch = mStr.match(/(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[a-z]*[-_\s]*(\d{4})?/i);
    if (mMatch) {
      const names = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
      const idx = names.indexOf(mMatch[1].toUpperCase());
      if (idx !== -1) mo = idx + 1;
      if (mMatch[2]) yr = parseInt(mMatch[2], 10);
    }
    const sDate = `${yr}-${String(mo).padStart(2, "0")}-01`;
    const fyStart = mo >= 4 ? yr : yr - 1;
    const fYear = `${fyStart}${fyStart + 1}`;
    const isDiwali = mStr.trim().toUpperCase() === "OCT-2026" || tDays === 46;
    if (isDiwali) {
      const endD = new Date(yr, mo - 1, 1 + 45);
      const diwaliEnd = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, "0")}-${String(endD.getDate()).padStart(2, "0")}`;
      const eDate = sDate <= todayStr && todayStr < diwaliEnd ? todayStr : diwaliEnd;
      return { startDate: sDate, endDate: eDate, finYear: fYear };
    }
    const lastDay = new Date(yr, mo, 0).getDate();
    const lastDayStr = `${yr}-${String(mo).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    const isCurrentMonth = yr === now.getFullYear() && mo === now.getMonth() + 1;
    return { startDate: sDate, endDate: isCurrentMonth ? todayStr : lastDayStr, finYear: fYear };
  };

  const monthDefaults = resolveMonthDateDefaults(activeMonth, targetDays);
  const effectiveStartDate = query.startDate || monthDefaults.startDate;
  const effectiveEndDate = query.endDate || monthDefaults.endDate;
  const effectiveFinYear = query.finYear || monthDefaults.finYear;

  // Serve achievements strictly from internal DB table (preserving historical date snapshots)
  let dbAchievements: any[] = [];
  let appliedStartDate: string | null = effectiveStartDate;
  let appliedEndDate: string | null = effectiveEndDate;
  let appliedFinYear: string | null = effectiveFinYear;

  try {
    // 1. Read existing achievements from internal store_achievements table
    const achFilter: any = {
      monthYear: activeMonth,
      startDate: effectiveStartDate,
      endDate: effectiveEndDate,
    };

    if (!forceSync) {
      dbAchievements = await (prisma as any).storeAchievement.findMany({
        where: achFilter,
        orderBy: [{ endDate: "desc" }, { updatedAt: "desc" }],
      });
    }

    // 2. If no achievements exist in internal DB for this requested date range,
    // or if a forced sync was requested: fetch from Logic DB and save snapshot to DB
    if (dbAchievements.length === 0 || forceSync) {
      console.log(
        `[getStoreTargets] Syncing achievements from Logic DB for ${activeMonth} (${effectiveStartDate} to ${effectiveEndDate})...`,
      );
      try {
        const syncRes = await syncAndSaveStoreAchievementsToDb({
          monthYear: activeMonth,
          startDate: effectiveStartDate,
          endDate: effectiveEndDate,
          finYear: effectiveFinYear,
        });

        if (syncRes.success) {
          dbAchievements = await (prisma as any).storeAchievement.findMany({
            where: achFilter,
            orderBy: [{ endDate: "desc" }, { updatedAt: "desc" }],
          });
        }
      } catch (syncErr: any) {
        console.warn("[getStoreTargets] Live sync from Logic DB notice:", syncErr?.message);
      }
    }

    // 3. Fallback: Only if Logic DB sync returned no records or failed, fall back to any available snapshots for this month
    if (dbAchievements.length === 0) {
      dbAchievements = await (prisma as any).storeAchievement.findMany({
        where: { monthYear: activeMonth },
        orderBy: [{ endDate: "desc" }, { updatedAt: "desc" }],
      });
    }
  } catch (err: any) {
    console.warn(
      "[getStoreTargets] Notice reading store_achievements from internal DB:",
      err?.message,
    );
  }

  const achMap = new Map<number, any>();
  for (const ach of dbAchievements) {
    // Only pick the latest snapshot per branchCode
    if (!achMap.has(ach.branchCode)) {
      achMap.set(ach.branchCode, ach);
      if (!appliedStartDate && ach.startDate) appliedStartDate = ach.startDate;
      if (!appliedEndDate && ach.endDate) appliedEndDate = ach.endDate;
    }
  }

  let totalNetAmount = 0;
  const targetsWithAch = enrichedTargets.map((t) => {
    const ach = achMap.get(t.branchCode);
    const netAmount = ach ? Math.round(Number(ach.netAmount || 0)) : 0;
    totalNetAmount += netAmount;
    const achPercent = t.target > 0 ? netAmount / t.target : 0;
    const balance = netAmount - t.target;

    return {
      ...t,
      netAmount,
      net_amount: netAmount,
      achievement: netAmount,
      achPercent,
      balance,
      startDate: ach?.startDate || null,
      endDate: ach?.endDate || null,
      updatedAt: ach?.updatedAt || null,
    };
  });

  const totalTarget = targetsWithAch.reduce(
    (acc, t) => acc + (t.target || 0),
    0,
  );
  const totalStores = targetsWithAch.length;
  const totalBalance = totalNetAmount - totalTarget;

  const responsePayload = {
    success: true,
    monthYear: activeMonth,
    summary: {
      totalTarget,
      totalAchievement: totalNetAmount,
      totalNetAmount,
      totalBalance,
      overallAchPercent: totalTarget > 0 ? totalNetAmount / totalTarget : 0,
      totalStores,
      targetDays,
      periodName,
      startDate: appliedStartDate,
      endDate: appliedEndDate,
      finYear: appliedFinYear,
      avgTargetPerStore:
        totalStores > 0 ? Math.round(totalTarget / totalStores) : 0,
    },
    targets: targetsWithAch,
    availableMonths:
      availableMonths.length > 0 ? availableMonths : [activeMonth],
    availableRegions,
  };
  summaryCache.set(cacheKey, responsePayload, 60_000);
  return responsePayload;
};

export const deleteStoreTarget = async (id: number) => {
  await prisma.storeTarget.delete({
    where: { id },
  });
  invalidateStoreTargetCache();
  return { success: true, message: "Target deleted successfully." };
};

export const getStoreBranchesList = async () => {
  const branches = await prisma.branchMaster.findMany({
    select: {
      branchCode: true,
      branchName: true,
      taxRegion: true,
      state: true,
      city: true,
    },
    orderBy: { branchCode: "asc" },
  });

  return branches.map((b) => ({
    branchCode: b.branchCode,
    branchName: b.branchName || `Branch ${b.branchCode}`,
    region: (b.state || b.city || "GENERAL").trim().toUpperCase(),
  }));
};
