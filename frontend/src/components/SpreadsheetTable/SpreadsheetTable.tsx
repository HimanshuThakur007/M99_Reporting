import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUp,
  ArrowDown,
  Search,
} from "lucide-react";

export interface ColumnDef {
  field?: string;
  headerName: string;
  width?: string;
  align?: "left" | "right" | "center";
  valueFormatter?: (val: any, row: any) => string | React.ReactNode;
  cellClassRules?: { [className: string]: (val: any, row: any) => boolean };
  borderRight?: boolean;
  bgClass?: string;
}

export interface ColumnGroup {
  headerName: string;
  colSpan: number;
  bgClass?: string;
  textClass?: string;
  borderRight?: boolean;
}

interface SummaryConfig {
  targetConfig: {
    totalTarget: number;
    totalDays: number;
    noOfDaysGone: number;
    daysLeft: number;
    projectedSaleMonthEnd: number;
    tgtAchInEnd: number;
  };
  summaryData: {
    totalTtlValue: number;
    totalTgtAchPercent: number;
    toBeAchiveInVal: number;
    toBeAchiveInPercent: number;
    growthPercent: number;
  };
}

interface SpreadsheetTableProps {
  companyName: string;
  columnGroups?: ColumnGroup[];
  columns: ColumnDef[];
  rowData: any[];
  pinnedBottomRow?: any;
  extraPinnedRows?: any[];
  summaryConfig?: SummaryConfig;
  searchField?: string;
  enablePagination?: boolean;
  defaultPageSize?: number;
  toolbarActions?: React.ReactNode;
  rowHeight?: number;
}

const TableRow: React.FC<{
  rowData: any;
  columns: ColumnDef[];
  rowNum?: number;
  isPinned?: boolean;
  rowHeight?: number;
  style?: React.CSSProperties;
}> = ({ rowData, columns, rowNum, isPinned = false, rowHeight = 32, style }) => {
  const rowClasses = isPinned
    ? "h-9 bg-[#C6E0B4] dark:bg-[#193322] text-slate-950 dark:text-emerald-300 font-black border-t-2 border-t-slate-400 dark:border-t-emerald-800 sticky z-20 shadow-[0_-2px_4px_rgba(0,0,0,0.05)]"
    : "hover:bg-slate-50/80 dark:hover:bg-slate-800/60 border-b border-slate-200/70 dark:border-slate-800 transition-colors text-slate-800 dark:text-slate-200";

  const defaultCellBg = isPinned ? "bg-[#C6E0B4] dark:bg-[#193322]" : "";

  return (
    <tr
      style={{
        height: isPinned ? 36 : rowHeight,
        bottom: isPinned ? 0 : undefined,
        ...style,
      }}
      className={rowClasses}
    >
      {columns.map((col, cIdx) => {
        const borderClass = col.borderRight
          ? "border-r-2 border-r-slate-700 dark:border-r-slate-500"
          : "";
        const alignClass =
          col.align === "left"
            ? "text-left"
            : col.align === "right"
              ? "text-right"
              : "text-center";

        let rawVal = col.field ? rowData[col.field] : undefined;
        if (col.headerName === "S.No.") {
          rawVal = isPinned ? "" : rowNum;
        }

        const cellContent = col.valueFormatter
          ? col.valueFormatter(rawVal, rowData)
          : rawVal;

        let ruleClass = "";
        if (col.cellClassRules && !isPinned) {
          Object.entries(col.cellClassRules).forEach(([className, fn]) => {
            if (fn(rawVal, rowData)) {
              ruleClass += ` ${className}`;
            }
          });
        }

        const cellBgOverride = col.field ? rowData[`${col.field}_bgClass`] : (col.headerName === "S.No." ? rowData["sNo_bgClass"] : undefined);
        const bgClass = cellBgOverride || (isPinned ? defaultCellBg : (col.bgClass ? col.bgClass : defaultCellBg));

        return (
          <td
            key={cIdx}
            className={`border border-slate-300 dark:border-slate-800 px-3 ${alignClass} ${borderClass} ${bgClass} ${ruleClass}`}
          >
            {cellContent}
          </td>
        );
      })}
    </tr>
  );
};

export default function SpreadsheetTable({
  companyName,
  columnGroups,
  columns,
  rowData,
  pinnedBottomRow,
  extraPinnedRows,
  summaryConfig,
  searchField = "department",
  enablePagination = false,
  defaultPageSize = 50,
  toolbarActions,
  rowHeight = 32,
}: SpreadsheetTableProps) {
  // Local state for search, sort, pagination, and virtual scroll
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  // Virtual scrolling state
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(500);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Set up container size observer for virtual scrolling
  useEffect(() => {
    if (scrollContainerRef.current) {
      setContainerHeight(scrollContainerRef.current.clientHeight);
      const observer = new ResizeObserver((entries) => {
        if (entries[0]) {
          setContainerHeight(entries[0].contentRect.height);
        }
      });
      observer.observe(scrollContainerRef.current);
      return () => observer.disconnect();
    }
  }, []);

  // 1. Filtering
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return rowData;
    const term = searchTerm.toLowerCase().trim();
    return rowData.filter((row) => {
      const val = row[searchField];
      return String(val || "")
        .toLowerCase()
        .includes(term);
    });
  }, [rowData, searchTerm, searchField]);

  // Resolve pinnedBottomRow dynamically (could be a function of filteredData)
  const activePinnedBottomRow = useMemo(() => {
    if (typeof pinnedBottomRow === "function") {
      return pinnedBottomRow(filteredData);
    }
    return pinnedBottomRow;
  }, [pinnedBottomRow, filteredData]);

  // 2. Sorting
  const handleSort = (field?: string) => {
    if (!field) return;
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
    setCurrentPage(1);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  const sortedData = useMemo(() => {
    if (!sortField) return filteredData;
    const sorted = [...filteredData];
    sorted.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (typeof valA === "string") valA = valA.toLowerCase();
      if (typeof valB === "string") valB = valB.toLowerCase();

      if (valA < valB) return sortDirection === "asc" ? -1 : 1;
      if (valA > valB) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [filteredData, sortField, sortDirection]);

  // 3. Pagination or Virtualization
  const totalRows = sortedData.length;
  const totalPages = Math.ceil(totalRows / pageSize) || 1;

  // Pagination-based data
  const paginatedData = useMemo(() => {
    if (!enablePagination) return sortedData;
    const startIndex = (currentPage - 1) * pageSize;
    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, currentPage, pageSize, enablePagination]);

  // Virtualization-based indices (only calculated if pagination is disabled)
  const virtualConfig = useMemo(() => {
    if (enablePagination) {
      return {
        startIndex: 0,
        endIndex: paginatedData.length,
        topSpacerHeight: 0,
        bottomSpacerHeight: 0,
        visibleRows: paginatedData,
      };
    }

    // Calculate visible rows indices
    // Offset scroll top by header heights (36px + 32px + 40px = 108px)
    const relativeScrollTop = Math.max(0, scrollTop - 108);
    const startIndex = Math.max(
      0,
      Math.floor(relativeScrollTop / rowHeight) - 8,
    );
    const endIndex = Math.min(
      totalRows,
      Math.ceil((relativeScrollTop + containerHeight) / rowHeight) + 8,
    );

    const topSpacerHeight = startIndex * rowHeight;
    const bottomSpacerHeight = (totalRows - endIndex) * rowHeight;
    const visibleRows = sortedData.slice(startIndex, endIndex);

    return {
      startIndex,
      endIndex,
      topSpacerHeight,
      bottomSpacerHeight,
      visibleRows,
    };
  }, [
    enablePagination,
    scrollTop,
    containerHeight,
    totalRows,
    sortedData,
    paginatedData,
  ]);

  const { startIndex, topSpacerHeight, bottomSpacerHeight, visibleRows } =
    virtualConfig;

  // Handle page navigation
  const goToPage = (page: number) => {
    const p = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(p);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  // Helper to format currency
  const formatCurrency = (val: number) => {
    if (val === null || val === undefined) return "-";
    return `₹${Math.round(val).toLocaleString()}`;
  };

  return (
    <div className="flex flex-col flex-grow min-h-0 w-full h-full space-y-2.5">
      {/* Search and Table Pagination Controls Toolbar */}
      <div className="flex items-center justify-between gap-3 bg-slate-50/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl shrink-0">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative w-52 shrink-0">
            <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-slate-400">
              <Search size={12} />
            </span>
            <input
              type="text"
              placeholder={`Search ${searchField}...`}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
                if (scrollContainerRef.current) {
                  scrollContainerRef.current.scrollTop = 0;
                }
              }}
              className="w-full h-7 pl-7 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-primary transition-all shadow-3xs"
            />
          </div>
          {!enablePagination && (
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider truncate">
              ({totalRows} Rows)
            </span>
          )}
        </div>

        {/* Conditional Pagination or Custom Toolbar Actions */}
        {enablePagination ? (
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1">
              <button
                onClick={() => goToPage(1)}
                disabled={currentPage === 1}
                className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer disabled:cursor-not-allowed text-slate-600 dark:text-slate-300"
              >
                <ChevronsLeft size={12} className="text-slate-600 dark:text-slate-400" />
              </button>
              <button
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer disabled:cursor-not-allowed text-slate-600 dark:text-slate-300"
              >
                <ChevronLeft size={12} className="text-slate-600 dark:text-slate-400" />
              </button>
              <span className="text-[10.5px] font-black text-slate-500 dark:text-slate-400 px-2 uppercase tracking-wide">
                Page{" "}
                <span className="text-slate-800 dark:text-white font-extrabold">
                  {currentPage}
                </span>{" "}
                of{" "}
                <span className="text-slate-805 dark:text-slate-200 font-extrabold">
                  {totalPages}
                </span>
              </span>
              <button
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer disabled:cursor-not-allowed text-slate-600 dark:text-slate-300"
              >
                <ChevronRight size={12} className="text-slate-600 dark:text-slate-400" />
              </button>
              <button
                onClick={() => goToPage(totalPages)}
                disabled={currentPage === totalPages}
                className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer disabled:cursor-not-allowed text-slate-600 dark:text-slate-300"
              >
                <ChevronsRight size={12} className="text-slate-600 dark:text-slate-400" />
              </button>
            </div>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-750 mx-1" />

            <div className="flex items-center gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                Rows:
              </label>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-primary"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={500}>500</option>
              </select>
            </div>

            <span className="text-[10px] font-black text-slate-405 dark:text-slate-400 uppercase tracking-wider pl-1">
              Total: {totalRows}
            </span>
          </div>
        ) : (
          toolbarActions && (
            <div className="flex items-center gap-2.5 shrink-0">
              {toolbarActions}
            </div>
          )
        )}
      </div>

      {/* Grid Container */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-grow flex-1 min-h-0 relative overflow-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0d1424]"
        style={{ overflowAnchor: "none" }}
      >
        <table className="min-w-full border-collapse font-sans text-slate-805 text-xs table-fixed">
          <thead>
            {/* Row 1: Company Title Banner - Sticky */}
            <tr className="h-9">
              <th
                colSpan={columns.length}
                className="bg-[#1F4E78] text-[#FFFF00] font-black text-center text-sm border border-slate-350 tracking-wider sticky top-0 z-30"
              >
                {companyName}
              </th>
            </tr>
            {/* Row 2: Header Groups - Sticky (top-9 offset = 36px) */}
            {columnGroups && (
              <tr className="h-8">
                {columnGroups.map((group, gIdx) => {
                  const borderClass = group.borderRight
                    ? "border-r-2 border-r-slate-700"
                    : "";
                  const bgClass = group.bgClass || "bg-[#BDD7EE]";
                  const textClass = group.textClass || "text-[#1F4E78]";
                  return (
                    <th
                      key={gIdx}
                      colSpan={group.colSpan}
                      className={`${bgClass} ${textClass} font-bold text-center border border-slate-300 ${borderClass} px-3 sticky top-[36px] z-30`}
                      style={{ textAlign: gIdx === 0 ? "left" : "center" }}
                    >
                      {group.headerName}
                    </th>
                  );
                })}
              </tr>
            )}
            {/* Row 3: Column Headers - Sticky (top-17 offset = 68px) */}
            <tr className="h-10 text-[10px] font-black uppercase text-slate-900 leading-tight">
              {columns.map((col, cIdx) => {
                const borderClass = col.borderRight
                  ? "border-r-2 border-r-slate-700"
                  : "";
                const bgClass = col.bgClass || "bg-[#9BC2E6]";
                const alignClass =
                  col.align === "left"
                    ? "text-left"
                    : col.align === "right"
                      ? "text-right"
                      : "text-center";
                return (
                  <th
                    key={cIdx}
                    onClick={() => handleSort(col.field)}
                    className={`${bgClass} border border-slate-300 px-3 ${alignClass} ${borderClass} cursor-pointer hover:brightness-95 transition-all select-none sticky top-[68px] z-30`}
                    style={{ width: col.width }}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>{col.headerName}</span>
                      {sortField === col.field &&
                        (sortDirection === "asc" ? (
                          <ArrowUp size={10} className="shrink-0" />
                        ) : (
                          <ArrowDown size={10} className="shrink-0" />
                        ))}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="font-bold text-[10.5px] text-slate-900 dark:text-slate-100 bg-white dark:bg-[#0d1424] relative">
            {/* Top Virtual Spacer */}
            {topSpacerHeight > 0 && (
              <tr style={{ height: topSpacerHeight }}>
                <td
                  colSpan={columns.length}
                  className="p-0 border-none bg-transparent"
                ></td>
              </tr>
            )}

            {visibleRows.map((row, rIdx) => (
              <TableRow
                key={rIdx}
                rowData={row}
                columns={columns}
                rowNum={startIndex + rIdx + 1}
                rowHeight={rowHeight}
              />
            ))}

            {/* Bottom Virtual Spacer */}
            {bottomSpacerHeight > 0 && (
              <tr style={{ height: bottomSpacerHeight }}>
                <td
                  colSpan={columns.length}
                  className="p-0 border-none bg-transparent"
                />
              </tr>
            )}

            {/* Pinned Bottom TOTAL Row - Sticky */}
            {activePinnedBottomRow && (
              <TableRow
                rowData={activePinnedBottomRow}
                columns={columns}
                isPinned
                style={{ bottom: extraPinnedRows && extraPinnedRows.length > 0 ? extraPinnedRows.length * 36 : 0 }}
              />
            )}

            {/* Extra Pinned Bottom Rows (like Grand Total, Weekend Totals) */}
            {extraPinnedRows && extraPinnedRows.map((extraRow, eIdx) => {
              const bottomOffset = (extraPinnedRows.length - 1 - eIdx) * 36;
              return (
                <TableRow
                  key={eIdx}
                  rowData={extraRow}
                  columns={columns}
                  isPinned
                  style={{ bottom: bottomOffset }}
                />
              );
            })}

            {/* Excel lower summary Box 1 & Box 2 */}
            {summaryConfig && (
              <>
                {/* Spacers */}
                <tr className="h-4 bg-white dark:bg-[#070a13]">
                  <td
                    colSpan={columns.length}
                    className="border-none bg-white dark:bg-[#070a13]"
                  ></td>
                </tr>
                <tr className="h-4 bg-white dark:bg-[#070a13]">
                  <td
                    colSpan={columns.length}
                    className="border-none bg-white dark:bg-[#070a13]"
                  ></td>
                </tr>

                {/* Row 25: TGT (Box 1 Row 1) */}
                <tr className="h-8 bg-white dark:bg-[#070a13]">
                  <td className="border-none bg-white dark:bg-[#070a13]"></td>
                  <td className="border-l-2 border-t-2 border-l-slate-700 dark:border-l-slate-600 border-t-slate-700 dark:border-t-slate-600 border-r border-b border-slate-200 dark:border-slate-800 bg-[#E2F0D9] dark:bg-[#203816] text-left px-3 text-slate-900 dark:text-emerald-200 font-extrabold">
                    TGT
                  </td>
                  <td className="border-r-2 border-t-2 border-r-slate-700 dark:border-r-slate-600 border-t-slate-700 dark:border-t-slate-600 border-l border-b border-slate-200 dark:border-slate-800 bg-[#E2F0D9] dark:bg-[#203816] text-right px-3 text-slate-900 dark:text-emerald-200 font-black">
                    {formatCurrency(summaryConfig.targetConfig.totalTarget)}
                  </td>
                  <td
                    colSpan={columns.length - 3}
                    className="border-none bg-white dark:bg-[#070a13]"
                  ></td>
                </tr>

                {/* Row 26: TTL TGT ACH & TO BE ACHIVE IN VAL */}
                <tr className="h-8 bg-white dark:bg-[#070a13]">
                  <td className="border-none bg-white dark:bg-[#070a13]"></td>
                  <td className="border-l-2 border-l-slate-700 dark:border-l-slate-600 border-r border-t border-b border-slate-200 dark:border-slate-800 text-left px-3 font-extrabold text-slate-800 dark:text-slate-200">
                    TTL TGT ACH
                  </td>
                  <td className="border-r-2 border-r-slate-700 dark:border-r-slate-600 border-l border-t border-b border-slate-200 dark:border-slate-800 text-right px-3 font-black text-slate-800 dark:text-slate-200">
                    {formatCurrency(summaryConfig.summaryData.totalTtlValue)}
                  </td>
                  <td className="border-l-2 border-t-2 border-l-slate-700 dark:border-l-slate-600 border-t-slate-700 dark:border-t-slate-600 border-r border-b border-slate-200 dark:border-slate-800 bg-[#FCE4D6] dark:bg-[#3d2013] text-left px-3 text-slate-900 dark:text-amber-200 font-extrabold">
                    TO BE ACHIVE IN VAL
                  </td>
                  <td className="border-r-2 border-t-2 border-r-slate-700 dark:border-r-slate-600 border-t-slate-700 dark:border-t-slate-600 border-l border-b border-slate-200 dark:border-slate-800 bg-[#FCE4D6] dark:bg-[#3d2013] text-right px-3 text-slate-900 dark:text-amber-200 font-black">
                    {formatCurrency(summaryConfig.summaryData.toBeAchiveInVal)}
                  </td>
                  <td
                    colSpan={columns.length - 5}
                    className="border-none bg-white dark:bg-[#070a13]"
                  ></td>
                </tr>

                {/* Row 27: ACHIVED TILL DATE & TO BE ACHIVE IN % */}
                <tr className="h-8 bg-white dark:bg-[#070a13]">
                  <td className="border-none bg-white dark:bg-[#070a13]"></td>
                  <td className="border-l-2 border-l-slate-700 dark:border-l-slate-600 border-r border-t border-b border-slate-200 dark:border-slate-800 text-left px-3 font-extrabold text-slate-800 dark:text-slate-200">
                    ACHIVED TILL DATE
                  </td>
                  <td className="border-r-2 border-r-slate-700 dark:border-r-slate-600 border-l border-t border-b border-slate-200 dark:border-slate-800 text-right px-3 font-black text-slate-805 dark:text-slate-200">
                    {(
                      summaryConfig.summaryData.totalTgtAchPercent * 100
                    ).toFixed(2)}
                    %
                  </td>
                  <td className="border-l-2 border-l-slate-700 dark:border-l-slate-600 border-r border-t border-b border-slate-200 dark:border-slate-800 bg-[#BDD7EE] dark:bg-[#1e3a5f] text-left px-3 text-slate-900 dark:text-sky-200 font-extrabold">
                    TO BE ACHIVE IN %
                  </td>
                  <td className="border-r-2 border-r-slate-700 dark:border-r-slate-600 border-l border-t border-b border-slate-200 dark:border-slate-800 bg-[#BDD7EE] dark:bg-[#1e3a5f] text-right px-3 text-slate-900 dark:text-sky-200 font-black">
                    {(
                      summaryConfig.summaryData.toBeAchiveInPercent * 100
                    ).toFixed(2)}
                    %
                  </td>
                  <td
                    colSpan={columns.length - 5}
                    className="border-none bg-white dark:bg-[#070a13]"
                  ></td>
                </tr>

                {/* Row 28: TOTAL DAYS & Growth% (+/-) */}
                <tr className="h-8 bg-white dark:bg-[#070a13]">
                  <td className="border-none bg-white dark:bg-[#070a13]"></td>
                  <td className="border-l-2 border-l-slate-700 dark:border-l-slate-600 border-r border-t border-b border-slate-200 dark:border-slate-800 text-left px-3 font-extrabold text-slate-800 dark:text-slate-200">
                    TOTAL DAYS
                  </td>
                  <td className="border-r-2 border-r-slate-700 dark:border-r-slate-600 border-l border-t border-b border-slate-200 dark:border-slate-800 text-right px-3 font-black text-slate-805 dark:text-slate-200">
                    {summaryConfig.targetConfig.totalDays}
                  </td>
                  <td className="border-l-2 border-b-2 border-l-slate-700 dark:border-l-slate-600 border-b-slate-700 dark:border-b-slate-600 border-r border-t border-slate-200 dark:border-slate-800 bg-[#E2F0D9] dark:bg-[#203816] text-left px-3 text-slate-900 dark:text-emerald-200 font-extrabold">
                    Growth% (+/-)
                  </td>
                  {(() => {
                    const isNeg = summaryConfig.summaryData.growthPercent < 0;
                    const bgClass = isNeg ? "bg-[#FFC7CE] dark:bg-[#4d141b]" : "bg-[#C6EFCE] dark:bg-[#16381b]";
                    const textClass = isNeg
                      ? "text-[#9C0006] dark:text-rose-300"
                      : "text-[#006100] dark:text-emerald-300";
                    return (
                      <td
                        className={`border-r-2 border-b-2 border-r-slate-700 dark:border-r-slate-600 border-b-slate-700 dark:border-b-slate-600 border-l border-t border-slate-200 dark:border-slate-800 ${bgClass} ${textClass} text-right px-3 font-black`}
                      >
                        {summaryConfig.summaryData.growthPercent >= 0
                          ? "+"
                          : ""}
                        {(
                          summaryConfig.summaryData.growthPercent * 100
                        ).toFixed(2)}
                        %
                      </td>
                    );
                  })()}
                  <td
                    colSpan={columns.length - 5}
                    className="border-none bg-white dark:bg-[#070a13]"
                  ></td>
                </tr>

                {/* Row 29: NO OF DAYS GONE */}
                <tr className="h-8 bg-white dark:bg-[#070a13]">
                  <td className="border-none bg-white dark:bg-[#070a13]"></td>
                  <td className="border-l-2 border-l-slate-700 dark:border-l-slate-600 border-r border-t border-b border-slate-200 dark:border-slate-800 text-left px-3 font-extrabold text-slate-800 dark:text-slate-200">
                    NO OF DAYS GONE
                  </td>
                  <td className="border-r-2 border-r-slate-700 dark:border-r-slate-600 border-l border-t border-b border-slate-200 dark:border-slate-800 text-right px-3 font-black text-slate-805 dark:text-slate-200">
                    {summaryConfig.targetConfig.noOfDaysGone}
                  </td>
                  <td
                    colSpan={columns.length - 3}
                    className="border-none bg-white dark:bg-[#070a13]"
                  ></td>
                </tr>

                {/* Row 30: DAYS LEFT */}
                <tr className="h-8 bg-white dark:bg-[#070a13]">
                  <td className="border-none bg-white dark:bg-[#070a13]"></td>
                  <td className="border-l-2 border-l-slate-700 dark:border-l-slate-600 border-r border-t border-b border-slate-200 dark:border-slate-800 text-left px-3 font-extrabold text-slate-805 dark:text-slate-200">
                    DAYS LEFT
                  </td>
                  <td className="border-r-2 border-r-slate-700 dark:border-r-slate-600 border-l border-t border-b border-slate-200 dark:border-slate-800 text-right px-3 font-black text-slate-805 dark:text-slate-200">
                    {summaryConfig.targetConfig.daysLeft}
                  </td>
                  <td
                    colSpan={columns.length - 3}
                    className="border-none bg-white dark:bg-[#070a13]"
                  ></td>
                </tr>

                {/* Row 31: PROJECTED SALE MONTH END & Note */}
                <tr className="h-8 bg-white dark:bg-[#070a13]">
                  <td className="border-none bg-white dark:bg-[#070a13]"></td>
                  <td className="border-l-2 border-l-slate-700 dark:border-l-slate-600 border-r border-t border-b border-slate-200 dark:border-slate-800 text-left px-3 font-extrabold text-slate-850 dark:text-slate-200">
                    PROJECTED SALE MONTH END
                  </td>
                  <td className="border-r-2 border-r-slate-700 dark:border-r-slate-600 border-l border-t border-b border-slate-200 dark:border-slate-800 text-right px-3 font-black text-slate-805 dark:text-slate-200">
                    {formatCurrency(
                      summaryConfig.targetConfig.projectedSaleMonthEnd,
                    )}
                  </td>
                  <td
                    colSpan={columns.length - 3}
                    className="border border-slate-300 dark:border-slate-750 text-center text-[10px] font-black text-slate-900 dark:text-slate-200 bg-white dark:bg-slate-900"
                  >
                    Note:- Sale without Display, Packaging & Consumable Items
                  </td>
                </tr>

                {/* Row 32: TGT ACH IN END & Yellow Bar Row */}
                <tr className="h-8 bg-white dark:bg-[#070a13]">
                  <td className="border-none bg-white dark:bg-[#070a13]"></td>
                  <td className="border-l-2 border-b-2 border-l-slate-700 dark:border-l-slate-600 border-b-slate-700 dark:border-b-slate-600 border-r border-t border-slate-200 dark:border-slate-800 text-left px-3 font-extrabold text-slate-800 dark:text-slate-200">
                    TGT ACH IN END
                  </td>
                  <td className="border-r-2 border-b-2 border-r-slate-700 dark:border-r-slate-600 border-b-slate-700 dark:border-b-slate-600 border-l border-t border-slate-200 dark:border-slate-800 text-right px-3 font-black text-slate-805 dark:text-slate-200">
                    {(summaryConfig.targetConfig.tgtAchInEnd * 100).toFixed(2)}%
                  </td>
                  <td
                    colSpan={columns.length - 3}
                    className="border border-slate-300 dark:border-slate-750 bg-[#FFFF00] dark:bg-[#666600] h-8"
                  ></td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
