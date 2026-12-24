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
