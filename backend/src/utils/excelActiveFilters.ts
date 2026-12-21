import type ExcelJS from "exceljs";

export interface ActiveFilterEntry {
  label: string;
  value?: unknown;
}

function normalizeFilterValue(val: unknown): string {
  if (val === undefined || val === null) return "";
  if (Array.isArray(val)) {
    const parts = val
      .map((v) => {
        if (v && typeof v === "object" && "label" in v) return String((v as any).label ?? "");
        if (v && typeof v === "object" && "value" in v) return String((v as any).value ?? "");
        return String(v ?? "");
      })
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.join(", ");
  }
  if (typeof val === "boolean") return val ? "Yes" : "";
  return String(val).trim();
}

/**
 * Formats an ordered list of filter entries into a readable summary string
 * for Excel report headers.
 */
export function formatActiveFiltersSummary(entries: ActiveFilterEntry[]): string {
  const parts: string[] = [];
  for (const entry of entries) {
    const text = normalizeFilterValue(entry.value);
    if (text) {
      parts.push(`${entry.label}: ${text}`);
    }
  }
  return parts.length > 0
    ? `Active Filters: ${parts.join("  |  ")}`
    : "Active Filters: None (All Data)";
}

/**
 * Appends a styled, merged "Active Filters" banner row to an ExcelJS worksheet.
 * Works for both standard Workbook and streaming WorkbookWriter worksheets.
 */
export function addActiveFiltersRow(
  worksheet: ExcelJS.Worksheet,
  filterSummary: string,
  colCount: number,
  options?: { streaming?: boolean },
): ExcelJS.Row {
  const row = worksheet.addRow([filterSummary]);
  const safeCols = Math.max(1, colCount);
  if (safeCols > 1) {
    worksheet.mergeCells(row.number, 1, row.number, safeCols);
  }
  const approxLines = Math.max(1, Math.ceil(filterSummary.length / Math.max(60, safeCols * 12)));
  row.height = Math.min(60, 18 + approxLines * 10);

  const cell = row.getCell(1);
  cell.font = {
    name: "Arial",
    size: 9,
    bold: true,
    italic: true,
    color: { argb: "FF1E293B" },
  };
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF1F5F9" },
  };
  cell.alignment = {
    vertical: "middle",
    horizontal: "left",
    wrapText: true,
  };
  cell.border = {
    top: { style: "thin", color: { argb: "FFCBD5E1" } },
    bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
    left: { style: "thin", color: { argb: "FFCBD5E1" } },
    right: { style: "thin", color: { argb: "FFCBD5E1" } },
  };

  if (options?.streaming) {
    row.commit();
  }
  return row;
}

/**
 * Inserts a styled "Active Filters" banner row at Row 1 of a standard (non-streaming)
 * ExcelJS worksheet that has no pre-existing merged cells.
 */
export function prependActiveFiltersRow(
  worksheet: ExcelJS.Worksheet,
  filterSummary: string,
  colCount: number,
): ExcelJS.Row {
  worksheet.spliceRows(1, 0, [filterSummary]);
  const row = worksheet.getRow(1);
  const safeCols = Math.max(1, colCount);
  if (safeCols > 1) {
    worksheet.mergeCells(1, 1, 1, safeCols);
  }
  const approxLines = Math.max(1, Math.ceil(filterSummary.length / Math.max(60, safeCols * 12)));
  row.height = Math.min(60, 18 + approxLines * 10);

  const cell = row.getCell(1);
  cell.font = {
    name: "Arial",
    size: 9,
    bold: true,
    italic: true,
    color: { argb: "FF1E293B" },
  };
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF1F5F9" },
  };
  cell.alignment = {
    vertical: "middle",
    horizontal: "left",
    wrapText: true,
  };
  cell.border = {
    top: { style: "thin", color: { argb: "FFCBD5E1" } },
    bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
    left: { style: "thin", color: { argb: "FFCBD5E1" } },
    right: { style: "thin", color: { argb: "FFCBD5E1" } },
  };
  return row;
}
