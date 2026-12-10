import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";

export const getDashboardSummaryData = async (query: {
  branchCode?: number[];
  category?: string[];
  subCategory?: string[];
  department?: string[];
  sourcing?: string[];
  startDate?: string;
  endDate?: string;
}) => {
  const { branchCode, category, subCategory, department, sourcing, startDate, endDate } = query;

  const cacheKey = JSON.stringify({ type: "dashboard-summary-v3", query });
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  // Default to current calendar month when no explicit date range is provided
  const now = new Date();
  const currentMonthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
  const currentMonthEnd = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0));

  const effectiveStartDate = startDate ? new Date(startDate) : currentMonthStart;
  const effectiveEndDate = endDate ? new Date(endDate) : currentMonthEnd;

  // 1. Sales filters (agg_sale_day) — scoped to current month by default
  const saleConditions: Prisma.Sql[] = [
    Prisma.sql`a.store_code IS NOT NULL AND a.store_code > 0`,
    Prisma.sql`a.sale_date >= ${effectiveStartDate}`,
    Prisma.sql`a.sale_date <= ${effectiveEndDate}`,
  ];
  if (branchCode && branchCode.length > 0) {
    saleConditions.push(Prisma.sql`a.store_code IN (${Prisma.join(branchCode)})`);
  }

  // 2. Closing stock filters (closing_stock)
  const stockDateConditions: Prisma.Sql[] = [
    Prisma.sql`c.branch_code IS NOT NULL AND c.branch_code > 0`,
    Prisma.sql`c.report_date >= ${effectiveStartDate}`,
    Prisma.sql`c.report_date <= ${effectiveEndDate}`,
  ];
  if (branchCode && branchCode.length > 0) {
    stockDateConditions.push(Prisma.sql`c.branch_code IN (${Prisma.join(branchCode)})`);
  }

  // 3. Item dimension filters (items)
  const itemConditions: Prisma.Sql[] = [];
  if (category && category.length > 0) {
    itemConditions.push(Prisma.sql`it.category IN (${Prisma.join(category)})`);
  }
  if (subCategory && subCategory.length > 0) {
    itemConditions.push(Prisma.sql`it.sub_category IN (${Prisma.join(subCategory)})`);
  }
  if (department && department.length > 0) {
    itemConditions.push(Prisma.sql`it.department IN (${Prisma.join(department)})`);
  }
  if (sourcing && sourcing.length > 0) {
    const normalizedSourcing = sourcing.map((s) => s.trim().toUpperCase());
    itemConditions.push(
      Prisma.sql`UPPER(LTRIM(RTRIM(ISNULL(it.exp_imp_sur, '')))) IN (${Prisma.join(normalizedSourcing)})`
    );
  }

  const hasItemFilter = itemConditions.length > 0;
  const saleWhereSql = Prisma.join(saleConditions, " AND ");
  const stockDateWhereSql = Prisma.join(stockDateConditions, " AND ");
  const itemWhereSql = hasItemFilter ? Prisma.join(itemConditions, " AND ") : Prisma.empty;

  // Sales & Margin Summary
  const salesSummarySql = hasItemFilter
    ? Prisma.sql`
        SELECT
          SUM(a.sale_qty) AS totalSaleQty,
          SUM(a.gross_sale_value) AS totalGrossSale,
          SUM(a.discount_value) AS totalDiscount,
          SUM(a.net_sale_incl_coupon) AS totalSaleValue,
          SUM(a.cogs_value) AS totalCogs,
          SUM(a.margin_value_incl_coupon) AS totalMarginValue,
          COUNT(DISTINCT a.store_code) AS activeStores,
          COUNT(DISTINCT a.item_code) AS activeSkus,
          MAX(a.sale_date) AS salesAsOfDate
        FROM agg_sale_day a WITH (NOLOCK)
        INNER JOIN items it WITH (NOLOCK) ON a.item_code = it.item_code
        WHERE ${saleWhereSql} AND ${itemWhereSql}
      `
    : Prisma.sql`
        SELECT
          SUM(a.sale_qty) AS totalSaleQty,
          SUM(a.gross_sale_value) AS totalGrossSale,
          SUM(a.discount_value) AS totalDiscount,
          SUM(a.net_sale_incl_coupon) AS totalSaleValue,
          SUM(a.cogs_value) AS totalCogs,
          SUM(a.margin_value_incl_coupon) AS totalMarginValue,
          COUNT(DISTINCT a.store_code) AS activeStores,
          COUNT(DISTINCT a.item_code) AS activeSkus,
          MAX(a.sale_date) AS salesAsOfDate
        FROM agg_sale_day a WITH (NOLOCK)
        WHERE ${saleWhereSql}
      `;

  // Latest Closing Stock Snapshot Date
  const latestStockDateSql = Prisma.sql`
    SELECT MAX(c.report_date) AS latestDate
    FROM closing_stock c WITH (NOLOCK)
    WHERE ${stockDateWhereSql}
  `;

  // Top 8 Branches
  const topBranchesSql = hasItemFilter
    ? Prisma.sql`
        SELECT
          agg.store_code AS branchCode,
          COALESCE(bm.branch_name, 'Unknown') AS branchName,
          SUM(agg.saleQty) AS saleQty,
          SUM(agg.salesValue) AS salesValue,
          SUM(agg.marginValue) AS marginValue
        FROM (
          SELECT
            a.store_code,
            a.item_code,
            SUM(a.sale_qty) AS saleQty,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.store_code, a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        LEFT JOIN branch_master bm WITH (NOLOCK) ON agg.store_code = bm.branch_code
        WHERE ${itemWhereSql}
        GROUP BY agg.store_code, bm.branch_name
        ORDER BY salesValue DESC
        OFFSET 0 ROWS FETCH NEXT 8 ROWS ONLY
      `
    : Prisma.sql`
        SELECT
          agg.store_code AS branchCode,
          COALESCE(bm.branch_name, 'Unknown') AS branchName,
          agg.saleQty,
          agg.salesValue,
          agg.marginValue
        FROM (
          SELECT
            a.store_code,
            SUM(a.sale_qty) AS saleQty,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.store_code
        ) agg
        LEFT JOIN branch_master bm WITH (NOLOCK) ON agg.store_code = bm.branch_code
        ORDER BY salesValue DESC
        OFFSET 0 ROWS FETCH NEXT 8 ROWS ONLY
      `;

  // Top 6 Categories
  const topCategoriesSql = hasItemFilter
    ? Prisma.sql`
        SELECT
          COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'Uncategorized') AS category,
          SUM(agg.salesValue) AS salesValue,
          SUM(agg.marginValue) AS marginValue
        FROM (
          SELECT
            a.item_code,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        WHERE ${itemWhereSql}
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'Uncategorized')
        ORDER BY salesValue DESC
        OFFSET 0 ROWS FETCH NEXT 6 ROWS ONLY
      `
    : Prisma.sql`
        SELECT
          COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'Uncategorized') AS category,
          SUM(agg.salesValue) AS salesValue,
          SUM(agg.marginValue) AS marginValue
        FROM (
          SELECT
            a.item_code,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(it.category)), ''), 'Uncategorized')
        ORDER BY salesValue DESC
        OFFSET 0 ROWS FETCH NEXT 6 ROWS ONLY
      `;

  // Top 6 Departments
  const topDepartmentsSql = hasItemFilter
    ? Prisma.sql`
        SELECT
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'Other') AS department,
          SUM(agg.saleQty) AS saleQty,
          SUM(agg.salesValue) AS salesValue,
          SUM(agg.marginValue) AS marginValue
        FROM (
          SELECT
            a.item_code,
            SUM(a.sale_qty) AS saleQty,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        WHERE ${itemWhereSql}
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'Other')
        ORDER BY salesValue DESC
        OFFSET 0 ROWS FETCH NEXT 6 ROWS ONLY
      `
    : Prisma.sql`
        SELECT
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'Other') AS department,
          SUM(agg.saleQty) AS saleQty,
          SUM(agg.salesValue) AS salesValue,
          SUM(agg.marginValue) AS marginValue
        FROM (
          SELECT
            a.item_code,
            SUM(a.sale_qty) AS saleQty,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'Other')
        ORDER BY salesValue DESC
        OFFSET 0 ROWS FETCH NEXT 6 ROWS ONLY
      `;

  // Sourcing Mix (Import vs Local)
  const sourcingMixSql = hasItemFilter
    ? Prisma.sql`
        SELECT
          COALESCE(NULLIF(LTRIM(RTRIM(it.exp_imp_sur)), ''), 'Unknown') AS sourcing,
          SUM(agg.saleQty) AS saleQty,
          SUM(agg.salesValue) AS salesValue,
          SUM(agg.marginValue) AS marginValue
        FROM (
          SELECT
            a.item_code,
            SUM(a.sale_qty) AS saleQty,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        WHERE ${itemWhereSql}
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(it.exp_imp_sur)), ''), 'Unknown')
        ORDER BY salesValue DESC
      `
    : Prisma.sql`
        SELECT
          COALESCE(NULLIF(LTRIM(RTRIM(it.exp_imp_sur)), ''), 'Unknown') AS sourcing,
          SUM(agg.saleQty) AS saleQty,
          SUM(agg.salesValue) AS salesValue,
          SUM(agg.marginValue) AS marginValue
        FROM (
          SELECT
            a.item_code,
            SUM(a.sale_qty) AS saleQty,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(it.exp_imp_sur)), ''), 'Unknown')
        ORDER BY salesValue DESC
      `;

  // Top 8 Selling Items
  const topItemsSql = hasItemFilter
    ? Prisma.sql`
        SELECT
          agg.item_code AS itemCode,
          COALESCE(NULLIF(LTRIM(RTRIM(it.item_name)), ''), agg.item_code) AS itemName,
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'Other') AS department,
          agg.saleQty,
          agg.salesValue,
          agg.marginValue
        FROM (
          SELECT
            a.item_code,
            SUM(a.sale_qty) AS saleQty,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        WHERE ${itemWhereSql}
        ORDER BY agg.salesValue DESC
        OFFSET 0 ROWS FETCH NEXT 8 ROWS ONLY
      `
    : Prisma.sql`
        SELECT
          agg.item_code AS itemCode,
          COALESCE(NULLIF(LTRIM(RTRIM(it.item_name)), ''), agg.item_code) AS itemName,
          COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'Other') AS department,
          agg.saleQty,
          agg.salesValue,
          agg.marginValue
        FROM (
          SELECT
            a.item_code,
            SUM(a.sale_qty) AS saleQty,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY a.item_code
        ) agg
        LEFT JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        ORDER BY agg.salesValue DESC
        OFFSET 0 ROWS FETCH NEXT 8 ROWS ONLY
      `;

  // 30-Day Trend
  const trendSql = hasItemFilter
    ? Prisma.sql`
        SELECT
          agg.statusDate,
          SUM(agg.salesValue) AS salesValue,
          SUM(agg.marginValue) AS marginValue,
          SUM(agg.saleQty) AS saleQty
        FROM (
          SELECT
            CONVERT(VARCHAR(10), a.sale_date, 120) AS statusDate,
            a.item_code,
            SUM(a.net_sale_incl_coupon) AS salesValue,
            SUM(a.margin_value_incl_coupon) AS marginValue,
            SUM(a.sale_qty) AS saleQty
          FROM agg_sale_day a WITH (NOLOCK)
          WHERE ${saleWhereSql}
          GROUP BY CONVERT(VARCHAR(10), a.sale_date, 120), a.item_code
        ) agg
        INNER JOIN items it WITH (NOLOCK) ON agg.item_code = it.item_code
        WHERE ${itemWhereSql}
        GROUP BY agg.statusDate
        ORDER BY agg.statusDate DESC
        OFFSET 0 ROWS FETCH NEXT 30 ROWS ONLY
      `
    : Prisma.sql`
        SELECT
          CONVERT(VARCHAR(10), a.sale_date, 120) AS statusDate,
          SUM(a.net_sale_incl_coupon) AS salesValue,
          SUM(a.margin_value_incl_coupon) AS marginValue,
          SUM(a.sale_qty) AS saleQty
        FROM agg_sale_day a WITH (NOLOCK)
        WHERE ${saleWhereSql}
        GROUP BY CONVERT(VARCHAR(10), a.sale_date, 120)
        ORDER BY statusDate DESC
        OFFSET 0 ROWS FETCH NEXT 30 ROWS ONLY
      `;

  // Latest Target Month
  const latestTargetMonthSql = Prisma.sql`
    SELECT TOP 1 month_year AS monthYear
    FROM store_targets WITH (NOLOCK)
    ORDER BY updated_at DESC
  `;

  const [
    salesSummaryResult,
    latestStockDateResult,
    rawTopBranches,
    rawTopCategories,
    rawTopDepartments,
    rawSourcingMix,
    rawTopItems,
    rawTrend,
    latestTargetMonthResult,
  ] = await Promise.all([
    prisma.$queryRaw<any[]>(salesSummarySql),
    prisma.$queryRaw<any[]>(latestStockDateSql),
    prisma.$queryRaw<any[]>(topBranchesSql),
    prisma.$queryRaw<any[]>(topCategoriesSql),
    prisma.$queryRaw<any[]>(topDepartmentsSql),
    prisma.$queryRaw<any[]>(sourcingMixSql),
    prisma.$queryRaw<any[]>(topItemsSql),
    prisma.$queryRaw<any[]>(trendSql),
    prisma.$queryRaw<any[]>(latestTargetMonthSql),
  ]);

  // Closing Stock Snapshot
  const latestStockDate: Date | null = latestStockDateResult[0]?.latestDate || null;
  let totalClosingStock = 0;
  let totalClosingStockValue = 0;
  let totalClosingStockSp = 0;
  let stockAsOfDate: string | null = null;

  if (latestStockDate) {
    stockAsOfDate = new Date(latestStockDate).toISOString().slice(0, 10);
    const snapshotConditions: Prisma.Sql[] = [
      Prisma.sql`c.branch_code IS NOT NULL AND c.branch_code > 0`,
      Prisma.sql`c.report_date = ${latestStockDate}`,
    ];
    if (branchCode && branchCode.length > 0) {
      snapshotConditions.push(Prisma.sql`c.branch_code IN (${Prisma.join(branchCode)})`);
    }
    const snapshotWhereSql = Prisma.join(snapshotConditions, " AND ");

    const closingStockSql = hasItemFilter
      ? Prisma.sql`
          SELECT
            SUM(c.cs_qty) AS totalClosingStock,
            SUM(c.cs_val_bcp) AS totalClosingStockValue,
            SUM(c.cs_val_sp) AS totalClosingStockSp
          FROM closing_stock c WITH (NOLOCK)
          INNER JOIN items it WITH (NOLOCK) ON c.user_code = it.item_code
          WHERE ${snapshotWhereSql} AND ${itemWhereSql}
        `
      : Prisma.sql`
          SELECT
            SUM(c.cs_qty) AS totalClosingStock,
            SUM(c.cs_val_bcp) AS totalClosingStockValue,
            SUM(c.cs_val_sp) AS totalClosingStockSp
          FROM closing_stock c WITH (NOLOCK)
          WHERE ${snapshotWhereSql}
        `;

    const closingStockResult = await prisma.$queryRaw<any[]>(closingStockSql);
    totalClosingStock = Number(closingStockResult[0]?.totalClosingStock || 0);
    totalClosingStockValue = Number(closingStockResult[0]?.totalClosingStockValue || 0);
    totalClosingStockSp = Number(closingStockResult[0]?.totalClosingStockSp || 0);
  }

  // Target vs Achievement Summary for latest month
  let targetSummary: {
    monthYear: string | null;
    totalTarget: number;
    totalAchieved: number;
    achievementPct: number;
    storeCount: number;
  } = {
    monthYear: null,
    totalTarget: 0,
    totalAchieved: 0,
    achievementPct: 0,
    storeCount: 0,
  };

  const latestTargetMonth: string | null = latestTargetMonthResult[0]?.monthYear || null;
  if (latestTargetMonth) {
    const targetBranchCond =
      branchCode && branchCode.length > 0
        ? Prisma.sql`AND t.branch_code IN (${Prisma.join(branchCode)})`
        : Prisma.empty;

    const targetAggResult = await prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        SUM(t.target) AS totalTarget,
        COUNT(DISTINCT t.branch_code) AS storeCount,
        SUM(COALESCE(ach.achieved, 0)) AS totalAchieved
      FROM store_targets t WITH (NOLOCK)
      LEFT JOIN (
        SELECT branch_code, MAX(net_amount) AS achieved
        FROM store_achievements WITH (NOLOCK)
        WHERE month_year = ${latestTargetMonth}
        GROUP BY branch_code
      ) ach ON t.branch_code = ach.branch_code
      WHERE t.month_year = ${latestTargetMonth} ${targetBranchCond}
    `);

    const totalTarget = Number(targetAggResult[0]?.totalTarget || 0);
    const totalAchieved = Number(targetAggResult[0]?.totalAchieved || 0);
    targetSummary = {
      monthYear: latestTargetMonth,
      totalTarget,
      totalAchieved,
      achievementPct: totalTarget > 0 ? (totalAchieved / totalTarget) * 100 : 0,
      storeCount: Number(targetAggResult[0]?.storeCount || 0),
    };
  }

  const totalSaleQty = Number(salesSummaryResult[0]?.totalSaleQty || 0);
  const totalGrossSale = Number(salesSummaryResult[0]?.totalGrossSale || 0);
  const totalDiscount = Number(salesSummaryResult[0]?.totalDiscount || 0);
  const totalSaleValue = Number(salesSummaryResult[0]?.totalSaleValue || 0);
  const totalCogs = Number(salesSummaryResult[0]?.totalCogs || 0);
  const totalMarginValue = Number(salesSummaryResult[0]?.totalMarginValue || 0);
  const marginPct = totalSaleValue > 0 ? (totalMarginValue / totalSaleValue) * 100 : 0;
  const salesAsOfDateRaw = salesSummaryResult[0]?.salesAsOfDate || null;
  const salesAsOfDate = salesAsOfDateRaw
    ? new Date(salesAsOfDateRaw).toISOString().slice(0, 10)
    : null;

  const summary = {
    totalClosingStock,
    totalClosingStockValue,
    totalClosingStockSp,
    totalSaleQty,
    totalGrossSale,
    totalDiscount,
    totalSaleValue,
    totalCogs,
    totalMarginValue,
    marginPct,
    activeStores: Number(salesSummaryResult[0]?.activeStores || 0),
    activeSkus: Number(salesSummaryResult[0]?.activeSkus || 0),
    salesAsOfDate,
    stockAsOfDate,
  };

  const mapWithMargin = (val: number, margin: number) =>
    val > 0 ? (margin / val) * 100 : 0;

  const topBranches = rawTopBranches.map((tb) => {
    const salesValue = Number(tb.salesValue || 0);
    const marginValue = Number(tb.marginValue || 0);
    return {
      branchCode: tb.branchCode,
      branchName: tb.branchName,
      saleQty: Number(tb.saleQty || 0),
      salesValue,
      marginValue,
      marginPct: mapWithMargin(salesValue, marginValue),
    };
  });

  const topCategories = rawTopCategories.map((tc) => {
    const salesValue = Number(tc.salesValue || 0);
    const marginValue = Number(tc.marginValue || 0);
    return {
      category: tc.category,
      salesValue,
      marginValue,
      marginPct: mapWithMargin(salesValue, marginValue),
    };
  });

  const topDepartments = rawTopDepartments.map((td) => {
    const salesValue = Number(td.salesValue || 0);
    const marginValue = Number(td.marginValue || 0);
    return {
      department: td.department,
      saleQty: Number(td.saleQty || 0),
      salesValue,
      marginValue,
      marginPct: mapWithMargin(salesValue, marginValue),
    };
  });

  const sourcingMix = rawSourcingMix.map((sm) => {
    const salesValue = Number(sm.salesValue || 0);
    const marginValue = Number(sm.marginValue || 0);
    return {
      sourcing: sm.sourcing,
      saleQty: Number(sm.saleQty || 0),
      salesValue,
      marginValue,
      marginPct: mapWithMargin(salesValue, marginValue),
    };
  });

  const topItems = rawTopItems.map((ti) => {
    const salesValue = Number(ti.salesValue || 0);
    const marginValue = Number(ti.marginValue || 0);
    return {
      itemCode: ti.itemCode,
      itemName: ti.itemName,
      department: ti.department,
      saleQty: Number(ti.saleQty || 0),
      salesValue,
      marginValue,
      marginPct: mapWithMargin(salesValue, marginValue),
    };
  });

  const trend = rawTrend
    .map((t) => ({
      statusDate: t.statusDate,
      salesValue: Number(t.salesValue || 0),
      marginValue: Number(t.marginValue || 0),
      saleQty: Number(t.saleQty || 0),
    }))
    .reverse();

  const result = {
    success: true,
    data: {
      summary,
      targetSummary,
      topBranches,
      topCategories,
      topDepartments,
      sourcingMix,
      topItems,
      trend,
    },
  };
  summaryCache.set(cacheKey, result);
  return result;
};
