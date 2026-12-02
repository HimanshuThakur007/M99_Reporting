export interface NewLaunchItemPerformanceRow {
  sno: number;
  itemImage?: string;
  companyName: string;
  barcode: string;
  itemDescription: string;
  department: string;
  category: string;
  subCategory: string;
  material: string;
  impLocal: string;
  launchedMonth: string;
  gstRate: string;
  basicRate: number | null;
  purRate: number | null;
  saleRate: number | null;
  mrp: number | null;
  marginPlanned: number | null; // e.g. 54 for 54%
  actualMargin: number | null; // e.g. 44 for 44%
  priceRange: string;
  offer: string;
  totalOrder: number | null;
  netSaleQty: number | null;
  netSaleValue: number | null;
  totalClosingStk: number | null;
  totalClosingStkValue: number | null;
  saleThruQtyPct: number | null; // e.g. 20 for 20%
  saleThruValuePct: number | null; // e.g. 20 for 20%
  firstGrnDate: string;
  firstSaleDate: string;
  whStkQty: number | null;
  strStkQty: number | null;
  daysTrading: number | null;
  isTotalRow?: boolean;
}

export interface NewLaunchItemSummary {
  totalItems: number;
  totalOrder: number;
  totalNetSaleQty: number;
  totalNetSaleValue: number;
  totalClosingStk: number;
  totalClosingStkValue: number;
  avgSellThruPct: number;
  avgActualMargin: number;
  uniqueDepartments: number;
  uniqueCompanies: number;
}
