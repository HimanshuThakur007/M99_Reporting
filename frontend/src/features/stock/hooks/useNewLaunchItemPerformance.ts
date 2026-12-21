import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { NEW_LAUNCH_ITEM_PERFORMANCE_DATA } from "../data/newLaunchItemPerformanceData";
import { embedImageInCell } from "../utils/excelImageHelper";
import type {
  NewLaunchItemPerformanceRow,
  NewLaunchItemSummary,
} from "../types/newLaunchItemPerformance.types";

export function useNewLaunchItemPerformance() {
  const [data, setData] = useState<NewLaunchItemPerformanceRow[]>(
    NEW_LAUNCH_ITEM_PERFORMANCE_DATA
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [companyFilter, setCompanyFilter] = useState<string>("ALL");
  const [impLocalFilter, setImpLocalFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Dropdown options
  const departmentOptions = useMemo(() => {
    const deps = Array.from(
      new Set(data.map((d) => d.department).filter(Boolean))
    );
    return ["ALL", ...deps];
  }, [data]);

  const companyOptions = useMemo(() => {
    const comps = Array.from(
      new Set(data.map((d) => d.companyName).filter(Boolean))
    );
    return ["ALL", ...comps];
  }, [data]);

  const impLocalOptions = useMemo(() => {
    const imps = Array.from(
      new Set(data.map((d) => d.impLocal).filter(Boolean))
    );
    return ["ALL", ...imps];
  }, [data]);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((row) => {
      const matchesDept =
        departmentFilter === "ALL" ||
        row.department.toLowerCase() === departmentFilter.toLowerCase();

      const matchesCompany =
        companyFilter === "ALL" ||
        row.companyName.toLowerCase() === companyFilter.toLowerCase();

      const matchesImp =
        impLocalFilter === "ALL" ||
        row.impLocal.toLowerCase() === impLocalFilter.toLowerCase();

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        String(row.sno).includes(query) ||
        row.barcode.toLowerCase().includes(query) ||
        row.itemDescription.toLowerCase().includes(query) ||
        row.companyName.toLowerCase().includes(query) ||
        row.department.toLowerCase().includes(query) ||
        row.category.toLowerCase().includes(query) ||
        row.subCategory.toLowerCase().includes(query) ||
        row.material.toLowerCase().includes(query) ||
        row.priceRange.toLowerCase().includes(query);

      return matchesDept && matchesCompany && matchesImp && matchesSearch;
    });
  }, [data, departmentFilter, companyFilter, impLocalFilter, searchQuery]);

  // Totals & KPI Metrics
  const summaryTotals: NewLaunchItemSummary = useMemo(() => {
    const totalItems = filteredData.length;
    const totalOrder = filteredData.reduce(
      (sum, row) => sum + (Number(row.totalOrder) || 0),
      0
    );
    const totalNetSaleQty = filteredData.reduce(
      (sum, row) => sum + (Number(row.netSaleQty) || 0),
      0
    );
    const totalNetSaleValue = filteredData.reduce(
      (sum, row) => sum + (Number(row.netSaleValue) || 0),
      0
    );
    const totalClosingStk = filteredData.reduce(
      (sum, row) => sum + (Number(row.totalClosingStk) || 0),
      0
    );
    const totalClosingStkValue = filteredData.reduce(
      (sum, row) => sum + (Number(row.totalClosingStkValue) || 0),
      0
    );

    const avgSellThruPct =
      totalOrder > 0 ? (totalNetSaleQty / totalOrder) * 100 : 0;

    const actualMargins = filteredData
      .map((r) => r.actualMargin)
      .filter((m): m is number => m !== null && m !== undefined);
    const avgActualMargin =
      actualMargins.length > 0
        ? actualMargins.reduce((sum, m) => sum + m, 0) / actualMargins.length
        : 0;

    const uniqueDepartments = new Set(filteredData.map((r) => r.department))
      .size;
    const uniqueCompanies = new Set(filteredData.map((r) => r.companyName)).size;

    return {
      totalItems,
      totalOrder,
      totalNetSaleQty,
      totalNetSaleValue,
      totalClosingStk,
      totalClosingStkValue,
      avgSellThruPct,
      avgActualMargin,
      uniqueDepartments,
      uniqueCompanies,
    };
  }, [filteredData]);

  // Pinned bottom row for Grand Total in AG Grid
  const pinnedBottomRowData = useMemo(() => {
    return [
      {
        sno: "" as any,
        itemImage: "",
        companyName: "",
        barcode: "",
        itemDescription: "TOTAL",
        department: "",
        category: "",
        subCategory: "",
        material: "",
        impLocal: "",
        launchedMonth: "",
        gstRate: "",
        basicRate: null,
        purRate: null,
        saleRate: null,
        mrp: null,
        marginPlanned: null,
        actualMargin: summaryTotals.avgActualMargin,
        priceRange: "",
        offer: "",
        totalOrder: summaryTotals.totalOrder,
        netSaleQty: summaryTotals.totalNetSaleQty,
        netSaleValue: summaryTotals.totalNetSaleValue,
        totalClosingStk: summaryTotals.totalClosingStk,
        totalClosingStkValue: summaryTotals.totalClosingStkValue,
        saleThruQtyPct: summaryTotals.avgSellThruPct,
        saleThruValuePct: summaryTotals.avgSellThruPct,
        firstGrnDate: "",
        firstSaleDate: "",
        whStkQty: null,
        strStkQty: null,
        daysTrading: null,
        isTotalRow: true,
      },
    ];
  }, [summaryTotals]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...NEW_LAUNCH_ITEM_PERFORMANCE_DATA]);
      setIsLoading(false);
    }, 400);
  }, []);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("New Launch Performance", {
        views: [{ showGridLines: true }],
      });

      // Section Header Color Fills matching the screenshot:
      const sageGreenFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFC8DFBA" }, // Soft Sage Green
      };

      const lightGrayFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE9ECEF" }, // Soft Gray
      };

      const yellowFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFF00" }, // Vibrant Yellow
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const totalBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "double", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const headers = [
        "S.NO.",
        "ITEM IMAGE",
        "COMPANY NAME",
        "BARCODE",
        "ITEM DESCRIPTION",
        "DEPARTMENT",
        "CATEGORY",
        "SUB CATEGORY",
        "MATERIAL",
        "IMP / LOCAL",
        "LAUNCHED MONTH",
        "GST%",
        "BASIC RATE",
        "PUR RATE",
        "SALE RATE",
        "MRP",
        "MARGIN Planned",
        "Actual MARGIN",
        "PRICE RANGE",
        "OFFER",
        "TOTAL ORDER",
        "NET SALE QTY",
        "NET SALE VALUE",
        "TOTAL CLOSING STK",
        "TOTAL CLOSING STK VALUE",
        "SALE THRU QTY%",
        "SALE THRU VALUE %",
        "FIRST GRN DATE (LAUNCHING DATE)",
        "FIRST SALE DATE",
        "WH STK QTY",
        "STR STK QTY",
        "DAYS TRADING",
      ];

      const headerRow = worksheet.addRow(headers);
      headerRow.height = 36;

      headerRow.eachCell((cell, colNumber) => {
        cell.border = thinBorder;
        cell.alignment = {
          vertical: "middle",
          horizontal: "center",
          wrapText: true,
        };

        // Header Styling groups:
        if (colNumber <= 8) {
          // Columns 1-8: Item Identity (Sage Green)
          cell.fill = sageGreenFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF000000" } };
        } else if (colNumber >= 9 && colNumber <= 16) {
          // Columns 9-16: Rates & Taxes (Light Gray)
          cell.fill = lightGrayFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF000000" } };
        } else if (colNumber >= 17 && colNumber <= 27) {
          // Columns 17-27: Margin & Sale Performance (Sage Green)
          cell.fill = sageGreenFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF000000" } };
        } else {
          // Columns 28-32: Launch Timeline & Stock (Yellow with Red bold text)
          cell.fill = yellowFill;
          const isRedText = colNumber >= 28 && colNumber <= 31;
          cell.font = {
            name: "Segoe UI",
            size: 9,
            bold: true,
            color: { argb: isRedText ? "FFC00000" : "FF000000" },
          };
        }
      });

      // Data Rows
      for (let index = 0; index < filteredData.length; index++) {
        const row = filteredData[index];
        const dataRow = worksheet.addRow([
          index + 1,
          "", // ITEM IMAGE placeholder (embedded below)
          row.companyName,
          row.barcode,
          row.itemDescription,
          row.department,
          row.category,
          row.subCategory,
          row.material,
          row.impLocal,
          row.launchedMonth,
          row.gstRate,
          row.basicRate ?? "",
          row.purRate ?? "",
          row.saleRate ?? "",
          row.mrp ?? "",
          row.marginPlanned !== null ? `${row.marginPlanned}%` : "",
          row.actualMargin !== null ? `${Math.round(row.actualMargin)}%` : "",
          row.priceRange,
          row.offer,
          row.totalOrder ?? "",
          row.netSaleQty ?? "",
          row.netSaleValue ?? "",
          row.totalClosingStk ?? "",
          row.totalClosingStkValue ?? "",
          row.saleThruQtyPct !== null ? `${row.saleThruQtyPct}%` : "",
          row.saleThruValuePct !== null ? `${row.saleThruValuePct}%` : "",
          row.firstGrnDate,
          row.firstSaleDate,
          row.whStkQty ?? "",
          row.strStkQty ?? "",
          row.daysTrading ?? "",
        ]);
        dataRow.height = 46;

        dataRow.eachCell((cell, colNumber) => {
          cell.font = { name: "Segoe UI", size: 9 };
          cell.border = thinBorder;

          if (
            colNumber === 1 ||
            colNumber === 2 ||
            colNumber === 4 ||
            colNumber === 10 ||
            colNumber === 11 ||
            colNumber === 12 ||
            colNumber === 17 ||
            colNumber === 18 ||
            colNumber === 26 ||
            colNumber === 27 ||
            colNumber === 28 ||
            colNumber === 29 ||
            colNumber === 32
          ) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (
            (colNumber >= 13 && colNumber <= 16) ||
            colNumber === 21 ||
            colNumber === 22 ||
            colNumber === 23 ||
            colNumber === 24 ||
            colNumber === 25 ||
            colNumber === 30 ||
            colNumber === 31
          ) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if (typeof cell.value === "number") {
              if (colNumber === 23 || colNumber === 25) {
                cell.numFmt = "#,##0.00";
              } else {
                cell.numFmt = "#,##0";
              }
            }
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });

        // Embed product image in Column 2 (0-based colIndex: 1)
        await embedImageInCell(workbook, worksheet, {
          colIndex: 1,
          rowIndex: dataRow.number - 1,
          imageUrl: row.itemImage,
          itemName: row.itemDescription,
          deptName: row.department,
          width: 42,
          height: 42,
        });
      }

      // Pinned Grand Total Row
      const grandTotalRow = worksheet.addRow([
        "",
        "",
        "",
        "",
        "TOTAL",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        `${Math.round(summaryTotals.avgActualMargin)}%`,
        "",
        "",
        summaryTotals.totalOrder,
        summaryTotals.totalNetSaleQty,
        summaryTotals.totalNetSaleValue,
        summaryTotals.totalClosingStk,
        summaryTotals.totalClosingStkValue,
        `${summaryTotals.avgSellThruPct.toFixed(1)}%`,
        `${summaryTotals.avgSellThruPct.toFixed(1)}%`,
        "",
        "",
        "",
        "",
        "",
      ]);
      grandTotalRow.height = 28;

      grandTotalRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Segoe UI", size: 9.5, bold: true };
        cell.border = totalBorder;

        if (colNumber === 5) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber === 21 || colNumber === 22 || colNumber === 24) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0";
        } else if (colNumber === 23 || colNumber === 25) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          cell.numFmt = "#,##0.00";
        } else {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
      });

      // Set Column Widths
      const colWidths = [
        7, 12, 20, 16, 28, 18, 20, 18, 14, 13, 14, 12, 12, 12, 12, 12, 14, 14, 15, 16, 14, 14, 16, 16, 18, 15, 15, 20, 16, 14, 14, 14,
      ];
      worksheet.columns.forEach((column, index) => {
        column.width = colWidths[index] || 15;
      });

      // Save file
      const filterSummary = formatActiveFiltersSummary([
        { label: "Department", value: departmentFilter !== "ALL" ? departmentFilter : "" },
        { label: "Company", value: companyFilter !== "ALL" ? companyFilter : "" },
        { label: "Imp/Local", value: impLocalFilter !== "ALL" ? impLocalFilter : "" },
        { label: "Search", value: searchQuery },
      ]);
      prependActiveFiltersRow(worksheet, filterSummary, worksheet.columnCount || 15);

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const today = new Date().toISOString().split("T")[0];
      saveAs(blob, `NEW LAUNCH ITEM REPORT SALE PERFORMENCE_${today}.xlsx`);
    } catch (error) {
      console.error("Failed to export New Launch Item Performance to Excel:", error);
    }
  }, [filteredData, summaryTotals]);

  return {
    data: filteredData,
    rawCount: data.length,
    searchQuery,
    setSearchQuery,
    departmentFilter,
    setDepartmentFilter,
    departmentOptions,
    companyFilter,
    setCompanyFilter,
    companyOptions,
    impLocalFilter,
    setImpLocalFilter,
    impLocalOptions,
    summaryTotals,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
