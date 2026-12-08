import { addDays, differenceInCalendarDays } from "date-fns";

/**
 * Clamp `to` date so the inclusive range [from, to] does not exceed `maxRangeDays`.
 */
export function clampDateRange(from: Date, to: Date, maxRangeDays?: number): Date {
  if (!maxRangeDays) return to;
  const span = differenceInCalendarDays(to, from) + 1;
  return span > maxRangeDays ? addDays(from, maxRangeDays - 1) : to;
}

/**
 * Resolve default startDate, endDate, and financial year for a target month.
 * Special case: Diwali (OCT-2026 / 2026-10 / 46 days) spans 1st Oct to 15th Nov;
 * all other months use a 1-month window.
 */
export function getDefaultDatesForMonth(monthYearStr?: string, targetDays?: number) {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  if (monthYearStr) {
    const ymMatch = monthYearStr.match(/(\d{4})[-_](\d{2})/);
    if (ymMatch) {
      year = parseInt(ymMatch[1], 10);
      month = parseInt(ymMatch[2], 10);
    } else {
      const match = monthYearStr.match(
        /(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[a-z]*[-_\s]*(\d{4})?/i
      );
      if (match) {
        const monthNames = [
          "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
          "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
        ];
        const mIdx = monthNames.indexOf(match[1].toUpperCase());
        if (mIdx !== -1) month = mIdx + 1;
        if (match[2]) year = parseInt(match[2], 10);
      }
    }
  }

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const startFy = month >= 4 ? year : year - 1;
  const finYear = `${startFy}${startFy + 1}`;

  const normalized = (monthYearStr || "").trim().toUpperCase();
  const isDiwali = normalized === "OCT-2026" || normalized === "2026-10" || targetDays === 46;
  if (isDiwali) {
    const endD = new Date(year, month - 1, 1 + 45);
    const diwaliEnd = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, "0")}-${String(endD.getDate()).padStart(2, "0")}`;
    const endDate = startDate <= todayStr && todayStr < diwaliEnd ? todayStr : diwaliEnd;
    return { startDate, endDate, finYear };
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const lastDayOfMonth = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const endDate = isCurrentMonth ? todayStr : lastDayOfMonth;

  return { startDate, endDate, finYear };
}

/**
 * Returns a dynamic 3-month range ending today (e.g., 2026-10-01 to 2026-12-07 on Dec 7).
 */
export function getDefaultLast3MonthsRange(): { startDate: string; endDate: string } {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return {
    startDate: fmt(start),
    endDate: fmt(today),
  };
}
