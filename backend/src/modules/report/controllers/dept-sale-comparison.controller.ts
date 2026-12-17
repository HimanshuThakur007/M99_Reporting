import { Request, Response } from "express";
import { getDeptSaleComparisonData } from "../services/dept-sale-comparison.service";
import { getSubcatSaleComparisonData } from "../services/subcat-sale-comparison.service";
import { getVendorSaleComparisonData } from "../services/vendor-sale-comparison.service";

export const getDeptSaleComparisonHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const { month, years, branches, departments, sourcing } = req.query;

    const data = await getDeptSaleComparisonData({
      month: month ? Number(month) : undefined,
      years: years ? Number(years) : undefined,
      branches: branches as string | string[] | undefined,
      departments: departments as string | string[] | undefined,
      sourcing: sourcing as string | string[] | undefined,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error(
      "[DeptSaleComparisonController] Error fetching Y-to-Y dept comparison:",
      error,
    );
    return res.status(500).json({
      success: false,
      message:
        error?.message || "Failed to fetch Department Sale Comparison report",
    });
  }
};

export const getSubcatSaleComparisonHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const {
      month,
      years,
      branches,
      departments,
      categories,
      subcategories,
      sourcing,
    } = req.query;

    const data = await getSubcatSaleComparisonData({
      month: month ? Number(month) : undefined,
      years: years ? Number(years) : undefined,
      branches: branches as string | string[] | undefined,
      departments: departments as string | string[] | undefined,
      categories: categories as string | string[] | undefined,
      subcategories: subcategories as string | string[] | undefined,
      sourcing: sourcing as string | string[] | undefined,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error(
      "[DeptSaleComparisonController] Error fetching Y-to-Y subcat comparison:",
      error,
    );
    return res.status(500).json({
      success: false,
      message:
        error?.message ||
        "Failed to fetch Subcategory Sale Comparison report",
    });
  }
};

export const getVendorSaleComparisonHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const { month, years, branches, departments, sourcing } = req.query;

    const data = await getVendorSaleComparisonData({
      month: month ? Number(month) : undefined,
      years: years ? Number(years) : undefined,
      branches: branches as string | string[] | undefined,
      departments: departments as string | string[] | undefined,
      sourcing: sourcing as string | string[] | undefined,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error(
      "[DeptSaleComparisonController] Error fetching Y-to-Y vendor comparison:",
      error,
    );
    return res.status(500).json({
      success: false,
      message:
        error?.message || "Failed to fetch Vendor Sale Comparison report",
    });
  }
};
