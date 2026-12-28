import { Response } from "express";
import ExcelJS from "exceljs";
import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";

export interface DayWiseStockSaleQuery {
  branches?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  vendors?: string | string[];
  status?: string | string[];
  activeInactive?: string | string[];
  sourcing?: string | string[];
  impLocal?: string | string[];
  brands?: string | string[];
  brand?: string | string[];
  search?: string;
  monthYear?: string; // e.g. "2026-11"
  months?: string | string[];
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  page?: number | string;
  limit?: number | string;
  isExport?: boolean | string;
}

export interface DayConfig {
  dateStr: string; // "01/11/2026"
  isoDate: string; // "2026-11-01"
  dayName: string; // "SUN", "MON", etc.
  dayNum: number;
  dayIndex?: number;
  isWeekend: boolean;
}

export interface DayWiseStockSaleItem {
  id: string;
  sno: number;
  storeName: string;
  companyName: string;
  department: string;
  category: string;
  subCategory: string;
  newCompanyName: string;
  sku: string;
  productName: string;
  dailyData: Record<
    string,
    {
      closingStock: number | null;
      netSaleQty: number | null;
    }
  >;
  totalSaleQty: number;
  closingStock: number | null;
  purchaseRate: number;
  saleRate: number;
  [key: string]: any; // flattened `c_${dateStr}` and `s_${dateStr}`
}

export interface DayWiseStockSaleMetrics {
  totalRecords: number;
  totalStores: number;
  totalSKUs: number;
  totalDays: number;
  totalSaleQty: number;
  totalClosingStock: number;
  currentPage: number;
  totalPages: number;
  hasMore: boolean;
  limit: number;
}

export interface DayWiseStockSaleResponse {
  days: DayConfig[];
  rows: DayWiseStockSaleItem[];
  pinnedBottomRow: any;
  summaryMetrics: DayWiseStockSaleMetrics;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function parseArrayParam(param?: string | string[]): string[] {
  if (!param) return [];
  if (Array.isArray(param)) {
    return param.map((p) => String(p).trim()).filter(Boolean);
  }
  return String(param)
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Generate DayConfig array for a given date range (inclusive).
 * Safely capped at 62 days to avoid oversized result sets.
 */
export function generateDayConfigsForRange(startDateStr: string, endDateStr: string): DayConfig[] {
  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const days: DayConfig[] = [];

  const [sY, sM, sD] = startDateStr.split("-").map(Number);
  const [eY, eM, eD] = endDateStr.split("-").map(Number);

  let cur = new Date(sY, sM - 1, sD);
  const end = new Date(eY, eM - 1, eD);

  let count = 0;
  while (cur <= end && count < 62) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    const dayOfWeek = cur.getDay();

    days.push({
      dateStr: `${d}/${m}/${y}`,
      isoDate: `${y}-${m}-${d}`,
      dayName: dayNames[dayOfWeek],
      dayNum: cur.getDate(),
      dayIndex: count,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    });

    cur.setDate(cur.getDate() + 1);
    count++;
  }

  // Fallback if dates were invalid
  if (days.length === 0) {
    return generateDayConfigsForMonth(2026, 11);
  }

  return days;
}

/**
 * Backward-compatible helper to generate DayConfig array for a single full month.
 */
export function generateDayConfigsForMonth(year: number, month: number): DayConfig[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const startStr = `${year}-${String(month).padStart(2, "0")}-01`;
  const endStr = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;
  return generateDayConfigsForRange(startStr, endStr);
}

/**
 * Resolves effective date range and builds dynamic DayConfig array from query parameters.
 */
export function resolveDateRange(query: DayWiseStockSaleQuery): {
  startDate: string;
  endDate: string;
  days: DayConfig[];
} {
  let startDate = query.startDate?.trim();
  let endDate = query.endDate?.trim();

  // If no explicit dates, check monthYear or months
  if (!startDate && !endDate) {
    let targetMonthStr = query.monthYear?.trim();
    if (!targetMonthStr && query.months) {
      const monthsArr = parseArrayParam(query.months);
      if (monthsArr.length > 0) {
        targetMonthStr = monthsArr[0];
      }
    }

    if (targetMonthStr) {
      const match = targetMonthStr.match(/(\d{4})[-_](\d{1,2})/);
      if (match) {
        const y = parseInt(match[1], 10);
        const m = parseInt(match[2], 10);
        const lastDay = new Date(y, m, 0).getDate();
        startDate = `${y}-${String(m).padStart(2, "0")}-01`;
        endDate = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
      }
    }
  }

  // Default fallback: dynamic 7-day inclusive window ending today (e.g. Dec 1 to Dec 7)
  const today = new Date();
  const sevenDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  const fmtLocal = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const defaultStartStr = fmtLocal(sevenDaysAgo);
  const defaultEndStr = fmtLocal(today);

  if (!startDate && !endDate) {
    startDate = defaultStartStr;
    endDate = defaultEndStr;
  } else if (startDate && !endDate) {
    const d = new Date(startDate);
    const y = isNaN(d.getFullYear()) ? today.getFullYear() : d.getFullYear();
    const m = isNaN(d.getMonth()) ? today.getMonth() + 1 : d.getMonth() + 1;
    const lastDay = new Date(y, m, 0).getDate();
    endDate = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  } else if (!startDate && endDate) {
    const d = new Date(endDate);
    const y = isNaN(d.getFullYear()) ? today.getFullYear() : d.getFullYear();
    const m = isNaN(d.getMonth()) ? today.getMonth() + 1 : d.getMonth() + 1;
    startDate = `${y}-${String(m).padStart(2, "0")}-01`;
  }

  // If startDate is somehow after endDate, swap them
  if (startDate! > endDate!) {
    const temp = startDate!;
    startDate = endDate!;
    endDate = temp;
  }

  const days = generateDayConfigsForRange(startDate!, endDate!);
  return { startDate: startDate!, endDate: endDate!, days };
}

/**
 * Builds SQL filter clauses for sales, stock, and item metadata.
 */
function buildFilterClauses(query: DayWiseStockSaleQuery, startDate: string, endDate: string) {
  const salesWhere: Prisma.Sql[] = [
    Prisma.sql`a.sale_date >= ${startDate}`,
    Prisma.sql`a.sale_date <= ${endDate}`,
  ];

  const stockWhere: Prisma.Sql[] = [
    Prisma.sql`c.report_date >= ${startDate}`,
    Prisma.sql`c.report_date <= ${endDate}`,
  ];

  const itemWhere: Prisma.Sql[] = [];

  // Branches / Stores
  const branchList = parseArrayParam(query.branches);
  if (branchList.length > 0) {
    const codes: number[] = [];
    const names: string[] = [];
    for (const b of branchList) {
      const num = Number(b);
      if (!isNaN(num) && num > 0) {
        codes.push(num);
      } else if (b.trim()) {
        names.push(b.trim());
      }
    }
    const branchOrClauses: Prisma.Sql[] = [];
    if (codes.length > 0) {
      branchOrClauses.push(Prisma.sql`a.store_code IN (${Prisma.join(codes)})`);
      stockWhere.push(Prisma.sql`c.branch_code IN (${Prisma.join(codes)})`);
    }
    if (names.length > 0) {
      branchOrClauses.push(Prisma.sql`b.branch_name IN (${Prisma.join(names)})`);
    }
    if (branchOrClauses.length > 0) {
      salesWhere.push(Prisma.sql`(${Prisma.join(branchOrClauses, " OR ")})`);
    }
  }

  // Departments
  const deptList = parseArrayParam(query.departments);
  if (deptList.length > 0) {
    const clause = Prisma.sql`i.department IN (${Prisma.join(deptList)})`;
    salesWhere.push(clause);
    stockWhere.push(clause);
    itemWhere.push(clause);
  }

  // Categories
  const catList = parseArrayParam(query.categories);
  if (catList.length > 0) {
    const clause = Prisma.sql`i.category IN (${Prisma.join(catList)})`;
    salesWhere.push(clause);
    stockWhere.push(clause);
    itemWhere.push(clause);
  }

  // Subcategories
  const subCatList = parseArrayParam(query.subcategories);
  if (subCatList.length > 0) {
    const clause = Prisma.sql`i.sub_category IN (${Prisma.join(subCatList)})`;
    salesWhere.push(clause);
    stockWhere.push(clause);
    itemWhere.push(clause);
  }

  // Vendors / Suppliers
  const vendorList = parseArrayParam(query.vendors);
  if (vendorList.length > 0) {
    const vendorClause = Prisma.sql`(i.supplier_name IN (${Prisma.join(vendorList)}) OR i.supplier_code IN (${Prisma.join(vendorList)}))`;
    salesWhere.push(vendorClause);
    stockWhere.push(vendorClause);
    itemWhere.push(vendorClause);
  }

  // Status (ACTIVE, INACTIVE, TEMPORARY ACTIVE)
  const statusList = parseArrayParam(query.status || query.activeInactive);
  if (statusList.length > 0) {
    const clause = Prisma.sql`i.active_inactive IN (${Prisma.join(statusList)})`;
    salesWhere.push(clause);
    stockWhere.push(clause);
    itemWhere.push(clause);
  }

  // Sourcing (LOCAL, IMPORT)
  const sourcingList = parseArrayParam(query.sourcing || query.impLocal);
  if (sourcingList.length > 0) {
    const clause = Prisma.sql`i.exp_imp_sur IN (${Prisma.join(sourcingList)})`;
    salesWhere.push(clause);
    stockWhere.push(clause);
    itemWhere.push(clause);
  }

  // Brand
  const brandList = parseArrayParam(query.brands || query.brand);
  if (brandList.length > 0) {
    const clause = Prisma.sql`i.brand IN (${Prisma.join(brandList)})`;
    salesWhere.push(clause);
    stockWhere.push(clause);
    itemWhere.push(clause);
  }

  // Search keyword (SKU, item name, supplier name, branch name, brand)
  if (query.search && query.search.trim()) {
    const pattern = `%${query.search.trim()}%`;
    salesWhere.push(
      Prisma.sql`(a.item_code LIKE ${pattern} OR i.item_name LIKE ${pattern} OR i.supplier_name LIKE ${pattern} OR b.branch_name LIKE ${pattern} OR i.brand LIKE ${pattern})`
    );
    stockWhere.push(
      Prisma.sql`(c.user_code LIKE ${pattern} OR i.item_name LIKE ${pattern} OR i.supplier_name LIKE ${pattern} OR i.brand LIKE ${pattern})`
    );
    itemWhere.push(
      Prisma.sql`(i.item_code LIKE ${pattern} OR i.item_name LIKE ${pattern} OR i.supplier_name LIKE ${pattern} OR i.brand LIKE ${pattern})`
    );
  }

  return {
    salesWhereSql: Prisma.join(salesWhere, " AND "),
    stockWhereSql: Prisma.join(stockWhere, " AND "),
    hasItemFilter: itemWhere.length > 0 || Boolean(query.search && query.search.trim()),
    hasBranchJoinNeeded: Boolean(
      (query.search && query.search.trim()) ||
        parseArrayParam(query.branches).some((b) => isNaN(Number(b)) || Number(b) <= 0)
    ),
  };
}

/**
 * Fetch Day Wise Opening Stock and Sale Report Store Wise live data from internal database.
 * Supports date range, branch, department, category, subcategory, vendor, status, sourcing,
 * brand, search keywords, and high-performance pagination.
 */
export async function getDayWiseStockSaleData(
  query: DayWiseStockSaleQuery = {}
): Promise<DayWiseStockSaleResponse> {
  // 1. Resolve date range and dynamic day columns
  const { startDate, endDate, days } = resolveDateRange(query);

  // 2. Build filter clauses
  const { salesWhereSql, stockWhereSql, hasItemFilter, hasBranchJoinNeeded } = buildFilterClauses(
    query,
    startDate,
    endDate
  );

  // 3. Pagination controls
  const page = Math.max(Number(query.page) || 1, 1);
  const isExport = query.isExport === true || query.isExport === "true";
  const limit = isExport
    ? Math.max(Number(query.limit) || 500000, 1)
    : Math.min(Math.max(Number(query.limit) || 1000, 1), 5000);
  const offset = (page - 1) * limit;

  // Check full-page summaryCache first (0ms on repeat/back-and-forth visits)
  const fullCacheKey = `day-wise-stock-sale::${startDate}::${endDate}::${salesWhereSql}::${page}::${limit}::${isExport}`;
  const cachedPage = summaryCache.get(fullCacheKey) as DayWiseStockSaleResponse | null;
  if (cachedPage) {
    return cachedPage;
  }

  const itemJoinSql = Prisma.raw(
    hasItemFilter ? "INNER HASH JOIN items i WITH (NOLOCK) ON i.item_code = a.item_code" : ""
  );
  const branchFilterJoinSql = Prisma.raw(
    hasBranchJoinNeeded ? "LEFT JOIN branch_master b WITH (NOLOCK) ON b.branch_code = a.store_code" : ""
  );
  const optionHintSql = Prisma.raw(
    `OPTION (HASH GROUP${hasItemFilter ? ", HASH JOIN" : ""})`
  );

  // 4. Concurrently fetch overall totals (cached per filter, 0ms on scroll) and PagedPairs
  const totalsCacheKey = `day-wise-stock-sale-totals::${startDate}::${endDate}::${JSON.stringify(salesWhereSql)}`;
  type CachedOverallTotals = {
    totalRecords: number;
    totalStores: number;
    totalSKUs: number;
    totalSaleQty: number;
    totalClosingStock: number;
    daySales: Record<string, number>;
    dayStocks: Record<string, number>;
  };
  const cachedTotals = summaryCache.get(totalsCacheKey) as CachedOverallTotals | null;

  const daySalesInnerSql = Prisma.raw(
    days
      .map((d, idx) => `SUM(CASE WHEN a.sale_date = '${d.isoDate}' THEN a.sale_qty ELSE 0 END) AS s_${idx}`)
      .join(",\n        ")
  );
  const daySalesOuterSql = Prisma.raw(
    days.map((_, idx) => `ISNULL(SUM(s_${idx}), 0) AS s_${idx}`).join(",\n      ")
  );
  const dayStockTotalsSql = Prisma.raw(
    days
      .map((d, idx) => `SUM(CASE WHEN c.report_date = '${d.isoDate}' THEN c.cs_qty ELSE 0 END) AS c_${idx}`)
      .join(",\n      ")
  );
  const stockItemJoinSql = Prisma.raw(
    hasItemFilter ? "INNER HASH JOIN items i WITH (NOLOCK) ON i.item_code = c.user_code" : ""
  );
  const stockOptionHintSql = Prisma.raw(hasItemFilter ? "OPTION (HASH JOIN)" : "");

  const totalsPromise: Promise<CachedOverallTotals> =
    cachedTotals !== null
      ? Promise.resolve(cachedTotals)
      : Promise.all([
          prisma.$queryRaw<any[]>(
            Prisma.sql`
            SELECT
              COUNT(*) AS totalRecords,
              COUNT(DISTINCT store_code) AS totalStores,
              COUNT(DISTINCT item_code) AS totalSKUs,
              ISNULL(SUM(total_qty), 0) AS totalSaleQty,
              ${daySalesOuterSql}
            FROM (
              SELECT
                a.store_code,
                a.item_code,
                SUM(a.sale_qty) AS total_qty,
                ${daySalesInnerSql}
              FROM agg_sale_day a WITH (NOLOCK)
              ${itemJoinSql}
              ${branchFilterJoinSql}
              WHERE ${salesWhereSql}
              GROUP BY a.store_code, a.item_code
            ) t
            ${optionHintSql};
          `
          ),
          prisma.$queryRaw<any[]>(
            Prisma.sql`
            SELECT
              ${dayStockTotalsSql}
            FROM closing_stock c WITH (NOLOCK)
            ${stockItemJoinSql}
            WHERE ${stockWhereSql}
            ${stockOptionHintSql};
          `
          ),
        ]).then(([salesTotRows, stockTotRows]) => {
          const sRow = salesTotRows?.[0] || {};
          const cRow = stockTotRows?.[0] || {};
          const daySales: Record<string, number> = {};
          const dayStocks: Record<string, number> = {};
          let latestClosingStock = 0;

          days.forEach((d, idx) => {
            daySales[d.dateStr] = Number(sRow[`s_${idx}`] || 0);
            const cVal = cRow[`c_${idx}`] != null ? Number(cRow[`c_${idx}`]) : 0;
            dayStocks[d.dateStr] = cVal;
          });

          for (let i = days.length - 1; i >= 0; i--) {
            const cVal = dayStocks[days[i].dateStr];
            if (cVal > 0) {
              latestClosingStock = cVal;
              break;
            }
          }

          const computed: CachedOverallTotals = {
            totalRecords: Number(sRow.totalRecords || 0),
            totalStores: Number(sRow.totalStores || 0),
            totalSKUs: Number(sRow.totalSKUs || 0),
            totalSaleQty: Number(sRow.totalSaleQty || 0),
            totalClosingStock: latestClosingStock,
            daySales,
            dayStocks,
          };
          summaryCache.set(totalsCacheKey, computed);
          return computed;
        });

  const pagedPairsPromise = prisma.$queryRaw<
    Array<{ store_code: number; item_code: string; total_qty: number; branch_name: string }>
  >(
    Prisma.sql`
    ;WITH StoreItemSummary AS (
      SELECT
        a.store_code,
        a.item_code,
        SUM(a.sale_qty) AS total_qty
      FROM agg_sale_day a WITH (NOLOCK)
      ${itemJoinSql}
      ${branchFilterJoinSql}
      WHERE ${salesWhereSql}
      GROUP BY a.store_code, a.item_code
    )
    SELECT
      s.store_code,
      s.item_code,
      s.total_qty,
      ISNULL(b.branch_name, CONCAT('Branch ', s.store_code)) AS branch_name
    FROM StoreItemSummary s
    LEFT JOIN branch_master b WITH (NOLOCK) ON b.branch_code = s.store_code
    ORDER BY branch_name ASC, s.total_qty DESC, s.store_code ASC, s.item_code ASC
    OFFSET ${offset} ROWS
    FETCH NEXT ${limit} ROWS ONLY
    ${optionHintSql};
  `
  );

  const [overallTotals, pagedPairs] = await Promise.all([totalsPromise, pagedPairsPromise]);
  const totalRecords = overallTotals.totalRecords;
  const totalPages = Math.max(Math.ceil(totalRecords / limit), 1);

  // Build lookup map from isoDate -> dateStr ("dd/MM/yyyy") without slow SQL FORMAT()
  const isoToDateStr = new Map<string, string>();
  for (const d of days) {
    isoToDateStr.set(d.isoDate, d.dateStr);
  }

  // 5. Fetch StockDaily, SaleDaily, and Item metadata ONLY for the `limit` paged pairs (in parallel)
  const itemMap = new Map<string, DayWiseStockSaleItem>();
  const daySalesTotals = new Map<string, number>();
  for (const d of days) {
    daySalesTotals.set(d.dateStr, 0);
  }

  if (pagedPairs.length > 0) {
    const uniqueCodes = Array.from(new Set(pagedPairs.map((p) => p.item_code)));
    const uniqueStores = Array.from(new Set(pagedPairs.map((p) => Number(p.store_code))));
    const codeChunks = chunkArray(uniqueCodes, 500);
    const pairKeySet = new Set(pagedPairs.map((p) => `${p.store_code}_${p.item_code}`));

    const [itemsMetaChunks, stockChunks, saleChunks] = await Promise.all([
      Promise.all(
        codeChunks.map((codes) =>
          prisma.$queryRaw<any[]>(
            Prisma.sql`
              SELECT
                item_code,
                ISNULL(item_name, item_code) AS product_name,
                ISNULL(department, 'GENERAL') AS department,
                ISNULL(category, 'GENERAL') AS category,
                ISNULL(sub_category, 'GENERAL') AS sub_category,
                ISNULL(supplier_code, '') AS company_code,
                ISNULL(supplier_name, '') AS company_name,
                ISNULL(purchase_rate, 0) AS purchase_rate,
                ISNULL(basic_rate, 0) AS basic_rate
              FROM items WITH (NOLOCK)
              WHERE item_code IN (${Prisma.join(codes)});
            `
          )
        )
      ),
      Promise.all(
        codeChunks.map((codes) =>
          prisma.$queryRaw<any[]>(
            Prisma.sql`
              SELECT
                c.branch_code,
                c.user_code,
                CONVERT(varchar(10), c.report_date, 120) AS report_iso_date,
                SUM(c.cs_qty) AS cs_qty
              FROM closing_stock c WITH (NOLOCK)
              WHERE c.branch_code IN (${Prisma.join(uniqueStores)})
                AND c.user_code IN (${Prisma.join(codes)})
                AND c.report_date >= ${startDate}
                AND c.report_date <= ${endDate}
              GROUP BY c.branch_code, c.user_code, c.report_date;
            `
          )
        )
      ),
      Promise.all(
        codeChunks.map((codes) =>
          prisma.$queryRaw<any[]>(
            Prisma.sql`
              SELECT
                a.store_code,
                a.item_code,
                CONVERT(varchar(10), a.sale_date, 120) AS sale_iso_date,
                a.sale_qty AS day_sale_qty
              FROM agg_sale_day a WITH (NOLOCK)
              WHERE a.store_code IN (${Prisma.join(uniqueStores)})
                AND a.item_code IN (${Prisma.join(codes)})
                AND a.sale_date >= ${startDate}
                AND a.sale_date <= ${endDate};
            `
          )
        )
      ),
    ]);

    const itemsMetaRows = itemsMetaChunks.flat();
    const stockRows = stockChunks.flat();
    const saleRows = saleChunks.flat();

    const itemMetaMap = new Map<string, any>();
    for (const im of itemsMetaRows) {
      itemMetaMap.set(im.item_code, im);
    }

    const stockByPair = new Map<string, Map<string, number>>();
    for (const sr of stockRows) {
      const pKey = `${sr.branch_code}_${sr.user_code}`;
      if (!pairKeySet.has(pKey)) continue;
      let m = stockByPair.get(pKey);
      if (!m) {
        m = new Map();
        stockByPair.set(pKey, m);
      }
      const dStr = isoToDateStr.get(sr.report_iso_date);
      if (dStr) {
        m.set(dStr, Number(sr.cs_qty || 0));
      }
    }

    let sno = offset + 1;
    for (const p of pagedPairs) {
      const key = `${p.store_code}_${p.item_code}`;
      const im = itemMetaMap.get(p.item_code);
      const pRate = Number(im?.purchase_rate || im?.basic_rate || 0);
      const sRate = pRate > 0 ? Number((pRate * 1.8).toFixed(2)) : 0;
      const pairStock = stockByPair.get(key);

      let latestClosingStock: number | null = null;
      if (pairStock) {
        for (let i = days.length - 1; i >= 0; i--) {
          const val = pairStock.get(days[i].dateStr);
          if (val !== undefined) {
            latestClosingStock = val;
            break;
          }
        }
      }

      const newItem: DayWiseStockSaleItem = {
        id: key,
        sno: sno++,
        storeName: p.branch_name,
        companyName: im?.company_code || "1019",
        department: im?.department || "GENERAL",
        category: im?.category || "GENERAL",
        subCategory: im?.sub_category || "GENERAL",
        newCompanyName: im?.company_name || "COMPANY",
        sku: p.item_code,
        productName: im?.product_name || p.item_code,
        dailyData: {},
        totalSaleQty: Number(p.total_qty || 0),
        closingStock: latestClosingStock,
        purchaseRate: pRate,
        saleRate: sRate,
      };

      for (const d of days) {
        const stockVal = pairStock?.get(d.dateStr) ?? null;
        newItem.dailyData[d.dateStr] = {
          closingStock: stockVal,
          netSaleQty: null,
        };
        newItem[`c_${d.dateStr}`] = stockVal;
        newItem[`s_${d.dateStr}`] = null;
      }

      itemMap.set(key, newItem);
    }

    for (const sr of saleRows) {
      const key = `${sr.store_code}_${sr.item_code}`;
      const item = itemMap.get(key);
      if (!item) continue;
      const dateStr = isoToDateStr.get(sr.sale_iso_date);
      if (!dateStr) continue;
      const qty = Number(sr.day_sale_qty || 0);

      if (item.dailyData[dateStr]) {
        item.dailyData[dateStr].netSaleQty = qty;
        item[`s_${dateStr}`] = qty;
      }
      if (daySalesTotals.has(dateStr)) {
        daySalesTotals.set(dateStr, (daySalesTotals.get(dateStr) || 0) + qty);
      }
    }
  }

  const rows = Array.from(itemMap.values());

  // 6. Pinned Bottom Row (Overall Totals across all matching rows, constant while scrolling)
  const pinnedBottomRow: any = {
    _isPinnedTotal: true,
    sno: "",
    storeName: "TOTAL",
    companyName: "",
    department: "",
    category: "",
    subCategory: "",
    newCompanyName: "",
    sku: "",
    productName: `${totalRecords.toLocaleString()} Items`,
    totalSaleQty: overallTotals.totalSaleQty,
    closingStock: overallTotals.totalClosingStock > 0 ? overallTotals.totalClosingStock : null,
    purchaseRate: "",
    saleRate: "",
  };

  for (const d of days) {
    const cTotal = overallTotals.dayStocks[d.dateStr];
    const sTotal = overallTotals.daySales[d.dateStr];
    pinnedBottomRow[`c_${d.dateStr}`] = cTotal && cTotal > 0 ? cTotal : null;
    pinnedBottomRow[`s_${d.dateStr}`] = sTotal && sTotal > 0 ? sTotal : null;
  }

  const response: DayWiseStockSaleResponse = {
    days,
    rows,
    pinnedBottomRow,
    summaryMetrics: {
      totalRecords,
      totalStores: overallTotals.totalStores,
      totalSKUs: overallTotals.totalSKUs,
      totalDays: days.length,
      totalSaleQty: overallTotals.totalSaleQty,
      totalClosingStock: overallTotals.totalClosingStock,
      currentPage: page,
      totalPages,
      hasMore: page < totalPages,
      limit,
    },
  };

  summaryCache.set(fullCacheKey, response);
  return response;
}

/**
 * High-performance streaming Excel export for Day Wise Opening Stock and Sale Report Store Wise.
 * Handles large datasets with constant low memory usage via ExcelJS streaming WorkbookWriter.
 */
export async function exportDayWiseStockSaleExcelStream(
  res: Response,
  query: DayWiseStockSaleQuery = {}
): Promise<void> {
  // 1. Resolve date range and dynamic day columns
  const { startDate, endDate, days } = resolveDateRange(query);

  // 2. Build filter clauses
  const { salesWhereSql } = buildFilterClauses(query, startDate, endDate);

  // 3. HTTP headers for Excel download
  const filename = `DAY-WISE STOCK AND SALE REPORT STORE WISE_${startDate}_to_${endDate}_${Date.now()}.xlsx`;
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );

  // 4. Create streaming Excel WorkbookWriter
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: res,
    useStyles: true,
    useSharedStrings: false,
  });

  const worksheet = workbook.addWorksheet("Day Wise Stock & Sale");

  // Row 1: Title
  const titleRow = worksheet.addRow([
    `Day Wise Opening Stock and Sale Report Store Wise (${startDate} to ${endDate})`,
  ]);
  titleRow.height = 30;
  worksheet.mergeCells("A1:I1");
  const titleCell = worksheet.getCell("A1");
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1F4E78" },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  titleRow.commit();

  // Row 2: Active Filters
  const totalSheetCols = 9 + days.length * 2 + 4;
  const filterSummary = formatActiveFiltersSummary([
    { label: "Date Range", value: `${startDate} to ${endDate}` },
    { label: "Branches", value: query.branches },
    { label: "Departments", value: query.departments },
    { label: "Categories", value: query.categories },
    { label: "Subcategories", value: query.subcategories },
    { label: "Vendors", value: query.vendors },
    { label: "Brands", value: query.brands || query.brand },
    { label: "Status", value: query.status || query.activeInactive },
    { label: "Sourcing", value: query.sourcing || query.impLocal },
    { label: "Search", value: query.search },
  ]);
  addActiveFiltersRow(worksheet, filterSummary, totalSheetCols, { streaming: true });

  // Row 3: Top Group Headers
  const row2Values = [
    "SNO.",
    "Store Name",
    "COMPANY NAME",
    "DEPARTMENT",
    "CATEGORY",
    "SUB CATEGORY",
    "NEW COMPANY NAME",
    "SKU",
    "PRODUCT NAME",
  ];

  days.forEach((day) => {
    row2Values.push(
      `${day.dateStr} (${day.dayName})`,
      `${day.dateStr} (${day.dayName})`
    );
  });

  row2Values.push("TOTAL SALE QTY", "CLOSING STOCK", "PURCHASE RATE", "SALE RATE");

  const headerRow1 = worksheet.addRow(row2Values);
  headerRow1.height = 24;

  // Row 3: Sub Headers
  const row3Values = ["", "", "", "", "", "", "", "", ""];
  days.forEach(() => {
    row3Values.push("Closing Stock", "Net Sale Quantity");
  });
  row3Values.push("", "", "", "");

  const headerRow2 = worksheet.addRow(row3Values);
  headerRow2.height = 24;

  // Styling & Cell Merges for Headers (Row 3 & Row 4)
  const staticColLetters = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
  staticColLetters.forEach((col) => {
    worksheet.mergeCells(`${col}3:${col}4`);
    const cell = worksheet.getCell(`${col}3`);
    cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1F4E78" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  let colIdx = 10;
  days.forEach((day) => {
    worksheet.mergeCells(3, colIdx, 3, colIdx + 1);
    const cell = worksheet.getCell(3, colIdx);
    cell.font = { name: "Arial", size: 9, bold: true };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: day.isWeekend ? "FFF8CBAD" : "FFBDD7EE" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };

    const subCell1 = worksheet.getCell(4, colIdx);
    subCell1.font = { name: "Arial", size: 9, bold: true };
    subCell1.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: day.isWeekend ? "FFFCE4D6" : "FFF2F2F2" },
    };
    subCell1.alignment = { vertical: "middle", horizontal: "center" };

    const subCell2 = worksheet.getCell(4, colIdx + 1);
    subCell2.font = { name: "Arial", size: 9, bold: true };
    subCell2.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: day.isWeekend ? "FFFCE4D6" : "FFF2F2F2" },
    };
    subCell2.alignment = { vertical: "middle", horizontal: "center" };

    colIdx += 2;
  });

  const summaryHeaders = ["TOTAL SALE QTY", "CLOSING STOCK", "PURCHASE RATE", "SALE RATE"];
  summaryHeaders.forEach((_, idx) => {
    const curCol = 10 + days.length * 2 + idx;
    worksheet.mergeCells(3, curCol, 4, curCol);
    const cell = worksheet.getCell(3, curCol);
    cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: idx === 0 ? "FF2E75B6" : "FF1F4E78" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  headerRow1.commit();
  headerRow2.commit();

  // 5. Pivoted SQL Query combining Daily Sales and Daily Closing Stock
  const daySalesCaseStatements = days.map(
    (d, idx) => `SUM(CASE WHEN a.sale_date = '${d.isoDate}' THEN a.sale_qty ELSE NULL END) AS [s_${idx}]`
  );
  const dayStockCaseStatements = days.map(
    (d, idx) => `SUM(CASE WHEN c.report_date = '${d.isoDate}' THEN c.cs_qty ELSE NULL END) AS [c_${idx}]`
  );

  const daySalesCaseSql = Prisma.raw(daySalesCaseStatements.join(",\n        "));
  const dayStockCaseSql = Prisma.raw(dayStockCaseStatements.join(",\n        "));
  const daySelectColsSql = Prisma.raw(
    days.map((_, idx) => `s.[s_${idx}], cs.[c_${idx}]`).join(",\n      ")
  );

  const rows = await prisma.$queryRaw<any[]>(
    Prisma.sql`
    ;WITH SalesAgg AS (
      SELECT
        a.store_code,
        a.item_code,
        SUM(a.sale_qty) AS total_sale_qty,
        ${daySalesCaseSql}
      FROM agg_sale_day a WITH (NOLOCK)
      LEFT JOIN items i WITH (NOLOCK) ON i.item_code = a.item_code
      LEFT JOIN branch_master b WITH (NOLOCK) ON b.branch_code = a.store_code
      WHERE ${salesWhereSql}
      GROUP BY a.store_code, a.item_code
    ),
    StockAgg AS (
      SELECT
        c.branch_code,
        c.user_code,
        ${dayStockCaseSql}
      FROM closing_stock c WITH (NOLOCK)
      JOIN SalesAgg s ON s.store_code = c.branch_code AND s.item_code = c.user_code
      WHERE c.report_date >= ${startDate} AND c.report_date <= ${endDate}
      GROUP BY c.branch_code, c.user_code
    )
    SELECT
      s.store_code,
      s.item_code,
      ISNULL(b.branch_name, CONCAT('Branch ', s.store_code)) AS store_name,
      ISNULL(i.supplier_code, '') AS company_code,
      ISNULL(i.department, 'GENERAL') AS department,
      ISNULL(i.category, 'GENERAL') AS category,
      ISNULL(i.sub_category, 'GENERAL') AS sub_category,
      ISNULL(i.supplier_name, '') AS company_name,
      ISNULL(i.item_name, s.item_code) AS product_name,
      ISNULL(i.purchase_rate, 0) AS purchase_rate,
      ISNULL(i.basic_rate, 0) AS basic_rate,
      s.total_sale_qty,
      ${daySelectColsSql}
    FROM SalesAgg s
    LEFT JOIN StockAgg cs ON cs.branch_code = s.store_code AND cs.user_code = s.item_code
    LEFT JOIN items i WITH (NOLOCK) ON i.item_code = s.item_code
    LEFT JOIN branch_master b WITH (NOLOCK) ON b.branch_code = s.store_code
    ORDER BY store_name ASC, s.total_sale_qty DESC, s.store_code ASC, s.item_code ASC
  `
  );

  // 6. Stream all records directly into the response
  const daySalesTotals: number[] = new Array(days.length).fill(0);
  const dayStockTotals: number[] = new Array(days.length).fill(0);
  let grandTotalSaleQty = 0;
  let grandTotalClosingStock = 0;
  let sno = 1;

  for (const r of rows) {
    const pRate = Number(r.purchase_rate || r.basic_rate || 0);
    const sRate = pRate > 0 ? Number((pRate * 1.8).toFixed(2)) : 0;
    const itemTotalSale = Number(r.total_sale_qty || 0);
    grandTotalSaleQty += itemTotalSale;

    // Determine latest available closing stock across the reporting days
    let latestClosingStock: number | null = null;
    for (let i = days.length - 1; i >= 0; i--) {
      const val = r[`c_${i}`];
      if (val != null) {
        latestClosingStock = Number(val);
        break;
      }
    }
    if (latestClosingStock != null) {
      grandTotalClosingStock += latestClosingStock;
    }

    const rowValues: any[] = [
      sno++,
      r.store_name,
      r.company_code || "1019",
      r.department,
      r.category,
      r.sub_category,
      r.company_name || "COMPANY",
      r.item_code,
      r.product_name,
    ];

    days.forEach((_, idx) => {
      const stockVal = r[`c_${idx}`] != null ? Number(r[`c_${idx}`]) : null;
      const saleVal = r[`s_${idx}`] != null ? Number(r[`s_${idx}`]) : null;

      if (stockVal != null) {
        dayStockTotals[idx] += stockVal;
      }
      if (saleVal != null) {
        daySalesTotals[idx] += saleVal;
      }

      rowValues.push(
        stockVal != null ? stockVal : "",
        saleVal != null ? saleVal : ""
      );
    });

    rowValues.push(
      itemTotalSale,
      latestClosingStock != null ? latestClosingStock : "",
      pRate > 0 ? pRate.toFixed(2) : "",
      sRate > 0 ? sRate.toFixed(2) : ""
    );

    const dataRow = worksheet.addRow(rowValues);
    dataRow.height = 18;
    dataRow.commit();
  }

  // 7. Pinned Bottom Summary Row
  const totalRowValues: any[] = [
    "",
    "TOTAL",
    "",
    "",
    "",
    "",
    "",
    "",
    `${rows.length.toLocaleString()} Items`,
  ];

  days.forEach((_, idx) => {
    totalRowValues.push(
      dayStockTotals[idx] > 0 ? dayStockTotals[idx] : "",
      daySalesTotals[idx] > 0 ? daySalesTotals[idx] : ""
    );
  });

  totalRowValues.push(
    grandTotalSaleQty,
    grandTotalClosingStock > 0 ? grandTotalClosingStock : "",
    "",
    ""
  );

  const totalRow = worksheet.addRow(totalRowValues);
  totalRow.height = 22;
  totalRow.font = { name: "Arial", size: 9.5, bold: true };
  totalRow.commit();

  await worksheet.commit();
  await workbook.commit();
}

/**
 * Fetch Day Wise Stock & Sale Store Summary for all stores with complete filter support.
 * Returns distinct store-level metrics (total items, total sales, daily sales, daily closing stock)
 * for instant complete treeview browsing.
 */
export async function getDayWiseStockSaleStoresSummary(
  query: DayWiseStockSaleQuery = {}
): Promise<{
  days: DayConfig[];
  stores: any[];
  summaryMetrics: {
    totalStores: number;
    totalItems: number;
    totalSaleQty: number;
    totalClosingStock: number;
  };
}> {
  // 1. Resolve date range and dynamic day columns
  const { startDate, endDate, days } = resolveDateRange(query);

  // 2. Build filter clauses for sales and closing stock
  const { salesWhereSql, stockWhereSql, hasItemFilter } = buildFilterClauses(query, startDate, endDate);
  const itemJoinSql = Prisma.raw(
    hasItemFilter ? "JOIN items i WITH (NOLOCK) ON i.item_code = c.user_code" : ""
  );

  // 3. Day aggregation clauses by exact ISO date
  const daySalesCaseStatements = days.map(
    (d, idx) => `SUM(CASE WHEN a.sale_date = '${d.isoDate}' THEN a.sale_qty ELSE NULL END) AS [s_${idx}]`
  );
  const dayStockCaseStatements = days.map(
    (d, idx) => `SUM(CASE WHEN c.report_date = '${d.isoDate}' THEN c.cs_qty ELSE NULL END) AS [c_${idx}]`
  );
  const daySalesCaseSql = Prisma.raw(daySalesCaseStatements.join(",\n        "));
  const dayStockCaseSql = Prisma.raw(dayStockCaseStatements.join(",\n        "));

  const [rawStores, rawStocks] = await Promise.all([
    prisma.$queryRaw<any[]>(
      Prisma.sql`
      SELECT
        a.store_code,
        ISNULL(b.branch_name, CONCAT('Branch ', a.store_code)) AS store_name,
        COUNT(DISTINCT a.item_code) AS total_items,
        SUM(a.sale_qty) AS total_sale_qty,
        ${daySalesCaseSql}
      FROM agg_sale_day a WITH (NOLOCK)
      LEFT JOIN items i WITH (NOLOCK) ON i.item_code = a.item_code
      LEFT JOIN branch_master b WITH (NOLOCK) ON b.branch_code = a.store_code
      WHERE ${salesWhereSql}
      GROUP BY
        a.store_code,
        b.branch_name
      ORDER BY store_name ASC
    `
    ),
    prisma.$queryRaw<any[]>(
      Prisma.sql`
      SELECT
        c.branch_code AS store_code,
        ${dayStockCaseSql}
      FROM closing_stock c WITH (NOLOCK)
      ${itemJoinSql}
      WHERE ${stockWhereSql}
      GROUP BY c.branch_code
    `
    ),
  ]);

  const stockMap = new Map<number, any>();
  for (const s of rawStocks) {
    stockMap.set(Number(s.store_code), s);
  }

  let grandTotalItems = 0;
  let grandTotalSaleQty = 0;
  let grandTotalClosingStock = 0;

  const stores = rawStores.map((r, idx) => {
    const storeCode = Number(r.store_code);
    const totalItems = Number(r.total_items || 0);
    const totalSaleQty = Number(r.total_sale_qty || 0);
    grandTotalItems += totalItems;
    grandTotalSaleQty += totalSaleQty;

    const stockObj = stockMap.get(storeCode);
    let latestClosingStock: number | null = null;
    for (let i = days.length - 1; i >= 0; i--) {
      const val = stockObj ? stockObj[`c_${i}`] : null;
      if (val != null) {
        latestClosingStock = Number(val);
        break;
      }
    }
    if (latestClosingStock != null) {
      grandTotalClosingStock += latestClosingStock;
    }

    const storeObj: any = {
      sno: idx + 1,
      storeCode,
      storeName: r.store_name,
      totalItems,
      totalSaleQty,
      closingStock: latestClosingStock,
    };

    days.forEach((d, dIdx) => {
      const cVal = stockObj ? stockObj[`c_${dIdx}`] : null;
      storeObj[`c_${d.dateStr}`] = cVal != null ? Number(cVal) : null;
      storeObj[`s_${d.dateStr}`] = r[`s_${dIdx}`] != null ? Number(r[`s_${dIdx}`]) : null;
    });

    return storeObj;
  });

  return {
    days,
    stores,
    summaryMetrics: {
      totalStores: stores.length,
      totalItems: grandTotalItems,
      totalSaleQty: grandTotalSaleQty,
      totalClosingStock: grandTotalClosingStock,
    },
  };
}
