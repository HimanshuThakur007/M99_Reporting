import { useState, useEffect, useCallback, useRef } from "react";
import type { ReportFilterValues } from "../../../components/filters/ReportFilterBar";
import { api } from "../../../services/api";

export interface DashboardSummary {
  totalClosingStock: number;
  totalClosingStockValue: number;
  totalClosingStockSp: number;
  totalSaleQty: number;
  totalGrossSale: number;
  totalDiscount: number;
  totalSaleValue: number;
  totalCogs: number;
  totalMarginValue: number;
  marginPct: number;
  activeStores: number;
  activeSkus: number;
  salesAsOfDate: string | null;
  stockAsOfDate: string | null;
}

export interface TargetSummary {
  monthYear: string | null;
  totalTarget: number;
  totalAchieved: number;
  achievementPct: number;
  storeCount: number;
}

export interface BranchSales {
  branchCode: number;
  branchName: string;
  saleQty: number;
  salesValue: number;
  marginValue: number;
  marginPct: number;
}

export interface CategorySales {
  category: string;
  salesValue: number;
  marginValue: number;
  marginPct: number;
}

export interface DepartmentSales {
  department: string;
  saleQty: number;
  salesValue: number;
  marginValue: number;
  marginPct: number;
}

export interface SourcingMixItem {
  sourcing: string;
  saleQty: number;
  salesValue: number;
  marginValue: number;
  marginPct: number;
}

export interface TopItemSale {
  itemCode: string;
  itemName: string;
  department: string;
  saleQty: number;
  salesValue: number;
  marginValue: number;
  marginPct: number;
}

export interface SalesTrend {
  statusDate: string;
  salesValue: number;
  marginValue: number;
  saleQty: number;
}

export interface DashboardData {
  summary: DashboardSummary;
  targetSummary: TargetSummary;
  topBranches: BranchSales[];
  topCategories: CategorySales[];
  topDepartments: DepartmentSales[];
  sourcingMix: SourcingMixItem[];
  topItems: TopItemSale[];
  trend: SalesTrend[];
}

export const useDashboard = (appliedFilters: ReportFilterValues) => {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const lastFetchedKeyRef = useRef<string>("");

  const fetchDashboardData = useCallback(async (forceOrEvent?: boolean | unknown) => {
    const force = forceOrEvent === true || (typeof forceOrEvent === "object" && forceOrEvent !== null);
    const params = new URLSearchParams();
    if (appliedFilters.branches.length > 0) {
      appliedFilters.branches.forEach((b) =>
        params.append("branchCode", String(b.value))
      );
    }
    if (appliedFilters.categories.length > 0) {
      appliedFilters.categories.forEach((c) =>
        params.append("category", String(c.value))
      );
    }
    if ((appliedFilters.subcategories?.length || 0) > 0) {
      appliedFilters.subcategories?.forEach((s) =>
        params.append("subCategory", String(s.value))
      );
    }
    if (appliedFilters.departments.length > 0) {
      appliedFilters.departments.forEach((d) =>
        params.append("department", String(d.value))
      );
    }
    if ((appliedFilters.sourcing?.length || 0) > 0) {
      appliedFilters.sourcing?.forEach((src) =>
        params.append("sourcing", String(src.value))
      );
    }
    if (appliedFilters.startDate) {
      params.append("startDate", appliedFilters.startDate);
    }
    if (appliedFilters.endDate) {
      params.append("endDate", appliedFilters.endDate);
    }

    const requestKey = params.toString();
    if (!force && requestKey === lastFetchedKeyRef.current) {
      return;
    }

    setIsLoadingData(true);
    try {
      const json = await api.get("/reports/dashboard-summary", params);
      if (json.success && json.data) {
        lastFetchedKeyRef.current = requestKey;
        setDashboardData(json.data);
      }
    } catch (err) {
      console.error("Error loading dashboard data:", err);
    } finally {
      setIsLoadingData(false);
    }
  }, [appliedFilters]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  return {
    dashboardData,
    isLoadingData,
    fetchDashboardData,
  };
};
