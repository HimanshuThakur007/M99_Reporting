import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { OTP_FORMAT_LOCAL_DATA } from "../data/otpFormatLocalData";
import { embedImageInCell } from "../utils/excelImageHelper";
import type {
  OtpFormatLocalRow,
  OtpFormatLocalSummary,
} from "../types/otpFormatLocal.types";

export function useOtpFormatLocal() {
  const [data, setData] = useState<OtpFormatLocalRow[]>(OTP_FORMAT_LOCAL_DATA);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [brandFilter, setBrandFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Dropdown options
  const departmentOptions = useMemo(() => {
    const deps = Array.from(
      new Set(data.map((d) => d.department).filter(Boolean))
    );
    return ["ALL", ...deps];
  }, [data]);

  const brandOptions = useMemo(() => {
    const brands = Array.from(new Set(data.map((d) => d.brand).filter(Boolean)));
    return ["ALL", ...brands];
  }, [data]);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((row) => {
      const matchesDept =
        departmentFilter === "ALL" ||
        row.department.toLowerCase() === departmentFilter.toLowerCase();

      const matchesBrand =
        brandFilter === "ALL" ||
        row.brand.toLowerCase() === brandFilter.toLowerCase();

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        String(row.sno).includes(query) ||
        row.barcode.toLowerCase().includes(query) ||
        row.itemDescription.toLowerCase().includes(query) ||
        row.brand.toLowerCase().includes(query) ||
        row.department.toLowerCase().includes(query) ||
        row.category.toLowerCase().includes(query) ||
        row.subCategory.toLowerCase().includes(query) ||
        row.remarks.toLowerCase().includes(query) ||
        row.orderStatus.toLowerCase().includes(query);

      return matchesDept && matchesBrand && matchesSearch;
    });
  }, [data, departmentFilter, brandFilter, searchQuery]);

  // Grand Totals & KPI Metrics
  const summaryTotals: OtpFormatLocalSummary = useMemo(() => {
    const totalSkus = filteredData.length;
    const totalClosingStk = filteredData.reduce(
      (sum, r) => sum + (Number(r.totalClosingStk) || 0),
      0
    );
    const totalClosingStkVal = filteredData.reduce(
      (sum, r) => sum + (Number(r.totalClosingStkVal) || 0),
      0
    );
    const totalAvailableStk = filteredData.reduce(
      (sum, r) => sum + (Number(r.totalAvailableStk) || 0),
      0
    );
    const totalAvailableStkVal = filteredData.reduce(
      (sum, r) => sum + (Number(r.totalAvailableStkVal) || 0),
      0
    );
    const totalL3mSaleVal = filteredData.reduce(
      (sum, r) => sum + (Number(r.l3mSaleVal) || 0),
      0
    );
    const totalM1OtbQty = filteredData.reduce(
      (sum, r) => sum + (Number(r.m1OtbQty) || 0),
      0
    );
    const totalM1OtbVal = filteredData.reduce(
      (sum, r) => sum + (Number(r.m1OtbVal) || 0),
      0
    );
    const totalQuarterOtbVal = filteredData.reduce(
      (sum, r) =>
        sum +
        (Number(r.m1OtbVal) || 0) +
        (Number(r.m2OtbVal) || 0) +
        (Number(r.m3OtbVal) || 0),
      0
    );

    const uniqueBrands = new Set(filteredData.map((r) => r.brand)).size;
    const uniqueDepartments = new Set(filteredData.map((r) => r.department))
      .size;

    return {
      totalSkus,
      totalClosingStk,
      totalClosingStkVal,
      totalAvailableStk,
      totalAvailableStkVal,
      totalL3mSaleVal,
      totalM1OtbQty,
      totalM1OtbVal,
      totalQuarterOtbVal,
      uniqueBrands,
      uniqueDepartments,
    };
  }, [filteredData]);

  // Pinned bottom row for Grand Total in AG Grid
  const pinnedBottomRowData = useMemo(() => {
    return [
      {
        sno: "" as any,
        barcode: "",
        itemImage: "",
        itemDescription: "TOTAL",
        uom: "",
        department: "",
        category: "",
        subCategory: "",
        mrp: null,
        purRate: null,
        season: "",
        brand: "",
        gstRate: "",
        marginPct: null,
        stockCoverDays: null,

        febSaleQty: filteredData.reduce((s, r) => s + (Number(r.febSaleQty) || 0), 0),
        febSaleVal: filteredData.reduce((s, r) => s + (Number(r.febSaleVal) || 0), 0),
        marSaleQty: filteredData.reduce((s, r) => s + (Number(r.marSaleQty) || 0), 0),
        marSaleVal: filteredData.reduce((s, r) => s + (Number(r.marSaleVal) || 0), 0),
        aprSaleQty: filteredData.reduce((s, r) => s + (Number(r.aprSaleQty) || 0), 0),
        aprSaleVal: filteredData.reduce((s, r) => s + (Number(r.aprSaleVal) || 0), 0),
        maySaleQty: filteredData.reduce((s, r) => s + (Number(r.maySaleQty) || 0), 0),
        maySaleVal: filteredData.reduce((s, r) => s + (Number(r.maySaleVal) || 0), 0),
        l3mSaleQty: filteredData.reduce((s, r) => s + (Number(r.l3mSaleQty) || 0), 0),
        l3mSaleVal: summaryTotals.totalL3mSaleVal,

        whClosingStk: filteredData.reduce((s, r) => s + (Number(r.whClosingStk) || 0), 0),
        storeClosingStk: filteredData.reduce((s, r) => s + (Number(r.storeClosingStk) || 0), 0),
        totalClosingStk: summaryTotals.totalClosingStk,
        totalClosingStkVal: summaryTotals.totalClosingStkVal,
        transitQty: filteredData.reduce((s, r) => s + (Number(r.transitQty) || 0), 0),
        totalAvailableStk: summaryTotals.totalAvailableStk,
        totalAvailableStkVal: summaryTotals.totalAvailableStkVal,
        dailyRos: null,
        daysOfCover: null,

        m1TargetSaleQty: filteredData.reduce((s, r) => s + (Number(r.m1TargetSaleQty) || 0), 0),
        m1TargetSaleVal: filteredData.reduce((s, r) => s + (Number(r.m1TargetSaleVal) || 0), 0),
        m1ReqClosingStk: filteredData.reduce((s, r) => s + (Number(r.m1ReqClosingStk) || 0), 0),
        m1PendingPoQty: filteredData.reduce((s, r) => s + (Number(r.m1PendingPoQty) || 0), 0),
        m1PendingPoVal: filteredData.reduce((s, r) => s + (Number(r.m1PendingPoVal) || 0), 0),
        m1OtbQty: summaryTotals.totalM1OtbQty,
        m1OtbVal: summaryTotals.totalM1OtbVal,

        m2TargetSaleQty: filteredData.reduce((s, r) => s + (Number(r.m2TargetSaleQty) || 0), 0),
        m2TargetSaleVal: filteredData.reduce((s, r) => s + (Number(r.m2TargetSaleVal) || 0), 0),
        m2ReqClosingStk: filteredData.reduce((s, r) => s + (Number(r.m2ReqClosingStk) || 0), 0),
        m2OtbQty: filteredData.reduce((s, r) => s + (Number(r.m2OtbQty) || 0), 0),
        m2OtbVal: filteredData.reduce((s, r) => s + (Number(r.m2OtbVal) || 0), 0),

        m3TargetSaleQty: filteredData.reduce((s, r) => s + (Number(r.m3TargetSaleQty) || 0), 0),
        m3TargetSaleVal: filteredData.reduce((s, r) => s + (Number(r.m3TargetSaleVal) || 0), 0),
        m3ReqClosingStk: filteredData.reduce((s, r) => s + (Number(r.m3ReqClosingStk) || 0), 0),
        m3OtbQty: filteredData.reduce((s, r) => s + (Number(r.m3OtbQty) || 0), 0),
        m3OtbVal: filteredData.reduce((s, r) => s + (Number(r.m3OtbVal) || 0), 0),

        remarks: "",
        action: "",
        orderStatus: "",
        isTotalRow: true,
      },
    ];
  }, [filteredData, summaryTotals]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...OTP_FORMAT_LOCAL_DATA]);
      setIsLoading(false);
    }, 400);
  }, []);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("OTB Format Local", {
        views: [{ showGridLines: true }],
      });

      // Section Header Color Fills matching the spreadsheet bands
      const darkNavyFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E3A8A" }, // Dark Navy
      };

      const blueFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF2B6CB0" }, // Mid Blue
      };

      const redFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFC53030" }, // Red
      };

      const greenFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF9AE6B4" }, // Soft Green
      };

      const yellowFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFEF08A" }, // Yellow
      };

      const peachFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFED7AA" }, // Peach / Orange
      };

      const brightGreenFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF22C55E" }, // Bright Green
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

      // Headers (Row 1)
      const headers = [
        "SR NO",
        "BARCODE",
        "IMAGE",
        "ITEM DESCRIPTION",
        "UOM",
        "DEPARTMENT",
        "CATEGORY",
        "SUB CATEGORY",
        "MRP",
        "PUR RATE",
        "SEASON",
        "BRAND",
        "GST %",
        "MARGIN %",
        "STOCK COVER DAYS",

        // Monthly Sales
        "FEB-25 SALE QTY",
        "FEB-25 SALE VAL",
        "MAR-25 SALE QTY",
        "MAR-25 SALE VAL",
        "APR-25 SALE QTY",
        "APR-25 SALE VAL",
        "MAY-25 SALE QTY",
        "MAY-25 SALE VAL",
        "L3M SALE QTY",
        "L3M SALE VAL",

        // Stock Position
        "WH CLS STK",
        "STR CLS STK",
        "TOTAL CLS STK",
        "TOTAL CLS STK VAL",
        "TRANSIT QTY",
        "TOTAL AVAIL STK",
        "TOTAL AVAIL STK VAL",
        "DAILY ROS",
        "DAYS OF COVER",

        // M1 OTB
        "M1 TARGET SALE QTY",
        "M1 TARGET SALE VAL",
        "M1 REQ CLS STK",
        "M1 PENDING PO QTY",
        "M1 PENDING PO VAL",
        "M1 OTB QTY",
        "M1 OTB VAL",

        // M2 OTB
        "M2 TARGET SALE QTY",
        "M2 TARGET SALE VAL",
        "M2 REQ CLS STK",
        "M2 OTB QTY",
        "M2 OTB VAL",

        // M3 OTB
        "M3 TARGET SALE QTY",
        "M3 TARGET SALE VAL",
        "M3 REQ CLS STK",
        "M3 OTB QTY",
        "M3 OTB VAL",

        // Decision
        "REMARKS",
        "ACTION",
        "ORDER STATUS",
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

        if (colNumber === 10) {
          // Pur Rate (Accent Orange)
          cell.fill = peachFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF7C2D12" } };
        } else if (colNumber <= 15) {
          // Item Specs (Dark Navy)
          cell.fill = darkNavyFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        } else if (colNumber >= 16 && colNumber <= 23) {
          // Monthly Sales (Blue)
          cell.fill = blueFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        } else if (colNumber === 24 || colNumber === 25 || colNumber === 38 || colNumber === 39) {
          // L3M & Pending PO (Red)
          cell.fill = redFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        } else if (colNumber >= 26 && colNumber <= 29) {
          // Closing Stock (Soft Green)
          cell.fill = greenFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF000000" } };
        } else if (colNumber === 30 || colNumber === 34) {
          // Transit & Days Cover (Yellow)
          cell.fill = yellowFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF000000" } };
        } else if (colNumber === 31 || colNumber === 32 || colNumber === 33) {
          // Total Available Stock & ROS (Blue)
          cell.fill = blueFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        } else if (colNumber >= 35 && colNumber <= 37) {
          // M1 Target & Req Cls (Blue)
          cell.fill = blueFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        } else if (colNumber === 40 || colNumber === 41) {
          // M1 OTB Qty & Values (Peach)
          cell.fill = peachFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF7C2D12" } };
        } else if (colNumber >= 42 && colNumber <= 44) {
          // M2 Target & Req Cls (Blue)
          cell.fill = blueFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        } else if (colNumber === 45 || colNumber === 46) {
          // M2 OTB Qty & Values (Peach)
          cell.fill = peachFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF7C2D12" } };
        } else if (colNumber >= 47 && colNumber <= 49) {
          // M3 Target & Req Cls (Blue)
          cell.fill = blueFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        } else if (colNumber === 50 || colNumber === 51) {
          // M3 OTB Qty & Values (Peach)
          cell.fill = peachFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF7C2D12" } };
        } else if (colNumber >= 52) {
          // Decision & Remarks (Green)
          cell.fill = brightGreenFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        } else {
          cell.fill = blueFill;
          cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
        }
      });

      // Data Rows
      for (let index = 0; index < filteredData.length; index++) {
        const row = filteredData[index];
        const dataRow = worksheet.addRow([
          index + 1,
          row.barcode,
          "", // Column 3: Image placeholder (embedded below)
          row.itemDescription,
          row.uom,
          row.department,
          row.category,
          row.subCategory,
          row.mrp ?? "",
          row.purRate ?? "",
          row.season,
          row.brand,
          row.gstRate,
          row.marginPct !== null ? `${row.marginPct}%` : "",
          row.stockCoverDays ?? "",

          // Sales
          row.febSaleQty ?? "",
          row.febSaleVal ?? "",
          row.marSaleQty ?? "",
          row.marSaleVal ?? "",
          row.aprSaleQty ?? "",
          row.aprSaleVal ?? "",
          row.maySaleQty ?? "",
          row.maySaleVal ?? "",
          row.l3mSaleQty ?? "",
          row.l3mSaleVal ?? "",

          // Stock
          row.whClosingStk ?? "",
          row.storeClosingStk ?? "",
          row.totalClosingStk ?? "",
          row.totalClosingStkVal ?? "",
          row.transitQty ?? "",
          row.totalAvailableStk ?? "",
          row.totalAvailableStkVal ?? "",
          row.dailyRos ?? "",
          row.daysOfCover ?? "",

          // M1
          row.m1TargetSaleQty ?? "",
          row.m1TargetSaleVal ?? "",
          row.m1ReqClosingStk ?? "",
          row.m1PendingPoQty ?? "",
          row.m1PendingPoVal ?? "",
          row.m1OtbQty ?? "",
          row.m1OtbVal ?? "",

          // M2
          row.m2TargetSaleQty ?? "",
          row.m2TargetSaleVal ?? "",
          row.m2ReqClosingStk ?? "",
          row.m2OtbQty ?? "",
          row.m2OtbVal ?? "",

          // M3
          row.m3TargetSaleQty ?? "",
          row.m3TargetSaleVal ?? "",
          row.m3ReqClosingStk ?? "",
          row.m3OtbQty ?? "",
          row.m3OtbVal ?? "",

          // Status
          row.remarks,
          row.action,
          row.orderStatus,
        ]);
        dataRow.height = 46;

        dataRow.eachCell((cell, colNumber) => {
          cell.font = { name: "Segoe UI", size: 9 };
          cell.border = thinBorder;

          // Special highlight for Pur Rate
          if (colNumber === 10) {
            cell.fill = peachFill;
            cell.font = { name: "Segoe UI", size: 9, bold: true, color: { argb: "FF7C2D12" } };
          }

          if (
            colNumber === 1 ||
            colNumber === 2 ||
            colNumber === 3 ||
            colNumber === 5 ||
            colNumber === 11 ||
            colNumber === 13 ||
            colNumber === 53 ||
            colNumber === 54
          ) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (
            (colNumber >= 9 && colNumber <= 10) ||
            (colNumber >= 14 && colNumber <= 51)
          ) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if (typeof cell.value === "number") {
              cell.numFmt = Number.isInteger(cell.value) ? "#,##0" : "#,##0.00";
            }
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });

        // Embed product image in Column 3 (0-based colIndex: 2)
        await embedImageInCell(workbook, worksheet, {
          colIndex: 2,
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
        "GRAND TOTAL",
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

        // Sales totals
        filteredData.reduce((s, r) => s + (Number(r.febSaleQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.febSaleVal) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.marSaleQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.marSaleVal) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.aprSaleQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.aprSaleVal) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.maySaleQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.maySaleVal) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.l3mSaleQty) || 0), 0),
        summaryTotals.totalL3mSaleVal,

        // Stock totals
        filteredData.reduce((s, r) => s + (Number(r.whClosingStk) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.storeClosingStk) || 0), 0),
        summaryTotals.totalClosingStk,
        summaryTotals.totalClosingStkVal,
        filteredData.reduce((s, r) => s + (Number(r.transitQty) || 0), 0),
        summaryTotals.totalAvailableStk,
        summaryTotals.totalAvailableStkVal,
        "",
        "",

        // M1
        filteredData.reduce((s, r) => s + (Number(r.m1TargetSaleQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m1TargetSaleVal) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m1ReqClosingStk) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m1PendingPoQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m1PendingPoVal) || 0), 0),
        summaryTotals.totalM1OtbQty,
        summaryTotals.totalM1OtbVal,

        // M2
        filteredData.reduce((s, r) => s + (Number(r.m2TargetSaleQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m2TargetSaleVal) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m2ReqClosingStk) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m2OtbQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m2OtbVal) || 0), 0),

        // M3
        filteredData.reduce((s, r) => s + (Number(r.m3TargetSaleQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m3TargetSaleVal) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m3ReqClosingStk) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m3OtbQty) || 0), 0),
        filteredData.reduce((s, r) => s + (Number(r.m3OtbVal) || 0), 0),

        "",
        "",
        "",
      ]);
      grandTotalRow.height = 28;

      grandTotalRow.eachCell((cell, colNumber) => {
        cell.font = { name: "Segoe UI", size: 9.5, bold: true };
        cell.border = totalBorder;

        if (colNumber === 4) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber >= 16 && colNumber <= 51) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          if (typeof cell.value === "number") {
            cell.numFmt = Number.isInteger(cell.value) ? "#,##0" : "#,##0.00";
          }
        } else {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
      });

      // Column widths tailored for clear presentation and image thumbnail
      worksheet.columns.forEach((column, index) => {
        const colIdx = index + 1;
        if (colIdx === 1) column.width = 8; // SR NO
        else if (colIdx === 2) column.width = 16; // BARCODE
        else if (colIdx === 3) column.width = 11; // IMAGE
        else if (colIdx === 4) column.width = 34; // ITEM DESCRIPTION
        else if (colIdx === 5) column.width = 8; // UOM
        else if (colIdx >= 6 && colIdx <= 8) column.width = 18; // DEPT, CAT, SUBCAT
        else if (colIdx === 9 || colIdx === 10) column.width = 12; // MRP, PUR RATE
        else if (colIdx === 11) column.width = 10; // SEASON
        else if (colIdx === 12) column.width = 18; // BRAND
        else if (colIdx >= 13 && colIdx <= 15) column.width = 13; // GST, MARGIN, STOCK COVER
        else if (colIdx >= 52) column.width = 18; // REMARKS, ACTION, STATUS
        else column.width = 15; // Numeric columns
      });

      // Save file
      const filterSummary = formatActiveFiltersSummary([
        { label: "Department", value: departmentFilter !== "ALL" ? departmentFilter : "" },
        { label: "Brand", value: brandFilter !== "ALL" ? brandFilter : "" },
        { label: "Search", value: searchQuery },
      ]);
      prependActiveFiltersRow(worksheet, filterSummary, worksheet.columnCount || 15);

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const today = new Date().toISOString().split("T")[0];
      saveAs(blob, `OTB FORMAT LOCAL_${today}.xlsx`);
    } catch (error) {
      console.error("Failed to export OTB Format Local report to Excel:", error);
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
    brandFilter,
    setBrandFilter,
    brandOptions,
    summaryTotals,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
