import { apiRequest } from "../../../services/api";

export type SyncDatasetKey =
  | "branches"
  | "items"
  | "stock"
  | "store_achievements"
  | "day_wise_store_sales"
  | "agg_sale_month"
  | "agg_sale_day"
  | "closing_stock"
  | "warehouse_inventory";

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
};
