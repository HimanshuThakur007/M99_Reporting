import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useCallback, useEffect, useMemo } from "react";
import { getSchemeReport } from "../api/stockApi";
import type { SchemeReportItem } from "../types/stock.types";
import { saveAs } from "file-saver";

export const useSchemeReport = (active = true) => {
  const [rowData, setRowData] = useState<SchemeReportItem[]>([]);
  const [totalRecords, setTotalRecords] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(100);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [serverSummary, setServerSummary] = useState<{
    totalSchemes: number;
    activeSchemes: number;
    uniqueGroups: number;
    uniqueSchemeTypes: number;
  } | null>(null);

  const fetchSchemeReport = useCallback(
    async (currentPage = page, search = searchQuery) => {
      if (!active) return;
      setIsLoading(true);
      setErrorMessage("");
      try {
        const res = await getSchemeReport(currentPage, limit, search);
        if (res.success && Array.isArray(res.data)) {
          if (currentPage === 1) {
            setRowData(res.data);
          } else {
            setRowData((prev) => {
              const prevIds = new Set(prev.map((item) => item.id));
              const newItems = res.data.filter((item: SchemeReportItem) => !prevIds.has(item.id));
              return [...prev, ...newItems];
            });
          }
          setTotalRecords(res.totalRecords ?? res.data.length);
          setTotalPages(res.totalPages ?? 1);
          if (res.summary) {
            setServerSummary(res.summary);
          }
        } else if (currentPage === 1) {
          setRowData([]);
          setTotalRecords(0);
          setTotalPages(1);
          setServerSummary(null);
        }
      } catch (err: any) {
        setErrorMessage(err.message || "Failed to load Scheme Report.");
        if (currentPage === 1) {
          setRowData([]);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [active, limit, page, searchQuery]
  );

  useEffect(() => {
    if (active) {
      fetchSchemeReport(page, searchQuery);
    }
  }, [active, page, fetchSchemeReport]);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setPage(1);
    fetchSchemeReport(1, val);
  };

  const loadMore = useCallback(() => {
    if (page < totalPages && !isLoading) {
      setPage((prev) => prev + 1);
    }
  }, [page, totalPages, isLoading]);

  const summaryMetrics = useMemo(() => {
    if (serverSummary) {
      return serverSummary;
    }
    const total = totalRecords || rowData.length;
    const activeCount = rowData.filter(
      (s) => !s.regStatus || s.regStatus.toLowerCase() === "active"
    ).length;
    const uniqueGroups = new Set(rowData.map((s) => s.schmCampGrp).filter(Boolean)).size;
    const uniqueSchemeTypes = new Set(rowData.map((s) => s.schmType).filter(Boolean)).size;

    return {
      totalSchemes: total,
      activeSchemes: activeCount,
      uniqueGroups,
      uniqueSchemeTypes,
    };
  }, [rowData, totalRecords, serverSummary]);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      // Fetch all matching records for export if paginated
      let exportRows = rowData;
      if (totalRecords > rowData.length) {
        const fullRes = await getSchemeReport(1, Math.max(totalRecords, 5000), searchQuery);
        if (fullRes.success && Array.isArray(fullRes.data)) {
          exportRows = fullRes.data;
        }
      }

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Scheme Report");

      worksheet.columns = [
        { header: "Item Code", key: "itmCode", width: 18 },
        { header: "Scheme Type", key: "schmType", width: 14 },
        { header: "Campaign Group", key: "schmCampGrp", width: 20 },
        { header: "Group Name", key: "groupName", width: 34 },
        { header: "Campaign Name", key: "schmCampNm", width: 24 },
        { header: "Start Date", key: "startDate", width: 14 },
        { header: "Start Day", key: "startDay", width: 12 },
        { header: "End Date", key: "endDate", width: 14 },
        { header: "End Day", key: "endDay", width: 12 },
        { header: "Offer Type", key: "offerType", width: 12 },
        { header: "Branch Code", key: "branchCode", width: 14 },
        { header: "Status", key: "regStatus", width: 12 },
        { header: "Created On", key: "createdOn", width: 20 },
        { header: "Updated On", key: "updatedOn", width: 20 },
      ];

      const headerRow = worksheet.getRow(1);
      headerRow.height = 24;
      headerRow.eachCell((cell) => {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF1F4E78" },
        };
        cell.alignment = { vertical: "middle", horizontal: "center" };
      });

      exportRows.forEach((item) => {
        worksheet.addRow({
          itmCode: item.itmCode,
          schmType: item.schmType || "-",
          schmCampGrp: item.schmCampGrp || "-",
          groupName: item.groupName || "-",
          schmCampNm: item.schmCampNm || "-",
          startDate: item.startDate || "-",
          startDay: item.startDay || "-",
          endDate: item.endDate || "-",
          endDay: item.endDay || "-",
          offerType: item.offerType ?? "-",
          branchCode: item.branchCode ?? 0,
          regStatus: item.regStatus || "active",
          createdOn: item.createdOn || "-",
          updatedOn: item.updatedOn || "-",
        });
      });

      const filterSummary = formatActiveFiltersSummary([
        { label: "Search", value: searchQuery },
      ]);
      prependActiveFiltersRow(worksheet, filterSummary, 14);

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(blob, "SCHEME CAMPAIGN REPORT ITEM WISE.xlsx");
    } catch (err) {
      console.error("Export error:", err);
    }
  }, [rowData, totalRecords, searchQuery]);

  return {
    rowData,
    totalRecords,
    totalPages,
    page,
    setPage,
    limit,
    setLimit,
    searchQuery,
    setSearchQuery: handleSearchChange,
    isLoading,
    errorMessage,
    summaryMetrics,
    fetchSchemeReport,
    loadMore,
    exportToExcel,
  };
};
