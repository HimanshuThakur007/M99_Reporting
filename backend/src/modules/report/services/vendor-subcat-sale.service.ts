import { Prisma } from "@prisma/client";
import type { Response } from "express";
import ExcelJS from "exceljs";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import {
  buildIntInSql,
  buildStringInSql,
  joinSqlAnd,
  parseArrayParam,
} from "../../../utils/sqlHelpers";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";

export interface VendorSubcatSaleQuery {
  startDate?: string;
  endDate?: string;
  branches?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  sourcing?: string | string[];
  page?: number;
  limit?: number;
}

async function resolveDefaultDateRange(): Promise<{
  startDate: string;
  endDate: string;
}> {
  const cacheKey = "vendor_subcat_sale:default_dates";
  const cached = summaryCache.get(cacheKey) as
    | { startDate: string; endDate: string }
    | undefined;
  if (cached) return cached;

  const latest = await prisma.$queryRaw<Array<{ maxDate: Date | null }>>(Prisma.sql`
    SELECT MAX(sale_date) AS maxDate FROM agg_sale_day WITH (NOLOCK)
  `);

  const maxDate = latest[0]?.maxDate ? new Date(latest[0].maxDate) : new Date();
  const endDate = maxDate.toISOString().slice(0, 10);
  const startObj = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
  const startDate = startObj.toISOString().slice(0, 10);

  const range = { startDate, endDate };
  summaryCache.set(cacheKey, range);
  return range;
}

function buildWhereConditions(
  startDate: string,
  endDate: string,
  query: VendorSubcatSaleQuery
): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`a.sale_date >= ${startDate}`,
    Prisma.sql`a.sale_date <= ${endDate}`,
  ];

  const branchCond = buildIntInSql(
    "a.store_code",
    Array.isArray(query.branches)
      ? query.branches.map(String)
      : query.branches !== undefined
        ? String(query.branches)
        : undefined
  );
  if (branchCond) conditions.push(branchCond);

  const deptCond = buildStringInSql("i.department", query.departments);
  if (deptCond) conditions.push(deptCond);

  const catCond = buildStringInSql("i.category", query.categories);
  if (catCond) conditions.push(catCond);

  const subcatCond = buildStringInSql("i.sub_category", query.subcategories);
  if (subcatCond) conditions.push(subcatCond);

  const sourcing = parseArrayParam(query.sourcing).map((s) => s.toUpperCase());
  if (sourcing.length === 1) {
    if (sourcing[0] === "IMPORT") {
      conditions.push(Prisma.sql`UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) = 'IMPORT'`);
    } else if (sourcing[0] === "LOCAL") {
      conditions.push(Prisma.sql`UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) <> 'IMPORT'`);
    }
  }

  return joinSqlAnd(conditions);
}

export async function getVendorSubcatSaleData(query: VendorSubcatSaleQuery) {
  const defaults = await resolveDefaultDateRange();
  const startDate = query.startDate?.trim() || defaults.startDate;
  const endDate = query.endDate?.trim() || defaults.endDate;
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(2000, Math.max(1, Number(query.limit) || 500));
  const offset = (page - 1) * limit;

  const cacheKey = `vendor_subcat_sale:data:${startDate}:${endDate}:${page}:${limit}:${JSON.stringify(query)}`;
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  const whereSql = buildWhereConditions(startDate, endDate, query);

  const [totalsRows, pagedRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        totalRecords: number;
        vendorCount: number;
        subcatCount: number;
        localQty: number;
        localSaleValue: number;
        importQty: number;
        importSaleValue: number;
        totalQty: number;
        totalSaleValue: number;
      }>
    >(Prisma.sql`
      WITH Agg AS (
        SELECT
          COALESCE(NULLIF(LTRIM(RTRIM(i.supplier_name)), ''), 'UNASSIGNED') AS vendorName,
          COALESCE(NULLIF(LTRIM(RTRIM(i.department)), ''), 'UNASSIGNED') AS department,
          COALESCE(NULLIF(LTRIM(RTRIM(i.sub_category)), ''), 'UNASSIGNED') AS subCategory,
          SUM(CASE WHEN UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) <> 'IMPORT' THEN a.sale_qty ELSE 0 END) AS localQty,
          SUM(CASE WHEN UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) <> 'IMPORT' THEN a.net_sale_incl_coupon ELSE 0 END) AS localSaleValue,
          SUM(CASE WHEN UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) = 'IMPORT' THEN a.sale_qty ELSE 0 END) AS importQty,
          SUM(CASE WHEN UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) = 'IMPORT' THEN a.net_sale_incl_coupon ELSE 0 END) AS importSaleValue,
          SUM(a.sale_qty) AS totalQty,
          SUM(a.net_sale_incl_coupon) AS totalSaleValue
        FROM agg_sale_day a WITH (NOLOCK)
        INNER JOIN items i WITH (NOLOCK) ON a.item_code = i.item_code
        WHERE ${whereSql}
        GROUP BY
          COALESCE(NULLIF(LTRIM(RTRIM(i.supplier_name)), ''), 'UNASSIGNED'),
          COALESCE(NULLIF(LTRIM(RTRIM(i.department)), ''), 'UNASSIGNED'),
          COALESCE(NULLIF(LTRIM(RTRIM(i.sub_category)), ''), 'UNASSIGNED')
      )
      SELECT
        COUNT(*) AS totalRecords,
        COUNT(DISTINCT vendorName) AS vendorCount,
        COUNT(DISTINCT subCategory) AS subcatCount,
        SUM(localQty) AS localQty,
        SUM(localSaleValue) AS localSaleValue,
        SUM(importQty) AS importQty,
        SUM(importSaleValue) AS importSaleValue,
        SUM(totalQty) AS totalQty,
        SUM(totalSaleValue) AS totalSaleValue
      FROM Agg
    `),
    prisma.$queryRaw<
      Array<{
        vendorName: string;
        department: string;
        subCategory: string;
        localQty: number;
        localSaleValue: number;
        importQty: number;
        importSaleValue: number;
        totalQty: number;
        totalSaleValue: number;
      }>
    >(Prisma.sql`
      SELECT
        COALESCE(NULLIF(LTRIM(RTRIM(i.supplier_name)), ''), 'UNASSIGNED') AS vendorName,
        COALESCE(NULLIF(LTRIM(RTRIM(i.department)), ''), 'UNASSIGNED') AS department,
        COALESCE(NULLIF(LTRIM(RTRIM(i.sub_category)), ''), 'UNASSIGNED') AS subCategory,
        SUM(CASE WHEN UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) <> 'IMPORT' THEN a.sale_qty ELSE 0 END) AS localQty,
        SUM(CASE WHEN UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) <> 'IMPORT' THEN a.net_sale_incl_coupon ELSE 0 END) AS localSaleValue,
        SUM(CASE WHEN UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) = 'IMPORT' THEN a.sale_qty ELSE 0 END) AS importQty,
        SUM(CASE WHEN UPPER(LTRIM(RTRIM(COALESCE(i.exp_imp_sur, '')))) = 'IMPORT' THEN a.net_sale_incl_coupon ELSE 0 END) AS importSaleValue,
        SUM(a.sale_qty) AS totalQty,
        SUM(a.net_sale_incl_coupon) AS totalSaleValue
      FROM agg_sale_day a WITH (NOLOCK)
      INNER JOIN items i WITH (NOLOCK) ON a.item_code = i.item_code
      WHERE ${whereSql}
      GROUP BY
        COALESCE(NULLIF(LTRIM(RTRIM(i.supplier_name)), ''), 'UNASSIGNED'),
        COALESCE(NULLIF(LTRIM(RTRIM(i.department)), ''), 'UNASSIGNED'),
        COALESCE(NULLIF(LTRIM(RTRIM(i.sub_category)), ''), 'UNASSIGNED')
      ORDER BY SUM(a.net_sale_incl_coupon) DESC
      OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
    `),
  ]);

  const tot = totalsRows[0] || {
    totalRecords: 0,
    vendorCount: 0,
    subcatCount: 0,
    localQty: 0,
    localSaleValue: 0,
    importQty: 0,
    importSaleValue: 0,
    totalQty: 0,
    totalSaleValue: 0,
  };

  const totalRecords = Number(tot.totalRecords || 0);
  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
  const localSaleTotal = Number(tot.localSaleValue || 0);
  const importSaleTotal = Number(tot.importSaleValue || 0);
  const grandSaleTotal = Number(tot.totalSaleValue || 0);

  const rows = pagedRows.map((r, idx) => {
    const localSaleValue = Number(r.localSaleValue || 0);
    const importSaleValue = Number(r.importSaleValue || 0);
    const totalSaleValue = Number(r.totalSaleValue || 0);
    return {
      sno: offset + idx + 1,
      vendorName: r.vendorName,
      department: r.department,
      subCategory: r.subCategory,
      localQty: Number(r.localQty || 0),
      localSaleValue,
      localContPct: totalSaleValue > 0 ? (localSaleValue / totalSaleValue) * 100 : 0,
      importQty: Number(r.importQty || 0),
      importSaleValue,
      importContPct: totalSaleValue > 0 ? (importSaleValue / totalSaleValue) * 100 : 0,
      totalQty: Number(r.totalQty || 0),
      totalSaleValue,
    };
  });

  const pinnedBottomRow =
    rows.length > 0
      ? {
          sno: null,
          vendorName: `TOTAL (${totalRecords} ROWS)`,
          department: "",
          subCategory: "",
          localQty: Number(tot.localQty || 0),
          localSaleValue: localSaleTotal,
          localContPct: grandSaleTotal > 0 ? (localSaleTotal / grandSaleTotal) * 100 : 0,
          importQty: Number(tot.importQty || 0),
          importSaleValue: importSaleTotal,
          importContPct: grandSaleTotal > 0 ? (importSaleTotal / grandSaleTotal) * 100 : 0,
          totalQty: Number(tot.totalQty || 0),
          totalSaleValue: grandSaleTotal,
        }
      : null;

  const result = {
    startDate,
    endDate,
    page,
    limit,
    totalRecords,
    totalPages,
    hasMore: page < totalPages,
    rows,
    pinnedBottomRow,
    summary: {
      totalRecords,
      vendorCount: Number(tot.vendorCount || 0),
      subcatCount: Number(tot.subcatCount || 0),
      localSaleTotal,
      importSaleTotal,
      grandSaleTotal,
    },
  };

  summaryCache.set(cacheKey, result);
  return result;
}

export async function exportVendorSubcatSaleExcelStream(
  res: Response,
  query: VendorSubcatSaleQuery
) {
  const data: any = await getVendorSubcatSaleData({
    ...query,
    page: 1,
    limit: 50000,
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="vendor-subcat-sale-${data.startDate}_to_${data.endDate}.xlsx"`
  );

  const activeFiltersText = formatActiveFiltersSummary([
    { label: "Start Date", value: data.startDate },
    { label: "End Date", value: data.endDate },
    { label: "Branches", value: query.branches },
    { label: "Departments", value: query.departments },
    { label: "Categories", value: query.categories },
    { label: "Subcategories", value: query.subcategories },
    { label: "Sourcing", value: query.sourcing },
  ]);

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: res,
    useStyles: true,
    useSharedStrings: false,
  });
  const worksheet = workbook.addWorksheet("Vendor & SubCat Sale", {
    views: [
      {
        state: "frozen",
        xSplit: 4,
        ySplit: activeFiltersText ? 4 : 3,
        showGridLines: true,
      },
    ],
  });

  const cols = [
    { header: "SNO.", key: "sno", width: 8 },
    { header: "Vendor Name", key: "vendorName", width: 32 },
    { header: "Department", key: "department", width: 20 },
    { header: "Sub Category", key: "subCategory", width: 24 },
    { header: "Local Qty", key: "localQty", width: 13 },
    { header: "Local Value", key: "localSaleValue", width: 18 },
    { header: "Local %", key: "localContPct", width: 11 },
    { header: "Import Qty", key: "importQty", width: 13 },
    { header: "Import Value", key: "importSaleValue", width: 18 },
    { header: "Import %", key: "importContPct", width: 11 },
    { header: "Total Qty", key: "totalQty", width: 13 },
    { header: "Total Sale Value", key: "totalSaleValue", width: 19 },
  ];

  worksheet.columns = cols.map((c) => ({ key: c.key, width: c.width }));

  // Row 1: Title banner
  const titleRow = worksheet.addRow([
    `LOCAL - ALL VENDOR & SUB CATEGORY WISE SALE VALUE (${data.startDate} to ${data.endDate})`,
  ]);
  titleRow.height = 28;
  worksheet.mergeCells(1, 1, 1, cols.length);
  const titleCell = titleRow.getCell(1);
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1F4E78" },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  titleRow.commit();

  let currentRowNum = 1;
  if (activeFiltersText) {
    addActiveFiltersRow(worksheet, activeFiltersText, cols.length, {
      streaming: true,
    });
    currentRowNum += 1;
  }

  // Group header row
  const thinBorder = { style: "thin" as const, color: { argb: "FFCBD5E1" } };
  const medGroupBorder = { style: "medium" as const, color: { argb: "FF94A3B8" } };
  const darkHeaderBorder = { style: "thin" as const, color: { argb: "FF475569" } };

  const groupRowNum = currentRowNum + 1;
  const groupRow = worksheet.addRow([
    "VENDOR & SUB-CATEGORY DETAILS",
    "",
    "",
    "",
    "LOCAL SALE",
    "",
    "",
    "IMPORT SALE",
    "",
    "",
    "TOTAL (LOCAL + IMPORT)",
    "",
  ]);
  groupRow.height = 24;

  const groupStyles: Array<{
    start: number;
    end: number;
    bg: string;
    fg: string;
    rightMedium?: boolean;
  }> = [
    { start: 1, end: 4, bg: "FFE2EFDA", fg: "FF1F4E78", rightMedium: true },
    { start: 5, end: 7, bg: "FF047857", fg: "FFFFFFFF", rightMedium: true },
    { start: 8, end: 10, bg: "FF0369A1", fg: "FFFFFFFF", rightMedium: true },
    { start: 11, end: 12, bg: "FF1F4E78", fg: "FFFFFFFF", rightMedium: false },
  ];

  for (const g of groupStyles) {
    worksheet.mergeCells(groupRowNum, g.start, groupRowNum, g.end);
    for (let c = g.start; c <= g.end; c++) {
      const cell = groupRow.getCell(c);
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: g.fg } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: g.bg } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: darkHeaderBorder,
        bottom: darkHeaderBorder,
        left: darkHeaderBorder,
        right: g.rightMedium && c === g.end ? medGroupBorder : darkHeaderBorder,
      };
    }
  }
  groupRow.commit();

  // Sub-header row
  const headerRow = worksheet.addRow(cols.map((c) => c.header));
  headerRow.height = 24;
  headerRow.eachCell((cell, colNumber) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A5F" },
    };
    const isNumeric = colNumber >= 5;
    cell.alignment = {
      vertical: "middle",
      horizontal: colNumber === 1 ? "center" : isNumeric ? "right" : "left",
    };
    cell.border = {
      top: darkHeaderBorder,
      bottom: medGroupBorder,
      left: darkHeaderBorder,
      right:
        colNumber === 4 || colNumber === 7 || colNumber === 10
          ? medGroupBorder
          : darkHeaderBorder,
    };
  });
  headerRow.commit();

  // Data rows
  for (const r of data.rows || []) {
    const row = worksheet.addRow(cols.map((c) => r[c.key] ?? ""));
    row.height = 20;
    row.eachCell((cell, colNumber) => {
      const isGroupEnd = colNumber === 4 || colNumber === 7 || colNumber === 10;
      cell.border = {
        top: thinBorder,
        bottom: thinBorder,
        left: thinBorder,
        right: isGroupEnd ? medGroupBorder : thinBorder,
      };

      if (colNumber === 1) {
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF64748B" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else if (colNumber === 2) {
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF0F172A" } };
        cell.alignment = { vertical: "middle", horizontal: "left" };
      } else if (colNumber === 3) {
        cell.font = { name: "Arial", size: 9, color: { argb: "FF475569" } };
        cell.alignment = { vertical: "middle", horizontal: "left" };
      } else if (colNumber === 4) {
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF334155" } };
        cell.alignment = { vertical: "middle", horizontal: "left" };
      } else if (colNumber === 5 || colNumber === 8) {
        cell.font = { name: "Arial", size: 9, color: { argb: "FF334155" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.##";
      } else if (colNumber === 6) {
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF047857" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDF4" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.00";
      } else if (colNumber === 9) {
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF0369A1" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F9FF" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.00";
      } else if (colNumber === 7 || colNumber === 10) {
        cell.font = { name: "Arial", size: 9, color: { argb: "FF475569" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = '0.0"%"';
      } else if (colNumber === 11) {
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF1E293B" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.##";
      } else if (colNumber === 12) {
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF4338CA" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.00";
      }
    });
    row.commit();
  }

  // Pinned Total Row
  if (data.pinnedBottomRow) {
    const totalRow = worksheet.addRow(
      cols.map((c) => data.pinnedBottomRow[c.key] ?? "")
    );
    totalRow.height = 24;
    const totalBorderTop = { style: "medium" as const, color: { argb: "FF64748B" } };
    const totalBorderBottom = { style: "double" as const, color: { argb: "FF475569" } };

    totalRow.eachCell((cell, colNumber) => {
      const isGroupEnd = colNumber === 4 || colNumber === 7 || colNumber === 10;
      cell.border = {
        top: totalBorderTop,
        bottom: totalBorderBottom,
        left: thinBorder,
        right: isGroupEnd ? medGroupBorder : thinBorder,
      };

      if (colNumber <= 4) {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 1 ? "center" : "left",
        };
      } else if (colNumber === 5 || colNumber === 6) {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF065F46" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = colNumber === 5 ? "#,##0.##" : "#,##0.00";
      } else if (colNumber === 8 || colNumber === 9) {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF075985" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0F2FE" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = colNumber === 8 ? "#,##0.##" : "#,##0.00";
      } else if (colNumber === 7 || colNumber === 10) {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = '0.0"%"';
      } else if (colNumber === 11) {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.##";
      } else if (colNumber === 12) {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF3730A3" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E7FF" } };
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0.00";
      }
    });
    totalRow.commit();
  }

  await workbook.commit();
  res.end();
}
