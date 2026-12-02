import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import ExcelJS from "exceljs";
import { Readable } from "stream";

export const getTargetAchievementReport = async (query: {
  monthYear?: string;
  branchCode?: number[];
  category?: string[];
  subCategory?: string[];
  department?: string[];
  startDate?: string;
  endDate?: string;
}) => {
  // 1. Identify Target Config
  let monthYear = query.monthYear;
  if (!monthYear) {
    if (query.startDate) {
      monthYear = query.startDate.substring(0, 7); // "YYYY-MM"
    } else {
      // Find latest TargetConfig
      const latest = await prisma.targetConfig.findFirst({
        orderBy: { monthYear: "desc" },
      });
      monthYear = latest?.monthYear || new Date().toISOString().substring(0, 7);
    }
  }

  // Find TargetConfig in DB
  let targetConfig = await prisma.targetConfig.findFirst({
    where: { monthYear },
    include: {
      departmentTargets: true,
    },
  });

  if (!targetConfig) {
    const anyConfig = await prisma.targetConfig.findFirst();
    if (!anyConfig) {
      console.log(`🌱 Auto-seeding default initial TargetConfig for month ${monthYear}...`);
      await saveTargetConfig({
        monthYear,
        date: `${monthYear}-20`,
        totalTarget: 10000000,
        totalDays: 31,
        noOfDaysGone: 20,
        departmentTargets: [
          { department: "MENS", contributionPercent: 25, ttlQty: 1200, ttlValue: 2500000 },
          { department: "WOMENS", contributionPercent: 25, ttlQty: 1100, ttlValue: 2400000 },
          { department: "KIDS", contributionPercent: 15, ttlQty: 800, ttlValue: 1400000 },
          { department: "FOOTWEAR", contributionPercent: 15, ttlQty: 600, ttlValue: 1500000 },
          { department: "ACCESSORIES", contributionPercent: 10, ttlQty: 400, ttlValue: 1000000 },
          { department: "OTHERS", contributionPercent: 10, ttlQty: 300, ttlValue: 800000 },
        ],
      });

      targetConfig = await prisma.targetConfig.findFirst({
        where: { monthYear },
        include: {
          departmentTargets: true,
        },
      });
    }
  }

  if (!targetConfig) {
    return {
      success: false,
      message: `No target configuration found for month ${monthYear}. Please ingest or save one first.`,
      monthYear,
    };
  }

  let totalTargetContributionPercent = 0;
  let totalTarget = 0;
  let totalRequiredPerDayAvg = 0;
  let totalTtlQty = 0;
  let totalTtlValue = 0;
  let totalMtdAvg = 0;
  let totalBal = 0;
  let totalDeptProjection = 0;

  // Filter departmentTargets in memory if query.department is specified
  const filteredDeptTargets = targetConfig.departmentTargets.filter((dt: any) => {
    if (query.department && query.department.length > 0) {
      return query.department.map(d => d.toUpperCase()).includes(dt.department.toUpperCase());
    }
    return true;
  });

  const rows = filteredDeptTargets.map((dt: any) => {
    const ttlQty = dt.ttlQty || 0;
    const ttlValue = dt.ttlValue || 0;

    // Calculations
    const target = (dt.contributionPercent * targetConfig.totalTarget) / 100;
    const requiredPerDayAvg = targetConfig.totalDays > 0 ? (target / targetConfig.totalDays) : 0;
    const tgtAchPercent = target > 0 ? (ttlValue / target) : 0;
    const mtdAvg = targetConfig.noOfDaysGone > 0 ? (ttlValue / targetConfig.noOfDaysGone) : 0;
    const bal = ttlValue - target;
    const deptProjection = targetConfig.noOfDaysGone > 0 ? ((ttlValue / targetConfig.noOfDaysGone) * targetConfig.totalDays) : 0;
    const deptAchPercent = target > 0 ? (deptProjection / target) : 0;

    totalTargetContributionPercent += dt.contributionPercent;
    totalTarget += target;
    totalRequiredPerDayAvg += requiredPerDayAvg;
    totalTtlQty += ttlQty;
    totalTtlValue += ttlValue;
    totalMtdAvg += mtdAvg;
    totalBal += bal;
    totalDeptProjection += deptProjection;

    return {
      id: dt.id,
      department: dt.department,
      contributionPercent: dt.contributionPercent,
      target,
      requiredPerDayAvg,
      ttlQty,
      ttlValue,
      tgtAchPercent,
      mtdAvg,
      bal,
      deptProjection,
      deptAchPercent,
    };
  });

  // Sort rows alphabetically by department name
  rows.sort((a: any, b: any) => a.department.localeCompare(b.department));

  // Compute grand rates
  const totalTgtAchPercent = totalTarget > 0 ? (totalTtlValue / totalTarget) : 0;
  const totalDeptAchPercent = totalTarget > 0 ? (totalDeptProjection / totalTarget) : 0;

  // Box 2 computations
  const toBeAchiveInVal = targetConfig.totalTarget * (targetConfig.noOfDaysGone / targetConfig.totalDays);
  const toBeAchiveInPercent = targetConfig.totalDays > 0 ? (targetConfig.noOfDaysGone / targetConfig.totalDays) : 0;
  
  // Growth is: Achived Till Date (%) - To Be Achieved In (%)
  const achievedTillDatePercent = totalTgtAchPercent;
  const growthPercent = achievedTillDatePercent - toBeAchiveInPercent;

  const daysLeft = Math.max(0, targetConfig.totalDays - targetConfig.noOfDaysGone);

  return {
    success: true,
    targetConfig: {
      id: targetConfig.id,
      monthYear: targetConfig.monthYear,
      date: targetConfig.date.toISOString().split("T")[0],
      totalTarget: targetConfig.totalTarget,
      totalDays: targetConfig.totalDays,
      noOfDaysGone: targetConfig.noOfDaysGone,
      daysLeft,
      projectedSaleMonthEnd: totalDeptProjection,
      tgtAchInEnd: totalDeptAchPercent,
    },
    summary: {
      totalTargetContributionPercent,
      totalTarget,
      totalRequiredPerDayAvg,
      totalTtlQty,
      totalTtlValue,
      totalTgtAchPercent,
      totalMtdAvg,
      totalBal,
      totalDeptProjection,
      totalDeptAchPercent,
      toBeAchiveInVal,
      toBeAchiveInPercent,
      growthPercent,
    },
    data: rows,
  };
};

export const saveTargetConfig = async (data: {
  monthYear: string;
  date: string;
  totalTarget: number;
  totalDays: number;
  noOfDaysGone: number;
  departmentTargets: { department: string; contributionPercent: number; ttlQty?: number; ttlValue?: number }[];
}) => {
  const { monthYear, date, totalTarget, totalDays, noOfDaysGone, departmentTargets } = data;

  const parsedDate = new Date(date);

  const result = await prisma.$transaction(async (tx) => {
    // 1. Delete old target configuration for this monthYear if it exists
    const existing = await tx.targetConfig.findUnique({
      where: { monthYear },
    });

    if (existing) {
      await tx.targetConfig.delete({
        where: { id: existing.id },
      });
    }

    // 2. Create target config and nested department targets
    const created = await tx.targetConfig.create({
      data: {
        monthYear,
        date: parsedDate,
        totalTarget,
        totalDays,
        noOfDaysGone,
        departmentTargets: {
          createMany: {
            data: departmentTargets.map((dt) => ({
              department: dt.department,
              contributionPercent: dt.contributionPercent,
              ttlQty: dt.ttlQty || 0,
              ttlValue: dt.ttlValue || 0,
            })),
          },
        },
      },
      include: {
        departmentTargets: true,
      },
    });

    return created;
  });

  summaryCache.clear();
  return { success: true, targetConfig: result };
};

export const parseAndSaveTargetExcel = async (filePath: string, sheetName?: string) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const worksheet = sheetName
    ? (workbook.getWorksheet(sheetName) || workbook.worksheets[0])
    : workbook.worksheets[0];
  if (!worksheet) {
    throw new Error("Target worksheet not found in uploaded workbook.");
  }

  // Find Date in Cell A2
  // Cell A2 typically: "DATE: 06/07/2026"
  const dateCellText = worksheet.getCell("A2").text || worksheet.getCell("A2").value?.toString() || "";
  const dateMatch = dateCellText.match(/DATE:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  let reportDate = new Date();
  if (dateMatch) {
    const day = parseInt(dateMatch[1], 10);
    const month = parseInt(dateMatch[2], 10) - 1; // 0-indexed
    const year = parseInt(dateMatch[3], 10);
    reportDate = new Date(year, month, day, 12, 0, 0); // Noon
  } else {
    const a2Val = worksheet.getCell("A2").value;
    if (a2Val instanceof Date) {
      reportDate = a2Val;
    }
  }

  const yyyy = reportDate.getFullYear();
  const mm = String(reportDate.getMonth() + 1).padStart(2, '0');
  const monthYear = `${yyyy}-${mm}`;

  const departmentTargets: {
    department: string;
    contributionPercent: number;
    ttlQty: number;
    ttlValue: number;
  }[] = [];

  let totalTarget = 0;
  let totalDays = 31;
  let noOfDaysGone = 1;

  // Parse department rows starting from Row 4
  let rowIndex = 4;
  while (true) {
    const row = worksheet.getRow(rowIndex);
    const sNo = row.getCell(1).text?.trim();
    const deptName = row.getCell(2).text?.trim() || row.getCell(2).value?.toString()?.trim();

    if (!deptName || deptName.toUpperCase() === "TOTAL" || rowIndex > 200) {
      // TOTAL Row: Cell D is total target
      const targetVal = row.getCell(4).value;
      totalTarget = typeof targetVal === "number" ? targetVal : parseFloat(row.getCell(4).text) || 0;
      break;
    }

    const contributionVal = row.getCell(3).value;
    let contributionPercent = 0;
    if (typeof contributionVal === "number") {
      // Handle decimal vs percentage notation
      contributionPercent = contributionVal <= 1.0 ? contributionVal * 100 : contributionVal;
    } else {
      contributionPercent = parseFloat(row.getCell(3).text) || 0;
    }

    // TTL QTY (Col F)
    const qtyVal = row.getCell(6).value;
    const ttlQty = typeof qtyVal === "number" ? qtyVal : parseInt(row.getCell(6).text, 10) || 0;

    // TTL VALUE (Col G)
    const valVal = row.getCell(7).value;
    const ttlValue = typeof valVal === "number" ? valVal : parseFloat(row.getCell(7).text) || 0;

    departmentTargets.push({
      department: deptName,
      contributionPercent,
      ttlQty,
      ttlValue,
    });

    rowIndex++;
  }

  // Parse totalDays and noOfDaysGone from summary Box 1
  for (let r = rowIndex + 1; r <= rowIndex + 25; r++) {
    const row = worksheet.getRow(r);
    const label = row.getCell(2).text?.trim()?.toUpperCase() || "";
    const val = row.getCell(3).value;

    if (label.includes("TOTAL DAYS")) {
      totalDays = typeof val === "number" ? val : parseInt(row.getCell(3).text, 10) || 31;
    } else if (label.includes("NO OF DAYS GONE") || label.includes("NO. OF DAYS GONE")) {
      noOfDaysGone = typeof val === "number" ? val : parseInt(row.getCell(3).text, 10) || 1;
    } else if (label.includes("TGT") && !label.includes("ACH") && !label.includes("TTL")) {
      if (totalTarget === 0) {
        totalTarget = typeof val === "number" ? val : parseFloat(row.getCell(3).text) || 0;
      }
    }
  }

  // Save parsed config to Database
  return saveTargetConfig({
    monthYear,
    date: reportDate.toISOString().split("T")[0],
    totalTarget,
    totalDays,
    noOfDaysGone,
    departmentTargets,
  });
};
