import { Request, Response } from "express";
import {
  getBranchWiseClosingStockData,
  getBranchItemWiseClosingStockData,
  exportBranchClosingStockExcelStream,
  getClosingStockDimensionSummary,
  getClosingStockDimensionItems,
  exportClosingStockDimensionExcelStream,
  type ClosingStockDimension,
} from "../services/branch-closing-stock.service";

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

export const getBranchWiseClosingStockHandler = async (req: Request, res: Response) => {
  try {
    const filters = extractFilters(req.query);
    const data = await getBranchWiseClosingStockData(filters);
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[BranchClosingStockController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch branch-wise closing stock",
    });
  }
};

export const getBranchItemWiseClosingStockHandler = async (req: Request, res: Response) => {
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

    const data = await getBranchItemWiseClosingStockData(branchCode, filters);
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[BranchClosingStockController] Item-wise Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch branch item-wise closing stock",
    });
  }
};

export const exportBranchClosingStockExcelHandler = async (req: Request, res: Response) => {
  try {
    const filters = {
      ...extractFilters(req.query),
      branchCode: req.query.branchCode ? Number(req.query.branchCode) : undefined,
    };
    await exportBranchClosingStockExcelStream(res, filters);
  } catch (error: any) {
    console.error("[BranchClosingStockController] Export Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export branch closing stock Excel",
      });
    }
  }
};

function parseDimension(raw: string): ClosingStockDimension | null {
  if (raw === "department" || raw === "subcategory" || raw === "scheme") return raw;
  return null;
}

export const getClosingStockDimensionHandler = async (req: Request, res: Response) => {
  try {
    const dimension = parseDimension(String(req.params.dimension || ""));
    if (!dimension) {
      return res.status(400).json({ success: false, message: "Invalid closing stock dimension" });
    }
    const filters = extractFilters(req.query);
    const data = await getClosingStockDimensionSummary(dimension, filters);
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[ClosingStockDimensionController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch closing stock summary",
    });
  }
};

export const getClosingStockDimensionItemsHandler = async (req: Request, res: Response) => {
  try {
    const dimension = parseDimension(String(req.params.dimension || ""));
    const groupKey = String(req.query.groupKey || "").trim();
    if (!dimension || !groupKey) {
      return res.status(400).json({
        success: false,
        message: "Valid dimension and groupKey are required",
      });
    }
    const filters = {
      ...extractFilters(req.query),
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    };
    const data = await getClosingStockDimensionItems(dimension, groupKey, filters);
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[ClosingStockDimensionController] Items Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch dimension item-wise closing stock",
    });
  }
};

export const exportClosingStockDimensionExcelHandler = async (req: Request, res: Response) => {
  try {
    const dimension = parseDimension(String(req.params.dimension || ""));
    if (!dimension) {
      return res.status(400).json({ success: false, message: "Invalid closing stock dimension" });
    }
    const filters = {
      ...extractFilters(req.query),
      groupKey: req.query.groupKey ? String(req.query.groupKey) : undefined,
    };
    await exportClosingStockDimensionExcelStream(res, dimension, filters);
  } catch (error: any) {
    console.error("[ClosingStockDimensionController] Export Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export closing stock Excel",
      });
    }
  }
};
