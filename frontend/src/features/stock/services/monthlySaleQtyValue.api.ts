import { api, API_BASE_URL } from "../../../services/api";
import { getRouteHiddenColumns } from "../../../components/GridTable/columnVisibilityRegistry";

export interface MonthlySaleQtyValueFilterParams {
  monthYear?: string;
  branches?: (string | number)[];
  states?: string[];
  cities?: string[];
  departments?: string[];
  categories?: string[];
  subcategories?: string[];
  status?: string[];
  sourcing?: string[];
  itemCode?: string;
  page?: number;
  limit?: number;
}

export interface MonthlySaleQtyValueRow {
  sno: number | null;
  branchCode: number | null;
  branchName: string;
  itemCode: string;
  itemName: string;
  department: string;
  category: string;
  subCategory: string;
  brand: string;
  sourcing: string;
  status: string;
  saleQty: number;
  grossSaleValue: number;
  discountValue: number;
  netSaleInclCoupon: number;
  cogsValue: number;
  marginValueInclCoupon: number;
  marginPercent: number;
}

export interface MonthlySaleQtyValueApiResponse {
  success: boolean;
  data: {
    monthYear: string | null;
    finYearMonth: number | null;
    availableMonths: Array<{ monthYear: string; finYearMonth: number }>;
    page: number;
    limit: number;
    totalRecords: number;
    totalPages: number;
    hasMore: boolean;
    rows: MonthlySaleQtyValueRow[];
    pinnedBottomRow: MonthlySaleQtyValueRow | null;
    summary: {
      totalRecords: number;
      totalQty: number;
      totalGrossSale: number;
      totalDiscount: number;
      totalNetSale: number;
      totalCogs: number;
      totalMargin: number;
    };
  };
}

function buildSearchParams(params: MonthlySaleQtyValueFilterParams): URLSearchParams {
  const sp = new URLSearchParams();
  if (params.monthYear) sp.set("monthYear", params.monthYear);
  if (params.branches && params.branches.length > 0) sp.set("branches", params.branches.join(","));
  if (params.states && params.states.length > 0) sp.set("states", params.states.join(","));
  if (params.cities && params.cities.length > 0) sp.set("cities", params.cities.join(","));
  if (params.departments && params.departments.length > 0) sp.set("departments", params.departments.join(","));
  if (params.categories && params.categories.length > 0) sp.set("categories", params.categories.join(","));
  if (params.subcategories && params.subcategories.length > 0) sp.set("subcategories", params.subcategories.join(","));
  if (params.status && params.status.length > 0) sp.set("status", params.status.join(","));
  if (params.sourcing && params.sourcing.length > 0) sp.set("sourcing", params.sourcing.join(","));
  if (params.itemCode) sp.set("itemCode", params.itemCode);
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  return sp;
}

export async function fetchMonthlySaleQtyValue(
  params: MonthlySaleQtyValueFilterParams
): Promise<MonthlySaleQtyValueApiResponse> {
  const sp = buildSearchParams(params);
  return api.get(`/reports/monthly-sale-report?${sp.toString()}`);
}

export function getMonthlySaleQtyValueExportUrl(
  params: MonthlySaleQtyValueFilterParams
): string {
  const sp = buildSearchParams(params);
  const { fields: hiddenFields, headers: hiddenHeaders } = getRouteHiddenColumns();
  if (hiddenFields.size > 0) sp.set("hiddenColumns", Array.from(hiddenFields).join(","));
  if (hiddenHeaders.size > 0) sp.set("hiddenHeaders", Array.from(hiddenHeaders).join(","));
  return `${API_BASE_URL}/reports/monthly-sale-report/export-excel?${sp.toString()}`;
}
