export type {
  DailyMarginItem,
  DailyMarginRow,
  DailyMarginMonthConfig,
} from "../data/dailyMarginReportData";

export interface DailyMarginSummaryMetrics {
  currentMonthName: string;
  currentMonthMtd: number;
  avgLocalMargin: number;
  avgImportMargin: number;
  blendedMargin: number;
  activeDaysCount: number;
  highestDayMargin: {
    month: string;
    day: number;
    value: number;
  };
  lowestDayMargin: {
    month: string;
    day: number;
    value: number;
  };
}
