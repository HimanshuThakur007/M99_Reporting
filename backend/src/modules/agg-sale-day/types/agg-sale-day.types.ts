export interface AggSaleDayRow {
  SALE_DATE: string;
  DAY_NO: number;
  WEEK_NO: number;
  FIN_MONTH_NO: number;
  FIN_YEAR: number;
  FIN_YEAR_MONTH: number;
  STORE_CODE: number;
  STORE_NAME?: string;
  ITEM_CODE: string;
  SALE_QTY: number;
  GROSS_SALE_VALUE: number;
  DISCOUNT_VALUE: number;
  COUPON_VALUE: number;
  NET_SALE_VALUE: number;
  GST_VALUE: number;
  COGS_VALUE: number;
  NET_SALE_INCL_COUPON: number;
  MARGIN_VALUE_INCL_COUPON: number;
  MARGIN_PCT_INCL_COUPON: number | null;
}

export interface AggSaleDaySummary {
  totalRows: number;
  totalSaleQty: number;
  totalGrossSaleValue: number;
  totalDiscountValue: number;
  totalCouponValue: number;
  totalNetSaleValue: number;
  totalGstValue: number;
  totalCogsValue: number;
  totalNetSaleInclCoupon: number;
  totalMarginValueInclCoupon: number;
  overallMarginPctInclCoupon: number;
}

export interface AggSaleDayQueryParams {
  startDate?: string;
  endDate?: string;
  saleDate?: string;
  dayNo?: number | string;
  weekNo?: number | string;
  finYear?: string;
  finMonthNo?: number | string;
  storeCode?: number | string;
  itemCode?: string;
  page?: number | string;
  limit?: number | string;
  source?: "internal" | "live";
}

export interface AggSaleDayResponse {
  success: boolean;
  message?: string;
  data: AggSaleDayRow[];
  summary: AggSaleDaySummary;
  pagination: {
    page: number;
    limit: number;
    totalRows: number;
    totalPages: number;
    hasMore: boolean;
  };
  filterMeta: {
    startDate: string;
    endDate: string;
    finYear: string;
    tableUsed: string;
    source: "internal" | "live";
    storeCode?: number;
    itemCode?: string;
    saleDate?: string;
    finMonthNo?: number;
    executionTimeMs: number;
  };
  sqlQuery: string;
}
