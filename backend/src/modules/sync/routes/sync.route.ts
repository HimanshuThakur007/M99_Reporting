import { Router } from "express";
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

router.get("/status", getSyncStatus);
router.get("/summary", getSyncSummary);
router.get("/external-counts", getExternalCounts);
router.post("/external-counts/start", startExternalCounts);
router.get("/external-counts/status", getExternalCountsStatus);
router.post("/external-sync-missing/:key", syncMissingExternal);
router.get("/active", getActiveSyncs);
router.get("/pipeline", getPipelineStatusHandler);
router.get("/pipeline/stuck", getPipelineStuckHandler);
router.get("/pipeline/branches", getPipelineBranchIssuesHandler);
router.get("/pipeline/history", getPipelineHistoryHandler);
router.get("/pipeline/health", getPipelineHealthHandler);
router.post("/trigger/:key", triggerSyncByKey);
router.post("/branches", triggerSyncBranches);
router.post("/items", triggerSyncItems);
router.post("/schemes", triggerSyncSchemes);
router.post("/stock", triggerSyncStock);
router.post("/all", triggerSyncAll);

export default router;
