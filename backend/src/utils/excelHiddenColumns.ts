import type ExcelJS from "exceljs";

function parseHiddenHeaders(raw: unknown): Set<string> {
  if (!raw) return new Set();
  const arr = Array.isArray(raw) ? raw : [raw];
  return new Set(
    arr
      .flatMap((v) => String(v).split(","))
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function stripHiddenColumnsFromWorkbook(
  workbook: ExcelJS.Workbook,
  hiddenHeadersRaw: unknown
) {
  const hiddenSet = parseHiddenHeaders(hiddenHeadersRaw);
  if (hiddenSet.size === 0) return;

  for (const worksheet of workbook.worksheets) {
    const colCount = worksheet.columnCount;
    if (!colCount) continue;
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
      if (matched) colsToRemove.push(c);
    }

    for (let i = colsToRemove.length - 1; i >= 0; i--) {
      worksheet.spliceColumns(colsToRemove[i], 1);
    }
  }
}
