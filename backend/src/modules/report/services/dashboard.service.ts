import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";

export const getDashboardSummaryData = async (query: {
  branchCode?: number[];
  category?: string[];
  subCategory?: string[];
  department?: string[];
  startDate?: string;
  endDate?: string;
}) => {
  const { branchCode, category, subCategory, department, startDate, endDate } = query;

  const cacheKey = JSON.stringify({ type: "dashboard-summary", query });
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  // Separate stock_reports filters and items filters to optimize join performance
  const srWhereClauses: string[] = ["sr.location_id IS NOT NULL AND sr.location_id > 0"];
  const srQueryParams: any[] = [];

  if (branchCode && branchCode.length > 0) {
    srWhereClauses.push(`sr.location_id IN (${branchCode.map(() => "?").join(",")})`);
    srQueryParams.push(...branchCode);
  }
  if (startDate) {
    srWhereClauses.push("sr.status_date >= ?");
    srQueryParams.push(new Date(startDate));
  }
  if (endDate) {
    srWhereClauses.push("sr.status_date <= ?");
    srQueryParams.push(new Date(endDate));
  }

  const itemWhereClauses: string[] = [];
  const itemQueryParams: any[] = [];

  if (category && category.length > 0) {
    itemWhereClauses.push(`it.category IN (${category.map(() => "?").join(",")})`);
    itemQueryParams.push(...category);
  }
  if (subCategory && subCategory.length > 0) {
    itemWhereClauses.push(`it.sub_category IN (${subCategory.map(() => "?").join(",")})`);
    itemQueryParams.push(...subCategory);
  }
  if (department && department.length > 0) {
    itemWhereClauses.push(`it.department IN (${department.map(() => "?").join(",")})`);
    itemQueryParams.push(...department);
  }

  const hasItemFilter = itemWhereClauses.length > 0;
  const combinedParams = hasItemFilter ? [...srQueryParams, ...itemQueryParams] : srQueryParams;

  // 1. Define all queries first
  const summaryQuery = hasItemFilter
    ? `
      SELECT 
        SUM(sr.opening_stock) as totalOpeningStock, 
        SUM(sr.opening_stock_value) as totalOpeningStockValue, 
        SUM(sr.sale_qty) as totalSaleQty, 
        SUM(sr.sale_value) as totalSaleValue 
      FROM stock_reports sr
      INNER JOIN items it ON sr.sku_id = it.item_code
      WHERE ${[...srWhereClauses, ...itemWhereClauses].join(" AND ")}
    `
    : `
      SELECT 
        SUM(sr.opening_stock) as totalOpeningStock, 
        SUM(sr.opening_stock_value) as totalOpeningStockValue, 
        SUM(sr.sale_qty) as totalSaleQty, 
        SUM(sr.sale_value) as totalSaleValue 
      FROM stock_reports sr
      WHERE ${srWhereClauses.join(" AND ")}
    `;

  const topBranchesQuery = hasItemFilter
    ? `
      SELECT 
        sr_agg.location_id as branchCode,
        COALESCE(bm.branch_name, 'Unknown') as branchName,
        SUM(sr_agg.salesValue) as salesValue
      FROM (
        SELECT location_id, sku_id, SUM(sale_value) as salesValue
        FROM stock_reports sr
        WHERE ${srWhereClauses.join(" AND ")}
        GROUP BY location_id, sku_id
      ) sr_agg
      INNER JOIN items it ON sr_agg.sku_id = it.item_code
      LEFT JOIN branch_master bm ON sr_agg.location_id = bm.branch_code
      WHERE ${itemWhereClauses.join(" AND ")}
      GROUP BY sr_agg.location_id, bm.branch_name
      ORDER BY salesValue DESC
      OFFSET 0 ROWS FETCH NEXT 5 ROWS ONLY
    `
    : `
      SELECT 
        sr_agg.location_id as branchCode,
        COALESCE(bm.branch_name, 'Unknown') as branchName,
        sr_agg.salesValue
      FROM (
        SELECT location_id, SUM(sale_value) as salesValue
        FROM stock_reports sr
        WHERE ${srWhereClauses.join(" AND ")}
        GROUP BY location_id
      ) sr_agg
      LEFT JOIN branch_master bm ON sr_agg.location_id = bm.branch_code
      ORDER BY salesValue DESC
      OFFSET 0 ROWS FETCH NEXT 5 ROWS ONLY
    `;

  const topCategoriesQuery = `
    SELECT 
      COALESCE(it.category, 'Uncategorized') as category,
      SUM(sr_agg.salesValue) as salesValue
    FROM (
      SELECT sku_id, SUM(sale_value) as salesValue
      FROM stock_reports sr
      WHERE ${srWhereClauses.join(" AND ")}
      GROUP BY sku_id
    ) sr_agg
    INNER JOIN items it ON sr_agg.sku_id = it.item_code
    ${hasItemFilter ? `WHERE ${itemWhereClauses.join(" AND ")}` : ""}
    GROUP BY it.category
    ORDER BY salesValue DESC
    OFFSET 0 ROWS FETCH NEXT 5 ROWS ONLY
  `;

  const trendQuery = hasItemFilter
    ? `
      SELECT 
        sr_agg.statusDate,
        SUM(sr_agg.salesValue) as salesValue
      FROM (
        SELECT CONVERT(VARCHAR(10), status_date, 120) as statusDate, sku_id, SUM(sale_value) as salesValue
        FROM stock_reports sr
        WHERE ${srWhereClauses.join(" AND ")}
        GROUP BY CONVERT(VARCHAR(10), status_date, 120), sku_id
      ) sr_agg
      INNER JOIN items it ON sr_agg.sku_id = it.item_code
      WHERE ${itemWhereClauses.join(" AND ")}
      GROUP BY sr_agg.statusDate
      ORDER BY statusDate DESC
      OFFSET 0 ROWS FETCH NEXT 30 ROWS ONLY
    `
    : `
      SELECT 
        CONVERT(VARCHAR(10), sr.status_date, 120) as statusDate,
        SUM(sr.sale_value) as salesValue
      FROM stock_reports sr
      WHERE ${srWhereClauses.join(" AND ")}
      GROUP BY CONVERT(VARCHAR(10), sr.status_date, 120)
      ORDER BY statusDate DESC
      OFFSET 0 ROWS FETCH NEXT 30 ROWS ONLY
    `;

  // 2. Fetch all concurrently in parallel
  const [summaryResult, rawTopBranches, rawTopCategories, rawTrend] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(summaryQuery, ...combinedParams),
    prisma.$queryRawUnsafe<any[]>(topBranchesQuery, ...combinedParams),
    prisma.$queryRawUnsafe<any[]>(topCategoriesQuery, ...combinedParams),
    prisma.$queryRawUnsafe<any[]>(trendQuery, ...combinedParams),
  ]);

  const summary = {
    totalOpeningStock: Number(summaryResult[0]?.totalOpeningStock || 0),
    totalOpeningStockValue: Number(summaryResult[0]?.totalOpeningStockValue || 0),
    totalSaleQty: Number(summaryResult[0]?.totalSaleQty || 0),
    totalSaleValue: Number(summaryResult[0]?.totalSaleValue || 0),
  };

  const topBranches = rawTopBranches.map(tb => ({
    branchCode: tb.branchCode,
    branchName: tb.branchName,
    salesValue: Number(tb.salesValue || 0)
  }));

  const topCategories = rawTopCategories.map(tc => ({
    category: tc.category,
    salesValue: Number(tc.salesValue || 0)
  }));

  const trend = rawTrend.map(t => ({
    statusDate: t.statusDate,
    salesValue: Number(t.salesValue || 0)
  })).reverse(); // Sort chronologically

  const result = {
    success: true,
    data: {
      summary,
      topBranches,
      topCategories,
      trend,
    },
  };
  summaryCache.set(cacheKey, result);
  return result;
};
