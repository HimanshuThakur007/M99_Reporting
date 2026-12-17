import test from "node:test";
import assert from "node:assert/strict";
import {
  isBeforeSchedulerStartHour,
  getNextCycleDelayMs,
} from "../scheduler.service";

test("isBeforeSchedulerStartHour gates syncs before 05:00 AM local time", () => {
  assert.equal(isBeforeSchedulerStartHour(new Date(2026, 11, 17, 0, 0, 0)), true);
  assert.equal(isBeforeSchedulerStartHour(new Date(2026, 11, 17, 4, 59, 59)), true);
  assert.equal(isBeforeSchedulerStartHour(new Date(2026, 11, 17, 5, 0, 0)), false);
  assert.equal(isBeforeSchedulerStartHour(new Date(2026, 11, 17, 14, 20, 0)), false);
});

test("getNextCycleDelayMs caps delay until 05:00 AM when close to start hour", () => {
  const twoMinsBefore = new Date(2026, 11, 17, 4, 58, 0);
  assert.equal(getNextCycleDelayMs(twoMinsBefore), 2 * 60 * 1000);

  const afterFiveAm = new Date(2026, 11, 17, 6, 0, 0);
  assert.equal(getNextCycleDelayMs(afterFiveAm), 5 * 60 * 1000);
});
