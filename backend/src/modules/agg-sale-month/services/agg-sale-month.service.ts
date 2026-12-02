import { logicDb } from "../../../database/external";
import prisma from "../../../database/prisma";
import {
  AggSaleMonthQueryParams,
  AggSaleMonthResponse,
  AggSaleMonthRow,
  AggSaleMonthSummary,
} from "../types/agg-sale-month.types";
import { detectLogicFinYearSuffix } from "../../report/services/logic-achievement.service";

// Cache branch master store names
let branchNamesCache: Map<number, string> | null = null;
let lastBranchCacheTime = 0;

async function getBranchNameMap(): Promise<Map<number, string>> {
  const now = Date.now();
  if (branchNamesCache && now - lastBranchCacheTime < 300000) {
    return branchNamesCache;
  }

  const map = new Map<number, string>();
  try {
    const branches = await prisma.branchMaster.findMany({
      select: { branchCode: true, branchName: true, shortName: true },
    });
    for (const b of branches) {
      map.set(b.branchCode, b.branchName || b.shortName || `Branch ${b.branchCode}`);
    }
    branchNamesCache = map;
    lastBranchCacheTime = now;
  } catch (err: any) {
    console.warn("[AggSaleMonth] Failed to fetch branch master map:", err?.message);
  }
  return map;
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Query fast from internal backend table `agg_sale_month`
 */
async function queryFromInternalDb(
  params: AggSaleMonthQueryParams,
  startTime: number
): Promise<AggSaleMonthResponse | null> {
  try {
    const whereClauses: string[] = ["1=1"];

    const storeCodeNum = params.storeCode ? parseInt(String(params.storeCode), 10) : undefined;
    if (storeCodeNum && !isNaN(storeCodeNum)) {
      whereClauses.push(`store_code = ${storeCodeNum}`);
    }

    const finMonthNoNum = params.finMonthNo ? parseInt(String(params.finMonthNo), 10) : undefined;
    if (finMonthNoNum && !isNaN(finMonthNoNum)) {
      whereClauses.push(`fin_month_no = ${finMonthNoNum}`);
    }

    if (params.itemCode && params.itemCode.trim()) {
      const escaped = params.itemCode.trim().replace(/'/g, "''");
      whereClauses.push(`item_code LIKE '%${escaped}%'`);
    }

    if (params.finYear) {
      const yNum = parseInt(params.finYear.slice(0, 4), 10);
      if (!isNaN(yNum)) {
        whereClauses.push(`fin_year = ${yNum}`);
      }
    }

    const whereSql = whereClauses.join(" AND ");

    // Check count first
    const countCheck = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COUNT(*) AS total FROM agg_sale_month WITH (NOLOCK) WHERE ${whereSql}`
    );
    const totalRows = Number(countCheck?.[0]?.total || 0);

    // If no records in table at all (even without filters)
    if (totalRows === 0 && whereClauses.length === 1) {
      return null;
    }

    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.max(1, Math.min(Number(params.limit) || 100, 1000));
    const offset = (page - 1) * limit;

    // Get aggregated summary
    const summaryResult = await prisma.$queryRawUnsafe<any[]>(`
      SELECT
        COUNT(*) AS totalRows,
        SUM(sale_qty) AS totalSaleQty,
        SUM(gross_sale_value) AS totalGrossSaleValue,
        SUM(discount_value) AS totalDiscountValue,
        SUM(coupon_value) AS totalCouponValue,
        SUM(net_sale_value) AS totalNetSaleValue,
        SUM(gst_value) AS totalGstValue,
        SUM(cogs_value) AS totalCogsValue,
        SUM(net_sale_incl_coupon) AS totalNetSaleInclCoupon,
        SUM(margin_value_incl_coupon) AS totalMarginValueInclCoupon
      FROM agg_sale_month WITH (NOLOCK)
      WHERE ${whereSql}
    `);

    const s = summaryResult?.[0] || {};
    const sumNetSaleInclCpn = Number(s.totalNetSaleInclCoupon || 0);
    const sumMarginVal = Number(s.totalMarginValueInclCoupon || 0);
    const overallMarginPct = sumNetSaleInclCpn !== 0
      ? Math.round((sumMarginVal / sumNetSaleInclCpn) * 10000) / 100
      : 0;

    const summary: AggSaleMonthSummary = {
      totalRows,
      totalSaleQty: Number(s.totalSaleQty || 0),
      totalGrossSaleValue: Math.round(Number(s.totalGrossSaleValue || 0) * 100) / 100,
      totalDiscountValue: Math.round(Number(s.totalDiscountValue || 0) * 100) / 100,
      totalCouponValue: Math.round(Number(s.totalCouponValue || 0) * 100) / 100,
      totalNetSaleValue: Math.round(Number(s.totalNetSaleValue || 0) * 100) / 100,
      totalGstValue: Math.round(Number(s.totalGstValue || 0) * 100) / 100,
      totalCogsValue: Math.round(Number(s.totalCogsValue || 0) * 100) / 100,
      totalNetSaleInclCoupon: Math.round(sumNetSaleInclCpn * 100) / 100,
      totalMarginValueInclCoupon: Math.round(sumMarginVal * 100) / 100,
      overallMarginPctInclCoupon: overallMarginPct,
    };

    // Fetch page data with branch name
    const rows = await prisma.$queryRawUnsafe<any[]>(`
      SELECT
        a.fin_year AS FIN_YEAR,
        a.fin_month_no AS FIN_MONTH_NO,
        a.fin_year_month AS FIN_YEAR_MONTH,
        a.store_code AS STORE_CODE,
        b.branch_name AS STORE_NAME,
        a.item_code AS ITEM_CODE,
        a.sale_qty AS SALE_QTY,
        a.gross_sale_value AS GROSS_SALE_VALUE,
        a.discount_value AS DISCOUNT_VALUE,
        a.coupon_value AS COUPON_VALUE,
        a.net_sale_value AS NET_SALE_VALUE,
        a.gst_value AS GST_VALUE,
        a.cogs_value AS COGS_VALUE,
        a.net_sale_incl_coupon AS NET_SALE_INCL_COUPON,
        a.margin_value_incl_coupon AS MARGIN_VALUE_INCL_COUPON,
        a.margin_pct_incl_coupon AS MARGIN_PCT_INCL_COUPON
      FROM agg_sale_month a WITH (NOLOCK)
      LEFT JOIN branch_master b WITH (NOLOCK) ON b.branch_code = a.store_code
      WHERE ${whereSql}
      ORDER BY a.fin_year DESC, a.fin_month_no DESC, a.store_code ASC, a.item_code ASC
      OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
    `);

    const data: AggSaleMonthRow[] = rows.map((r: any) => ({
      FIN_YEAR: Number(r.FIN_YEAR),
      FIN_MONTH_NO: Number(r.FIN_MONTH_NO),
      FIN_YEAR_MONTH: Number(r.FIN_YEAR_MONTH),
      STORE_CODE: Number(r.STORE_CODE),
      STORE_NAME: r.STORE_NAME || `Store ${r.STORE_CODE}`,
      ITEM_CODE: String(r.ITEM_CODE || ""),
      SALE_QTY: Number(r.SALE_QTY || 0),
      GROSS_SALE_VALUE: Math.round(Number(r.GROSS_SALE_VALUE || 0) * 100) / 100,
      DISCOUNT_VALUE: Math.round(Number(r.DISCOUNT_VALUE || 0) * 100) / 100,
      COUPON_VALUE: Math.round(Number(r.COUPON_VALUE || 0) * 100) / 100,
      NET_SALE_VALUE: Math.round(Number(r.NET_SALE_VALUE || 0) * 100) / 100,
      GST_VALUE: Math.round(Number(r.GST_VALUE || 0) * 100) / 100,
      COGS_VALUE: Math.round(Number(r.COGS_VALUE || 0) * 100) / 100,
      NET_SALE_INCL_COUPON: Math.round(Number(r.NET_SALE_INCL_COUPON || 0) * 100) / 100,
      MARGIN_VALUE_INCL_COUPON: Math.round(Number(r.MARGIN_VALUE_INCL_COUPON || 0) * 100) / 100,
      MARGIN_PCT_INCL_COUPON: r.MARGIN_PCT_INCL_COUPON != null ? Math.round(Number(r.MARGIN_PCT_INCL_COUPON) * 100) / 100 : null,
    }));

    const totalPages = Math.ceil(totalRows / limit) || 1;
    const executionTimeMs = Date.now() - startTime;

    return {
      success: true,
      data,
      summary,
      pagination: {
        page,
        limit,
        totalRows,
        totalPages,
        hasMore: page < totalPages,
      },
      filterMeta: {
        startDate: params.startDate || "2026-04-01",
        endDate: params.endDate || formatDate(new Date()),
        finYear: params.finYear || "20262027",
        tableUsed: "agg_sale_month (Internal Backend DB)",
        source: "internal",
        storeCode: storeCodeNum,
        itemCode: params.itemCode,
        finMonthNo: finMonthNoNum,
        executionTimeMs,
      },
      sqlQuery: `SELECT * FROM agg_sale_month WHERE ${whereSql} ORDER BY fin_year DESC, fin_month_no DESC, store_code ASC, item_code ASC OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY;`,
    };
  } catch (err: any) {
    console.warn("[AggSaleMonth] Notice querying internal DB table:", err?.message);
    return null;
  }
}

/**
 * Main query function: Reads from fast internal DB if available,
 * or queries remote Logic ERP directly if requested or table empty.
 */
export async function fetchAggSaleMonthReport(
  params: AggSaleMonthQueryParams
): Promise<AggSaleMonthResponse> {
  const startTime = Date.now();

  // If user didn't explicitly request 'live' Logic ERP query, try internal DB first
  if (params.source !== "live") {
    const internalResult = await queryFromInternalDb(params, startTime);
    if (internalResult && internalResult.pagination.totalRows > 0) {
      console.log(`[AggSaleMonth] Served ${internalResult.data.length} rows from internal DB table 'agg_sale_month' in ${internalResult.filterMeta.executionTimeMs}ms`);
      return internalResult;
    }
  }

  // Fallback to live query against Logic ERP
  console.log("[AggSaleMonth] Querying live Logic ERP database...");

  // 1. Calculate default date range
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  const startDate = params.startDate ? params.startDate.trim() : "2026-04-01";
  const endDate = params.endDate ? params.endDate.trim() : formatDate(yesterday);

  // Next day for upper bound comparison (< @NextDay)
  const endDateObj = new Date(endDate);
  const nextDayObj = new Date(endDateObj);
  nextDayObj.setDate(nextDayObj.getDate() + 1);
  const nextDay = formatDate(nextDayObj);

  // 2. Discover / determine FY table
  const { activeSuffix } = await detectLogicFinYearSuffix(params.finYear || "20262027");
  const fySuffix = activeSuffix || "20262027";

  // 3. Pagination setup
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Math.min(Number(params.limit) || 100, 1000));
  const offset = (page - 1) * limit;

  // 4. Build Filter clauses
  const additionalFilters: string[] = [];
  const queryParams: Record<string, any> = {
    StartDate: startDate,
    NextDay: nextDay,
  };

  const storeCodeNum = params.storeCode ? parseInt(String(params.storeCode), 10) : undefined;
  if (storeCodeNum && !isNaN(storeCodeNum)) {
    additionalFilters.push("HD.Branch_Code = @StoreCode");
    queryParams.StoreCode = storeCodeNum;
  }

  const finMonthNoNum = params.finMonthNo ? parseInt(String(params.finMonthNo), 10) : undefined;
  if (finMonthNoNum && !isNaN(finMonthNoNum)) {
    additionalFilters.push("D.FIN_MONTH_NO = @FinMonthNo");
    queryParams.FinMonthNo = finMonthNoNum;
  }

  if (params.itemCode && params.itemCode.trim()) {
    additionalFilters.push("IMD.User_Code LIKE @ItemCode");
    queryParams.ItemCode = `%${params.itemCode.trim()}%`;
  }

  const extraWhere = additionalFilters.length > 0
    ? `\n      AND ${additionalFilters.join("\n      AND ")}`
    : "";

  // 5. Build full query matching the user's specification exactly
  const baseAggCte = `
;WITH Agg AS (
    SELECT
          D.FIN_YEAR
        , D.FIN_MONTH_NO
        , (D.FIN_YEAR * 100 + D.FIN_MONTH_NO)                                          AS FIN_YEAR_MONTH
        , HD.Branch_Code                                                                AS STORE_CODE
        , IMD.User_Code                                                                 AS ITEM_CODE
        , SUM(S.Sgn * TXN.Tot_Qty)                                                      AS SALE_QTY
        , SUM(S.Sgn * TXN.Calc_Gross_Amt)                                               AS GROSS_SALE_VALUE
        , SUM(S.Sgn * -1 * ( TXN.Calc_Commission + TXN.Calc_Sp_Commission + TXN.Calc_Rdf
                           + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs ))                  AS DISCOUNT_VALUE   -- coupon NOT included
        , SUM(S.Sgn * -1 * TXN.Calc_Adjust_Rs)                                          AS COUPON_VALUE
        , SUM(S.Sgn * TXN.Calc_Net_Amt)                                                 AS NET_SALE_VALUE
        , SUM(S.Sgn * (TXN.Calc_Tax_1 + TXN.Calc_Tax_3 + TXN.Calc_Sur_On_Tax3))         AS GST_VALUE
        , SUM(S.Sgn * LM.Sp_rate1 * TXN.Tot_Qty)                                        AS COGS_VALUE       -- BCP
    FROM SL_Head${fySuffix}      AS HD
    JOIN SL_Txn${fySuffix}       AS TXN ON TXN.Vouch_Code = HD.Vouch_Code
    JOIN Lot_Mst              AS LM  ON LM.Lot_Code = TXN.Lot_Code
                                    AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
    JOIN It_Mst_Det           AS IMD ON IMD.Item_Det_Code = LM.Item_Det_Code
    JOIN Godown_Mst           AS GDM ON GDM.Godown_Code = TXN.Godown_Code
                                    AND GDM.Godown_Code IN (1)
    CROSS APPLY (SELECT CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END AS Sgn) AS S
    CROSS APPLY (
        SELECT CASE WHEN MONTH(HD.Vouch_Date) >= 4 THEN MONTH(HD.Vouch_Date) - 3 ELSE MONTH(HD.Vouch_Date) + 9 END AS FIN_MONTH_NO
             , YEAR(HD.Vouch_Date) - CASE WHEN MONTH(HD.Vouch_Date) < 4 THEN 1 ELSE 0 END                        AS FIN_YEAR
    ) AS D
    WHERE HD.Vouch_Date >= @StartDate AND HD.Vouch_Date < @NextDay
      AND HD.Deleted     = 0
      AND HD.Stock_Trans = 0
      AND HD.Branch_Code > 5002
      AND HD.Vouch_Code  > 0
      AND TXN.Deleted    = 0
      AND TXN.Vouch_Code > 0${extraWhere}
    GROUP BY D.FIN_YEAR, D.FIN_MONTH_NO, HD.Branch_Code, IMD.User_Code
    HAVING SUM(S.Sgn * TXN.Tot_Qty)                                              <> 0
        OR SUM(S.Sgn * TXN.Calc_Gross_Amt)                                       <> 0
        OR SUM(S.Sgn * ( TXN.Calc_Commission + TXN.Calc_Sp_Commission + TXN.Calc_Rdf
                       + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs ))               <> 0
        OR SUM(S.Sgn * TXN.Calc_Adjust_Rs)                                       <> 0
        OR SUM(S.Sgn * TXN.Calc_Net_Amt)                                         <> 0
        OR SUM(S.Sgn * (TXN.Calc_Tax_1 + TXN.Calc_Tax_3 + TXN.Calc_Sur_On_Tax3)) <> 0
        OR SUM(S.Sgn * LM.Sp_rate1 * TXN.Tot_Qty)                                <> 0
)
`;

  // Fetch paginated rows + total count in a single efficient query execution
  const finalSql = `
${baseAggCte}
SELECT
      A.FIN_YEAR
    , A.FIN_MONTH_NO
    , A.FIN_YEAR_MONTH
    , A.STORE_CODE
    , A.ITEM_CODE
    , A.SALE_QTY
    , A.GROSS_SALE_VALUE
    , A.DISCOUNT_VALUE
    , A.COUPON_VALUE
    , A.NET_SALE_VALUE
    , A.GST_VALUE
    , A.COGS_VALUE
    , A.NET_SALE_VALUE + A.COUPON_VALUE                                        AS NET_SALE_INCL_COUPON
    , A.NET_SALE_VALUE + A.COUPON_VALUE - A.GST_VALUE - A.COGS_VALUE           AS MARGIN_VALUE_INCL_COUPON
    , ROUND( (A.NET_SALE_VALUE + A.COUPON_VALUE - A.GST_VALUE - A.COGS_VALUE)
             / NULLIF(A.NET_SALE_VALUE + A.COUPON_VALUE, 0) * 100, 2)          AS MARGIN_PCT_INCL_COUPON
    , COUNT(*) OVER()                                                          AS TOTAL_ROWS_COUNT
FROM Agg AS A
ORDER BY A.FIN_YEAR DESC, A.FIN_MONTH_NO DESC, A.STORE_CODE ASC, A.ITEM_CODE ASC
OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
OPTION (RECOMPILE);
`;

  console.log(`[AggSaleMonth] Executing query for FY=${fySuffix}, Range=[${startDate} to ${endDate}], Store=${storeCodeNum || "ALL"}...`);
  const queryResult = await logicDb.query(finalSql, queryParams, { timeoutMs: 300000 });
  const rows = queryResult.rows || [];

  const branchMap = await getBranchNameMap();

  let totalRows = 0;
  if (rows.length > 0 && rows[0].TOTAL_ROWS_COUNT != null) {
    totalRows = Number(rows[0].TOTAL_ROWS_COUNT);
  } else {
    totalRows = rows.length;
  }

  // Summary accumulator across returned page data
  let sumSaleQty = 0;
  let sumGrossSaleValue = 0;
  let sumDiscountValue = 0;
  let sumCouponValue = 0;
  let sumNetSaleValue = 0;
  let sumGstValue = 0;
  let sumCogsValue = 0;
  let sumNetSaleInclCoupon = 0;
  let sumMarginValueInclCoupon = 0;

  const data: AggSaleMonthRow[] = rows.map((r: any) => {
    const saleQty = Number(r.SALE_QTY || 0);
    const grossSaleValue = Number(r.GROSS_SALE_VALUE || 0);
    const discountValue = Number(r.DISCOUNT_VALUE || 0);
    const couponValue = Number(r.COUPON_VALUE || 0);
    const netSaleValue = Number(r.NET_SALE_VALUE || 0);
    const gstValue = Number(r.GST_VALUE || 0);
    const cogsValue = Number(r.COGS_VALUE || 0);
    const netSaleInclCoupon = Number(r.NET_SALE_INCL_COUPON || 0);
    const marginValueInclCoupon = Number(r.MARGIN_VALUE_INCL_COUPON || 0);
    const marginPctInclCoupon = r.MARGIN_PCT_INCL_COUPON != null ? Number(r.MARGIN_PCT_INCL_COUPON) : null;

    sumSaleQty += saleQty;
    sumGrossSaleValue += grossSaleValue;
    sumDiscountValue += discountValue;
    sumCouponValue += couponValue;
    sumNetSaleValue += netSaleValue;
    sumGstValue += gstValue;
    sumCogsValue += cogsValue;
    sumNetSaleInclCoupon += netSaleInclCoupon;
    sumMarginValueInclCoupon += marginValueInclCoupon;

    const storeCode = Number(r.STORE_CODE);
    const storeName = branchMap.get(storeCode) || `Store ${storeCode}`;

    return {
      FIN_YEAR: Number(r.FIN_YEAR),
      FIN_MONTH_NO: Number(r.FIN_MONTH_NO),
      FIN_YEAR_MONTH: Number(r.FIN_YEAR_MONTH),
      STORE_CODE: storeCode,
      STORE_NAME: storeName,
      ITEM_CODE: String(r.ITEM_CODE || ""),
      SALE_QTY: saleQty,
      GROSS_SALE_VALUE: Math.round(grossSaleValue * 100) / 100,
      DISCOUNT_VALUE: Math.round(discountValue * 100) / 100,
      COUPON_VALUE: Math.round(couponValue * 100) / 100,
      NET_SALE_VALUE: Math.round(netSaleValue * 100) / 100,
      GST_VALUE: Math.round(gstValue * 100) / 100,
      COGS_VALUE: Math.round(cogsValue * 100) / 100,
      NET_SALE_INCL_COUPON: Math.round(netSaleInclCoupon * 100) / 100,
      MARGIN_VALUE_INCL_COUPON: Math.round(marginValueInclCoupon * 100) / 100,
      MARGIN_PCT_INCL_COUPON: marginPctInclCoupon != null ? Math.round(marginPctInclCoupon * 100) / 100 : null,
    };
  });

  const overallMarginPct = sumNetSaleInclCoupon !== 0
    ? Math.round((sumMarginValueInclCoupon / sumNetSaleInclCoupon) * 10000) / 100
    : 0;

  const summary: AggSaleMonthSummary = {
    totalRows: data.length,
    totalSaleQty: sumSaleQty,
    totalGrossSaleValue: Math.round(sumGrossSaleValue * 100) / 100,
    totalDiscountValue: Math.round(sumDiscountValue * 100) / 100,
    totalCouponValue: Math.round(sumCouponValue * 100) / 100,
    totalNetSaleValue: Math.round(sumNetSaleValue * 100) / 100,
    totalGstValue: Math.round(sumGstValue * 100) / 100,
    totalCogsValue: Math.round(sumCogsValue * 100) / 100,
    totalNetSaleInclCoupon: Math.round(sumNetSaleInclCoupon * 100) / 100,
    totalMarginValueInclCoupon: Math.round(sumMarginValueInclCoupon * 100) / 100,
    overallMarginPctInclCoupon: overallMarginPct,
  };

  const totalPages = Math.ceil(totalRows / limit) || 1;
  const executionTimeMs = Date.now() - startTime;

  return {
    success: true,
    data,
    summary,
    pagination: {
      page,
      limit,
      totalRows,
      totalPages,
      hasMore: page < totalPages,
    },
    filterMeta: {
      startDate,
      endDate,
      finYear: fySuffix,
      tableUsed: `SL_Head${fySuffix} (Live Remote Logic ERP)`,
      source: "live",
      storeCode: storeCodeNum,
      itemCode: params.itemCode,
      finMonthNo: finMonthNoNum,
      executionTimeMs,
    },
    sqlQuery: finalSql.trim(),
  };
}
