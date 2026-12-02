import prisma from "../../../../database/prisma";
import { ensureMonthlyStockSalesTableExists } from "./db-init";

export interface MonthlySaleQueryFilter {
  page?: number;
  limit?: number;
  cursorId?: number;
  skuId?: string;
  branchCode?: number[];
  category?: string[];
  subCategory?: string[];
  department?: string[];
  monthYear?: string;
  skipSummary?: boolean;
  skipCount?: boolean;
  totalCount?: number;
}

export async function getMonthlySaleReports(query: MonthlySaleQueryFilter) {
  await ensureMonthlyStockSalesTableExists();

  const page = query.page && query.page > 0 ? query.page : 1;
  const limit = query.limit && query.limit > 0 ? query.limit : 50;
  const skip = query.cursorId ? 0 : (page - 1) * limit;

  const whereClauses: string[] = ["1=1"];
  const queryParams: any[] = [];

  if (query.cursorId) {
    whereClauses.push("mss.id < ?");
    queryParams.push(query.cursorId);
  }

  if (query.skuId) {
    whereClauses.push(
      "(mss.item_det_code LIKE ? OR mss.user_code LIKE ? OR mss.department LIKE ? OR mss.category LIKE ?)",
    );
    queryParams.push(
      `%${query.skuId}%`,
      `%${query.skuId}%`,
      `%${query.skuId}%`,
      `%${query.skuId}%`,
    );
  }

  if (query.branchCode && query.branchCode.length > 0) {
    whereClauses.push(
      `mss.branch_code IN (${query.branchCode.map(() => "?").join(",")})`,
    );
    queryParams.push(...query.branchCode.map(String));
  }

  if (query.category && query.category.length > 0) {
    whereClauses.push(
      `mss.category IN (${query.category.map(() => "?").join(",")})`,
    );
    queryParams.push(...query.category);
  }

  if (query.subCategory && query.subCategory.length > 0) {
    whereClauses.push(
      `mss.sub_category IN (${query.subCategory.map(() => "?").join(",")})`,
    );
    queryParams.push(...query.subCategory);
  }

  if (query.department && query.department.length > 0) {
    whereClauses.push(
      `mss.department IN (${query.department.map(() => "?").join(",")})`,
    );
    queryParams.push(...query.department);
  }

  if (query.monthYear) {
    whereClauses.push("mss.month_key = ?");
    queryParams.push(query.monthYear);
  }

  const whereSql = whereClauses.join(" AND ");

  // Count total matching records only if requested or if page = 1
  let total = query.totalCount !== undefined ? query.totalCount : 0;
  if (!query.skipCount && query.totalCount === undefined) {
    const countQuery = `SELECT COUNT(*) as total FROM monthly_stock_sales mss WHERE ${whereSql}`;
    const countRes = await prisma.$queryRawUnsafe<any[]>(
      countQuery,
      ...queryParams,
    );
    total = Number(countRes[0]?.total || 0);
  }

  // Aggregates for summary cards from precomputed monthly_sale_summaries
  let summary: any = null;
  if (!query.skipSummary) {
    try {
      const summaryWhereClauses: string[] = ["1=1"];
      const summaryQueryParams: any[] = [];

      if (query.branchCode && query.branchCode.length > 0) {
        summaryWhereClauses.push(
          `s.branch_code IN (${query.branchCode.map(() => "?").join(",")})`,
        );
        summaryQueryParams.push(...query.branchCode.map(String));
      }
      if (query.category && query.category.length > 0) {
        summaryWhereClauses.push(
          `s.category IN (${query.category.map(() => "?").join(",")})`,
        );
        summaryQueryParams.push(...query.category);
      }
      if (query.subCategory && query.subCategory.length > 0) {
        summaryWhereClauses.push(
          `s.sub_category IN (${query.subCategory.map(() => "?").join(",")})`,
        );
        summaryQueryParams.push(...query.subCategory);
      }
      if (query.department && query.department.length > 0) {
        summaryWhereClauses.push(
          `s.department IN (${query.department.map(() => "?").join(",")})`,
        );
        summaryQueryParams.push(...query.department);
      }
      if (query.monthYear) {
        summaryWhereClauses.push("s.month_key = ?");
        summaryQueryParams.push(query.monthYear);
      }

      const summaryWhereSql = summaryWhereClauses.join(" AND ");

      const summaryQuery = `
        SELECT
          SUM(s.total_opening) as totalOpening,
          SUM(s.total_sale_qty) as totalSaleQty,
          SUM(s.total_sale_val) as totalSaleVal,
          SUM(s.record_count) as totalRecords
        FROM monthly_sale_summaries s
        WHERE ${summaryWhereSql}
      `;

      const summaryRes = await prisma.$queryRawUnsafe<any[]>(
        summaryQuery,
        ...summaryQueryParams,
      );

      summary = {
        totalOpening: Number(summaryRes[0]?.totalOpening || 0),
        totalSaleQty: Number(summaryRes[0]?.totalSaleQty || 0),
        totalSaleVal: Number(summaryRes[0]?.totalSaleVal || 0),
      };

      if (total === 0 && summaryRes[0]?.totalRecords) {
        total = Number(summaryRes[0].totalRecords);
      }
    } catch {
      // Fallback to raw summary calculation if summaries table is empty
      const summaryQuery = `
        SELECT
          SUM(COALESCE(mss.opening, 0)) as totalOpening,
          SUM(COALESCE(mss.sale_qty, 0)) as totalSaleQty,
          SUM(COALESCE(mss.sale_val, 0)) as totalSaleVal
        FROM monthly_stock_sales mss
        WHERE ${whereSql}
      `;
      const summaryRes = await prisma.$queryRawUnsafe<any[]>(
        summaryQuery,
        ...queryParams,
      );
      summary = {
        totalOpening: Number(summaryRes[0]?.totalOpening || 0),
        totalSaleQty: Number(summaryRes[0]?.totalSaleQty || 0),
        totalSaleVal: Number(summaryRes[0]?.totalSaleVal || 0),
      };
    }
  }

  // Fast paginated data query
  const dataQuery = `
    SELECT
      mss.id,
      mss.department as Department,
      mss.category as Category,
      mss.sub_category as Sub_category,
      mss.origin as Oigin,
      mss.branch_code as Branch_Code,
      mss.user_code as User_Code,
      mss.item_det_code as Item_Det_Code,
      mss.fin_year as Fin_Year,
      mss.month_key as Month_Key,
      mss.opening as Opening,
      mss.sale_qty as SaleQty,
      mss.sale_val as SaleVal
    FROM monthly_stock_sales mss
    WHERE ${whereSql}
    ORDER BY mss.id DESC
    OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
  `;

  const data = await prisma.$queryRawUnsafe<any[]>(
    dataQuery,
    ...queryParams,
    skip,
    limit,
  );

  const nextCursor = data.length > 0 ? data[data.length - 1].id : null;

  return {
    success: true,
    data,
    summary,
    meta: {
      total,
      page,
      limit,
      nextCursor,
      totalPages: total > 0 ? Math.ceil(total / limit) : 1,
    },
  };
}
