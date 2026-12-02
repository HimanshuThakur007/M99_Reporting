import { Router } from "express";
import {
  getAggSaleDay,
  exportAggSaleDayExcel,
  syncAggSaleDayHandler,
  getAggSaleDayStatusHandler,
  cleanupAggSaleDayHandler,
} from "../controllers/agg-sale-day.controller";

const router = Router();

router.get("/", getAggSaleDay);
router.get("/export", exportAggSaleDayExcel);
router.post("/sync", syncAggSaleDayHandler);
router.get("/status", getAggSaleDayStatusHandler);
router.post("/cleanup", cleanupAggSaleDayHandler);

export default router;
