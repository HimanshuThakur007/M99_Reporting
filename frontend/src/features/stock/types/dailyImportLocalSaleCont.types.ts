export interface MonthGrandTotal {
  totalSale: number;
  localSale: number;
  importSale: number;
  localCont: number;
  importCont: number;
}

export interface DailyImportLocalMonthConfig {
  id: string;
  key: string;
  label: string;
  shortMonth?: string;
  twoDigitYear?: string;
  monthNum: number;
  year: number;
  daysCount: number;
}

export interface DailyImportLocalSaleContRow {
  dayNumber: number;
  [key: string]: any;
  // September-25
  sep_date: string;
  sep_totalSale: number | null;
  sep_localSale: number | null;
  sep_importSale: number | null;
  sep_localCont: number | null;
  sep_importCont: number | null;

  // October-25
  oct_date: string;
  oct_totalSale: number | null;
  oct_localSale: number | null;
  oct_importSale: number | null;
  oct_localCont: number | null;
  oct_importCont: number | null;

  // November-25
  nov_date: string;
  nov_totalSale: number | null;
  nov_localSale: number | null;
  nov_importSale: number | null;
  nov_localCont: number | null;
  nov_importCont: number | null;

  // December-25
  dec_date: string;
  dec_totalSale: number | null;
  dec_localSale: number | null;
  dec_importSale: number | null;
  dec_localCont: number | null;
  dec_importCont: number | null;
}

export interface DailyImportLocalSaleContMetrics {
  totalSaleAllMonths: number;
  totalLocalSaleAllMonths: number;
  totalImportSaleAllMonths: number;
  overallLocalCont: number;
  overallImportCont: number;
  activeMonthsCount: number;
  peakDayDate: string;
  peakDaySale: number;
}
