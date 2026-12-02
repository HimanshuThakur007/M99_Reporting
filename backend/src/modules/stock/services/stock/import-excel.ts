import { Readable } from "stream";
import ExcelJS from "exceljs";
import fs from "fs";
import { summaryCache } from "../../../../utils/cache";
import {
  clearStockReportData,
  parseInteger,
  formatSku,
  getCellValue,
  parseNumber,
  parseDate,
  bulkInsertStockReports,
} from "./utils";

export async function importStockFromExcelStream(stream: Readable, clearOld = false) {
  if (clearOld) {
    await clearStockReportData();
  }

  console.log("🔄 Starting low-memory streamed import of Excel stream");

  let totalImported = 0;
  const batch: any[] = [];
  const BATCH_SIZE = 10000;

  // Initialize Streaming Workbook Reader
  const workbookReader = new ExcelJS.stream.xlsx.WorkbookReader(stream, {
    entries: "emit",
    sharedStrings: "cache",
    worksheets: "emit",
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

  for await (const worksheetReader of workbookReader) {
    for await (const row of worksheetReader) {
      if (row.number === 1) {
        // Parse headers from the first row of each sheet
        headers = (row.values as any[]).map((val: any) =>
          val ? String(val).trim().toLowerCase() : "",
        );

        // If it starts with "changed database context", it's a MySQL status line, so headers are on the next line
        if (headers[1] && headers[1].startsWith("changed database context to")) {
          headers = [];
          continue;
        }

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
        continue;
      }

      if (row.number === 2 && headers.length === 0) {
        // Parse headers from the second row of each sheet if first was a status message
        headers = (row.values as any[]).map((val: any) =>
          val ? String(val).trim().toLowerCase() : "",
        );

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
        continue;
      }

      // Check if row has valid structure and header was parsed
      if (
        headers.length === 0 ||
        !row.values ||
        (row.values as any[]).length === 0
      ) {
        continue;
      }

      const rowValues = row.values as any[];

      // Skip dashes row if present
      if (rowValues[1] && String(rowValues[1]).startsWith("---")) continue;

      const statusDate = new Date();
      const locationId =
        locationIdIdx !== -1 ? parseInteger(rowValues[locationIdIdx]) : null;
      const skuId =
        skuIdIdx !== -1 ? formatSku(getCellValue(rowValues[skuIdIdx])) : null;
      const openingStock =
        openingStockIdx !== -1
          ? parseInteger(rowValues[openingStockIdx])
          : null;
      const openingStockValue =
        openingStockValueIdx !== -1
          ? parseNumber(rowValues[openingStockValueIdx])
          : null;
      const saleQty =
        saleQtyIdx !== -1 ? parseInteger(rowValues[saleQtyIdx]) : null;
      const saleValue =
        saleValueIdx !== -1 ? parseNumber(rowValues[saleValueIdx]) : null;

      if (locationId !== null || skuId !== null) {
        batch.push({
          statusDate,
          locationId,
          skuId,
          openingStock,
          openingStockValue,
          saleQty,
          saleValue,
          git: gitIdx !== -1 ? parseInteger(rowValues[gitIdx]) : null,
          do: doIdx !== -1 ? parseInteger(rowValues[doIdx]) : null,
          sti: stiIdx !== -1 ? parseInteger(rowValues[stiIdx]) : null,

          saleRate: saleRateIdx !== -1 ? parseNumber(rowValues[saleRateIdx]) : null,
          groupCode11: groupCode11Idx !== -1 ? (getCellValue(rowValues[groupCode11Idx]) !== null ? String(getCellValue(rowValues[groupCode11Idx])).trim() : null) : null,
          siteQtys: siteQtysIdx !== -1 ? parseInteger(rowValues[siteQtysIdx]) : null,
          doTransitQtys: doTransitQtysIdx !== -1 ? parseInteger(rowValues[doTransitQtysIdx]) : null,
          gitTransitQtys: gitTransitQtysIdx !== -1 ? parseInteger(rowValues[gitTransitQtysIdx]) : null,
          saleQty7Days: saleQty7DaysIdx !== -1 ? parseInteger(rowValues[saleQty7DaysIdx]) : null,
          saleVal7Days: saleVal7DaysIdx !== -1 ? parseNumber(rowValues[saleVal7DaysIdx]) : null,
          saleQtyMtd: saleQtyMtdIdx !== -1 ? parseInteger(rowValues[saleQtyMtdIdx]) : null,
          saleValMtd: saleValMtdIdx !== -1 ? parseNumber(rowValues[saleValMtdIdx]) : null,
          saleQtyPd: saleQtyPdIdx !== -1 ? parseInteger(rowValues[saleQtyPdIdx]) : null,
          saleValPd: saleValPdIdx !== -1 ? parseNumber(rowValues[saleValPdIdx]) : null,
          pendingPoQty: pendingPoQtyIdx !== -1 ? parseInteger(rowValues[pendingPoQtyIdx]) : null,
          balNonBinStock: balNonBinStockIdx !== -1 ? parseInteger(rowValues[balNonBinStockIdx]) : null,
          balBinStock: balBinStockIdx !== -1 ? parseInteger(rowValues[balBinStockIdx]) : null,
          lastReceivedDate: lastReceivedDateIdx !== -1 ? parseDate(rowValues[lastReceivedDateIdx]) : null,
        });

        if (batch.length >= BATCH_SIZE) {
          await bulkInsertStockReports(batch);
          totalImported += batch.length;
          console.log(`📦 Synced batch: ${totalImported} rows saved so far...`);
          batch.length = 0;
        }
      }
    }
  }

  if (batch.length > 0) {
    await bulkInsertStockReports(batch);
    totalImported += batch.length;
  }

  console.log(`✅ Streaming Excel Import Completed. Total: ${totalImported} rows saved.`);
  summaryCache.clear();
  return { success: true, totalImported };
}

export async function importStockFromExcel(filePath: string, clearOld = false) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found at path: ${filePath}`);
  }
  const stream = fs.createReadStream(filePath);
  return importStockFromExcelStream(stream, clearOld);
}
