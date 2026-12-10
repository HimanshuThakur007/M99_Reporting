import { apiRequest, API_BASE_URL } from "../../../services/api";
import { getRouteHiddenColumns } from "../../../components/GridTable/columnVisibilityRegistry";

export interface MonthBenchmark {
  no: number;
  key: string;
  label: string;
  avgMargin: number;
  totalItems: number;
}

export interface ItemMarginRow {
  id: number;
  department: string;
  category: string;
  subCategory: string;
  gstCategory: string;
  launchMonth: string;
  status: string;
  impLocal: string;
  itemCode: string;
  itemDescription: string;
  vendorName: string;
  [key: string]: any;
}

export interface ItemMarginComparisonResponse {
  success: boolean;
  data: ItemMarginRow[];
  months: MonthBenchmark[];
  summary: {
    totalItems: number;
    activeCount: number;
    inactiveCount: number;
    tempActiveCount: number;
    localCount: number;
    importCount: number;
  };
  pagination: {
    page: number;
    limit: number;
    totalRows: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export interface ItemMarginComparisonFilterParams {
  search?: string;
  itemCode?: string;
  branches?: string;
  department?: string;
  category?: string;
  subCategory?: string;
  status?: string;
  impLocal?: string;
  vendorName?: string;
  startDate?: string;
  endDate?: string;
  finYear?: number;
  page?: number;
  limit?: number;
}

export async function fetchItemMarginComparisonApi(
  params: ItemMarginComparisonFilterParams
): Promise<ItemMarginComparisonResponse> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.itemCode) query.set("itemCode", params.itemCode);
  if (params.branches && params.branches !== "ALL") query.set("branches", params.branches);
  if (params.department && params.department !== "ALL") query.set("department", params.department);
  if (params.category && params.category !== "ALL") query.set("category", params.category);
  if (params.subCategory && params.subCategory !== "ALL") query.set("subCategory", params.subCategory);
  if (params.status && params.status !== "ALL") query.set("status", params.status);
  if (params.impLocal && params.impLocal !== "ALL") query.set("impLocal", params.impLocal);
  if (params.vendorName) query.set("vendorName", params.vendorName);
  if (params.startDate) query.set("startDate", params.startDate);
  if (params.endDate) query.set("endDate", params.endDate);
  if (params.finYear) query.set("finYear", String(params.finYear));
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));

  return apiRequest<ItemMarginComparisonResponse>(`/reports/item-margin-comparison?${query.toString()}`);
}

export async function fetchItemMarginComparisonFiltersApi(): Promise<{
  success: boolean;
  filters: {
    departments: string[];
    categories: string[];
    vendors: string[];
  };
}> {
  return apiRequest("/reports/item-margin-comparison/filters");
}

export function getItemMarginComparisonExportUrl(
  params: ItemMarginComparisonFilterParams
): string {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.itemCode) query.set("itemCode", params.itemCode);
  if (params.branches && params.branches !== "ALL") query.set("branches", params.branches);
  if (params.department && params.department !== "ALL") query.set("department", params.department);
  if (params.category && params.category !== "ALL") query.set("category", params.category);
  if (params.subCategory && params.subCategory !== "ALL") query.set("subCategory", params.subCategory);
  if (params.status && params.status !== "ALL") query.set("status", params.status);
  if (params.impLocal && params.impLocal !== "ALL") query.set("impLocal", params.impLocal);
  if (params.vendorName) query.set("vendorName", params.vendorName);
  if (params.startDate) query.set("startDate", params.startDate);
  if (params.endDate) query.set("endDate", params.endDate);
  if (params.finYear) query.set("finYear", String(params.finYear));

  const { fields, headers } = getRouteHiddenColumns();
  if (fields.size > 0) query.set("hiddenColumns", Array.from(fields).join(","));
  if (headers.size > 0) query.set("hiddenHeaders", Array.from(headers).join(","));

  return `${API_BASE_URL}/reports/item-margin-comparison/export-excel?${query.toString()}`;
}
