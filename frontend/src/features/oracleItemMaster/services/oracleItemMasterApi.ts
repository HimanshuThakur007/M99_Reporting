import { API_BASE_URL, apiRequest, getStoredAuthToken } from "../../../services/api";
import type {
  OracleItemMasterColumnAccessConfig,
  OracleItemMasterFilters,
  OracleItemMasterResponse,
} from "../types/oracleItemMaster.types";

function buildQueryString(filters: Partial<OracleItemMasterFilters>): string {
  const params = new URLSearchParams();
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  if (filters.itemType) params.set("itemType", filters.itemType);
  if (filters.departments && filters.departments.length > 0) {
    params.set("departments", filters.departments.map((d) => String(d.value)).join(","));
  }
  if (filters.brands && filters.brands.length > 0) {
    params.set("brands", filters.brands.map((b) => String(b.value)).join(","));
  }
  if (filters.statuses && filters.statuses.length > 0) {
    params.set("statuses", filters.statuses.map((s) => String(s.value)).join(","));
  }
  if (filters.impLocals && filters.impLocals.length > 0) {
    params.set("impLocals", filters.impLocals.map((i) => String(i.value)).join(","));
  }
  return params.toString();
}

export function fetchOracleItemMaster(
  filters: OracleItemMasterFilters
): Promise<OracleItemMasterResponse> {
  const qs = buildQueryString(filters);
  return apiRequest<OracleItemMasterResponse>(`/oracle-item-master?${qs}`);
}

export function syncOracleItemMaster(): Promise<{
  success: boolean;
  message: string;
  totalSyncedRows: number;
  totalPages: number;
  durationMs: number;
  syncedAt: string;
}> {
  return apiRequest(`/oracle-item-master/sync`, {
    method: "POST",
  });
}

export async function downloadOracleItemMasterExcel(
  filters: Partial<OracleItemMasterFilters>
): Promise<void> {
  const qs = buildQueryString(filters);
  const url = `${API_BASE_URL}/oracle-item-master/export?${qs}`;
  const token = getStoredAuthToken();
  const res = await fetch(url, {
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new Error(`Export failed with HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const { saveAs } = await import("file-saver");
  saveAs(blob, `Oracle_Item_Master_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function fetchOracleItemMasterColumnAccess(): Promise<{
  success: boolean;
  allowedColumns: string[] | null;
  config?: OracleItemMasterColumnAccessConfig;
}> {
  return apiRequest("/oracle-item-master/column-access");
}

export function saveOracleItemMasterColumnAccess(
  role: string,
  allowedColumns: string[] | null
): Promise<{
  success: boolean;
  message: string;
  config: OracleItemMasterColumnAccessConfig;
}> {
  return apiRequest("/oracle-item-master/column-access", {
    method: "PUT",
    body: JSON.stringify({ role, allowedColumns }),
  });
}
