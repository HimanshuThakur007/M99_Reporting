import { Request, Response } from "express";
import {
  getBranchWiseMonthlySaleData,
  getBranchItemWiseMonthlySaleData,
  exportBranchMonthlySaleExcelStream,
} from "../services/branch-monthly-sale.service";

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
    search: query.search as string | undefined,
  };
}

export const getBranchWiseMonthlySaleHandler = async (req: Request, res: Response) => {
  try {
    const data = await getBranchWiseMonthlySaleData(extractFilters(req.query));
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[BranchMonthlySaleController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch branch-wise monthly sale",
    });
  }
};

export const getBranchItemWiseMonthlySaleHandler = async (req: Request, res: Response) => {
  try {
    const branchCode = Number(req.params.branchCode);
    if (!branchCode || Number.isNaN(branchCode)) {
      return res.status(400).json({
        success: false,
        message: "Valid branchCode is required",
      });
    }

    const filters = {
      ...extractFilters(req.query),
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    };

    const data = await getBranchItemWiseMonthlySaleData(branchCode, filters);
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[BranchMonthlySaleController] Item-wise Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch branch item-wise monthly sale",
    });
  }
};

export const exportBranchMonthlySaleExcelHandler = async (req: Request, res: Response) => {
  try {
    const filters = {
      ...extractFilters(req.query),
      branchCode: req.query.branchCode ? Number(req.query.branchCode) : undefined,
    };
    await exportBranchMonthlySaleExcelStream(res, filters);
  } catch (error: any) {
    console.error("[BranchMonthlySaleController] Export Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export branch monthly sale Excel",
      });
    }
  }
};
