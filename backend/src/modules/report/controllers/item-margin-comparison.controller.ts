import { Request, Response } from "express";
import {
  fetchItemMarginComparisonData,
  fetchItemMarginComparisonFilters,
  buildItemMarginComparisonWorkbook,
} from "../services/item-margin-comparison.service";

export const getItemMarginComparisonHandler = async (req: Request, res: Response) => {
  try {
    const {
      search,
      itemCode,
      branches,
      department,
      departments,
      category,
      categories,
      subCategory,
      subcategories,
      status,
      impLocal,
      sourcing,
      vendorName,
      startDate,
      endDate,
      finYear,
      page,
      limit,
    } = req.query;

    const result = await fetchItemMarginComparisonData({
      search: search as string,
      itemCode: itemCode as string,
      branches: branches as string | string[],
      department: (departments || department) as string | string[],
      category: (categories || category) as string | string[],
      subCategory: (subcategories || subCategory) as string | string[],
      status: status as string | string[],
      impLocal: (sourcing || impLocal) as string | string[],
      vendorName: vendorName as string | string[],
      startDate: startDate as string,
      endDate: endDate as string,
      finYear: finYear ? Number(finYear) : undefined,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    return res.status(200).json(result);
  } catch (error: any) {
    console.error("[ItemMarginComparisonController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch item margin comparison data",
    });
  }
};

export const getItemMarginComparisonFiltersHandler = async (req: Request, res: Response) => {
  try {
    const filters = await fetchItemMarginComparisonFilters();
    return res.status(200).json({ success: true, filters });
  } catch (error: any) {
    console.error("[ItemMarginComparisonController] Error fetching filters:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch filter options",
    });
  }
};

export const exportItemMarginComparisonExcelHandler = async (req: Request, res: Response) => {
  try {
    const {
      search,
      itemCode,
      branches,
      department,
      departments,
      category,
      categories,
      subCategory,
      subcategories,
      status,
      impLocal,
      sourcing,
      vendorName,
      startDate,
      endDate,
      finYear,
    } = req.query;

    const workbook = await buildItemMarginComparisonWorkbook({
      search: search as string,
      itemCode: itemCode as string,
      branches: branches as string | string[],
      department: (departments || department) as string | string[],
      category: (categories || category) as string | string[],
      subCategory: (subcategories || subCategory) as string | string[],
      status: status as string | string[],
      impLocal: (sourcing || impLocal) as string | string[],
      vendorName: vendorName as string | string[],
      startDate: startDate as string,
      endDate: endDate as string,
      finYear: finYear ? Number(finYear) : undefined,
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="ITEM WISE MONTHLY MARGIN REPORT COMPARISION_${Date.now()}.xlsx"`
    );

    await workbook.xlsx.write(res);
    return res.end();
  } catch (error: any) {
    console.error("[ItemMarginComparisonController] Export error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to export Excel spreadsheet",
    });
  }
};
