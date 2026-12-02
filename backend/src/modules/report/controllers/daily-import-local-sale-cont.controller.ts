import { Request, Response } from "express";
import { getDailyImportLocalSaleContData } from "../services/daily-import-local-sale-cont.service";

export const getDailyImportLocalSaleContHandler = async (req: Request, res: Response) => {
  try {
    const {
      branches,
      departments,
      categories,
      subcategories,
      startDate,
      endDate,
    } = req.query;

    const data = await getDailyImportLocalSaleContData({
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
    console.error(
      "[DailyImportLocalSaleContController] Error fetching report data:",
      error
    );
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch daily import local sale cont data",
    });
  }
};
