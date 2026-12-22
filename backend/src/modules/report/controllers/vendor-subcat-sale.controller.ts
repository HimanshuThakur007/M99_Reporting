import { Request, Response } from "express";
import {
  getVendorSubcatSaleData,
  exportVendorSubcatSaleExcelStream,
} from "../services/vendor-subcat-sale.service";

function extractQuery(q: any) {
  return {
    startDate: q.startDate as string | undefined,
    endDate: q.endDate as string | undefined,
    branches: q.branches as string | string[] | undefined,
    departments: q.departments as string | string[] | undefined,
    categories: q.categories as string | string[] | undefined,
    subcategories: q.subcategories as string | string[] | undefined,
    sourcing: (q.sourcing || q.impLocal) as string | string[] | undefined,
  };
}

export const getVendorSubcatSaleHandler = async (req: Request, res: Response) => {
  try {
    const data = await getVendorSubcatSaleData({
      ...extractQuery(req.query),
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 500,
    });
    return res.status(200).json({ success: true, data });
  } catch (error: any) {
    console.error("[VendorSubcatSaleController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch vendor & sub-category sale value",
    });
  }
};

export const exportVendorSubcatSaleExcelHandler = async (
  req: Request,
  res: Response
) => {
  try {
    await exportVendorSubcatSaleExcelStream(res, extractQuery(req.query));
  } catch (error: any) {
    console.error("[VendorSubcatSaleController] Export Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export vendor & sub-category sale Excel",
      });
    }
  }
};
