import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo } from "react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { usePoTracking } from "../hooks/usePoTracking";

interface Props {
  state?: ReturnType<typeof usePoTracking>;
}

export default function PoTrackingReport({ state }: Props) {
  const defaultState = usePoTracking();
  const {
    data,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  // Build Column Definitions with default application primary theme headers
  const columnDefs: ColDef[] = useMemo(() => {
    const defaultHeaderClass =
      "bg-primary text-white font-bold text-xs text-center border-r border-slate-600";

    const defaultHeaderLeftClass =
      "bg-primary text-white font-bold text-xs text-left border-r border-slate-600";

    const defaultHeaderRightClass =
      "bg-primary text-white font-bold text-xs text-right border-r border-slate-600";

    const defaultHeaderLastClass =
      "bg-primary text-white font-bold text-xs text-left border-r-0";

    const pinnedTotalCellClass =
      "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

    return [
      {
        headerName: "S.NO.",
        headerTooltip: "Serial Number",
        field: "sno",
        width: 80,
        minWidth: 70,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "";
          return String(Math.round(Number(params.value)));
        },
      },
      {
        headerName: "DEPARTMENT NAME",
        headerTooltip: "Department Name",
        field: "departmentName",
        width: 180,
        minWidth: 150,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "CATEGORY",
        headerTooltip: "Category",
        field: "category",
        width: 160,
        minWidth: 140,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SUB CATEGORY",
        headerTooltip: "Sub Category",
        field: "subCategory",
        width: 160,
        minWidth: 140,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM STATUS",
        headerTooltip: "Item Status",
        field: "itemStatus",
        width: 130,
        minWidth: 110,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          const val = String(params.value || "");
          const isAct = val.toUpperCase() === "ACTIVE";
          return `font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-center ${
            isAct ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500"
          }`;
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "IMP / LOCAL",
        headerTooltip: "Import or Local",
        field: "impLocal",
        width: 130,
        minWidth: 110,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "BARCODE",
        headerTooltip: "Barcode / EAN",
        field: "barcode",
        width: 150,
        minWidth: 130,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM DESCRIPTION",
        headerTooltip: "Item Description",
        field: "itemDescription",
        width: 280,
        minWidth: 220,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs tracking-wider`;
          }
          return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "PO NO",
        headerTooltip: "Purchase Order Number",
        field: "poNo",
        width: 140,
        minWidth: 120,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "PO DATE",
        headerTooltip: "Purchase Order Date",
        field: "poDate",
        width: 120,
        minWidth: 100,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "DELIVERY DATE",
        headerTooltip: "Expected Delivery Date",
        field: "deliveryDate",
        width: 130,
        minWidth: 110,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "BASIC RATE",
        headerTooltip: "Basic Rate",
        field: "basicRate",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PUR RATE",
        headerTooltip: "Purchase Rate",
        field: "purRate",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "SALE RATE",
        headerTooltip: "Sale Rate",
        field: "saleRate",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "MRP",
        headerTooltip: "Maximum Retail Price",
        field: "mrp",
        width: 110,
        minWidth: 90,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PO QTY",
        headerTooltip: "PO Quantity",
        field: "poQty",
        width: 130,
        minWidth: 105,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PO VALUE OF PUR RATE",
        headerTooltip: "PO Value on Purchase Rate",
        field: "poValueOfPurRate",
        width: 190,
        minWidth: 160,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PO VALUE OF SP",
        headerTooltip: "PO Value on Selling Price",
        field: "poValueOfSp",
        width: 180,
        minWidth: 150,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "GRN DATE",
        headerTooltip: "GRN Date",
        field: "grnDate",
        width: 120,
        minWidth: 100,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "GRN NO.",
        headerTooltip: "Goods Receipt Note Number",
        field: "grnNo",
        width: 130,
        minWidth: 110,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "GRN QTY",
        headerTooltip: "GRN Quantity",
        field: "grnQty",
        width: 130,
        minWidth: 105,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "GRN VALUE ON PUR",
        headerTooltip: "GRN Value on Purchase Rate",
        field: "grnValueOnPur",
        width: 190,
        minWidth: 160,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "GRN VALUE OF SP",
        headerTooltip: "GRN Value on Selling Price",
        field: "grnValueOfSp",
        width: 180,
        minWidth: 150,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "FILL RATE",
        headerTooltip: "Fill Rate Percentage",
        field: "fillRate",
        width: 120,
        minWidth: 100,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? "-"),
      },
      {
        headerName: "SHORT QTY",
        headerTooltip: "Short Quantity",
        field: "shortQty",
        width: 130,
        minWidth: 105,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PENDING P.O QTY",
        headerTooltip: "Pending Purchase Order Quantity",
        field: "pendingPoQty",
        width: 160,
        minWidth: 130,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PENDING VALUE OF SP",
        headerTooltip: "Pending PO Value on Selling Price",
        field: "pendingValueOfSp",
        width: 190,
        minWidth: 160,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "CANCEL P.O QTY",
        headerTooltip: "Cancelled PO Quantity",
        field: "cancelPoQty",
        width: 150,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-600 dark:text-rose-400 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "CANCEL P.O DATE",
        headerTooltip: "PO Cancellation Date",
        field: "cancelPoDate",
        width: 150,
        minWidth: 120,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ASN NO.",
        headerTooltip: "Advance Shipping Notice Number",
        field: "asnNo",
        width: 120,
        minWidth: 100,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ASN QTY",
        headerTooltip: "Advance Shipping Notice Quantity",
        field: "asnQty",
        width: 130,
        minWidth: 105,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "Q.C REJECTION QTY",
        headerTooltip: "Quality Control Rejection Quantity",
        field: "qcRejectionQty",
        width: 170,
        minWidth: 140,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-600 dark:text-rose-400 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "Q.C REJECTION VALUE OF PUR",
        headerTooltip: "QC Rejection Value on Purchase Rate",
        field: "qcRejectionValueOfPur",
        width: 230,
        minWidth: 190,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "Q.C REJECTION VALUE OF SP",
        headerTooltip: "QC Rejection Value on Selling Price",
        field: "qcRejectionValueOfSp",
        width: 220,
        minWidth: 185,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "UNDER QC IN WAREHOUSE GODOWN",
        headerTooltip: "Under QC Quantity in Warehouse Godown",
        field: "underQcWarehouse",
        width: 260,
        minWidth: 210,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 !font-black !text-xs`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "REJECTION %",
        headerTooltip: "Rejection Percentage",
        field: "rejectionPercent",
        width: 140,
        minWidth: 115,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-600 dark:text-rose-400 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? "-"),
      },
      {
        headerName: "LAST PURCHASE DATE",
        headerTooltip: "Last Purchase Date",
        field: "lastPurchaseDate",
        width: 180,
        minWidth: 145,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "REMARK",
        headerTooltip: "Remarks / Quality Issues",
        field: "remark",
        width: 190,
        minWidth: 150,
        sortable: true,
        headerClass: defaultHeaderLastClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} border-r-0 !justify-start !pl-3.5`;
          }
          return "text-xs text-left border-r-0 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-start !pl-3.5 truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
    ];
  }, []);

  const { localFilters, filteredData, capabilities } = useReportClientFilters(data);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        showFiltersBar={localFilters.showFiltersBar}
        onToggleFilters={() => localFilters.setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={localFilters.activeFiltersCount}
        onRefresh={refreshData}
        isRefreshing={isLoading}
        refreshDisabled={isLoading}
        onExport={exportToExcel}
      />

      {/* Main Grid View on Card */}
      <ReportFilterBar
        show={localFilters.showFiltersBar}
        values={localFilters.draft}
        applied={localFilters.applied}
        onChange={localFilters.setDraft}
        onApply={localFilters.apply}
        onReset={localFilters.reset}
        onRemoveApplied={localFilters.removeAppliedFilter}
        onClose={() => localFilters.setShowFiltersBar(false)}
        hasPendingChanges={localFilters.hasPendingChanges}
        activeFiltersCount={localFilters.activeFiltersCount}
        showDateRange={capabilities.showDateRange}
        showBranches={capabilities.showBranches}
        showDepartments={capabilities.showDepartments}
        showCategories={capabilities.showCategories}
        showSubcategories={capabilities.showSubcategories}
        showSourcing={capabilities.showSourcing}
        showItemCode={capabilities.showItemCode}
        showStatus={false}
      />
      <div className="flex-1 min-h-0 relative">
        <div className="h-full w-full bg-white dark:bg-[#070a13] overflow-hidden flex flex-col">
          <GridTable
            columnDefs={columnDefs}
            rowData={filteredData}
            pinnedBottomRowData={pinnedBottomRowData}
            loading={isLoading}
            compact={true}
            headerHeight={44}
            height="100%"
            showToolbar={false}
            autoSizeColumns={false}
          />
        </div>
      </div>
    </div>
  );
}
