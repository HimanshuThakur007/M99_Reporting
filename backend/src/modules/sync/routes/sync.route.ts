import { Router } from "express";
import {
  triggerSyncBranches,
  triggerSyncItems,
  triggerSyncSchemes,
  triggerSyncStock,
  triggerSyncAll,
  getSyncStatus,
  getSyncSummary,
  getActiveSyncs,
  triggerSyncByKey,
} from "../controllers/sync.controller";

const router = Router();

router.get("/status", getSyncStatus);
router.get("/summary", getSyncSummary);
router.get("/active", getActiveSyncs);
router.post("/trigger/:key", triggerSyncByKey);
router.post("/branches", triggerSyncBranches);
router.post("/items", triggerSyncItems);
router.post("/schemes", triggerSyncSchemes);
router.post("/stock", triggerSyncStock);
router.post("/all", triggerSyncAll);

export default router;
