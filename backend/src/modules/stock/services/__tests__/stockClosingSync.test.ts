import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDate,
  getMonthlyClosingDatesFromAprilToNow,
  buildClosingStockQuery,
  buildClosingStockInsertBatches,
  NON_RETRYABLE_SQL_NUMBERS,
} from "../stock-closing-sync.helpers";

test("formatDate formats local YYYY-MM-DD with zero-padding", () => {
  assert.equal(formatDate(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(formatDate(new Date(2026, 11, 17)), "2026-12-17");
});

test("getMonthlyClosingDatesFromAprilToNow uses month-end for past months and yesterday for current month", () => {
  // Reference date: 2026-12-17 -> yesterday is 2026-12-16
  const refDate = new Date(2026, 11, 17);
  const months = getMonthlyClosingDatesFromAprilToNow("2026-02", "2026-12", refDate);

  assert.equal(months.length, 11);

  // Feb 2026 (non-leap) -> 2026-02-28
  assert.deepEqual(months[0], {
    monthYear: "2026-02",
    reportEndDate: "2026-02-28",
    nextDay: "2026-03-01",
    isCurrentMonth: false,
  });

  // Nov 2026 (30-day month) -> 2026-11-30
  const nov = months.find((m) => m.monthYear === "2026-11");
  assert.deepEqual(nov, {
    monthYear: "2026-11",
    reportEndDate: "2026-11-30",
    nextDay: "2026-12-01",
    isCurrentMonth: false,
  });

  // Dec 2026 (current month) -> yesterday 2026-12-16
  const dec = months[months.length - 1];
  assert.deepEqual(dec, {
    monthYear: "2026-12",
    reportEndDate: "2026-12-16",
    nextDay: "2026-12-17",
    isCurrentMonth: true,
  });
});

test("getMonthlyClosingDatesFromAprilToNow handles leap year February correctly", () => {
  const refDate = new Date(2024, 4, 10); // 2024-05-10
  const months = getMonthlyClosingDatesFromAprilToNow("2024-02", "2024-02", refDate);
  assert.deepEqual(months, [
    {
      monthYear: "2024-02",
      reportEndDate: "2024-02-29",
      nextDay: "2024-03-01",
      isCurrentMonth: false,
    },
  ]);
});

test("buildClosingStockQuery builds valid ALL-items and filtered-items SQL and validates inputs", () => {
  const allItemsSql = buildClosingStockQuery(
    {
      reportEndDate: "2026-12-16",
      nextDay: "2026-12-17",
      branchCodes: [5018],
    },
    "20262027"
  );

  assert.ok(allItemsSql.includes("DECLARE @ReportEndDate date = '2026-12-16';"));
  assert.ok(allItemsSql.includes("DECLARE @NextDay       date = '2026-12-17';"));
  assert.ok(allItemsSql.includes("FROM STK_Dtxn20262027 AS SD WITH (NOLOCK)"));
  assert.ok(allItemsSql.includes("SD.Branch_Code = 5018"));
  assert.ok(allItemsSql.includes("SD.Date_ < @NextDay"));

  const filteredSql = buildClosingStockQuery(
    {
      reportEndDate: "2026-11-30",
      nextDay: "2026-12-01",
      items: [101, 202],
      godowns: [1],
      includeWarehouses: true,
      limit: 50,
    },
    "20262027"
  );

  assert.ok(filteredSql.includes("INSERT INTO @Items VALUES (101),(202);"));
  assert.ok(filteredSql.includes("SD.Branch_Code >= 5000"));
  assert.ok(filteredSql.includes("SD.Godown_Code IN (1)"));
  assert.ok(filteredSql.includes("SELECT TOP 50"));

  assert.throws(
    () =>
      buildClosingStockQuery(
        { reportEndDate: "2026-12-16", nextDay: "2026-12-17" },
        "20262027; DROP TABLE x"
      ),
    /Invalid Logic ERP financial year suffix/
  );

  assert.throws(
    () =>
      buildClosingStockQuery(
        { reportEndDate: "2026-12-16'; --", nextDay: "2026-12-17" },
        "20262027"
      ),
    /Invalid date format/
  );
});

test("buildClosingStockInsertBatches formats daily and monthly closing stock rows safely", () => {
  const sampleRow = {
    Report_End_Date: new Date(2026, 11, 16),
    CS_Qty: 12,
    CS_Val_BCP: 1200,
    CS_Val_SP: 2400,
    User_Code: "SKU'123",
    Item_Det_Code: 999,
    Item_SP: 200,
    Item_BCP: null as unknown as number,
    Godown_Code: 1,
    Godown_Name: "MAIN'GODOWN",
    Branch_Code: 5018,
  };

  const dailyBatches = buildClosingStockInsertBatches({
    table: "closing_stock",
    rows: [sampleRow],
    fallbackBranchCode: 5018,
    defaultReportDate: "2026-12-16",
  });
  assert.equal(dailyBatches.length, 1);
  assert.ok(dailyBatches[0].includes("INSERT INTO closing_stock"));
  assert.ok(dailyBatches[0].includes("'2026-12-16', 5018, 999, 'SKU''123', 1, 'MAIN''GODOWN', 200, NULL, 12, 1200, 2400"));

  const monthlyBatches = buildClosingStockInsertBatches({
    table: "monthly_closing_stock",
    rows: [sampleRow],
    fallbackBranchCode: 5018,
    defaultReportDate: "2026-12-16",
    monthYear: "2026-12",
  });
  assert.equal(monthlyBatches.length, 1);
  assert.ok(monthlyBatches[0].includes("INSERT INTO monthly_closing_stock (month_year,"));
  assert.ok(monthlyBatches[0].includes("('2026-12', '2026-12-16', 5018, 999, 'SKU''123'"));
});

test("NON_RETRYABLE_SQL_NUMBERS includes syntax/constraint errors and excludes timeouts/deadlocks", () => {
  assert.equal(NON_RETRYABLE_SQL_NUMBERS.has(207), true); // invalid column
  assert.equal(NON_RETRYABLE_SQL_NUMBERS.has(2627), true); // unique key violation
  assert.equal(NON_RETRYABLE_SQL_NUMBERS.has(1205), false); // deadlock
});
