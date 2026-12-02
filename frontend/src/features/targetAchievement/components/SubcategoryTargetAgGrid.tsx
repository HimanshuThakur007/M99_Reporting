import { useMemo, useCallback } from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import type {
  SubcategoryTargetRow,
  SubcategoryTargetTopSummary,
} from "../types/subcategoryTarget.types";

interface SubcategoryTargetAgGridProps {
  rowData: SubcategoryTargetRow[];
  topSummary: SubcategoryTargetTopSummary;
  totals: {
    totalSku: number;
    totalJune: number;
    totalJuly: number;
    totalAug: number;
    totalSep: number;
    total2025: number;
    totalTarget: number;
    totalAchieved: number;
    avgAchPercent: number;
    totalToBeAchieve: number;
    avgToBeAchPercent: number;
    avgGdPercent: number;
    totalClosingStk: number;
  };
}

export const SubcategoryTargetAgGrid: React.FC<SubcategoryTargetAgGridProps> = ({
  rowData,
  topSummary,
  totals,
}) => {
  const getRowId = useCallback((params: any) => {
    if (params.node?.isRowPinned && params.node.isRowPinned()) {
      return `pinned-bottom-${params.data.rowType || params.node.rowIndex}`;
    }
    return (
      params.data.id ||
      `${params.data.buyerName}-${params.data.department}-${params.data.category}-${params.data.subCategory}`
    );
  }, []);

  // Pinned Bottom Grand Total Row
  const pinnedBottomRowData = useMemo(() => {
    if (rowData.length === 0) return [];
    return [
      {
        rowType: "GRAND_TOTAL",
        buyerName: "",
        department: "",
        category: "",
        subCategory: `GRAND TOTAL (${rowData.length} SUBCATEGORIES):`,
        activeInactive: "",
        noOfSku: totals.totalSku,
        juneSalesVal: totals.totalJune,
        julySalesVal: totals.totalJuly,
        augSalesVal: totals.totalAug,
        sepSalesVal: totals.totalSep,
        saleVal2025: totals.total2025,
        target46Days: totals.totalTarget,
        saleAchieved: totals.totalAchieved,
        achievedPercent: totals.avgAchPercent,
        toBeAchieve: totals.totalToBeAchieve,
        toBeAchievePercent: totals.avgToBeAchPercent,
        gdPercent: totals.avgGdPercent,
        closingStkValueSp: totals.totalClosingStk,
      },
    ];
  }, [rowData, totals]);

  // AG Grid 4-Tier Nested Column Definitions matching the Excel Sheet header hierarchy
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    const tSale = topSummary?.totalSaleValue;
    const lCont = topSummary?.localSaleContPercent;
    const lSale = topSummary?.localSaleValue;
    const daysGone = topSummary?.noOfDaysGone ?? 40;

    // --- Level 4: 18 Base Leaf Column Definitions ---
    const colBuyerName: ColDef = {
      headerName: "BUYER NAME",
      field: "buyerName",
      width: 125,
      minWidth: 110,
      sortable: true,
      filter: true,
      headerClass: "bg-[#5B9BD5] text-slate-950 font-black text-left",
      cellClass:
        "font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
    };

    const colDepartment: ColDef = {
      headerName: "DEPARTMENT",
      field: "department",
      width: 140,
      minWidth: 120,
      sortable: true,
      filter: true,
      headerClass: "bg-[#5B9BD5] text-slate-950 font-black text-left",
      cellClass:
        "font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
    };

    const colCategory: ColDef = {
      headerName: "CATEGORY",
      field: "category",
      width: 150,
      minWidth: 130,
      sortable: true,
      filter: true,
      headerClass: "bg-[#5B9BD5] text-slate-950 font-black text-left",
      cellClass:
        "font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
    };

    const colSubCategory: ColDef = {
      headerName: "SUB CATEGORY",
      field: "subCategory",
      width: 200,
      minWidth: 170,
      sortable: true,
      filter: true,
      headerClass: "bg-[#5B9BD5] text-slate-950 font-black text-left",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "font-black text-right pr-4 text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800";
      },
    };

    const colActiveInactive: ColDef = {
      headerName: "ACTIVE / INACTIVE",
      field: "activeInactive",
      width: 130,
      minWidth: 110,
      sortable: true,
      filter: true,
      headerClass: "bg-[#ED7D31] text-slate-950 font-black text-center",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "text-center font-bold bg-slate-100 dark:bg-slate-800";
        }
        return "text-center font-bold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800";
      },
      cellRenderer: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          if (params.data?.rowType === "GRAND_TOTAL") return "";
          return params.value || "";
        }
        return params.value || "";
      },
    };

    const colNoOfSku: ColDef = {
      headerName: "NO OF SKU",
      field: "noOfSku",
      width: 95,
      minWidth: 80,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#ED7D31] text-slate-950 font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "text-right font-mono font-black bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "text-right font-mono font-semibold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const colJune: ColDef = {
      headerName: "June-2026 Sales Val",
      field: "juneSalesVal",
      width: 135,
      minWidth: 115,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#1F4E78] text-white font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "text-right font-mono font-black bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "text-right font-mono text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const colJuly: ColDef = {
      headerName: "July-2026 Sales Val",
      field: "julySalesVal",
      width: 135,
      minWidth: 115,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#1F4E78] text-white font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "text-right font-mono font-black bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "text-right font-mono text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const colAug: ColDef = {
      headerName: "Aug-2026 Sales Val",
      field: "augSalesVal",
      width: 135,
      minWidth: 115,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#1F4E78] text-white font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "text-right font-mono font-black bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "text-right font-mono text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const colSep: ColDef = {
      headerName: "SEP-2026 Sales Val",
      field: "sepSalesVal",
      width: 135,
      minWidth: 115,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#1F4E78] text-white font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "text-right font-mono font-black bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "text-right font-mono text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const col2025: ColDef = {
      headerName: "2025 (46 Days) Sale Val (12th Sep - 27th OCT.)",
      field: "saleVal2025",
      width: 175,
      minWidth: 150,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#FFFF00] text-[#C00000] font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "excel-cell-yellow font-black text-right font-mono text-sm border-r border-yellow-400";
        }
        return "excel-cell-yellow font-bold text-right font-mono border-r border-yellow-400";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "0";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const colTarget: ColDef = {
      headerName: "(46 DAYS) TARGET (1st Oct - 15th Nov)",
      field: "target46Days",
      width: 170,
      minWidth: 145,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#C65911] text-white font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "excel-cell-green font-black text-right font-mono text-sm border-r border-emerald-600";
        }
        return "excel-cell-green font-bold text-right font-mono border-r border-emerald-600";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "0";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const colAchieved: ColDef = {
      headerName: "Sale Achieved 09-11-2026",
      field: "saleAchieved",
      width: 160,
      minWidth: 135,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#2E75B6] text-white font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "excel-cell-peach font-black text-right font-mono text-sm border-r border-orange-200";
        }
        return "excel-cell-peach font-bold text-right font-mono border-r border-orange-200";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const colAchievedPct: ColDef = {
      headerName: "Achieved (%)",
      field: "achievedPercent",
      width: 110,
      minWidth: 90,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#2E75B6] text-white font-black text-center",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "font-black text-center font-mono text-sm bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "font-bold text-center font-mono text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return `${Number(params.value).toFixed(2)}%`;
      },
    };

    const colToBeAchieve: ColDef = {
      headerName: "TO BE ACHIEVE",
      field: "toBeAchieve",
      width: 145,
      minWidth: 125,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#2E75B6] text-white font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "font-black text-right font-mono text-sm bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "font-mono text-right text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    const colToBeAchievePct: ColDef = {
      headerName: "TO BE ACHIEVE (%)",
      field: "toBeAchievePercent",
      width: 130,
      minWidth: 105,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#2E75B6] text-white font-black text-center",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "font-black text-center font-mono text-sm bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700";
        }
        return "font-bold text-center font-mono text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return `${Number(params.value).toFixed(2)}%`;
      },
    };

    const colGdPct: ColDef = {
      headerName: "G/D (%)",
      field: "gdPercent",
      width: 100,
      minWidth: 85,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#C00000] text-white font-black text-center",
      cellClass: (params: any) => {
        const isPinned = params.node.isRowPinned && params.node.isRowPinned();
        if (isPinned) {
          return "font-black text-sm text-center font-mono bg-slate-100 dark:bg-slate-800 text-rose-600 border-r border-slate-300 dark:border-slate-700";
        }
        const val = Number(params.value || 0);
        const colorClass =
          val < 0
            ? "text-[#C00000] dark:text-rose-400 font-extrabold"
            : val > 0
            ? "text-emerald-700 dark:text-emerald-400 font-extrabold"
            : "text-slate-700 dark:text-slate-300 font-semibold";
        return `text-center font-mono border-r border-slate-200 dark:border-slate-800 ${colorClass}`;
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return `${Number(params.value).toFixed(2)}%`;
      },
    };

    const colClosingStk: ColDef = {
      headerName: "CLOSING STK VALUE ON SP 09-11-2026",
      field: "closingStkValueSp",
      width: 175,
      minWidth: 150,
      sortable: true,
      type: "numericColumn",
      headerClass: "bg-[#2E75B6] text-white font-black text-right",
      cellClass: (params: any) => {
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          return "excel-cell-peach font-black text-right font-mono text-sm";
        }
        return "excel-cell-peach font-bold text-right font-mono";
      },
      valueFormatter: (params: any) => {
        if (
          params.value === null ||
          params.value === undefined ||
          params.value === ""
        )
          return "";
        return Number(params.value).toLocaleString("en-IN");
      },
    };

    // --- 4-Tier Column Group Hierarchy Matching Excel Header Rows 1, 2, 3 and 4 ---
    return [
      // 1. Cols 1-4: Buyer Name, Department, Category, Sub Category
      {
        headerName: " ",
        groupId: "g1_row1",
        headerClass: "bg-white dark:bg-[#0d1424]",
        marryChildren: true,
        children: [
          {
            headerName: " ",
            groupId: "g1_row2",
            headerClass: "bg-white dark:bg-[#0d1424]",
            marryChildren: true,
            children: [
              {
                headerName: "TARGET VS. ACHIEVEMENT OF LOCAL DEPARTMENT",
                groupId: "g1_row3",
                headerClass: "bg-[#F8CBAD] text-slate-950 font-black text-left",
                marryChildren: true,
                children: [
                  colBuyerName,
                  colDepartment,
                  colCategory,
                  colSubCategory,
                ],
              },
            ],
          },
        ],
      },

      // 2. Cols 5-6: Active/Inactive, No of SKU
      {
        headerName: "Total Sale Value",
        groupId: "g2_row1",
        headerClass: "bg-[#ED7D31] text-slate-950 font-black text-center",
        marryChildren: true,
        children: [
          {
            headerName: "Local- Sale Cont %",
            groupId: "g2_row2",
            headerClass: "bg-[#ED7D31] text-slate-950 font-black text-center",
            marryChildren: true,
            children: [
              {
                headerName: "Local Sale Value",
                groupId: "g2_row3",
                headerClass:
                  "bg-[#ED7D31] text-slate-950 font-black text-center",
                marryChildren: true,
                children: [colActiveInactive, colNoOfSku],
              },
            ],
          },
        ],
      },

      // 3. Col 7: June-2026 Sales Val
      {
        headerName:
          tSale?.june != null ? String(tSale.june) : "298423447",
        groupId: "g3_row1",
        headerClass: "bg-[#92D050] text-slate-950 font-black text-right",
        marryChildren: true,
        children: [
          {
            headerName:
              lCont?.june != null
                ? `${Number(lCont.june).toFixed(2)}%`
                : "65.00%",
            groupId: "g3_row2",
            headerClass: "bg-[#404040] text-white font-black text-right",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.june != null ? String(lSale.june) : "193961932",
                groupId: "g3_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [colJune],
              },
            ],
          },
        ],
      },

      // 4. Col 8: July-2026 Sales Val
      {
        headerName:
          tSale?.july != null ? String(tSale.july) : "287112342",
        groupId: "g4_row1",
        headerClass: "bg-[#92D050] text-slate-950 font-black text-right",
        marryChildren: true,
        children: [
          {
            headerName:
              lCont?.july != null
                ? `${Number(lCont.july).toFixed(2)}%`
                : "63.34%",
            groupId: "g4_row2",
            headerClass: "bg-[#404040] text-white font-black text-right",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.july != null ? String(lSale.july) : "181856083",
                groupId: "g4_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [colJuly],
              },
            ],
          },
        ],
      },

      // 5. Col 9: Aug-2026 Sales Val
      {
        headerName:
          tSale?.aug != null ? String(tSale.aug) : "334523897",
        groupId: "g5_row1",
        headerClass: "bg-[#92D050] text-slate-950 font-black text-right",
        marryChildren: true,
        children: [
          {
            headerName:
              lCont?.aug != null
                ? `${Number(lCont.aug).toFixed(2)}%`
                : "64.42%",
            groupId: "g5_row2",
            headerClass: "bg-[#404040] text-white font-black text-right",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.aug != null ? String(lSale.aug) : "215516778",
                groupId: "g5_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [colAug],
              },
            ],
          },
        ],
      },

      // 6. Col 10: SEP-2026 Sales Val
      {
        headerName:
          tSale?.sep != null ? String(tSale.sep) : "268924141",
        groupId: "g6_row1",
        headerClass: "bg-[#92D050] text-slate-950 font-black text-right",
        marryChildren: true,
        children: [
          {
            headerName:
              lCont?.sep != null
                ? `${Number(lCont.sep).toFixed(2)}%`
                : "65.54%",
            groupId: "g6_row2",
            headerClass: "bg-[#404040] text-white font-black text-right",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.sep != null ? String(lSale.sep) : "176260144",
                groupId: "g6_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [colSep],
              },
            ],
          },
        ],
      },

      // 7. Col 11: 2025 (46 Days) Sale Val
      {
        headerName:
          tSale?.saleVal2025 != null
            ? String(tSale.saleVal2025)
            : "465113636",
        groupId: "g7_row1",
        headerClass: "bg-[#00B0F0] text-slate-950 font-black text-right",
        marryChildren: true,
        children: [
          {
            headerName:
              lCont?.saleVal2025 != null
                ? `${Number(lCont.saleVal2025).toFixed(2)}%`
                : "62.65%",
            groupId: "g7_row2",
            headerClass: "bg-[#FF0000] text-white font-black text-right",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.saleVal2025 != null
                    ? String(lSale.saleVal2025)
                    : "291378040",
                groupId: "g7_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [col2025],
              },
            ],
          },
        ],
      },

      // 8. Col 12: (46 DAYS) TARGET
      {
        headerName:
          tSale?.target != null ? String(tSale.target) : "572100000",
        groupId: "g8_row1",
        headerClass: "bg-[#00B050] text-slate-950 font-black text-right",
        marryChildren: true,
        children: [
          {
            headerName:
              lCont?.target != null
                ? `${Number(lCont.target).toFixed(2)}%`
                : "65.32%",
            groupId: "g8_row2",
            headerClass: "bg-[#404040] text-white font-black text-right",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.target != null ? String(lSale.target) : "373714862",
                groupId: "g8_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [colTarget],
              },
            ],
          },
        ],
      },

      // 9. Col 13: Sale Achieved 09-11-2026
      {
        headerName: " ",
        groupId: "g9_row1",
        headerClass: "bg-white dark:bg-[#0d1424]",
        marryChildren: true,
        children: [
          {
            headerName: " ",
            groupId: "g9_row2",
            headerClass: "bg-white dark:bg-[#0d1424]",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.saleAchieved != null
                    ? String(lSale.saleAchieved)
                    : "294981572",
                groupId: "g9_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [colAchieved],
              },
            ],
          },
        ],
      },

      // 10. Col 14: Achieved (%)
      {
        headerName: " ",
        groupId: "g10_row1",
        headerClass: "bg-white dark:bg-[#0d1424]",
        marryChildren: true,
        children: [
          {
            headerName: " ",
            groupId: "g10_row2",
            headerClass: "bg-white dark:bg-[#0d1424]",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.achievedPercent != null
                    ? `${Number(lSale.achievedPercent).toFixed(2)}%`
                    : "78.93%",
                groupId: "g10_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-center",
                marryChildren: true,
                children: [colAchievedPct],
              },
            ],
          },
        ],
      },

      // 11. Cols 15-16: NO. OF DAYS GONE / 40 -> TO BE ACHIEVE & TO BE ACHIEVE (%)
      {
        headerName: "NO. OF DAYS GONE",
        groupId: "g11_row1",
        headerClass: "bg-[#FFFF00] text-slate-950 font-black text-center",
        marryChildren: true,
        children: [
          {
            headerName: String(daysGone),
            groupId: "g11_row2",
            headerClass: "bg-[#FFFF00] text-slate-950 font-black text-center",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.toBeAchieve != null
                    ? String(lSale.toBeAchieve)
                    : "324969445",
                groupId: "g11a_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [colToBeAchieve],
              },
              {
                headerName:
                  lSale?.toBeAchievePercent != null
                    ? `${Number(lSale.toBeAchievePercent).toFixed(2)}%`
                    : "86.96%",
                groupId: "g11b_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-center",
                marryChildren: true,
                children: [colToBeAchievePct],
              },
            ],
          },
        ],
      },

      // 12. Col 17: G/D (%)
      {
        headerName: " ",
        groupId: "g12_row1",
        headerClass: "bg-white dark:bg-[#0d1424]",
        marryChildren: true,
        children: [
          {
            headerName: " ",
            groupId: "g12_row2",
            headerClass: "bg-white dark:bg-[#0d1424]",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.gdPercent != null
                    ? `${Number(lSale.gdPercent).toFixed(2)}%`
                    : "-8.02%",
                groupId: "g12_row3",
                headerClass:
                  "bg-[#FCE4D6] text-[#C00000] font-black text-center",
                marryChildren: true,
                children: [colGdPct],
              },
            ],
          },
        ],
      },

      // 13. Col 18: CLOSING STK VALUE ON SP 09-11-2026
      {
        headerName: " ",
        groupId: "g13_row1",
        headerClass: "bg-white dark:bg-[#0d1424]",
        marryChildren: true,
        children: [
          {
            headerName: " ",
            groupId: "g13_row2",
            headerClass: "bg-white dark:bg-[#0d1424]",
            marryChildren: true,
            children: [
              {
                headerName:
                  lSale?.closingStkValueSp != null
                    ? String(lSale.closingStkValueSp)
                    : "640660281",
                groupId: "g13_row3",
                headerClass:
                  "bg-[#FCE4D6] text-slate-950 font-black text-right",
                marryChildren: true,
                children: [colClosingStk],
              },
            ],
          },
        ],
      },
    ];
  }, [topSummary]);

  return (
    <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-xl border border-slate-300 dark:border-slate-700 shadow-sm flex flex-col overflow-hidden excel-ag-grid">
      <div className="flex-1 min-h-0">
        <GridTable
          rowData={rowData}
          columnDefs={columnDefs}
          pinnedBottomRowData={pinnedBottomRowData}
          getRowId={getRowId}
          compact={true}
          height="100%"
          showToolbar={false}
          autoSizeColumns={false}
        />
      </div>
    </div>
  );
};
