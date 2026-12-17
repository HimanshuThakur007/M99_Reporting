import { useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import { getStockReports } from "../api/stockApi";

export const useStockReports = (active: boolean) => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [rowData, setRowData] = useState<any[]>([]);

  const localFilters = useLocalReportFilters();
  const { applied } = localFilters;

  // Local Filters State
  const [filterSku, setFilterSku] = useState("");
  const [filterLocation, setFilterLocation] = useState("");
  const [appliedSku, setAppliedSku] = useState("");
  const [appliedLocation, setAppliedLocation] = useState("");

  // Reset page when applied filters change
  useEffect(() => {
    setPage(1);
  }, [applied]);

  // Query definition
  const { data, isFetching, refetch } = useQuery({
    queryKey: [
      "stockReports",
      limit,
      page,
      appliedSku,
      appliedLocation,
      applied,
    ],
    queryFn: async () => {
      const res = await getStockReports(page, limit, {
        skuId: appliedSku.trim() || undefined,
        locationId: appliedLocation.trim() ? Number(appliedLocation.trim()) : undefined,
        selectedBranches: applied.branches,
        selectedCategories: applied.categories,
        selectedSubCategories: [],
        selectedDepartments: applied.departments,
        startDate: applied.startDate,
        endDate: applied.endDate,
      });
      return res;
    },
    enabled: active,
    placeholderData: (prev) => prev,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Handle data updates and page appends
  useEffect(() => {
    if (data?.data) {
      if (page === 1) {
        setRowData(data.data);
      } else {
        setRowData((prev) => {
          const prevIds = new Set(prev.map((item) => item.id));
          const newItems = data.data.filter((item: any) => !prevIds.has(item.id));
          return [...prev, ...newItems];
        });
      }
    }
  }, [data, page]);

  const loadMore = useCallback(() => {
    const totalPages = data?.meta?.totalPages || 1;
    if (page < totalPages && !isFetching) {
      setPage((prev) => prev + 1);
    }
  }, [data, page, isFetching]);

  const handleClearFilters = useCallback(() => {
    setFilterSku("");
    setFilterLocation("");
    setAppliedSku("");
    setAppliedLocation("");
    setPage(1);
  }, []);

  const fetchStockData = useCallback((targetPage = 1) => {
    setPage(targetPage);
    refetch();
  }, [refetch]);

  const totalRecords = data?.meta?.total || 0;
  const totalPages = data?.meta?.totalPages || 1;
  const summaryData = data?.summary || {
    totalOpeningStock: 0,
    totalOpeningStockValue: 0,
    totalSaleQty: 0,
    totalSaleValue: 0,
    totalGit: 0,
    totalDo: 0,
    totalSti: 0,
    totalSiteQtys: 0,
    totalDoTransitQtys: 0,
    totalGitTransitQtys: 0,
    totalSaleQty7Days: 0,
    totalSaleVal7Days: 0,
    totalSaleQtyMtd: 0,
    totalSaleValMtd: 0,
    totalSaleQtyPd: 0,
    totalSaleValPd: 0,
    totalPendingPoQty: 0,
    totalBalNonBinStock: 0,
    totalBalBinStock: 0,
  };

  return {
    rowData,
    isLoadingGrid: isFetching,
    totalRecords,
    page,
    limit,
    setLimit,
    totalPages,
    filterSku,
    setFilterSku,
    filterLocation,
    setFilterLocation,
    filterStartDate: applied.startDate,
    filterEndDate: applied.endDate,
    fetchStockData,
    loadMore,
    handleClearFilters,
    summaryData,
    localFilters,
  };
};
