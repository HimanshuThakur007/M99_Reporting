import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import {
  getAggSaleMonth,
  exportAggSaleMonthExcel,
  syncAggSaleMonthHandler,
  getAggSaleMonthStatusHandler,
} from "../controllers/agg-sale-month.controller";

const router = Router();

router.use(authenticate);

router.get("/", getAggSaleMonth);
router.get("/export", exportAggSaleMonthExcel);
router.post("/sync", authorizeRoles("ADMIN"), syncAggSaleMonthHandler);
router.get("/status", getAggSaleMonthStatusHandler);

export default router;
