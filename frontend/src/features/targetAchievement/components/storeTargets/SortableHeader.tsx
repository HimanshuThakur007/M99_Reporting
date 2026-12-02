import React from "react";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import type {
  StoreTargetSortField,
  SortDirection,
} from "../../types/targetAchievement.types";

interface SortableHeaderProps {
  label: string;
  field: StoreTargetSortField;
  currentSortField: StoreTargetSortField | null;
  currentSortDirection: SortDirection;
  onSort: (field: StoreTargetSortField) => void;
  className?: string;
  align?: "left" | "center" | "right";
}

/**
 * Flicker-Free Sortable Table Header
 * Eliminates layout-thrashing transforms, brightness filters, and subpixel reflows.
 */
export const SortableHeader: React.FC<SortableHeaderProps> = React.memo(
  ({
    label,
    field,
    currentSortField,
    currentSortDirection,
    onSort,
    className = "",
    align = "left",
  }) => {
    const isSorted = currentSortField === field;

    return (
      <th
        onClick={() => onSort(field)}
        className={`py-2.5 px-3 font-bold select-none cursor-pointer transition-colors duration-100 ease-out ${className}`}
        title={`Sort by ${label} (${
          isSorted
            ? `Currently ${currentSortDirection.toUpperCase()} - click for ${
                currentSortDirection === "asc" ? "DESC" : "ASC"
              }`
            : "Click to sort"
        })`}
      >
        <div
          className={`flex items-center gap-1.5 ${
            align === "center"
              ? "justify-center"
              : align === "right"
              ? "justify-end"
              : "justify-start"
          }`}
        >
          <span>{label}</span>
          <span className="shrink-0 inline-flex items-center justify-center w-4 h-4">
            {isSorted ? (
              currentSortDirection === "asc" ? (
                <ArrowUp size={13} className="text-white drop-shadow-xs stroke-[2.5]" />
              ) : (
                <ArrowDown size={13} className="text-white drop-shadow-xs stroke-[2.5]" />
              )
            ) : (
              <ArrowUpDown size={12} className="opacity-40 hover:opacity-90 text-white" />
            )}
          </span>
        </div>
      </th>
    );
  }
);

SortableHeader.displayName = "SortableHeader";
