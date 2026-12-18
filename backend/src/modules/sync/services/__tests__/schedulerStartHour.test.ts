import test from "node:test";
import assert from "node:assert/strict";
import {
  isBeforeSchedulerStartHour,
  getNextCycleDelayMs,
} from "../scheduler.service";

test("isBeforeSchedulerStartHour gates syncs before 04:00 AM IST regardless of server timezone", () => {
  assert.equal(isBeforeSchedulerStartHour(new Date("2026-12-18T00:00:00+05:30")), true);
  assert.equal(isBeforeSchedulerStartHour(new Date("2026-12-18T03:59:59+05:30")), true);
  assert.equal(isBeforeSchedulerStartHour(new Date("2026-12-18T04:00:00+05:30")), false);
  // 22:30 UTC is 04:00 AM IST the next day
  assert.equal(isBeforeSchedulerStartHour(new Date("2026-12-17T22:30:00Z")), false);
  assert.equal(isBeforeSchedulerStartHour(new Date("2026-12-18T10:24:00+05:30")), false);
});

test("getNextCycleDelayMs caps delay until 04:00 AM IST and retries every 5 min after", () => {
  const twoMinsBefore = new Date("2026-12-18T03:58:00+05:30");
  assert.equal(getNextCycleDelayMs(twoMinsBefore), 2 * 60 * 1000);

  const thirtyMinsBefore = new Date("2026-12-18T03:30:00+05:30");
  assert.equal(getNextCycleDelayMs(thirtyMinsBefore), 5 * 60 * 1000);

  const afterFourAm = new Date("2026-12-18T04:05:00+05:30");
  assert.equal(getNextCycleDelayMs(afterFourAm), 5 * 60 * 1000);
});
