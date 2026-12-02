export interface SupplierPerformanceRow {
  vendorRank: number | string;
  supplierName: string;
  importLocal: "IMPORT" | "LOCAL" | string;
  activeSkuCount: number;
  inactiveSkuCount: number;
  otherStatusSkuCount: number;
  totalSkuCount: number;
  activeSaleQty: number;
  inactiveSaleQty: number;
  otherStatusSaleQty: number;
  totalSaleQty: number;
  activeSaleValue: number;
  inactiveSaleValue: number;
  otherStatusSaleValue: number;
  totalSaleValue: number;
}

export interface SupplierPerformanceSummary {
  totalSuppliers: number;
  activeSkuCount: number;
  inactiveSkuCount: number;
  otherStatusSkuCount: number;
  totalSkuCount: number;
  activeSaleQty: number;
  inactiveSaleQty: number;
  otherStatusSaleQty: number;
  totalSaleQty: number;
  activeSaleValue: number;
  inactiveSaleValue: number;
  otherStatusSaleValue: number;
  totalSaleValue: number;
  importSuppliersCount: number;
  localSuppliersCount: number;
  importSaleValue: number;
  localSaleValue: number;
}
