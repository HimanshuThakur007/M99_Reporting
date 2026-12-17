import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import type { ColDef } from "ag-grid-community";
import ErpLoader from "../ui/ErpLoader";

import type { AgGridTableProps } from "./grid.types";
import { exportExcel } from "../../services/exportExcel";
import { useGridApi } from "./useGridApi";
import GridToolbar from "./GridToolbar";
import { useTheme } from "../../context/ThemeContext";
import { registerRouteGridColumns } from "./columnVisibilityRegistry";
import "./gridModules";
import "./grid.css";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";
const rowFallbackIds = new WeakMap<object, string>();
let rowFallbackCounter = 0;

const GridTable = forwardRef<any, AgGridTableProps>(
  (
    {
      rowData = [],
      columnDefs = [],
      height = "500px",
      headerHeight,
      enableEditing = false,
      enableSelection = false,
      onCellValueChanged,
      pinnedTopRowData = [],
      pinnedBottomRowData = [],
      reportHeader = { RptName: "" },
      leftHeaders = [],
      rightHeaders = [],
      headerData = [],
      footerData = [],
      Caption,
      RptColWidthInfo = [],
      RptColAlignInfo = [],
      CPrintName = "",
      CAddress1 = "",
      CAddress2 = "",
      CAddress3 = "",
      CAddress4 = "",
      onRowClick,
      domLayout,
      selectedRowsHandler,
      onGridReady,
      onColumnMoved,
      onFilterChanged,
      compact = false,
      onLoadMore,
      rowClassRules,
      onBodyScroll,
      showToolbar = true,
      showColumnToggler = false,
      loading = false,
      isLoadingMore = false,
      autoSizeColumns = false,
      getRowId: customGetRowId,
    },
    ref,
  ) => {
    const gridRef = useRef<AgGridReact>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // Custom column show/hide state and helpers
    const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set());

    const toolbarColumns = useMemo(() => {
      const extractCols = (cols: any[]): { field: string; headerName: string }[] => {
        let result: { field: string; headerName: string }[] = [];
        cols.forEach((col: any) => {
          if (col.children && Array.isArray(col.children)) {
            result = result.concat(extractCols(col.children));
          } else if (col.field && col.field !== "action" && col.checkboxSelection !== true) {
            result.push({
              field: col.field,
              headerName: col.headerName || col.field,
            });
          }
        });
        return result;
      };
      return extractCols(columnDefs);
    }, [columnDefs]);

    const onToggleColumn = useCallback((field: string) => {
      setHiddenColumns((prev) => {
        const next = new Set(prev);
        if (next.has(field)) {
          next.delete(field);
        } else {
          next.add(field);
        }
        return next;
      });
    }, []);

    useEffect(() => {
      if (typeof window === "undefined" || toolbarColumns.length === 0) return;
      registerRouteGridColumns(
        window.location.pathname,
        toolbarColumns,
        hiddenColumns,
        onToggleColumn
      );
    }, [toolbarColumns, hiddenColumns, onToggleColumn]);

    const defaultColDef = useMemo<ColDef>(
      () => ({
        sortable: true,
        filter: true,
        resizable: true,
        editable: enableEditing,
        suppressMovable: true,
        tooltipValueGetter: (params: any) => {
          if (params.value === null || params.value === undefined || params.value === "") {
            return undefined;
          }
          return typeof params.value === "object" ? undefined : String(params.value);
        },
      }),
      [enableEditing],
    );

    const defaultRowClassRules = useMemo(
      () => ({
        "grid-group-header-row": (params: any) =>
          params.data && params.data.isHeader === true,
        ...rowClassRules,
      }),
      [rowClassRules],
    );

    const processedColumnDefs = useMemo(() => {
      const processCol = (col: any): any => {
        if (col.children && Array.isArray(col.children)) {
          return {
            ...col,
            children: col.children.map(processCol),
          };
        }

        const isActionCol = col.field === "action" || col.field === "actions";
        const isFixed =
          col.suppressSizeToFit ||
          isActionCol ||
          col.checkboxSelection === true;
        
        const headerText = col.headerName || col.field || "";
        const estimatedHeaderWidth = Math.ceil(headerText.length * 8.5 + 40);
        const calculatedMinWidth = Math.max(70, estimatedHeaderWidth);

        const isHidden = col.hide !== undefined ? col.hide : (col.field ? hiddenColumns.has(col.field) : false);

        const actionOverrides = isActionCol
          ? {
              filter: col.filter !== undefined ? col.filter : false,
              sortable: col.sortable !== undefined ? col.sortable : false,
              suppressHeaderMenuButton: true,
            }
          : {};

        if (col.flex !== undefined || isFixed) {
          return {
            ...col,
            ...actionOverrides,
            hide: isHidden,
            minWidth: col.minWidth !== undefined ? col.minWidth : calculatedMinWidth,
          };
        }

        if (col.width !== undefined && typeof col.width === "number") {
          return {
            ...col,
            ...actionOverrides,
            hide: isHidden,
            width: col.width,
            minWidth: col.minWidth !== undefined ? col.minWidth : col.width,
          };
        }

        if (autoSizeColumns) {
          return {
            ...col,
            ...actionOverrides,
            hide: isHidden,
            minWidth: col.minWidth !== undefined ? col.minWidth : calculatedMinWidth,
          };
        }

        return {
          ...col,
          ...actionOverrides,
          hide: isHidden,
          minWidth: col.minWidth !== undefined ? col.minWidth : calculatedMinWidth,
          flex: calculatedMinWidth,
        };
      };

      return columnDefs.map(processCol);
    }, [columnDefs, hiddenColumns]);

    const getRowId = useMemo(() => {
      if (customGetRowId) return customGetRowId;
      return (params: any) => {
        if (!params.data) return String(Math.random());
        if (params.node?.isRowPinned && params.node.isRowPinned()) {
          const pinLocation = params.node.rowPinned || "pinned";
          const pinKey = params.data.rowType || params.data.id || (params.node.rowIndex !== undefined ? params.node.rowIndex : Math.random());
          return `${pinLocation}-${pinKey}`;
        }
        if (params.data.id !== undefined && params.data.id !== null) {
          return String(params.data.id);
        }

        const parts: string[] = [];
        if (params.data.storeName !== undefined) parts.push(String(params.data.storeName));
        if (params.data.storeCode !== undefined) parts.push(String(params.data.storeCode));
        if (params.data.locationId !== undefined) parts.push(String(params.data.locationId));
        if (params.data.sku !== undefined) parts.push(String(params.data.sku));
        if (params.data.skuId !== undefined) parts.push(String(params.data.skuId));
        if (params.data.itemCode !== undefined) parts.push(String(params.data.itemCode));
        if (params.data.sno !== undefined && params.data.sno !== "") parts.push(String(params.data.sno));

        if (parts.length > 0) {
          return parts.join("-");
        }

        if (params.data.statusDate !== undefined)
          parts.push(String(params.data.statusDate));
        if (params.data.department !== undefined)
          parts.push(String(params.data.department));
        if (params.data.srNo !== undefined)
          parts.push(String(params.data.srNo));
        if (params.data.dayNumber !== undefined)
          parts.push(String(params.data.dayNumber));
        if (params.data.date !== undefined)
          parts.push(String(params.data.date));
        if (params.data.branchCode !== undefined)
          parts.push(String(params.data.branchCode));

        if (parts.length > 0) {
          return parts.join("-");
        }

        // Fast WeakMap fallback avoids expensive JSON.stringify on large row objects
        let fallbackId = rowFallbackIds.get(params.data);
        if (!fallbackId) {
          fallbackId = `row-${++rowFallbackCounter}`;
          rowFallbackIds.set(params.data, fallbackId);
        }
        return fallbackId;
      };
    }, [customGetRowId]);

    const exportColumnDefs = useMemo(() => {
      const filterVisible = (cols: any[]): any[] =>
        cols
          .filter((col: any) => col.field !== "action" && (!col.field || !hiddenColumns.has(col.field)) && !col.hide)
          .map((col: any) =>
            col.children && Array.isArray(col.children)
              ? { ...col, children: filterVisible(col.children) }
              : col
          );
      return filterVisible(columnDefs);
    }, [columnDefs, hiddenColumns]);

    const { onSelectionChanged, onGridFilterChanged } = useGridApi({
      gridRef,
      enableSelection,
      selectedRowsHandler,
      onFilterChanged,
    });

    const onExportExcel = () => {
      exportExcel({
        exportColumnDefs,
        rowData: rowData || [],
        pinnedBottomRowData,
        reportHeader,
        leftHeaders,
        rightHeaders,
        headerData,
        footerData,
        Caption,
        RptColWidthInfo,
        RptColAlignInfo,
        CPrintName,
        CAddress1,
        CAddress2,
        CAddress3,
        CAddress4,
      });
    };

    useImperativeHandle(ref, () => ({
      exportToExcel: onExportExcel,
    }));

    const { isDark } = useTheme();

    return (
      <div className="relative flex-grow min-h-0 flex flex-col w-full h-full">
        {(showToolbar || (showColumnToggler && toolbarColumns.length > 0)) && (
          <GridToolbar
            onExportExcel={onExportExcel}
            showExport={showToolbar}
            columns={toolbarColumns}
            hiddenColumns={hiddenColumns}
            onToggleColumn={onToggleColumn}
          />
        )}

        <div
          ref={containerRef}
          className={`table-responsive ${isDark ? "ag-theme-quartz-dark dark" : "ag-theme-quartz"} ${compact ? "ag-theme-erp-compact" : ""}`}
          style={{
            height,
            ...(headerHeight
              ? ({
                  "--grid-header-height": `${headerHeight}px`,
                } as React.CSSProperties)
              : {}),
          }}
        >
          <AgGridReact
            ref={gridRef}
            rowData={rowData}
            headerHeight={headerHeight}
            getRowId={getRowId}
            columnDefs={processedColumnDefs}
            defaultColDef={defaultColDef}
            suppressMovableColumns={true}
            rowClassRules={defaultRowClassRules}
            animateRows
            enableCellTextSelection
            enableBrowserTooltips
            rowModelType="clientSide"
            theme="legacy"
            loading={loading}
            loadingOverlayComponent={() => (
              <ErpLoader variant="section" message="Loading records..." />
            )}
            rowSelection={enableSelection ? "multiple" : "single"}
            onSelectionChanged={
              enableSelection ? onSelectionChanged : undefined
            }
            onCellValueChanged={onCellValueChanged}
            pinnedTopRowData={pinnedTopRowData}
            pinnedBottomRowData={pinnedBottomRowData}
            onRowDoubleClicked={
              onRowClick ? (event) => onRowClick(event) : undefined
            }
            domLayout={domLayout}
            onGridReady={(params) => {
              if (autoSizeColumns) {
                params.api.autoSizeAllColumns(false);
              } else {
                params.api.sizeColumnsToFit();
              }
              if (onGridReady) {
                onGridReady(params.api);
              }
            }}
            onFirstDataRendered={(params) => {
              if (autoSizeColumns) {
                params.api.autoSizeAllColumns(false);
              } else {
                params.api.sizeColumnsToFit();
              }
            }}
            onGridSizeChanged={(params) => {
              if (autoSizeColumns) {
                params.api.autoSizeAllColumns(false);
              } else {
                params.api.sizeColumnsToFit();
              }
            }}
            onColumnMoved={onColumnMoved}
            onFilterChanged={onGridFilterChanged}
            onBodyScroll={(event) => {
              const viewport =
                containerRef.current?.querySelector(".ag-body-viewport") ||
                containerRef.current?.querySelector(".ag-center-cols-viewport");
              if (viewport) {
                const isBottom =
                  viewport.scrollHeight -
                    viewport.scrollTop -
                    viewport.clientHeight <
                  20;
                if (isBottom && onLoadMore) {
                  onLoadMore();
                }
              }
              if (onBodyScroll) {
                onBodyScroll(event);
              }
            }}
          />
        </div>

        {/* Bottom infinite scroll loader */}
        {isLoadingMore && (
          <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-200 px-3 py-1.5 rounded-[4px] text-xs flex items-center gap-1.5 shadow-md z-50 border border-slate-300 dark:border-slate-700">
            <ErpLoader variant="inline" size={12} message="Loading more records..." />
          </div>
        )}
      </div>
    );
  },
);

export default GridTable;
