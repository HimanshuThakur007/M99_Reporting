import { API_BASE_URL, getStoredAuthToken } from "../../../services/api";
import { getRouteHiddenColumns } from "../../../components/GridTable/columnVisibilityRegistry";
import type { OptionType } from "../../../context/FilterContext";

export interface PriceRangeFilterValues {
  startDate: string;
  endDate: string;
  departments: OptionType[];
  categories: OptionType[];
  subcategories: OptionType[];
  priceRanges: OptionType[];
  sourcing: OptionType[];
}

export function buildPriceRangeFilterParams(
  filters: PriceRangeFilterValues,
): Record<string, string> {
  const queryParams: Record<string, string> = {};
  if (filters.startDate) queryParams.startDate = filters.startDate;
  if (filters.endDate) queryParams.endDate = filters.endDate;
  if (filters.departments.length > 0) {
    queryParams.departments = filters.departments.map((o) => String(o.value)).join(",");
  }
  if (filters.categories.length > 0) {
    queryParams.categories = filters.categories.map((o) => String(o.value)).join(",");
  }
  if (filters.subcategories.length > 0) {
    queryParams.subcategories = filters.subcategories.map((o) => String(o.value)).join(",");
  }
  if (filters.priceRanges.length > 0) {
    queryParams.priceRanges = filters.priceRanges.map((o) => String(o.value)).join(",");
  }
  if (filters.sourcing.length > 0) {
    queryParams.sourcing = filters.sourcing.map((o) => String(o.value)).join(",");
  }
  return queryParams;
}

/**
 * Downloads the full filtered Excel export from the backend streaming endpoint.
 */
export async function downloadPriceRangeExcel(
  endpointPath: string,
  filePrefix: string,
  filters: PriceRangeFilterValues,
): Promise<void> {
  const params = new URLSearchParams(buildPriceRangeFilterParams(filters));
  const { headers: hiddenHeaders } = getRouteHiddenColumns();
  if (hiddenHeaders.size > 0) {
    params.set("hiddenColumns", Array.from(hiddenHeaders).join(","));
  }

  const token = getStoredAuthToken();
  const queryStr = params.toString();
  const url = `${API_BASE_URL}${endpointPath}${queryStr ? `?${queryStr}` : ""}`;
  const response = await fetch(url, {
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (!response.ok) {
    throw new Error(`Export failed with status ${response.status}`);
  }

  const blob = await response.blob();
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = `${filePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(blobUrl);
}
