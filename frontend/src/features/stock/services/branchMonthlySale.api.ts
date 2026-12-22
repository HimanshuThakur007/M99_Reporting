import { api, API_BASE_URL } from "../../../services/api";
import { getRouteHiddenColumns } from "../../../components/GridTable/columnVisibilityRegistry";

export interface BranchMonthlySaleFilterParams {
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
  search?: string;
  page?: number;
  limit?: number;
}

export interface AvailableSaleMonth {
  monthYear: string;
  finYearMonth: number;
}

export interface BranchMonthlySaleRow {
  sno: number | string;
  branchCode: number | string;
  branchName: string;
  shortName: string;
  state: string;
  city: string;
  storeGrade: string;
  uniqueItems: number;
  saleQty: number;
  grossSaleValue: number;
  discountValue: number;
  netSaleInclCoupon: number;
  cogsValue: number;
  marginValueInclCoupon: number;
  marginPercent: number;
}

export interface BranchItemMonthlySaleRow {
  sno: number | string;
  userCode: string;
  itemName: string;
  itemDesc: string;
  department: string;
  category: string;
  subCategory: string;
  brand: string;
  size: string;
  packing: string;
  supplierName: string;
  itemType: string;
  activeInactive: string;
  saleQty: number;
  grossSaleValue: number;
  discountValue: number;
  netSaleInclCoupon: number;
  cogsValue: number;
  marginValueInclCoupon: number;
  marginPercent: number;
}

export interface BranchMonthlySaleApiResponse {
  success: boolean;
  data: {
    monthYear: string | null;
    finYearMonth: number | null;
    availableMonths: AvailableSaleMonth[];
    rows: BranchMonthlySaleRow[];
    pinnedBottomRow: BranchMonthlySaleRow | null;
    summaryMetrics: {
      totalBranches: number;
      totalUniqueItems: number;
      totalQty: number;
      totalGrossSale: number;
      totalDiscount: number;
      totalNetSale: number;
      totalCogs: number;
      totalMargin: number;
    };
  };
}

export interface BranchItemMonthlySaleApiResponse {
  success: boolean;
  data: {
    monthYear: string | null;
    finYearMonth: number | null;
    availableMonths: AvailableSaleMonth[];
    branch: {
      branchCode: number;
      branchName: string;
      shortName: string;
      state: string;
      city: string;
      storeGrade: string;
    };
    rows: BranchItemMonthlySaleRow[];
    pinnedBottomRow: BranchItemMonthlySaleRow | null;
    summaryMetrics: {
      totalRecords: number;
      totalPages: number;
      hasMore: boolean;
      totalQty: number;
      totalGrossSale: number;
      totalDiscount: number;
      totalNetSale: number;
      totalCogs: number;
      totalMargin: number;
    };
  };
}

function buildSearchParams(params: BranchMonthlySaleFilterParams): URLSearchParams {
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
  if (params.search) sp.set("search", params.search);
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  return sp;
}

export async function fetchBranchWiseMonthlySale(
  params: BranchMonthlySaleFilterParams
): Promise<BranchMonthlySaleApiResponse> {
  const sp = buildSearchParams(params);
  return api.get(`/reports/branch-monthly-sale?${sp.toString()}`);
}

export async function fetchBranchItemWiseMonthlySale(
  branchCode: number,
  params: BranchMonthlySaleFilterParams
): Promise<BranchItemMonthlySaleApiResponse> {
  const sp = buildSearchParams(params);
  return api.get(`/reports/branch-monthly-sale/${branchCode}/items?${sp.toString()}`);
}

export function getBranchMonthlySaleExportUrl(
  params: BranchMonthlySaleFilterParams & { branchCode?: number }
): string {
  const sp = buildSearchParams(params);
  if (params.branchCode) sp.set("branchCode", String(params.branchCode));
  const { fields: hiddenFields, headers: hiddenHeaders } = getRouteHiddenColumns();
  if (hiddenFields.size > 0) sp.set("hiddenColumns", Array.from(hiddenFields).join(","));
  if (hiddenHeaders.size > 0) sp.set("hiddenHeaders", Array.from(hiddenHeaders).join(","));
  return `${API_BASE_URL}/reports/branch-monthly-sale/export-excel?${sp.toString()}`;
}
