import { useMemo } from "react";
import { FileSpreadsheet, RefreshCw, Search } from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useItemDetails } from "../hooks/useItemDetails";

interface Props {
  state?: ReturnType<typeof useItemDetails>;
}

export default function ItemDetailsReport({ state }: Props) {
  const defaultState = useItemDetails();
  const {
    rowData,
    pinnedBottomRowData,
    departmentOptions,
    priceRangeOptions,
    importLocalOptions,
    searchQuery,
    setSearchQuery,
    departmentFilter,
    setDepartmentFilter,
    priceRangeFilter,
    setPriceRangeFilter,
    importLocalFilter,
    setImportLocalFilter,
    isLoading,
    refreshData,
    exportToExcel,
  } = state || defaultState;

  // Teal Header Classes matching PO Tracking structure and user reference colors
  const tealHeaderClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-center border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderLeftClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-left border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderRightClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-right border-r border-[#2d8fa2] dark:border-[#184a56] ag-header-cell-nowrap !whitespace-nowrap";

  const tealHeaderLastClass =
    "bg-[#3BA4BA] dark:bg-[#206070] text-white font-bold text-xs text-right border-r-0 ag-header-cell-nowrap !whitespace-nowrap";

  const pinnedTotalCellClass =
    "bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-100 font-black text-xs border-r border-slate-200 dark:border-slate-800 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 !flex !items-center";

  const columnDefs: ColDef[] = useMemo(() => {
    return [
      {
        headerName: "DEPARTMENT",
        field: "department",
        width: 170,
        minWidth: 150,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3.5`;
          }
          return "font-bold text-xs text-slate-900 dark:text-slate-100 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3.5 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "CATEGORY",
        field: "category",
        width: 170,
        minWidth: 150,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-semibold text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SUBCATEGORY",
        field: "subcategory",
        width: 180,
        minWidth: 160,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "MATERIAL",
        field: "material",
        width: 140,
        minWidth: 120,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "font-medium text-xs text-slate-600 dark:text-slate-400 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 uppercase truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "IMPORT/LOCAL",
        field: "importLocal",
        width: 130,
        minWidth: 110,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center uppercase";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM NAME",
        field: "itemName",
        width: 330,
        minWidth: 280,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3 !font-black !text-sky-700 dark:!text-sky-300`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM CODE",
        field: "itemCode",
        width: 150,
        minWidth: 130,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-mono font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "ITEM DESCRIPTION",
        field: "itemDescription",
        width: 330,
        minWidth: 280,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderLeftClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-start !pl-3`;
          }
          return "text-xs text-slate-600 dark:text-slate-400 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-start !pl-3 truncate";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SALE QTY",
        field: "saleQty",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "SALE VALUE",
        field: "saleValue",
        width: 130,
        minWidth: 115,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-black text-emerald-600 dark:text-emerald-400`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "STOCK QTY",
        field: "stockQty",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
      {
        headerName: "STOCK VALUE (CP)",
        field: "stockValueCp",
        width: 140,
        minWidth: 125,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-bold text-blue-600 dark:text-blue-400`;
          }
          return "font-medium text-xs text-slate-800 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "STOCK VALUE (SP)",
        field: "stockValueSp",
        width: 140,
        minWidth: 125,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5 font-black text-indigo-600 dark:text-indigo-400`;
          }
          return "font-semibold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "0.00";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "SALE RATE",
        field: "saleRate",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned() || params.value == null || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "PURCHASE RATE",
        field: "purchaseRate",
        width: 125,
        minWidth: 110,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned() || params.value == null || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "BASIC RATE",
        field: "basicRate",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-medium text-xs text-slate-700 dark:text-slate-300 border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned() || params.value == null || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "MRP",
        field: "mrp",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderRightClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-end !pr-3.5`;
          }
          return "font-bold text-xs text-slate-900 dark:text-white border-r border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.node.isRowPinned() || params.value == null || params.value === "")
            return "-";
          return Number(params.value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
        },
      },
      {
        headerName: "MRP PRICE RANGE",
        field: "mrpPriceRange",
        width: 150,
        minWidth: 130,
        sortable: true,
        suppressMovable: true,
        headerClass: tealHeaderClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} !justify-center`;
          }
          return "font-medium text-xs text-center border-r border-slate-200 dark:border-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 !flex !items-center !justify-center";
        },
        valueFormatter: (params: any) => String(params.value ?? ""),
      },
      {
        headerName: "SKU COUNT",
        field: "skuCount",
        width: 110,
        minWidth: 95,
        sortable: true,
        type: "numericColumn",
        suppressMovable: true,
        headerClass: tealHeaderLastClass,
        cellClass: (params: any) => {
          if (params.node.isRowPinned()) {
            return `${pinnedTotalCellClass} border-r-0 !justify-end !pr-3.5 font-black text-rose-600 dark:text-rose-400`;
          }
          return "font-bold text-xs text-slate-900 dark:text-white border-r-0 border-b border-slate-200 dark:border-slate-800 !flex !items-center !justify-end !pr-3.5";
        },
        valueFormatter: (params: any) => {
          if (params.value == null || params.value === "") return "1";
          return Number(params.value).toLocaleString("en-IN");
        },
      },
    ];
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Action Toolbar matching PO Tracking */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
          {/* Search Bar */}
          <div className="relative min-w-[180px] max-w-xs">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items, code..."
              className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3BA4BA]/40"
            />
          </div>

          {/* Department Filter */}
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3BA4BA]/40 cursor-pointer"
          >
            <option value="ALL">All Departments</option>
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          {/* Price Range Filter */}
          <select
            value={priceRangeFilter}
            onChange={(e) => setPriceRangeFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3BA4BA]/40 cursor-pointer"
          >
            <option value="ALL">All Price Ranges</option>
            {priceRangeOptions.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>

          {/* Sourcing Filter */}
          <select
            value={importLocalFilter}
            onChange={(e) => setImportLocalFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3BA4BA]/40 cursor-pointer"
          >
            <option value="ALL">All Sourcing</option>
            {importLocalOptions.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 ml-1">
            Showing <strong className="text-slate-800 dark:text-slate-200">{rowData.length}</strong> items
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshData}
            disabled={isLoading}
            title="Refresh Report Data"
            className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-3xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              size={13}
              className={isLoading ? "animate-spin text-[#3BA4BA]" : ""}
            />
          </button>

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
      </div>
    </div>
  );
}
