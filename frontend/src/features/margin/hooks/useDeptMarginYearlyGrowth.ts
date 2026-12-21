import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import {
  type DeptMarginYearlyRow,
  DEPT_MARGIN_YEARLY_DATA,
} from "../data/deptMarginGrowthData";

export function useDeptMarginYearlyGrowth() {
  const [data, setData] = useState<DeptMarginYearlyRow[]>(DEPT_MARGIN_YEARLY_DATA);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [impLocalFilter, setImpLocalFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);

  // Unique departments for filter
  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    DEPT_MARGIN_YEARLY_DATA.forEach((r) => {
      if (r.department) set.add(r.department);
    });
    return Array.from(set).sort();
  }, []);

  // Unique categories for filter
  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    DEPT_MARGIN_YEARLY_DATA.forEach((r) => {
      if (r.category) set.add(r.category);
    });
    return Array.from(set).sort();
  }, []);

  // Filtered rows
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          item.department.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.subCategory.toLowerCase().includes(q) ||
          item.impLocal.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (departmentFilter !== "ALL" && item.department !== departmentFilter) {
        return false;
      }
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (impLocalFilter !== "ALL" && item.impLocal !== impLocalFilter) {
        return false;
      }
      return true;
    });
  }, [data, searchQuery, departmentFilter, categoryFilter, impLocalFilter]);

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const total = filteredData.length;
    if (total === 0) {
      return {
        totalDepartments: 0,
        localCount: 0,
        importCount: 0,
        avgTargetMargin: 0,
        avgJan26Margin: 0,
        avgYoYJanGrowth: 0,
      };
    }

    let sumTarget = 0;
    let sumJan26 = 0;
    let sumGrowthJan = 0;
    let localCount = 0;
    let importCount = 0;

    filteredData.forEach((r) => {
      sumTarget += r.targetMargin;
      sumJan26 += r.jan26;
      sumGrowthJan += r.growthJan;
      if (r.impLocal === "IMPORT") importCount++;
      else localCount++;
    });

    return {
      totalDepartments: total,
      localCount,
      importCount,
      avgTargetMargin: Number((sumTarget / total).toFixed(2)),
      avgJan26Margin: Number((sumJan26 / total).toFixed(2)),
      avgYoYJanGrowth: Number((sumGrowthJan / total).toFixed(2)),
    };
  }, [filteredData]);

  // Pinned Bottom Averages Row
  const pinnedBottomRowData = useMemo(() => {
    if (filteredData.length === 0) return [];

    const total = filteredData.length;
    let sumTarget = 0;
    let sumJul24 = 0, sumJul25 = 0, sumGrowthJul = 0;
    let sumAug24 = 0, sumAug25 = 0, sumGrowthAug = 0;
    let sumSep24 = 0, sumSep25 = 0, sumGrowthSep = 0;
    let sumOct24 = 0, sumOct25 = 0, sumGrowthOct = 0;
    let sumNov24 = 0, sumNov25 = 0, sumGrowthNov = 0;
    let sumDec24 = 0, sumDec25 = 0, sumGrowthDec = 0;
    let sumJan25 = 0, sumJan26 = 0, sumGrowthJan = 0;

    filteredData.forEach((r) => {
      sumTarget += r.targetMargin;
      sumJul24 += r.jul24;
      sumJul25 += r.jul25;
      sumGrowthJul += r.growthJul;
      sumAug24 += r.aug24;
      sumAug25 += r.aug25;
      sumGrowthAug += r.growthAug;
      sumSep24 += r.sep24;
      sumSep25 += r.sep25;
      sumGrowthSep += r.growthSep;
      sumOct24 += r.oct24;
      sumOct25 += r.oct25;
      sumGrowthOct += r.growthOct;
      sumNov24 += r.nov24;
      sumNov25 += r.nov25;
      sumGrowthNov += r.growthNov;
      sumDec24 += r.dec24;
      sumDec25 += r.dec25;
      sumGrowthDec += r.growthDec;
      sumJan25 += r.jan25;
      sumJan26 += r.jan26;
      sumGrowthJan += r.growthJan;
    });

    const calc = (sum: number) => Number((sum / total).toFixed(2));

    return [
      {
        id: "TOTAL_AVERAGE",
        _isPinnedTotal: true,
        department: "AVERAGE",
        category: "",
        subCategory: "",
        impLocal: "",
        targetMargin: calc(sumTarget),
        jul24: calc(sumJul24),
        jul25: calc(sumJul25),
        growthJul: calc(sumGrowthJul),
        aug24: calc(sumAug24),
        aug25: calc(sumAug25),
        growthAug: calc(sumGrowthAug),
        sep24: calc(sumSep24),
        sep25: calc(sumSep25),
        growthSep: calc(sumGrowthSep),
        oct24: calc(sumOct24),
        oct25: calc(sumOct25),
        growthOct: calc(sumGrowthOct),
        nov24: calc(sumNov24),
        nov25: calc(sumNov25),
        growthNov: calc(sumGrowthNov),
        dec24: calc(sumDec24),
        dec25: calc(sumDec25),
        growthDec: calc(sumGrowthDec),
        jan25: calc(sumJan25),
        jan26: calc(sumJan26),
        growthJan: calc(sumGrowthJan),
      },
    ];
  }, [filteredData]);

  // Excel Export
  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Antigravity ERP";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Dept Margin Growth Yearly", {
        views: [{ showGridLines: true }],
      });

      // Title Row
      worksheet.mergeCells("A1:Z1");
      const titleCell = worksheet.getCell("A1");
      titleCell.value = "DEPARTMENT WISE MARGIN GROWTH-DEGROWTH YEARLY";
      titleCell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF2F5597" },
      };
      titleCell.alignment = { vertical: "middle", horizontal: "center" };
      worksheet.getRow(1).height = 32;

      const filterSummary = formatActiveFiltersSummary([
        { label: "Department", value: departmentFilter !== "ALL" ? departmentFilter : "" },
        { label: "Category", value: categoryFilter !== "ALL" ? categoryFilter : "" },
        { label: "Imp/Local", value: impLocalFilter !== "ALL" ? impLocalFilter : "" },
        { label: "Search", value: searchQuery },
      ]);
      addActiveFiltersRow(worksheet, filterSummary, 26);

      // Header Row
      const headers = [
        "DEPARTMENT",
        "CATEGORY",
        "SUB CATEGORY",
        "IMP / LOCAL",
        "TARGET MARGIN",
        "Jul-24",
        "Jul-25",
        "Growth on last year",
        "Aug-24",
        "Aug-25",
        "Growth on last year",
        "Sep-24",
        "Sep-25",
        "Growth on last year",
        "Oct-24",
        "Oct-25",
        "Growth on last year",
        "Nov-24",
        "Nov-25",
        "Growth on last year",
        "Dec-24",
        "Dec-25",
        "Growth on last year",
        "Jan-25",
        "11/Jan/26",
        "Growth on last year",
      ];
      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      // Header styling - exact color scheme:
      // Table default navy: 1-4 (DEPARTMENT, CATEGORY, SUB CATEGORY, IMP / LOCAL)
      // Golden Yellow: 5 (TARGET MARGIN) & 8, 11, 14, 17, 20, 23, 26 (Growth on last year)
      // Soft light blue: 6 (Jul-24)
      // Taupe/Tan: 9, 12, 15, 18, 21 (Aug-24, Sep-24, Oct-24, Nov-24, Dec-24)
      // Cornflower Blue: 7, 10, 13, 16, 19, 22, 24 (Jul-25, Aug-25, Sep-25, Oct-25, Nov-25, Dec-25, Jan-25)
      // Bright Neon Yellow: 25 (11/Jan/26)
      const goldenCols = [5, 8, 11, 14, 17, 20, 23, 26];
      const lightBlueCols = [6];
      const taupeCols = [9, 12, 15, 18, 21];
      const cornflowerCols = [7, 10, 13, 16, 19, 22, 24];
      const neonYellowCols = [25];

      headerRow.eachCell((cell, colNumber) => {
        let fgColor = "FF2F5597"; // default table header navy
        let fontColor = "FFFFFFFF"; // white text

        if (goldenCols.includes(colNumber)) {
          fgColor = "FFFFC000";
          fontColor = "FF000000";
        } else if (lightBlueCols.includes(colNumber)) {
          fgColor = "FFD9E1F2";
          fontColor = "FF000000";
        } else if (taupeCols.includes(colNumber)) {
          fgColor = "FFDDD9C4";
          fontColor = "FF000000";
        } else if (cornflowerCols.includes(colNumber)) {
          fgColor = "FF8EA9DB";
          fontColor = "FF000000";
        } else if (neonYellowCols.includes(colNumber)) {
          fgColor = "FFFFFF00";
          fontColor = "FF000000";
        }

        cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: fontColor } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: fgColor },
        };

        const isGroupEnd = goldenCols.includes(colNumber) || colNumber === 4;
        cell.border = {
          top: { style: "thin", color: { argb: "FF000000" } },
          bottom: { style: "medium", color: { argb: "FF000000" } },
          left: { style: "thin", color: { argb: "FF000000" } },
          right: {
            style: isGroupEnd ? "medium" : "thin",
            color: { argb: "FF000000" },
          },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 4 ? "center" : colNumber >= 5 ? "right" : "left",
        };
      });

      // Data Rows
      filteredData.forEach((item) => {
        const rowVals = [
          item.department,
          item.category,
          item.subCategory,
          item.impLocal,
          item.targetMargin,
          item.jul24,
          item.jul25,
          item.growthJul,
          item.aug24,
          item.aug25,
          item.growthAug,
          item.sep24,
          item.sep25,
          item.growthSep,
          item.oct24,
          item.oct25,
          item.growthOct,
          item.nov24,
          item.nov25,
          item.growthNov,
          item.dec24,
          item.dec25,
          item.growthDec,
          item.jan25,
          item.jan26,
          item.growthJan,
        ];
        const r = worksheet.addRow(rowVals);
        r.height = 20;

        r.eachCell((cell, colNumber) => {
          cell.font = { name: "Arial", size: 9 };
          cell.border = {
            top: { style: "thin", color: { argb: "FFE0E0E0" } },
            bottom: { style: "thin", color: { argb: "FFE0E0E0" } },
            left: { style: "thin", color: { argb: "FFE0E0E0" } },
            right: { style: "thin", color: { argb: "FFE0E0E0" } },
          };

          if (colNumber === 4) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.font = { name: "Arial", size: 9, bold: true };
          } else if (colNumber === 5) {
            // Target margin cell: Golden Yellow
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFD966" } };
            cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF000000" } };
            cell.numFmt = "0.00";
          } else if ([8, 11, 14, 17, 20, 23, 26].includes(colNumber)) {
            // Growth columns: green or red
            const val = Number(cell.value);
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "+0.00;-0.00;0.00";
            if (val > 0) {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2EFDA" } };
              cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF006100" } };
            } else if (val < 0) {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4D6" } };
              cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFC00000" } };
            }
          } else if (colNumber === 25) {
            // 11/Jan/26: Light Yellow highlight matching UI
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFCC" } };
            cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF000000" } };
            cell.numFmt = "0.00";
          } else if (colNumber >= 6) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "0.00";
          }
        });
      });

      // Pinned Averages Row
      const total = filteredData.length;
      if (total > 0) {
        const calc = (sum: number) => Number((sum / total).toFixed(2));
        const avgRow = worksheet.addRow([
          "AVERAGE",
          "",
          "",
          "",
          calc(filteredData.reduce((acc, r) => acc + r.targetMargin, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.jul24, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.jul25, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.growthJul, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.aug24, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.aug25, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.growthAug, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.sep24, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.sep25, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.growthSep, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.oct24, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.oct25, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.growthOct, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.nov24, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.nov25, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.growthNov, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.dec24, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.dec25, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.growthDec, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.jan25, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.jan26, 0)),
          calc(filteredData.reduce((acc, r) => acc + r.growthJan, 0)),
        ]);
        avgRow.height = 24;
        avgRow.eachCell((cell, colNumber) => {
          cell.font = { name: "Arial", size: 9.5, bold: true };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
          cell.border = {
            top: { style: "medium", color: { argb: "FF000000" } },
            bottom: { style: "double", color: { argb: "FF000000" } },
            left: { style: "thin", color: { argb: "FFD9D9D9" } },
            right: { style: "thin", color: { argb: "FFD9D9D9" } },
          };
          if (colNumber >= 5) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "0.00";
          }
        });
      }

      // Column widths
      worksheet.columns = [
        { width: 28 }, // DEPARTMENT
        { width: 16 }, // CATEGORY
        { width: 18 }, // SUB CATEGORY
        { width: 14 }, // IMP / LOCAL
        { width: 18 }, // TARGET MARGIN
        { width: 12 }, // Jul-24
        { width: 12 }, // Jul-25
        { width: 22 }, // Growth on last year
        { width: 12 }, // Aug-24
        { width: 12 }, // Aug-25
        { width: 22 }, // Growth on last year
        { width: 12 }, // Sep-24
        { width: 12 }, // Sep-25
        { width: 22 }, // Growth on last year
        { width: 12 }, // Oct-24
        { width: 12 }, // Oct-25
        { width: 22 }, // Growth on last year
        { width: 12 }, // Nov-24
        { width: 12 }, // Nov-25
        { width: 22 }, // Growth on last year
        { width: 12 }, // Dec-24
        { width: 12 }, // Dec-25
        { width: 22 }, // Growth on last year
        { width: 12 }, // Jan-25
        { width: 14 }, // 11/Jan/26
        { width: 22 }, // Growth on last year
      ];

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `DEPT_MARGIN_GROWTH_YEARLY_${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export to Excel failed:", err);
    }
  }, [filteredData]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...DEPT_MARGIN_YEARLY_DATA]);
      setIsLoading(false);
    }, 300);
  }, []);

  return {
    rowData: filteredData,
    summaryMetrics,
    pinnedBottomRowData,
    departmentOptions,
    categoryOptions,
    searchQuery,
    setSearchQuery,
    departmentFilter,
    setDepartmentFilter,
    categoryFilter,
    setCategoryFilter,
    impLocalFilter,
    setImpLocalFilter,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
