import { API_BASE_URL, getStoredAuthToken } from "../services/api";
import { getRouteHiddenColumns } from "../components/GridTable/columnVisibilityRegistry";

export const triggerExcelExport = async (
  reportType: string,
  filters: any,
  defaultFileName?: string
): Promise<void> => {
  const params = new URLSearchParams({ reportType });

  if (filters.skuId) params.append("skuId", filters.skuId);
  if (filters.locationId) params.append("locationId", filters.locationId);
  
  if (filters.selectedBranches && filters.selectedBranches.length > 0) {
    filters.selectedBranches.forEach((b: any) => params.append("branchCode", String(b.value)));
  }
  if (filters.selectedCategories && filters.selectedCategories.length > 0) {
    filters.selectedCategories.forEach((c: any) => params.append("category", String(c.value)));
  }
  if (filters.selectedSubCategories && filters.selectedSubCategories.length > 0) {
    filters.selectedSubCategories.forEach((s: any) => params.append("subCategory", String(s.value)));
  }
  if (filters.selectedDepartments && filters.selectedDepartments.length > 0) {
    filters.selectedDepartments.forEach((d: any) => params.append("department", String(d.value)));
  }
  
  if (filters.startDate) params.set("startDate", String(filters.startDate));
  if (filters.endDate) params.set("endDate", String(filters.endDate));
  if (filters.itemSearch) params.set("itemSearch", String(filters.itemSearch));

  const handledKeys = new Set(["startDate", "endDate", "itemSearch", "skuId", "locationId"]);

  // Append any other primitive fields dynamically (like monthYear, reportSubType)
  Object.entries(filters).forEach(([key, val]) => {
    if (!handledKeys.has(key) && val !== undefined && val !== null && typeof val !== "object") {
      params.set(key, String(val));
    }
  });

  // Exclude hidden columns if any
  const { fields: hiddenFields, headers: hiddenHeaders } = getRouteHiddenColumns();
  if (hiddenFields.size > 0) {
    params.append("hiddenColumns", Array.from(hiddenFields).join(","));
  }
  if (hiddenHeaders.size > 0) {
    params.append("hiddenHeaders", Array.from(hiddenHeaders).join(","));
  }

  // Add cache buster timestamp to prevent browser cache
  params.append("_t", String(Date.now()));

  const url = `${API_BASE_URL}/reports/export-excel?${params.toString()}`;
  const token = getStoredAuthToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(url, { headers, credentials: "include" });
  if (!response.ok) {
    let errMsg = `Export failed with status ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson?.message) errMsg = errJson.message;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(errMsg);
  }

  let filename = defaultFileName || `${reportType}-${Date.now()}.xlsx`;
  const disposition = response.headers.get("Content-Disposition");
  if (disposition) {
    const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    if (match?.[1]) {
      filename = decodeURIComponent(match[1]);
    }
  }

  const blob = await response.blob();
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
};
