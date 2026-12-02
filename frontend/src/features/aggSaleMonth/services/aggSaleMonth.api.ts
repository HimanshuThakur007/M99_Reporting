import { apiRequest, API_BASE_URL } from "../../../services/api";
import type {
  AggSaleMonthApiResponse,
  AggSaleMonthFilterState,
  AggSaleMonthDbStatus,
} from "../types/aggSaleMonth.types";

export async function fetchAggSaleMonthData(
  filters: Partial<AggSaleMonthFilterState>
): Promise<AggSaleMonthApiResponse> {
  const params = new URLSearchParams();

  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  if (filters.finYear) params.set("finYear", filters.finYear);
  if (filters.finMonthNo) params.set("finMonthNo", String(filters.finMonthNo));
  if (filters.storeCode) params.set("storeCode", String(filters.storeCode));
  if (filters.itemCode) params.set("itemCode", filters.itemCode);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  if (filters.source) params.set("source", filters.source);

  return apiRequest<AggSaleMonthApiResponse>(`/agg-sale-month?${params.toString()}`);
}

export async function syncAggSaleMonthApi(options: {
  finYear?: string;
  months?: number[];
  startDate?: string;
  endDate?: string;
  branchCode?: number;
}): Promise<{
  success: boolean;
  message: string;
  totalSyncedRows: number;
  totalDurationMs: number;
}> {
  return apiRequest("/agg-sale-month/sync", {
    method: "POST",
    body: JSON.stringify(options),
  });
}

export async function getAggSaleMonthStatusApi(): Promise<{
  success: boolean;
  status: AggSaleMonthDbStatus;
}> {
  return apiRequest("/agg-sale-month/status");
}

export function getAggSaleMonthExportUrl(
  filters: Partial<AggSaleMonthFilterState>
): string {
  const params = new URLSearchParams();

  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  if (filters.finYear) params.set("finYear", filters.finYear);
  if (filters.finMonthNo) params.set("finMonthNo", String(filters.finMonthNo));
  if (filters.storeCode) params.set("storeCode", String(filters.storeCode));
  if (filters.itemCode) params.set("itemCode", filters.itemCode);
  if (filters.source) params.set("source", filters.source);
  params.set("limit", "5000");

  return `${API_BASE_URL}/agg-sale-month/export?${params.toString()}`;
}
