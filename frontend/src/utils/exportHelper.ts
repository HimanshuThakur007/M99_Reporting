import { API_BASE_URL } from "../services/api";
import { getRouteHiddenColumns } from "../components/GridTable/columnVisibilityRegistry";

export const triggerExcelExport = (reportType: string, filters: any) => {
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
  
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  if (filters.itemSearch) params.append("itemSearch", filters.itemSearch);

  // Append any other primitive fields dynamically (like monthYear, reportSubType)
  Object.entries(filters).forEach(([key, val]) => {
    if (val !== undefined && val !== null && typeof val !== "object") {
      params.append(key, String(val));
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

  window.location.href = `${API_BASE_URL}/reports/export-excel?${params.toString()}`;
};
