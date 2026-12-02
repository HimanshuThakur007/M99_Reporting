export interface HoldingInventoryPoRow {
  id: string | number;
  department: string;
  category: string;
  subCategory: string;
  impLocal: string;
  saleQtyLast30Days: number | null;
  saleValueLast30Days: number | null;
  closingStkQtyOnSp: number | null;
  closingStkValueOnSp: number | null;
  holdingInventoryDays: number | null;
  pendingPoQty: number | null;
  pendingPoValue: number | null;
  isTotalRow?: boolean;
}
