import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import {
  triggerSyncBranches,
  triggerSyncItems,
  triggerSyncSchemes,
  triggerSyncStock,
  triggerSyncAll,
  getSyncStatus,
  getSyncSummary,
  getExternalCounts,
  startExternalCounts,
  getExternalCountsStatus,
  syncMissingExternal,
  getActiveSyncs,
  triggerSyncByKey,
  getPipelineStatusHandler,
  getPipelineStuckHandler,
  getPipelineBranchIssuesHandler,
  getPipelineHistoryHandler,
  getPipelineHealthHandler,
} from "../controllers/sync.controller";

const router = Router();

router.use(authenticate);

router.get("/status", getSyncStatus);
router.get("/summary", getSyncSummary);
router.get("/external-counts", getExternalCounts);
router.post("/external-counts/start", authorizeRoles("ADMIN"), startExternalCounts);
router.get("/external-counts/status", getExternalCountsStatus);
router.post("/external-sync-missing/:key", authorizeRoles("ADMIN"), syncMissingExternal);
router.get("/active", getActiveSyncs);
router.get("/pipeline", getPipelineStatusHandler);
router.get("/pipeline/stuck", getPipelineStuckHandler);
router.get("/pipeline/branches", getPipelineBranchIssuesHandler);
router.get("/pipeline/history", getPipelineHistoryHandler);
router.get("/pipeline/health", getPipelineHealthHandler);
router.post("/trigger/:key", authorizeRoles("ADMIN"), triggerSyncByKey);
router.post("/branches", authorizeRoles("ADMIN"), triggerSyncBranches);
router.post("/items", authorizeRoles("ADMIN"), triggerSyncItems);
router.post("/schemes", authorizeRoles("ADMIN"), triggerSyncSchemes);
router.post("/stock", authorizeRoles("ADMIN"), triggerSyncStock);
router.post("/all", authorizeRoles("ADMIN"), triggerSyncAll);

export default router;
