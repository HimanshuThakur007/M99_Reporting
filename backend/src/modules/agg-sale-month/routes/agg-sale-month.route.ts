import { Router } from "express";
import {
  getAggSaleMonth,
  exportAggSaleMonthExcel,
  syncAggSaleMonthHandler,
  getAggSaleMonthStatusHandler,
} from "../controllers/agg-sale-month.controller";

const router = Router();

router.get("/", getAggSaleMonth);
router.get("/export", exportAggSaleMonthExcel);
router.post("/sync", syncAggSaleMonthHandler);
router.get("/status", getAggSaleMonthStatusHandler);

export default router;
