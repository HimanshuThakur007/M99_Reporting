import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { DayPicker, type DateRange } from "react-day-picker";
import {
  format,
  parseISO,
  isValid,
  subDays,
  startOfMonth,
  endOfMonth,
  subMonths,
} from "date-fns";
import { clampDateRange } from "../../utils/dateRangeHelpers";
import { Calendar, X } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import "react-day-picker/style.css";

export { clampDateRange };

export interface DateRangePickerProps {
  startDate: string; // YYYY-MM-DD or ""
  endDate: string; // YYYY-MM-DD or ""
  onChange: (startDate: string, endDate: string) => void;
  minDate?: string; // YYYY-MM-DD
  maxDate?: string; // YYYY-MM-DD
  maxRangeDays?: number; // Inclusive max days allowed
  placeholder?: string;
  className?: string;
}

export default function DateRangePicker({
  startDate,
  endDate,
  onChange,
  minDate,
  maxDate,
  maxRangeDays,
  placeholder = "Select date range...",
  className = "",
}: DateRangePickerProps) {
  const { isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const minDateObj = useMemo(() => {
    if (!minDate) return undefined;
    const d = parseISO(minDate);
    return isValid(d) ? d : undefined;
  }, [minDate]);

  const maxDateObj = useMemo(() => {
    if (!maxDate) return undefined;
    const d = parseISO(maxDate);
    return isValid(d) ? d : undefined;
  }, [maxDate]);

  const disabledMatchers = useMemo(() => {
    const matchers: any[] = [];
    if (minDateObj) matchers.push({ before: minDateObj });
    if (maxDateObj) matchers.push({ after: maxDateObj });
    return matchers.length > 0 ? matchers : undefined;
  }, [minDateObj, maxDateObj]);

  // Parse incoming YYYY-MM-DD strings into Date objects
  const selectedRange = useMemo<DateRange | undefined>(() => {
    const from = startDate ? parseISO(startDate) : undefined;
    const to = endDate ? parseISO(endDate) : undefined;
    const validFrom = from && isValid(from) ? from : undefined;
    const validTo = to && isValid(to) ? to : undefined;
    if (!validFrom && !validTo) return undefined;
    return { from: validFrom, to: validTo };
  }, [startDate, endDate]);

  // Reposition popover when opened
  useEffect(() => {
    if (!isOpen || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 660;
    const maxLeft = Math.max(8, window.innerWidth - popoverWidth - 12);
    setCoords({
      top: rect.bottom + 6,
      left: Math.min(rect.left, maxLeft),
    });
  }, [isOpen]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        popoverRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen]);

  const handleSelect = (range: DateRange | undefined) => {
    if (!range) {
      onChange("", "");
      return;
    }
    const nextStart = range.from ? format(range.from, "yyyy-MM-dd") : "";
    const toDate =
      range.from && (range.to || range.from)
        ? clampDateRange(range.from, range.to || range.from, maxRangeDays)
        : range.to;
    const nextEnd = toDate ? format(toDate, "yyyy-MM-dd") : nextStart;
    onChange(nextStart, nextEnd);
  };

  const applyPreset = (from: Date, to: Date) => {
    const clampedTo = clampDateRange(from, to, maxRangeDays);
    onChange(format(from, "yyyy-MM-dd"), format(clampedTo, "yyyy-MM-dd"));
    setIsOpen(false);
  };

  const presets = useMemo(() => {
    const today = new Date();
    const yesterday = subDays(today, 1);
    const lastMonth = subMonths(today, 1);
    const endToday = maxDateObj && today > maxDateObj ? maxDateObj : today;
    const raw = [
      { label: "Yesterday", from: yesterday, to: yesterday },
      { label: "Last 7 Days", from: subDays(yesterday, 6), to: yesterday },
      { label: "Last 15 Days", from: subDays(yesterday, 14), to: yesterday },
      { label: "This Month", from: startOfMonth(today), to: endToday },
      {
        label: "Last Month",
        from: startOfMonth(lastMonth),
        to: endOfMonth(lastMonth),
      },
      {
        label: "Last 2 Months",
        from: startOfMonth(subMonths(today, 1)),
        to: endToday,
      },
      {
        label: "Last 3 Months",
        from: startOfMonth(subMonths(today, 2)),
        to: endToday,
      },
      {
        label: "12 Nov 2026 – Till Now",
        from: new Date(2026, 10, 12),
        to: endToday,
      },
    ];
    return raw
      .filter((p) => (!minDateObj || p.to >= minDateObj) && (!maxDateObj || p.from <= maxDateObj))
      .map((p) => ({
        ...p,
        from: minDateObj && p.from < minDateObj ? minDateObj : p.from,
        to: maxDateObj && p.to > maxDateObj ? maxDateObj : p.to,
      }));
  }, [minDateObj, maxDateObj]);

  const displayLabel = useMemo(() => {
    if (selectedRange?.from && selectedRange?.to) {
      const f = format(selectedRange.from, "dd MMM yyyy");
      const t = format(selectedRange.to, "dd MMM yyyy");
      return f === t ? f : `${f} – ${t}`;
    }
    if (selectedRange?.from) {
      return `${format(selectedRange.from, "dd MMM yyyy")} – ...`;
    }
    return placeholder;
  }, [selectedRange, placeholder]);

  const hasValue = Boolean(startDate || endDate);

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full h-[30px] px-2.5 rounded-[3px] border flex items-center justify-between gap-2 text-[11px] transition-colors cursor-pointer ${
          isOpen
            ? "border-primary bg-white dark:bg-slate-900"
            : "border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f172a] hover:border-slate-400 dark:hover:border-slate-500"
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <Calendar
            size={12}
            className={
              hasValue
                ? "text-primary shrink-0"
                : "text-slate-400 dark:text-slate-500 shrink-0"
            }
          />
          <span
            className={`truncate ${
              hasValue
                ? "font-semibold text-slate-800 dark:text-slate-100"
                : "text-slate-400 dark:text-slate-500"
            }`}
          >
            {displayLabel}
          </span>
        </span>
        {hasValue && (
          <span
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              onChange("", "");
            }}
            className="text-slate-400 hover:text-rose-500 shrink-0 p-0.5 rounded"
            title="Clear dates"
          >
            <X size={12} />
          </span>
        )}
      </button>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: coords.top, left: coords.left }}
            className={`fixed z-[9999] rounded-xl border shadow-2xl flex flex-col sm:flex-row overflow-hidden animate-fadeIn ${
              isDark
                ? "bg-[#0f172a] border-slate-700 text-slate-100"
                : "bg-white border-slate-200 text-slate-800"
            }`}
          >
            {/* Quick Presets */}
            <div
              className={`flex sm:flex-col gap-1 p-2.5 border-b sm:border-b-0 sm:border-r overflow-x-auto ${
                isDark
                  ? "bg-slate-900/70 border-slate-800"
                  : "bg-slate-50 border-slate-200"
              }`}
            >
              <span className="hidden sm:block text-[9px] font-black uppercase tracking-wider text-slate-400 px-2 pb-1">
                Quick Range
              </span>
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.from, p.to)}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold text-left whitespace-nowrap transition-colors cursor-pointer ${
                    isDark
                      ? "hover:bg-slate-800 text-slate-300 hover:text-white"
                      : "hover:bg-white hover:shadow-2xs text-slate-600 hover:text-primary"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Calendar */}
            <div className="p-3">
              <DayPicker
                mode="range"
                selected={selectedRange}
                onSelect={handleSelect}
                disabled={disabledMatchers}
                captionLayout="dropdown"
                startMonth={minDateObj || new Date(2024, 0, 1)}
                endMonth={maxDateObj || new Date(new Date().getFullYear() + 1, 11, 31)}
                numberOfMonths={2}
                defaultMonth={selectedRange?.from || new Date()}
                className="text-xs rdp-compact"
              />
              <div
                className={`flex items-center justify-between pt-2 mt-2 border-t ${
                  isDark ? "border-slate-800" : "border-slate-100"
                }`}
              >
                <span className="text-[10px] text-slate-400">
                  {hasValue ? displayLabel : "Pick start and end date"}
                  {maxRangeDays ? ` (Max ${maxRangeDays} days)` : ""}
                </span>
                <div className="flex items-center gap-1.5">
                  {hasValue && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange("", "");
                        setIsOpen(false);
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="px-3 py-1 rounded-md text-[11px] font-bold bg-primary text-white hover:bg-primary-hover cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
