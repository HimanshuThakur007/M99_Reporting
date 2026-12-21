import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import {
  type DeptMarginMonthlyRow,
  DEPT_MARGIN_MONTHLY_DATA,
} from "../data/deptMarginGrowthData";

export function useDeptMarginMonthlyGrowth() {
  const [data, setData] = useState<DeptMarginMonthlyRow[]>(DEPT_MARGIN_MONTHLY_DATA);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [impLocalFilter, setImpLocalFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);

  // Unique departments for filter
  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    DEPT_MARGIN_MONTHLY_DATA.forEach((r) => {
      if (r.department) set.add(r.department);
    });
    return Array.from(set).sort();
  }, []);

  // Unique categories for filter
  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    DEPT_MARGIN_MONTHLY_DATA.forEach((r) => {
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

  // Aggregate KPI summary
  const summaryMetrics = useMemo(() => {
    const total = filteredData.length;
    if (total === 0) {
      return {
        totalDepartments: 0,
        localCount: 0,
        importCount: 0,
        avgTargetMargin: 0,
        avgLatestMargin: 0,
        avgNovGrowth: 0,
      };
    }

    let sumTarget = 0;
    let sumNov = 0;
    let sumGrowthNov = 0;
    let localCount = 0;
    let importCount = 0;

    filteredData.forEach((r) => {
      sumTarget += r.targetMargin;
      sumNov += r.nov25;
      sumGrowthNov += r.growthNov;
      if (r.impLocal === "IMPORT") importCount++;
      else localCount++;
    });

    return {
      totalDepartments: total,
      localCount,
      importCount,
      avgTargetMargin: Number((sumTarget / total).toFixed(2)),
      avgLatestMargin: Number((sumNov / total).toFixed(2)),
      avgNovGrowth: Number((sumGrowthNov / total).toFixed(2)),
    };
  }, [filteredData]);

  // Pinned Bottom Averages Row
  const pinnedBottomRowData = useMemo(() => {
    if (filteredData.length === 0) return [];

    const total = filteredData.length;
    let sumTarget = 0;
    let sumJul = 0;
    let sumAug = 0;
    let sumGrowthAug = 0;
    let sumSep = 0;
    let sumGrowthSep = 0;
    let sumOct = 0;
    let sumGrowthOct = 0;
    let sumNov = 0;
    let sumGrowthNov = 0;

    filteredData.forEach((r) => {
      sumTarget += r.targetMargin;
      sumJul += r.jul25;
      sumAug += r.aug25;
      sumGrowthAug += r.growthAug;
      sumSep += r.sep25;
      sumGrowthSep += r.growthSep;
      sumOct += r.oct25;
      sumGrowthOct += r.growthOct;
      sumNov += r.nov25;
      sumGrowthNov += r.growthNov;
    });

    return [
      {
        id: "TOTAL_AVERAGE",
        _isPinnedTotal: true,
        department: "AVERAGE",
        impLocal: "",
        category: "",
        subCategory: "",
        targetMargin: Number((sumTarget / total).toFixed(2)),
        jul25: Number((sumJul / total).toFixed(2)),
        aug25: Number((sumAug / total).toFixed(2)),
        growthAug: Number((sumGrowthAug / total).toFixed(2)),
        sep25: Number((sumSep / total).toFixed(2)),
        growthSep: Number((sumGrowthSep / total).toFixed(2)),
        oct25: Number((sumOct / total).toFixed(2)),
        growthOct: Number((sumGrowthOct / total).toFixed(2)),
        nov25: Number((sumNov / total).toFixed(2)),
        growthNov: Number((sumGrowthNov / total).toFixed(2)),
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

      const worksheet = workbook.addWorksheet("Dept Margin Growth Monthly", {
        views: [{ showGridLines: true }],
      });

      // Title
      worksheet.mergeCells("A1:N1");
      const titleCell = worksheet.getCell("A1");
      titleCell.value = "DEPARTMENT WISE MARGIN GROWTH-DEGROWTH MONTHLY";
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
      addActiveFiltersRow(worksheet, filterSummary, 14);

      // Table Header Row
      const headers = [
        "DEPARTMENT",
        "IMP / LOCAL",
        "CATEGORY",
        "SUB CATEGORY",
        "TARGET MARGIN",
        "Jul-25",
        "Aug-25",
        "Growth on last Month",
        "Sep-25",
        "Growth on last Month",
        "Oct-25",
        "Growth on last Month",
        "Nov-25",
        "Growth on last Month",
      ];
      const headerRow = worksheet.addRow(headers);
      headerRow.height = 28;

      // Header styling - exact color scheme matching user specification:
      // Table default navy: 1-4 (DEPARTMENT, IMP / LOCAL, CATEGORY, SUB CATEGORY)
      // Golden Yellow: 5 (TARGET MARGIN) & 8, 10, 12, 14 (Growth on last Month)
      // Sky Blue: 6, 7 (Jul-25, Aug-25)
      // Medium Blue: 9 (Sep-25)
      // Steel Blue: 11 (Oct-25)
      // Deep Royal/Navy: 13 (Nov-25)
      const goldenCols = [5, 8, 10, 12, 14];
      const skyBlueCols = [6, 7];
      const mediumBlueCols = [9];
      const steelBlueCols = [11];

      headerRow.eachCell((cell, colNumber) => {
        let fgColor = "FF2F5597"; // default table header navy
        let fontColor = "FFFFFFFF"; // white text

        if (goldenCols.includes(colNumber)) {
          fgColor = "FFFFC000";
          fontColor = "FF000000";
        } else if (skyBlueCols.includes(colNumber)) {
          fgColor = "FF9BC2E6";
          fontColor = "FF000000";
        } else if (mediumBlueCols.includes(colNumber)) {
          fgColor = "FF5B9BD5";
          fontColor = "FF000000";
        } else if (steelBlueCols.includes(colNumber)) {
          fgColor = "FF4F81BD";
          fontColor = "FF000000";
        } else if (colNumber === 13) {
          fgColor = "FF2F5597";
          fontColor = "FFFFFFFF";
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
          horizontal: colNumber === 2 ? "center" : colNumber >= 5 ? "right" : "left",
        };
      });

      // Data Rows
      filteredData.forEach((item) => {
        const rowVals = [
          item.department,
          item.impLocal,
          item.category,
          item.subCategory,
          item.targetMargin,
          item.jul25,
          item.aug25,
          item.growthAug,
          item.sep25,
          item.growthSep,
          item.oct25,
          item.growthOct,
          item.nov25,
          item.growthNov,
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

          if (colNumber === 2) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.font = { name: "Arial", size: 9, bold: true };
          } else if (colNumber === 5) {
            // Target margin cell: Golden Yellow
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFD966" } };
            cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF000000" } };
            cell.numFmt = "0.00";
          } else if (colNumber === 8 || colNumber === 10 || colNumber === 12 || colNumber === 14) {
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
          } else if (colNumber >= 6) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = "0.00";
          }
        });
      });

      // Pinned Averages Row
      const total = filteredData.length;
      if (total > 0) {
        const avgRow = worksheet.addRow([
          "AVERAGE",
          "",
          "",
          "",
          Number((filteredData.reduce((acc, r) => acc + r.targetMargin, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.jul25, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.aug25, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.growthAug, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.sep25, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.growthSep, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.oct25, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.growthOct, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.nov25, 0) / total).toFixed(2)),
          Number((filteredData.reduce((acc, r) => acc + r.growthNov, 0) / total).toFixed(2)),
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
        { width: 15 }, // IMP / LOCAL
        { width: 16 }, // CATEGORY
        { width: 18 }, // SUB CATEGORY
        { width: 18 }, // TARGET MARGIN
        { width: 14 }, // Jul-25
        { width: 14 }, // Aug-25
        { width: 22 }, // Growth on last Month
        { width: 14 }, // Sep-25
        { width: 22 }, // Growth on last Month
        { width: 14 }, // Oct-25
        { width: 22 }, // Growth on last Month
        { width: 14 }, // Nov-25
        { width: 22 }, // Growth on last Month
      ];

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `DEPT_MARGIN_GROWTH_MONTHLY_${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export to Excel failed:", err);
    }
  }, [filteredData]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...DEPT_MARGIN_MONTHLY_DATA]);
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
