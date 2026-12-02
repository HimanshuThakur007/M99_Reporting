export interface SubcatSaleComparisonRow {
  id: string;
  department: string;
  category: string;
  subCategory: string;
  localImport: string;
  jan24: number | null;
  jan25: number | null;
  jan26: number | null;
}

export interface SubcatSaleStoreCounts {
  jan24: number;
  jan25: number;
  jan26: number;
}

export interface SubcatSaleTotalSales {
  jan24: number;
  jan25: number;
  jan26: number;
}
