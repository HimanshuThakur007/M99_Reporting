import { api, API_BASE_URL } from "../../../services/api";
import { getRouteHiddenColumns } from "../../../components/GridTable/columnVisibilityRegistry";

export interface VendorSubcatSaleFilterParams {
  startDate?: string;
  endDate?: string;
  branches?: (string | number)[];
  departments?: string[];
  categories?: string[];
  subcategories?: string[];
  sourcing?: string[];
  page?: number;
  limit?: number;
}

export interface VendorSubcatSaleRow {
  sno: number | null;
  vendorName: string;
  department: string;
  subCategory: string;
  localQty: number;
  localSaleValue: number;
  localContPct: number;
  importQty: number;
  importSaleValue: number;
  importContPct: number;
  totalQty: number;
  totalSaleValue: number;
}

export interface VendorSubcatSaleApiResponse {
  success: boolean;
  data: {
    startDate: string;
    endDate: string;
    page: number;
    limit: number;
    totalRecords: number;
    totalPages: number;
    hasMore: boolean;
    rows: VendorSubcatSaleRow[];
    pinnedBottomRow: VendorSubcatSaleRow | null;
    summary: {
      totalRecords: number;
      vendorCount: number;
      subcatCount: number;
      localSaleTotal: number;
      importSaleTotal: number;
      grandSaleTotal: number;
    };
  };
}

function buildSearchParams(params: VendorSubcatSaleFilterParams): URLSearchParams {
  const sp = new URLSearchParams();
  if (params.startDate) sp.set("startDate", params.startDate);
  if (params.endDate) sp.set("endDate", params.endDate);
  if (params.branches && params.branches.length > 0) sp.set("branches", params.branches.join(","));
  if (params.departments && params.departments.length > 0) sp.set("departments", params.departments.join(","));
  if (params.categories && params.categories.length > 0) sp.set("categories", params.categories.join(","));
  if (params.subcategories && params.subcategories.length > 0) sp.set("subcategories", params.subcategories.join(","));
  if (params.sourcing && params.sourcing.length > 0) sp.set("sourcing", params.sourcing.join(","));
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  return sp;
}

export async function fetchVendorSubcatSale(
  params: VendorSubcatSaleFilterParams
): Promise<VendorSubcatSaleApiResponse> {
  const sp = buildSearchParams(params);
  return api.get(`/reports/sales/vendor-subcat-sale?${sp.toString()}`);
}

export function getVendorSubcatSaleExportUrl(
  params: VendorSubcatSaleFilterParams
): string {
  const sp = buildSearchParams(params);
  const { fields: hiddenFields, headers: hiddenHeaders } = getRouteHiddenColumns();
  if (hiddenFields.size > 0) sp.set("hiddenColumns", Array.from(hiddenFields).join(","));
  if (hiddenHeaders.size > 0) sp.set("hiddenHeaders", Array.from(hiddenHeaders).join(","));
  return `${API_BASE_URL}/reports/sales/vendor-subcat-sale/export-excel?${sp.toString()}`;
}
