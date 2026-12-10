import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo, useState } from "react";
import {
  Image as ImageIcon,
  X,
} from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useNewLaunchItemPerformance } from "../hooks/useNewLaunchItemPerformance";

interface Props {
  state?: ReturnType<typeof useNewLaunchItemPerformance>;
}

export default function NewLaunchItemPerformanceReport({ state }: Props) {
  const defaultState = useNewLaunchItemPerformance();
  const {
    data,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title: string;
  } | null>(null);

  // Column definitions with the color-themed headers from the user reference
  const columnDefs: ColDef[] = useMemo(() => {
    // 1. Soft Sage Green Header (Item Information & Specifications)
    const sageHeaderClass =
      "bg-[#C8DFBA] dark:bg-[#1f3d2b] text-slate-900 dark:text-emerald-100 font-bold text-xs text-center border-r border-slate-300 dark:border-emerald-800 whitespace-normal leading-snug";

    const sageHeaderLeftClass =
      "bg-[#C8DFBA] dark:bg-[#1f3d2b] text-slate-900 dark:text-emerald-100 font-bold text-xs text-left border-r border-slate-300 dark:border-emerald-800 whitespace-normal leading-snug";

    // 2. Soft Gray Header (Pricing, Tax & Rates)
    const grayHeaderClass =
      "bg-[#E2E8F0] dark:bg-[#1e293b] text-slate-900 dark:text-slate-100 font-bold text-xs text-center border-r border-slate-300 dark:border-slate-700 whitespace-normal leading-snug";

    const grayHeaderRightClass =
      "bg-[#E2E8F0] dark:bg-[#1e293b] text-slate-900 dark:text-slate-100 font-bold text-xs text-right border-r border-slate-300 dark:border-slate-700 whitespace-normal leading-snug";

    // 3. Soft Green Header (Margins, Orders & Sales)
    const greenHeaderRightClass =
      "bg-[#C8DFBA] dark:bg-[#1f3d2b] text-slate-900 dark:text-emerald-100 font-bold text-xs text-right border-r border-slate-300 dark:border-emerald-800 whitespace-normal leading-snug";

    // 4. Vibrant Yellow with Red font Header (Launch timeline & Inventory stocks)
    const yellowHeaderRedTextClass =
      "bg-[#FEF08A] dark:bg-[#854d0e] text-[#b91c1c] dark:text-rose-200 font-black text-xs text-center border-r border-amber-300 dark:border-amber-700 whitespace-normal leading-tight";

    const yellowHeaderLastClass =
      "bg-[#FEF08A] dark:bg-[#854d0e] text-slate-900 dark:text-amber-100 font-black text-xs text-center border-r-0 whitespace-normal leading-tight";

    const pinnedTotalCellClass =
      "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

    return [
      {
        headerName: "S.NO.",
        field: "sno",
        width: 70,
        minWidth: 60,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: sageHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "";
          return String(Math.round(Number(params.value)));
        },
      },
      {
        headerName: "ITEM IMAGE",
        headerTooltip: "Item Product Thumbnail",
        field: "itemImage",
        width: 95,
        minWidth: 85,
        sortable: false,
        headerClass: sageHeaderClass,
        cellClass: () =>
          "border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-center p-1",
        cellRenderer: (params: any) => {
          if (params.node.isRowPinned()) return null;
          const url = params.value;
          const desc = params.data?.itemDescription || "Product Image";
          if (!url) {
            return (
              <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <ImageIcon size={15} />
              </div>
            );
          }
          return (
            <div
              className="relative group cursor-pointer"
              onClick={() => setPreviewImage({ url, title: desc })}
              title="Click to view image"
            >
              <img
                src={url}
                alt={desc}
                className="w-8 h-8 rounded-md object-cover border border-slate-200 dark:border-slate-700 shadow-2xs group-hover:scale-110 transition-transform"
                loading="lazy"
              />
            </div>
          );
        },
      },
      {
        headerName: "COMPANY NAME",
        headerTooltip: "Supplier / Brand Company Name",
        field: "companyName",
        width: 170,
        minWidth: 140,
        sortable: true,
        headerClass: sageHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "BARCODE",
        headerTooltip: "Item Barcode / EAN",
        field: "barcode",
        width: 140,
        minWidth: 120,
        sortable: true,
        headerClass: sageHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-bold font-mono text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM DESCRIPTION",
        headerTooltip: "Item Name & Details",
        field: "itemDescription",
        width: 250,
        minWidth: 200,
        sortable: true,
        headerClass: sageHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs tracking-wider`;
          }
          return "font-semibold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "DEPARTMENT",
        headerTooltip: "Department",
        field: "department",
        width: 150,
        minWidth: 130,
        sortable: true,
        headerClass: sageHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "CATEGORY",
        headerTooltip: "Category",
        field: "category",
        width: 160,
        minWidth: 130,
        sortable: true,
        headerClass: sageHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SUB CATEGORY",
        headerTooltip: "Sub Category",
        field: "subCategory",
        width: 160,
        minWidth: 130,
        sortable: true,
        headerClass: sageHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "MATERIAL",
        headerTooltip: "Product Material",
        field: "material",
        width: 120,
        minWidth: 100,
        sortable: true,
        headerClass: grayHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center uppercase";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "IMP / LOCAL",
        headerTooltip: "Import or Local Source",
        field: "impLocal",
        width: 110,
        minWidth: 90,
        sortable: true,
        headerClass: grayHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          const isImport = String(params.value).toUpperCase() === "IMPORT";
          return `font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 ${
            isImport
              ? "text-purple-700 dark:text-purple-300"
              : "text-blue-700 dark:text-blue-300"
          } !flex !items-center !justify-center uppercase`;
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "LAUNCHED MONTH",
        headerTooltip: "Launch Month (YY/MM)",
        field: "launchedMonth",
        width: 120,
        minWidth: 100,
        sortable: true,
        headerClass: grayHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "GST%",
        headerTooltip: "GST Tax Rate",
        field: "gstRate",
        width: 95,
        minWidth: 80,
        sortable: true,
        headerClass: grayHeaderClass,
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
        headerTooltip: "Basic Purchase Cost",
        field: "basicRate",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        headerClass: grayHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3`;
          }
          return "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "PUR RATE",
        headerTooltip: "Purchase Rate with Tax",
        field: "purRate",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        headerClass: grayHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3`;
          }
          return "font-medium text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "SALE RATE",
        headerTooltip: "Selling Rate (SP)",
        field: "saleRate",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        headerClass: grayHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3";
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
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        headerClass: grayHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "MARGIN Planned",
        headerTooltip: "Planned Margin %",
        field: "marginPlanned",
        width: 120,
        minWidth: 105,
        sortable: true,
        type: "numericColumn",
        headerClass: sageHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return `${params.value}%`;
        },
      },
      {
        headerName: "Actual MARGIN",
        headerTooltip: "Actual Realized Margin %",
        field: "actualMargin",
        width: 120,
        minWidth: 105,
        sortable: true,
        type: "numericColumn",
        headerClass: sageHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center text-emerald-700 dark:text-emerald-400 font-black`;
          }
          return "font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-400 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return `${Math.round(Number(params.value))}%`;
        },
      },
      {
        headerName: "PRICE RANGE",
        headerTooltip: "Price Bracket",
        field: "priceRange",
        width: 125,
        minWidth: 110,
        sortable: true,
        headerClass: sageHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "text-xs font-mono text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "OFFER",
        headerTooltip: "Promotional Scheme or Offer",
        field: "offer",
        width: 130,
        minWidth: 110,
        sortable: true,
        headerClass: sageHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "text-xs font-semibold text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-amber-700 dark:text-amber-300 !flex !items-center !justify-center uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "TOTAL ORDER",
        headerTooltip: "Total Ordered Quantity",
        field: "totalOrder",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        headerClass: greenHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3 text-primary dark:text-sky-400`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "NET SALE QTY",
        headerTooltip: "Net Quantity Sold",
        field: "netSaleQty",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        headerClass: greenHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3 text-blue-700 dark:text-blue-400`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-blue-700 dark:text-blue-300 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "NET SALE VALUE",
        headerTooltip: "Net Sales Value (₹)",
        field: "netSaleValue",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: greenHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3 text-emerald-700 dark:text-emerald-400 font-black`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "TOTAL CLOSING STK",
        headerTooltip: "Current Total Closing Stock Units",
        field: "totalClosingStk",
        width: 140,
        minWidth: 120,
        sortable: true,
        type: "numericColumn",
        headerClass: greenHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "TOTAL CLOSING STK VALUE",
        headerTooltip: "Total Closing Stock Value at SP",
        field: "totalClosingStkValue",
        width: 165,
        minWidth: 140,
        sortable: true,
        type: "numericColumn",
        headerClass: greenHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3`;
          }
          return "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "SALE THRU QTY%",
        headerTooltip: "Sell-Through Rate by Quantity %",
        field: "saleThruQtyPct",
        width: 130,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        headerClass: sageHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center text-primary font-black`;
          }
          return "font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-primary dark:text-sky-400 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return `${Number(params.value).toFixed(1)}%`;
        },
      },
      {
        headerName: "SALE THRU VALUE %",
        headerTooltip: "Sell-Through Rate by Value %",
        field: "saleThruValuePct",
        width: 135,
        minWidth: 115,
        sortable: true,
        type: "numericColumn",
        headerClass: sageHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center text-primary font-black`;
          }
          return "font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-primary dark:text-sky-400 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return `${Number(params.value).toFixed(1)}%`;
        },
      },
      {
        headerName: "FIRST GRN DATE (LAUNCHING DATE)",
        headerTooltip: "First GRN Date / Launching Date",
        field: "firstGrnDate",
        width: 175,
        minWidth: 150,
        sortable: true,
        headerClass: yellowHeaderRedTextClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-300 bg-amber-50/40 dark:bg-amber-950/20 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "FIRST SALE DATE",
        headerTooltip: "Date of First Recorded Store Sale",
        field: "firstSaleDate",
        width: 145,
        minWidth: 130,
        sortable: true,
        headerClass: yellowHeaderRedTextClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-300 bg-amber-50/40 dark:bg-amber-950/20 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "WH STK QTY",
        headerTooltip: "Current Warehouse Stock Units",
        field: "whStkQty",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        headerClass: yellowHeaderRedTextClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-300 bg-amber-50/40 dark:bg-amber-950/20 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "STR STK QTY",
        headerTooltip: "Current Store Stock Units",
        field: "strStkQty",
        width: 120,
        minWidth: 100,
        sortable: true,
        type: "numericColumn",
        headerClass: yellowHeaderRedTextClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-300 bg-amber-50/40 dark:bg-amber-950/20 !flex !items-center !justify-end !pr-3";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "DAYS TRADING",
        headerTooltip: "Total Trading Days Since Launch",
        field: "daysTrading",
        width: 130,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        headerClass: yellowHeaderLastClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} border-r-0 !justify-center`;
          }
          return "font-mono font-bold text-xs text-center border-r-0 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 bg-amber-50/40 dark:bg-amber-950/20 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return String(Math.round(Number(params.value)));
        },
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
            headerHeight={48}
            height="100%"
            showToolbar={false}
            autoSizeColumns={false}
          />
        </div>
      </div>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate pr-2">
                {previewImage.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-slate-50 dark:bg-slate-950">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-80 w-auto rounded-xl object-contain shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
