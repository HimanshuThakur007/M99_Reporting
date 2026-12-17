import { Request, Response } from "express";
import {
  getMonthlyDcsiAsonData,
  exportMonthlyDcsiAsonExcelStream,
} from "../services/monthly-dcsi-ason.service";

function extractFilters(query: any) {
  return {
    branches: query.branches as string | string[] | undefined,
    states: query.states as string | string[] | undefined,
    cities: query.cities as string | string[] | undefined,
    departments: query.departments as string | string[] | undefined,
    categories: query.categories as string | string[] | undefined,
    subcategories: query.subcategories as string | string[] | undefined,
    sourcing: (query.sourcing || query.impLocal) as string | string[] | undefined,
    months: (query.months || query.month) as string | string[] | undefined,
    search: query.search as string | undefined,
  };
}

export const getMonthlyDcsiAsonHandler = async (req: Request, res: Response) => {
  try {
    const filters = {
      ...extractFilters(req.query),
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 100,
      refresh: req.query.refresh === "true",
    };
    const data = await getMonthlyDcsiAsonData(filters);
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[MonthlyDcsiAsonController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch Monthly DCSI Ason data",
    });
  }
};

export const exportMonthlyDcsiAsonExcelHandler = async (req: Request, res: Response) => {
  try {
    const filters = {
      ...extractFilters(req.query),
      format: req.query.format as string | undefined,
    };
    await exportMonthlyDcsiAsonExcelStream(res, filters);
  } catch (error: any) {
    console.error("[MonthlyDcsiAsonController] Export Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export Monthly DCSI Ason Excel",
      });
    }
  }
};
