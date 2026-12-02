export interface BranchWiseConsolidatedStockRow {
  sno: number;
  godownName: string;
  branchCode: string | number;
  branchName: string;
  closingStk: number;
  clsStkValueSp: number;
}

export interface BranchWiseConsolidatedStockSummary {
  totalBranches: number;
  totalClosingStk: number;
  totalClsStkValueSp: number;
  avgClosingStk: number;
  avgClsStkValueSp: number;
}
