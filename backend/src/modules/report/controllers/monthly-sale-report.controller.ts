import { Request, Response } from "express";
import {
  getMonthlySaleQtyValueData,
  exportMonthlySaleQtyValueExcelStream,
} from "../services/monthly-sale-report.service";

function extractFilters(query: any) {
  return {
    monthYear: query.monthYear as string | undefined,
    branches: query.branches as string | string[] | undefined,
    states: query.states as string | string[] | undefined,
    cities: query.cities as string | string[] | undefined,
    departments: query.departments as string | string[] | undefined,
    categories: query.categories as string | string[] | undefined,
    subcategories: query.subcategories as string | string[] | undefined,
    status: (query.status || query.activeInactive) as string | string[] | undefined,
    sourcing: (query.sourcing || query.impLocal) as string | string[] | undefined,
    itemCode: query.itemCode as string | undefined,
  };
}

export const getMonthlySaleQtyValueHandler = async (req: Request, res: Response) => {
  try {
    const data = await getMonthlySaleQtyValueData({
      ...extractFilters(req.query),
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 500,
    });
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[MonthlySaleReportController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch monthly sale report",
    });
  }
};

export const exportMonthlySaleQtyValueExcelHandler = async (
  req: Request,
  res: Response
) => {
  try {
    await exportMonthlySaleQtyValueExcelStream(res, extractFilters(req.query));
  } catch (error: any) {
    console.error("[MonthlySaleReportController] Export Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export monthly sale report Excel",
      });
    }
  }
};
