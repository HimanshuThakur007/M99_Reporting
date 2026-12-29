import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import {
  getAggSaleDay,
  exportAggSaleDayExcel,
  syncAggSaleDayHandler,
  getAggSaleDayStatusHandler,
  cleanupAggSaleDayHandler,
} from "../controllers/agg-sale-day.controller";

const router = Router();

router.use(authenticate);

router.get("/", getAggSaleDay);
router.get("/export", exportAggSaleDayExcel);
router.post("/sync", authorizeRoles("ADMIN"), syncAggSaleDayHandler);
router.get("/status", getAggSaleDayStatusHandler);
router.post("/cleanup", authorizeRoles("ADMIN"), cleanupAggSaleDayHandler);

export default router;
