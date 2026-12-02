import { Readable } from "stream";
import fs from "fs";
import readline from "readline";
import { summaryCache } from "../../../../utils/cache";
import {
  clearStockReportData,
  parseInteger,
  formatSku,
  parseNumber,
  parseDate,
  bulkInsertStockReports,
} from "./utils";

export function parseCsvLine(line: string): string[] {
  if (!line.includes('"')) {
    return line.split(",").map(s => s.trim());
  }
  
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  const len = line.length;
  
  for (let i = 0; i < len; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export async function importStockFromCsvStream(stream: Readable, clearOld = false) {
  if (clearOld) {
    await clearStockReportData();
  }

  console.log("🔄 Starting low-memory streamed import of CSV stream");

  let totalImported = 0;
  const batch: any[] = [];
  const BATCH_SIZE = 10000;

  const rl = readline.createInterface({
    input: stream,
    crlfDelay: Infinity
  });

  let headers: string[] = [];
  let locationIdIdx = -1;
  let skuIdIdx = -1;
  let openingStockIdx = -1;
  let openingStockValueIdx = -1;
  let saleQtyIdx = -1;
  let saleValueIdx = -1;
  let gitIdx = -1;
  let doIdx = -1;
  let stiIdx = -1;

  let saleRateIdx = -1;
  let groupCode11Idx = -1;
  let siteQtysIdx = -1;
  let doTransitQtysIdx = -1;
  let gitTransitQtysIdx = -1;
  let saleQty7DaysIdx = -1;
  let saleVal7DaysIdx = -1;
  let saleQtyMtdIdx = -1;
  let saleValMtdIdx = -1;
  let saleQtyPdIdx = -1;
  let saleValPdIdx = -1;
  let pendingPoQtyIdx = -1;
  let balNonBinStockIdx = -1;
  let balBinStockIdx = -1;
  let lastReceivedDateIdx = -1;

  let isHeader = true;

  for await (const line of rl) {
    if (!line.trim()) continue;
    
    // Skip MySQL status messages
    if (line.startsWith("Changed database context to")) continue;

    const rowValues = parseCsvLine(line);

    if (isHeader) {
      headers = rowValues.map((val: any) =>
        val ? String(val).trim().toLowerCase() : ""
      );

      // Skip dashes row if present
      if (headers[0] && headers[0].startsWith("---")) continue;

      locationIdIdx = headers.indexOf("location_id");
      skuIdIdx = headers.indexOf("sku_id");
      openingStockIdx = headers.indexOf("opening_stock");

      openingStockValueIdx = headers.indexOf("opening_stock_value");
      if (openingStockValueIdx === -1) {
        openingStockValueIdx = headers.indexOf("pening_stock_value");
      }

      saleQtyIdx = headers.indexOf("sale_qty");
      saleValueIdx = headers.indexOf("sale_value");
      gitIdx = headers.indexOf("git");
      doIdx = headers.indexOf("do");
      stiIdx = headers.indexOf("sti");

      saleRateIdx = headers.indexOf("sale_rate");
      groupCode11Idx = headers.indexOf("group_code11");
      siteQtysIdx = headers.indexOf("site_qtys");
      doTransitQtysIdx = headers.indexOf("do_transit_qtys");
      gitTransitQtysIdx = headers.indexOf("git_transit_qtys");
      saleQty7DaysIdx = headers.indexOf("sale_qty_7days");
      saleVal7DaysIdx = headers.indexOf("sale_val_7days");
      saleQtyMtdIdx = headers.indexOf("sale_qty_mtd");
      saleValMtdIdx = headers.indexOf("sale_val_mtd");
      saleQtyPdIdx = headers.indexOf("sale_qty_pd");
      saleValPdIdx = headers.indexOf("sale_val_pd");
      pendingPoQtyIdx = headers.indexOf("pending_po_qty");
      
      balNonBinStockIdx = headers.indexOf("balnonbinstock");
      if (balNonBinStockIdx === -1) {
        balNonBinStockIdx = headers.indexOf("bal_non_bin_stock");
      }
      
      balBinStockIdx = headers.indexOf("balbinstock");
      if (balBinStockIdx === -1) {
        balBinStockIdx = headers.indexOf("bal_bin_stock");
      }

      lastReceivedDateIdx = headers.indexOf("last_received_date");
      isHeader = false;
      continue;
    }

    // Skip dashes row if it was on line 2 (in some CSV files)
    if (rowValues[0] && rowValues[0].startsWith("---")) continue;

    if (headers.length === 0 || rowValues.length === 0) continue;

    const statusDate = new Date();
    const locationId = locationIdIdx !== -1 && locationIdIdx < rowValues.length ? parseInteger(rowValues[locationIdIdx]) : null;
    const skuId = skuIdIdx !== -1 && skuIdIdx < rowValues.length ? formatSku(rowValues[skuIdIdx]) : null;
    const openingStock = openingStockIdx !== -1 && openingStockIdx < rowValues.length ? parseInteger(rowValues[openingStockIdx]) : null;
    const openingStockValue = openingStockValueIdx !== -1 && openingStockValueIdx < rowValues.length ? parseNumber(rowValues[openingStockValueIdx]) : null;
    const saleQty = saleQtyIdx !== -1 && saleQtyIdx < rowValues.length ? parseInteger(rowValues[saleQtyIdx]) : null;
    const saleValue = saleValueIdx !== -1 && saleValueIdx < rowValues.length ? parseNumber(rowValues[saleValueIdx]) : null;

    if (locationId !== null || skuId !== null) {
      batch.push({
        statusDate,
        locationId,
        skuId,
        openingStock,
        openingStockValue,
        saleQty,
        saleValue,
        git: gitIdx !== -1 && gitIdx < rowValues.length ? parseInteger(rowValues[gitIdx]) : null,
        do: doIdx !== -1 && doIdx < rowValues.length ? parseInteger(rowValues[doIdx]) : null,
        sti: stiIdx !== -1 && stiIdx < rowValues.length ? parseInteger(rowValues[stiIdx]) : null,

        saleRate: saleRateIdx !== -1 && saleRateIdx < rowValues.length ? parseNumber(rowValues[saleRateIdx]) : null,
        groupCode11: groupCode11Idx !== -1 && groupCode11Idx < rowValues.length ? (rowValues[groupCode11Idx] ? String(rowValues[groupCode11Idx]).trim() : null) : null,
        siteQtys: siteQtysIdx !== -1 && siteQtysIdx < rowValues.length ? parseInteger(rowValues[siteQtysIdx]) : null,
        doTransitQtys: doTransitQtysIdx !== -1 && doTransitQtysIdx < rowValues.length ? parseInteger(rowValues[doTransitQtysIdx]) : null,
        gitTransitQtys: gitTransitQtysIdx !== -1 && gitTransitQtysIdx < rowValues.length ? parseInteger(rowValues[gitTransitQtysIdx]) : null,
        saleQty7Days: saleQty7DaysIdx !== -1 && saleQty7DaysIdx < rowValues.length ? parseInteger(rowValues[saleQty7DaysIdx]) : null,
        saleVal7Days: saleVal7DaysIdx !== -1 && saleVal7DaysIdx < rowValues.length ? parseNumber(rowValues[saleVal7DaysIdx]) : null,
        saleQtyMtd: saleQtyMtdIdx !== -1 && saleQtyMtdIdx < rowValues.length ? parseInteger(rowValues[saleQtyMtdIdx]) : null,
        saleValMtd: saleValMtdIdx !== -1 && saleValMtdIdx < rowValues.length ? parseNumber(rowValues[saleValMtdIdx]) : null,
        saleQtyPd: saleQtyPdIdx !== -1 && saleQtyPdIdx < rowValues.length ? parseInteger(rowValues[saleQtyPdIdx]) : null,
        saleValPd: saleValPdIdx !== -1 && saleValPdIdx < rowValues.length ? parseNumber(rowValues[saleValPdIdx]) : null,
        pendingPoQty: pendingPoQtyIdx !== -1 && pendingPoQtyIdx < rowValues.length ? parseInteger(rowValues[pendingPoQtyIdx]) : null,
        balNonBinStock: balNonBinStockIdx !== -1 && balNonBinStockIdx < rowValues.length ? parseInteger(rowValues[balNonBinStockIdx]) : null,
        balBinStock: balBinStockIdx !== -1 && balBinStockIdx < rowValues.length ? parseInteger(rowValues[balBinStockIdx]) : null,
        lastReceivedDate: lastReceivedDateIdx !== -1 && lastReceivedDateIdx < rowValues.length ? parseDate(rowValues[lastReceivedDateIdx]) : null,
      });

      if (batch.length >= BATCH_SIZE) {
        await bulkInsertStockReports(batch);
        totalImported += batch.length;
        console.log(`📦 Synced CSV batch: ${totalImported} rows saved so far...`);
        batch.length = 0;
      }
    }
  }

  if (batch.length > 0) {
    await bulkInsertStockReports(batch);
    totalImported += batch.length;
  }

  console.log(`✅ Streaming CSV Import Completed. Total: ${totalImported} rows saved.`);
  summaryCache.clear();
  return { success: true, totalImported };
}

export async function importStockFromCsv(filePath: string, clearOld = false) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found at path: ${filePath}`);
  }
  const stream = fs.createReadStream(filePath);
  return importStockFromCsvStream(stream, clearOld);
}
