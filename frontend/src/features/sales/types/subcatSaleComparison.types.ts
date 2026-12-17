export interface SubcatSalePeriod {
  key: string;
  finYear: number;
  finYearMonth: number;
  label: string;
  storeCount: number;
  totalSale: number;
}

export interface SubcatSaleComparisonRow {
  id: string;
  department: string;
  category: string;
  subCategory: string;
  localImport: string;
  values: Record<string, number | null>;
  isTotalRow?: boolean;
}

export interface SubcatSaleAvailableMonth {
  monthNo: number;
  monthName: string;
  yearsCount: number;
}

export interface SubcatSaleComparisonSummary {
  rowCount: number;
  subcategoryCount: number;
  latestYearLabel: string;
  latestYearTotal: number;
  prevYearLabel: string | null;
  prevYearTotal: number | null;
  yoyGrowthPct: number | null;
}

export interface SubcatSaleComparisonApiData {
  selectedMonth: {
    monthNo: number;
    monthName: string;
  };
  availableMonths: SubcatSaleAvailableMonth[];
  periods: SubcatSalePeriod[];
  rows: SubcatSaleComparisonRow[];
  totalRow: SubcatSaleComparisonRow;
  summary: SubcatSaleComparisonSummary;
}
