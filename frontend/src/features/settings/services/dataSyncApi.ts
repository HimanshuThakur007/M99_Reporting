import { apiRequest } from "../../../services/api";

export type SyncDatasetKey =
  | "branches"
  | "items"
  | "schemes"
  | "stock"
  | "store_achievements"
  | "day_wise_store_sales"
  | "agg_sale_month"
  | "agg_sale_day"
  | "closing_stock"
  | "monthly_closing_stock"
  | "warehouse_inventory"
  | "monthly_dcsi_summary";

export interface SyncDatasetSummary {
  key: SyncDatasetKey;
  name: string;
  tableName: string;
  category: "Master Data" | "Stock & Inventory" | "Sales & Margin" | "Targets & Achievements";
  source: string;
  description: string;
  rowCount: number;
  distinctDays: number | null;
  distinctStores: number | null;
  fromDate: string | null;
  toDate: string | null;
  dateLabel: string | null;
  lastUpdatedAt: string | null;
  lastSyncSuccessAt: string | null;
  lastSyncMessage: string | null;
  lastSyncErrorAt: string | null;
  lastSyncErrorMessage: string | null;
  isSyncing: boolean;
  activeScope?: string | null;
  retentionDays: number | null;
  supportsDateRange: boolean;
  supportsSingleDate: boolean;
  supportsMonthYear: boolean;
}

export interface SyncLogEntry {
  id: number;
  syncType: string;
  message: string;
  createdAt: string;
}

export interface SyncSummaryResponse {
  success: boolean;
  data: {
    datasets: SyncDatasetSummary[];
    totals: {
      totalDatasets: number;
      totalRows: number;
      datasetsWithData: number;
      currentlySyncing: number;
      lastGlobalSyncAt: string | null;
    };
    recentLogs: SyncLogEntry[];
  };
}

export interface TriggerSyncPayload {
  date?: string;
  startDate?: string;
  endDate?: string;
  monthYear?: string;
  force?: boolean;
}

export interface TriggerSyncResponse {
  success: boolean;
  key: SyncDatasetKey;
  message: string;
  details?: any;
}

export type ExternalCountDatasetKey =
  | "store_achievements"
  | "day_wise_store_sales"
  | "agg_sale_month"
  | "agg_sale_day"
  | "closing_stock"
  | "monthly_closing_stock"
  | "warehouse_inventory";

export interface ExternalCountResult {
  key: ExternalCountDatasetKey;
  externalCount: number | null;
  internalScopeCount: number | null;
  scopeLabel: string;
  checkedAt: string;
  durationMs: number;
  error: string | null;
}

export interface ExternalCountJobState {
  key: ExternalCountDatasetKey;
  status: "IDLE" | "RUNNING" | "DONE" | "ERROR";
  startedAt: string | null;
  result: ExternalCountResult | null;
}

export interface SyncMissingResult {
  success: boolean;
  key: ExternalCountDatasetKey;
  message: string;
  syncedScopes: string[];
  rowsSynced: number;
}

export interface PipelineStageState {
  runId: string | null;
  cycleId: string | null;
  triggerType: "SCHEDULER" | "MANUAL";
  stageKey: string;
  label: string;
  status: "IDLE" | "RUNNING" | "RETRYING" | "STUCK" | "COMPLETED" | "FAILED";
  scopeKey: string | null;
  currentBranchCode: number | null;
  currentBranchName: string | null;
  processedBranches: number;
  totalBranches: number;
  rowsSaved: number;
  attempt: number;
  lastError: string | null;
  startedAt: string | null;
  heartbeatAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
}

export interface PipelineStuckStage extends PipelineStageState {
  idleSeconds: number;
  stuckReason: string;
}

export interface PipelineBranchIssue {
  id: number;
  sync_key: string;
  scope_key: string;
  branch_code: number;
  branch_name: string | null;
  status: "RETRYING" | "FAILED" | "SYNCED";
  attempt_count: number;
  rows_saved: number;
  last_error: string | null;
  last_attempt_at: string;
  resolved_at: string | null;
  updated_at: string;
}

export interface PipelineRunHistoryItem {
  id: number;
  run_id: string;
  cycle_id: string | null;
  trigger_type: "SCHEDULER" | "MANUAL";
  stage_key: string;
  stage_label: string;
  scope_key: string | null;
  status: string;
  rows_saved: number;
  branches_total: number;
  branches_processed: number;
  retry_count: number;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
}

export interface PipelineDatasetHealth {
  stageKey: string;
  label: string;
  healthStatus: string;
  latestStatus: string;
  lastSuccessAt: string | null;
  hoursSinceLastSuccess: number | null;
  successRatePct: number;
  totalRunsSampled: number;
  failedRunsSampled: number;
  totalRetries: number;
  avgDurationMs: number | null;
  openBranchIssues: number;
  latestError: string | null;
}

export interface PipelineSnapshotResponse {
  success: boolean;
  data: {
    pipeline: {
      isPipelineRunning: boolean;
      currentCycleId: string | null;
      pipelineStartedAt: string | null;
      pipelineLastFinishedAt: string | null;
      pipelineLastDurationMs: number | null;
      currentStageKey: string | null;
      activeLocks: string[];
      stages: PipelineStageState[];
      stuckStages: PipelineStuckStage[];
    };
    problematicBranches: PipelineBranchIssue[];
    failedCheckpoints: Array<{
      dataset_key: string;
      scope_key: string;
      status: string;
      rows_count: number;
      error_message: string | null;
      started_at: string;
      updated_at: string;
    }>;
    recentRuns: PipelineRunHistoryItem[];
  };
}

export interface PipelineHealthResponse {
  success: boolean;
  data: {
    overallHealth: "HEALTHY" | "DEGRADED" | "CRITICAL";
    isPipelineRunning: boolean;
    stuckCount: number;
    openBranchIssuesCount: number;
    datasets: PipelineDatasetHealth[];
  };
}

const SYNC_SUMMARY_CACHE_KEY = "data_sync_summary_cache_v1";
let memoryCache: { date: string; response: SyncSummaryResponse } | null = null;

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const dataSyncApi = {
  getSummary: async (forceRefresh = false): Promise<SyncSummaryResponse> => {
    const today = getTodayKey();

    if (!forceRefresh) {
      if (memoryCache && memoryCache.date === today) {
        return memoryCache.response;
      }
      try {
        const raw = localStorage.getItem(SYNC_SUMMARY_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { date: string; response: SyncSummaryResponse };
          if (parsed?.date === today && parsed?.response?.success) {
            memoryCache = parsed;
            return parsed.response;
          }
        }
      } catch {
        // Ignore storage errors
      }
    }

    const response = await apiRequest<SyncSummaryResponse>("/sync/summary");
    if (response?.success) {
      memoryCache = { date: today, response };
      try {
        localStorage.setItem(SYNC_SUMMARY_CACHE_KEY, JSON.stringify(memoryCache));
      } catch {
        // Ignore storage quota errors
      }
    }
    return response;
  },

  triggerSync: async (
    key: SyncDatasetKey,
    payload?: TriggerSyncPayload
  ): Promise<TriggerSyncResponse> => {
    return apiRequest<TriggerSyncResponse>(`/sync/trigger/${key}`, {
      method: "POST",
      body: JSON.stringify(payload || {}),
    });
  },

  getActiveSyncs: async (): Promise<{ success: boolean; activeKeys: SyncDatasetKey[] }> => {
    return apiRequest<{ success: boolean; activeKeys: SyncDatasetKey[] }>("/sync/active");
  },

  getExternalCounts: async (
    keys?: ExternalCountDatasetKey[]
  ): Promise<{ success: boolean; data: ExternalCountResult[] }> => {
    const qs = keys && keys.length > 0 ? `?keys=${encodeURIComponent(keys.join(","))}` : "";
    return apiRequest<{ success: boolean; data: ExternalCountResult[] }>(
      `/sync/external-counts${qs}`
    );
  },

  startExternalCounts: async (
    keys?: ExternalCountDatasetKey[]
  ): Promise<{ success: boolean; data: ExternalCountJobState[] }> => {
    return apiRequest<{ success: boolean; data: ExternalCountJobState[] }>(
      "/sync/external-counts/start",
      {
        method: "POST",
        body: JSON.stringify({ keys }),
      }
    );
  },

  getExternalCountsStatus: async (
    keys?: ExternalCountDatasetKey[]
  ): Promise<{ success: boolean; data: ExternalCountJobState[] }> => {
    const qs = keys && keys.length > 0 ? `?keys=${encodeURIComponent(keys.join(","))}` : "";
    return apiRequest<{ success: boolean; data: ExternalCountJobState[] }>(
      `/sync/external-counts/status${qs}`
    );
  },

  syncMissingExternal: async (
    key: ExternalCountDatasetKey,
    asyncMode = false
  ): Promise<SyncMissingResult> => {
    const qs = asyncMode ? "?async=true" : "";
    return apiRequest<SyncMissingResult>(`/sync/external-sync-missing/${key}${qs}`, {
      method: "POST",
    });
  },

  getPipeline: async (): Promise<PipelineSnapshotResponse> => {
    return apiRequest<PipelineSnapshotResponse>("/sync/pipeline");
  },

  getPipelineHealth: async (): Promise<PipelineHealthResponse> => {
    return apiRequest<PipelineHealthResponse>("/sync/pipeline/health");
  },

  getPipelineBranches: async (filters?: {
    syncKey?: string;
    scopeKey?: string;
    status?: string;
    limit?: number;
  }): Promise<{ success: boolean; count: number; data: PipelineBranchIssue[] }> => {
    const params = new URLSearchParams();
    if (filters?.syncKey) params.set("syncKey", filters.syncKey);
    if (filters?.scopeKey) params.set("scopeKey", filters.scopeKey);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    return apiRequest(`/sync/pipeline/branches${qs ? `?${qs}` : ""}`);
  },

  getPipelineHistory: async (filters?: {
    stageKey?: string;
    status?: string;
    triggerType?: string;
    limit?: number;
  }): Promise<{ success: boolean; count: number; data: PipelineRunHistoryItem[] }> => {
    const params = new URLSearchParams();
    if (filters?.stageKey) params.set("stageKey", filters.stageKey);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.triggerType) params.set("triggerType", filters.triggerType);
    if (filters?.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    return apiRequest(`/sync/pipeline/history${qs ? `?${qs}` : ""}`);
  },
};
