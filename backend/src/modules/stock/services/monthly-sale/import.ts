import { Readable } from "stream";
import fs from "fs";
import ExcelJS from "exceljs";
import prisma from "../../../../database/prisma";
import { summaryCache } from "../../../../utils/cache";
import {
  getCellValue,
  parseNumber,
  parseString,
  formatSqlValue,
} from "../stock/utils";
import {
  ensureMonthlyStockSalesTableExists,
  refreshMonthlySaleSummaries,
} from "./db-init";

export const importProgressMap = new Map<
  string,
  { percent: number; message: string; completed: boolean; error?: string }
>();

async function bulkInsertMonthlyStockSales(batch: any[]) {
  if (batch.length === 0) return;

  const columns = [
    "department",
    "category",
    "sub_category",
    "origin",
    "branch_code",
    "user_code",
    "item_det_code",
    "fin_year",
    "month_key",
    "opening",
    "sale_qty",
    "sale_val",
    "created_at",
    "updated_at",
  ];

  const CHUNK_SIZE = 1000;
  for (let i = 0; i < batch.length; i += CHUNK_SIZE) {
    const chunk = batch.slice(i, i + CHUNK_SIZE);
    const valueStrings: string[] = [];

    for (const row of chunk) {
      const vals = [
        formatSqlValue(row.department),
        formatSqlValue(row.category),
        formatSqlValue(row.subCategory),
        formatSqlValue(row.origin),
        formatSqlValue(row.branchCode),
        formatSqlValue(row.userCode),
        formatSqlValue(row.itemDetCode),
        formatSqlValue(row.finYear),
        formatSqlValue(row.monthKey),
        formatSqlValue(row.opening),
        formatSqlValue(row.saleQty),
        formatSqlValue(row.saleVal),
        "CURRENT_TIMESTAMP",
        "CURRENT_TIMESTAMP",
      ];
      valueStrings.push(`(${vals.join(",")})`);
    }

    const sql = `INSERT INTO monthly_stock_sales (${columns.join(",")}) VALUES ${valueStrings.join(",")}`;
    await prisma.$executeRawUnsafe(sql);
  }
}

export async function importMonthlySaleFromExcelStream(
  stream: Readable,
  clearOld = false,
  filePath?: string,
  importId?: string,
) {
  await ensureMonthlyStockSalesTableExists();

  if (importId) {
    importProgressMap.set(importId, {
      percent: 5,
      message: "Preparing database and scanning spreadsheet stream...",
      completed: false,
    });
  }

  if (clearOld) {
    console.log("🧹 Purging old monthly sale stock records from database...");
    await prisma.monthlyStockSale.deleteMany({});
  }

  let totalFileSize = 0;
  if (filePath && fs.existsSync(filePath)) {
    try {
      totalFileSize = fs.statSync(filePath).size;
    } catch {
      // ignore
    }
  }

  console.log("🔄 Starting streamed import of Monthly Sale Excel stream");

  let totalImported = 0;
  const batch: any[] = [];
  const BATCH_SIZE = 5000;

  const workbookReader = new ExcelJS.stream.xlsx.WorkbookReader(stream, {
    entries: "emit",
    sharedStrings: "cache",
    worksheets: "emit",
  });

  let deptIdx = -1;
  let catIdx = -1;
  let subCatIdx = -1;
  let originIdx = -1;
  let branchCodeIdx = -1;
  let userCodeIdx = -1;
  let itemDetCodeIdx = -1;
  let finYearIdx = -1;
  let monthKeyIdx = -1;
  let openingIdx = -1;
  let saleQtyIdx = -1;
  let saleValIdx = -1;

  let headersFound = false;

  for await (const worksheetReader of workbookReader) {
    for await (const row of worksheetReader) {
      const rawVals = Array.isArray(row.values) ? row.values : [];

      if (!headersFound && row.number <= 10) {
        const rowVals: string[] = [];
        for (let i = 0; i < rawVals.length; i++) {
          const cellStr = getCellValue(rawVals[i]);
          rowVals.push(cellStr ? String(cellStr).trim().toLowerCase() : "");
        }

        const findHeaderIndex = (patterns: string[]) => {
          return rowVals.findIndex(
            (h) => h && patterns.some((p) => h.includes(p.toLowerCase())),
          );
        };

        const foundDept = findHeaderIndex(["Department", "Dept"]);
        const foundItem = findHeaderIndex([
          "Item_Det_Code",
          "Item_Det",
          "Item",
          "Code",
        ]);
        const foundBranch = findHeaderIndex([
          "Branch_Code",
          "Branch",
          "User_Code",
        ]);

        if (
          foundDept !== -1 ||
          foundItem !== -1 ||
          foundBranch !== -1 ||
          row.number === 1
        ) {
          headersFound = true;
          deptIdx = findHeaderIndex(["Department", "Dept"]);
          catIdx = findHeaderIndex(["Category", "Cat"]);
          subCatIdx = findHeaderIndex([
            "Sub_category",
            "Sub Category",
            "SubCategory",
            "SubCat",
          ]);
          originIdx = findHeaderIndex(["Oigin", "Origin"]);
          branchCodeIdx = findHeaderIndex([
            "Branch_Code",
            "Branch Code",
            "BranchCode",
          ]);
          userCodeIdx = findHeaderIndex(["User_Code", "User Code", "UserCode"]);
          itemDetCodeIdx = findHeaderIndex([
            "Item_Det_Code",
            "Item Det Code",
            "ItemDetCode",
            "Item_Code",
            "ItemCode",
          ]);
          finYearIdx = findHeaderIndex(["Fin_Year", "Fin Year", "FinYear"]);
          monthKeyIdx = findHeaderIndex([
            "Month_Key",
            "Month Key",
            "MonthKey",
            "Month",
          ]);
          openingIdx = findHeaderIndex(["Opening", "Opn"]);
          saleQtyIdx = findHeaderIndex([
            "SaleQty",
            "Sale Qty",
            "Sale_Qty",
            "SalesQty",
          ]);
          saleValIdx = findHeaderIndex([
            "SaleVal",
            "Sale Val",
            "Sale_Val",
            "SalesVal",
          ]);

          if (foundDept !== -1 || foundItem !== -1 || foundBranch !== -1) {
            continue;
          }
        }
      }

      if (!headersFound) continue;

      const department =
        deptIdx !== -1 && deptIdx < rawVals.length
          ? parseString(rawVals[deptIdx])
          : null;
      const category =
        catIdx !== -1 && catIdx < rawVals.length
          ? parseString(rawVals[catIdx])
          : null;
      const subCategory =
        subCatIdx !== -1 && subCatIdx < rawVals.length
          ? parseString(rawVals[subCatIdx])
          : null;
      const origin =
        originIdx !== -1 && originIdx < rawVals.length
          ? parseString(rawVals[originIdx])
          : null;
      const branchCode =
        branchCodeIdx !== -1 && branchCodeIdx < rawVals.length
          ? parseString(rawVals[branchCodeIdx])
          : null;
      const userCode =
        userCodeIdx !== -1 && userCodeIdx < rawVals.length
          ? parseString(rawVals[userCodeIdx])
          : null;
      const itemDetCode =
        itemDetCodeIdx !== -1 && itemDetCodeIdx < rawVals.length
          ? parseString(rawVals[itemDetCodeIdx])
          : null;
      const finYear =
        finYearIdx !== -1 && finYearIdx < rawVals.length
          ? parseString(rawVals[finYearIdx])
          : null;
      const monthKey =
        monthKeyIdx !== -1 && monthKeyIdx < rawVals.length
          ? parseString(rawVals[monthKeyIdx])
          : null;
      const opening =
        openingIdx !== -1 && openingIdx < rawVals.length
          ? parseNumber(rawVals[openingIdx])
          : null;
      const saleQty =
        saleQtyIdx !== -1 && saleQtyIdx < rawVals.length
          ? parseNumber(rawVals[saleQtyIdx])
          : null;
      const saleVal =
        saleValIdx !== -1 && saleValIdx < rawVals.length
          ? parseNumber(rawVals[saleValIdx])
          : null;

      const hasAnyData =
        department ||
        category ||
        subCategory ||
        origin ||
        branchCode ||
        userCode ||
        itemDetCode ||
        finYear ||
        monthKey ||
        opening !== null ||
        saleQty !== null ||
        saleVal !== null;
      if (!hasAnyData) continue;

      batch.push({
        department,
        category,
        subCategory,
        origin,
        branchCode,
        userCode,
        itemDetCode,
        finYear,
        monthKey,
        opening,
        saleQty,
        saleVal,
      });

      if (batch.length >= BATCH_SIZE) {
        await bulkInsertMonthlyStockSales(batch);
        totalImported += batch.length;
        console.log(
          `📦 Batch inserted ${totalImported} Monthly Sale records...`,
        );
        batch.length = 0;

        if (importId) {
          let percent = 50;
          const fileStream = stream as any;
          if (
            totalFileSize > 0 &&
            fileStream &&
            typeof fileStream.bytesRead === "number"
          ) {
            const ratio = Math.min(1, fileStream.bytesRead / totalFileSize);
            percent = Math.min(85, Math.round(10 + ratio * 75));
          } else {
            percent = Math.min(
              85,
              10 + Math.round((totalImported / (totalImported + 20000)) * 75),
            );
          }
          importProgressMap.set(importId, {
            percent,
            message: `Ingesting records into database (${totalImported.toLocaleString()} saved)...`,
            completed: false,
          });
        }
      }
    }
  }

  if (batch.length > 0) {
    await bulkInsertMonthlyStockSales(batch);
    totalImported += batch.length;
    batch.length = 0;
  }

  if (importId) {
    importProgressMap.set(importId, {
      percent: 90,
      message: `Building precomputed summary table (${totalImported.toLocaleString()} records saved)...`,
      completed: false,
    });
  }

  await refreshMonthlySaleSummaries();
  summaryCache.clear();

  if (importId) {
    importProgressMap.set(importId, {
      percent: 100,
      message: `Successfully imported ${totalImported.toLocaleString()} records!`,
      completed: true,
    });
  }

  console.log(
    `✅ Completed stream ingestion of ${totalImported} Monthly Sale records.`,
  );
  return { success: true, totalImported };
}

export async function importMonthlySaleFromExcel(
  filePath: string,
  clearOld = false,
  importId?: string,
) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found at path: ${filePath}`);
  }
  const stream = fs.createReadStream(filePath);
  return importMonthlySaleFromExcelStream(stream, clearOld, filePath, importId);
}
