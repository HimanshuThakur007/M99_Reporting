export type ImpLocalType = "LOCAL" | "IMPORT";

export interface MonthlyVendorMonthDef {
  key: string;
  label: string; // e.g., "Sep/24", "Oct/24", "Nov/25"
}

export interface MonthlyVendorMarginRow {
  id: string | number;
  vendorName: string;
  impLocal: ImpLocalType | string;
  margins: Record<string, number | null>;
}
