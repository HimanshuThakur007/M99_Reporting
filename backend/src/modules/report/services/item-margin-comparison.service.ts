import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import { sanitizeDateStr } from "../../../utils/sqlHelpers";
import { formatActiveFiltersSummary } from "../../../utils/excelActiveFilters";
import ExcelJS from "exceljs";

export interface ItemMarginComparisonQueryParams {
  search?: string;
  itemCode?: string;
  branches?: string | string[];
  department?: string | string[];
  category?: string | string[];
  subCategory?: string | string[];
  status?: string | string[];
  impLocal?: string | string[];
  vendorName?: string | string[];
  startDate?: string;
  endDate?: string;
  finYear?: number;
  page?: number;
  limit?: number;
  isExport?: boolean;
}

function parseListParam(val?: string | string[]): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : String(val).split(",");
  return raw
    .map((s) => String(s).trim())
    .filter((s) => Boolean(s) && s !== "ALL");
}

function escapeSql(val: string): string {
  return val.replace(/'/g, "''");
}

// Guard against corrupted ERP cost/margin records (e.g. 8.9e25 barcode-as-cost)
const OUTLIER_GUARD_SQL =
  "ABS(a.cogs_value) < 100000000 AND ABS(a.margin_value_incl_coupon) < 100000000";

export interface MonthBenchmark {
  no: number;
  key: string;
  label: string;
  avgMargin: number;
  totalItems: number;
}

export interface ItemMarginRowData {
  id: number;
  department: string;
  category: string;
  subCategory: string;
  gstCategory: string;
  launchMonth: string;
  status: string;
  impLocal: string;
  itemCode: string;
  itemDescription: string;
  vendorName: string;
  [key: string]: any; // dynamic month keys, e.g. mgnApr26, mgnMay26, etc.
}

const MONTH_NAMES_MAP: Record<number, { key: string; label: string }> = {
  1: { key: "mgnApr26", label: "Apr-26" },
  2: { key: "mgnMay26", label: "May-26" },
  3: { key: "mgnJun26", label: "Jun-26" },
  4: { key: "mgnJul26", label: "Jul-26" },
  5: { key: "mgnAug26", label: "Aug-26" },
  6: { key: "mgnSep26", label: "Sep-26" },
  7: { key: "mgnOct26", label: "Oct-26" },
  8: { key: "mgnNov26", label: "Nov-26" },
  9: { key: "mgnDec26", label: "Dec-26" },
  10: { key: "mgnJan27", label: "Jan-27" },
  11: { key: "mgnFeb27", label: "Feb-27" },
  12: { key: "mgnMar27", label: "Mar-27" },
};

/**
 * Get distinct available months and their benchmark average margins (filtered & outlier-safe).
 */
export async function getMonthBenchmarks(
  finYear = 2026,
  options?: {
    useDailyTable?: boolean;
    salesWhereSql?: Prisma.Sql;
    itemWhereSql?: Prisma.Sql;
    hasItemFilter?: boolean;
    cacheSignature?: string;
  }
): Promise<MonthBenchmark[]> {
  const useDaily = Boolean(options?.useDailyTable);
  const salesWhereSql = options?.salesWhereSql || Prisma.sql`a.fin_year = ${finYear}`;
  const itemWhereSql = options?.itemWhereSql || Prisma.sql`1=1`;
  const cacheKey = `item-margin-benchmarks::${useDaily ? "day" : "month"}::${options?.cacheSignature || finYear}`;
  const cached = summaryCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const table = useDaily ? "agg_sale_day" : "agg_sale_month";
    const needsItemJoin = Boolean(options?.hasItemFilter);
    const itemJoinSql = needsItemJoin
      ? Prisma.sql`INNER HASH JOIN items i WITH (NOLOCK) ON i.item_code = a.item_code`
      : Prisma.empty;
    const optionClause = Prisma.raw(
      `OPTION (HASH GROUP${needsItemJoin ? ", HASH JOIN" : ""})`
    );

    const raw = await prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        a.fin_month_no,
        CASE
          WHEN ABS(SUM(a.net_sale_incl_coupon)) > 0.01
          THEN ROUND(SUM(a.margin_value_incl_coupon) / SUM(a.net_sale_incl_coupon) * 100, 2)
          ELSE NULL
        END as avg_margin,
        COUNT(DISTINCT a.item_code) as total_items
      FROM ${Prisma.raw(table)} a WITH (NOLOCK)
      ${itemJoinSql}
      WHERE ${salesWhereSql}
        AND ${Prisma.raw(OUTLIER_GUARD_SQL)}
        AND ${itemWhereSql}
      GROUP BY a.fin_month_no
      ORDER BY a.fin_month_no
      ${optionClause};
    `);

    const result = (raw || []).map((r) => {
      const monthNo = Number(r.fin_month_no);
      const meta = MONTH_NAMES_MAP[monthNo] || {
        key: `mgnM${monthNo}`,
        label: `M${monthNo}`,
      };
      return {
        no: monthNo,
        key: meta.key,
        label: meta.label,
        avgMargin: r.avg_margin != null ? Number(Number(r.avg_margin).toFixed(2)) : 0,
        totalItems: Number(r.total_items || 0),
      };
    });

    summaryCache.set(cacheKey, result);
    return result;
  } catch (err: any) {
    console.error("[ItemMarginComparison] Error fetching benchmarks:", err);
    return [];
  }
}

export interface ItemMarginComparisonResponse {
  success: boolean;
  data: ItemMarginRowData[];
  months: MonthBenchmark[];
  summary: {
    totalItems: number;
    activeCount: number;
    inactiveCount: number;
    tempActiveCount: number;
    localCount: number;
    importCount: number;
  };
  pagination: {
    page: number;
    limit: number;
    totalRows: number;
    totalPages: number;
    hasMore: boolean;
  };
}

/**
 * Fetch real Item Margin Comparison report data
 */
export async function fetchItemMarginComparisonData(
  params: ItemMarginComparisonQueryParams
): Promise<ItemMarginComparisonResponse> {
  const finYear = params.finYear || 2026;
  const page = Math.max(1, Number(params.page) || 1);
  const maxLimit = params.isExport ? 100000 : 2000;
  const limit = Math.max(
    1,
    Math.min(Number(params.limit) || (params.isExport ? 100000 : 100), maxLimit)
  );
  const offset = (page - 1) * limit;

  const startDate = sanitizeDateStr(params.startDate);
  const endDate = sanitizeDateStr(params.endDate);
  const useDailyTable = Boolean(startDate || endDate);
  const salesTable = useDailyTable ? "agg_sale_day" : "agg_sale_month";

  // Build parameterized sales-level filters (Date range + Branches)
  const salesWhereClauses: Prisma.Sql[] = [];
  if (useDailyTable) {
    if (startDate) salesWhereClauses.push(Prisma.sql`a.sale_date >= ${startDate}`);
    if (endDate) salesWhereClauses.push(Prisma.sql`a.sale_date <= ${endDate}`);
  } else {
    salesWhereClauses.push(Prisma.sql`a.fin_year = ${finYear}`);
  }

  const branchCodes = parseListParam(params.branches)
    .map((b) => Number(b))
    .filter((n) => !isNaN(n) && n > 0);
  if (branchCodes.length > 0) {
    salesWhereClauses.push(Prisma.sql`a.store_code IN (${Prisma.join(branchCodes)})`);
  }

  const salesWhereSql = Prisma.join(salesWhereClauses, " AND ");

  // 2. Build parameterized item-level where filters
  const whereClauses: Prisma.Sql[] = [Prisma.sql`1=1`];

  if (params.search && params.search.trim()) {
    const pattern = `%${params.search.trim()}%`;
    whereClauses.push(Prisma.sql`(
      i.item_code LIKE ${pattern}
      OR i.item_name LIKE ${pattern}
      OR i.item_desc LIKE ${pattern}
      OR i.supplier_name LIKE ${pattern}
      OR i.department LIKE ${pattern}
      OR i.category LIKE ${pattern}
      OR i.sub_category LIKE ${pattern}
    )`);
  }

  const depts = parseListParam(params.department);
  if (depts.length === 1) {
    whereClauses.push(Prisma.sql`i.department = ${depts[0]}`);
  } else if (depts.length > 1) {
    whereClauses.push(Prisma.sql`i.department IN (${Prisma.join(depts)})`);
  }

  const cats = parseListParam(params.category);
  if (cats.length === 1) {
    whereClauses.push(Prisma.sql`i.category = ${cats[0]}`);
  } else if (cats.length > 1) {
    whereClauses.push(Prisma.sql`i.category IN (${Prisma.join(cats)})`);
  }

  const subCats = parseListParam(params.subCategory);
  if (subCats.length === 1) {
    whereClauses.push(Prisma.sql`i.sub_category = ${subCats[0]}`);
  } else if (subCats.length > 1) {
    whereClauses.push(Prisma.sql`i.sub_category IN (${Prisma.join(subCats)})`);
  }

  if (params.itemCode && params.itemCode.trim()) {
    const codes = params.itemCode
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
    if (codes.length === 1) {
      whereClauses.push(Prisma.sql`i.item_code LIKE ${`%${codes[0]}%`}`);
    } else if (codes.length > 1) {
      const orConds = codes.map((c) => Prisma.sql`i.item_code LIKE ${`%${c}%`}`);
      whereClauses.push(Prisma.sql`(${Prisma.join(orConds, " OR ")})`);
    }
  }

  const statuses = parseListParam(params.status);
  if (statuses.length === 1) {
    whereClauses.push(Prisma.sql`i.active_inactive = ${statuses[0]}`);
  } else if (statuses.length > 1) {
    whereClauses.push(Prisma.sql`i.active_inactive IN (${Prisma.join(statuses)})`);
  }

  const locs = parseListParam(params.impLocal);
  if (locs.length === 1) {
    whereClauses.push(Prisma.sql`i.exp_imp_sur = ${locs[0]}`);
  } else if (locs.length > 1) {
    whereClauses.push(Prisma.sql`i.exp_imp_sur IN (${Prisma.join(locs)})`);
  }

  const vendors = parseListParam(params.vendorName);
  if (vendors.length === 1) {
    whereClauses.push(Prisma.sql`i.supplier_name LIKE ${`%${vendors[0]}%`}`);
  } else if (vendors.length > 1) {
    const orConds = vendors.map((v) => Prisma.sql`i.supplier_name LIKE ${`%${v}%`}`);
    whereClauses.push(Prisma.sql`(${Prisma.join(orConds, " OR ")})`);
  }

  const hasItemFilter = whereClauses.length > 1;
  const whereSql = Prisma.join(whereClauses, " AND ");
  const filterSignature = JSON.stringify({
    finYear,
    startDate,
    endDate,
    branchCodes,
    search: params.search?.trim() || "",
    depts,
    cats,
    subCats,
    itemCode: params.itemCode?.trim() || "",
    statuses,
    locs,
    vendors,
  });

  // Check full-page response cache first (instant 0ms on repeat/back-and-forth requests)
  const fullCacheKey = `item-margin-page::${salesTable}::${filterSignature}::${page}::${limit}::${Boolean(params.isExport)}`;
  const cachedPage = summaryCache.get(fullCacheKey);
  if (cachedPage) {
    return cachedPage;
  }

  // Summary + ordered item_code list cache (shared across pages for the same filters)
  const indexCacheKey = `item-margin-index::${salesTable}::${filterSignature}`;
  const cachedIndex = summaryCache.get(indexCacheKey) as
    | {
        orderedCodes: string[];
        summary: {
          totalItems: number;
          activeCount: number;
          inactiveCount: number;
          tempActiveCount: number;
          localCount: number;
          importCount: number;
        };
      }
    | null;

  const indexPromise = cachedIndex
    ? Promise.resolve(cachedIndex)
    : prisma
        .$queryRaw<
          Array<{ item_code: string; active_inactive: string | null; exp_imp_sur: string | null }>
        >(Prisma.sql`
          WITH MatchedItemCodes AS (
            SELECT DISTINCT a.item_code
            FROM ${Prisma.raw(salesTable)} a WITH (NOLOCK)
            WHERE ${salesWhereSql}
              AND ${Prisma.raw(OUTLIER_GUARD_SQL)}
          )
          SELECT
            i.item_code,
            i.active_inactive,
            i.exp_imp_sur
          FROM items i WITH (NOLOCK)
          INNER HASH JOIN MatchedItemCodes m ON m.item_code = i.item_code
          WHERE ${whereSql}
          ORDER BY i.department, i.category, i.item_code;
        `)
        .then((matched) => {
          let activeCount = 0;
          let inactiveCount = 0;
          let tempActiveCount = 0;
          let localCount = 0;
          let importCount = 0;
          const orderedCodes: string[] = [];

          for (const row of matched || []) {
            orderedCodes.push(row.item_code);
            if (row.active_inactive === "ACTIVE") activeCount++;
            else if (row.active_inactive === "INACTIVE") inactiveCount++;
            else if (row.active_inactive === "TEMPORARY ACTIVE") tempActiveCount++;

            if (row.exp_imp_sur === "LOCAL") localCount++;
            else if (row.exp_imp_sur === "IMPORT") importCount++;
          }

          const entry = {
            orderedCodes,
            summary: {
              totalItems: orderedCodes.length,
              activeCount,
              inactiveCount,
              tempActiveCount,
              localCount,
              importCount,
            },
          };
          summaryCache.set(indexCacheKey, entry);
          return entry;
        });

  // Run Benchmarks + Ordered Item Index in parallel
  const [months, indexEntry] = await Promise.all([
    getMonthBenchmarks(finYear, {
      useDailyTable,
      salesWhereSql,
      itemWhereSql: whereSql,
      hasItemFilter,
      cacheSignature: filterSignature,
    }),
    indexPromise,
  ]);

  const totalRows = indexEntry.summary.totalItems;
  const pageCodes = indexEntry.orderedCodes.slice(offset, offset + limit);

  let rows: any[] = [];
  if (pageCodes.length > 0) {
    // Static pivot across all 12 fin_month_no values
    const staticPivotSelects = Object.entries(MONTH_NAMES_MAP)
      .map(
        ([mNo, meta]) =>
          `MAX(CASE WHEN s.fin_month_no = ${mNo} THEN s.margin_pct END) AS [${meta.key}]`
      )
      .join(",\n      ");

    // Batch in chunks of 500 (500 * 2 = 1000 params, well under SQL Server's 2100 param limit)
    const CHUNK_SIZE = 500;
    const chunkPromises: Promise<any[]>[] = [];

    for (let i = 0; i < pageCodes.length; i += CHUNK_SIZE) {
      const chunk = pageCodes.slice(i, i + CHUNK_SIZE);
      const inClause = Prisma.join(chunk);
      chunkPromises.push(
        prisma.$queryRaw<any[]>(Prisma.sql`
          WITH ItemSales AS (
            SELECT
              a.item_code,
              a.fin_month_no,
              CASE
                WHEN ABS(SUM(a.net_sale_incl_coupon)) > 0.01
                THEN ROUND(SUM(a.margin_value_incl_coupon) / SUM(a.net_sale_incl_coupon) * 100, 2)
                ELSE NULL
              END AS margin_pct
            FROM ${Prisma.raw(salesTable)} a WITH (NOLOCK)
            WHERE a.item_code IN (${inClause})
              AND ${salesWhereSql}
              AND ${Prisma.raw(OUTLIER_GUARD_SQL)}
            GROUP BY a.item_code, a.fin_month_no
          )
          SELECT
            i.item_code AS itemCode,
            COALESCE(i.item_name, i.item_desc, i.item_code) AS itemDescription,
            COALESCE(i.supplier_name, 'N/A') AS vendorName,
            COALESCE(i.department, 'N/A') AS department,
            COALESCE(i.category, 'N/A') AS category,
            COALESCE(i.sub_category, 'N/A') AS subCategory,
            COALESCE(i.gst_category, 'N/A') AS gstCategory,
            COALESCE(i.launch_month, '-') AS launchMonth,
            COALESCE(i.active_inactive, 'ACTIVE') AS status,
            COALESCE(i.exp_imp_sur, 'LOCAL') AS impLocal,
            ${Prisma.raw(staticPivotSelects)}
          FROM items i WITH (NOLOCK)
          LEFT JOIN ItemSales s ON s.item_code = i.item_code
          WHERE i.item_code IN (${inClause})
          GROUP BY
            i.item_code, i.item_name, i.item_desc, i.supplier_name,
            i.department, i.category, i.sub_category, i.gst_category,
            i.launch_month, i.active_inactive, i.exp_imp_sur
          ORDER BY i.department, i.category, i.item_code;
        `)
      );
    }

    const chunkResults = await Promise.all(chunkPromises);
    rows = chunkResults.flat();
  }

  const formattedRows: ItemMarginRowData[] = (rows || []).map((r, idx) => {
    const item: ItemMarginRowData = {
      id: offset + idx + 1,
      department: String(r.department || ""),
      category: String(r.category || ""),
      subCategory: String(r.subCategory || ""),
      gstCategory: String(r.gstCategory || ""),
      launchMonth: String(r.launchMonth || "-"),
      status: String(r.status || "ACTIVE"),
      impLocal: String(r.impLocal || "LOCAL"),
      itemCode: String(r.itemCode || ""),
      itemDescription: String(r.itemDescription || ""),
      vendorName: String(r.vendorName || ""),
    };

    // Attach month margins
    for (const m of months) {
      const val = r[m.key];
      item[m.key] = val != null ? Number(Number(val).toFixed(2)) : null;
    }

    return item;
  });

  const totalPages = Math.ceil(totalRows / limit) || 1;
  const hasMore = offset + formattedRows.length < totalRows;

  const response: ItemMarginComparisonResponse = {
    success: true,
    data: formattedRows,
    months,
    summary: indexEntry.summary,
    pagination: {
      page,
      limit,
      totalRows,
      totalPages,
      hasMore,
    },
  };

  summaryCache.set(fullCacheKey, response);
  return response;
}

/**
 * Fetch distinct filter dropdown options for Departments, Categories, Vendors
 */
export async function fetchItemMarginComparisonFilters() {
  const cacheKey = "item-margin-filters";
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  const [departments, categories, vendors] = await Promise.all([
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT DISTINCT department
      FROM items WITH (NOLOCK)
      WHERE department IS NOT NULL AND department <> ''
      ORDER BY department;
    `),
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT DISTINCT category
      FROM items WITH (NOLOCK)
      WHERE category IS NOT NULL AND category <> ''
      ORDER BY category;
    `),
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT DISTINCT supplier_name as vendorName
      FROM items WITH (NOLOCK)
      WHERE supplier_name IS NOT NULL AND supplier_name <> ''
      ORDER BY supplier_name;
    `),
  ]);

  const result = {
    departments: (departments || []).map((d) => d.department),
    categories: (categories || []).map((c) => c.category),
    vendors: (vendors || []).map((v) => v.vendorName),
  };
  summaryCache.set(cacheKey, result);
  return result;
}

/**
 * Helper to compute Excel column letter from 1-based index
 */
function getExcelColumnLetter(colIndex: number): string {
  let letter = "";
  while (colIndex > 0) {
    const temp = (colIndex - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    colIndex = Math.floor((colIndex - temp - 1) / 26);
  }
  return letter;
}

/**
 * Export full comparison data to Excel matching original multi-color report format
 * with standard font sizes and professional corporate styling.
 */
export async function buildItemMarginComparisonWorkbook(
  params: ItemMarginComparisonQueryParams
): Promise<ExcelJS.Workbook> {
  // Query all matching rows without pagination cap
  const result = await fetchItemMarginComparisonData({
    ...params,
    page: 1,
    limit: 100000,
    isExport: true,
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Reporting App";
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet("Item Wise Margin Comparison");

  // Keep gridlines visible and freeze top 4 rows so headers remain sticky
  worksheet.views = [{ state: "frozen", ySplit: 4, showGridLines: true }];

  const months = result.months || [];
  const rows = result.data || [];
  const summary = result.summary || {
    totalItems: rows.length,
    activeCount: 0,
    inactiveCount: 0,
    tempActiveCount: 0,
    localCount: 0,
    importCount: 0,
  };

  const startMonthCol = 11; // Column K is 11
  const totalCols = Math.max(10 + months.length, 10);
  const lastColLetter = getExcelColumnLetter(totalCols);

  // Styling Palettes
  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFD1D5DB" } },
    left: { style: "thin", color: { argb: "FFD1D5DB" } },
    bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
    right: { style: "thin", color: { argb: "FFD1D5DB" } },
  };

  const doubleBottomBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FF000000" } },
    left: { style: "thin", color: { argb: "FFD1D5DB" } },
    bottom: { style: "double", color: { argb: "FF000000" } },
    right: { style: "thin", color: { argb: "FFD1D5DB" } },
  };

  const navyBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1F4E78" },
  };

  const infoRowFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFDDEBF7" },
  };

  const headerPeachFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF8CBAD" },
  };

  const subHeaderPeachFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFCE4D6" },
  };

  const zebraEvenFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF9FAFB" },
  };

  const whiteFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFFFFF" },
  };

  const activeGreenFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE2EFDA" },
  };

  const inactiveRedFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFCE4D6" },
  };

  const tempActiveYellowFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFF2CC" },
  };

  const importBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEDF2F7" },
  };

  const marginCellFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFDF2E9" },
  };

  // Reusable Font & Alignment singletons (dramatically speeds up generating 350,000+ cells)
  const fontNormal: Partial<ExcelJS.Font> = { name: "Arial", size: 10 };
  const fontBold: Partial<ExcelJS.Font> = { name: "Arial", size: 10, bold: true };
  const fontActive: Partial<ExcelJS.Font> = { name: "Arial", size: 10, bold: true, color: { argb: "FF276A3C" } };
  const fontInactive: Partial<ExcelJS.Font> = { name: "Arial", size: 10, bold: true, color: { argb: "FFC00000" } };
  const fontTempActive: Partial<ExcelJS.Font> = { name: "Arial", size: 10, bold: true, color: { argb: "FF8A6D3B" } };
  const fontImport: Partial<ExcelJS.Font> = { name: "Arial", size: 10, bold: true, color: { argb: "FF1F4E78" } };
  const fontNegativeMargin: Partial<ExcelJS.Font> = { name: "Arial", size: 10, color: { argb: "FFC00000" } };
  const fontNullMargin: Partial<ExcelJS.Font> = { name: "Arial", size: 10, color: { argb: "FF9CA3AF" } };

  const alignLeft: Partial<ExcelJS.Alignment> = { horizontal: "left", vertical: "middle" };
  const alignCenter: Partial<ExcelJS.Alignment> = { horizontal: "center", vertical: "middle" };
  const alignRight: Partial<ExcelJS.Alignment> = { horizontal: "right", vertical: "middle" };

  // Row 1: Title Banner
  worksheet.mergeCells(`A1:${lastColLetter}1`);
  const titleRow = worksheet.getRow(1);
  titleRow.height = 36;
  const titleCell = titleRow.getCell(1);
  titleCell.value = "ITEM WISE MONTHLY MARGIN COMPARISON REPORT";
  titleCell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = navyBlueFill;
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  for (let c = 1; c <= totalCols; c++) {
    titleRow.getCell(c).border = thinBorder;
  }

  // Row 2: Info / Filter / Metadata Bar
  worksheet.mergeCells(`A2:${lastColLetter}2`);
  const infoRow = worksheet.getRow(2);
  infoRow.height = 22;
  const infoCell = infoRow.getCell(1);
  const finYearLabel = params.finYear ? `FY ${params.finYear}-${Number(params.finYear) + 1}` : "FY 2024-2025";
  const genDate = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const activeFiltersText = formatActiveFiltersSummary([
    {
      label: "Date Range",
      value:
        params.startDate || params.endDate
          ? `${params.startDate || "Start"} to ${params.endDate || "End"}`
          : "",
    },
    { label: "Branches", value: params.branches },
    { label: "Department", value: params.department },
    { label: "Category", value: params.category },
    { label: "Subcategory", value: params.subCategory },
    { label: "Status", value: params.status },
    { label: "Imp/Local", value: params.impLocal },
    { label: "Vendor", value: params.vendorName },
    { label: "Item Code", value: params.itemCode },
    { label: "Search", value: params.search },
  ]);
  infoCell.value = `Generated On: ${genDate}  |  ${finYearLabel}  |  Total Items: ${summary.totalItems ?? rows.length} (Active: ${summary.activeCount ?? 0}, Inactive: ${summary.inactiveCount ?? 0}, Local: ${summary.localCount ?? 0}, Import: ${summary.importCount ?? 0})  |  ${activeFiltersText}`;
  infoCell.font = { name: "Arial", size: 10, italic: true, bold: true, color: { argb: "FF1F4E78" } };
  infoCell.fill = infoRowFill;
  infoCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  for (let c = 1; c <= totalCols; c++) {
    infoRow.getCell(c).border = thinBorder;
  }

  // Headers: Rows 3 and 4
  const staticHeaders = [
    "DEPARTMENT",
    "CATEGORY",
    "SUB CATEGORY",
    "GST CATEGORY",
    "LAUNCH MONTH",
    "ACTIVE / INACTIVE",
    "IMP / LOCAL",
    "ITEM CODE",
    "ITEM DESCRIPTION",
    "VENDOR NAME",
  ];

  worksheet.getRow(3).height = 24;
  worksheet.getRow(4).height = 24;

  // Merge static headers vertically across rows 3 & 4
  staticHeaders.forEach((h, idx) => {
    const colIdx = idx + 1;
    const colLetter = getExcelColumnLetter(colIdx);
    worksheet.mergeCells(`${colLetter}3:${colLetter}4`);
    const cell3 = worksheet.getCell(`${colLetter}3`);
    cell3.value = h;
    cell3.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell3.fill = navyBlueFill;
    cell3.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell3.border = thinBorder;

    const cell4 = worksheet.getCell(`${colLetter}4`);
    cell4.border = thinBorder;
  });

  // Month Columns in Rows 3 & 4
  months.forEach((m, idx) => {
    const colIdx = startMonthCol + idx;
    const colLetter = getExcelColumnLetter(colIdx);

    // Row 3: Month name with benchmark average percentage
    const cell3 = worksheet.getCell(`${colLetter}3`);
    cell3.value = `${m.label} (${m.avgMargin}%)`;
    cell3.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFC00000" } };
    cell3.fill = headerPeachFill;
    cell3.alignment = { horizontal: "center", vertical: "middle" };
    cell3.border = thinBorder;

    // Row 4: Child Header "MGN%"
    const cell4 = worksheet.getCell(`${colLetter}4`);
    cell4.value = "MGN%";
    cell4.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF1F4E78" } };
    cell4.fill = subHeaderPeachFill;
    cell4.alignment = { horizontal: "right", vertical: "middle" };
    cell4.border = thinBorder;
  });

  // Data Rows (Row 5 onwards)
  rows.forEach((r, rowIdx) => {
    const rowNum = 5 + rowIdx;
    const excelRow = worksheet.getRow(rowNum);
    excelRow.height = 20;

    const isEven = rowIdx % 2 === 1;
    const baseRowFill = isEven ? zebraEvenFill : whiteFill;

    // 1: Department
    const c1 = excelRow.getCell(1);
    c1.value = r.department || "-";
    c1.font = fontNormal;
    c1.fill = baseRowFill;
    c1.alignment = alignLeft;
    c1.border = thinBorder;

    // 2: Category
    const c2 = excelRow.getCell(2);
    c2.value = r.category || "-";
    c2.font = fontNormal;
    c2.fill = baseRowFill;
    c2.alignment = alignLeft;
    c2.border = thinBorder;

    // 3: Sub Category
    const c3 = excelRow.getCell(3);
    c3.value = r.subCategory || "-";
    c3.font = fontNormal;
    c3.fill = baseRowFill;
    c3.alignment = alignLeft;
    c3.border = thinBorder;

    // 4: GST Category
    const c4 = excelRow.getCell(4);
    c4.value = r.gstCategory || "-";
    c4.font = fontNormal;
    c4.fill = baseRowFill;
    c4.alignment = alignCenter;
    c4.border = thinBorder;

    // 5: Launch Month
    const c5 = excelRow.getCell(5);
    c5.value = r.launchMonth || "-";
    c5.font = fontNormal;
    c5.fill = baseRowFill;
    c5.alignment = alignCenter;
    c5.border = thinBorder;

    // 6: Status
    const c6 = excelRow.getCell(6);
    const statusVal = (r.status || "").trim().toUpperCase();
    c6.value = statusVal || "-";
    c6.alignment = alignCenter;
    c6.border = thinBorder;
    if (statusVal === "ACTIVE") {
      c6.fill = activeGreenFill;
      c6.font = fontActive;
    } else if (statusVal === "INACTIVE") {
      c6.fill = inactiveRedFill;
      c6.font = fontInactive;
    } else if (statusVal === "TEMP ACTIVE") {
      c6.fill = tempActiveYellowFill;
      c6.font = fontTempActive;
    } else {
      c6.fill = baseRowFill;
      c6.font = fontNormal;
    }

    // 7: Imp / Local
    const c7 = excelRow.getCell(7);
    const impVal = (r.impLocal || "").trim().toUpperCase();
    c7.value = impVal || "-";
    c7.alignment = alignCenter;
    c7.border = thinBorder;
    if (impVal === "IMPORT") {
      c7.fill = importBlueFill;
      c7.font = fontImport;
    } else {
      c7.fill = baseRowFill;
      c7.font = fontNormal;
    }

    // 8: Item Code
    const c8 = excelRow.getCell(8);
    c8.value = r.itemCode;
    c8.font = fontBold;
    c8.fill = baseRowFill;
    c8.alignment = alignCenter;
    c8.border = thinBorder;

    // 9: Item Description
    const c9 = excelRow.getCell(9);
    c9.value = r.itemDescription || "-";
    c9.font = fontNormal;
    c9.fill = baseRowFill;
    c9.alignment = alignLeft;
    c9.border = thinBorder;

    // 10: Vendor Name
    const c10 = excelRow.getCell(10);
    c10.value = r.vendorName || "-";
    c10.font = fontNormal;
    c10.fill = baseRowFill;
    c10.alignment = alignLeft;
    c10.border = thinBorder;

    // Months (11+)
    months.forEach((m, mIdx) => {
      const colIdx = startMonthCol + mIdx;
      const cell = excelRow.getCell(colIdx);
      const val = r[m.key];
      if (val != null) {
        cell.value = val / 100;
        cell.numFmt = "0.00%";
        cell.font = val < 0 ? fontNegativeMargin : fontNormal;
        cell.alignment = alignRight;
      } else {
        cell.value = "-";
        cell.font = fontNullMargin;
        cell.alignment = alignCenter;
      }
      cell.fill = marginCellFill;
      cell.border = thinBorder;
    });
  });

  // Summary Row at bottom: Benchmark Overall Average Margins
  const summaryRowIdx = 5 + rows.length;
  const summaryRow = worksheet.getRow(summaryRowIdx);
  summaryRow.height = 24;

  const lastStaticColLetter = getExcelColumnLetter(startMonthCol - 1); // "J"
  worksheet.mergeCells(`A${summaryRowIdx}:${lastStaticColLetter}${summaryRowIdx}`);
  const summaryLabelCell = worksheet.getCell(`A${summaryRowIdx}`);
  summaryLabelCell.value = "BENCHMARK OVERALL AVERAGE MARGIN";
  summaryLabelCell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
  summaryLabelCell.fill = navyBlueFill;
  summaryLabelCell.alignment = { horizontal: "right", vertical: "middle" };

  for (let c = 1; c <= 10; c++) {
    summaryRow.getCell(c).border = doubleBottomBorder;
  }

  months.forEach((m, idx) => {
    const colIdx = startMonthCol + idx;
    const cell = summaryRow.getCell(colIdx);
    cell.value = m.avgMargin != null ? m.avgMargin / 100 : null;
    cell.numFmt = "0.00%";
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFC00000" } };
    cell.fill = headerPeachFill;
    cell.alignment = { horizontal: "right", vertical: "middle" };
    cell.border = doubleBottomBorder;
  });

  // Set Standard Column Widths
  worksheet.getColumn(1).width = 20; // Department
  worksheet.getColumn(2).width = 22; // Category
  worksheet.getColumn(3).width = 24; // Sub Category
  worksheet.getColumn(4).width = 15; // GST Category
  worksheet.getColumn(5).width = 16; // Launch Month
  worksheet.getColumn(6).width = 18; // Status
  worksheet.getColumn(7).width = 15; // Imp/Local
  worksheet.getColumn(8).width = 18; // Item Code
  worksheet.getColumn(9).width = 42; // Item Description
  worksheet.getColumn(10).width = 34; // Vendor Name

  months.forEach((m, idx) => {
    worksheet.getColumn(startMonthCol + idx).width = 16;
  });

  return workbook;
}
