import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useCallback, useEffect, useMemo } from "react";
import { getBranchMaster } from "../api/stockApi";
import type { BranchMasterItem } from "../types/stock.types";
import { saveAs } from "file-saver";

export const useBranchMaster = (active = true) => {
  const [rowData, setRowData] = useState<BranchMasterItem[]>([]);
  const [totalRecords, setTotalRecords] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(100);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");

  const fetchBranchMaster = useCallback(
    async (currentPage = page, search = searchQuery) => {
      if (!active) return;
      setIsLoading(true);
      setErrorMessage("");
      try {
        const res = await getBranchMaster(currentPage, limit, search);
        if (res.success && Array.isArray(res.data)) {
          setRowData(res.data);
          setTotalRecords(res.totalRecords || res.data.length);
        } else {
          setRowData([]);
          setTotalRecords(0);
        }
      } catch (err: any) {
        setErrorMessage(err.message || "Failed to load Branch Master.");
        setRowData([]);
      } finally {
        setIsLoading(false);
      }
    },
    [active, limit, page, searchQuery]
  );

  useEffect(() => {
    if (active) {
      fetchBranchMaster(page, searchQuery);
    }
  }, [active, page, fetchBranchMaster]);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setPage(1);
    fetchBranchMaster(1, val);
  };

  const summaryMetrics = useMemo(() => {
    const total = totalRecords || rowData.length;
    const activeCount = rowData.filter(
      (b) => !b.userStatus || b.userStatus.toLowerCase() === "active"
    ).length;
    const uniqueCities = new Set(rowData.map((b) => b.city).filter(Boolean)).size;
    const uniqueStates = new Set(rowData.map((b) => b.state).filter(Boolean)).size;

    return {
      totalBranches: total,
      activeBranches: activeCount,
      uniqueCities,
      uniqueStates,
    };
  }, [rowData, totalRecords]);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Branch Master");

      worksheet.columns = [
        { header: "Branch Code", key: "branchCode", width: 14 },
        { header: "Branch Name", key: "branchName", width: 28 },
        { header: "Short Name", key: "shortName", width: 16 },
        { header: "City", key: "city", width: 16 },
        { header: "State", key: "state", width: 18 },
        { header: "PIN Code", key: "pinCode", width: 12 },
        { header: "Phone Number", key: "branchPhoneNumber", width: 18 },
        { header: "GST Number", key: "gstNumber", width: 20 },
        { header: "WH Store Code", key: "whStoreCode", width: 16 },
        { header: "Store Grade", key: "storeGrade", width: 14 },
        { header: "User Status", key: "userStatus", width: 14 },
        { header: "Address", key: "address", width: 35 },
      ];

      // Header row formatting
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

      rowData.forEach((item) => {
        worksheet.addRow({
          branchCode: item.branchCode,
          branchName: item.branchName || "-",
          shortName: item.shortName || "-",
          city: item.city || "-",
          state: item.state || "-",
          pinCode: item.pinCode || "-",
          branchPhoneNumber: item.branchPhoneNumber || "-",
          gstNumber: item.gstNumber || "-",
          whStoreCode: item.whStoreCode || "-",
          storeGrade: item.storeGrade || "-",
          userStatus: item.userStatus || "Active",
          address: item.address || "-",
        });
      });

      const filterSummary = formatActiveFiltersSummary([
        { label: "Search", value: searchQuery },
      ]);
      prependActiveFiltersRow(worksheet, filterSummary, 12);

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(blob, "Branch_Master.xlsx");
    } catch (err) {
      console.error("Export error:", err);
    }
  }, [rowData]);

  return {
    rowData,
    totalRecords,
    page,
    setPage,
    limit,
    setLimit,
    searchQuery,
    setSearchQuery: handleSearchChange,
    isLoading,
    errorMessage,
    summaryMetrics,
    fetchBranchMaster,
    exportToExcel,
  };
};
