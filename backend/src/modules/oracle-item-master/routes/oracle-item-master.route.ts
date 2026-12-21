import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
  optionalAuthenticate,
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

router.get("/", optionalAuthenticate, getOracleItemMasterHandler);
router.get("/status", getOracleItemMasterStatusHandler);
router.post("/sync", syncOracleItemMasterHandler);
router.get("/export", optionalAuthenticate, exportOracleItemMasterExcelHandler);
router.get("/column-access", authenticate, getOracleItemMasterColumnAccessHandler);
router.put(
  "/column-access",
  authenticate,
  authorizeRoles("ADMIN"),
  saveOracleItemMasterColumnAccessHandler
);

export default router;
