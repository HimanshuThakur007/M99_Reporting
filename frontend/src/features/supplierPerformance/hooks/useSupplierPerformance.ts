import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import { formatActiveFiltersSummary } from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import type ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { api } from "../../../services/api";
import type {
  SupplierPerformanceRow,
  SupplierPerformanceSummary,
} from "../types/supplierPerformance.types";

interface SupplierPerformanceApiResponse {
  success: boolean;
  data: {
    fyStartYear: number;
    rows: SupplierPerformanceRow[];
    summary: SupplierPerformanceSummary;
  };
}

export function useSupplierPerformance() {
  const [searchQuery, setSearchQuery] = useState("");
  const [sourcingFilter, setSourcingFilter] = useState<"ALL" | "IMPORT" | "LOCAL">(
    "ALL"
  );
  const [viewMode, setViewMode] = useState<"aggrid" | "excel">("aggrid");

  const { data, isFetching, refetch } = useQuery({
    queryKey: ["supplier-performance"],
    queryFn: () => api.get<SupplierPerformanceApiResponse>("/reports/supplier-performance"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const rows: SupplierPerformanceRow[] = useMemo(
    () => data?.data?.rows || [],
    [data]
  );
  const isLoading = isFetching;

  // Filtered rows
  const filteredData = useMemo(() => {
    return rows.filter((row) => {
      // Sourcing filter
      if (
        sourcingFilter !== "ALL" &&
        row.importLocal.toUpperCase() !== sourcingFilter
      ) {
        return false;
      }

      // Search query (Vendor rank, supplier name, sourcing)
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const rankMatch = String(row.vendorRank).toLowerCase().includes(query);
        const nameMatch = row.supplierName.toLowerCase().includes(query);
        const typeMatch = row.importLocal.toLowerCase().includes(query);
        if (!rankMatch && !nameMatch && !typeMatch) {
          return false;
        }
      }

      return true;
    });
  }, [rows, sourcingFilter, searchQuery]);

  // Dynamically compute summary from filtered data (or use backend summary if unfiltered)
  const currentSummary: SupplierPerformanceSummary = useMemo(() => {
    if (filteredData.length === rows.length && data?.data?.summary) {
      return data.data.summary;
    }

    const aSku = filteredData.reduce((acc, r) => acc + r.activeSkuCount, 0);
    const iSku = filteredData.reduce((acc, r) => acc + r.inactiveSkuCount, 0);
    const oSku = filteredData.reduce((acc, r) => acc + r.otherStatusSkuCount, 0);
    const totSku = aSku + iSku + oSku;

    const aQty = filteredData.reduce((acc, r) => acc + r.activeSaleQty, 0);
    const iQty = filteredData.reduce((acc, r) => acc + r.inactiveSaleQty, 0);
    const oQty = filteredData.reduce((acc, r) => acc + r.otherStatusSaleQty, 0);
    const totQty = aQty + iQty + oQty;

    const aVal = filteredData.reduce((acc, r) => acc + r.activeSaleValue, 0);
    const iVal = filteredData.reduce((acc, r) => acc + r.inactiveSaleValue, 0);
    const oVal = filteredData.reduce((acc, r) => acc + r.otherStatusSaleValue, 0);
    const totVal = aVal + iVal + oVal;

    const impCount = filteredData.filter((r) => r.importLocal === "IMPORT").length;
    const locCount = filteredData.filter((r) => r.importLocal === "LOCAL").length;
    const impVal = filteredData
      .filter((r) => r.importLocal === "IMPORT")
      .reduce((acc, r) => acc + r.totalSaleValue, 0);
    const locVal = filteredData
      .filter((r) => r.importLocal === "LOCAL")
      .reduce((acc, r) => acc + r.totalSaleValue, 0);

    return {
      totalSuppliers: filteredData.length,
      activeSkuCount: aSku,
      inactiveSkuCount: iSku,
      otherStatusSkuCount: oSku,
      totalSkuCount: totSku,
      activeSaleQty: parseFloat(aQty.toFixed(2)),
      inactiveSaleQty: parseFloat(iQty.toFixed(2)),
      otherStatusSaleQty: parseFloat(oQty.toFixed(2)),
      totalSaleQty: parseFloat(totQty.toFixed(2)),
      activeSaleValue: parseFloat(aVal.toFixed(2)),
      inactiveSaleValue: parseFloat(iVal.toFixed(2)),
      otherStatusSaleValue: parseFloat(oVal.toFixed(2)),
      totalSaleValue: parseFloat(totVal.toFixed(2)),
      importSuppliersCount: impCount,
      localSuppliersCount: locCount,
      importSaleValue: parseFloat(impVal.toFixed(2)),
      localSaleValue: parseFloat(locVal.toFixed(2)),
    };
  }, [filteredData, rows.length]);

  // Pinned bottom row for AG Grid and Excel Table View (Always displayed at pinned bottom!)
  const pinnedBottomRowData: SupplierPerformanceRow[] = useMemo(() => {
    return [
      {
        vendorRank: "TOTAL",
        supplierName: `GRAND TOTAL (${filteredData.length} SUPPLIERS)`,
        importLocal: "",
        activeSkuCount: currentSummary.activeSkuCount,
        inactiveSkuCount: currentSummary.inactiveSkuCount,
        otherStatusSkuCount: currentSummary.otherStatusSkuCount,
        totalSkuCount: currentSummary.totalSkuCount,
        activeSaleQty: currentSummary.activeSaleQty,
        inactiveSaleQty: currentSummary.inactiveSaleQty,
        otherStatusSaleQty: currentSummary.otherStatusSaleQty,
        totalSaleQty: currentSummary.totalSaleQty,
        activeSaleValue: currentSummary.activeSaleValue,
        inactiveSaleValue: currentSummary.inactiveSaleValue,
        otherStatusSaleValue: currentSummary.otherStatusSaleValue,
        totalSaleValue: currentSummary.totalSaleValue,
      },
    ];
  }, [filteredData.length, currentSummary]);

  // Refresh handler
  const refreshData = useCallback(() => {
    void refetch();
  }, [refetch]);

  // Export to Excel matching the exact headers, styling and pinned bottom totals
  const exportToExcel = useCallback(async () => {
    const { default: ExcelJS } = await import("exceljs");

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Market99 Enterprise Reporting";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("Supplier Performance");

    // Title Row
    worksheet.mergeCells("A1:O1");
    const titleCell = worksheet.getCell("A1");
    const filterSummary = formatActiveFiltersSummary([
      { label: "Sourcing", value: sourcingFilter !== "ALL" ? sourcingFilter : "" },
      { label: "Search", value: searchQuery },
    ]);
    titleCell.value = `SUPPLIER PERFORMANCE REPORT (SKU STATUS & SALES VELOCITY)  |  ${filterSummary}`;
    titleCell.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FF1F4E78" } };
    titleCell.alignment = { vertical: "middle", horizontal: "left" };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE9EEF4" },
    };
    worksheet.getRow(1).height = 28;

    // Header Row 2
    const headers = [
      "Vendor Rank",
      "Supplier Name",
      "Import / Local",
      "Active SKU Count",
      "Inactive SKU Count",
      "Other Status SKU Count ( TEMP SEASONAL, ASSETS)",
      "Total SKU Count",
      "Active Sale Qty",
      "Inactive Sale Qty",
      "Other Status Sale Qty",
      "Total Sale Qty",
      "Active Sale Value (₹)",
      "Inactive Sale Value (₹)",
      "Other Status Sale Value (₹)",
      "Total Sale Value (₹)",
    ];

    const headerRow = worksheet.getRow(2);
    headerRow.values = headers;
    headerRow.height = 30;

    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: "thin", color: { argb: "FFD3D3D3" } },
      left: { style: "thin", color: { argb: "FFD3D3D3" } },
      bottom: { style: "thin", color: { argb: "FF808080" } },
      right: { style: "thin", color: { argb: "FFD3D3D3" } },
    };

    headerRow.eachCell((cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF000000" } };
      cell.alignment = { vertical: "middle", horizontal: colNumber <= 3 ? "left" : "right", wrapText: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF2F2F2" },
      };
      cell.border = thinBorder;
    });

    // Data Rows
    filteredData.forEach((row) => {
      const dataRow = worksheet.addRow([
        row.vendorRank,
        row.supplierName,
        row.importLocal,
        row.activeSkuCount,
        row.inactiveSkuCount,
        row.otherStatusSkuCount,
        row.totalSkuCount,
        row.activeSaleQty,
        row.inactiveSaleQty,
        row.otherStatusSaleQty,
        row.totalSaleQty,
        row.activeSaleValue,
        row.inactiveSaleValue,
        row.otherStatusSaleValue,
        row.totalSaleValue,
      ]);
      dataRow.height = 20;

      dataRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Calibri", size: 10 };
        cell.border = thinBorder;

        // Alignment & number formatting
        if (colNumber === 1) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else if (colNumber === 2) {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        } else if (colNumber === 3) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else if (colNumber >= 4 && colNumber <= 7) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
        } else if (colNumber >= 8 && colNumber <= 11) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0.00";
        } else if (colNumber >= 12 && colNumber <= 15) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "₹#,##0.00";
        }

        // Highlight Total Sale Value column with soft light blue as seen in screenshot
        if (colNumber === 15) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFDCEEF8" },
          };
          cell.font = { name: "Calibri", size: 10, bold: true };
        }
      });
    });

    // Pinned Bottom Grand Total Row
    const totalRow = pinnedBottomRowData[0];
    const totalRowExcel = worksheet.addRow([
      "TOTAL",
      totalRow.supplierName,
      "",
      totalRow.activeSkuCount,
      totalRow.inactiveSkuCount,
      totalRow.otherStatusSkuCount,
      totalRow.totalSkuCount,
      totalRow.activeSaleQty,
      totalRow.inactiveSaleQty,
      totalRow.otherStatusSaleQty,
      totalRow.totalSaleQty,
      totalRow.activeSaleValue,
      totalRow.inactiveSaleValue,
      totalRow.otherStatusSaleValue,
      totalRow.totalSaleValue,
    ]);
    totalRowExcel.height = 24;

    const doubleBottomBorder: Partial<ExcelJS.Borders> = {
      top: { style: "thin", color: { argb: "FF000000" } },
      left: { style: "thin", color: { argb: "FFD3D3D3" } },
      bottom: { style: "double", color: { argb: "FF000000" } },
      right: { style: "thin", color: { argb: "FFD3D3D3" } },
    };

    totalRowExcel.eachCell((cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10, bold: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF0F4F8" },
      };
      cell.border = doubleBottomBorder;

      if (colNumber === 1) cell.alignment = { vertical: "middle", horizontal: "center" };
      else if (colNumber === 2) cell.alignment = { vertical: "middle", horizontal: "left" };
      else if (colNumber >= 4 && colNumber <= 7) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0";
      } else if (colNumber >= 8 && colNumber <= 11) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.00";
      } else if (colNumber >= 12 && colNumber <= 15) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "₹#,##0.00";
      }

      if (colNumber === 15) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFBAE0F5" },
        };
      }
    });

    // Column Widths
    worksheet.columns = [
      { width: 12 }, // Vendor Rank
      { width: 44 }, // Supplier Name
      { width: 14 }, // Import / Local
      { width: 16 }, // Active SKU Count
      { width: 16 }, // Inactive SKU Count
      { width: 22 }, // Other Status SKU Count
      { width: 16 }, // Total SKU Count
      { width: 18 }, // Active Sale Qty
      { width: 18 }, // Inactive Sale Qty
      { width: 20 }, // Other Status Sale Qty
      { width: 18 }, // Total Sale Qty
      { width: 22 }, // Active Sale Value
      { width: 22 }, // Inactive Sale Value
      { width: 22 }, // Other Status Sale Value
      { width: 24 }, // Total Sale Value
    ];

    stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(
      blob,
      `Supplier_Performance_Report_${new Date().toISOString().split("T")[0]}.xlsx`
    );
  }, [filteredData, pinnedBottomRowData]);

  return {
    rows,
    filteredData,
    searchQuery,
    setSearchQuery,
    sourcingFilter,
    setSourcingFilter,
    summary: currentSummary,
    pinnedBottomRowData,
    viewMode,
    setViewMode,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
