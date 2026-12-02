import { api } from "../../../services/api";
import { buildQueryParams, type StockFilterState } from "../../stock/api/stockApi";
import type {
  StoreTargetRecord,
  StoreTargetsResponse,
} from "../types/targetAchievement.types";

export const getDayWiseStoreSale = (
  query?:
    | string
    | {
        monthYear?: string;
        startDate?: string;
        endDate?: string;
        branches?: Array<string | number>;
        regions?: string[];
      }
) => {
  const params = new URLSearchParams();
  if (typeof query === "string") {
    if (query) params.append("monthYear", query);
  } else if (query) {
    if (query.monthYear) params.append("monthYear", query.monthYear);
    if (query.startDate) params.append("startDate", query.startDate);
    if (query.endDate) params.append("endDate", query.endDate);
    if (query.branches && query.branches.length > 0) {
      params.append("branches", query.branches.join(","));
    }
    if (query.regions && query.regions.length > 0) {
      params.append("regions", query.regions.join(","));
    }
  }
  return api.get("/reports/day-wise-store-sale", params);
};

export const syncDayWiseStoreSale = (payload: {
  monthYear?: string;
  finYear?: string;
}) => {
  return api.post<{
    success: boolean;
    message?: string;
    count: number;
    monthYear: string;
    source: string;
  }>("/reports/day-wise-store-sale/sync", payload);
};

export const getTargetAchievement = (monthYear: string, filters: Partial<StockFilterState>) => {
  const params = buildQueryParams(1, 1000, filters);
  params.set("monthYear", monthYear);
  return api.get("/reports/target-achievement", params);
};

export const updateTargetConfig = (payload: any) => {
  return api.post("/reports/target-config", payload);
};

export const syncStoreAchievements = async (payload: {
  monthYear?: string;
  startDate?: string;
  endDate?: string;
  finYear?: string;
}) => {
  try {
    return await api.post<{
      success: boolean;
      message: string;
      count: number;
      startDate?: string;
      endDate?: string;
      source?: string;
    }>("/reports/store-achievements/sync", payload);
  } catch (err) {
    return await api.post<{
      success: boolean;
      message: string;
      count: number;
      startDate?: string;
      endDate?: string;
      source?: string;
    }>("/stock/store-achievements/sync", payload);
  }
};

export const getStoreTargets = async (
  monthYear?: string,
  search?: string,
  startDate?: string,
  endDate?: string,
  finYear?: string,
  branches?: Array<string | number>,
  regions?: string[]
) => {
  const params = new URLSearchParams();
  if (monthYear) params.append("monthYear", monthYear);
  if (search) params.append("search", search);
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);
  if (finYear) params.append("finYear", finYear);
  if (branches && branches.length > 0) params.append("branches", branches.join(","));
  if (regions && regions.length > 0) params.append("regions", regions.join(","));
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
