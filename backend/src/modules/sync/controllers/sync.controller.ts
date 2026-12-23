import { Request, Response } from "express";
import * as syncService from "../services/sync.service";
import { syncStockFromFtp } from "../../stock/services/stock.service";
import prisma from "../../../database/prisma";
import {
  getAllSyncSummaries,
  triggerDatasetSync,
  type SyncDatasetKey,
} from "../services/sync-summary.service";
import {
  getExternalDatasetCounts,
  startExternalCountJobs,
  getExternalCountJobStatuses,
  syncMissingExternalDataset,
  EXTERNAL_COUNT_KEYS,
  type ExternalCountDatasetKey,
} from "../services/external-count.service";
import { getLockedSyncKeys } from "../services/sync-checkpoint.service";
import {
  getPipelineSnapshot,
  getBranchSyncIssues,
  getRunHistory,
  getPipelineHealth,
} from "../services/sync-pipeline-monitor.service";

export const triggerSyncBranches = async (req: Request, res: Response) => {
  try {
    const result = await syncService.syncBranchesData(true);
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error during branches sync",
    });
  }
};

export const triggerSyncItems = async (req: Request, res: Response) => {
  try {
    const result = await syncService.syncItemsData(true);
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error during items sync",
    });
  }
};

export const triggerSyncSchemes = async (req: Request, res: Response) => {
  try {
    const result = await syncService.syncSchemesData(true);
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error during schemes sync",
    });
  }
};

export const triggerSyncStock = async (req: Request, res: Response) => {
  try {
    // Manual sync always forces sync unless explicitly set to force=false
    const force = req.query.force !== "false" && req.body?.force !== false;
    const result = await syncStockFromFtp(true, force);
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error during stock sync",
    });
  }
};

export const triggerSyncAll = async (req: Request, res: Response) => {
  try {
    // Manual sync always forces sync unless explicitly set to force=false
    const force = req.query.force !== "false" && req.body?.force !== false;
    console.log("🔄 Triggering manual resync of all (branches, items, stock)...");
    const branchesResult = await syncService.syncBranchesData(true);
    const itemsResult = await syncService.syncItemsData(true);
    let stockResult: any;
    try {
      stockResult = await syncStockFromFtp(true, force);
    } catch (err: any) {
      stockResult = { success: false, message: err.message };
    }

    const allSuccessful = branchesResult.success && itemsResult.success && stockResult.success;

    res.status(allSuccessful ? 200 : 207).json({
      success: allSuccessful,
      results: {
        branches: branchesResult,
        items: itemsResult,
        stock: stockResult,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error during full sync",
    });
  }
};

export const getSyncStatus = async (req: Request, res: Response) => {
  try {
    const [
      lastBranchSuccess,
      lastBranchError,
      lastItemSuccess,
      lastItemError,
      lastStockSuccess,
      lastStockError,
      recentLogs,
    ] = await Promise.all([
      prisma.syncLog.findFirst({
        where: { syncType: "SUCCESS_BRANCHES" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.syncLog.findFirst({
        where: { syncType: "ERROR_BRANCHES" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.syncLog.findFirst({
        where: { syncType: "SUCCESS_ITEMS" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.syncLog.findFirst({
        where: { syncType: "ERROR_ITEMS" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.syncLog.findFirst({
        where: { syncType: "SUCCESS_FTP_STOCK" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.syncLog.findFirst({
        where: { syncType: "ERROR_FTP_STOCK" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.syncLog.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        branches: {
          lastSuccess: lastBranchSuccess?.createdAt || null,
          lastError: lastBranchError?.createdAt || null,
          lastErrorMessage: lastBranchError?.message || null,
        },
        items: {
          lastSuccess: lastItemSuccess?.createdAt || null,
          lastError: lastItemError?.createdAt || null,
          lastErrorMessage: lastItemError?.message || null,
        },
        stock: {
          lastSuccess: lastStockSuccess?.createdAt || null,
          lastError: lastStockError?.createdAt || null,
          lastErrorMessage: lastStockError?.message || null,
        },
        recentLogs,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve sync status",
    });
  }
};

export const getActiveSyncs = (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    activeKeys: getLockedSyncKeys(),
  });
};

export const getSyncSummary = async (_req: Request, res: Response) => {
  try {
    const summary = await getAllSyncSummaries();
    res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve data sync summary",
    });
  }
};

export const getExternalCounts = async (req: Request, res: Response) => {
  try {
    const rawKeys = typeof req.query.keys === "string" ? req.query.keys : "";
    const requestedKeys = rawKeys
      ? (rawKeys
          .split(",")
          .map((k) => k.trim())
          .filter((k): k is ExternalCountDatasetKey =>
            EXTERNAL_COUNT_KEYS.includes(k as ExternalCountDatasetKey)
          ))
      : undefined;

    const counts = await getExternalDatasetCounts(requestedKeys);
    res.status(200).json({
      success: true,
      data: counts,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve external DB counts",
    });
  }
};

export const startExternalCounts = (req: Request, res: Response) => {
  try {
    const rawKeys = Array.isArray(req.body?.keys)
      ? req.body.keys
      : typeof req.query.keys === "string"
      ? req.query.keys.split(",")
      : [];
    const requestedKeys = rawKeys
      .map((k: any) => String(k).trim())
      .filter((k: string): k is ExternalCountDatasetKey =>
        EXTERNAL_COUNT_KEYS.includes(k as ExternalCountDatasetKey)
      );

    const jobs = startExternalCountJobs(
      requestedKeys.length > 0 ? requestedKeys : undefined
    );
    res.status(202).json({
      success: true,
      data: jobs,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to start external DB count check",
    });
  }
};

export const getExternalCountsStatus = (req: Request, res: Response) => {
  try {
    const rawKeys = typeof req.query.keys === "string" ? req.query.keys : "";
    const requestedKeys = rawKeys
      ? rawKeys
          .split(",")
          .map((k) => k.trim())
          .filter((k): k is ExternalCountDatasetKey =>
            EXTERNAL_COUNT_KEYS.includes(k as ExternalCountDatasetKey)
          )
      : undefined;

    const jobs = getExternalCountJobStatuses(requestedKeys);
    res.status(200).json({
      success: true,
      data: jobs,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve external DB count status",
    });
  }
};

export const syncMissingExternal = async (req: Request, res: Response) => {
  try {
    const key = req.params.key as ExternalCountDatasetKey;
    if (!EXTERNAL_COUNT_KEYS.includes(key)) {
      res.status(400).json({
        success: false,
        message: `Invalid dataset key '${key}'. Valid keys: ${EXTERNAL_COUNT_KEYS.join(", ")}`,
      });
      return;
    }

    if (req.query.async === "true" || req.body?.async === true) {
      void syncMissingExternalDataset(key).catch((err) => {
        console.error(`[SyncMissing] Background sync failed for ${key}:`, err?.message || err);
      });
      res.status(202).json({
        success: true,
        key,
        message: `Sync missing started in background for '${key}'.`,
        syncedScopes: [],
        rowsSynced: 0,
      });
      return;
    }

    const result = await syncMissingExternalDataset(key);
    res.status(result.success ? 200 : 500).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to sync missing external data",
    });
  }
};

const VALID_SYNC_KEYS: SyncDatasetKey[] = [
  "branches",
  "items",
  "schemes",
  "stock",
  "store_achievements",
  "day_wise_store_sales",
  "agg_sale_month",
  "agg_sale_day",
  "closing_stock",
  "monthly_closing_stock",
  "warehouse_inventory",
  "monthly_dcsi_summary",
  "oracle_item_master",
];

export const triggerSyncByKey = async (req: Request, res: Response) => {
  try {
    const key = req.params.key as SyncDatasetKey;
    if (!VALID_SYNC_KEYS.includes(key)) {
      res.status(400).json({
        success: false,
        message: `Invalid sync dataset key '${key}'. Valid keys: ${VALID_SYNC_KEYS.join(", ")}`,
      });
      return;
    }

    const { date, startDate, endDate, monthYear, force } = req.body || {};
    const result = await triggerDatasetSync(key, {
      date,
      startDate,
      endDate,
      monthYear,
      force,
    });

    res.status(result.success ? 200 : 500).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error during manual sync",
    });
  }
};

export const getPipelineStatusHandler = async (_req: Request, res: Response) => {
  try {
    const snapshot = await getPipelineSnapshot();
    res.status(200).json({
      success: true,
      data: snapshot,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch sync pipeline status",
    });
  }
};

export const getPipelineStuckHandler = async (_req: Request, res: Response) => {
  try {
    const snapshot = await getPipelineSnapshot();
    res.status(200).json({
      success: true,
      data: {
        isPipelineRunning: snapshot.pipeline.isPipelineRunning,
        currentStageKey: snapshot.pipeline.currentStageKey,
        activeLocks: snapshot.pipeline.activeLocks,
        stuckStages: snapshot.pipeline.stuckStages,
        failedStages: snapshot.pipeline.stages.filter((s) => s.status === "FAILED"),
        problematicBranches: snapshot.problematicBranches,
        failedCheckpoints: snapshot.failedCheckpoints,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch stuck sync details",
    });
  }
};

export const getPipelineBranchIssuesHandler = async (req: Request, res: Response) => {
  try {
    const rows = await getBranchSyncIssues({
      syncKey: req.query.syncKey ? String(req.query.syncKey) : undefined,
      scopeKey: req.query.scopeKey ? String(req.query.scopeKey) : undefined,
      status: req.query.status ? String(req.query.status) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : 200,
    });
    res.status(200).json({
      success: true,
      count: rows.length,
      data: rows,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch branch sync issues",
    });
  }
};

export const getPipelineHistoryHandler = async (req: Request, res: Response) => {
  try {
    const rows = await getRunHistory({
      stageKey: req.query.stageKey ? String(req.query.stageKey) : undefined,
      status: req.query.status ? String(req.query.status) : undefined,
      triggerType: req.query.triggerType ? String(req.query.triggerType) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : 50,
    });
    res.status(200).json({
      success: true,
      count: rows.length,
      data: rows,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch sync run history",
    });
  }
};

export const getPipelineHealthHandler = async (_req: Request, res: Response) => {
  try {
    const health = await getPipelineHealth();
    res.status(200).json({
      success: true,
      data: health,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch sync pipeline health",
    });
  }
};
