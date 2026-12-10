import React, { useState, useRef, useEffect } from "react";
import Button from "../ui/CustomButton";
import { FileSpreadsheet, Eye, ChevronDown } from "lucide-react";

interface ColumnItem {
  field: string;
  headerName: string;
}

interface GridToolbarProps {
  onExportExcel: () => void;
  showExport?: boolean;
  columns: ColumnItem[];
  hiddenColumns: Set<string>;
  onToggleColumn: (field: string) => void;
}

const GridToolbar: React.FC<GridToolbarProps> = ({
  onExportExcel,
  showExport = true,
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

  return (
      <div className="flex items-center justify-between px-3 py-1.5 bg-white dark:bg-[#0b1120] border-b border-slate-200 dark:border-slate-800 w-full">
      {/* Left side actions */}
      <div className="flex items-center gap-2">
        {showExport && (
          <Button
            variant="outline"
            size="sm"
            onClick={onExportExcel}
            className="flex items-center gap-1.5 rounded-[3px] bg-[#1a9b50] hover:bg-[#158042] text-white border-transparent cursor-pointer"
          >
            <FileSpreadsheet size={13} />
            <span>Export</span>
          </Button>
        )}
      </div>

      {/* Right side actions - Column Visibility dropdown */}
      {columns.length > 0 && (
        <div className="relative" ref={dropdownRef}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsOpen(!isOpen)}
            className="flex items-center gap-1.5 text-slate-600 hover:text-slate-800 hover:bg-slate-50 border-slate-200 cursor-pointer"
          >
            <Eye size={14} />
            <span>Columns</span>
            <ChevronDown
              size={12}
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
      )}
    </div>
  );
};

export default GridToolbar;
