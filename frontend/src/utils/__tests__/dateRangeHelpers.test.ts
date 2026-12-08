/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import {
  clampDateRange,
  getDefaultDatesForMonth,
  getDefaultLast3MonthsRange,
} from "../dateRangeHelpers.ts";

test("getDefaultDatesForMonth handles Diwali 46-day special case", () => {
  const octText = getDefaultDatesForMonth("OCT-2026");
  assert.equal(octText.startDate, "2026-10-01");
  assert.equal(octText.endDate, "2026-11-15");
  assert.equal(octText.finYear, "20262027");

  const octDash = getDefaultDatesForMonth("2026-10");
  assert.equal(octDash.startDate, "2026-10-01");
  assert.equal(octDash.endDate, "2026-11-15");

  const custom46 = getDefaultDatesForMonth("SEP-2025", 46);
  assert.equal(custom46.startDate, "2025-09-01");
  assert.equal(custom46.endDate, "2025-10-16");
});

test("getDefaultDatesForMonth handles standard 1-month periods", () => {
  const sep = getDefaultDatesForMonth("SEP-2026");
  assert.equal(sep.startDate, "2026-09-01");
  assert.equal(sep.endDate, "2026-09-30");
  assert.equal(sep.finYear, "20262027");

  const feb = getDefaultDatesForMonth("2026-02");
  assert.equal(feb.startDate, "2026-02-01");
  assert.equal(feb.endDate, "2026-02-28");
  assert.equal(feb.finYear, "20252026");
});

test("clampDateRange enforces maxRangeDays inclusive limit", () => {
  const from = new Date(2026, 7, 1); // 2026-08-01
  const within = new Date(2026, 9, 15); // 2026-10-15 (76 days)
  assert.equal(clampDateRange(from, within, 90).getTime(), within.getTime());

  const over = new Date(2026, 11, 1); // 2026-12-01 (>90 days)
  const clamped = clampDateRange(from, over, 90);
  assert.equal(clamped.getFullYear(), 2026);
  assert.equal(clamped.getMonth(), 9); // October
  assert.equal(clamped.getDate(), 29); // Aug 1 + 89 days = Oct 29 (90 days inclusive)
});

test("getDefaultLast3MonthsRange returns 1st of month-2 through today", () => {
  const { startDate, endDate } = getDefaultLast3MonthsRange();
  assert.match(startDate, /^\d{4}-\d{2}-01$/);
  assert.match(endDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(startDate <= endDate);
});
