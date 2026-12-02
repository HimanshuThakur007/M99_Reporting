import { useMemo } from "react";
import {
  FileSpreadsheet,
  RefreshCw,
  Search,
  Package,
  Layers,
  IndianRupee,
} from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useLastGrn } from "../hooks/useLastGrn";

interface Props {
  state?: ReturnType<typeof useLastGrn>;
}

export default function LastGrnReport({ state }: Props) {
  const defaultState = useLastGrn();
  const {
    data,
    searchQuery,
    setSearchQuery,
    branchFilter,
    setBranchFilter,
    branchOptions,
    venCodeFilter,
    setVenCodeFilter,
    venCodeOptions,
    summaryMetrics,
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
        headerName: "SNO.",
        headerTooltip: "Serial Number",
        field: "sno",
        width: 75,
        minWidth: 65,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: defaultHeaderClass,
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
        headerName: "VEN CODE",
        headerTooltip: "Vendor Department / Category Code",
        field: "venCode",
        width: 175,
        minWidth: 150,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase tracking-wide truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "BRANCH NAME",
        headerTooltip: "Receiving Branch / Warehouse Name",
        field: "branchName",
        width: 180,
        minWidth: 150,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM CODE",
        headerTooltip: "Item Code / EAN Barcode",
        field: "itemCode",
        width: 155,
        minWidth: 135,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-bold font-mono text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM DESCRIPTION",
        headerTooltip: "Item Description & Specification",
        field: "itemDescription",
        width: 290,
        minWidth: 220,
        sortable: true,
        headerClass: defaultHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs tracking-wider`;
          }
          return "font-medium text-xs text-left border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "TOTAL QTY",
        headerTooltip: "Total GRN Quantity Received",
        field: "totalQty",
        width: 130,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs text-primary dark:text-sky-400`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-4";
        },
        valueFormatter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "NET AMOUNT",
        headerTooltip: "Net Invoice / GRN Amount (₹)",
        field: "netAmount",
        width: 155,
        minWidth: 130,
        sortable: true,
        type: "numericColumn",
        headerClass: defaultHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-4 !font-black !text-xs text-emerald-700 dark:text-emerald-400`;
          }
          return "font-bold text-xs text-right border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 !flex !items-center !justify-end !pr-4";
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
        headerName: "BILL DATE",
        headerTooltip: "Vendor Bill / Invoice Date",
        field: "billDate",
        width: 135,
        minWidth: 115,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium font-mono text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "LAST PURCHASE DATE",
        headerTooltip: "Last Purchase Date for this Item",
        field: "lastPurchaseDate",
        width: 170,
        minWidth: 145,
        sortable: true,
        headerClass: defaultHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          // Highlight with warm accent peach tint reflecting the uploaded reference
          return "font-bold font-mono text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/25 text-amber-900 dark:text-amber-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "PARTY NAME",
        headerTooltip: "Vendor / Supplier / Party Name",
        field: "partyName",
        width: 330,
        minWidth: 260,
        sortable: true,
        headerClass: defaultHeaderLastClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} border-r-0 !justify-start !pl-3.5`;
          }
          return "font-semibold text-xs text-left border-r-0 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
    ];
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Action Toolbar */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        {/* Left Side: Summary Badges */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Total Items */}
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750 text-slate-600 dark:text-slate-300 shadow-3xs">
            <Package size={13} className="text-slate-400 shrink-0" />
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Items:
            </span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {summaryMetrics.totalItems}
            </span>
          </div>

          {/* Total Qty */}
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 shadow-3xs">
            <Layers size={13} className="text-blue-500 shrink-0" />
            <span className="text-[11px] font-medium text-blue-700/80 dark:text-blue-400">
              Total Qty:
            </span>
            <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
              {summaryMetrics.totalQty.toLocaleString("en-IN")}
            </span>
          </div>

          {/* Total Net Amount */}
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 shadow-3xs">
            <IndianRupee size={13} className="text-emerald-500 shrink-0" />
            <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-400">
              Net Amount:
            </span>
            <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
              ₹{summaryMetrics.totalNetAmount.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        </div>

        {/* Right Side: Filters, Search, Refresh, Export */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Vendor Filter */}
          {venCodeOptions.length > 2 && (
            <select
              value={venCodeFilter}
              onChange={(e) => setVenCodeFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary shadow-3xs cursor-pointer"
            >
              <option value="ALL">All Categories</option>
              {venCodeOptions
                .filter((v) => v !== "ALL")
                .map((ven) => (
                  <option key={ven} value={ven}>
                    {ven}
                  </option>
                ))}
            </select>
          )}

          {/* Branch Filter */}
          {branchOptions.length > 2 && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary shadow-3xs cursor-pointer"
            >
              <option value="ALL">All Branches</option>
              {branchOptions
                .filter((b) => b !== "ALL")
                .map((branch) => (
                  <option key={branch} value={branch}>
                    {branch}
                  </option>
                ))}
            </select>
          )}

          {/* Search Input */}
          <div className="relative flex items-center">
            <Search
              size={13}
              className="absolute left-2.5 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Item, Party, Barcode..."
              className="h-8 pl-8 pr-3 rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-primary shadow-3xs w-52 transition-all"
            >
            </input>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={refreshData}
            disabled={isLoading}
            title="Refresh Report Data"
            className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-3xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              size={13}
              className={isLoading ? "animate-spin text-primary" : ""}
            />
          </button>

          {/* Export to Excel */}
          <button
            type="button"
            onClick={exportToExcel}
            className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            title="Export to Excel (.xlsx)"
          >
            <FileSpreadsheet size={13} />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Main Grid View on Card */}
      <div className="flex-1 min-h-0 relative pt-1">
        <div className="h-full w-full rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs bg-white dark:bg-[#0d1424] overflow-hidden flex flex-col">
          <GridTable
            columnDefs={columnDefs}
            rowData={data}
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
