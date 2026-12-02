import { useState, useEffect, useCallback } from "react";
import { useFilter } from "../../../context/FilterContext";

import { api } from "../../../services/api";

export interface DashboardSummary {
  totalOpeningStock: number;
  totalOpeningStockValue: number;
  totalSaleQty: number;
  totalSaleValue: number;
}

export interface BranchSales {
  branchCode: number;
  branchName: string;
  salesValue: number;
}

export interface CategorySales {
  category: string;
  salesValue: number;
}

export interface SalesTrend {
  statusDate: string;
  salesValue: number;
}

export interface DashboardData {
  summary: DashboardSummary;
  topBranches: BranchSales[];
  topCategories: CategorySales[];
  trend: SalesTrend[];
}

export const useDashboard = () => {
  const {
    selectedBranches,
    selectedCategories,
    selectedSubCategories,
    selectedDepartments,
    startDate,
    endDate,
  } = useFilter();

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Fetch dashboard data based on filters
  const fetchDashboardData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const params = new URLSearchParams();
      if (selectedBranches.length > 0) {
        selectedBranches.forEach((b) => params.append("branchCode", String(b.value)));
      }
      if (selectedCategories.length > 0) {
        selectedCategories.forEach((c) => params.append("category", String(c.value)));
      }
      if (selectedSubCategories.length > 0) {
        selectedSubCategories.forEach((s) => params.append("subCategory", String(s.value)));
      }
      if (selectedDepartments.length > 0) {
        selectedDepartments.forEach((d) => params.append("department", String(d.value)));
      }
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const json = await api.get("/reports/dashboard-summary", params);
      if (json.success && json.data) {
        setDashboardData(json.data);
      }
    } catch (err) {
      console.error("Error loading dashboard data:", err);
    } finally {
      setIsLoadingData(false);
    }
  }, [selectedBranches, selectedCategories, selectedSubCategories, selectedDepartments, startDate, endDate]);

  // Trigger refetch when filters change
  useEffect(() => {
    fetchDashboardData();
  }, [selectedBranches, selectedCategories, selectedSubCategories, selectedDepartments, startDate, endDate]);

  return {
    dashboardData,
    isLoadingData,
    fetchDashboardData,
  };
};
