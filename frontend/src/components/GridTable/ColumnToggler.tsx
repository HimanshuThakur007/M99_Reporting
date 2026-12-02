import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  useCallback,
} from "react";
import type { ColDef } from "ag-grid-community";
import Button from "../ui/CustomButton";
import { Eye, ChevronDown } from "lucide-react";
import { api } from "../../services/api";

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
  initialColumnDefs: ColDef[],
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
    return initialColumnDefs.map((col) => {
      const headerText = col.headerName || col.field || "";
      const estimatedHeaderWidth = Math.ceil(headerText.length * 8.5 + 40);
      const calculatedMinWidth = Math.max(100, estimatedHeaderWidth);

      const isHidden = col.field ? hiddenColumns.has(col.field) : false;

      return {
        ...col,
        hide: isHidden,
        minWidth:
          col.minWidth !== undefined ? col.minWidth : calculatedMinWidth,
      };
    });
  }, [initialColumnDefs, hiddenColumns]);

  const toolbarColumns = useMemo(() => {
    return initialColumnDefs
      .filter(
        (col) =>
          col.field && col.field !== "action" && col.checkboxSelection !== true,
      )
      .map((col) => ({
        field: col.field!,
        headerName: col.headerName || col.field!,
      }));
  }, [initialColumnDefs]);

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
