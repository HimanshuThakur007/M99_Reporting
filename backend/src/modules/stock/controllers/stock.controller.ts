import { Request, Response } from "express";
import * as stockService from "../services/stock.service";
import {
  parseAndSaveTargetExcel,
  parseAndSaveDayWiseStoreSaleExcel,
} from "../../report/services/report.service";
import {
  importMonthlySaleFromExcel,
  getMonthlySaleReports,
  importProgressMap,
} from "../services/monthly-sale.service";
import {
  syncClosingStockToReportingDb,
  getClosingStockFromReportingDb,
} from "../services/stock-closing-sync.service";
import {
  syncWarehouseInventoryToReportingDb,
  getWarehouseInventoryFromReportingDb,
} from "../services/warehouse-inventory-sync.service";
import fs from "fs";
import prisma from "../../../database/prisma";

export const triggerUploadImport = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: "No file uploaded." });
      return;
    }

    const clearOld = req.body.clearOld === "true" || req.body.clearOld === true;
    const result = await stockService.importStockFromExcel(
      req.file.path,
      clearOld,
    );

    // Delete temporary uploaded file to free disk space
    fs.unlink(req.file.path, (err) => {
      if (err) console.error("Error unlinking temp file:", err);
    });

    if (result.success && result.totalImported) {
      await prisma.syncLog.create({
        data: {
          syncType: "SUCCESS_FTP_STOCK",
          message: `Stock uploaded successfully from spreadsheet (${result.totalImported.toLocaleString()} rows saved)`,
        },
      }).catch((e: any) => console.warn("Failed to create upload sync log:", e.message));
    }

    res.status(200).json(result);
  } catch (error: any) {
    // Make sure to clean up the file if an error occurs
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error("Error unlinking temp file after crash:", err);
      });
    }

    res.status(500).json({
      success: false,
      message: error.message || "Internal server error during Excel import",
    });
  }
};

export const triggerLocalImport = async (req: Request, res: Response) => {
  try {
    const { filePath, clearOld } = req.body;
    if (!filePath) {
      res
        .status(400)
        .json({ success: false, message: "filePath is required." });
      return;
    }

    const result = await stockService.importStockFromExcel(
      filePath,
      !!clearOld,
    );

    if (result.success && result.totalImported) {
      await prisma.syncLog.create({
        data: {
          syncType: "SUCCESS_FTP_STOCK",
          message: `Stock imported successfully from local file ${filePath} (${result.totalImported.toLocaleString()} rows saved)`,
        },
      }).catch((e: any) => console.warn("Failed to create local import sync log:", e.message));
    }

    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message:
        error.message || "Internal server error during local Excel import",
    });
  }
};

const parseMultiString = (val: any): string[] | undefined => {
  if (!val) return undefined;
  if (Array.isArray(val)) return val.map(String).filter(Boolean);
  if (typeof val === "string") {
    if (val.trim() === "") return undefined;
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return undefined;
};

const parseMultiInt = (val: any): number[] | undefined => {
  if (!val) return undefined;
  if (Array.isArray(val)) {
    return val.map((v) => parseInt(String(v), 10)).filter((n) => !isNaN(n));
  }
  if (typeof val === "string") {
    if (val.trim() === "") return undefined;
    return val
      .split(",")
      .map((v) => parseInt(v.trim(), 10))
      .filter((n) => !isNaN(n));
  }
  if (typeof val === "number") return [val];
  return undefined;
};

export const getStockReportsList = async (req: Request, res: Response) => {
  try {
    const {
      page,
      limit,
      skuId,
      locationId,
      startDate,
      endDate,
      branchCode,
      category,
      subCategory,
      department,
    } = req.query;

    const filters = {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      skuId: skuId ? String(skuId) : undefined,
      locationId: locationId ? Number(locationId) : undefined,
      startDate: startDate ? String(startDate) : undefined,
      endDate: endDate ? String(endDate) : undefined,
      branchCode: parseMultiInt(branchCode),
      category: parseMultiString(category),
      subCategory: parseMultiString(subCategory),
      department: parseMultiString(department),
    };

    const result = await stockService.getStockReports(filters);
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error querying stock reports",
    });
  }
};

export const triggerFtpSync = async (req: Request, res: Response) => {
  try {
    // Manual sync always forces sync unless explicitly set to force=false
    const force = req.query.force !== "false" && req.body?.force !== false;
    const result = await stockService.syncStockFromFtp(true, force);
    res.status(200).json(result);
  } catch (error: any) {
    console.error("❌ Error in triggerFtpSync controller:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error during FTP stock sync",
    });
  }
};

export const triggerTargetUploadImport = async (
  req: Request,
  res: Response,
) => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: "No file uploaded." });
      return;
    }

    const sheetName = req.body.sheetName || req.query.sheetName || undefined;
    const result = await parseAndSaveTargetExcel(req.file.path, sheetName);

    // Delete temp file
    fs.unlink(req.file.path, (err) => {
      if (err) console.error("Error unlinking target temp file:", err);
    });

    res.status(200).json(result);
  } catch (error: any) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, (err) => {
        if (err)
          console.error("Error unlinking target temp file after crash:", err);
      });
    }

    res.status(500).json({
      success: false,
      message:
        error.message || "Internal server error during target Excel import",
    });
  }
};

export const triggerDayWiseStoreSaleUploadImport = async (
  req: Request,
  res: Response,
) => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: "No file uploaded." });
      return;
    }

    const sheetName = req.body.sheetName || req.query.sheetName || undefined;
    const result = await parseAndSaveDayWiseStoreSaleExcel(req.file.path, sheetName);

    // Delete temp file
    fs.unlink(req.file.path, (err) => {
      if (err) console.error("Error unlinking temp file:", err);
    });

    res.status(200).json(result);
  } catch (error: any) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error("Error unlinking temp file after crash:", err);
      });
    }

    res.status(500).json({
      success: false,
      message:
        error.message ||
        "Internal server error during Day Wise Store Sale Excel import",
    });
  }
};

export const getUploadProgress = async (req: Request, res: Response) => {
  const importId = String(req.params.importId || req.query.importId || "");
  const progress = importProgressMap.get(importId) || {
    percent: 0,
    message: "Initializing database stream...",
    completed: false,
  };
  res.status(200).json({ success: true, ...progress });
};

export const triggerMonthlySaleUploadImport = async (
  req: Request,
  res: Response,
) => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: "No file uploaded." });
      return;
    }

    const clearOld = req.body.clearOld === "true" || req.body.clearOld === true;
    const importId = req.body.importId ? String(req.body.importId) : undefined;
    const result = await importMonthlySaleFromExcel(
      req.file.path,
      clearOld,
      importId,
    );

    fs.unlink(req.file.path, (err) => {
      if (err) console.error("Error unlinking monthly sale temp file:", err);
    });

    res.status(200).json(result);
  } catch (error: any) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, (err) => {
        if (err)
          console.error(
            "Error unlinking monthly sale temp file after crash:",
            err,
          );
      });
    }

    res.status(500).json({
      success: false,
      message:
        error.message ||
        "Internal server error during monthly sale Excel import",
    });
  }
};

export const getMonthlySaleReportsList = async (
  req: Request,
  res: Response,
) => {
  try {
    const {
      page,
      limit,
      cursorId,
      lastId,
      skuId,
      locationId,
      branchCode,
      monthYear,
      startDate,
      endDate,
      category,
      subCategory,
      department,
      skipSummary,
      skipCount,
      totalCount,
    } = req.query;

    const parsedBranchCode = parseMultiInt(branchCode || locationId);
    const parsedCursorId = cursorId
      ? Number(cursorId)
      : lastId
        ? Number(lastId)
        : undefined;

    const filters = {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      cursorId:
        parsedCursorId && !isNaN(parsedCursorId) ? parsedCursorId : undefined,
      skuId: skuId ? String(skuId) : undefined,
      branchCode: parsedBranchCode,
      monthYear: monthYear ? String(monthYear) : undefined,
      startDate: startDate ? String(startDate) : undefined,
      endDate: endDate ? String(endDate) : undefined,
      category: parseMultiString(category),
      subCategory: parseMultiString(subCategory),
      department: parseMultiString(department),
      skipSummary:
        skipSummary === "true" ||
        skipSummary === "1" ||
        (page ? Number(page) > 1 : false) ||
        !!parsedCursorId,
      skipCount: skipCount === "true" || skipCount === "1",
      totalCount: totalCount ? Number(totalCount) : undefined,
    };

    const result = await getMonthlySaleReports(filters);
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message:
        error.message || "Internal server error querying monthly sale reports",
    });
  }
};

export const syncClosingStockHandler = async (req: Request, res: Response) => {
  try {
    const { reportEndDate, branchFrom, branchTo, branches, items, godowns, includeWarehouses, finYear, limit } = req.body;
    const result = await syncClosingStockToReportingDb({
      reportEndDate: reportEndDate ? String(reportEndDate) : undefined,
      branchFrom: branchFrom ? Number(branchFrom) : undefined,
      branchTo: branchTo ? Number(branchTo) : undefined,
      branches: Array.isArray(branches) ? branches.map(Number) : undefined,
      items: Array.isArray(items) ? items.map(Number) : undefined,
      godowns: Array.isArray(godowns) ? godowns.map(Number) : undefined,
      includeWarehouses: Boolean(includeWarehouses),
      finYear: finYear ? String(finYear) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to sync closing stock from external DB",
    });
  }
};

export const getClosingStockHandler = async (req: Request, res: Response) => {
  try {
    const { reportDate, branchCode, userCode, itemDetCode, godownCode, page, pageSize } = req.query;
    const result = await getClosingStockFromReportingDb({
      reportDate: reportDate ? String(reportDate) : undefined,
      branchCode: branchCode ? Number(branchCode) : undefined,
      userCode: userCode ? String(userCode) : undefined,
      itemDetCode: itemDetCode ? Number(itemDetCode) : undefined,
      godownCode: godownCode ? Number(godownCode) : undefined,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch closing stock records",
    });
  }
};

export const syncWarehouseInventoryHandler = async (req: Request, res: Response) => {
  try {
    const { closingDate, retentionDays, branchCodes, limit } = req.body;
    const result = await syncWarehouseInventoryToReportingDb({
      closingDate: closingDate ? String(closingDate) : undefined,
      retentionDays: retentionDays ? Number(retentionDays) : undefined,
      branchCodes: Array.isArray(branchCodes) ? branchCodes.map(Number) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to sync warehouse inventory from external DB",
    });
  }
};

export const getWarehouseInventoryHandler = async (req: Request, res: Response) => {
  try {
    const { closingDate, branchCode, itemCode, itemDetCode, godownCode, page, pageSize } = req.query;
    const result = await getWarehouseInventoryFromReportingDb({
      closingDate: closingDate ? String(closingDate) : undefined,
      branchCode: branchCode ? Number(branchCode) : undefined,
      itemCode: itemCode ? String(itemCode) : undefined,
      itemDetCode: itemDetCode ? Number(itemDetCode) : undefined,
      godownCode: godownCode ? Number(godownCode) : undefined,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch warehouse inventory records",
    });
  }
};


