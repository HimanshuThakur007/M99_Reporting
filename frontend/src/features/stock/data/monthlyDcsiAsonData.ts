export const DCSI_MONTHS = [
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
  "Jan",
  "Feb",
  "Mar",
] as const;
export type DcsiMonth = (typeof DCSI_MONTHS)[number];

export function getActiveDcsiMonths(now: Date = new Date()): DcsiMonth[] {
  const calMonth = now.getMonth();
  const activeCount = calMonth >= 3 ? calMonth - 3 + 1 : calMonth + 10;
  return DCSI_MONTHS.slice(0, activeCount) as DcsiMonth[];
}

export function getCurrentDcsiMonth(now: Date = new Date()): DcsiMonth {
  const active = getActiveDcsiMonths(now);
  return active[active.length - 1] ?? "Apr";
}

export interface DcsiMonthMetrics {
  osq: number | null;
  osv: number | null;
  stockContbPct: number | null;
  deptOsvContbPct: number | null;
  stiq: number | null;
  stiv: number | null;
  saleQty: number;
  saleVal: number;
  saleValContbPct: number;
  deptSaleValContbPct: number;
}

export interface MonthlyDcsiAsonRow {
  id: string;
  branchCode: number | string;
  branchName: string;
  city: string;
  state: string;
  department: string;
  category: string;
  subCategory: string;
  impLocal: string;
  totalSaleQty: number;
  totalSaleVal: number;
  totalSaleValContbPct: number;
  Apr: DcsiMonthMetrics;
  May: DcsiMonthMetrics;
  Jun: DcsiMonthMetrics;
  Jul: DcsiMonthMetrics;
  Aug: DcsiMonthMetrics;
  Sep: DcsiMonthMetrics;
  Oct: DcsiMonthMetrics;
  Nov: DcsiMonthMetrics;
  Dec?: DcsiMonthMetrics;
  Jan?: DcsiMonthMetrics;
  Feb?: DcsiMonthMetrics;
  Mar?: DcsiMonthMetrics;
}

export const MONTHLY_DCSI_GRAND_TOTAL: MonthlyDcsiAsonRow = {
  id: "grand-total",
  branchCode: "",
  branchName: "GRAND TOTAL (All Stores)",
  city: "",
  state: "",
  department: "",
  category: "",
  subCategory: "",
  impLocal: "",
  totalSaleQty: 18486538,
  totalSaleVal: 2356122632,
  totalSaleValContbPct: 11600,
  Apr: {
    osq: 3493553,
    osv: 579794211,
    stockContbPct: 9696,
    deptOsvContbPct: 174500,
    stiq: 2299126,
    stiv: 305205991,
    saleQty: 2088189,
    saleVal: 257984545,
    saleValContbPct: 9600,
    deptSaleValContbPct: 172200,
  },
  May: {
    osq: 3659586,
    osv: 601268652,
    stockContbPct: 9796,
    deptOsvContbPct: 176300,
    stiq: 2170411,
    stiv: 300046894,
    saleQty: 2462272,
    saleVal: 303802421,
    saleValContbPct: 9900,
    deptSaleValContbPct: 177800,
  },
  Jun: {
    osq: 3332520,
    osv: 568504831,
    stockContbPct: 10195,
    deptOsvContbPct: 181500,
    stiq: 2794817,
    stiv: 379370148,
    saleQty: 2413102,
    saleVal: 298423167,
    saleValContbPct: 10100,
    deptSaleValContbPct: 181100,
  },
  Jul: {
    osq: 3622929,
    osv: 611866937,
    stockContbPct: 10095,
    deptOsvContbPct: 181500,
    stiq: 2555646,
    stiv: 349605594,
    saleQty: 2295334,
    saleVal: 287112342,
    saleValContbPct: 10200,
    deptSaleValContbPct: 182700,
  },
  Aug: {
    osq: 3775846,
    osv: 635985292,
    stockContbPct: 10195,
    deptOsvContbPct: 183400,
    stiq: 2649423,
    stiv: 354834429,
    saleQty: 2674319,
    saleVal: 334523897,
    saleValContbPct: 10300,
    deptSaleValContbPct: 184600,
  },
  Sep: {
    osq: 3679019,
    osv: 619569109,
    stockContbPct: 10395,
    deptOsvContbPct: 186900,
    stiq: 2586962,
    stiv: 368009702,
    saleQty: 2151932,
    saleVal: 268923752,
    saleValContbPct: 10600,
    deptSaleValContbPct: 188800,
  },
  Oct: {
    osq: 3976726,
    osv: 676868877,
    stockContbPct: 10695,
    deptOsvContbPct: 192200,
    stiq: 2676291,
    stiv: 411746282,
    saleQty: 2405375,
    saleVal: 321387141,
    saleValContbPct: 11300,
    deptSaleValContbPct: 201000,
  },
  Nov: {
    osq: 4191914,
    osv: 735328280,
    stockContbPct: 11295,
    deptOsvContbPct: 203000,
    stiq: 2569868,
    stiv: 378421866,
    saleQty: 1996015,
    saleVal: 283965367,
    saleValContbPct: 11300,
    deptSaleValContbPct: 201300,
  },
};

export const SAMPLE_MONTHLY_DCSI_ROWS: MonthlyDcsiAsonRow[] = [
  {
    id: "5003_BABY_SOAP_DISPENSER_IMPORT",
    branchCode: 5003,
    branchName: "ROHINI - CITY CENTRE MALL",
    city: "NEW DELHI",
    state: "NEW DELHI",
    department: "BABY & KIDS",
    category: "BATH ACCESSORIES",
    subCategory: "SOAP DISPENSER POLY",
    impLocal: "IMPORT",
    totalSaleQty: 10,
    totalSaleVal: 6990,
    totalSaleValContbPct: 0.0236,
    Apr: { osq: 0, osv: 0, stockContbPct: 0, deptOsvContbPct: 0, stiq: 6, stiv: 4194, saleQty: 0, saleVal: 0, saleValContbPct: 0, deptSaleValContbPct: 0 },
    May: { osq: 6, osv: 4194, stockContbPct: 0.0529, deptOsvContbPct: 5.2226, stiq: 0, stiv: 0, saleQty: 2, saleVal: 1397.98, saleValContbPct: 0.0385, deptSaleValContbPct: 4.3709 },
    Jun: { osq: 4, osv: 2796, stockContbPct: 0.0367, deptOsvContbPct: 3.2241, stiq: 4, stiv: 2796, saleQty: 2, saleVal: 1397.98, saleValContbPct: 0.0376, deptSaleValContbPct: 4.7496 },
    Jul: { osq: 6, osv: 4194, stockContbPct: 0.0504, deptOsvContbPct: 5.1307, stiq: 0, stiv: 0, saleQty: 1, saleVal: 698.99, saleValContbPct: 0.0202, deptSaleValContbPct: 2.5143 },
    Aug: { osq: 5, osv: 3495, stockContbPct: 0.0408, deptOsvContbPct: 4.1044, stiq: 0, stiv: 0, saleQty: 3, saleVal: 2097, saleValContbPct: 0.0477, deptSaleValContbPct: 4.7713 },
    Sep: { osq: 2, osv: 1398, stockContbPct: 0.0187, deptOsvContbPct: 1.8994, stiq: 0, stiv: 0, saleQty: 1, saleVal: 698.99, saleValContbPct: 0.023, deptSaleValContbPct: 2.9314 },
    Oct: { osq: 1, osv: 699, stockContbPct: 0.0078, deptOsvContbPct: 0.8964, stiq: 0, stiv: 0, saleQty: 1, saleVal: 698.99, saleValContbPct: 0.0172, deptSaleValContbPct: 2.3854 },
    Nov: { osq: 0, osv: 0, stockContbPct: 0, deptOsvContbPct: 0, stiq: 0, stiv: 0, saleQty: 0, saleVal: 0, saleValContbPct: 0, deptSaleValContbPct: 0 },
  },
  {
    id: "5003_BABY_TOOTH_BRUSH_IMPORT",
    branchCode: 5003,
    branchName: "ROHINI - CITY CENTRE MALL",
    city: "NEW DELHI",
    state: "NEW DELHI",
    department: "BABY & KIDS",
    category: "BATH ACCESSORIES",
    subCategory: "TOOTH BRUSH HOLDER POLY",
    impLocal: "IMPORT",
    totalSaleQty: 6,
    totalSaleVal: 3594,
    totalSaleValContbPct: 0.0121,
    Apr: { osq: 0, osv: 0, stockContbPct: 0, deptOsvContbPct: 0, stiq: 3, stiv: 1797, saleQty: 0, saleVal: 0, saleValContbPct: 0, deptSaleValContbPct: 0 },
    May: { osq: 3, osv: 1797, stockContbPct: 0.0226, deptOsvContbPct: 2.2377, stiq: 0, stiv: 0, saleQty: 1, saleVal: 599.01, saleValContbPct: 0.0165, deptSaleValContbPct: 1.8729 },
    Jun: { osq: 2, osv: 1198, stockContbPct: 0.0157, deptOsvContbPct: 1.3814, stiq: 0, stiv: 0, saleQty: 0, saleVal: 0, saleValContbPct: 0, deptSaleValContbPct: 0 },
    Jul: { osq: 2, osv: 1198, stockContbPct: 0.0144, deptOsvContbPct: 1.4656, stiq: 3, stiv: 1797, saleQty: 1, saleVal: 599.01, saleValContbPct: 0.0173, deptSaleValContbPct: 2.1547 },
    Aug: { osq: 4, osv: 2396, stockContbPct: 0.028, deptOsvContbPct: 2.8138, stiq: 2, stiv: 1198, saleQty: 0, saleVal: 0, saleValContbPct: 0, deptSaleValContbPct: 0 },
    Sep: { osq: 6, osv: 3594, stockContbPct: 0.048, deptOsvContbPct: 4.8829, stiq: 0, stiv: 0, saleQty: 2, saleVal: 1198.02, saleValContbPct: 0.0393, deptSaleValContbPct: 5.0242 },
    Oct: { osq: 4, osv: 2396, stockContbPct: 0.0267, deptOsvContbPct: 3.0725, stiq: 0, stiv: 0, saleQty: 1, saleVal: 599.01, saleValContbPct: 0.0147, deptSaleValContbPct: 2.0442 },
    Nov: { osq: 3, osv: 1797, stockContbPct: 0.0187, deptOsvContbPct: 2.5421, stiq: 0, stiv: 0, saleQty: 1, saleVal: 599.01, saleValContbPct: 0.0141, deptSaleValContbPct: 2.8168 },
  },
  {
    id: "5003_BABY_KIDS_SIPPER_IMPORT",
    branchCode: 5003,
    branchName: "ROHINI - CITY CENTRE MALL",
    city: "NEW DELHI",
    state: "NEW DELHI",
    department: "BABY & KIDS",
    category: "BOTTLE",
    subCategory: "KIDS SIPPER",
    impLocal: "IMPORT",
    totalSaleQty: 211,
    totalSaleVal: 73906,
    totalSaleValContbPct: 0.2493,
    Apr: { osq: 49, osv: 16311, stockContbPct: 0.2194, deptOsvContbPct: 27.4356, stiq: 88, stiv: 31022, saleQty: 37, saleVal: 12663.16, saleValContbPct: 0.4103, deptSaleValContbPct: 37.3445 },
    May: { osq: 100, osv: 34670, stockContbPct: 0.437, deptOsvContbPct: 43.1729, stiq: 12, stiv: 3588, saleQty: 28, saleVal: 9072.15, saleValContbPct: 0.2498, deptSaleValContbPct: 28.3651 },
    Jun: { osq: 89, osv: 31181, stockContbPct: 0.4092, deptOsvContbPct: 35.9551, stiq: 0, stiv: 0, saleQty: 21, saleVal: 7599.01, saleValContbPct: 0.2046, deptSaleValContbPct: 25.8174 },
    Jul: { osq: 68, osv: 23582, stockContbPct: 0.2836, deptOsvContbPct: 28.8486, stiq: 39, stiv: 14361, saleQty: 18, saleVal: 6122.02, saleValContbPct: 0.1772, deptSaleValContbPct: 22.0215 },
    Aug: { osq: 89, osv: 31821, stockContbPct: 0.3714, deptOsvContbPct: 37.3692, stiq: 15, stiv: 5085, saleQty: 45, saleVal: 16305.11, saleValContbPct: 0.3706, deptSaleValContbPct: 37.0993 },
    Sep: { osq: 59, osv: 20601, stockContbPct: 0.2752, deptOsvContbPct: 27.989, stiq: 38, stiv: 14062, saleQty: 22, saleVal: 7704.83, saleValContbPct: 0.253, deptSaleValContbPct: 32.312 },
    Oct: { osq: 64, osv: 22306, stockContbPct: 0.2483, deptOsvContbPct: 28.604, stiq: 18, stiv: 6282, saleQty: 22, saleVal: 8187.97, saleValContbPct: 0.2016, deptSaleValContbPct: 27.9431 },
    Nov: { osq: 60, osv: 20400, stockContbPct: 0.2123, deptOsvContbPct: 28.8584, stiq: 18, stiv: 6582, saleQty: 18, saleVal: 6252.06, saleValContbPct: 0.1473, deptSaleValContbPct: 29.3995 },
  },
  {
    id: "5003_BABY_KIDS_SIPPER_LOCAL",
    branchCode: 5003,
    branchName: "ROHINI - CITY CENTRE MALL",
    city: "NEW DELHI",
    state: "NEW DELHI",
    department: "BABY & KIDS",
    category: "BOTTLE",
    subCategory: "KIDS SIPPER",
    impLocal: "LOCAL",
    totalSaleQty: 236,
    totalSaleVal: 34691,
    totalSaleValContbPct: 0.117,
    Apr: { osq: 71, osv: 9459, stockContbPct: 0.1272, deptOsvContbPct: 15.9103, stiq: 24, stiv: 2046, saleQty: 42, saleVal: 5197.58, saleValContbPct: 0.1684, deptSaleValContbPct: 15.328 },
    May: { osq: 53, osv: 6307, stockContbPct: 0.0795, deptOsvContbPct: 7.8538, stiq: 73, stiv: 12517, saleQty: 36, saleVal: 4253.94, saleValContbPct: 0.1171, deptSaleValContbPct: 13.3004 },
    Jun: { osq: 88, osv: 14372, stockContbPct: 0.1886, deptOsvContbPct: 16.5725, stiq: 27, stiv: 2811, saleQty: 31, saleVal: 4838.97, saleValContbPct: 0.1303, deptSaleValContbPct: 16.4402 },
    Jul: { osq: 84, osv: 12344, stockContbPct: 0.1484, deptOsvContbPct: 15.1008, stiq: 27, stiv: 4533, saleQty: 30, saleVal: 5511.75, saleValContbPct: 0.1596, deptSaleValContbPct: 19.8263 },
    Aug: { osq: 80, osv: 11166, stockContbPct: 0.1303, deptOsvContbPct: 13.1129, stiq: 20, stiv: 2710, saleQty: 37, saleVal: 5555.01, saleValContbPct: 0.1262, deptSaleValContbPct: 12.6394 },
    Sep: { osq: 60, osv: 7994, stockContbPct: 0.1068, deptOsvContbPct: 10.8608, stiq: 29, stiv: 4523, saleQty: 25, saleVal: 3683, saleValContbPct: 0.1209, deptSaleValContbPct: 15.4455 },
    Oct: { osq: 69, osv: 9829, stockContbPct: 0.1094, deptOsvContbPct: 12.6042, stiq: 12, stiv: 1880, saleQty: 21, saleVal: 3444.71, saleValContbPct: 0.0848, deptSaleValContbPct: 11.7558 },
    Nov: { osq: 60, osv: 8264, stockContbPct: 0.086, deptOsvContbPct: 11.6905, stiq: 20, stiv: 3000, saleQty: 14, saleVal: 2205.98, saleValContbPct: 0.052, deptSaleValContbPct: 10.3733 },
  },
  {
    id: "5003_BABY_KIDS_CAPS_LOCAL",
    branchCode: 5003,
    branchName: "ROHINI - CITY CENTRE MALL",
    city: "NEW DELHI",
    state: "NEW DELHI",
    department: "BABY & KIDS",
    category: "CAPS",
    subCategory: "KIDS CAPS",
    impLocal: "LOCAL",
    totalSaleQty: 46,
    totalSaleVal: 7214,
    totalSaleValContbPct: 0.0243,
    Apr: { osq: 7, osv: 1043, stockContbPct: 0.014, deptOsvContbPct: 1.7544, stiq: 0, stiv: 0, saleQty: 5, saleVal: 745, saleValContbPct: 0.0241, deptSaleValContbPct: 2.1971 },
    May: { osq: 2, osv: 298, stockContbPct: 0.0038, deptOsvContbPct: 0.3711, stiq: 19, stiv: 3131, saleQty: 9, saleVal: 1491.49, saleValContbPct: 0.0411, deptSaleValContbPct: 4.6633 },
    Jun: { osq: 12, osv: 1938, stockContbPct: 0.0254, deptOsvContbPct: 2.2347, stiq: 9, stiv: 1431, saleQty: 6, saleVal: 924, saleValContbPct: 0.0249, deptSaleValContbPct: 3.1393 },
    Jul: { osq: 15, osv: 2445, stockContbPct: 0.0294, deptOsvContbPct: 2.991, stiq: 10, stiv: 1490, saleQty: 10, saleVal: 1519.98, saleValContbPct: 0.044, deptSaleValContbPct: 5.4675 },
    Aug: { osq: 15, osv: 2415, stockContbPct: 0.0282, deptOsvContbPct: 2.8361, stiq: 16, stiv: 2474, saleQty: 6, saleVal: 954.02, saleValContbPct: 0.0217, deptSaleValContbPct: 2.1707 },
    Sep: { osq: 25, osv: 3935, stockContbPct: 0.0526, deptOsvContbPct: 5.3462, stiq: 0, stiv: 0, saleQty: 3, saleVal: 506.99, saleValContbPct: 0.0166, deptSaleValContbPct: 2.1262 },
    Oct: { osq: 20, osv: 3100, stockContbPct: 0.0345, deptOsvContbPct: 3.9753, stiq: 0, stiv: 0, saleQty: 7, saleVal: 1073, saleValContbPct: 0.0264, deptSaleValContbPct: 3.6618 },
    Nov: { osq: 13, osv: 2027, stockContbPct: 0.0211, deptOsvContbPct: 2.8674, stiq: 6, stiv: 1074, saleQty: 0, saleVal: 0, saleValContbPct: 0, deptSaleValContbPct: 0 },
  },
];
