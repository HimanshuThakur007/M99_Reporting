import { api, API_BASE_URL } from "../../../services/api";
import { getRouteHiddenColumns } from "../../../components/GridTable/columnVisibilityRegistry";
import type {
  DayConfig,
  DayWiseStockSaleItem,
} from "../data/dayWiseStockSaleDummyData";

export interface DayWiseStockSaleFilterParams {
  branches?: (string | number)[];
  departments?: string[];
  categories?: string[];
  subcategories?: string[];
  vendors?: string[];
  status?: string[];
  sourcing?: string[];
  brands?: string[];
  search?: string;
  monthYear?: string;
  months?: string[];
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  isExport?: boolean;
}

export interface DayWiseStockSaleApiResponse {
  success: boolean;
  data: {
    days: DayConfig[];
    rows: DayWiseStockSaleItem[];
    pinnedBottomRow: any;
    summaryMetrics: {
      totalRecords: number;
      totalStores: number;
      totalSKUs: number;
      totalDays: number;
      totalSaleQty: number;
      totalClosingStock: number;
      currentPage: number;
      totalPages: number;
      hasMore: boolean;
      limit: number;
    };
  };
  message?: string;
}

function buildSearchParams(filters: DayWiseStockSaleFilterParams = {}): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.branches && filters.branches.length > 0) {
    filters.branches.forEach((b) => params.append("branches", String(b)));
  }
  if (filters.departments && filters.departments.length > 0) {
    filters.departments.forEach((d) => params.append("departments", d));
  }
  if (filters.categories && filters.categories.length > 0) {
    filters.categories.forEach((c) => params.append("categories", c));
  }
  if (filters.subcategories && filters.subcategories.length > 0) {
    filters.subcategories.forEach((s) => params.append("subcategories", s));
  }
  if (filters.vendors && filters.vendors.length > 0) {
    filters.vendors.forEach((v) => params.append("vendors", v));
  }
  if (filters.status && filters.status.length > 0) {
    filters.status.forEach((st) => params.append("status", st));
  }
  if (filters.sourcing && filters.sourcing.length > 0) {
    filters.sourcing.forEach((sc) => params.append("sourcing", sc));
  }
  if (filters.brands && filters.brands.length > 0) {
    filters.brands.forEach((br) => params.append("brands", br));
  }
  if (filters.monthYear) {
    params.append("monthYear", filters.monthYear);
  }
  if (filters.months && filters.months.length > 0) {
    filters.months.forEach((m) => params.append("months", m));
  }
  if (filters.search) {
    params.append("search", filters.search);
  }
  if (filters.startDate) {
    params.append("startDate", filters.startDate);
  }
  if (filters.endDate) {
    params.append("endDate", filters.endDate);
  }
  if (filters.page) {
    params.append("page", String(filters.page));
  }
  if (filters.limit) {
    params.append("limit", String(filters.limit));
  }
  if (filters.isExport) {
    params.append("isExport", "true");
  }

  return params;
}

export async function fetchDayWiseStockSaleReport(
  filters: DayWiseStockSaleFilterParams = {}
): Promise<DayWiseStockSaleApiResponse> {
  const params = buildSearchParams(filters);
  return api.get<DayWiseStockSaleApiResponse>("/reports/day-wise-stock-sale", params);
}

export function getDayWiseStockSaleExportUrl(
  filters: DayWiseStockSaleFilterParams = {}
): string {
  const params = buildSearchParams(filters);
  const { fields, headers } = getRouteHiddenColumns();
  if (fields.size > 0) params.set("hiddenColumns", Array.from(fields).join(","));
  if (headers.size > 0) params.set("hiddenHeaders", Array.from(headers).join(","));

  return `${API_BASE_URL}/reports/day-wise-stock-sale/export-excel?${params.toString()}`;
}

export interface StoreSummaryItem {
  sno: number;
  storeCode: number;
  storeName: string;
  totalItems: number;
  totalSaleQty: number;
  closingStock: number | null;
  [key: string]: any;
}

export interface StoresSummaryResponse {
  success: boolean;
  data: {
    days: DayConfig[];
    stores: StoreSummaryItem[];
    summaryMetrics: {
      totalStores: number;
      totalItems: number;
      totalSaleQty: number;
      totalClosingStock: number;
    };
  };
  message?: string;
}

export async function fetchDayWiseStockSaleStoresSummary(
  filters: DayWiseStockSaleFilterParams = {}
): Promise<StoresSummaryResponse> {
  const params = buildSearchParams(filters);
  return api.get<StoresSummaryResponse>("/reports/day-wise-stock-sale/stores-summary", params);
}
