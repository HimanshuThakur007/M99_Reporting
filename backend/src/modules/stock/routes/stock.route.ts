import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import { createSpreadsheetUpload } from "../../../middleware/upload.middleware";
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
const upload = createSpreadsheetUpload(50 * 1024 * 1024);

router.use(authenticate);

router.post("/import-local", authorizeRoles("ADMIN"), triggerLocalImport);
router.post("/upload", authorizeRoles("ADMIN", "MANAGER"), upload.single("file"), triggerUploadImport);
router.post("/upload-targets", authorizeRoles("ADMIN", "MANAGER"), upload.single("file"), triggerTargetUploadImport);
router.post("/upload-store-targets", authorizeRoles("ADMIN", "MANAGER"), upload.single("file"), uploadStoreTargetsHandler);
router.post("/store-targets", authorizeRoles("ADMIN", "MANAGER"), saveStoreTargetHandler);
router.get("/store-targets", getStoreTargetsHandler);
router.delete("/store-targets/:id", authorizeRoles("ADMIN", "MANAGER"), deleteStoreTargetHandler);
router.get("/store-targets/branches", getStoreBranchesHandler);
router.get("/store-targets/template", downloadStoreTargetTemplateHandler);
router.post("/store-achievements/sync", authorizeRoles("ADMIN"), syncStoreAchievementsHandler);
router.post("/upload-day-wise-store-sales", authorizeRoles("ADMIN", "MANAGER"), upload.single("file"), triggerDayWiseStoreSaleUploadImport);
router.post("/upload-monthly-sale", authorizeRoles("ADMIN", "MANAGER"), upload.single("file"), triggerMonthlySaleUploadImport);
router.post("/sync-ftp", authorizeRoles("ADMIN"), triggerFtpSync);
router.get("/upload-progress/:importId", getUploadProgress);
router.get("/", getStockReportsList);
router.get("/monthly-sale", getMonthlySaleReportsList);
router.post("/closing-stock/sync", authorizeRoles("ADMIN"), syncClosingStockHandler);
router.get("/closing-stock", getClosingStockHandler);
router.post("/warehouse-inventory/sync", authorizeRoles("ADMIN"), syncWarehouseInventoryHandler);
router.get("/warehouse-inventory", getWarehouseInventoryHandler);

export default router;

