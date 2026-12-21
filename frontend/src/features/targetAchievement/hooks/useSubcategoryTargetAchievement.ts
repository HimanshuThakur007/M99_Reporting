import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import {
  type SubcategoryTargetRow,
  type SubcategoryTargetTopSummary,
} from "../types/subcategoryTarget.types";
import {
  INITIAL_SUBCATEGORY_TARGET_DATA,
  INITIAL_SUBCATEGORY_TARGET_TOP_SUMMARY,
} from "../data/subcategoryTargetData";

export function useSubcategoryTargetAchievement() {
  const [data, setData] = useState<SubcategoryTargetRow[]>(
    INITIAL_SUBCATEGORY_TARGET_DATA
  );
  const [topSummary] = useState<SubcategoryTargetTopSummary>(
    INITIAL_SUBCATEGORY_TARGET_TOP_SUMMARY
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [buyerFilter, setBuyerFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);

  // Buyer options
  const buyerOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_SUBCATEGORY_TARGET_DATA.forEach((r) => {
      if (r.buyerName) set.add(r.buyerName);
    });
    return Array.from(set).sort();
  }, []);

  // Department options
  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    INITIAL_SUBCATEGORY_TARGET_DATA.forEach((r) => {
      if (r.department) set.add(r.department);
    });
    return Array.from(set).sort();
  }, []);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          item.buyerName.toLowerCase().includes(q) ||
          item.department.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.subCategory.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (buyerFilter !== "ALL" && item.buyerName !== buyerFilter) {
        return false;
      }

      if (departmentFilter !== "ALL" && item.department !== departmentFilter) {
        return false;
      }

      if (statusFilter !== "ALL") {
        if (statusFilter === "ACTIVE" && item.activeInactive !== "ACTIVE")
          return false;
        if (statusFilter === "INACTIVE" && item.activeInactive !== "INACTIVE")
          return false;
      }

      return true;
    });
  }, [data, searchQuery, buyerFilter, departmentFilter, statusFilter]);

  // Pinned Bottom Totals Row for AG Grid
  const pinnedBottomRowData = useMemo(() => {
    if (filteredData.length === 0) return [];

    let totalSku = 0;
    let totalJune = 0;
    let totalJuly = 0;
    let totalAug = 0;
    let totalSep = 0;
    let total2025 = 0;
    let totalTarget = 0;
    let totalAchieved = 0;
    let totalToBeAchieve = 0;
    let totalClosingStk = 0;

    filteredData.forEach((r) => {
      totalSku += r.noOfSku || 0;
      totalJune += r.juneSalesVal || 0;
      totalJuly += r.julySalesVal || 0;
      totalAug += r.augSalesVal || 0;
      totalSep += r.sepSalesVal || 0;
      total2025 += r.saleVal2025 || 0;
      totalTarget += r.target46Days || 0;
      totalAchieved += r.saleAchieved || 0;
      totalToBeAchieve += r.toBeAchieve || 0;
      totalClosingStk += r.closingStkValueSp || 0;
    });

    const avgAchPercent =
      totalTarget > 0 ? (totalAchieved / totalTarget) * 100 : null;
    const avgToBeAchPercent =
      totalTarget > 0 ? (totalToBeAchieve / totalTarget) * 100 : null;
    const avgGdPercent =
      total2025 > 0 ? ((totalAchieved - total2025) / total2025) * 100 : null;

    return [
      {
        id: "TOTAL_ROW",
        _isPinnedTotal: true,
        buyerName: "TOTAL",
        department: "",
        category: "",
        subCategory: `${filteredData.length} SUBCATEGORIES`,
        activeInactive: "",
        noOfSku: totalSku,
        juneSalesVal: totalJune,
        julySalesVal: totalJuly,
        augSalesVal: totalAug,
        sepSalesVal: totalSep,
        saleVal2025: total2025,
        target46Days: totalTarget,
        saleAchieved: totalAchieved,
        achievedPercent: avgAchPercent !== null ? Math.round(avgAchPercent) : null,
        toBeAchieve: totalToBeAchieve,
        toBeAchievePercent:
          avgToBeAchPercent !== null ? Math.round(avgToBeAchPercent) : null,
        gdPercent: avgGdPercent !== null ? Number(avgGdPercent.toFixed(2)) : null,
        closingStkValueSp: totalClosingStk,
      },
    ];
  }, [filteredData]);

  // Excel Export matching the exact layout and colors from user reference
  const exportToExcel = useCallback(
    async (customRows?: SubcategoryTargetRow[]) => {
      try {
        const rowsToExport = customRows || filteredData;

        // Calculate Totals for the Grand Total row
        let totalSku = 0;
        let totalJune = 0;
        let totalJuly = 0;
        let totalAug = 0;
        let totalSep = 0;
        let total2025 = 0;
        let totalTarget = 0;
        let totalAchieved = 0;
        let totalToBeAchieve = 0;
        let totalClosingStk = 0;

        rowsToExport.forEach((r) => {
          totalSku += r.noOfSku || 0;
          totalJune += r.juneSalesVal || 0;
          totalJuly += r.julySalesVal || 0;
          totalAug += r.augSalesVal || 0;
          totalSep += r.sepSalesVal || 0;
          total2025 += r.saleVal2025 || 0;
          totalTarget += r.target46Days || 0;
          totalAchieved += r.saleAchieved || 0;
          totalToBeAchieve += r.toBeAchieve || 0;
          totalClosingStk += r.closingStkValueSp || 0;
        });

        const avgAchPercent =
          totalTarget > 0 ? (totalAchieved / totalTarget) * 100 : 0;
        const avgToBeAchPercent =
          totalTarget > 0 ? (totalToBeAchieve / totalTarget) * 100 : 0;
        const avgGdPercent =
          total2025 > 0 ? ((totalAchieved - total2025) / total2025) * 100 : 0;

        const { default: ExcelJS } = await import("exceljs");


        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Antigravity ERP";
        workbook.created = new Date();

        const worksheet = workbook.addWorksheet(
          "TARGET VS ACHIEVEMENT",
          {
            views: [{ showGridLines: true }],
          }
        );

        const borderThin = {
          top: { style: "thin" as const, color: { argb: "FFBFBFBF" } },
          bottom: { style: "thin" as const, color: { argb: "FFBFBFBF" } },
          left: { style: "thin" as const, color: { argb: "FFBFBFBF" } },
          right: { style: "thin" as const, color: { argb: "FFBFBFBF" } },
        };

        const borderDoubleBottom = {
          top: { style: "thin" as const, color: { argb: "FF000000" } },
          bottom: { style: "double" as const, color: { argb: "FF000000" } },
          left: { style: "thin" as const, color: { argb: "FFBFBFBF" } },
          right: { style: "thin" as const, color: { argb: "FFBFBFBF" } },
        };

        // Initialize Rows 1, 2, 3 with blank cells and borders (18 columns A-R)
        for (let r = 1; r <= 3; r++) {
          worksheet.getRow(r).height = 22;
          for (let c = 1; c <= 18; c++) {
            const cell = worksheet.getRow(r).getCell(c);
            cell.border = borderThin;
            cell.font = { name: "Calibri", size: 9 };
          }
        }

        // ==========================================
        // ROW 1: Total Sale Value + NO. OF DAYS GONE
        // ==========================================
        worksheet.mergeCells("E1:F1");
        const cellE1 = worksheet.getCell("E1");
        cellE1.value = "Total Sale Value";
        cellE1.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF000000" } };
        cellE1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFED7D31" } };
        cellE1.alignment = { vertical: "middle", horizontal: "center" };

        const row1Sales = [
          { col: "G1", val: topSummary.totalSaleValue.june, fill: "FF92D050" },
          { col: "H1", val: topSummary.totalSaleValue.july, fill: "FF92D050" },
          { col: "I1", val: topSummary.totalSaleValue.aug, fill: "FF92D050" },
          { col: "J1", val: topSummary.totalSaleValue.sep, fill: "FF92D050" },
          { col: "K1", val: topSummary.totalSaleValue.saleVal2025, fill: "FF00B0F0" },
          { col: "L1", val: topSummary.totalSaleValue.target, fill: "FF00B050" },
        ];
        row1Sales.forEach((item) => {
          const c = worksheet.getCell(item.col);
          c.value = item.val;
          c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF000000" } };
          c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: item.fill } };
          c.alignment = { vertical: "middle", horizontal: "right" };
          c.numFmt = "#,##0";
        });

        worksheet.mergeCells("O1:P1");
        const cellO1 = worksheet.getCell("O1");
        cellO1.value = "NO. OF DAYS GONE";
        cellO1.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF000000" } };
        cellO1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
        cellO1.alignment = { vertical: "middle", horizontal: "center" };

        // ==========================================
        // ROW 2: Local- Sale Cont % + 40
        // ==========================================
        worksheet.mergeCells("E2:F2");
        const cellE2 = worksheet.getCell("E2");
        cellE2.value = "Local- Sale Cont %";
        cellE2.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF000000" } };
        cellE2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFED7D31" } };
        cellE2.alignment = { vertical: "middle", horizontal: "center" };

        const row2Conts = [
          { col: "G2", pct: topSummary.localSaleContPercent.june, fill: "FF404040" },
          { col: "H2", pct: topSummary.localSaleContPercent.july, fill: "FF404040" },
          { col: "I2", pct: topSummary.localSaleContPercent.aug, fill: "FF404040" },
          { col: "J2", pct: topSummary.localSaleContPercent.sep, fill: "FF404040" },
          { col: "K2", pct: topSummary.localSaleContPercent.saleVal2025, fill: "FFFF0000" },
          { col: "L2", pct: topSummary.localSaleContPercent.target, fill: "FF404040" },
        ];
        row2Conts.forEach((item) => {
          const c = worksheet.getCell(item.col);
          c.value = `${item.pct.toFixed(2)}%`;
          c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
          c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: item.fill } };
          c.alignment = { vertical: "middle", horizontal: "right" };
        });

        worksheet.mergeCells("O2:P2");
        const cellO2 = worksheet.getCell("O2");
        cellO2.value = topSummary.noOfDaysGone;
        cellO2.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF000000" } };
        cellO2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
        cellO2.alignment = { vertical: "middle", horizontal: "center" };

        // ==========================================
        // ROW 3: TARGET VS. ACHIEVEMENT OF LOCAL DEPARTMENT + Local Sale Value
        // ==========================================
        worksheet.mergeCells("A3:D3");
        const cellA3 = worksheet.getCell("A3");
        cellA3.value = "TARGET VS. ACHIEVEMENT OF LOCAL DEPARTMENT";
        cellA3.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF000000" } };
        cellA3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8CBAD" } };
        cellA3.alignment = { vertical: "middle", horizontal: "left" };

        worksheet.mergeCells("E3:F3");
        const cellE3 = worksheet.getCell("E3");
        cellE3.value = "Local Sale Value";
        cellE3.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF000000" } };
        cellE3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFED7D31" } };
        cellE3.alignment = { vertical: "middle", horizontal: "center" };

        const row3Values = [
          { col: "G3", val: topSummary.localSaleValue.june, numFmt: "#,##0" },
          { col: "H3", val: topSummary.localSaleValue.july, numFmt: "#,##0" },
          { col: "I3", val: topSummary.localSaleValue.aug, numFmt: "#,##0" },
          { col: "J3", val: topSummary.localSaleValue.sep, numFmt: "#,##0" },
          { col: "K3", val: topSummary.localSaleValue.saleVal2025, numFmt: "#,##0" },
          { col: "L3", val: topSummary.localSaleValue.target, numFmt: "#,##0" },
          { col: "M3", val: topSummary.localSaleValue.saleAchieved, numFmt: "#,##0" },
          { col: "N3", val: `${topSummary.localSaleValue.achievedPercent.toFixed(2)}%` },
          { col: "O3", val: topSummary.localSaleValue.toBeAchieve, numFmt: "#,##0" },
          { col: "P3", val: `${topSummary.localSaleValue.toBeAchievePercent.toFixed(2)}%` },
          { col: "Q3", val: `${topSummary.localSaleValue.gdPercent.toFixed(2)}%`, isRed: true },
          { col: "R3", val: topSummary.localSaleValue.closingStkValueSp, numFmt: "#,##0" },
        ];
        row3Values.forEach((item) => {
          const c = worksheet.getCell(item.col);
          c.value = item.val;
          c.font = {
            name: "Calibri",
            size: 10,
            bold: true,
            color: { argb: item.isRed ? "FFC00000" : "FF000000" },
          };
          c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4D6" } };
          c.alignment = { vertical: "middle", horizontal: "right" };
          if (item.numFmt) c.numFmt = item.numFmt;
        });

        // ==========================================
        // ROW 4: Table Column Headers (Directly below summary rows, NO blank gap)
        // ==========================================
        const headers = [
          "BUYER NAME",
          "DEPARTMENT",
          "CATEGORY",
          "SUB CATEGORY",
          "ACTIVE / INACTIVE",
          "NO OF SKU",
          "June-2026 Sales Val",
          "July-2026 Sales Val",
          "Aug-2026 Sales Val",
          "SEP-2026 Sales Val",
          "2025 (46 Days) Sale Val (12th Sep - 27th OCT.)",
          "(46 DAYS) TARGET (1st Oct - 15th Nov)",
          "Sale Achieved 09-11-2026",
          "Achieved (%)",
          "TO BE ACHIEVE",
          "TO BE ACHIEVE (%)",
          "G/D (%)",
          "CLOSING STK VALUE ON SP 09-11-2026",
        ];
        const headerRow = worksheet.addRow(headers);
        headerRow.height = 34;

        headerRow.eachCell((cell, colNumber) => {
          cell.border = borderThin;
          if (colNumber <= 4) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5B9BD5" } };
            cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF000000" } };
          } else if (colNumber <= 6) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFED7D31" } };
            cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF000000" } };
          } else if (colNumber <= 10) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E78" } };
            cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
          } else if (colNumber === 11) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
            cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFC00000" } };
          } else if (colNumber === 12) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC65911" } };
            cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
          } else if (colNumber === 17) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC00000" } };
            cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
          } else {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2E75B6" } };
            cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
          }
          cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
        });

        // ==========================================
        // DATA ROWS (Row 5 to N+4)
        // ==========================================
        rowsToExport.forEach((row) => {
          const dataRow = worksheet.addRow([
            row.buyerName,
            row.department,
            row.category,
            row.subCategory,
            row.activeInactive,
            row.noOfSku != null ? Number(row.noOfSku) : "",
            row.juneSalesVal != null ? Number(row.juneSalesVal) : "",
            row.julySalesVal != null ? Number(row.julySalesVal) : "",
            row.augSalesVal != null ? Number(row.augSalesVal) : "",
            row.sepSalesVal != null ? Number(row.sepSalesVal) : "",
            row.saleVal2025 != null ? Number(row.saleVal2025) : 0,
            row.target46Days != null ? Number(row.target46Days) : 0,
            row.saleAchieved != null ? Number(row.saleAchieved) : 0,
            row.achievedPercent != null ? `${row.achievedPercent}%` : "",
            row.toBeAchieve != null ? Number(row.toBeAchieve) : 0,
            row.toBeAchievePercent != null ? `${row.toBeAchievePercent}%` : "",
            row.gdPercent != null ? `${row.gdPercent}%` : "",
            row.closingStkValueSp != null ? Number(row.closingStkValueSp) : 0,
          ]);
          dataRow.height = 20;

          dataRow.eachCell((cell, colNumber) => {
            cell.font = { name: "Calibri", size: 9 };
            cell.border = borderThin;

            // Column K (2025 46 Days): Bright Yellow fill
            if (colNumber === 11) {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
              cell.font = { name: "Calibri", size: 9, bold: true };
            }
            // Column L (46 Days Target): Bright Green fill
            else if (colNumber === 12) {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00B050" } };
              cell.font = { name: "Calibri", size: 9, bold: true };
            }
            // Column R (Closing Stk): Peach fill
            else if (colNumber === 18) {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4D6" } };
              cell.font = { name: "Calibri", size: 9, bold: true };
            }

            // Alignments & Number formats
            if (colNumber <= 4) {
              cell.alignment = { vertical: "middle", horizontal: "left" };
            } else if (colNumber === 5) {
              cell.alignment = { vertical: "middle", horizontal: "center" };
            } else if ([14, 16].includes(colNumber)) {
              cell.alignment = { vertical: "middle", horizontal: "center" };
            } else if (colNumber === 17) {
              cell.alignment = { vertical: "middle", horizontal: "center" };
              const gdVal = Number(String(row.gdPercent).replace("%", ""));
              if (gdVal < 0) {
                cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFC00000" } };
              }
            } else {
              cell.alignment = { vertical: "middle", horizontal: "right" };
              if (typeof cell.value === "number") {
                cell.numFmt = "#,##0";
              }
            }
          });
        });

        // ==========================================
        // GRAND TOTAL ROW (Row N+5)
        // ==========================================
        const grandTotalRow = worksheet.addRow([
          "",
          "",
          "",
          `GRAND TOTAL (${rowsToExport.length} SUBCATEGORIES):`,
          "",
          totalSku,
          totalJune,
          totalJuly,
          totalAug,
          totalSep,
          total2025,
          totalTarget,
          totalAchieved,
          `${avgAchPercent.toFixed(1)}%`,
          totalToBeAchieve,
          `${avgToBeAchPercent.toFixed(1)}%`,
          `${avgGdPercent.toFixed(2)}%`,
          totalClosingStk,
        ]);
        grandTotalRow.height = 24;

        grandTotalRow.eachCell((cell, colNumber) => {
          cell.border = borderDoubleBottom;
          cell.font = { name: "Calibri", size: 10, bold: true };

          if (colNumber === 4) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else if (colNumber === 11) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
          } else if (colNumber === 12) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00B050" } };
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
          } else if (colNumber === 18) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4D6" } };
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
          } else if ([14, 16].includes(colNumber)) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else if (colNumber === 17) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            if (avgGdPercent < 0) {
              cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFC00000" } };
            }
          } else if (typeof cell.value === "number") {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "#,##0";
          }
        });

        // Set optimal column widths
        worksheet.getColumn(1).width = 14; // BUYER NAME
        worksheet.getColumn(2).width = 16; // DEPARTMENT
        worksheet.getColumn(3).width = 18; // CATEGORY
        worksheet.getColumn(4).width = 26; // SUB CATEGORY
        worksheet.getColumn(5).width = 16; // ACTIVE / INACTIVE
        worksheet.getColumn(6).width = 12; // NO OF SKU
        worksheet.getColumn(7).width = 16; // June
        worksheet.getColumn(8).width = 16; // July
        worksheet.getColumn(9).width = 16; // Aug
        worksheet.getColumn(10).width = 16; // SEP
        worksheet.getColumn(11).width = 22; // 2025 (46 Days)
        worksheet.getColumn(12).width = 18; // Target
        worksheet.getColumn(13).width = 18; // Sale Achieved
        worksheet.getColumn(14).width = 14; // Achieved %
        worksheet.getColumn(15).width = 16; // TO BE ACHIEVE
        worksheet.getColumn(16).width = 16; // TO BE ACHIEVE %
        worksheet.getColumn(17).width = 12; // G/D %
        worksheet.getColumn(18).width = 20; // CLOSING STK VALUE

        const filterSummary = formatActiveFiltersSummary([
          { label: "Buyer", value: buyerFilter !== "ALL" ? buyerFilter : "" },
          { label: "Department", value: departmentFilter !== "ALL" ? departmentFilter : "" },
          { label: "Status", value: statusFilter !== "ALL" ? statusFilter : "" },
          { label: "Search", value: searchQuery },
        ]);
        addActiveFiltersRow(worksheet, filterSummary, 18);

        stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `LOCAL-IMPORT SUB-CATEGORY WISE TARGET VS. ACHIEVEMENT_${new Date().toISOString().slice(0, 10)}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
      } catch (err) {
        console.error("Export to Excel failed:", err);
      }
    },
    [filteredData, topSummary]
  );

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...INITIAL_SUBCATEGORY_TARGET_DATA]);
      setIsLoading(false);
    }, 300);
  }, []);

  return {
    rowData: filteredData,
    pinnedBottomRowData,
    topSummary,
    buyerOptions,
    departmentOptions,
    searchQuery,
    setSearchQuery,
    buyerFilter,
    setBuyerFilter,
    departmentFilter,
    setDepartmentFilter,
    statusFilter,
    setStatusFilter,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
