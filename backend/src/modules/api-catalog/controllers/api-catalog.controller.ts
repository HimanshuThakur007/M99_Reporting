import { Request, Response } from "express";
import {
  getApiCatalogFromDb,
  syncApiCatalogToDb,
} from "../services/api-catalog.service";

export const getApiCatalogHandler = async (req: Request, res: Response) => {
  try {
    const { search, module, method } = req.query;
    const result = await getApiCatalogFromDb({
      search: search ? String(search) : undefined,
      module: module ? String(module) : undefined,
      method: method ? String(method) : undefined,
    });
    return res.status(200).json(result);
  } catch (error: any) {
    console.error("[ApiCatalogController] Error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve API catalog from database",
    });
  }
};

export const syncApiCatalogHandler = async (_req: Request, res: Response) => {
  try {
    const result = await syncApiCatalogToDb();
    return res.status(200).json(result);
  } catch (error: any) {
    console.error("[ApiCatalogController] Sync error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to sync API catalog to database",
    });
  }
};
