export interface DailyMarginItem {
  local: number | null;
  import: number | null;
  total: number | null;
}

export interface DailyMarginRow {
  date: number | string;
  [monthKey: string]: DailyMarginItem | any;
}

export interface DailyMarginMonthConfig {
  key: string;
  label: string;
  shortName: string;
  yearMonth?: string;
}

export const DAILY_MARGIN_MONTHS: DailyMarginMonthConfig[] = [
  { key: "mar26", label: "Mar-26", shortName: "Mar 2026" },
  { key: "apr26", label: "Apr-26", shortName: "Apr 2026" },
  { key: "may26", label: "May-26", shortName: "May 2026" },
  { key: "jun26", label: "Jun-26", shortName: "Jun 2026" },
];

export const DAILY_MARGIN_DATA: DailyMarginRow[] = [
  {
    date: 1,
    mar26: { local: 44.65, import: 53.25, total: 47.92 },
    apr26: { local: 44.84, import: 52.27, total: 47.76 },
    may26: { local: 44.94, import: 52.87, total: 47.96 },
    jun26: { local: 44.35, import: 52.88, total: 47.19 },
  },
  {
    date: 2,
    mar26: { local: 44.12, import: 52.82, total: 47.50 },
    apr26: { local: 44.84, import: 52.43, total: 47.76 },
    may26: { local: 44.75, import: 52.76, total: 47.73 },
    jun26: { local: 44.39, import: 53.12, total: 47.33 },
  },
  {
    date: 3,
    mar26: { local: 44.52, import: 53.08, total: 47.85 },
    apr26: { local: 45.03, import: 52.45, total: 47.97 },
    may26: { local: 44.63, import: 52.65, total: 47.63 },
    jun26: { local: 44.21, import: 52.87, total: 47.12 },
  },
  {
    date: 4,
    mar26: { local: 44.44, import: 53.00, total: 47.76 },
    apr26: { local: 44.92, import: 52.69, total: 47.97 },
    may26: { local: 44.40, import: 53.05, total: 47.67 },
    jun26: { local: 44.26, import: 53.25, total: 47.32 },
  },
  {
    date: 5,
    mar26: { local: 44.52, import: 52.79, total: 47.62 },
    apr26: { local: 44.83, import: 52.15, total: 47.65 },
    may26: { local: 44.40, import: 52.88, total: 47.55 },
    jun26: { local: 44.65, import: 53.14, total: 47.57 },
  },
  {
    date: 6,
    mar26: { local: 44.32, import: 52.43, total: 47.44 },
    apr26: { local: 44.47, import: 52.17, total: 47.40 },
    may26: { local: 44.37, import: 52.64, total: 47.53 },
    jun26: { local: 44.82, import: 53.34, total: 47.76 },
  },
  {
    date: 7,
    mar26: { local: 44.70, import: 52.22, total: 47.65 },
    apr26: { local: 44.65, import: 52.72, total: 47.82 },
    may26: { local: 44.54, import: 52.85, total: 47.68 },
    jun26: { local: 44.62, import: 52.97, total: 47.45 },
  },
  {
    date: 8,
    mar26: { local: 44.33, import: 52.57, total: 47.48 },
    apr26: { local: 44.51, import: 52.03, total: 47.32 },
    may26: { local: 44.28, import: 52.59, total: 47.33 },
    jun26: { local: 44.14, import: 53.42, total: 47.24 },
  },
  {
    date: 9,
    mar26: { local: 44.37, import: 53.02, total: 47.68 },
    apr26: { local: 44.50, import: 51.74, total: 47.25 },
    may26: { local: 44.75, import: 52.83, total: 47.68 },
    jun26: { local: 44.28, import: 53.08, total: 47.28 },
  },
  {
    date: 10,
    mar26: { local: 44.44, import: 52.09, total: 47.33 },
    apr26: { local: 44.50, import: 52.24, total: 47.43 },
    may26: { local: 44.74, import: 52.75, total: 47.62 },
    jun26: { local: 44.47, import: 53.18, total: 47.44 },
  },
  {
    date: 11,
    mar26: { local: 44.36, import: 52.06, total: 47.26 },
    apr26: { local: 44.81, import: 52.09, total: 47.48 },
    may26: { local: 44.15, import: 52.68, total: 47.11 },
    jun26: { local: 44.39, import: 53.08, total: 47.40 },
  },
  {
    date: 12,
    mar26: { local: 44.44, import: 50.55, total: 46.78 },
    apr26: { local: 44.52, import: 51.93, total: 47.24 },
    may26: { local: 44.38, import: 52.65, total: 47.33 },
    jun26: { local: 44.35, import: 53.28, total: 47.57 },
  },
  {
    date: 13,
    mar26: { local: 44.14, import: 51.84, total: 47.09 },
    apr26: { local: 44.15, import: 51.98, total: 47.00 },
    may26: { local: 44.41, import: 52.82, total: 47.43 },
    jun26: { local: 44.81, import: 53.18, total: 47.79 },
  },
  {
    date: 14,
    mar26: { local: 44.59, import: 52.17, total: 47.51 },
    apr26: { local: 44.64, import: 51.97, total: 47.34 },
    may26: { local: 44.24, import: 53.07, total: 47.45 },
    jun26: { local: 44.43, import: 53.21, total: 47.52 },
  },
  {
    date: 15,
    mar26: { local: 44.62, import: 51.98, total: 47.42 },
    apr26: { local: 44.62, import: 51.98, total: 47.34 },
    may26: { local: 44.34, import: 52.82, total: 47.32 },
    jun26: { local: 44.43, import: 53.31, total: 47.66 },
  },
  {
    date: 16,
    mar26: { local: 43.73, import: 51.36, total: 46.64 },
    apr26: { local: 44.48, import: 52.02, total: 47.32 },
    may26: { local: 44.86, import: 52.85, total: 47.65 },
    jun26: { local: 44.20, import: 53.29, total: 47.44 },
  },
  {
    date: 17,
    mar26: { local: 44.65, import: 52.18, total: 47.54 },
    apr26: { local: 44.74, import: 52.11, total: 47.55 },
    may26: { local: 44.63, import: 52.82, total: 47.42 },
    jun26: { local: 44.27, import: 53.29, total: 47.51 },
  },
  {
    date: 18,
    mar26: { local: 44.61, import: 52.36, total: 47.64 },
    apr26: { local: 44.89, import: 52.10, total: 47.65 },
    may26: { local: 44.44, import: 52.90, total: 47.42 },
    jun26: { local: 44.47, import: 53.49, total: 47.80 },
  },
  {
    date: 19,
    mar26: { local: 44.55, import: 52.27, total: 47.59 },
    apr26: { local: 44.59, import: 51.97, total: 47.31 },
    may26: { local: 44.25, import: 53.01, total: 47.26 },
    jun26: { local: 44.44, import: 53.35, total: 47.74 },
  },
  {
    date: 20,
    mar26: { local: 44.74, import: 52.43, total: 47.74 },
    apr26: { local: 44.70, import: 51.92, total: 47.42 },
    may26: { local: 44.31, import: 53.00, total: 47.33 },
    jun26: { local: 44.84, import: 53.16, total: 47.92 },
  },
  {
    date: 21,
    mar26: { local: 44.71, import: 52.59, total: 47.71 },
    apr26: { local: 44.36, import: 52.27, total: 47.47 },
    may26: { local: 44.34, import: 52.82, total: 47.26 },
    jun26: { local: 44.75, import: 53.11, total: 47.74 },
  },
  {
    date: 22,
    mar26: { local: 44.48, import: 52.14, total: 47.33 },
    apr26: { local: 44.66, import: 52.48, total: 47.69 },
    may26: { local: 44.47, import: 52.77, total: 47.26 },
    jun26: { local: 44.54, import: 53.08, total: 47.65 },
  },
  {
    date: 23,
    mar26: { local: 44.24, import: 52.47, total: 47.34 },
    apr26: { local: 44.64, import: 52.76, total: 47.80 },
    may26: { local: 44.77, import: 52.92, total: 47.56 },
    jun26: { local: 44.44, import: 53.32, total: 47.73 },
  },
  {
    date: 24,
    mar26: { local: 44.41, import: 52.23, total: 47.40 },
    apr26: { local: 44.86, import: 52.37, total: 47.78 },
    may26: { local: 44.65, import: 52.77, total: 47.40 },
    jun26: { local: 44.47, import: 53.23, total: 47.76 },
  },
  {
    date: 25,
    mar26: { local: 44.38, import: 52.38, total: 47.41 },
    apr26: { local: 44.99, import: 52.29, total: 47.81 },
    may26: { local: 44.25, import: 52.92, total: 47.19 },
    jun26: { local: null, import: null, total: null },
  },
  {
    date: 26,
    mar26: { local: 44.61, import: 52.23, total: 47.59 },
    apr26: { local: 44.66, import: 52.18, total: 47.54 },
    may26: { local: 44.20, import: 52.87, total: 47.12 },
    jun26: { local: null, import: null, total: null },
  },
  {
    date: 27,
    mar26: { local: 44.80, import: 52.34, total: 47.80 },
    apr26: { local: 44.48, import: 52.55, total: 47.64 },
    may26: { local: 44.51, import: 53.11, total: 47.40 },
    jun26: { local: null, import: null, total: null },
  },
  {
    date: 28,
    mar26: { local: 45.00, import: 52.26, total: 47.84 },
    apr26: { local: 44.52, import: 52.41, total: 47.60 },
    may26: { local: 44.46, import: 52.93, total: 47.27 },
    jun26: { local: null, import: null, total: null },
  },
  {
    date: 29,
    mar26: { local: 44.93, import: 51.86, total: 47.62 },
    apr26: { local: 44.32, import: 52.60, total: 47.54 },
    may26: { local: 44.50, import: 53.14, total: 47.43 },
    jun26: { local: null, import: null, total: null },
  },
  {
    date: 30,
    mar26: { local: 44.25, import: 52.09, total: 47.24 },
    apr26: { local: 44.13, import: 52.53, total: 47.26 },
    may26: { local: 44.63, import: 53.23, total: 47.55 },
    jun26: { local: null, import: null, total: null },
  },
  {
    date: 31,
    mar26: { local: 44.41, import: 51.76, total: 47.31 },
    apr26: { local: null, import: null, total: null },
    may26: { local: 44.51, import: 52.71, total: 47.29 },
    jun26: { local: null, import: null, total: null },
  },
];

export const DAILY_MARGIN_SUMMARY_ROW = {
  date: "1 to 31",
  mar26: { local: 44.53, import: 52.27, total: 47.51 },
  apr26: { local: 44.67, import: 52.22, total: 47.54 },
  may26: { local: 44.54, import: 52.85, total: 47.47 },
  jun26: { local: 44.50, import: 53.19, total: 47.56 },
  label: "MTD MGN%",
};

export const DAILY_MARGIN_MTD_LABEL_ROW = {
  date: "",
  mar26: { local: null, import: null, total: null },
  apr26: { local: null, import: null, total: null },
  may26: { local: null, import: null, total: null },
  jun26: { local: null, import: "MTD MGN%", total: null },
  isMtdLabelRow: true,
  mtdLabel: "MTD MGN%",
};
