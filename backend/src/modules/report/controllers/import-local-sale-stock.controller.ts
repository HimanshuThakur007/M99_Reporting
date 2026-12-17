import { Request, Response } from "express";
import { getImportLocalSaleStockData } from "../services/import-local-sale-stock.service";

export const getImportLocalSaleStockHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const {
      startDate,
      endDate,
      branches,
      departments,
      categories,
      subcategories,
      sourcing,
      itemCode,
    } = req.query;

    const data = await getImportLocalSaleStockData({
      startDate: startDate as string | undefined,
      endDate: endDate as string | undefined,
      branches: branches as string | string[] | undefined,
      departments: departments as string | string[] | undefined,
      categories: categories as string | string[] | undefined,
      subcategories: subcategories as string | string[] | undefined,
      sourcing: sourcing as string | string[] | undefined,
      itemCode: itemCode as string | undefined,
    });

    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error: any) {
    console.error(
      "[ImportLocalSaleStockController] Error fetching report data:",
      error,
    );
    return res.status(500).json({
      success: false,
      message:
        error?.message ||
        "Failed to fetch Local Import MTD Sale & Closing Stock report",
    });
  }
};
