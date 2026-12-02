export interface AggSaleMonthRow {
  FIN_YEAR: number;
  FIN_MONTH_NO: number;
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

export interface AggSaleMonthSummary {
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

export interface AggSaleMonthQueryParams {
  startDate?: string;
  endDate?: string;
  finYear?: string;
  finMonthNo?: number | string;
  storeCode?: number | string;
  itemCode?: string;
  page?: number | string;
  limit?: number | string;
  source?: "internal" | "live";
}

export interface AggSaleMonthResponse {
  success: boolean;
  message?: string;
  data: AggSaleMonthRow[];
  summary: AggSaleMonthSummary;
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
    finMonthNo?: number;
    executionTimeMs: number;
  };
  sqlQuery: string;
}
