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

export interface AggSaleMonthFilterState {
  startDate: string;
  endDate: string;
  finYear: string;
  finMonthNo: string;
  storeCode: string;
  itemCode: string;
  page: number;
  limit: number;
  source: "internal" | "live";
}

export interface AggSaleMonthApiResponse {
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

export interface AggSaleMonthDbStatus {
  table: string;
  totalRows: number;
  totalStores: number;
  isAllStoresSynced?: boolean;
  lastSyncDurationMs?: number | null;
  months: {
    fin_year_month: number;
    fin_month_no: number;
    rowsCount: number;
    lastUpdated: string;
  }[];
  lastSyncTime: string | null;
  lastSyncMessage: string | null;
}

