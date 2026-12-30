import test from "node:test";
import assert from "node:assert/strict";
import {
  diffDailyWatermarks,
  diffMonthlyWatermarks,
  getFiscalYearStartDate,
} from "../sync-reconcile.service";

test("getFiscalYearStartDate returns April 1 of the Indian fiscal year", () => {
  assert.equal(getFiscalYearStartDate("2026-12-29"), "2026-04-01");
  assert.equal(getFiscalYearStartDate("2026-04-01"), "2026-04-01");
  assert.equal(getFiscalYearStartDate("2026-03-31"), "2025-04-01");
  assert.equal(getFiscalYearStartDate("2026-01-15"), "2025-04-01");
});

test("diffDailyWatermarks detects missing dates, late additions, and edited values while ignoring rounding noise", () => {
  const external = [
    { sale_date: "2026-12-29", sale_qty: 120, net_sale_value: 50000.25 },
    { sale_date: "2026-12-28", sale_qty: 80, net_sale_value: 30000.0 },
    { sale_date: "2026-12-27", sale_qty: 50, net_sale_value: 15000.0 },
  ];
  const internal = [
    // Late data arrived after 4am sync
    { sale_date: "2026-12-29", sale_qty: 100, net_sale_value: 42000.0 },
    // Matches within floating-point rounding tolerance
    { sale_date: "2026-12-28", sale_qty: 80.01, net_sale_value: 30000.4 },
    // 2026-12-27 is missing internally
  ];

  const mismatched = diffDailyWatermarks(external, internal);
  assert.deepEqual(mismatched, ["2026-12-29", "2026-12-27"]);
});

test("diffMonthlyWatermarks detects mismatched months and ignores matching months", () => {
  const external = [
    { fin_year_month: 202608, sale_qty: 1000, net_sale_value: 450000 },
    { fin_year_month: 202609, sale_qty: 550, net_sale_value: 220500 },
  ];
  const internal = [
    { fin_year_month: 202608, sale_qty: 1000, net_sale_value: 450000.3 },
    { fin_year_month: 202609, sale_qty: 520, net_sale_value: 210000 },
  ];

  const mismatched = diffMonthlyWatermarks(external, internal);
  assert.deepEqual(mismatched, [202609]);
});
