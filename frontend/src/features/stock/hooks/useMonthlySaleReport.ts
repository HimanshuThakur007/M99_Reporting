import { useState, useEffect, useCallback, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocalReportFilters } from "../../../hooks/useLocalReportFilters";
import { getMonthlySaleReport } from "../api/stockApi";

export interface MonthlySaleRow {
  id: number;
  Department?: string;
  Category?: string;
  Sub_category?: string;
  Oigin?: string;
  Branch_Code?: string;
  User_Code?: string;
  Item_Det_Code?: string;
  Fin_Year?: string;
  Month_Key?: string;
  Opening?: number;
  SaleQty?: number;
  SaleVal?: number;
}

export interface MonthlySaleSummary {
  totalOpening: number;
  totalSaleQty: number;
  totalSaleVal: number;
}

export const useMonthlySaleReport = (active: boolean) => {
  const [serverHeaders, setServerHeaders] = useState<string[]>([]);
  const [rowData, setRowData] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);

  const localFilters = useLocalReportFilters();
  const { applied } = localFilters;

  const [filterSku, setFilterSku] = useState("");
  const [appliedSku, setAppliedSku] = useState("");

  const rowDataRef = useRef<any[]>([]);
  const totalRecordsRef = useRef(0);

  useEffect(() => {
    rowDataRef.current = rowData;
  }, [rowData]);

  // Query definition
  const { data, isFetching, refetch } = useQuery({
    queryKey: [
      "monthlySaleReport",
      limit,
      page,
      appliedSku,
      applied,
    ],
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      queryParams.set("page", String(page));
      queryParams.set("limit", String(limit));

      if (appliedSku) queryParams.set("skuId", appliedSku);

      if (applied.branches.length > 0) {
        applied.branches.forEach((b) => queryParams.append("branchCode", String(b.value)));
      }
      if (applied.categories.length > 0) {
        applied.categories.forEach((c) => queryParams.append("category", String(c.value)));
      }
      if (applied.departments.length > 0) {
        applied.departments.forEach((d) => queryParams.append("department", String(d.value)));
      }

      if (applied.startDate) queryParams.set("startDate", applied.startDate);
      if (applied.endDate) queryParams.set("endDate", applied.endDate);

      if (page > 1) {
        queryParams.set("skipSummary", "true");
        if (totalRecordsRef.current > 0) {
          queryParams.set("totalCount", String(totalRecordsRef.current));
        }
        if (rowDataRef.current.length > 0) {
          const lastItem = rowDataRef.current[rowDataRef.current.length - 1];
          if (lastItem && lastItem.id) {
            queryParams.set("cursorId", String(lastItem.id));
          }
        }
      }

      return getMonthlySaleReport(queryParams);
    },
    enabled: active,
    placeholderData: (prev) => prev,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Handle page appends and headers
  useEffect(() => {
    if (data?.success) {
      setServerHeaders(data.headers || []);
      const newRows = data.data || [];

      if (page === 1) {
        setRowData(newRows);
      } else {
        setRowData((prev) => {
          const prevIds = new Set(prev.map((item) => item.id));
          const filteredNew = newRows.filter((item: any) => !prevIds.has(item.id));
          return [...prev, ...filteredNew];
        });
      }

      if (data.meta?.total !== undefined && data.meta.total > 0) {
        totalRecordsRef.current = data.meta.total;
      }
    }
  }, [data, page]);

  // Reset page and clear rowData when applied filters change
  useEffect(() => {
    setPage(1);
    totalRecordsRef.current = 0;
  }, [applied]);

  const loadMore = useCallback(() => {
    const totalPages = data?.meta?.totalPages || 1;
    if (page < totalPages && !isFetching) {
      setPage((prev) => prev + 1);
    }
  }, [data, page, isFetching]);

  const handleApplyFilter = useCallback(() => {
    setAppliedSku(filterSku.trim());
    setPage(1);
    totalRecordsRef.current = 0;
  }, [filterSku]);

  const handleResetFilter = useCallback(() => {
    setFilterSku("");
    setAppliedSku("");
    setPage(1);
    totalRecordsRef.current = 0;
  }, []);

  const handleLimitChange = useCallback((newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
    totalRecordsRef.current = 0;
  }, []);

  const fetchMonthlySaleData = useCallback((targetPage = 1) => {
    setPage(targetPage);
    refetch();
  }, [refetch]);

  const totalRecords = data?.meta?.total || 0;
  const totalPages = data?.meta?.totalPages || 1;
  const summaryData = {
    totalOpening: Number(data?.summary?.totalOpening || 0),
    totalSaleQty: Number(data?.summary?.totalSaleQty || 0),
    totalSaleVal: Number(data?.summary?.totalSaleVal || 0),
  };

  return {
    serverHeaders,
    rowData,
    isLoadingGrid: isFetching,
    totalRecords,
    page,
    limit,
    totalPages,
    summaryData,
    filterSku,
    setFilterSku,
    handleApplyFilter,
    handleResetFilter,
    handleLimitChange,
    loadMore,
    fetchMonthlySaleData,
    localFilters,
  };
};
