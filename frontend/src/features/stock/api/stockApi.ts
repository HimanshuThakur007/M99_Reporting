import { api } from "../../../services/api";

export interface StockFilterState {
  selectedBranches: any[];
  selectedCategories: any[];
  selectedSubCategories: any[];
  selectedDepartments: any[];
  startDate?: string | null;
  endDate?: string | null;
  skuId?: string;
  locationId?: number;
  monthYear?: string;
  itemSearch?: string;
  branchCode?: number | string | null;
}

export const buildQueryParams = (
  page: number,
  limit: number,
  filters: Partial<StockFilterState>
): URLSearchParams => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (filters.branchCode !== undefined && filters.branchCode !== null) {
    params.append("branchCode", String(filters.branchCode));
  } else if (filters.selectedBranches && filters.selectedBranches.length > 0) {
    filters.selectedBranches.forEach((b) => params.append("branchCode", String(b.value)));
  }

  if (filters.selectedCategories && filters.selectedCategories.length > 0) {
    filters.selectedCategories.forEach((c) => params.append("category", String(c.value)));
  }
  if (filters.selectedSubCategories && filters.selectedSubCategories.length > 0) {
    filters.selectedSubCategories.forEach((s) => params.append("subCategory", String(s.value)));
  }
  if (filters.selectedDepartments && filters.selectedDepartments.length > 0) {
    filters.selectedDepartments.forEach((d) => params.append("department", String(d.value)));
  }
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  if (filters.skuId) params.append("skuId", filters.skuId);
  if (filters.locationId) params.append("locationId", String(filters.locationId));
  if (filters.monthYear) params.append("monthYear", filters.monthYear);
  if (filters.itemSearch) params.append("itemSearch", filters.itemSearch);

  return params;
};

export const getDayWiseStoreSale = (monthYear: string) => {
  const params = new URLSearchParams({ monthYear });
  return api.get("/reports/day-wise-store-sale", params);
};

export const getBranchMaster = (page = 1, limit = 100, search?: string) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search && search.trim()) params.set("search", search.trim());
  return api.get("/reports/branch-master", params);
};

export const getSchemeReport = (page = 1, limit = 500, search?: string) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search && search.trim()) params.set("search", search.trim());
  return api.get("/reports/scheme-report", params);
};

export const getStockReports = (page: number, limit: number, filters: Partial<StockFilterState>) => {
  const params = buildQueryParams(page, limit, filters);
  return api.get("/stock", params);
};

export const getUploadProgress = (importId: string) => {
  return api.get(`/stock/upload-progress/${importId}`);
};

export const uploadStockFile = (
  endpoint: string,
  formData: FormData,
  onProgress: (percent: number) => void
) => {
  return api.upload(endpoint, formData, onProgress);
};

export const importLocalStock = (payload: { filePath: string; clearOld: boolean }) => {
  return api.post("/stock/import-local", payload);
};

export const getTargetAchievement = (monthYear: string, filters: Partial<StockFilterState>) => {
  const params = buildQueryParams(1, 1000, filters); // No pagination limit typically
  params.set("monthYear", monthYear);
  return api.get("/reports/target-achievement", params);
};

export const updateTargetConfig = (payload: any) => {
  return api.post("/reports/target-config", payload);
};

export const getMonthlySaleReport = (queryParams: URLSearchParams) => {
  return api.get("/stock/monthly-sale", queryParams);
};

export interface StoreTargetRecord {
  id: number;
  monthYear: string;
  periodName?: string | null;
  targetDays?: number | null;
  srNo?: number | null;
  branchCode: number;
  storeName: string;
  region?: string | null;
  target: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoreTargetSummary {
  totalTarget: number;
  totalStores: number;
  targetDays: number;
  periodName: string;
  avgTargetPerStore: number;
}

export interface StoreTargetsResponse {
  success: boolean;
  monthYear: string;
  summary: StoreTargetSummary;
  targets: StoreTargetRecord[];
  availableMonths: string[];
}

export const getStoreTargets = async (monthYear?: string, search?: string) => {
  const params = new URLSearchParams();
  if (monthYear) params.append("monthYear", monthYear);
  if (search) params.append("search", search);
  try {
    return await api.get<StoreTargetsResponse>("/reports/store-targets", params);
  } catch (err) {
    return await api.get<StoreTargetsResponse>("/stock/store-targets", params);
  }
};

export const saveStoreTarget = async (payload: {
  monthYear: string;
  periodName?: string;
  targetDays?: number;
  branchCode: number;
  storeName: string;
  region?: string;
  target: number;
  srNo?: number;
}) => {
  try {
    return await api.post<{ success: boolean; target: StoreTargetRecord }>("/reports/store-targets", payload);
  } catch (err) {
    return await api.post<{ success: boolean; target: StoreTargetRecord }>("/stock/store-targets", payload);
  }
};

export const deleteStoreTarget = async (id: number) => {
  try {
    return await api.delete<{ success: boolean; message: string }>(`/reports/store-targets/${id}`);
  } catch (err) {
    return await api.delete<{ success: boolean; message: string }>(`/stock/store-targets/${id}`);
  }
};

export const getStoreBranches = async () => {
  try {
    return await api.get<{
      success: boolean;
      branches: Array<{ branchCode: number; branchName: string; region: string }>;
    }>("/reports/store-targets/branches");
  } catch (err) {
    return await api.get<{
      success: boolean;
      branches: Array<{ branchCode: number; branchName: string; region: string }>;
    }>("/stock/store-targets/branches");
  }
};

export const uploadStoreTargets = async (
  formData: FormData,
  onProgress?: (percent: number) => void
) => {
  try {
    return await api.upload<{
      success: boolean;
      count: number;
      monthYear: string;
      periodName: string;
      targetDays: number;
      totalTarget: number;
      records: StoreTargetRecord[];
    }>("/reports/upload-store-targets", formData, onProgress);
  } catch (err) {
    return await api.upload<{
      success: boolean;
      count: number;
      monthYear: string;
      periodName: string;
      targetDays: number;
      totalTarget: number;
      records: StoreTargetRecord[];
    }>("/stock/upload-store-targets", formData, onProgress);
  }
};

