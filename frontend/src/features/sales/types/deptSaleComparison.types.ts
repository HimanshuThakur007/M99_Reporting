export interface DeptSaleComparisonRow {
  id: string | number;
  department: string;
  localImport: string;
  jan24: number | null;
  jan25: number | null;
  jan26: number | null;
  isTotalRow?: boolean;
}

export interface StoreCountHeader {
  jan24: number;
  jan25: number;
  jan26: number;
}
