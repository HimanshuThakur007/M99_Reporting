import { Response } from "express";
import ExcelJS from "exceljs";
import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";

export interface DayWiseOpeningStockSaleQuery {
  branches?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  sourcing?: string | string[];
  search?: string;
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  page?: number | string;
  limit?: number | string;
  hiddenColumns?: string | string[];
}

export interface DayConfig {
  dateStr: string; // "01/12/2026"
  isoDate: string; // "2026-12-01"
  dayName: string; // "TUE"
  dayNum: number;
  isWeekend: boolean;
}

export interface DayWiseOpeningStockSaleRow {
  sno: number;
  itemCode: string;
  itemName: string;
  department: string;
  category: string;
  subCategory: string;
  sourcing: string;
  purchaseRate: number;
  saleRate: number;
  mrp: number;
  periodOpeningQty: number;
  periodOpeningVal: number;
  totalSaleQty: number;
  totalSaleVal: number;
  totalDiscount: number;
  latestClosingQty: number;
  latestClosingVal: number;
  [key: string]: any; // flattened `oq_${iso}`, `ov_${iso}`, `sq_${iso}`, `sv_${iso}`, `dc_${iso}`
}

function parseList(val: string | string[] | undefined): string[] {
  if (!val) return [];
  const arr = Array.isArray(val) ? val : [val];
  return arr
    .flatMap((v) => String(v).split(","))
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseIntList(val: string | string[] | undefined): number[] {
  return parseList(val)
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n) && n > 0);
}

function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildDayConfigs(startIso: string, endIso: string): DayConfig[] {
  const days: DayConfig[] = [];
  const start = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);
  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

  const cur = new Date(start);
  let safety = 0;
  while (cur <= end && safety < 62) {
    safety++;
    const isoDate = toIsoDate(cur);
    const dd = String(cur.getUTCDate()).padStart(2, "0");
    const mm = String(cur.getUTCMonth() + 1).padStart(2, "0");
    const yyyy = cur.getUTCFullYear();
    const dow = cur.getUTCDay();
    days.push({
      dateStr: `${dd}/${mm}/${yyyy}`,
      isoDate,
      dayName: dayNames[dow],
      dayNum: cur.getUTCDate(),
      isWeekend: dow === 0 || dow === 6,
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

function prevIsoDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return toIsoDate(d);
}

export async function getDayWiseOpeningStockSaleData(
  query: DayWiseOpeningStockSaleQuery,
  isExport = false
) {
  const branches = parseIntList(query.branches);
  const departments = parseList(query.departments);
  const categories = parseList(query.categories);
  const subcategories = parseList(query.subcategories);
  const sourcing = parseList(query.sourcing).map((s) => s.toUpperCase());
  const search = (query.search || "").trim();

  const now = new Date();
  const defaultStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const defaultEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const startIso = query.startDate || defaultStart;
  const endIso = query.endDate || defaultEnd;
  const stockStartIso = prevIsoDate(startIso);

  const page = Math.max(1, Number(query.page) || 1);
  const limit = isExport ? 10000 : Math.min(200, Math.max(20, Number(query.limit) || 50));
  const offset = (page - 1) * limit;

  const cacheKey = JSON.stringify({
    type: "day-wise-opening-stock-sale-v1",
    branches,
    departments,
    categories,
    subcategories,
    sourcing,
    search,
    startIso,
    endIso,
    page,
    limit,
    isExport,
  });

  if (!isExport) {
    const cached = summaryCache.get(cacheKey);
    if (cached) return cached;
  }

  const days = buildDayConfigs(startIso, endIso);

  // Item WHERE conditions
  const itemConds: Prisma.Sql[] = [Prisma.sql`it.item_code IS NOT NULL`];
  if (departments.length > 0) {
    itemConds.push(Prisma.sql`it.department IN (${Prisma.join(departments)})`);
  }
  if (categories.length > 0) {
    itemConds.push(Prisma.sql`it.category IN (${Prisma.join(categories)})`);
  }
  if (subcategories.length > 0) {
    itemConds.push(Prisma.sql`it.sub_category IN (${Prisma.join(subcategories)})`);
  }
  if (sourcing.length > 0) {
    itemConds.push(
      Prisma.sql`UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) IN (${Prisma.join(sourcing)})`
    );
  }
  if (search) {
    const terms = search
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (terms.length === 1) {
      const pattern = `%${terms[0]}%`;
      itemConds.push(
        Prisma.sql`(it.item_code LIKE ${pattern} OR it.item_name LIKE ${pattern})`
      );
    } else if (terms.length > 1) {
      const orClauses = terms.map((t) => {
        const pattern = `%${t}%`;
        return Prisma.sql`(it.item_code LIKE ${pattern} OR it.item_name LIKE ${pattern})`;
      });
      itemConds.push(Prisma.sql`(${Prisma.join(orClauses, " OR ")})`);
    }
  }
  const itemWhereSql = Prisma.join(itemConds, " AND ");

  // Branch filter fragments
  const saleBranchSql =
    branches.length > 0
      ? Prisma.sql`AND a.store_code IN (${Prisma.join(branches)})`
      : Prisma.empty;
  const stockBranchSql =
    branches.length > 0
      ? Prisma.sql`AND c.branch_code IN (${Prisma.join(branches)})`
      : Prisma.empty;

  const startDateObj = new Date(`${startIso}T00:00:00Z`);
  const endDateObj = new Date(`${endIso}T00:00:00Z`);
  const stockStartObj = new Date(`${stockStartIso}T00:00:00Z`);

  // 1. Get total count & paginated item codes ordered by total sales value desc
  const rankedItemsSql = Prisma.sql`
    WITH SalesAgg AS (
      SELECT
        a.item_code,
        SUM(a.sale_qty) AS totalSaleQty,
        SUM(a.net_sale_incl_coupon) AS totalSaleVal,
        SUM(a.discount_value) AS totalDiscount
      FROM agg_sale_day a WITH (NOLOCK)
      WHERE a.sale_date >= ${startDateObj}
        AND a.sale_date <= ${endDateObj}
        AND a.store_code IS NOT NULL AND a.store_code > 0
        ${saleBranchSql}
      GROUP BY a.item_code
    ),
    StockItems AS (
      SELECT DISTINCT c.user_code AS item_code
      FROM closing_stock c WITH (NOLOCK)
      WHERE c.report_date >= ${stockStartObj}
        AND c.report_date <= ${endDateObj}
        AND c.branch_code IS NOT NULL AND c.branch_code > 0
        ${stockBranchSql}
    ),
    ActiveItems AS (
      SELECT
        it.item_code,
        COALESCE(sa.totalSaleQty, 0) AS totalSaleQty,
        COALESCE(sa.totalSaleVal, 0) AS totalSaleVal,
        COALESCE(sa.totalDiscount, 0) AS totalDiscount
      FROM items it WITH (NOLOCK)
      LEFT JOIN SalesAgg sa ON it.item_code = sa.item_code
      LEFT JOIN StockItems st ON it.item_code = st.item_code
      WHERE ${itemWhereSql}
        AND (sa.item_code IS NOT NULL OR st.item_code IS NOT NULL)
    )
    SELECT
      item_code,
      totalSaleQty,
      totalSaleVal,
      totalDiscount,
      COUNT(*) OVER() AS totalCount,
      SUM(totalSaleQty) OVER() AS grandSaleQty,
      SUM(totalSaleVal) OVER() AS grandSaleVal,
      SUM(totalDiscount) OVER() AS grandDiscount
    FROM ActiveItems
    ORDER BY totalSaleVal DESC, item_code ASC
    OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
  `;

  const rankedRows = await prisma.$queryRaw<any[]>(rankedItemsSql);
  const totalRecords = Number(rankedRows[0]?.totalCount || 0);
  const grandSaleQty = Number(rankedRows[0]?.grandSaleQty || 0);
  const grandSaleVal = Number(rankedRows[0]?.grandSaleVal || 0);
  const grandDiscount = Number(rankedRows[0]?.grandDiscount || 0);

  if (rankedRows.length === 0) {
    return {
      days,
      rows: [],
      pinnedBottomRow: {
        sno: null,
        itemCode: "GRAND TOTAL",
        itemName: "0 Items",
        totalSaleQty: 0,
        totalSaleVal: 0,
        totalDiscount: 0,
        periodOpeningQty: 0,
        periodOpeningVal: 0,
        latestClosingQty: 0,
        latestClosingVal: 0,
      },
      summaryMetrics: {
        totalRecords: 0,
        totalDays: days.length,
        totalSaleQty: 0,
        totalSaleVal: 0,
        totalDiscount: 0,
        currentPage: page,
        totalPages: 0,
        hasMore: false,
        limit,
      },
    };
  }

  const pageItemCodes = rankedRows.map((r) => String(r.item_code));

  // 2. Fetch item metadata, daily sales, and daily closing stock for page items in chunks
  // (MSSQL caps prepared statement parameters at 2100 per query)
  const CHUNK_SIZE = 1000;
  const itemCodeChunks: string[][] = [];
  for (let i = 0; i < pageItemCodes.length; i += CHUNK_SIZE) {
    itemCodeChunks.push(pageItemCodes.slice(i, i + CHUNK_SIZE));
  }

  const itemMetaRows: any[] = [];
  const dailySaleRows: any[] = [];
  const dailyStockRows: any[] = [];

  for (const chunk of itemCodeChunks) {
    const [metaChunk, saleChunk, stockChunk] = await Promise.all([
      prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT
          item_code,
          COALESCE(NULLIF(LTRIM(RTRIM(item_name)), ''), item_code) AS item_name,
          COALESCE(NULLIF(LTRIM(RTRIM(department)), ''), '-') AS department,
          COALESCE(NULLIF(LTRIM(RTRIM(category)), ''), '-') AS category,
          COALESCE(NULLIF(LTRIM(RTRIM(sub_category)), ''), '-') AS sub_category,
          COALESCE(NULLIF(LTRIM(RTRIM(exp_imp_sur)), ''), '-') AS sourcing,
          COALESCE(purchase_rate, 0) AS purchase_rate,
          COALESCE(sale_rate, 0) AS sale_rate,
          COALESCE(mrp, 0) AS mrp
        FROM items WITH (NOLOCK)
        WHERE item_code IN (${Prisma.join(chunk)})
      `),
      prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT
          a.item_code,
          CONVERT(VARCHAR(10), a.sale_date, 120) AS iso_date,
          SUM(a.sale_qty) AS sale_qty,
          SUM(a.net_sale_incl_coupon) AS sale_val,
          SUM(a.discount_value) AS discount_val
        FROM agg_sale_day a WITH (NOLOCK)
        WHERE a.item_code IN (${Prisma.join(chunk)})
          AND a.sale_date >= ${startDateObj}
          AND a.sale_date <= ${endDateObj}
          AND a.store_code IS NOT NULL AND a.store_code > 0
          ${saleBranchSql}
        GROUP BY a.item_code, CONVERT(VARCHAR(10), a.sale_date, 120)
      `),
      prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT
          c.user_code AS item_code,
          CONVERT(VARCHAR(10), c.report_date, 120) AS iso_date,
          SUM(c.cs_qty) AS cs_qty,
          SUM(c.cs_val_bcp) AS cs_val_bcp
        FROM closing_stock c WITH (NOLOCK)
        WHERE c.user_code IN (${Prisma.join(chunk)})
          AND c.report_date >= ${stockStartObj}
          AND c.report_date <= ${endDateObj}
          AND c.branch_code IS NOT NULL AND c.branch_code > 0
          ${stockBranchSql}
        GROUP BY c.user_code, CONVERT(VARCHAR(10), c.report_date, 120)
      `),
    ]);

    itemMetaRows.push(...metaChunk);
    dailySaleRows.push(...saleChunk);
    dailyStockRows.push(...stockChunk);
  }

  const metaMap = new Map<string, any>();
  for (const m of itemMetaRows) metaMap.set(String(m.item_code), m);

  const saleMap = new Map<string, { qty: number; val: number; disc: number }>();
  for (const s of dailySaleRows) {
    saleMap.set(`${s.item_code}__${s.iso_date}`, {
      qty: Number(s.sale_qty || 0),
      val: Number(s.sale_val || 0),
      disc: Number(s.discount_val || 0),
    });
  }

  const stockMap = new Map<string, { qty: number; val: number }>();
  for (const st of dailyStockRows) {
    stockMap.set(`${st.item_code}__${st.iso_date}`, {
      qty: Number(st.cs_qty || 0),
      val: Number(st.cs_val_bcp || 0),
    });
  }

  // Pinned bottom totals (page + grand sales)
  const pinnedBottomRow: Record<string, any> = {
    sno: null,
    itemCode: "GRAND TOTAL",
    itemName: `${totalRecords.toLocaleString()} Items`,
    department: "",
    category: "",
    subCategory: "",
    sourcing: "",
    purchaseRate: null,
    saleRate: null,
    mrp: null,
    periodOpeningQty: 0,
    periodOpeningVal: 0,
    totalSaleQty: grandSaleQty,
    totalSaleVal: grandSaleVal,
    totalDiscount: grandDiscount,
    latestClosingQty: 0,
    latestClosingVal: 0,
  };

  for (const d of days) {
    pinnedBottomRow[`oq_${d.isoDate}`] = 0;
    pinnedBottomRow[`ov_${d.isoDate}`] = 0;
    pinnedBottomRow[`sq_${d.isoDate}`] = 0;
    pinnedBottomRow[`sv_${d.isoDate}`] = 0;
    pinnedBottomRow[`dc_${d.isoDate}`] = 0;
  }

  const rows: DayWiseOpeningStockSaleRow[] = rankedRows.map((rk, idx) => {
    const code = String(rk.item_code);
    const meta = metaMap.get(code) || {};
    const firstPrevIso = prevIsoDate(days[0]?.isoDate || startIso);
    const firstOpen = stockMap.get(`${code}__${firstPrevIso}`) || { qty: 0, val: 0 };
    const lastIso = days[days.length - 1]?.isoDate || endIso;
    const lastClose = stockMap.get(`${code}__${lastIso}`) || { qty: 0, val: 0 };

    const row: DayWiseOpeningStockSaleRow = {
      sno: offset + idx + 1,
      itemCode: code,
      itemName: meta.item_name || code,
      department: meta.department || "-",
      category: meta.category || "-",
      subCategory: meta.sub_category || "-",
      sourcing: meta.sourcing || "-",
      purchaseRate: Number(meta.purchase_rate || 0),
      saleRate: Number(meta.sale_rate || 0),
      mrp: Number(meta.mrp || 0),
      periodOpeningQty: firstOpen.qty,
      periodOpeningVal: firstOpen.val,
      totalSaleQty: Number(rk.totalSaleQty || 0),
      totalSaleVal: Number(rk.totalSaleVal || 0),
      totalDiscount: Number(rk.totalDiscount || 0),
      latestClosingQty: lastClose.qty,
      latestClosingVal: lastClose.val,
    };

    pinnedBottomRow.periodOpeningQty += firstOpen.qty;
    pinnedBottomRow.periodOpeningVal += firstOpen.val;
    pinnedBottomRow.latestClosingQty += lastClose.qty;
    pinnedBottomRow.latestClosingVal += lastClose.val;

    for (const d of days) {
      const prevIso = prevIsoDate(d.isoDate);
      const op = stockMap.get(`${code}__${prevIso}`) || { qty: 0, val: 0 };
      const sl = saleMap.get(`${code}__${d.isoDate}`) || { qty: 0, val: 0, disc: 0 };

      row[`oq_${d.isoDate}`] = op.qty;
      row[`ov_${d.isoDate}`] = op.val;
      row[`sq_${d.isoDate}`] = sl.qty;
      row[`sv_${d.isoDate}`] = sl.val;
      row[`dc_${d.isoDate}`] = sl.disc;

      pinnedBottomRow[`oq_${d.isoDate}`] += op.qty;
      pinnedBottomRow[`ov_${d.isoDate}`] += op.val;
      pinnedBottomRow[`sq_${d.isoDate}`] += sl.qty;
      pinnedBottomRow[`sv_${d.isoDate}`] += sl.val;
      pinnedBottomRow[`dc_${d.isoDate}`] += sl.disc;
    }

    return row;
  });

  const totalPages = Math.ceil(totalRecords / limit);
  const response = {
    days,
    rows,
    pinnedBottomRow,
    summaryMetrics: {
      totalRecords,
      totalDays: days.length,
      totalSaleQty: grandSaleQty,
      totalSaleVal: grandSaleVal,
      totalDiscount: grandDiscount,
      currentPage: page,
      totalPages,
      hasMore: page < totalPages,
      limit,
    },
  };

  if (!isExport) {
    summaryCache.set(cacheKey, response);
  }
  return response;
}

export async function exportDayWiseOpeningStockSaleExcel(
  query: DayWiseOpeningStockSaleQuery,
  res: Response
) {
  const data = await getDayWiseOpeningStockSaleData(query, true);
  const hiddenSet = new Set(parseList(query.hiddenColumns));

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Day-Wise Op Stock & Sale", {
    views: [{ state: "frozen", ySplit: 2, xSplit: 0 }],
  });

  type ExcelColSpec = {
    groupId: string;
    groupHeader: string;
    groupKind: "item" | "summary" | "day";
    isWeekend?: boolean;
    header: string;
    key: string;
    metricKey?: string;
    width: number;
    kind: "sno" | "text" | "int" | "currency";
    role:
      | "item"
      | "sum_qty"
      | "sum_val"
      | "sum_disc"
      | "day_stock"
      | "day_sale"
      | "day_disc";
  };

  const allColumns: ExcelColSpec[] = [
    { groupId: "item", groupHeader: "ITEM DETAILS", groupKind: "item", header: "S.No", key: "sno", width: 8, kind: "sno", role: "item" },
    { groupId: "item", groupHeader: "ITEM DETAILS", groupKind: "item", header: "Item Code", key: "itemCode", width: 16, kind: "text", role: "item" },
    { groupId: "item", groupHeader: "ITEM DETAILS", groupKind: "item", header: "Item Name", key: "itemName", width: 32, kind: "text", role: "item" },
    { groupId: "item", groupHeader: "ITEM DETAILS", groupKind: "item", header: "Department", key: "department", width: 18, kind: "text", role: "item" },
    { groupId: "item", groupHeader: "ITEM DETAILS", groupKind: "item", header: "Category", key: "category", width: 18, kind: "text", role: "item" },
    { groupId: "item", groupHeader: "ITEM DETAILS", groupKind: "item", header: "Sub Category", key: "subCategory", width: 20, kind: "text", role: "item" },
    { groupId: "item", groupHeader: "ITEM DETAILS", groupKind: "item", header: "Sourcing", key: "sourcing", width: 12, kind: "text", role: "item" },
    { groupId: "summary", groupHeader: "SUMMARY TOTALS", groupKind: "summary", header: "TOTAL SALE QTY", key: "totalSaleQty", width: 15, kind: "int", role: "sum_qty" },
    { groupId: "summary", groupHeader: "SUMMARY TOTALS", groupKind: "summary", header: "TOTAL SALE VAL", key: "totalSaleVal", width: 16, kind: "currency", role: "sum_val" },
    { groupId: "summary", groupHeader: "SUMMARY TOTALS", groupKind: "summary", header: "TOTAL DISCOUNT", key: "totalDiscount", width: 15, kind: "currency", role: "sum_disc" },
  ];

  for (const d of data.days) {
    const grpLabel = `${d.dateStr} (${d.dayName})`;
    allColumns.push(
      { groupId: d.isoDate, groupHeader: grpLabel, groupKind: "day", isWeekend: d.isWeekend, header: "Op. Qty", key: `oq_${d.isoDate}`, metricKey: "day_oq", width: 11, kind: "int", role: "day_stock" },
      { groupId: d.isoDate, groupHeader: grpLabel, groupKind: "day", isWeekend: d.isWeekend, header: "Op. Val", key: `ov_${d.isoDate}`, metricKey: "day_ov", width: 13, kind: "currency", role: "day_stock" },
      { groupId: d.isoDate, groupHeader: grpLabel, groupKind: "day", isWeekend: d.isWeekend, header: "Sale Qty", key: `sq_${d.isoDate}`, metricKey: "day_sq", width: 11, kind: "int", role: "day_sale" },
      { groupId: d.isoDate, groupHeader: grpLabel, groupKind: "day", isWeekend: d.isWeekend, header: "Sale Val", key: `sv_${d.isoDate}`, metricKey: "day_sv", width: 13, kind: "currency", role: "day_sale" },
      { groupId: d.isoDate, groupHeader: grpLabel, groupKind: "day", isWeekend: d.isWeekend, header: "Discount", key: `dc_${d.isoDate}`, metricKey: "day_dc", width: 12, kind: "currency", role: "day_disc" }
    );
  }

  const visibleColumns = allColumns.filter(
    (col) => !hiddenSet.has(col.key) && (!col.metricKey || !hiddenSet.has(col.metricKey))
  );

  // Freeze visible pinned-left columns (S.No, Item Code, Item Name)
  const pinnedLeftCount = visibleColumns.filter((c) =>
    ["sno", "itemCode", "itemName"].includes(c.key)
  ).length;
  sheet.views = [{ state: "frozen", ySplit: 3, xSplit: pinnedLeftCount }];

  const filterSummary = formatActiveFiltersSummary([
    {
      label: "Date Range",
      value:
        query.startDate || query.endDate
          ? `${query.startDate || "Start"} to ${query.endDate || "End"}`
          : "",
    },
    { label: "Branches", value: query.branches },
    { label: "Departments", value: query.departments },
    { label: "Categories", value: query.categories },
    { label: "Subcategories", value: query.subcategories },
    { label: "Sourcing", value: query.sourcing },
    { label: "Search", value: query.search },
  ]);
  addActiveFiltersRow(sheet, filterSummary, visibleColumns.length);

  const thinBorder: Partial<ExcelJS.Border> = { style: "thin", color: { argb: "FFCBD5E1" } };
  const medBorder: Partial<ExcelJS.Border> = { style: "medium", color: { argb: "FF94A3B8" } };

  // Row 1: Group Header Row
  const groupRow = sheet.addRow(visibleColumns.map((c) => c.groupHeader));
  groupRow.height = 22;

  // Row 2: Column Header Row
  const subHeaderRow = sheet.addRow(visibleColumns.map((c) => c.header));
  subHeaderRow.height = 22;

  // Set column widths & style headers
  visibleColumns.forEach((col, idx) => {
    const colNum = idx + 1;
    sheet.getColumn(colNum).width = col.width;

    const gCell = groupRow.getCell(colNum);
    gCell.alignment = { vertical: "middle", horizontal: "center" };
    gCell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

    if (col.groupKind === "item") {
      gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0D6B8B" } };
      gCell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    } else if (col.groupKind === "summary") {
      gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFBDD7EE" } };
      gCell.font = { bold: true, size: 10, color: { argb: "FF1F4E78" } };
    } else if (col.isWeekend) {
      gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8CBAD" } };
      gCell.font = { bold: true, size: 10, color: { argb: "FFB91C1C" } };
    } else {
      gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFBDD7EE" } };
      gCell.font = { bold: true, size: 10, color: { argb: "FF1F4E78" } };
    }

    const sCell = subHeaderRow.getCell(colNum);
    sCell.alignment = {
      vertical: "middle",
      horizontal: col.kind === "text" ? "left" : col.kind === "sno" ? "center" : "right",
    };
    sCell.border = { top: thinBorder, bottom: medBorder, left: thinBorder, right: thinBorder };

    if (col.role === "item") {
      sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0D6B8B" } };
      sCell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    } else if (col.role === "sum_qty") {
      sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF059669" } };
      sCell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    } else if (col.role === "sum_val") {
      sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
      sCell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    } else if (col.role === "sum_disc") {
      sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD97706" } };
      sCell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    } else if (col.isWeekend) {
      sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4D6" } };
      sCell.font = { bold: true, size: 10, color: { argb: "FFB91C1C" } };
    } else {
      sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      sCell.font = { bold: true, size: 10, color: { argb: "FF334155" } };
    }
  });

  // Merge contiguous group cells in Group Header Row
  let spanStart = 0;
  for (let i = 1; i <= visibleColumns.length; i++) {
    const prev = visibleColumns[i - 1];
    const curr = visibleColumns[i];
    if (!curr || curr.groupId !== prev.groupId) {
      if (i - 1 > spanStart) {
        sheet.mergeCells(groupRow.number, spanStart + 1, groupRow.number, i);
      }
      spanStart = i;
    }
  }

  // Data rows
  for (const r of data.rows) {
    const row = sheet.addRow(
      visibleColumns.map((col) => {
        const v = r[col.key];
        if (col.kind === "int" || col.kind === "currency") {
          return Number(v || 0);
        }
        return v ?? "";
      })
    );
    row.height = 19;

    visibleColumns.forEach((col, idx) => {
      const cell = row.getCell(idx + 1);
      const numVal = Number(r[col.key] || 0);
      cell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

      if (col.kind === "int") {
        cell.numFmt = "#,##0";
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else if (col.kind === "currency") {
        cell.numFmt = "₹#,##0";
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else if (col.kind === "sno") {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }

      if (col.key === "itemCode") {
        cell.font = { bold: true, size: 10, color: { argb: "FF0D6B8B" } };
      } else if (col.key === "itemName") {
        cell.font = { bold: true, size: 10, color: { argb: "FF1E293B" } };
      } else if (col.role === "sum_qty") {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
        cell.font = { bold: true, size: 10, color: { argb: "FF047857" } };
      } else if (col.role === "sum_val") {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
        cell.font = { bold: true, size: 10, color: { argb: "FF1D4ED8" } };
      } else if (col.role === "sum_disc") {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFBEB" } };
        cell.font = { bold: true, size: 10, color: { argb: "FFB45309" } };
      } else if (col.isWeekend) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF4EC" } };
        if (col.role === "day_sale" && numVal > 0) {
          cell.font = { bold: true, size: 10, color: { argb: "FF047857" } };
        } else if (col.role === "day_disc" && numVal > 0) {
          cell.font = { bold: true, size: 10, color: { argb: "FFB45309" } };
        } else {
          cell.font = { size: 10, color: { argb: "FF1E293B" } };
        }
      } else if (col.role === "day_sale" && numVal > 0) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
        cell.font = { bold: true, size: 10, color: { argb: "FF047857" } };
      } else if (col.role === "day_disc" && numVal > 0) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFBEB" } };
        cell.font = { bold: true, size: 10, color: { argb: "FFB45309" } };
      } else {
        cell.font = { size: 10, color: { argb: "FF334155" } };
      }
    });
  }

  // Pinned Bottom GRAND TOTAL Row matching frontend
  if (data.pinnedBottomRow) {
    const tot = data.pinnedBottomRow;
    const totalRow = sheet.addRow(
      visibleColumns.map((col) => {
        if (col.key === "sno") return "";
        const v = tot[col.key];
        if (col.kind === "int" || col.kind === "currency") {
          return Number(v || 0);
        }
        return v ?? "";
      })
    );
    totalRow.height = 22;

    visibleColumns.forEach((col, idx) => {
      const cell = totalRow.getCell(idx + 1);
      cell.border = { top: medBorder, bottom: medBorder, left: thinBorder, right: thinBorder };

      if (col.kind === "int") {
        cell.numFmt = "#,##0";
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else if (col.kind === "currency") {
        cell.numFmt = "₹#,##0";
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else if (col.kind === "sno") {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }

      if (col.role === "sum_qty") {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } };
        cell.font = { bold: true, size: 10, color: { argb: "FF065F46" } };
      } else if (col.role === "sum_val") {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
        cell.font = { bold: true, size: 10, color: { argb: "FF1E40AF" } };
      } else if (col.role === "sum_disc") {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
        cell.font = { bold: true, size: 10, color: { argb: "FF92400E" } };
      } else if (col.isWeekend) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4D6" } };
        cell.font = {
          bold: true,
          size: 10,
          color: {
            argb:
              col.role === "day_sale"
                ? "FF065F46"
                : col.role === "day_disc"
                  ? "FF92400E"
                  : "FF0F172A",
          },
        };
      } else {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
        cell.font = {
          bold: true,
          size: 10,
          color: {
            argb:
              col.role === "day_sale"
                ? "FF065F46"
                : col.role === "day_disc"
                  ? "FF92400E"
                  : "FF0F172A",
          },
        };
      }
    });
  }

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="day_wise_opening_stock_sale_item_wise.xlsx"`
  );
  await workbook.xlsx.write(res);
  res.end();
}
