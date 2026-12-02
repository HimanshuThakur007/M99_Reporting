import test from "node:test";
import assert from "node:assert/strict";
import {
  escapeSql,
  sanitizeDateStr,
  parseArrayParam,
  buildIntInClause,
  buildStringInClause,
  OUTLIER_GUARD_SQL,
} from "../sqlHelpers";
import { summaryCache } from "../cache";

test("sqlHelpers sanitize and build safe IN clauses", () => {
  assert.equal(escapeSql("O'Reilly"), "O''Reilly");
  assert.equal(sanitizeDateStr("2026-11-25"), "2026-11-25");
  assert.equal(sanitizeDateStr("2026-11-25'; DROP TABLE x"), null);

  assert.deepEqual(parseArrayParam("1, 2, ALL, "), ["1", "2"]);
  assert.equal(buildIntInClause("a.store_code", "1, 2, abc, -5"), "a.store_code IN (1,2)");
  assert.equal(buildIntInClause("a.store_code", "7"), "a.store_code = 7");
  assert.equal(buildStringInClause("i.department", "HOME, MEN'S"), "i.department IN ('HOME','MEN''S')");
  assert.ok(OUTLIER_GUARD_SQL.includes("100000000"));
});

test("summaryCache stores, expires, and clears entries", async () => {
  summaryCache.clear();
  summaryCache.set("k1", { ok: true }, 50);
  assert.deepEqual(summaryCache.get("k1"), { ok: true });

  await new Promise((r) => setTimeout(r, 70));
  assert.equal(summaryCache.get("k1"), null);

  summaryCache.set("k2", { n: 42 }, 60_000);
  summaryCache.clear();
  assert.equal(summaryCache.get("k2"), null);
});
