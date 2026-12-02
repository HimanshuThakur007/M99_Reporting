import { Request, Response } from "express";
import { getDailyMarginReportData } from "../services/daily-margin.service";

export const getDailyMarginReportHandler = async (req: Request, res: Response) => {
  try {
    const {
      branches,
      departments,
      categories,
      subcategories,
      startDate,
      endDate,
    } = req.query;

    const data = await getDailyMarginReportData({
      branches: branches as string | string[],
      departments: departments as string | string[],
      categories: categories as string | string[],
      subcategories: subcategories as string | string[],
      startDate: startDate as string,
      endDate: endDate as string,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error("[DailyMarginController] Error fetching daily margin data:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch daily margin data",
    });
  }
};
