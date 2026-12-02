export interface ReportSummary {
  totalSales: number;
  activeUsers: number;
  systemStatus: string;
  growthRate: number;
}

export interface ReportRecord {
  id: number;
  name: string;
  email: string;
  status: "Active" | "Inactive";
  amount: number;
  date: string;
}

export interface ReportData {
  summary: ReportSummary;
  records: ReportRecord[];
}

export interface ReportResponsePayload {
  success: boolean;
  message: string;
  data?: ReportData;
}
