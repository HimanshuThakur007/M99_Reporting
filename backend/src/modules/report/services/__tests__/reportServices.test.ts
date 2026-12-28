import test from "node:test";
import assert from "node:assert/strict";
import prisma from "../../../../database/prisma";
import {
  getMrpPriceRangeBucket,
  getPriceRangeItemDetails,
  MRP_PRICE_RANGE_BUCKETS,
} from "../price-range-item-details.service";
import { getExpectedFinYearMonthsFrom2024ToNow } from "../../../agg-sale-month/services/agg-sale-month-sync.service";
import { getMonthlyClosingDatesFromAprilToNow } from "../../../stock/services/stock-closing-sync.service";
import { resolveDateRange } from "../day-wise-stock-sale.service";
import { getDynamicDcsiFiscalContext } from "../monthly-dcsi-ason.service";
import {
  getBranchWiseMonthlySaleData,
  resolveSaleSourceForMonth,
} from "../branch-monthly-sale.service";
import { getDayWiseStoreSaleReport } from "../day-wise-store-sale.service";
import { getMonthlySaleQtyValueData } from "../monthly-sale-report.service";
import { getSupplierPerformanceData } from "../supplier-performance.service";
import { summaryCache } from "../../../../utils/cache";
import { ALL_APP_APIS } from "../../../api-catalog/data/catalogData";

test("getMrpPriceRangeBucket classifies MRP into expected buckets", () => {
  assert.equal(getMrpPriceRangeBucket(0), "₹0–50");
  assert.equal(getMrpPriceRangeBucket(50), "₹0–50");
  assert.equal(getMrpPriceRangeBucket(50.01), ">₹50–100");
  assert.equal(getMrpPriceRangeBucket(100), ">₹50–100");
  assert.equal(getMrpPriceRangeBucket(199), ">₹100–200");
  assert.equal(getMrpPriceRangeBucket(299), ">₹200–300");
  assert.equal(getMrpPriceRangeBucket(500), ">₹300–500");
  assert.equal(getMrpPriceRangeBucket(999), ">₹500–1000");
  assert.equal(getMrpPriceRangeBucket(1001), ">₹1000");
  assert.equal(MRP_PRICE_RANGE_BUCKETS.length, 7);
});

test("getPriceRangeItemDetails joins items, sales, and stock with pagination & totals", async () => {
  const originalQueryRaw = prisma.$queryRaw.bind(prisma);
  (prisma as any).$queryRaw = async (query: any) => {
    const sqlText = Array.isArray(query?.strings) ? query.strings.join(" ") : String(query);
    if (sqlText.includes("FROM items")) {
      return [
        {
          itemCode: "SKU-1",
          department: "MEN",
          category: "SHIRTS",
          subcategory: "CASUAL",
          material: "COTTON",
          importLocal: "LOCAL",
          itemName: "Cotton Shirt",
          itemDescription: "Blue Cotton Shirt",
          saleRate: 250,
          purchaseRate: 120,
          basicRate: 110,
          mrp: 299,
        },
        {
          itemCode: "SKU-2",
          department: "WOMEN",
          category: "TOPS",
          subcategory: "PARTY",
          material: "POLY",
          importLocal: "IMPORT",
          itemName: "Party Top",
          itemDescription: "Red Top",
          saleRate: 450,
          purchaseRate: 200,
          basicRate: 180,
          mrp: 499,
        },
      ];
    }
    if (sqlText.includes("FROM agg_sale_month")) {
      return [
        { itemCode: "SKU-1", saleQty: 10, saleValue: 2500 },
        { itemCode: "SKU-2", saleQty: 5, saleValue: 2250 },
      ];
    }
    if (sqlText.includes("MAX(report_date)")) {
      return [{ maxDate: "2026-12-06" }];
    }
    return [
      { itemCode: "SKU-1", stockQty: 20, stockValueCp: 2400, stockValueSp: 5980 },
    ];
  };

  try {
    const res = await getPriceRangeItemDetails({ page: 1, limit: 1 });
    assert.equal(res.totalCount, 2);
    assert.equal(res.page, 1);
    assert.equal(res.limit, 1);
    assert.equal(res.hasMore, true);
    assert.equal(res.data.length, 1);
    assert.equal(res.data[0].itemCode, "SKU-1");
    assert.equal(res.data[0].mrpPriceRange, ">₹200–300");
    assert.equal(res.data[0].skuCount, 1);
    assert.equal(res.summary.totalSkuCount, 2);
    assert.equal(res.summary.totalSaleQty, 15);
    assert.equal(res.summary.totalSaleValue, 4750);
    assert.equal(res.summary.totalStockQty, 20);
    assert.equal(res.meta.stockSource, "closing_stock");
    assert.equal(res.meta.stockAsOn, "2026-12-06");
  } finally {
    (prisma as any).$queryRaw = originalQueryRaw;
  }
});

test("getExpectedFinYearMonthsFrom2024ToNow spans 2024-04 through current FY month", () => {
  const dec2026 = getExpectedFinYearMonthsFrom2024ToNow(new Date(2026, 11, 7));
  assert.equal(dec2026[0], 202401);
  assert.equal(dec2026[dec2026.length - 1], 202609);
  assert.equal(dec2026.length, 12 + 12 + 9);

  const feb2025 = getExpectedFinYearMonthsFrom2024ToNow(new Date(2025, 1, 15));
  assert.equal(feb2025[0], 202401);
  assert.equal(feb2025[feb2025.length - 1], 202411);
  assert.equal(feb2025.length, 11);
});

test("getMonthlyClosingDatesFromAprilToNow defaults to 2024-04 onwards", () => {
  const list = getMonthlyClosingDatesFromAprilToNow();
  assert.ok(list.length > 0);
  assert.equal(list[0].monthYear, "2024-04");
  assert.equal(list[0].reportEndDate, "2024-04-30");
  assert.equal(list[0].nextDay, "2024-05-01");
});

test("resolveDateRange defaults to a 7-day window and handles explicit ranges", () => {
  const defaultRange = resolveDateRange({});
  assert.equal(defaultRange.days.length, 7);

  const explicit = resolveDateRange({ startDate: "2026-12-01", endDate: "2026-12-07" });
  assert.equal(explicit.startDate, "2026-12-01");
  assert.equal(explicit.endDate, "2026-12-07");
  assert.equal(explicit.days.length, 7);
});

test("ALL_APP_APIS has unique method+endpoint pairs and required metadata", () => {
  const seen = new Set<string>();
  for (const api of ALL_APP_APIS) {
    assert.ok(api.module.trim().length > 0, `Missing module on ${api.endpoint}`);
    assert.ok(api.name.trim().length > 0, `Missing name on ${api.endpoint}`);
    assert.ok(api.endpoint.startsWith("/"), `Invalid endpoint: ${api.endpoint}`);
    const key = `${api.method}:${api.endpoint}`;
    assert.equal(seen.has(key), false, `Duplicate API catalog entry: ${key}`);
    seen.add(key);
  }
  assert.ok(seen.has("GET:/api/reports/price-range/item-details"));
  assert.ok(seen.has("GET:/api/reports/day-wise-stock-sale"));
});

test("getDynamicDcsiFiscalContext maps agg_sale_month to fiscal fin_year_month and agg_sale_day to calendar year-month", () => {
  const ctx = getDynamicDcsiFiscalContext(new Date(2026, 11, 24)); // Dec 24, 2026
  assert.equal(ctx.fyStartYear, 2026);
  assert.deepEqual(ctx.activeMonths, ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
  assert.deepEqual(ctx.asmYearMonths, [202601, 202602, 202603, 202604, 202605, 202606, 202607, 202608, 202609]);
  assert.equal(ctx.asmYmToMonth[202601], "Apr");
  assert.equal(ctx.asmYmToMonth[202607], "Oct");
  assert.equal(ctx.asmYmToMonth[202609], "Dec");
  assert.equal(ctx.asdYmToMonth[202611], "Nov");
  assert.equal(ctx.asdYmToMonth[202612], "Dec");
  assert.equal(ctx.asdStartDate, "2026-11-01");
  assert.equal(ctx.asdEndDate, "2026-12-24");
});

test("resolveSaleSourceForMonth picks agg_sale_day when daily qty exceeds monthly qty", async () => {
  const originalQueryRaw = prisma.$queryRaw.bind(prisma);
  (prisma as any).$queryRaw = async (query: any) => {
    const sqlText = Array.isArray(query?.strings) ? query.strings.join(" ") : String(query);
    if (sqlText.includes("FROM agg_sale_month")) {
      return [{ totalQty: 120 }];
    }
    if (sqlText.includes("FROM agg_sale_day")) {
      return [{ totalQty: 250 }];
    }
    return [];
  };

  try {
    const source = await resolveSaleSourceForMonth(202609);
    assert.equal(source, "agg_sale_day");
  } finally {
    (prisma as any).$queryRaw = originalQueryRaw;
  }
});

test("getBranchWiseMonthlySaleData uses net_sale_value and fresher sale source", async () => {
  const originalQueryRaw = prisma.$queryRaw.bind(prisma);
  summaryCache.clear();
  const executedSql: string[] = [];

  (prisma as any).$queryRaw = async (query: any) => {
    const sqlText = Array.isArray(query?.strings) ? query.strings.join(" ") : String(query);
    executedSql.push(sqlText);
    if (sqlText.includes("SELECT DISTINCT fin_year_month")) {
      return [{ finYearMonth: 202609 }];
    }
    if (sqlText.includes("COALESCE(SUM(sale_qty), 0) AS totalQty") && sqlText.includes("FROM agg_sale_month")) {
      return [{ totalQty: 100 }];
    }
    if (sqlText.includes("COALESCE(SUM(sale_qty), 0) AS totalQty") && sqlText.includes("FROM agg_sale_day")) {
      return [{ totalQty: 180 }];
    }
    if (sqlText.includes("GROUP BY a.store_code")) {
      return [
        {
          branchCode: 101,
          branchName: "Main Store",
          shortName: "MS",
          state: "DL",
          city: "Delhi",
          storeGrade: "A",
          uniqueItems: 50,
          saleQty: 180,
          grossSaleValue: 20000,
          discountValue: 1000,
          netSaleInclCoupon: 18500,
          cogsValue: 12000,
          marginValueInclCoupon: 6500,
        },
      ];
    }
    return [];
  };

  try {
    const res = await getBranchWiseMonthlySaleData({ monthYear: "DEC-2026" });
    assert.equal(res.finYearMonth, 202609);
    assert.equal(res.rows.length, 1);
    assert.equal(res.rows[0].netSaleInclCoupon, 18500);
    assert.equal(res.summaryMetrics.totalNetSale, 18500);

    const branchQuery = executedSql.find((s) => s.includes("GROUP BY a.store_code"));
    assert.ok(branchQuery, "Expected branch-level GROUP BY query");
    assert.ok(branchQuery.includes("SUM(a.net_sale_value) AS netSaleInclCoupon"));
    assert.ok(!branchQuery.includes("net_sale_incl_coupon"));
    assert.ok(branchQuery.includes("FROM agg_sale_day a WITH (NOLOCK)"));
  } finally {
    (prisma as any).$queryRaw = originalQueryRaw;
    summaryCache.clear();
  }
});

test("getDayWiseStoreSaleReport overlays agg_sale_day net_sale_value over stale day_wise_store_sales", async () => {
  const originalQueryRaw = prisma.$queryRaw.bind(prisma);
  const originalDayWiseFindMany = prisma.dayWiseStoreSale.findMany.bind(prisma.dayWiseStoreSale);
  const originalBranchFindMany = prisma.branchMaster.findMany.bind(prisma.branchMaster);
  const originalTargetFindMany = prisma.storeTarget.findMany.bind(prisma.storeTarget);
  const originalTargetFindFirst = prisma.storeTarget.findFirst.bind(prisma.storeTarget);

  (prisma.storeTarget as any).findFirst = async () => null;
  (prisma.dayWiseStoreSale as any).findMany = async (args: any) => {
    if (args?.distinct) {
      return [{ monthYear: "2026-12" }];
    }
    return [
      {
        id: 1,
        srNo: 1,
        storeName: "DELHI STORE",
        region: "NORTH",
        prevYearSale: 0,
        target: 50000,
        totalSale: 1000,
        dailySales: [
          { date: new Date("2026-12-01T00:00:00Z"), saleValue: 1000 },
        ],
      },
    ];
  };
  (prisma.branchMaster as any).findMany = async () => [
    { branchCode: 101, branchName: "DELHI", state: "NORTH" },
    { branchCode: 102, branchName: "NOIDA", state: "NORTH" },
  ];
  (prisma.storeTarget as any).findMany = async () => [
    { branchCode: 101, storeName: "DELHI STORE", target: 50000 },
  ];
  (prisma as any).$queryRaw = async (query: any) => {
    const sqlText = Array.isArray(query?.strings) ? query.strings.join(" ") : String(query);
    if (sqlText.includes("FROM agg_sale_day")) {
      return [
        { storeCode: 101, saleDate: "2026-12-01", daySale: 1234.56 },
        { storeCode: 102, saleDate: "2026-12-01", daySale: 500.25 },
      ];
    }
    return [];
  };

  try {
    const res = await getDayWiseStoreSaleReport({
      startDate: "2026-12-01",
      endDate: "2026-12-01",
    });
    assert.equal(res.data.length, 2);
    const delhi = res.data.find((r: any) => r.storeName === "DELHI STORE");
    const noida = res.data.find((r: any) => r.storeName === "NOIDA");
    assert.ok(delhi);
    assert.equal(delhi.sales["2026-12-01"], 1234.56);
    assert.equal(delhi.totalSale, 1234.56);
    assert.ok(noida);
    assert.equal(noida.sales["2026-12-01"], 500.25);
    assert.equal(noida.totalSale, 500.25);
  } finally {
    (prisma as any).$queryRaw = originalQueryRaw;
    (prisma.dayWiseStoreSale as any).findMany = originalDayWiseFindMany;
    (prisma.branchMaster as any).findMany = originalBranchFindMany;
    (prisma.storeTarget as any).findMany = originalTargetFindMany;
    (prisma.storeTarget as any).findFirst = originalTargetFindFirst;
  }
});

test("getMonthlySaleQtyValueData uses net_sale_value and fresher sale source", async () => {
  const originalQueryRaw = prisma.$queryRaw.bind(prisma);
  summaryCache.clear();
  const executedSql: string[] = [];

  (prisma as any).$queryRaw = async (query: any) => {
    const sqlText = Array.isArray(query?.strings) ? query.strings.join(" ") : String(query);
    executedSql.push(sqlText);
    if (sqlText.includes("SELECT DISTINCT fin_year_month")) {
      return [{ finYearMonth: 202609 }];
    }
    if (sqlText.includes("COALESCE(SUM(sale_qty), 0) AS totalQty") && sqlText.includes("FROM agg_sale_month")) {
      return [{ totalQty: 100 }];
    }
    if (sqlText.includes("COALESCE(SUM(sale_qty), 0) AS totalQty") && sqlText.includes("FROM agg_sale_day")) {
      return [{ totalQty: 220 }];
    }
    if (sqlText.includes("AS totalRecords")) {
      return [
        {
          totalRecords: 1,
          totalQty: 220,
          totalGrossSale: 25000,
          totalDiscount: 1000,
          totalNetSale: 23000,
          totalCogs: 15000,
          totalMargin: 8000,
        },
      ];
    }
    if (sqlText.includes("GROUP BY a.store_code, a.item_code")) {
      return [
        {
          branchCode: 101,
          branchName: "Main Store",
          itemCode: "SKU-1",
          itemName: "Item 1",
          department: "DEPT",
          category: "CAT",
          subCategory: "SUB",
          brand: "BRAND",
          sourcing: "LOCAL",
          status: "ACTIVE",
          saleQty: 220,
          grossSaleValue: 25000,
          discountValue: 1000,
          netSaleInclCoupon: 23000,
          cogsValue: 15000,
          marginValueInclCoupon: 8000,
        },
      ];
    }
    return [];
  };

  try {
    const res = await getMonthlySaleQtyValueData({ monthYear: "DEC-2026" });
    assert.equal(res.finYearMonth, 202609);
    assert.equal(res.rows.length, 1);
    assert.equal(res.rows[0].netSaleInclCoupon, 23000);
    assert.equal(res.summary.totalNetSale, 23000);

    const pagedQuery = executedSql.find((s) => s.includes("GROUP BY a.store_code, a.item_code"));
    assert.ok(pagedQuery);
    assert.ok(pagedQuery.includes("SUM(a.net_sale_value) AS netSaleInclCoupon"));
    assert.ok(!pagedQuery.includes("net_sale_incl_coupon"));
    assert.ok(pagedQuery.includes("FROM agg_sale_day a WITH (NOLOCK)"));
  } finally {
    (prisma as any).$queryRaw = originalQueryRaw;
    summaryCache.clear();
  }
});

test("getSupplierPerformanceData aligns with Monthly DCSI Ason net_sale_value and fresher monthly source", async () => {
  const originalQueryRaw = prisma.$queryRaw.bind(prisma);
  summaryCache.clear();
  const executedSql: string[] = [];

  (prisma as any).$queryRaw = async (query: any) => {
    const sqlText = Array.isArray(query?.strings) ? query.strings.join(" ") : String(query);
    executedSql.push(sqlText);
    if (sqlText.includes("COALESCE(SUM(sale_qty), 0) AS totalQty")) {
      if (sqlText.includes("FROM agg_sale_day")) {
        return [{ totalQty: 150 }];
      }
      return [{ totalQty: 100 }];
    }
    if (sqlText.includes("FROM items WITH (NOLOCK)")) {
      return [
        {
          supplierName: "ACME SUPPLIER",
          importLocal: "IMPORT",
          activeSkuCount: 5,
          inactiveSkuCount: 1,
          otherStatusSkuCount: 0,
          totalSkuCount: 6,
        },
      ];
    }
    if (sqlText.includes("FROM agg_sale_day a WITH (NOLOCK)")) {
      return [
        {
          supplierName: "ACME SUPPLIER",
          importLocal: "IMPORT",
          activeSaleQty: 40,
          inactiveSaleQty: 5,
          otherStatusSaleQty: 0,
          activeSaleValue: 4000,
          inactiveSaleValue: 250,
          otherStatusSaleValue: 0,
        },
      ];
    }
    return [];
  };

  try {
    const res = await getSupplierPerformanceData();
    assert.equal(res.rows.length, 1);
    assert.equal(res.rows[0].supplierName, "ACME SUPPLIER");
    assert.equal(res.rows[0].totalSaleQty, 45);
    assert.equal(res.rows[0].totalSaleValue, 4250);
    assert.equal(res.summary.totalSaleValue, 4250);

    const salesQuery = executedSql.find((s) => s.includes("AS activeSaleValue"));
    assert.ok(salesQuery);
    assert.ok(salesQuery.includes("a.net_sale_value"));
    assert.ok(!salesQuery.includes("net_sale_incl_coupon"));
  } finally {
    (prisma as any).$queryRaw = originalQueryRaw;
    summaryCache.clear();
  }
});
