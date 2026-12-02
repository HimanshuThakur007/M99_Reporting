export interface PurchaseGrnSummaryRow {
  sno: number;
  branchName: string;
  grnNo: string;
  voucherDate: string;
  billNo: string;
  billDate: string;
  voucherNumber: string;
  accountName: string;
  totalQty: number | null;
  grossAmount: number | null;
  sgstTax: number | null;
  cgstIgstTax: number | null;
  adjustmentRs: number | null;
  freightAmount: number | null;
  netAmount: number | null;
  purchaseOrderNumber: string;
  purchaseOrderDate: string;
  dueDate: string;
  remarks1: string;
  isTotalRow?: boolean;
}

export interface PurchaseGrnSummaryTotals {
  totalRecords: number;
  totalQty: number;
  totalGrossAmount: number;
  totalSgstTax: number;
  totalCgstIgstTax: number;
  totalTax: number;
  totalAdjustment: number;
  totalFreight: number;
  totalNetAmount: number;
  uniqueAccounts: number;
  uniqueBranches: number;
}
