export interface LastGrnRow {
  sno: number;
  venCode: string;
  branchName: string;
  itemCode: string;
  itemDescription: string;
  totalQty: number | null;
  netAmount: number | null;
  billDate: string;
  lastPurchaseDate: string;
  partyName: string;
  isTotalRow?: boolean;
}

export interface LastGrnSummary {
  totalItems: number;
  totalQty: number;
  totalNetAmount: number;
  uniqueVendors: number;
  uniqueBranches: number;
}
