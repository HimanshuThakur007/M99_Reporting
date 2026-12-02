export interface StoreTargetRecord {
  id: number;
  monthYear: string;
  periodName?: string | null;
  targetDays?: number | null;
  srNo?: number | null;
  branchCode: number;
  storeName: string;
  region?: string | null;
  target: number;
  net_amount?: number | null;
  netAmount?: number | null;
  achievement?: number | null;
  grossAmount?: number | null;
  totalQty?: number | null;
  billsCount?: number | null;
  achPercent?: number | null;
  balance?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreTargetSummary {
  totalTarget: number;
  totalAchievement?: number;
  totalNetAmount?: number;
  totalBalance?: number;
  overallAchPercent?: number;
  totalStores: number;
  targetDays: number;
  periodName: string;
  periodStart?: string;
  startDate?: string | null;
  endDate?: string | null;
  finYear?: string | null;
  avgTargetPerStore: number;
}

export interface StoreTargetsResponse {
  success: boolean;
  monthYear: string;
  periodStart?: string;
  startDate?: string;
  endDate?: string;
  dataSource?: "logicdb" | "fallback";
  summary: StoreTargetSummary;
  targets: StoreTargetRecord[];
  availableMonths: string[];
  availableRegions?: string[];
}

export type StoreTargetSortField = "srNo" | "branchCode" | "storeName" | "region" | "target";
export type SortDirection = "asc" | "desc";

export interface DepartmentTargetItem {
  id?: number;
  department: string;
  contributionPercent: number;
  ttlQty?: number | null;
  ttlValue?: number | null;
  target?: number;
  requiredPerDayAvg?: number;
  tgtAchPercent?: number;
  mtdAvg?: number;
  bal?: number;
  deptProjection?: number;
  deptAchPercent?: number;
}

export interface TargetConfig {
  id?: number;
  monthYear: string;
  date: string;
  totalTarget: number;
  totalDays: number;
  noOfDaysGone: number;
  daysLeft?: number;
  projectedSaleMonthEnd?: number;
  tgtAchInEnd?: number;
}

export interface DayWiseStoreSaleRecord {
  id: number;
  monthYear: string;
  srNo: number;
  storeName: string;
  region: string;
  prevYearSale: number;
  target: number;
  totalSale: number;
  achievePercent: number;
  sales?: Record<string, number>;
}
