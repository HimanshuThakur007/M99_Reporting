import { Request, Response } from "express";
import {
  getDayWiseStockSaleData,
  exportDayWiseStockSaleExcelStream,
  getDayWiseStockSaleStoresSummary,
} from "../services/day-wise-stock-sale.service";

function extractFilterQuery(query: any) {
  return {
    branches: query.branches as string | string[],
    departments: query.departments as string | string[],
    categories: query.categories as string | string[],
    subcategories: query.subcategories as string | string[],
    vendors: query.vendors as string | string[],
    status: (query.status || query.activeInactive) as string | string[],
    activeInactive: query.activeInactive as string | string[],
    sourcing: (query.sourcing || query.impLocal) as string | string[],
    impLocal: query.impLocal as string | string[],
    brands: (query.brands || query.brand) as string | string[],
    brand: query.brand as string | string[],
    search: query.search as string,
    monthYear: query.monthYear as string,
    months: query.months as string | string[],
    startDate: query.startDate as string,
    endDate: query.endDate as string,
  };
}

export const getDayWiseStockSaleHandler = async (req: Request, res: Response) => {
  try {
    const filters = extractFilterQuery(req.query);
    const page = req.query.page ? Number(req.query.page) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const isExport = req.query.isExport ? String(req.query.isExport) === "true" : undefined;

    const data = await getDayWiseStockSaleData({
      ...filters,
      page,
      limit,
      isExport,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error("[DayWiseStockSaleController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch day wise stock sale data",
    });
  }
};

export const exportDayWiseStockSaleExcelHandler = async (req: Request, res: Response) => {
  try {
    const filters = extractFilterQuery(req.query);

    await exportDayWiseStockSaleExcelStream(res, filters);
  } catch (error: any) {
    console.error("[DayWiseStockSaleController] Export Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export day wise stock sale Excel spreadsheet",
      });
    }
  }
};

export const getDayWiseStockSaleStoresSummaryHandler = async (req: Request, res: Response) => {
  try {
    const filters = extractFilterQuery(req.query);

    const data = await getDayWiseStockSaleStoresSummary(filters);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error("[DayWiseStockSaleController] Stores Summary Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch stores summary",
    });
  }
};
