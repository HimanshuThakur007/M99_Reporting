import { api, API_BASE_URL } from "../../../services/api";
import { getRouteHiddenColumns } from "../../../components/GridTable/columnVisibilityRegistry";
import type { DcsiMonth, MonthlyDcsiAsonRow } from "../data/monthlyDcsiAsonData";

export interface MonthlyDcsiAsonFilterParams {
  branches?: (string | number)[];
  states?: string[];
  cities?: string[];
  departments?: string[];
  categories?: string[];
  subcategories?: string[];
  sourcing?: string[];
  months?: string[];
  search?: string;
  page?: number;
  limit?: number;
}

export interface MonthlyDcsiAsonApiResponse {
  success: boolean;
  data: {
    rows: MonthlyDcsiAsonRow[];
    allRowsCount: number;
    grandTotal: MonthlyDcsiAsonRow | null;
    summaryMetrics: {
      totalRecords: number;
      totalSaleQty: number;
      totalSaleVal: number;
      currentPage: number;
      totalPages: number;
      hasMore: boolean;
      limit: number;
      months?: DcsiMonth[];
      selectedMonths?: DcsiMonth[];
    };
  };
}

function buildSearchParams(filters: MonthlyDcsiAsonFilterParams = {}): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.branches?.length) filters.branches.forEach((b) => params.append("branches", String(b)));
  if (filters.states?.length) filters.states.forEach((s) => params.append("states", s));
  if (filters.cities?.length) filters.cities.forEach((c) => params.append("cities", c));
  if (filters.departments?.length) filters.departments.forEach((d) => params.append("departments", d));
  if (filters.categories?.length) filters.categories.forEach((c) => params.append("categories", c));
  if (filters.subcategories?.length) filters.subcategories.forEach((s) => params.append("subcategories", s));
  if (filters.sourcing?.length) filters.sourcing.forEach((s) => params.append("sourcing", s));
  if (filters.months?.length) filters.months.forEach((m) => params.append("months", m));
  if (filters.search) params.append("search", filters.search);
  if (filters.page != null) params.append("page", String(filters.page));
  if (filters.limit != null) params.append("limit", String(filters.limit));
  return params;
}

export async function fetchMonthlyDcsiAson(
  filters: MonthlyDcsiAsonFilterParams = {}
): Promise<MonthlyDcsiAsonApiResponse> {
  const params = buildSearchParams(filters);
  return api.get<MonthlyDcsiAsonApiResponse>("/reports/monthly-dcsi-ason", params);
}

export function getMonthlyDcsiAsonExportUrl(
  filters: MonthlyDcsiAsonFilterParams & { format?: "xlsx" | "csv" } = {}
): string {
  const params = buildSearchParams(filters);
  if (filters.format) params.set("format", filters.format);
  const { fields, headers } = getRouteHiddenColumns();
  if (fields.size > 0) params.set("hiddenColumns", Array.from(fields).join(","));
  if (headers.size > 0) params.set("hiddenHeaders", Array.from(headers).join(","));

  return `${API_BASE_URL}/reports/monthly-dcsi-ason/export-excel?${params.toString()}`;
}
