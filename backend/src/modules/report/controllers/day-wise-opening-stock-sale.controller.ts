import { Request, Response } from "express";
import {
  getDayWiseOpeningStockSaleData,
  exportDayWiseOpeningStockSaleExcel,
} from "../services/day-wise-opening-stock-sale.service";

export const getDayWiseOpeningStockSaleHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const data = await getDayWiseOpeningStockSaleData(req.query as any, false);
    res.json({ success: true, ...data });
  } catch (error: any) {
    console.error("Day-wise opening stock & sale error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch day-wise opening stock & sale report",
    });
  }
};

export const exportDayWiseOpeningStockSaleExcelHandler = async (
  req: Request,
  res: Response
) => {
  try {
    await exportDayWiseOpeningStockSaleExcel(req.query as any, res);
  } catch (error: any) {
    console.error("Day-wise opening stock & sale export error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to export day-wise opening stock & sale report",
    });
  }
};
