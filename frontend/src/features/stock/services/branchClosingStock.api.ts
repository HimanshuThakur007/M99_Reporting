import { api, API_BASE_URL } from "../../../services/api";
import { getRouteHiddenColumns } from "../../../components/GridTable/columnVisibilityRegistry";

export interface BranchClosingStockFilterParams {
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

export interface AvailableClosingMonth {
  monthYear: string;
  reportDate: string;
  branchCount?: number;
}

export interface BranchClosingStockRow {
  sno: number | string;
  branchCode: number | string;
  branchName: string;
  shortName: string;
  state: string;
  city: string;
  storeGrade: string;
  uniqueItems: number;
  godownCount: number | string;
  csQty: number;
  csValBcp: number;
  csValSp: number;
}

export interface BranchItemClosingStockRow {
  sno: number | string;
  branchCode?: number;
  branchName?: string;
  userCode: string;
  itemDetCode?: number;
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
  godownName: string;
  itemBcp: number | string;
  itemSp: number | string;
  csQty: number;
  csValBcp: number;
  csValSp: number;
}

export interface BranchClosingStockApiResponse {
  success: boolean;
  data: {
    monthYear: string | null;
    reportDate: string | null;
    availableMonths: AvailableClosingMonth[];
    rows: BranchClosingStockRow[];
    pinnedBottomRow: BranchClosingStockRow | null;
    summaryMetrics: {
      totalBranches: number;
      totalUniqueItems: number;
      totalQty: number;
      totalValBcp: number;
      totalValSp: number;
    };
  };
}

export interface BranchItemClosingStockApiResponse {
  success: boolean;
  data: {
    monthYear: string | null;
    reportDate: string | null;
    availableMonths: AvailableClosingMonth[];
    branch: {
      branchCode: number;
      branchName: string;
      shortName: string;
      state: string;
      city: string;
      storeGrade: string;
    };
    rows: BranchItemClosingStockRow[];
    pinnedBottomRow: BranchItemClosingStockRow | null;
    summaryMetrics: {
      totalRecords: number;
      totalQty: number;
      totalValBcp: number;
      totalValSp: number;
      currentPage: number;
      totalPages: number;
      hasMore: boolean;
      limit: number;
    };
  };
}

function buildSearchParams(
  filters: BranchClosingStockFilterParams = {},
  extra?: { branchCode?: number }
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.monthYear) params.append("monthYear", filters.monthYear);
  if (extra?.branchCode != null) params.append("branchCode", String(extra.branchCode));
  if (filters.branches?.length) filters.branches.forEach((b) => params.append("branches", String(b)));
  if (filters.states?.length) filters.states.forEach((s) => params.append("states", s));
  if (filters.cities?.length) filters.cities.forEach((c) => params.append("cities", c));
  if (filters.departments?.length) filters.departments.forEach((d) => params.append("departments", d));
  if (filters.categories?.length) filters.categories.forEach((c) => params.append("categories", c));
  if (filters.subcategories?.length) filters.subcategories.forEach((s) => params.append("subcategories", s));
  if (filters.status?.length) filters.status.forEach((s) => params.append("status", s));
  if (filters.sourcing?.length) filters.sourcing.forEach((s) => params.append("sourcing", s));
  if (filters.itemCode) params.append("itemCode", filters.itemCode);
  if (filters.search) params.append("search", filters.search);
  if (filters.page != null) params.append("page", String(filters.page));
  if (filters.limit != null) params.append("limit", String(filters.limit));

  return params;
}

export async function fetchBranchWiseClosingStock(
  filters: BranchClosingStockFilterParams = {}
): Promise<BranchClosingStockApiResponse> {
  const params = buildSearchParams(filters);
  return api.get<BranchClosingStockApiResponse>("/reports/branch-closing-stock", params);
}

export async function fetchBranchItemWiseClosingStock(
  branchCode: number,
  filters: BranchClosingStockFilterParams = {}
): Promise<BranchItemClosingStockApiResponse> {
  const params = buildSearchParams(filters);
  return api.get<BranchItemClosingStockApiResponse>(
    `/reports/branch-closing-stock/${branchCode}/items`,
    params
  );
}

export function getBranchClosingStockExportUrl(
  filters: BranchClosingStockFilterParams = {},
  branchCode?: number
): string {
  const params = buildSearchParams(filters, branchCode != null ? { branchCode } : undefined);
  const { fields, headers } = getRouteHiddenColumns();
  if (fields.size > 0) params.set("hiddenColumns", Array.from(fields).join(","));
  if (headers.size > 0) params.set("hiddenHeaders", Array.from(headers).join(","));

  return `${API_BASE_URL}/reports/branch-closing-stock/export-excel?${params.toString()}`;
}

export type ClosingStockDimension = "department" | "subcategory" | "scheme";

export interface ClosingStockDimensionRow {
  sno: number | string;
  groupKey: string;
  groupName: string;
  category?: string;
  department?: string;
  schmType?: string;
  regStatus?: string;
  uniqueBranches: number | string;
  uniqueItems: number;
  csQty: number;
  csValBcp: number;
  csValSp: number;
}

export interface ClosingStockDimensionSummaryResponse {
  success: boolean;
  data: {
    monthYear: string | null;
    reportDate: string | null;
    availableMonths: AvailableClosingMonth[];
    rows: ClosingStockDimensionRow[];
    pinnedBottomRow: ClosingStockDimensionRow | null;
    summaryMetrics: {
      totalGroups: number;
      totalUniqueItems: number;
      totalQty: number;
      totalValBcp: number;
      totalValSp: number;
    };
  };
}

export interface ClosingStockDimensionItemsResponse {
  success: boolean;
  data: {
    monthYear: string | null;
    reportDate: string | null;
    availableMonths: AvailableClosingMonth[];
    groupKey: string;
    rows: (BranchItemClosingStockRow & { branchCount?: number })[];
    pinnedBottomRow: (BranchItemClosingStockRow & { branchCount?: number }) | null;
    summaryMetrics: {
      totalRecords: number;
      totalQty: number;
      totalValBcp: number;
      totalValSp: number;
      currentPage: number;
      totalPages: number;
      hasMore: boolean;
      limit: number;
    };
  };
}

export async function fetchClosingStockDimensionSummary(
  dimension: ClosingStockDimension,
  filters: BranchClosingStockFilterParams = {}
): Promise<ClosingStockDimensionSummaryResponse> {
  const params = buildSearchParams(filters);
  return api.get<ClosingStockDimensionSummaryResponse>(`/reports/closing-stock/${dimension}`, params);
}

export async function fetchClosingStockDimensionItems(
  dimension: ClosingStockDimension,
  groupKey: string,
  filters: BranchClosingStockFilterParams = {}
): Promise<ClosingStockDimensionItemsResponse> {
  const params = buildSearchParams(filters);
  params.append("groupKey", groupKey);
  return api.get<ClosingStockDimensionItemsResponse>(
    `/reports/closing-stock/${dimension}/items`,
    params
  );
}

export function getClosingStockDimensionExportUrl(
  dimension: ClosingStockDimension,
  filters: BranchClosingStockFilterParams = {},
  groupKey?: string
): string {
  const params = buildSearchParams(filters);
  if (groupKey) params.append("groupKey", groupKey);
  const { fields, headers } = getRouteHiddenColumns();
  if (fields.size > 0) params.set("hiddenColumns", Array.from(fields).join(","));
  if (headers.size > 0) params.set("hiddenHeaders", Array.from(headers).join(","));

  return `${API_BASE_URL}/reports/closing-stock/${dimension}/export-excel?${params.toString()}`;
}
