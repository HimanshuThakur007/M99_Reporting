import { api } from "../../../services/api";
import type {
  DailyMarginRow,
  DailyMarginMonthConfig,
} from "../data/dailyMarginReportData";
import type { DailyMarginSummaryMetrics } from "../types/dailyMarginReport.types";

export interface DailyMarginFilterParams {
  branches?: (string | number)[];
  departments?: string[];
  categories?: string[];
  subcategories?: string[];
  vendors?: string[];
  search?: string;
  startDate?: string;
  endDate?: string;
  months?: string[];
  finYear?: number;
}

export interface DailyMarginApiResponse {
  success: boolean;
  data: {
    months: DailyMarginMonthConfig[];
    rows: DailyMarginRow[];
    summaryRow: DailyMarginRow;
    mtdLabelRow: DailyMarginRow;
    summaryMetrics?: DailyMarginSummaryMetrics;
  };
  message?: string;
}

export async function fetchDailyMarginReport(
  filters: DailyMarginFilterParams = {}
): Promise<DailyMarginApiResponse> {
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
  if (filters.finYear) {
    params.append("finYear", String(filters.finYear));
  }

  return api.get<DailyMarginApiResponse>("/reports/daily-margin", params);
}
