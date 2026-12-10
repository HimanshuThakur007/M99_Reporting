import ReportFilterBar from "../../../components/filters/ReportFilterBar";
import { useReportClientFilters } from "../../../hooks/useReportClientFilters";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import { useMemo, useState } from "react";
import {
  Image as ImageIcon,
  X,
} from "lucide-react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useOtpFormatLocal } from "../hooks/useOtpFormatLocal";

interface Props {
  state?: ReturnType<typeof useOtpFormatLocal>;
}

export default function OtpFormatLocalReport({ state }: Props) {
  const defaultState = useOtpFormatLocal();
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

  // Column definitions with multi-tier grouped colored headers
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    // Header Style Classes
    const navyHeaderClass =
      "bg-[#1e3a8a] text-white font-bold text-xs text-center border-r border-slate-600";
    const navyHeaderLeftClass =
      "bg-[#1e3a8a] text-white font-bold text-xs text-left border-r border-slate-600";
    const navyHeaderRightClass =
      "bg-[#1e3a8a] text-white font-bold text-xs text-right border-r border-slate-600";

    const blueHeaderRightClass =
      "bg-[#2563eb] text-white font-bold text-xs text-right border-r border-blue-400";

    const redHeaderRightClass =
      "bg-[#dc2626] text-white font-bold text-xs text-right border-r border-rose-400";

    const greenHeaderRightClass =
      "bg-[#15803d] text-white font-bold text-xs text-right border-r border-emerald-400";

    const yellowHeaderClass =
      "bg-[#fef08a] text-amber-950 font-black text-xs text-center border-r border-amber-300";

    const peachHeaderRightClass =
      "bg-[#fed7aa] text-amber-950 font-black text-xs text-right border-r border-amber-300";

    const greenActionHeaderClass =
      "bg-[#16a34a] text-white font-bold text-xs text-center border-r border-emerald-500";

    const pinnedTotalCellClass =
      "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

    return [
      {
        headerName: "ITEM SPECIFICATIONS",
        headerClass:
          "bg-[#0f172a] text-white font-black text-xs text-center border-r border-slate-700 uppercase tracking-wider py-1",
        children: [
          {
            headerName: "SR NO",
            field: "sno",
            width: 70,
            minWidth: 60,
            sortable: true,
            type: "numericColumn",
            suppressMovable: true,
            headerClass: navyHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-center`;
              return "font-semibold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
            },
            valueFormatter: (p: any) =>
              p.value ? String(Math.round(Number(p.value))) : "",
          },
          {
            headerName: "BARCODE",
            field: "barcode",
            width: 140,
            minWidth: 125,
            sortable: true,
            headerClass: navyHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-center`;
              return "font-mono font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-primary dark:text-sky-400 !flex !items-center !justify-center";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "IMAGE",
            field: "itemImage",
            width: 85,
            minWidth: 75,
            sortable: false,
            headerClass: navyHeaderClass,
            cellClass: () =>
              "border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-center p-1",
            cellRenderer: (params: any) => {
              if (params.node.isRowPinned()) return null;
              const url = params.value;
              const desc = params.data?.itemDescription || "Product";
              if (!url) {
                return (
                  <div className="w-8 h-8 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                    <ImageIcon size={14} />
                  </div>
                );
              }
              return (
                <div
                  className="cursor-pointer group"
                  onClick={() => setPreviewImage({ url, title: desc })}
                  title="Click to view full image"
                >
                  <img
                    src={url}
                    alt={desc}
                    className="w-8 h-8 rounded object-cover border border-slate-200 dark:border-slate-700 group-hover:scale-110 transition-transform"
                    loading="lazy"
                  />
                </div>
              );
            },
          },
          {
            headerName: "ITEM DESCRIPTION",
            field: "itemDescription",
            width: 250,
            minWidth: 200,
            sortable: true,
            headerClass: navyHeaderLeftClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs`;
              return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3 uppercase truncate";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "UOM",
            field: "uom",
            width: 70,
            minWidth: 60,
            sortable: true,
            headerClass: navyHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-center`;
              return "font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center uppercase";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "DEPARTMENT",
            field: "department",
            width: 150,
            minWidth: 130,
            sortable: true,
            headerClass: navyHeaderLeftClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-start !pl-3`;
              return "text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-start !pl-3 uppercase truncate";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "CATEGORY",
            field: "category",
            width: 150,
            minWidth: 130,
            sortable: true,
            headerClass: navyHeaderLeftClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-start !pl-3`;
              return "text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-start !pl-3 uppercase truncate";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "SUB CATEGORY",
            field: "subCategory",
            width: 150,
            minWidth: 130,
            sortable: true,
            headerClass: navyHeaderLeftClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-start !pl-3`;
              return "text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-start !pl-3 uppercase truncate";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "MRP",
            field: "mrp",
            width: 100,
            minWidth: 85,
            sortable: true,
            type: "numericColumn",
            headerClass: navyHeaderRightClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3`;
              return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "PUR RATE",
            headerTooltip: "Purchase Rate (Cost Price)",
            field: "purRate",
            width: 115,
            minWidth: 100,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-[#ea580c] text-white font-bold text-xs text-right border-r border-orange-400",
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3 bg-amber-50 dark:bg-amber-950/20 text-orange-900 dark:text-orange-200`;
              return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/25 text-orange-800 dark:text-orange-200 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value
                ? Number(p.value).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
                : "-",
          },
          {
            headerName: "BRAND",
            field: "brand",
            width: 130,
            minWidth: 110,
            sortable: true,
            headerClass: navyHeaderLeftClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-start !pl-3`;
              return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3 uppercase";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "GST %",
            field: "gstRate",
            width: 85,
            minWidth: 75,
            sortable: true,
            headerClass: navyHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-center`;
              return "text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "MARGIN %",
            field: "marginPct",
            width: 95,
            minWidth: 85,
            sortable: true,
            type: "numericColumn",
            headerClass: navyHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-center text-emerald-700 font-bold`;
              return "font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-400 !flex !items-center !justify-center";
            },
            valueFormatter: (p: any) =>
              p.value !== null && p.value !== undefined ? `${p.value}%` : "-",
          },
        ],
      },
      {
        headerName: "HISTORICAL MONTHLY SALES",
        headerClass:
          "bg-[#1e40af] text-white font-black text-xs text-center border-r border-blue-400 uppercase tracking-wider py-1",
        children: [
          {
            headerName: "FEB-25 QTY",
            field: "febSaleQty",
            width: 105,
            minWidth: 90,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "FEB-25 VAL",
            field: "febSaleVal",
            width: 115,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "MAR-25 QTY",
            field: "marSaleQty",
            width: 105,
            minWidth: 90,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "MAR-25 VAL",
            field: "marSaleVal",
            width: 115,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "APR-25 QTY",
            field: "aprSaleQty",
            width: 105,
            minWidth: 90,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "APR-25 VAL",
            field: "aprSaleVal",
            width: 115,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "MAY-25 QTY",
            field: "maySaleQty",
            width: 105,
            minWidth: 90,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "MAY-25 VAL",
            field: "maySaleVal",
            width: 115,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "L3M SALE QTY",
            headerTooltip: "Last 3 Months Total Sale Quantity",
            field: "l3mSaleQty",
            width: 120,
            minWidth: 100,
            sortable: true,
            type: "numericColumn",
            headerClass: redHeaderRightClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3 text-rose-700 dark:text-rose-400 font-black`;
              return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/20 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "L3M SALE VAL",
            headerTooltip: "Last 3 Months Total Sale Value (₹)",
            field: "l3mSaleVal",
            width: 135,
            minWidth: 115,
            sortable: true,
            type: "numericColumn",
            headerClass: redHeaderRightClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3 text-rose-700 dark:text-rose-400 font-black`;
              return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/20 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
        ],
      },
      {
        headerName: "CURRENT STOCK POSITION",
        headerClass:
          "bg-[#15803d] text-white font-black text-xs text-center border-r border-emerald-400 uppercase tracking-wider py-1",
        children: [
          {
            headerName: "WH CLS STK",
            field: "whClosingStk",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: greenHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "STR CLS STK",
            field: "storeClosingStk",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: greenHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "TOTAL CLS STK",
            field: "totalClosingStk",
            width: 120,
            minWidth: 100,
            sortable: true,
            type: "numericColumn",
            headerClass: greenHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3 text-emerald-700 font-bold`
                : "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-emerald-800 dark:text-emerald-300 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "TOTAL CLS VAL",
            field: "totalClosingStkVal",
            width: 130,
            minWidth: 110,
            sortable: true,
            type: "numericColumn",
            headerClass: greenHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3 text-emerald-700 font-bold`
                : "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "TRANSIT QTY",
            field: "transitQty",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: yellowHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3`;
              return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "TOTAL AVAIL STK",
            field: "totalAvailableStk",
            width: 130,
            minWidth: 110,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3 text-primary font-black`;
              return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-blue-50/70 dark:bg-blue-950/20 text-primary dark:text-sky-300 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "TOTAL AVAIL VAL",
            field: "totalAvailableStkVal",
            width: 140,
            minWidth: 120,
            sortable: true,
            type: "numericColumn",
            headerClass: blueHeaderRightClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3 text-primary font-black`;
              return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-blue-50/70 dark:bg-blue-950/20 text-primary dark:text-sky-300 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "DAILY ROS",
            headerTooltip: "Rate of Sale (Units per Day)",
            field: "dailyRos",
            width: 95,
            minWidth: 80,
            sortable: true,
            type: "numericColumn",
            headerClass: greenHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-center`
                : "font-semibold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toFixed(1) : "-",
          },
          {
            headerName: "DAYS COVER",
            headerTooltip: "Stock Days of Cover based on ROS",
            field: "daysOfCover",
            width: 105,
            minWidth: 90,
            sortable: true,
            type: "numericColumn",
            headerClass: yellowHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-center`;
              return "font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-amber-900 dark:text-amber-200 bg-amber-50/60 dark:bg-amber-950/20 !flex !items-center !justify-center";
            },
            valueFormatter: (p: any) =>
              p.value ? Math.round(Number(p.value)) : "-",
          },
        ],
      },
      {
        headerName: "MONTH 1 OTB (JUN)",
        headerClass:
          "bg-[#ea580c] text-white font-black text-xs text-center border-r border-orange-400 uppercase tracking-wider py-1",
        children: [
          {
            headerName: "TARGET QTY",
            field: "m1TargetSaleQty",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold text-xs text-right border-r border-slate-300",
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "TARGET VAL",
            field: "m1TargetSaleVal",
            width: 120,
            minWidth: 100,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold text-xs text-right border-r border-slate-300",
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "PENDING PO",
            field: "m1PendingPoQty",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: redHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3 text-rose-700`
                : "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/20 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "OTB QTY",
            headerTooltip: "Open-To-Buy Quantity",
            field: "m1OtbQty",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: peachHeaderRightClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3 text-amber-900 dark:text-amber-200 font-black bg-amber-100 dark:bg-amber-950/40`;
              return "font-black text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-100/70 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "OTB VALUE",
            headerTooltip: "Open-To-Buy Procurement Value (₹)",
            field: "m1OtbVal",
            width: 125,
            minWidth: 105,
            sortable: true,
            type: "numericColumn",
            headerClass: peachHeaderRightClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-end !pr-3 text-amber-900 dark:text-amber-200 font-black bg-amber-100 dark:bg-amber-950/40`;
              return "font-black text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-100/70 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200 !flex !items-center !justify-end !pr-3";
            },
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
        ],
      },
      {
        headerName: "MONTH 2 OTB (JUL)",
        headerClass:
          "bg-[#c2410c] text-white font-black text-xs text-center border-r border-orange-400 uppercase tracking-wider py-1",
        children: [
          {
            headerName: "TARGET QTY",
            field: "m2TargetSaleQty",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold text-xs text-right border-r border-slate-300",
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "OTB QTY",
            field: "m2OtbQty",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: peachHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3 font-black text-amber-900`
                : "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/25 text-amber-950 dark:text-amber-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "OTB VALUE",
            field: "m2OtbVal",
            width: 125,
            minWidth: 105,
            sortable: true,
            type: "numericColumn",
            headerClass: peachHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3 font-black text-amber-900`
                : "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/25 text-amber-950 dark:text-amber-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
        ],
      },
      {
        headerName: "MONTH 3 OTB (AUG)",
        headerClass:
          "bg-[#9a3412] text-white font-black text-xs text-center border-r border-orange-400 uppercase tracking-wider py-1",
        children: [
          {
            headerName: "TARGET QTY",
            field: "m3TargetSaleQty",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold text-xs text-right border-r border-slate-300",
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3`
                : "text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "OTB QTY",
            field: "m3OtbQty",
            width: 110,
            minWidth: 95,
            sortable: true,
            type: "numericColumn",
            headerClass: peachHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3 font-black text-amber-900`
                : "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/25 text-amber-950 dark:text-amber-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
          {
            headerName: "OTB VALUE",
            field: "m3OtbVal",
            width: 125,
            minWidth: 105,
            sortable: true,
            type: "numericColumn",
            headerClass: peachHeaderRightClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-end !pr-3 font-black text-amber-900`
                : "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/25 text-amber-950 dark:text-amber-200 !flex !items-center !justify-end !pr-3",
            valueFormatter: (p: any) =>
              p.value ? Number(p.value).toLocaleString("en-IN") : "-",
          },
        ],
      },
      {
        headerName: "DECISION & STATUS",
        headerClass:
          "bg-[#15803d] text-white font-black text-xs text-center border-r-0 uppercase tracking-wider py-1",
        children: [
          {
            headerName: "REMARKS",
            field: "remarks",
            width: 160,
            minWidth: 130,
            sortable: true,
            headerClass: greenActionHeaderClass,
            cellClass: (p: any) =>
              p.node.isRowPinned()
                ? `${pinnedTotalCellClass} !justify-start !pl-3`
                : "text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3 uppercase truncate",
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "ACTION",
            field: "action",
            width: 130,
            minWidth: 110,
            sortable: true,
            headerClass: greenActionHeaderClass,
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} !justify-center`;
              return "font-bold text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-emerald-800 dark:text-emerald-300 !flex !items-center !justify-center uppercase";
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
          {
            headerName: "ORDER STATUS",
            field: "orderStatus",
            width: 130,
            minWidth: 110,
            sortable: true,
            headerClass:
              "bg-[#16a34a] text-white font-bold text-xs text-center border-r-0",
            cellClass: (params: any) => {
              if (params.node.isRowPinned())
                return `${pinnedTotalCellClass} border-r-0 !justify-center`;
              const isApproved =
                String(params.value).toUpperCase() === "APPROVED";
              return `font-bold text-xs text-center border-r-0 border-b border-slate-200 dark:border-slate-800 ${
                isApproved
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-amber-700 dark:text-amber-300"
              } !flex !items-center !justify-center uppercase`;
            },
            valueFormatter: (p: any) => String(p.value ?? ""),
          },
        ],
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
            columnDefs={columnDefs as any}
            rowData={filteredData}
            pinnedBottomRowData={pinnedBottomRowData}
            loading={isLoading}
            compact={true}
            headerHeight={34}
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
