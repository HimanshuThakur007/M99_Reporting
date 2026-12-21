import { Request, Response } from "express";
import {
  exportPriceRangeDepartmentSummaryExcel,
  exportPriceRangeItemDetailsExcel,
  exportPriceRangeSubcategorySummaryExcel,
  getPriceRangeDepartmentSummary,
  getPriceRangeItemDetails,
  getPriceRangeSubcategorySummary,
} from "../services/price-range-item-details.service";

function parsePriceRangeQuery(req: Request) {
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

  return {
    startDate: startDate as string | undefined,
    endDate: endDate as string | undefined,
    departments: departments as string | string[] | undefined,
    categories: categories as string | string[] | undefined,
    subcategories: subcategories as string | string[] | undefined,
    priceRanges: priceRanges as string | string[] | undefined,
    sourcing: sourcing as string | string[] | undefined,
    page: page ? Number(page) : undefined,
    limit: limit ? Number(limit) : undefined,
  };
}

export const getPriceRangeItemDetailsHandler = async (req: Request, res: Response) => {
  try {
    const result = await getPriceRangeItemDetails(parsePriceRangeQuery(req));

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

export const exportPriceRangeItemDetailsExcelHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    await exportPriceRangeItemDetailsExcel(
      {
        ...parsePriceRangeQuery(req),
        hiddenColumns: req.query.hiddenColumns as string | string[] | undefined,
      },
      res,
    );
  } catch (error: any) {
    console.error("[PriceRangeController] Error exporting item details:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export Price Range Item Details report",
      });
    }
    res.end();
  }
};

export const getPriceRangeSubcategorySummaryHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const result = await getPriceRangeSubcategorySummary(
      parsePriceRangeQuery(req),
    );

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error(
      "[PriceRangeController] Error fetching subcategory summary:",
      error,
    );
    return res.status(500).json({
      success: false,
      message:
        error?.message ||
        "Failed to fetch Price Range Subcategory Summary report",
    });
  }
};

export const getPriceRangeDepartmentSummaryHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const result = await getPriceRangeDepartmentSummary(
      parsePriceRangeQuery(req),
    );

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error(
      "[PriceRangeController] Error fetching department summary:",
      error,
    );
    return res.status(500).json({
      success: false,
      message:
        error?.message ||
        "Failed to fetch Price Range Department Summary report",
    });
  }
};

export const exportPriceRangeSubcategorySummaryExcelHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    await exportPriceRangeSubcategorySummaryExcel(
      {
        ...parsePriceRangeQuery(req),
        hiddenColumns: req.query.hiddenColumns as string | string[] | undefined,
      },
      res,
    );
  } catch (error: any) {
    console.error("[PriceRangeController] Error exporting subcategory summary:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export Price Range Subcategory Summary report",
      });
    }
    res.end();
  }
};

export const exportPriceRangeDepartmentSummaryExcelHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    await exportPriceRangeDepartmentSummaryExcel(
      {
        ...parsePriceRangeQuery(req),
        hiddenColumns: req.query.hiddenColumns as string | string[] | undefined,
      },
      res,
    );
  } catch (error: any) {
    console.error("[PriceRangeController] Error exporting department summary:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export Price Range Department Summary report",
      });
    }
    res.end();
  }
};
