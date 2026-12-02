import { Request, Response } from "express";
import fs from "fs";
import ExcelJS from "exceljs";
import { logicDb } from "../../../database/external";
import {
  detectLogicFinYearSuffix,
  syncAndSaveStoreAchievementsToDb,
  getJoinedStoreTargetVsAchievement,
} from "../services/logic-achievement.service";
import prisma from "../../../database/prisma";
import {
  parseAndSaveStoreTargetExcel,
  saveIndividualStoreTarget,
  getStoreTargets,
  deleteStoreTarget,
  getStoreBranchesList,
  getDaysInMonth,
} from "../services/store-target.service";

export const uploadStoreTargetsHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: "No Excel file uploaded." });
      return;
    }

    const sheetName = req.body.sheetName || req.query.sheetName || undefined;
    const overrideMonthYear = req.body.monthYear || req.query.monthYear || undefined;
    const overridePeriodName = req.body.periodName || req.query.periodName || undefined;
    const overrideDays = req.body.targetDays ? Number(req.body.targetDays) : undefined;

    const result = await parseAndSaveStoreTargetExcel(
      req.file.path,
      sheetName,
      overrideMonthYear,
      overridePeriodName,
      overrideDays
    );

    // Clean up temporary upload file
    fs.unlink(req.file.path, (err) => {
      if (err) console.error("Error deleting temp target upload file:", err);
    });

    res.status(200).json(result);
  } catch (error: any) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error("Error deleting temp target upload file on error:", err);
      });
    }

    res.status(500).json({
      success: false,
      message: error.message || "Failed to parse and save Store Target Excel.",
    });
  }
};

export const saveStoreTargetHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await saveIndividualStoreTarget(req.body);
    res.status(200).json(result);
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to save store target record.",
    });
  }
};

export const getStoreTargetsHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const { monthYear, search, startDate, endDate, finYear, branches, regions, sync, forceSync } = req.query;
    const result = await getStoreTargets({
      monthYear: monthYear ? String(monthYear) : undefined,
      search: search ? String(search) : undefined,
      startDate: startDate ? String(startDate) : undefined,
      endDate: endDate ? String(endDate) : undefined,
      finYear: finYear ? String(finYear) : undefined,
      branches: branches as string | string[] | undefined,
      regions: regions as string | string[] | undefined,
      sync: sync === "true" || forceSync === "true",
    } as any);
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch store targets.",
    });
  }
};


export const deleteStoreTargetHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ success: false, message: "Invalid target ID." });
      return;
    }
    const result = await deleteStoreTarget(id);
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to delete store target.",
    });
  }
};

export const getStoreBranchesHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const branches = await getStoreBranchesList();
    res.status(200).json({ success: true, branches });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch branches list.",
    });
  }
};

export const downloadStoreTargetTemplateHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const requestedMonth = req.query.monthYear ? String(req.query.monthYear).trim().toUpperCase() : "OCT-2026";
    const requestedDays = req.query.targetDays ? parseInt(String(req.query.targetDays), 10) : getDaysInMonth(requestedMonth);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Store Targets");

    // Title Row 1
    worksheet.mergeCells("A1:D1");
    const titleCell = worksheet.getCell("A1");
    titleCell.value = `TARGET ( ${requestedMonth})`;
    titleCell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FF1F4E78" } };
    titleCell.alignment = { vertical: "middle", horizontal: "left" };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2EFDA" },
    };

    const daysCell = worksheet.getCell("E1");
    daysCell.value = `${requestedDays} DAYS`;
    daysCell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFF0000" } };
    daysCell.alignment = { vertical: "middle", horizontal: "center" };
    daysCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFCE4D6" },
    };

    // Header Row 2
    const headers = [
      "SR. No.",
      "BRANCH CODE",
      "STORES",
      "REGION",
      "TARGET (1st OCT - 15th NOV)",
    ];

    const headerRow = worksheet.getRow(2);
    headerRow.values = headers;
    headerRow.height = 28;

    // Apply header styles matching image
    for (let c = 1; c <= 4; c++) {
      const cell = headerRow.getCell(c);
      cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
      cell.alignment = { vertical: "middle", horizontal: c === 1 ? "center" : "left" };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF5B9BD5" }, // Blue teal header
      };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    }

    const targetHeaderCell = headerRow.getCell(5);
    targetHeaderCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
    targetHeaderCell.alignment = { vertical: "middle", horizontal: "center" };
    targetHeaderCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF4B084" }, // Peach target column header
    };
    targetHeaderCell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };

    // Sample data rows matching the prompt/image
    const sampleData = [
      [1, 5095, "AJMER - MITTAL MALL", "RAJSTHAN", 3200000],
      [2, 5087, "AMRAVATI - TAPADIA CITY CENTRE", "MAHARASHTRA", 2500000],
      [3, 5085, "AYODHYA - MALL OF AVADH", "UP", 3200000],
      [4, 5015, "BHOPAL - DB MALL", "MP", 5300000],
      [5, 5098, "BILASPUR - CITY MALL 36", "CHHATTISGARH", 2500000],
      [6, 5103, "DEHRADUN - MALL OF DEHRADUN", "UTTRAKHAND", 7900000],
      [7, 5017, "DEHRADUN - PACIFIC MALL", "UTTRAKHAND", 12200000],
      [8, 5097, "DURGAPUR - JUNCTION MALL", "WEST BENGAL", 5800000],
      [9, 5048, "DWARKA - PACIFIC MALL", "DELHI NCR", 6700000],
      [10, 5050, "DWARKA - VEGAS MALL", "DELHI NCR", 9000000],
      [11, 5094, "FARIDABAD - NIT PACIFIC MALL", "FARIDABAD", 9200000],
      [12, 5086, "FARIDABAD - PEBBLE DOWNTOWN MALL", "HARIYANA", 5200000],
      [13, 5081, "GHAZIABAD - SHIPRA MALL", "DELHI NCR", 8200000],
    ];

    sampleData.forEach((rowValues) => {
      const row = worksheet.addRow(rowValues);
      row.height = 22;

      for (let c = 1; c <= 5; c++) {
        const cell = row.getCell(c);
        cell.border = {
          top: { style: "thin", color: { argb: "FFD9D9D9" } },
          left: { style: "thin", color: { argb: "FFD9D9D9" } },
          bottom: { style: "thin", color: { argb: "FFD9D9D9" } },
          right: { style: "thin", color: { argb: "FFD9D9D9" } },
        };
        cell.font = { name: "Arial", size: 10, bold: c === 2 || c === 3 };

        if (c === 1) cell.alignment = { horizontal: "center" };
        if (c === 2) cell.alignment = { horizontal: "center" };
        if (c === 5) {
          cell.alignment = { horizontal: "right" };
          cell.numFmt = "#,##0";
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFCE4D6" }, // Highlight target column
          };
        }
      }
    });

    // Set column widths
    worksheet.getColumn(1).width = 10;
    worksheet.getColumn(2).width = 16;
    worksheet.getColumn(3).width = 38;
    worksheet.getColumn(4).width = 20;
    worksheet.getColumn(5).width = 30;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=Store_Targets_Template.xlsx"
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to generate Store Target Excel template.",
    });
  }
};

export const debugRawLogicQueryHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const preferredYear = req.query.finYear ? String(req.query.finYear) : undefined;
    const { activeSuffix: finYear, availableTables } = await detectLogicFinYearSuffix(preferredYear);

    const startDate = (req.query.startDate as string) || "2024-04-01";
    const endDate = (req.query.endDate as string) || "2026-12-31";
    const limit = Math.min(Number(req.query.limit) || 50, 500);

    const querySql = `
;WITH
SL_Head_All As (
    Select HD.Vouch_Num, HD.Vouch_Date, HD.Vouch_Code, HD.Branch_Code, HD.Series_Code, HD.Number_,
           HD.Vouch_time, HD.Comm_Calc_Code, HD.Deleted, HD.Stock_Trans, HD.New_Vouch_Num,
           '${finYear}' as FY, 1 as Post_In_Accounts
    FROM SL_Head${finYear} as HD
    WHERE HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @endDate
      AND HD.Deleted = 0
)
,SL_Txn_All As (
    Select TXN.Vouch_Code, TXN.Lot_Code, TXN.Comm_Calc_Code, TXN.Sale_or_SR, TXN.Sa_Subs_Lot,
           '${finYear}' as FY, TXN.Tot_Qty, TXN.Rate,
           TXN.calc_commission, TXN.calc_sp_commission, TXN.calc_rdf, TXN.Calc_Scheme_U, TXN.Calc_Scheme_Rs,
           TXN.calc_spdisc, TXN.calc_tax_1, TXN.calc_tax_3, TXN.calc_sur_on_tax3,
           TXN.Calc_Gross_Amt, TXN.Calc_Round,TXN.Calc_Net_Amt
    FROM SL_Txn${finYear} as TXN
    WHERE EXISTS (SELECT 1 FROM SL_Head_All AS H WHERE H.Vouch_Code = TXN.Vouch_Code)
)
,SL_Head_1_All As (
    Select HD.Vouch_Code, HD.Remarks1, HD.Remarks2, HD.Remarks3, '${finYear}' as FY
    FROM SL_Head1${finYear} as HD
    WHERE EXISTS (SELECT 1 FROM SL_Head_All AS H WHERE H.Vouch_Code = HD.Vouch_Code)
)
SELECT TOP ${limit}
    BM.Branch_Code
   ,HD.Vouch_Code
   ,MAX(BS.Series) AS Bill_Series
   ,HD.number_
   ,HD.Vouch_Date
   ,HD.Vouch_Time
   ,SUM(Txn.Calc_Gross_Amt) As Gross_Amt
   ,SUM(TXN.Calc_Net_Amt) AS Net_Amt
   ,SUM(TXN.Tot_Qty * TXN.Rate) As UDAmt
   ,sum(0 + TXN.calc_commission + TXN.calc_sp_commission + TXN.calc_rdf + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs + TXN.calc_spdisc) As Calc_Net_Amt
   ,TXN.Sale_Or_Sr
   ,BM.Branch_Name
   ,'${finYear}' As Fin_Year
   ,HD.New_Vouch_num
   ,'' as Membership_No
   ,'' as First_Name
   ,'' as Last_Name
   ,'' as Mobile_No
   ,'' as EMail
   ,MAX(SLHead1.Remarks1) as Remarks1
   ,MAX(SLHead1.Remarks2) as Remarks2
   ,MAX(SLHead1.Remarks3) as Remarks3
   ,SUM(Txn.calc_tax_3 + Txn.calc_sur_on_tax3) As Tot_Tax3_Amt
   ,0 as sur_on_tax3
   ,SUM(Txn.calc_tax_1) As Tot_Tax1_Amt
   ,sum(case when (CCI.Tax_1_ACT_GST_Type=1 or CCI.Tax_2_ACT_GST_Type=1 or CCI.Tax_3_ACT_GST_Type=1)
        then (case when TXN.sale_or_sr='SL' then TXN.calc_tax_1 else TXN.calc_tax_1*-1 end ) else 0 End) as Tot_CGSTAmt
   ,sum(case when (CCI.Tax_1_ACT_GST_Type=2 or CCI.Tax_2_ACT_GST_Type=2 or CCI.Tax_3_ACT_GST_Type=2)
        then (case when TXN.sale_or_sr='SL' then TXN.calc_tax_1 else TXN.calc_tax_1*-1 end ) else 0 End) as Tot_SGSTAmt
   ,sum(case when (CCI.Tax_1_ACT_GST_Type=3 or CCI.Tax_2_ACT_GST_Type=3 or CCI.Tax_3_ACT_GST_Type=3)
        then (case when TXN.sale_or_sr='SL' then TXN.calc_tax_1 else TXN.calc_tax_1*-1 end ) else 0 End) as Tot_IGSTAmt
   ,SUM(TXN.Tot_Qty) As Tot_Qty
   ,sum(0 + TXN.Calc_Round) As UdNet_Amt_2
   ,HD.Vouch_Num
FROM SL_Txn_All as TXN
   JOIN SL_Head_All as HD
        on TXN.Vouch_Code=HD.Vouch_Code and HD.FY=TXN.FY
        AND HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @endDate
        AND HD.Deleted = 0
   JOIN Comm_Calc_Info as CCI on TXN.Comm_Calc_Code=CCI.Code
   JOIN Branch_Mst as BM on HD.Branch_Code=BM.Branch_Code
   JOIN Comm_Calc_Info As CciBm on HD.Comm_Calc_Code = CciBm.Code
   JOIN Branch_Mst As BM1 on CciBm.ST_Branch_Code=BM1.Branch_Code
        AND (HD.Stock_Trans = 0 OR (HD.Stock_Trans = 1 AND BM1.Show_ST_As_Sale = 1))
   JOIN Bill_ser AS BS on HD.Series_code=BS.Series_Code
   LEFT JOIN SL_Head_1_All as SLHead1 on HD.Vouch_Code=SLHead1.Vouch_Code and HD.FY=SLHead1.FY
GROUP BY
    BM.Branch_Code
   ,HD.Vouch_Code
   ,HD.number_
   ,HD.Vouch_Date
   ,HD.Vouch_Time
   ,TXN.Sale_Or_Sr
   ,BM.Branch_Name
   ,HD.New_Vouch_num
   ,HD.Vouch_Num
Option(RECOMPILE);
    `;

    const startTime = Date.now();
    const result = await logicDb.query(querySql, { startDate, endDate });
    const executionTimeMs = Date.now() - startTime;

    res.status(200).json({
      success: true,
      info: "Exact raw database output returned by your Logic DB query",
      executionTimeMs,
      discoveredTables: availableTables,
      usedTable: `SL_Head${finYear}`,
      finYear,
      dateRange: { startDate, endDate },
      rowCount: result.rows.length,
      columnNames: result.rows.length > 0 ? Object.keys(result.rows[0]) : [],
      sampleRow: result.rows[0] || null,
      rawQueryRows: result.rows,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to execute raw logic query.",
      stack: error.stack,
    });
  }
};

export const syncStoreAchievementsHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const monthYear = req.body?.monthYear || req.query?.monthYear ? String(req.body?.monthYear || req.query?.monthYear) : undefined;
    const startDate = req.body?.startDate || req.query?.startDate ? String(req.body?.startDate || req.query?.startDate) : undefined;
    const endDate = req.body?.endDate || req.query?.endDate ? String(req.body?.endDate || req.query?.endDate) : undefined;
    const finYear = req.body?.finYear || req.query?.finYear ? String(req.body?.finYear || req.query?.finYear) : undefined;

    const result = await syncAndSaveStoreAchievementsToDb({
      monthYear,
      startDate,
      endDate,
      finYear,
    });

    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to sync and update store achievements in internal DB.",
    });
  }
};

export const getTargetVsAchievementJoinedHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const monthYear = req.query.monthYear ? String(req.query.monthYear) : undefined;
    const endDate = req.query.endDate ? String(req.query.endDate) : undefined;

    const result = await getJoinedStoreTargetVsAchievement({
      monthYear,
      endDate,
    });

    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve joined target vs achievement data.",
    });
  }
};

export const getStoreAchievementsListHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const monthYear = req.query.monthYear ? String(req.query.monthYear).trim().toUpperCase() : undefined;
    const branchCode = req.query.branchCode ? Number(req.query.branchCode) : undefined;
    const endDate = req.query.endDate ? String(req.query.endDate) : undefined;

    const where: any = {};
    if (monthYear) where.monthYear = monthYear;
    if (branchCode) where.branchCode = branchCode;
    if (endDate) where.endDate = endDate;

    const records = await (prisma as any).storeAchievement.findMany({
      where,
      orderBy: [{ branchCode: "asc" }],
    });

    res.status(200).json({
      success: true,
      count: records.length,
      records,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch store achievements list.",
    });
  }
};
