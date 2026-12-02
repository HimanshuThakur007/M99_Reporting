import React, { useMemo } from "react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import type { SupplierPerformanceRow } from "../types/supplierPerformance.types";

interface Props {
  rowData: SupplierPerformanceRow[];
  pinnedBottomRowData: SupplierPerformanceRow[];
  isLoading?: boolean;
}

export const SupplierPerformanceAgGrid: React.FC<Props> = ({
  rowData,
  pinnedBottomRowData,
  isLoading = false,
}) => {
  // Default Header Classes matching the application's default primary theme
  const defaultHeaderClass =
    "bg-primary text-white font-bold text-xs text-center border-r border-slate-600 ag-header-cell-nowrap !whitespace-nowrap";

  const defaultHeaderLeftClass =
    "bg-primary text-white font-bold text-xs text-left border-r border-slate-600 ag-header-cell-nowrap !whitespace-nowrap";

  const defaultHeaderRightClass =
    "bg-primary text-white font-bold text-xs text-right border-r border-slate-600 ag-header-cell-nowrap !whitespace-nowrap";

  const defaultHeaderLastClass =
    "bg-primary text-white font-bold text-xs text-right border-r-0 ag-header-cell-nowrap !whitespace-nowrap";

  const pinnedTotalCellClass =
    "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

  const columnDefs: ColDef[] = useMemo(() => {
    return [
      {
        headerName: "Vendor Rank",
        field: "vendorRank",
        width: 105,
        minWidth: 95,
        sortable: true,
        pinned: "left",
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center text-primary font-black`;
          }
          return "font-bold text-xs text-center border-r border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned()) return "";
          if (params.value == null || params.value === "") return "";
          return String(params.value);
        },
      },
      {
        headerName: "Supplier Name",
        field: "supplierName",
        width: 330,
        minWidth: 240,
        sortable: true,
        pinned: "left",
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} font-black text-slate-900 dark:text-white uppercase pl-3`;
          }
          return "font-semibold text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 truncate pl-3 !flex !items-center";
        },
        tooltipField: "supplierName",
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "Import / Local",
        field: "importLocal",
        width: 130,
        minWidth: 110,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium text-xs text-center border-r border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center uppercase";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned()) return "";
          return String(params.value ?? "");
        },
      },
      // SKU Catalog Status
      {
        headerName: "Active SKU Count",
        field: "activeSkuCount",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "Inactive SKU Count",
        field: "inactiveSkuCount",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "Other Status SKU Count ( TEMP SEASONAL, ASSETS)",
        field: "otherStatusSkuCount",
        width: 220,
        minWidth: 180,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (
            params.value == null ||
            params.value === "" ||
            Number(params.value) === 0
          )
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "Total SKU Count",
        field: "totalSkuCount",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 !font-black !text-slate-900 dark:!text-white`;
          }
          return "font-bold text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },

      // Sales Quantity
      {
        headerName: "Active Sale Qty",
        field: "activeSaleQty",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "Inactive Sale Qty",
        field: "inactiveSaleQty",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (
            params.value == null ||
            params.value === "" ||
            Number(params.value) === 0
          )
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "Other Status Sale Qty",
        field: "otherStatusSaleQty",
        width: 160,
        minWidth: 130,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (
            params.value == null ||
            params.value === "" ||
            Number(params.value) === 0
          )
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "Total Sale Qty",
        field: "totalSaleQty",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 !font-black !text-slate-900 dark:!text-white`;
          }
          return "font-bold text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },

      // Sales Value (₹)
      {
        headerName: "Active Sale Value (₹)",
        field: "activeSaleValue",
        width: 170,
        minWidth: 140,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `₹${Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`;
        },
      },
      {
        headerName: "Inactive Sale Value (₹)",
        field: "inactiveSaleValue",
        width: 170,
        minWidth: 140,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (
            params.value == null ||
            params.value === "" ||
            Number(params.value) === 0
          )
            return "-";
          return `₹${Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`;
        },
      },
      {
        headerName: "Other Status Sale Value (₹)",
        field: "otherStatusSaleValue",
        width: 180,
        minWidth: 150,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end pr-3 font-black`;
          }
          return "font-medium text-xs text-right border-r border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (
            params.value == null ||
            params.value === "" ||
            Number(params.value) === 0
          )
            return "-";
          return `₹${Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`;
        },
      },
      {
        headerName: "Total Sale Value (₹)",
        field: "totalSaleValue",
        width: 190,
        minWidth: 160,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderLastClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !bg-sky-100 dark:!bg-sky-950/70 !text-sky-950 dark:!text-sky-100 !justify-end pr-3 !font-black border-r-0`;
          }
          // Highlight with soft blue cell background matching user reference image
          return "bg-sky-50 dark:bg-sky-950/40 font-black text-xs text-right text-sky-900 dark:text-sky-200 border-r-0 border-b border-slate-200 dark:border-slate-800 pr-3 !flex !items-center !justify-end";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "-";
          return `₹${Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`;
        },
      },
    ];
  }, [defaultHeaderClass, defaultHeaderLeftClass, defaultHeaderRightClass, defaultHeaderLastClass, pinnedTotalCellClass]);

  return (
    <div className="h-full w-full">
      <GridTable
        columnDefs={columnDefs}
        rowData={rowData}
        pinnedBottomRowData={pinnedBottomRowData}
        loading={isLoading}
        compact={true}
        headerHeight={44}
        height="100%"
        showToolbar={false}
        autoSizeColumns={false}
      />
    </div>
  );
};
