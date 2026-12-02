import { api } from "../../../services/api";
import type {
  DailyImportLocalSaleContRow,
  DailyImportLocalMonthConfig,
  MonthGrandTotal,
  DailyImportLocalSaleContMetrics,
} from "../types/dailyImportLocalSaleCont.types";

export interface DailyImportLocalSaleContFilterParams {
  branches?: (string | number)[];
  departments?: string[];
  categories?: string[];
  subcategories?: string[];
  startDate?: string;
  endDate?: string;
}

export interface DailyImportLocalSaleContApiResponse {
  success: boolean;
  data: {
    months: DailyImportLocalMonthConfig[];
    grandTotals: Record<string, MonthGrandTotal>;
    rows: DailyImportLocalSaleContRow[];
    pinnedBottomRow: DailyImportLocalSaleContRow;
    summaryMetrics: DailyImportLocalSaleContMetrics;
  };
  message?: string;
}

export async function fetchDailyImportLocalSaleContReport(
  filters: DailyImportLocalSaleContFilterParams = {}
): Promise<DailyImportLocalSaleContApiResponse> {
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
  if (filters.startDate) {
    params.append("startDate", filters.startDate);
  }
  if (filters.endDate) {
    params.append("endDate", filters.endDate);
  }

  return api.get<DailyImportLocalSaleContApiResponse>(
    "/reports/daily-import-local-sale-cont",
    params
  );
}
