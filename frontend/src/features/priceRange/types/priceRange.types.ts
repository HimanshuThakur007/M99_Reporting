export interface ItemDetailsRow {
  id: string;
  department: string;
  category: string;
  subcategory: string;
  material: string;
  importLocal: "LOCAL" | "IMPORT" | string;
  itemName: string;
  itemCode: string;
  itemDescription: string;
  saleQty: number;
  saleValue: number;
  stockQty: number;
  stockValueCp: number;
  stockValueSp: number;
  saleRate: number;
  purchaseRate: number;
  basicRate: number;
  mrp: number;
  mrpPriceRange: string;
  skuCount: number;
  _isPinnedTotal?: boolean;
}

export interface SubcategoryPriceSummaryRow {
  id: string;
  department: string;
  category: string;
  subcategory: string;
  priceRange: string;
  importLocal: "LOCAL" | "IMPORT" | string;
  skuCount: number;
  saleQty: number;
  saleValue: number;
  stockQty: number;
  stockValueCp: number;
  stockValueSp: number;
  _isPinnedTotal?: boolean;
}

export interface DepartmentSummaryRow {
  id: string;
  department: string;
  skuCount: number;
  saleQty: number;
  saleValue: number;
  stockQty: number;
  stockValueCp: number;
  stockValueSp: number;
  _isPinnedTotal?: boolean;
}

export interface PriceRangeSummaryMetrics {
  totalSkuCount: number;
  totalSaleQty: number;
  totalSaleValue: number;
  totalStockQty: number;
  totalStockValueCp: number;
  totalStockValueSp: number;
  rowCount: number;
}
