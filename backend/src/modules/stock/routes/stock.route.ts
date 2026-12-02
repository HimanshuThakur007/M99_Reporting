import { Router } from "express";
import multer from "multer";
import {
  triggerUploadImport,
  triggerLocalImport,
  getStockReportsList,
  triggerFtpSync,
  triggerTargetUploadImport,
  triggerMonthlySaleUploadImport,
  triggerDayWiseStoreSaleUploadImport,
  getMonthlySaleReportsList,
  getUploadProgress,
  syncClosingStockHandler,
  getClosingStockHandler,
  syncWarehouseInventoryHandler,
  getWarehouseInventoryHandler,
} from "../controllers/stock.controller";
import {
  uploadStoreTargetsHandler,
  saveStoreTargetHandler,
  getStoreTargetsHandler,
  deleteStoreTargetHandler,
  getStoreBranchesHandler,
  downloadStoreTargetTemplateHandler,
  syncStoreAchievementsHandler,
} from "../../report/controllers/store-target.controller";

const router = Router();
const upload = multer({ dest: "uploads/" });

router.post("/import-local", triggerLocalImport);
router.post("/upload", upload.single("file"), triggerUploadImport);
router.post("/upload-targets", upload.single("file"), triggerTargetUploadImport);
router.post("/upload-store-targets", upload.single("file"), uploadStoreTargetsHandler);
router.post("/store-targets", saveStoreTargetHandler);
router.get("/store-targets", getStoreTargetsHandler);
router.delete("/store-targets/:id", deleteStoreTargetHandler);
router.get("/store-targets/branches", getStoreBranchesHandler);
router.get("/store-targets/template", downloadStoreTargetTemplateHandler);
router.post("/store-achievements/sync", syncStoreAchievementsHandler);
router.post("/upload-day-wise-store-sales", upload.single("file"), triggerDayWiseStoreSaleUploadImport);
router.post("/upload-monthly-sale", upload.single("file"), triggerMonthlySaleUploadImport);
router.post("/sync-ftp", triggerFtpSync);
router.get("/upload-progress/:importId", getUploadProgress);
router.get("/", getStockReportsList);
router.get("/monthly-sale", getMonthlySaleReportsList);
router.post("/closing-stock/sync", syncClosingStockHandler);
router.get("/closing-stock", getClosingStockHandler);
router.post("/warehouse-inventory/sync", syncWarehouseInventoryHandler);
router.get("/warehouse-inventory", getWarehouseInventoryHandler);

export default router;

