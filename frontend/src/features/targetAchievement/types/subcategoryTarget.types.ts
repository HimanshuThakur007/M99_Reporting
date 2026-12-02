export interface SubcategoryTargetRow {
  id: string;
  buyerName: string;
  department: string;
  category: string;
  subCategory: string;
  activeInactive: "ACTIVE" | "INACTIVE" | "";
  noOfSku: number | null;
  juneSalesVal: number;
  julySalesVal: number;
  augSalesVal: number;
  sepSalesVal: number;
  saleVal2025: number; // 2025 (46 Days) Sale Val (12th Sep - 27th OCT.)
  target46Days: number; // (46 DAYS) TARGET (1st Oct - 15th Nov)
  saleAchieved: number; // Sale Achieved 09-11-2026
  achievedPercent: number | null; // Achieved (%)
  toBeAchieve: number; // TO BE ACHIEVE
  toBeAchievePercent: number | null; // TO BE ACHIEVE (%)
  gdPercent: number | null; // G/D (%)
  closingStkValueSp: number; // CLOSING STK VALUE ON SP 09-11-2026
  _isPinnedTotal?: boolean;
}

export interface SubcategoryTargetTopSummary {
  title: string;
  noOfDaysGone: number;
  totalSaleValue: {
    june: number;
    july: number;
    aug: number;
    sep: number;
    saleVal2025: number;
    target: number;
  };
  localSaleContPercent: {
    june: number;
    july: number;
    aug: number;
    sep: number;
    saleVal2025: number;
    target: number;
  };
  localSaleValue: {
    june: number;
    july: number;
    aug: number;
    sep: number;
    saleVal2025: number;
    target: number;
    saleAchieved: number;
    achievedPercent: number;
    toBeAchieve: number;
    toBeAchievePercent: number;
    gdPercent: number;
    closingStkValueSp: number;
  };
}
