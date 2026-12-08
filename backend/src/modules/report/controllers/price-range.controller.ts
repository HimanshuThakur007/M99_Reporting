import { Request, Response } from "express";
import { getPriceRangeItemDetails } from "../services/price-range-item-details.service";

export const getPriceRangeItemDetailsHandler = async (req: Request, res: Response) => {
  try {
    const {
      startDate,
      endDate,
      departments,
      categories,
      subcategories,
      priceRanges,
      sourcing,
      page,
      limit,
    } = req.query;

    const result = await getPriceRangeItemDetails({
      startDate: startDate as string | undefined,
      endDate: endDate as string | undefined,
      departments: departments as string | string[] | undefined,
      categories: categories as string | string[] | undefined,
      subcategories: subcategories as string | string[] | undefined,
      priceRanges: priceRanges as string | string[] | undefined,
      sourcing: sourcing as string | string[] | undefined,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error("[PriceRangeController] Error fetching item details:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch Price Range Item Details report",
    });
  }
};
