import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { sanitizeDateStr } from "../../../utils/sqlHelpers";

export interface ImportLocalSaleStockQuery {
  startDate?: string;
  endDate?: string;
  branches?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  sourcing?: string | string[];
  itemCode?: string;
}

export interface ImportLocalSaleStockRow {
  id: string;
  department: string;
  category: string;
  subCategory: string;
  impLocal: string;
  saleQty: number;
  saleValue: number;
  closingStkQty: number;
  closingStkValueSp: number;
}

export interface ImportLocalSaleStockResponse {
  rows: ImportLocalSaleStockRow[];
  summary: {
    totalSubCategories: number;
    totalSaleQty: number;
    totalSaleValue: number;
    totalStkQty: number;
    totalStkValue: number;
    importCount: number;
    localCount: number;
  };
  meta: {
    startDate: string;
    endDate: string;
    stockAsOn: string | null;
    stockSource: "closing_stock" | "monthly_closing_stock" | "none";
    executionTimeMs: number;
  };
}

function parseListParam(val?: string | string[]): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : [val];
  return raw
    .flatMap((v) => String(v).split(","))
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function getImportLocalSaleStockData(
  query: ImportLocalSaleStockQuery = {},
): Promise<ImportLocalSaleStockResponse> {
  const startedAt = Date.now();

  const branches = parseListParam(query.branches);
  const departments = parseListParam(query.departments);
  const categories = parseListParam(query.categories);
  const subcategories = parseListParam(query.subcategories);
  const sourcing = parseListParam(query.sourcing).map((s) => s.toUpperCase());
  const itemCodeSearch = query.itemCode?.trim() || "";

  // 1. Resolve MTD date range (defaults to 1st of latest agg_sale_day month through latest agg_sale_day date)
  let startDate = query.startDate ? sanitizeDateStr(query.startDate) : "";
  let endDate = query.endDate ? sanitizeDateStr(query.endDate) : "";

  if (!startDate || !endDate) {
    const maxSaleRes = await prisma.$queryRaw<Array<{ maxDate: string | null }>>(
      Prisma.sql`
        SELECT CONVERT(VARCHAR(10), MAX(sale_date), 23) AS maxDate
        FROM agg_sale_day WITH (NOLOCK)
      `,
    );
    const latestDate =
      maxSaleRes?.[0]?.maxDate || new Date().toISOString().slice(0, 10);
    if (!endDate) endDate = latestDate;
    if (!startDate) startDate = `${endDate.slice(0, 8)}01`;
  }

  // 2. Build items WHERE clause
  const itemWhere: Prisma.Sql[] = [
    Prisma.sql`item_code IS NOT NULL`,
    Prisma.sql`LTRIM(RTRIM(item_code)) <> ''`,
  ];
  if (departments.length > 0) {
    itemWhere.push(Prisma.sql`LTRIM(RTRIM(department)) IN (${Prisma.join(departments)})`);
  }
  if (categories.length > 0) {
    itemWhere.push(Prisma.sql`LTRIM(RTRIM(category)) IN (${Prisma.join(categories)})`);
  }
  if (subcategories.length > 0) {
    itemWhere.push(Prisma.sql`LTRIM(RTRIM(sub_category)) IN (${Prisma.join(subcategories)})`);
  }
  if (sourcing.length > 0) {
    itemWhere.push(
      Prisma.sql`UPPER(COALESCE(NULLIF(LTRIM(RTRIM(exp_imp_sur)), ''), 'LOCAL')) IN (${Prisma.join(sourcing)})`,
    );
  }
  if (itemCodeSearch) {
    const pattern = `%${itemCodeSearch}%`;
    itemWhere.push(
      Prisma.sql`(LTRIM(RTRIM(item_code)) LIKE ${pattern} OR LTRIM(RTRIM(item_name)) LIKE ${pattern})`,
    );
  }

  // 3. Query items, MTD sales, and latest closing stock in parallel
  const salesWhere: Prisma.Sql[] = [
    Prisma.sql`item_code IS NOT NULL`,
    Prisma.sql`LTRIM(RTRIM(item_code)) <> ''`,
    Prisma.sql`sale_date >= ${startDate}`,
    Prisma.sql`sale_date <= ${endDate}`,
  ];
  if (branches.length > 0) {
    salesWhere.push(Prisma.sql`LTRIM(RTRIM(store_code)) IN (${Prisma.join(branches)})`);
  }

  const stockPromise = (async (): Promise<{
    stockSource: "closing_stock" | "monthly_closing_stock" | "none";
    stockAsOn: string | null;
    rows: Array<{ itemCode: string; stockQty: number; stockValueSp: number }>;
  }> => {
    try {
      const csDateRes = await prisma.$queryRaw<Array<{ maxDate: string | null }>>(
        Prisma.sql`
          SELECT COALESCE(
            (SELECT CONVERT(VARCHAR(10), MAX(report_date), 23) FROM closing_stock WITH (NOLOCK) WHERE report_date <= ${endDate}),
            (SELECT CONVERT(VARCHAR(10), MAX(report_date), 23) FROM closing_stock WITH (NOLOCK))
          ) AS maxDate
        `,
      );
      const maxCsDate = csDateRes?.[0]?.maxDate;
      if (maxCsDate) {
        const csWhere: Prisma.Sql[] = [
          Prisma.sql`report_date = ${maxCsDate}`,
          Prisma.sql`user_code IS NOT NULL`,
          Prisma.sql`LTRIM(RTRIM(user_code)) <> ''`,
        ];
        if (branches.length > 0) {
          csWhere.push(Prisma.sql`LTRIM(RTRIM(branch_code)) IN (${Prisma.join(branches)})`);
        }
        const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
          SELECT
            LTRIM(RTRIM(user_code)) AS itemCode,
            SUM(COALESCE(cs_qty, 0)) AS stockQty,
            SUM(COALESCE(cs_val_sp, 0)) AS stockValueSp
          FROM closing_stock WITH (NOLOCK)
          WHERE ${Prisma.join(csWhere, " AND ")}
          GROUP BY LTRIM(RTRIM(user_code))
        `);
        return { stockSource: "closing_stock", stockAsOn: maxCsDate, rows: rows || [] };
      }

      const mcsRes = await prisma.$queryRaw<Array<{ maxMonth: string | null }>>(
        Prisma.sql`SELECT MAX(month_year) AS maxMonth FROM monthly_closing_stock WITH (NOLOCK)`,
      );
      const maxMonth = mcsRes?.[0]?.maxMonth;
      if (maxMonth) {
        const mcsWhere: Prisma.Sql[] = [
          Prisma.sql`month_year = ${maxMonth}`,
          Prisma.sql`user_code IS NOT NULL`,
          Prisma.sql`LTRIM(RTRIM(user_code)) <> ''`,
        ];
        if (branches.length > 0) {
          mcsWhere.push(Prisma.sql`LTRIM(RTRIM(branch_code)) IN (${Prisma.join(branches)})`);
        }
        const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
          SELECT
            LTRIM(RTRIM(user_code)) AS itemCode,
            SUM(COALESCE(cs_qty, 0)) AS stockQty,
            SUM(COALESCE(cs_val_sp, 0)) AS stockValueSp
          FROM monthly_closing_stock WITH (NOLOCK)
          WHERE ${Prisma.join(mcsWhere, " AND ")}
          GROUP BY LTRIM(RTRIM(user_code))
        `);
        return { stockSource: "monthly_closing_stock", stockAsOn: maxMonth, rows: rows || [] };
      }
    } catch (err: any) {
      console.warn("[ImportLocalSaleStock] Could not query closing stock:", err?.message);
    }
    return { stockSource: "none", stockAsOn: null, rows: [] };
  })();

  const [itemRows, salesRows, stockResult] = await Promise.all([
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        LTRIM(RTRIM(item_code)) AS itemCode,
        COALESCE(NULLIF(LTRIM(RTRIM(department)), ''), 'UNASSIGNED') AS department,
        COALESCE(NULLIF(LTRIM(RTRIM(category)), ''), 'UNASSIGNED') AS category,
        COALESCE(NULLIF(LTRIM(RTRIM(sub_category)), ''), 'UNASSIGNED') AS subCategory,
        UPPER(COALESCE(NULLIF(LTRIM(RTRIM(exp_imp_sur)), ''), 'LOCAL')) AS impLocal
      FROM items WITH (NOLOCK)
      WHERE ${Prisma.join(itemWhere, " AND ")}
    `),
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        LTRIM(RTRIM(item_code)) AS itemCode,
        SUM(COALESCE(sale_qty, 0)) AS saleQty,
        SUM(COALESCE(net_sale_incl_coupon, 0)) AS saleValue
      FROM agg_sale_day WITH (NOLOCK)
      WHERE ${Prisma.join(salesWhere, " AND ")}
      GROUP BY LTRIM(RTRIM(item_code))
    `),
    stockPromise,
  ]);

  const salesMap = new Map<string, { saleQty: number; saleValue: number }>();
  for (const s of salesRows || []) {
    const code = String(s.itemCode || "").trim();
    if (code) {
      salesMap.set(code, {
        saleQty: Number(s.saleQty || 0),
        saleValue: Number(s.saleValue || 0),
      });
    }
  }

  const stockMap = new Map<string, { stockQty: number; stockValueSp: number }>();
  for (const st of stockResult.rows || []) {
    const code = String(st.itemCode || "").trim();
    if (code) {
      stockMap.set(code, {
        stockQty: Number(st.stockQty || 0),
        stockValueSp: Number(st.stockValueSp || 0),
      });
    }
  }

  // 4. Aggregate by (department, category, subCategory, impLocal)
  const groupMap = new Map<string, ImportLocalSaleStockRow>();
  for (const item of itemRows || []) {
    const code = String(item.itemCode || "").trim();
    if (!code) continue;

    const sale = salesMap.get(code);
    const stock = stockMap.get(code);
    const saleQty = sale?.saleQty || 0;
    const saleValue = sale?.saleValue || 0;
    const closingStkQty = stock?.stockQty || 0;
    const closingStkValueSp = stock?.stockValueSp || 0;

    if (saleQty === 0 && saleValue === 0 && closingStkQty === 0 && closingStkValueSp === 0) {
      continue;
    }

    const department = String(item.department || "UNASSIGNED");
    const category = String(item.category || "UNASSIGNED");
    const subCategory = String(item.subCategory || "UNASSIGNED");
    const impLocal = String(item.impLocal || "LOCAL");

    const key = `${department}|||${category}|||${subCategory}|||${impLocal}`;
    let existing = groupMap.get(key);
    if (!existing) {
      existing = {
        id: key,
        department,
        category,
        subCategory,
        impLocal,
        saleQty: 0,
        saleValue: 0,
        closingStkQty: 0,
        closingStkValueSp: 0,
      };
      groupMap.set(key, existing);
    }

    existing.saleQty += saleQty;
    existing.saleValue += saleValue;
    existing.closingStkQty += closingStkQty;
    existing.closingStkValueSp += closingStkValueSp;
  }

  const rows = Array.from(groupMap.values())
    .map((r) => ({
      ...r,
      saleQty: Math.round(r.saleQty * 100) / 100,
      saleValue: Math.round(r.saleValue * 100) / 100,
      closingStkQty: Math.round(r.closingStkQty * 100) / 100,
      closingStkValueSp: Math.round(r.closingStkValueSp * 100) / 100,
    }))
    .sort((a, b) => {
      if (b.saleValue !== a.saleValue) return b.saleValue - a.saleValue;
      if (b.closingStkValueSp !== a.closingStkValueSp) {
        return b.closingStkValueSp - a.closingStkValueSp;
      }
      return a.department.localeCompare(b.department) ||
        a.category.localeCompare(b.category) ||
        a.subCategory.localeCompare(b.subCategory);
    });

  let totalSaleQty = 0;
  let totalSaleValue = 0;
  let totalStkQty = 0;
  let totalStkValue = 0;
  let importCount = 0;
  let localCount = 0;

  for (const r of rows) {
    totalSaleQty += r.saleQty;
    totalSaleValue += r.saleValue;
    totalStkQty += r.closingStkQty;
    totalStkValue += r.closingStkValueSp;
    if (r.impLocal === "IMPORT") importCount++;
    else localCount++;
  }

  return {
    rows,
    summary: {
      totalSubCategories: rows.length,
      totalSaleQty: Math.round(totalSaleQty * 100) / 100,
      totalSaleValue: Math.round(totalSaleValue * 100) / 100,
      totalStkQty: Math.round(totalStkQty * 100) / 100,
      totalStkValue: Math.round(totalStkValue * 100) / 100,
      importCount,
      localCount,
    },
    meta: {
      startDate,
      endDate,
      stockAsOn: stockResult.stockAsOn,
      stockSource: stockResult.stockSource,
      executionTimeMs: Date.now() - startedAt,
    },
  };
}
