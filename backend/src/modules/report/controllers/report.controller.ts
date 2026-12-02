import { Request, Response } from "express";
import * as reportService from "../services/report.service";
import { 
  getBranchMasterQuerySchema,
  getSchemeReportQuerySchema,
  getDashboardSummaryQuerySchema,
  getDropdownOptionsQuerySchema,
  exportExcelQuerySchema,
  getTargetAchievementQuerySchema,
  saveTargetConfigBodySchema,
  getDayWiseStoreSaleQuerySchema
} from "../schemas/report.schema";
import { ZodError } from "zod";

export const getBranchMaster = async (req: Request, res: Response) => {
  try {
    const validatedQuery = getBranchMasterQuerySchema.parse(req.query);
    const result = await reportService.getBranchMasterData(validatedQuery);

    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const getSchemeReport = async (req: Request, res: Response) => {
  try {
    const validatedQuery = getSchemeReportQuerySchema.parse(req.query);
    const result = await reportService.getSchemeReportData(validatedQuery);

    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const getDropdownOptions = async (req: Request, res: Response) => {
  try {
    const validatedQuery = getDropdownOptionsQuerySchema.parse(req.query);
    const result = await reportService.getDropdownOptionsData(validatedQuery);
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error fetching filter options",
    });
  }
};

export const getAllSubcategories = async (_req: Request, res: Response) => {
  try {
    const result = await reportService.getAllSubcategoriesData();
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error fetching subcategories",
    });
  }
};

export const getDashboardSummary = async (req: Request, res: Response) => {
  try {
    const validatedQuery = getDashboardSummaryQuerySchema.parse(req.query);
    const result = await reportService.getDashboardSummaryData(validatedQuery);
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error fetching dashboard data",
    });
  }
};

export const queryChatbot = async (req: Request, res: Response) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== "string") {
      res.status(450).json({
        success: false,
        message: "Message is required and must be a string",
      });
      return;
    }

    const result = await reportService.processChatbotQuery(message);
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error running chatbot query",
    });
  }
};

export const exportReportExcel = async (req: Request, res: Response) => {
  try {
    const validatedQuery = exportExcelQuerySchema.parse(req.query);
    await reportService.exportReportExcelStream(res, validatedQuery);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
      return;
    }

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: error.message || "Internal server error during Excel export",
      });
    } else {
      res.end();
    }
  }
};

export const getColumnVisibility = async (req: Request, res: Response) => {
  try {
    const { key } = req.query;
    if (!key || typeof key !== "string") {
      res.status(400).json({
        success: false,
        message: "Key query parameter is required and must be a string",
      });
      return;
    }

    const hiddenColumns = await reportService.getColumnVisibilityVal(key);
    res.status(200).json({
      success: true,
      data: hiddenColumns,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error retrieving column visibility",
    });
  }
};

export const saveColumnVisibility = async (req: Request, res: Response) => {
  try {
    const { key, hiddenColumns } = req.body;
    if (!key || typeof key !== "string") {
      res.status(400).json({
        success: false,
        message: "Key is required and must be a string",
      });
      return;
    }

    if (!Array.isArray(hiddenColumns)) {
      res.status(400).json({
        success: false,
        message: "hiddenColumns must be an array of strings",
      });
      return;
    }

    const result = await reportService.saveColumnVisibilityVal(key, hiddenColumns);
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error saving column visibility",
    });
  }
};

export const getTargetAchievement = async (req: Request, res: Response) => {
  try {
    const validatedQuery = getTargetAchievementQuerySchema.parse(req.query);
    const result = await reportService.getTargetAchievementReport(validatedQuery);
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error fetching target vs achievement report",
    });
  }
};

export const saveTargetConfigController = async (req: Request, res: Response) => {
  try {
    const validatedBody = saveTargetConfigBodySchema.parse(req.body);
    const result = await reportService.saveTargetConfig(validatedBody);
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error saving target config",
    });
  }
};

export const getDayWiseStoreSale = async (req: Request, res: Response) => {
  try {
    const validatedQuery = getDayWiseStoreSaleQuerySchema.parse(req.query);
    const result = await reportService.getDayWiseStoreSaleReport(validatedQuery);
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error fetching day wise store sale report",
    });
  }
};

export const syncDayWiseStoreSale = async (req: Request, res: Response) => {
  try {
    const monthYear =
      req.body?.monthYear || req.query?.monthYear
        ? String(req.body?.monthYear || req.query?.monthYear)
        : undefined;
    const finYear =
      req.body?.finYear || req.query?.finYear
        ? String(req.body?.finYear || req.query?.finYear)
        : undefined;
    const result = await reportService.syncDayWiseStoreSalesFromLogicDb({
      monthYear,
      finYear,
    });
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message:
        error.message ||
        "Failed to sync day wise store sales from Logic ERP",
    });
  }
};
