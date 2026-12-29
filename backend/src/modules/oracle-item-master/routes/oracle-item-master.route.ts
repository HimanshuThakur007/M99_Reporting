import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
} from "../../../middleware/auth.middleware";
import {
  getOracleItemMasterHandler,
  syncOracleItemMasterHandler,
  getOracleItemMasterStatusHandler,
  exportOracleItemMasterExcelHandler,
  getOracleItemMasterColumnAccessHandler,
  saveOracleItemMasterColumnAccessHandler,
} from "../controllers/oracle-item-master.controller";

const router = Router();

router.use(authenticate);

router.get("/", getOracleItemMasterHandler);
router.get("/status", getOracleItemMasterStatusHandler);
router.post("/sync", authorizeRoles("ADMIN"), syncOracleItemMasterHandler);
router.get("/export", exportOracleItemMasterExcelHandler);
router.get("/column-access", getOracleItemMasterColumnAccessHandler);
router.put(
  "/column-access",
  authorizeRoles("ADMIN"),
  saveOracleItemMasterColumnAccessHandler
);

export default router;
