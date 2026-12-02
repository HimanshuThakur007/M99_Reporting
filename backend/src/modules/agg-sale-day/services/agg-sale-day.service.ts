import { logicDb } from "../../../database/external";
import prisma from "../../../database/prisma";
import {
  AggSaleDayQueryParams,
  AggSaleDayResponse,
  AggSaleDayRow,
  AggSaleDaySummary,
} from "../types/agg-sale-day.types";
import { detectLogicFinYearSuffix } from "../../report/services/logic-achievement.service";

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Query fast from internal backend table `agg_sale_day`
 */
async function queryFromInternalDb(
  params: AggSaleDayQueryParams,
  startTime: number
): Promise<AggSaleDayResponse | null> {
  try {
    const whereClauses: string[] = ["1=1"];

    const storeCodeNum = params.storeCode ? parseInt(String(params.storeCode), 10) : undefined;
    if (storeCodeNum && !isNaN(storeCodeNum)) {
      whereClauses.push(`store_code = ${storeCodeNum}`);
    }

    if (params.saleDate && params.saleDate.trim()) {
      whereClauses.push(`sale_date = '${params.saleDate.trim()}'`);
    } else {
      if (params.startDate && params.startDate.trim()) {
        whereClauses.push(`sale_date >= '${params.startDate.trim()}'`);
      }
      if (params.endDate && params.endDate.trim()) {
        whereClauses.push(`sale_date <= '${params.endDate.trim()}'`);
      }
    }

    const finMonthNoNum = params.finMonthNo ? parseInt(String(params.finMonthNo), 10) : undefined;
    if (finMonthNoNum && !isNaN(finMonthNoNum)) {
      whereClauses.push(`fin_month_no = ${finMonthNoNum}`);
    }

    const dayNoNum = params.dayNo ? parseInt(String(params.dayNo), 10) : undefined;
    if (dayNoNum && !isNaN(dayNoNum)) {
      whereClauses.push(`day_no = ${dayNoNum}`);
    }

    const weekNoNum = params.weekNo ? parseInt(String(params.weekNo), 10) : undefined;
    if (weekNoNum && !isNaN(weekNoNum)) {
      whereClauses.push(`week_no = ${weekNoNum}`);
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
      `SELECT COUNT(*) AS total FROM agg_sale_day WITH (NOLOCK) WHERE ${whereSql}`
    );
    const totalRows = Number(countCheck?.[0]?.total || 0);

    // If no records in table at all for these conditions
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
      FROM agg_sale_day WITH (NOLOCK)
      WHERE ${whereSql}
    `);

    const s = summaryResult?.[0] || {};
    const sumNetSaleInclCpn = Number(s.totalNetSaleInclCoupon || 0);
    const sumMarginVal = Number(s.totalMarginValueInclCoupon || 0);
    const overallMarginPct = sumNetSaleInclCpn !== 0
      ? Math.round((sumMarginVal / sumNetSaleInclCpn) * 10000) / 100
      : 0;

    const summary: AggSaleDaySummary = {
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
        CONVERT(varchar(10), a.sale_date, 120) AS SALE_DATE,
        a.day_no AS DAY_NO,
        a.week_no AS WEEK_NO,
        a.fin_month_no AS FIN_MONTH_NO,
        a.fin_year AS FIN_YEAR,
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
      FROM agg_sale_day a WITH (NOLOCK)
      LEFT JOIN branch_master b WITH (NOLOCK) ON b.branch_code = a.store_code
      WHERE ${whereSql}
      ORDER BY a.sale_date DESC, a.store_code ASC, a.item_code ASC
      OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
    `);

    const data: AggSaleDayRow[] = rows.map((r: any) => ({
      SALE_DATE: String(r.SALE_DATE || "").split("T")[0],
      DAY_NO: Number(r.DAY_NO),
      WEEK_NO: Number(r.WEEK_NO),
      FIN_MONTH_NO: Number(r.FIN_MONTH_NO),
      FIN_YEAR: Number(r.FIN_YEAR),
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
        saleDate: params.saleDate,
        finYear: params.finYear || "20262027",
        tableUsed: "agg_sale_day (Internal Backend DB)",
        source: "internal",
        storeCode: storeCodeNum,
        itemCode: params.itemCode,
        finMonthNo: finMonthNoNum,
        executionTimeMs,
      },
      sqlQuery: `SELECT * FROM agg_sale_day WHERE ${whereSql} ORDER BY sale_date DESC, store_code ASC, item_code ASC OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY;`,
    };
  } catch (err: any) {
    console.warn("[AggSaleDay] Notice querying internal DB table:", err?.message);
    return null;
  }
}

/**
 * Main query function: Reads from fast internal DB if available,
 * or queries remote Logic ERP directly if requested or table empty.
 */
export async function fetchAggSaleDayReport(
  params: AggSaleDayQueryParams
): Promise<AggSaleDayResponse> {
  const startTime = Date.now();

  // If user didn't explicitly request 'live' Logic ERP query, try internal DB first
  if (params.source !== "live") {
    const internalResult = await queryFromInternalDb(params, startTime);
    if (internalResult && internalResult.pagination.totalRows > 0) {
      console.log(`[AggSaleDay] Served ${internalResult.data.length} rows from internal DB table 'agg_sale_day' in ${internalResult.filterMeta.executionTimeMs}ms`);
      return internalResult;
    }
  }

  // Fallback to live query against Logic ERP
  console.log("[AggSaleDay] Querying live Logic ERP database...");

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const defaultEndDate = formatDate(yesterday);

  const startDate = params.saleDate || params.startDate || "2026-04-01";
  const endDate = params.saleDate || params.endDate || defaultEndDate;

  const nextDayD = new Date(endDate);
  nextDayD.setDate(nextDayD.getDate() + 1);
  const nextDay = formatDate(nextDayD);

  const { activeSuffix } = await detectLogicFinYearSuffix(params.finYear || "20262027");
  const fySuffix = activeSuffix || "20262027";

  const storeCodeNum = params.storeCode ? parseInt(String(params.storeCode), 10) : undefined;
  const storeFilterSql = storeCodeNum && !isNaN(storeCodeNum)
    ? `AND HD.Branch_Code = ${storeCodeNum}`
    : `AND HD.Branch_Code > 5002`;

  const itemFilterSql = params.itemCode && params.itemCode.trim()
    ? `AND IMD.User_Code LIKE '%${params.itemCode.trim().replace(/'/g, "''")}%'`
    : "";

  const query = `
DECLARE @StartDate date = '${startDate}';
DECLARE @EndDate   date = '${endDate}';
DECLARE @NextDay   date = '${nextDay}';

;WITH Agg AS (
    SELECT
          CAST(HD.Vouch_Date AS date)                                                   AS SALE_DATE
        , HD.Branch_Code                                                                AS STORE_CODE
        , IMD.User_Code                                                                 AS ITEM_CODE
        , SUM(S.Sgn * TXN.Tot_Qty)                                                      AS SALE_QTY
        , SUM(S.Sgn * TXN.Calc_Gross_Amt)                                               AS GROSS_SALE_VALUE
        , SUM(S.Sgn * -1 * ( TXN.Calc_Commission + TXN.Calc_Sp_Commission + TXN.Calc_Rdf
                           + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs ))                  AS DISCOUNT_VALUE
        , SUM(S.Sgn * -1 * TXN.Calc_Adjust_Rs)                                          AS COUPON_VALUE
        , SUM(S.Sgn * TXN.Calc_Net_Amt)                                                 AS NET_SALE_VALUE
        , SUM(S.Sgn * (TXN.Calc_Tax_1 + TXN.Calc_Tax_3 + TXN.Calc_Sur_On_Tax3))         AS GST_VALUE
        , SUM(S.Sgn * LM.Sp_rate1 * TXN.Tot_Qty)                                        AS COGS_VALUE
    FROM SL_Head${fySuffix}      AS HD
    JOIN SL_Txn${fySuffix}       AS TXN ON TXN.Vouch_Code = HD.Vouch_Code
    JOIN Lot_Mst              AS LM  ON LM.Lot_Code = TXN.Lot_Code
                                    AND (TXN.Sa_Subs_Lot = 1 OR LM.Puv_Code <> 'SA')
    JOIN It_Mst_Det           AS IMD ON IMD.Item_Det_Code = LM.Item_Det_Code
    JOIN Godown_Mst           AS GDM ON GDM.Godown_Code = TXN.Godown_Code
                                    AND GDM.Godown_Code IN (1)
    CROSS APPLY (SELECT CASE WHEN TXN.Sale_Or_SR = 'SL' THEN 1 ELSE -1 END AS Sgn) AS S
    WHERE HD.Vouch_Date >= @StartDate AND HD.Vouch_Date < @NextDay
      AND HD.Deleted     = 0
      AND HD.Stock_Trans = 0
      ${storeFilterSql}
      ${itemFilterSql}
      AND HD.Vouch_Code  > 0
      AND TXN.Deleted    = 0
      AND TXN.Vouch_Code > 0
    GROUP BY CAST(HD.Vouch_Date AS date), HD.Branch_Code, IMD.User_Code
    HAVING SUM(S.Sgn * TXN.Tot_Qty)                                              <> 0
        OR SUM(S.Sgn * TXN.Calc_Gross_Amt)                                       <> 0
        OR SUM(S.Sgn * ( TXN.Calc_Commission + TXN.Calc_Sp_Commission + TXN.Calc_Rdf
                       + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs ))               <> 0
        OR SUM(S.Sgn * TXN.Calc_Adjust_Rs)                                       <> 0
        OR SUM(S.Sgn * TXN.Calc_Net_Amt)                                         <> 0
        OR SUM(S.Sgn * (TXN.Calc_Tax_1 + TXN.Calc_Tax_3 + TXN.Calc_Sur_On_Tax3)) <> 0
        OR SUM(S.Sgn * LM.Sp_rate1 * TXN.Tot_Qty)                                <> 0
)
SELECT
      CONVERT(varchar(10), A.SALE_DATE, 120)                                   AS SALE_DATE
    , (DATEDIFF(day, '19000101', A.SALE_DATE) % 7) + 1                         AS DAY_NO
    , CASE WHEN DAY(A.SALE_DATE) <= 7  THEN 1
           WHEN DAY(A.SALE_DATE) <= 14 THEN 2
           WHEN DAY(A.SALE_DATE) <= 21 THEN 3
           WHEN DAY(A.SALE_DATE) <= 28 THEN 4
           ELSE 5 END                                                          AS WEEK_NO
    , D.FIN_MONTH_NO
    , D.FIN_YEAR
    , D.FIN_YEAR * 100 + D.FIN_MONTH_NO                                        AS FIN_YEAR_MONTH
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
FROM Agg AS A
CROSS APPLY (
    SELECT CASE WHEN MONTH(A.SALE_DATE) >= 4 THEN MONTH(A.SALE_DATE) - 3 ELSE MONTH(A.SALE_DATE) + 9 END AS FIN_MONTH_NO
         , YEAR(A.SALE_DATE) - CASE WHEN MONTH(A.SALE_DATE) < 4 THEN 1 ELSE 0 END                       AS FIN_YEAR
) AS D
OPTION (RECOMPILE);
`;

  const queryRes = await logicDb.query(query, {}, { timeoutMs: 300000 });
  const rows = queryRes.rows || [];

  // Summary calculation
  let totalSaleQty = 0;
  let totalGrossSaleValue = 0;
  let totalDiscountValue = 0;
  let totalCouponValue = 0;
  let totalNetSaleValue = 0;
  let totalGstValue = 0;
  let totalCogsValue = 0;
  let totalNetSaleInclCoupon = 0;
  let totalMarginValueInclCoupon = 0;

  for (const r of rows) {
    totalSaleQty += Number(r.SALE_QTY || 0);
    totalGrossSaleValue += Number(r.GROSS_SALE_VALUE || 0);
    totalDiscountValue += Number(r.DISCOUNT_VALUE || 0);
    totalCouponValue += Number(r.COUPON_VALUE || 0);
    totalNetSaleValue += Number(r.NET_SALE_VALUE || 0);
    totalGstValue += Number(r.GST_VALUE || 0);
    totalCogsValue += Number(r.COGS_VALUE || 0);
    totalNetSaleInclCoupon += Number(r.NET_SALE_INCL_COUPON || 0);
    totalMarginValueInclCoupon += Number(r.MARGIN_VALUE_INCL_COUPON || 0);
  }

  const overallMarginPct = totalNetSaleInclCoupon !== 0
    ? Math.round((totalMarginValueInclCoupon / totalNetSaleInclCoupon) * 10000) / 100
    : 0;

  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Math.min(Number(params.limit) || 100, 1000));
  const totalRows = rows.length;
  const totalPages = Math.ceil(totalRows / limit) || 1;
  const pagedRows = rows.slice((page - 1) * limit, page * limit);

  const data: AggSaleDayRow[] = pagedRows.map((r: any) => ({
    SALE_DATE: String(r.SALE_DATE || "").split("T")[0],
    DAY_NO: Number(r.DAY_NO),
    WEEK_NO: Number(r.WEEK_NO),
    FIN_MONTH_NO: Number(r.FIN_MONTH_NO),
    FIN_YEAR: Number(r.FIN_YEAR),
    FIN_YEAR_MONTH: Number(r.FIN_YEAR_MONTH),
    STORE_CODE: Number(r.STORE_CODE),
    STORE_NAME: `Store ${r.STORE_CODE}`,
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

  const executionTimeMs = Date.now() - startTime;

  return {
    success: true,
    data,
    summary: {
      totalRows,
      totalSaleQty,
      totalGrossSaleValue: Math.round(totalGrossSaleValue * 100) / 100,
      totalDiscountValue: Math.round(totalDiscountValue * 100) / 100,
      totalCouponValue: Math.round(totalCouponValue * 100) / 100,
      totalNetSaleValue: Math.round(totalNetSaleValue * 100) / 100,
      totalGstValue: Math.round(totalGstValue * 100) / 100,
      totalCogsValue: Math.round(totalCogsValue * 100) / 100,
      totalNetSaleInclCoupon: Math.round(totalNetSaleInclCoupon * 100) / 100,
      totalMarginValueInclCoupon: Math.round(totalMarginValueInclCoupon * 100) / 100,
      overallMarginPctInclCoupon: overallMarginPct,
    },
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
      saleDate: params.saleDate,
      finYear: fySuffix,
      tableUsed: `SL_Head${fySuffix} / SL_Txn${fySuffix} (Logic Live DB)`,
      source: "live",
      storeCode: storeCodeNum,
      itemCode: params.itemCode,
      finMonthNo: params.finMonthNo ? Number(params.finMonthNo) : undefined,
      executionTimeMs,
    },
    sqlQuery: query,
  };
}
