import prisma from "../../../../database/prisma";
import { summaryCache } from "../../../../utils/cache";
import { withDbRetry } from "../../../../utils/syncDbHelpers";

export function escapeString(val: string): string {
  return val.replace(/'/g, "''");
}

export function formatDate(date: Date): string {
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function formatSqlValue(val: any): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") return String(val);
  if (val instanceof Date) return `'${formatDate(val)}'`;
  if (typeof val === "boolean") return val ? "1" : "0";
  return `N'${escapeString(String(val))}'`;
}

export async function bulkInsertStockReports(batch: any[]) {
  if (batch.length === 0) return;

  const columns = [
    "status_date", "location_id", "sku_id", "opening_stock", "opening_stock_value",
    "sale_qty", "sale_value", "git", "do", "sti", "sale_rate", "group_code11",
    "site_qtys", "do_transit_qtys", "git_transit_qtys", "sale_qty_7days",
    "sale_val_7days", "sale_qty_mtd", "sale_val_mtd", "sale_qty_pd", "sale_val_pd",
    "pending_po_qty", "bal_non_bin_stock", "bal_bin_stock", "last_received_date"
  ];

  const CHUNK_SIZE = 1000;
  for (let i = 0; i < batch.length; i += CHUNK_SIZE) {
    const chunk = batch.slice(i, i + CHUNK_SIZE);
    const valueStrings: string[] = [];

    for (const row of chunk) {
      const vals = [
        formatSqlValue(row.statusDate),
        formatSqlValue(row.locationId),
        formatSqlValue(row.skuId),
        formatSqlValue(row.openingStock),
        formatSqlValue(row.openingStockValue),
        formatSqlValue(row.saleQty),
        formatSqlValue(row.saleValue),
        formatSqlValue(row.git),
        formatSqlValue(row.do),
        formatSqlValue(row.sti),
        formatSqlValue(row.saleRate),
        formatSqlValue(row.groupCode11),
        formatSqlValue(row.siteQtys),
        formatSqlValue(row.doTransitQtys),
        formatSqlValue(row.gitTransitQtys),
        formatSqlValue(row.saleQty7Days),
        formatSqlValue(row.saleVal7Days),
        formatSqlValue(row.saleQtyMtd),
        formatSqlValue(row.saleValMtd),
        formatSqlValue(row.saleQtyPd),
        formatSqlValue(row.saleValPd),
        formatSqlValue(row.pendingPoQty),
        formatSqlValue(row.balNonBinStock),
        formatSqlValue(row.balBinStock),
        formatSqlValue(row.lastReceivedDate)
      ];
      valueStrings.push(`(${vals.join(",")})`);
    }

    const sql = `INSERT INTO stock_reports (${columns.join(",")}) VALUES ${valueStrings.join(",")}`;
    await withDbRetry(
      () => prisma.$executeRawUnsafe(sql),
      "[StockReports] bulkInsertStockReports"
    );
  }
}

export function getCellValue(cell: any): any {
  if (cell === null || cell === undefined) {
    return null;
  }
  if (typeof cell === "object") {
    if ("result" in cell) return cell.result;
    if ("text" in cell) return cell.text;
    if ("richText" in cell) {
      return cell.richText.map((t: any) => t.text).join("");
    }
  }
  return cell;
}

export function formatSku(val: any): string | null {
  if (val === null || val === undefined || val === "") {
    return null;
  }
  if (typeof val === "number") {
    return String(Math.round(val));
  }
  const str = String(val).trim();
  // Handle scientific notation e.g., 8.9E+12
  if (/^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/.test(str)) {
    try {
      const num = Number(str);
      if (!isNaN(num)) {
        return String(Math.round(num));
      }
    } catch (e) {
      // Fallback
    }
  }
  return str;
}

export function parseNumber(val: any): number | null {
  const cellVal = getCellValue(val);
  if (cellVal === null || cellVal === undefined) return null;
  if (typeof cellVal === "number") return isNaN(cellVal) ? null : cellVal;

  const cleaned = String(cellVal).replace(/,/g, "").trim();
  if (cleaned === "" || cleaned === "null" || cleaned === "undefined" || isNaN(Number(cleaned)))
    return null;
  return Number(cleaned);
}

export function parseInteger(val: any): number | null {
  const num = parseNumber(val);
  return num !== null ? Math.round(num) : null;
}

export function excelSerialToDate(serial: number): Date {
  // Excel treat 1900 as leap year (leap year bug). Day 60 is Feb 28, 1900.
  const days = serial - (serial < 60 ? 25567 : 25569);
  return new Date(Math.round(days * 86400 * 1000));
}

export function parseDate(val: any): Date | null {
  const cellVal = getCellValue(val);
  if (cellVal === null || cellVal === undefined) {
    return null;
  }
  if (cellVal instanceof Date) {
    return cellVal;
  }

  // Handle excel numeric serial dates (e.g. 46020)
  const num = Number(cellVal);
  if (!isNaN(num) && typeof cellVal !== "boolean" && String(cellVal).trim() !== "") {
    if (num > 1 && num < 200000) {
      return excelSerialToDate(num);
    }
  }

  const str = String(cellVal).trim();
  if (str === "" || str === "null" || str === "undefined") {
    return null;
  }

  // Handle slash or dash separated dates (e.g. 30/12/2025 or 2025-12-30)
  if (str.includes("/") || str.includes("-")) {
    const parts = str.split(/[\/\-]/);
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        // yyyy-mm-dd format
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const date = new Date(year, month, day);
        if (!isNaN(date.getTime())) return date;
      } else {
        // dd-mm-yyyy or mm-dd-yyyy format (usually dd/mm/yyyy)
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const year = parseInt(parts[2], 10);
        const date = new Date(year, month, day);
        if (!isNaN(date.getTime())) return date;
      }
    }
  }

  // Try parsing date string
  const date = new Date(str);
  return isNaN(date.getTime()) ? null : date;
}

export function parseString(val: any): string | null {
  const cellVal = getCellValue(val);
  if (cellVal === null || cellVal === undefined) return null;
  let str = String(cellVal).trim();
  if (str === "" || str === "null" || str === "undefined") return null;

  if (/^\d+(\.\d+)?e\+\d+$/i.test(str)) {
    try {
      const num = Number(str);
      if (!isNaN(num)) {
        str = BigInt(Math.round(num)).toString();
      }
    } catch {
      // keep original string
    }
  }
  return str;
}

export async function clearStockReportData() {
  console.log("🧹 Clearing old stock reports from database using TRUNCATE...");
  try {
    await withDbRetry(
      () => prisma.$executeRawUnsafe(`TRUNCATE TABLE stock_reports`),
      "[StockReports] clearStockReportData"
    );
  } catch (err: any) {
    console.warn("⚠️ TRUNCATE failed, falling back to deleteMany:", err?.message || err);
    await prisma.stockReport.deleteMany({});
  }
  summaryCache.clear();
}

export async function checkIfStockAlreadyPresentForToday(): Promise<{
  hasData: boolean;
  count: number;
  reason: string;
}> {
  try {
    const today = new Date().toDateString();

    // 1. Check if a success sync log exists for today
    const lastSuccessLog = await prisma.syncLog.findFirst({
      where: { syncType: "SUCCESS_FTP_STOCK" },
      orderBy: { createdAt: "desc" },
    });

    if (lastSuccessLog?.createdAt) {
      const logDate = new Date(lastSuccessLog.createdAt).toDateString();
      if (logDate === today) {
        return {
          hasData: true,
          count: 0,
          reason: `Stock was already synced today (${lastSuccessLog.message})`,
        };
      }
    }

    // 2. Check actual stock records in stock_reports table for today
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const count = await prisma.stockReport.count({
      where: {
        statusDate: {
          gte: startOfToday,
        },
      },
    });
    if (count > 0) {
      return {
        hasData: true,
        count,
        reason: `Database already contains ${count.toLocaleString()} stock records for today (${today}).`,
      };
    }
  } catch (err: any) {
    console.error("⚠️ Error checking existing stock records:", err?.message || err);
  }

  return { hasData: false, count: 0, reason: "No stock data found for today." };
}

