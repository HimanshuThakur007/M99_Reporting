import type { Workbook, Worksheet } from "exceljs";
import { getRouteHiddenColumns } from "../components/GridTable/columnVisibilityRegistry";

/**
 * Removes any columns from an ExcelJS worksheet whose header text matches
 * a column hidden via ColumnToggler on the current route.
 */
export function stripHiddenColumnsFromWorksheet(
  worksheet: Worksheet,
  extraHiddenHeaders?: Set<string>
) {
  const { headers } = getRouteHiddenColumns();
  const hiddenSet = new Set<string>(headers);
  if (extraHiddenHeaders) {
    extraHiddenHeaders.forEach((h) => hiddenSet.add(h.trim().toLowerCase()));
  }
  if (hiddenSet.size === 0) return;

  const colCount = worksheet.columnCount;
  if (!colCount) return;

  // Scan top 6 rows to locate header cells matching hidden column names
  const maxScanRows = Math.min(6, worksheet.rowCount || 0);
  const colsToRemove: number[] = [];

  for (let c = 1; c <= colCount; c++) {
    let matched = false;
    for (let r = 1; r <= maxScanRows; r++) {
      const cellVal = worksheet.getRow(r).getCell(c).value;
      const text =
        cellVal && typeof cellVal === "object" && "richText" in cellVal
          ? (cellVal as any).richText.map((t: any) => t.text).join("")
          : String(cellVal ?? "");
      const normalized = text.trim().toLowerCase();
      if (normalized && hiddenSet.has(normalized)) {
        matched = true;
        break;
      }
    }
    if (matched) {
      colsToRemove.push(c);
    }
  }

  // Splice from right to left so column indices stay valid
  for (let i = colsToRemove.length - 1; i >= 0; i--) {
    worksheet.spliceColumns(colsToRemove[i], 1);
  }
}

export function stripHiddenColumnsFromWorkbook(workbook: Workbook) {
  workbook.worksheets.forEach((ws) => stripHiddenColumnsFromWorksheet(ws));
}
