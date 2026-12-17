export interface VendorSalePeriod {
  key: string;
  finYear: number;
  finYearMonth: number;
  label: string;
  storeCount: number;
  totalSale: number;
}

export interface VendorSaleComparisonRow {
  id: string;
  vendorName: string;
  localImport: string;
  values: Record<string, number | null>;
  isTotalRow?: boolean;
}

export interface VendorSaleAvailableMonth {
  monthNo: number;
  monthName: string;
  yearsCount: number;
}

export interface VendorSaleComparisonSummary {
  rowCount: number;
  vendorCount: number;
  latestYearLabel: string;
  latestYearTotal: number;
  prevYearLabel: string | null;
  prevYearTotal: number | null;
  yoyGrowthPct: number | null;
}

export interface VendorSaleComparisonApiData {
  selectedMonth: {
    monthNo: number;
    monthName: string;
  };
  availableMonths: VendorSaleAvailableMonth[];
  periods: VendorSalePeriod[];
  rows: VendorSaleComparisonRow[];
  totalRow: VendorSaleComparisonRow;
  summary: VendorSaleComparisonSummary;
}
