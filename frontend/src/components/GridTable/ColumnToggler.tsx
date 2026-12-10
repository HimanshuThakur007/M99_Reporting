import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  useCallback,
} from "react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import Button from "../ui/CustomButton";
import { Eye, ChevronDown } from "lucide-react";
import { api } from "../../services/api";
import { setRouteHiddenColumns } from "./columnVisibilityRegistry";

interface ColumnItem {
  field: string;
  headerName: string;
}

interface ColumnTogglerProps {
  columns: ColumnItem[];
  hiddenColumns: Set<string>;
  onToggleColumn: (field: string) => void;
}

export function useColumnVisibility(
  initialColumnDefs: (ColDef | ColGroupDef)[],
  storageKey?: string,
) {
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!storageKey) return;
    const loadSettings = async () => {
      try {
        const json = await api.get(`/reports/column-visibility`, {
          key: storageKey,
        });
        if (json && json.success && Array.isArray(json.data)) {
          console.log("Loaded column visibility from API:", json.data);
          setHiddenColumns(new Set(json.data));
        }
      } catch (err) {
        console.error("Failed to load column visibility from API:", err);
      }
    };

    loadSettings();
  }, [storageKey]);

  const onToggleColumn = useCallback(
    (field: string) => {
      setHiddenColumns((prev) => {
        const next = new Set(prev);
        if (next.has(field)) {
          next.delete(field);
        } else {
          next.add(field);
        }

        if (storageKey) {
          api
            .post("/reports/column-visibility", {
              key: storageKey,
              hiddenColumns: Array.from(next),
            })
            .catch((err) => {
              console.error("Failed to save column visibility to API:", err);
            });
        }

        return next;
      });
    },
    [storageKey],
  );

  const processedColumnDefs = useMemo(() => {
    const processCol = (col: ColDef | ColGroupDef): ColDef | ColGroupDef => {
      if ("children" in col && Array.isArray(col.children)) {
        return {
          ...col,
          children: col.children.map(processCol),
        };
      }
      const leaf = col as ColDef;
      const headerText = leaf.headerName || leaf.field || "";
      const estimatedHeaderWidth = Math.ceil(headerText.length * 8.5 + 40);
      const calculatedMinWidth = Math.max(80, estimatedHeaderWidth);
      const isHidden = leaf.field ? hiddenColumns.has(leaf.field) : false;

      return {
        ...leaf,
        hide: isHidden,
        minWidth:
          leaf.minWidth !== undefined ? leaf.minWidth : calculatedMinWidth,
      };
    };

    return initialColumnDefs.map(processCol);
  }, [initialColumnDefs, hiddenColumns]);

  const toolbarColumns = useMemo(() => {
    const items: ColumnItem[] = [];
    const collect = (cols: (ColDef | ColGroupDef)[], groupPrefix = "") => {
      for (const col of cols) {
        if ("children" in col && Array.isArray(col.children)) {
          const nextPrefix =
            col.headerName &&
            col.headerName !== "ITEM DETAILS" &&
            col.headerName !== "SUMMARY TOTALS"
              ? col.headerName.split(" ")[0]
              : "";
          collect(col.children, nextPrefix);
        } else {
          const leaf = col as ColDef;
          if (leaf.field && leaf.field !== "action" && leaf.checkboxSelection !== true) {
            const label = leaf.headerName || leaf.field;
            items.push({
              field: leaf.field,
              headerName: groupPrefix ? `${groupPrefix} · ${label}` : label,
            });
          }
        }
      }
    };
    collect(initialColumnDefs);
    return items;
  }, [initialColumnDefs]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hiddenHeaders = new Set<string>();
    for (const item of toolbarColumns) {
      if (hiddenColumns.has(item.field)) {
        hiddenHeaders.add(item.headerName);
        // Also strip "DD/MM/YYYY · " prefix if present
        const parts = item.headerName.split(" · ");
        if (parts.length > 1) hiddenHeaders.add(parts[parts.length - 1]);
      }
    }
    setRouteHiddenColumns(window.location.pathname, hiddenColumns, hiddenHeaders);
  }, [hiddenColumns, toolbarColumns]);

  return {
    columnDefs: processedColumnDefs,
    hiddenColumns,
    onToggleColumn,
    toolbarColumns,
  };
}

export const ColumnToggler: React.FC<ColumnTogglerProps> = ({
  columns,
  hiddenColumns,
  onToggleColumn,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  if (columns.length === 0) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        className="h-7 px-3 text-[10px] flex items-center gap-1.5 border-slate-200 text-slate-600 hover:text-slate-800 hover:bg-slate-50 cursor-pointer font-black shadow-3xs rounded-lg uppercase tracking-wider bg-white dark:bg-[#121b2d] dark:border-slate-800 dark:text-slate-350"
      >
        <Eye size={12} />
        <span>Columns</span>
        <ChevronDown
          size={10}
          className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </Button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-60 bg-white dark:bg-[#121b2d] border border-slate-250 dark:border-slate-800 rounded-xl shadow-lg z-50 p-2.5 max-h-72 overflow-y-auto animate-fadeIn">
          <div className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider px-1.5 pb-1.5 border-b border-slate-100 dark:border-slate-800 mb-1.5">
            Toggle Columns
          </div>
          <div className="space-y-1">
            {columns.map((col) => {
              const isVisible = !hiddenColumns.has(col.field);
              return (
                <label
                  key={col.field}
                  className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-350 transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={isVisible}
                    onChange={() => onToggleColumn(col.field)}
                    className="rounded border-slate-300 dark:border-slate-750 text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                  />
                  <span className="truncate">{col.headerName}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
