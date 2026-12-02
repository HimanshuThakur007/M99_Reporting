export interface OtpFormatLocalRow {
  sno: number;
  barcode: string;
  itemImage?: string;
  itemDescription: string;
  uom: string;
  department: string;
  category: string;
  subCategory: string;
  mrp: number | null;
  purRate: number | null;
  season: string;
  brand: string;
  gstRate: string;
  marginPct: number | null;
  stockCoverDays: number | null;

  // Monthly Sales
  febSaleQty: number | null;
  febSaleVal: number | null;
  marSaleQty: number | null;
  marSaleVal: number | null;
  aprSaleQty: number | null;
  aprSaleVal: number | null;
  maySaleQty: number | null;
  maySaleVal: number | null;
  l3mSaleQty: number | null;
  l3mSaleVal: number | null;

  // Current Stock
  whClosingStk: number | null;
  storeClosingStk: number | null;
  totalClosingStk: number | null;
  totalClosingStkVal: number | null;
  transitQty: number | null;
  totalAvailableStk: number | null;
  totalAvailableStkVal: number | null;
  dailyRos: number | null;
  daysOfCover: number | null;

  // Month 1 OTB (Jun)
  m1TargetSaleQty: number | null;
  m1TargetSaleVal: number | null;
  m1ReqClosingStk: number | null;
  m1PendingPoQty: number | null;
  m1PendingPoVal: number | null;
  m1OtbQty: number | null;
  m1OtbVal: number | null;

  // Month 2 OTB (Jul)
  m2TargetSaleQty: number | null;
  m2TargetSaleVal: number | null;
  m2ReqClosingStk: number | null;
  m2OtbQty: number | null;
  m2OtbVal: number | null;

  // Month 3 OTB (Aug)
  m3TargetSaleQty: number | null;
  m3TargetSaleVal: number | null;
  m3ReqClosingStk: number | null;
  m3OtbQty: number | null;
  m3OtbVal: number | null;

  // Remarks & Status
  remarks: string;
  action: string;
  orderStatus: string;
  isTotalRow?: boolean;
}

export interface OtpFormatLocalSummary {
  totalSkus: number;
  totalClosingStk: number;
  totalClosingStkVal: number;
  totalAvailableStk: number;
  totalAvailableStkVal: number;
  totalL3mSaleVal: number;
  totalM1OtbQty: number;
  totalM1OtbVal: number;
  totalQuarterOtbVal: number;
  uniqueBrands: number;
  uniqueDepartments: number;
}

// OTB Aliases
export type OtbFormatLocalRow = OtpFormatLocalRow;
export type OtbFormatLocalSummary = OtpFormatLocalSummary;
