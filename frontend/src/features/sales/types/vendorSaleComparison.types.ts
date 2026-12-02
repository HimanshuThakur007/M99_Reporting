export interface VendorSaleComparisonRow {
  id: string | number;
  vendorName: string;
  localImport: string;
  jan24: number | null;
  jan25: number | null;
  jan26: number | null;
}

export interface VendorSaleStoreCounts {
  jan24: number;
  jan25: number;
  jan26: number;
}

export interface VendorSaleTotalSales {
  jan24: number;
  jan25: number;
  jan26: number;
}
