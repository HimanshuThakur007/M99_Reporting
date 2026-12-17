export interface DeptSalePeriod {
  key: string;
  finYear: number;
  finYearMonth: number;
  label: string;
  storeCount: number;
}

export interface DeptSaleComparisonRow {
  id: string;
  department: string;
  localImport: string;
  values: Record<string, number | null>;
  isTotalRow?: boolean;
}

export interface DeptSaleAvailableMonth {
  monthNo: number;
  monthName: string;
  yearsCount: number;
}

export interface DeptSaleComparisonSummary {
  rowCount: number;
  departmentCount: number;
  latestYearLabel: string;
  latestYearTotal: number;
  prevYearLabel: string | null;
  prevYearTotal: number | null;
  yoyGrowthPct: number | null;
}

export interface DeptSaleComparisonApiData {
  selectedMonth: {
    monthNo: number;
    monthName: string;
  };
  availableMonths: DeptSaleAvailableMonth[];
  periods: DeptSalePeriod[];
  rows: DeptSaleComparisonRow[];
  totalRow: DeptSaleComparisonRow;
  summary: DeptSaleComparisonSummary;
}
