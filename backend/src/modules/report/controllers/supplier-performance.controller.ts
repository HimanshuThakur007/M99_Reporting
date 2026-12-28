import type { Request, Response } from "express";
import { getSupplierPerformanceData } from "../services/supplier-performance.service";

export const getSupplierPerformanceHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const sourcing =
      typeof req.query.sourcing === "string" ? req.query.sourcing : undefined;
    const data = await getSupplierPerformanceData({ sourcing });
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[SupplierPerformanceController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch supplier performance report",
    });
  }
};
