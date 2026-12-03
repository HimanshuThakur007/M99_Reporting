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
import {
  createAsyncMutex,
  isRetryableDbError,
  withDbRetry,
  buildSqlInsertBatches,
  toFiniteNumber,
  escapeSqlLiteral,
} from "../syncDbHelpers";
import { isTransientExternalConnectionError } from "../../database/external/client";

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

test("createAsyncMutex serializes concurrent executions", async () => {
  const mutex = createAsyncMutex();
  let active = 0;
  let maxActive = 0;
  const order: number[] = [];

  await Promise.all(
    [1, 2, 3, 4].map((id) =>
      mutex.runExclusive(async () => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 15));
        order.push(id);
        active--;
      })
    )
  );

  assert.equal(maxActive, 1);
  assert.deepEqual(order, [1, 2, 3, 4]);
});

test("withDbRetry retries deadlock errors and fails immediately on non-retryable errors", async () => {
  assert.equal(
    isRetryableDbError({
      code: "EREQUEST",
      message: "Transaction (Process ID 59) was deadlocked on lock resources with another process and has been chosen as the deadlock victim. Rerun the transaction.",
    }),
    true
  );
  assert.equal(isRetryableDbError({ number: 1205, message: "Deadlock" }), true);
  assert.equal(isRetryableDbError({ message: "Violation of UNIQUE KEY constraint" }), false);

  let deadlockAttempts = 0;
  const res = await withDbRetry(
    async () => {
      deadlockAttempts++;
      if (deadlockAttempts < 3) {
        throw {
          code: "EREQUEST",
          message: "Transaction was deadlocked on lock resources. Rerun the transaction.",
        };
      }
      return "ok";
    },
    "test-deadlock",
    { maxAttempts: 4, baseDelayMs: 50 }
  );
  assert.equal(res, "ok");
  assert.equal(deadlockAttempts, 3);

  let syntaxAttempts = 0;
  await assert.rejects(
    () =>
      withDbRetry(
        async () => {
          syntaxAttempts++;
          throw new Error("Invalid column name 'foo'");
        },
        "test-non-retryable",
        { maxAttempts: 4, baseDelayMs: 50 }
      ),
    /Invalid column name/
  );
  assert.equal(syntaxAttempts, 1);
});

test("buildSqlInsertBatches respects 1000-row cap and groups statements per round-trip", () => {
  const rows = Array.from({ length: 2500 }, (_, i) => ({ id: i + 1, name: `O'${i}` }));
  const batches = buildSqlInsertBatches({
    table: "t",
    columns: ["id", "name"],
    rows,
    chunkSize: 1500, // should clamp to 1000
    statementsPerBatch: 2,
    formatRow: (r) => `(${toFiniteNumber(r.id)}, '${escapeSqlLiteral(r.name)}')`,
  });

  // 2500 rows -> 3 INSERT statements (1000, 1000, 500) -> 2 round-trip batches (2 + 1)
  assert.equal(batches.length, 2);
  assert.equal((batches[0].match(/INSERT INTO t/g) || []).length, 2);
  assert.equal((batches[1].match(/INSERT INTO t/g) || []).length, 1);
  assert.ok(batches[0].includes("'O''0'"));
  assert.equal(toFiniteNumber(Infinity, 0), 0);
  assert.equal(toFiniteNumber("42.5"), 42.5);
});

test("isTransientExternalConnectionError detects ECONNRESET and ignores SQL syntax errors", () => {
  assert.equal(
    isTransientExternalConnectionError({ code: "ECONNRESET", message: "read ECONNRESET" }),
    true
  );
  assert.equal(
    isTransientExternalConnectionError({ name: "ConnectionError", message: "Connection is closed." }),
    true
  );
  assert.equal(
    isTransientExternalConnectionError({ code: "EREQUEST", message: "Invalid object name 'SL_Head'" }),
    false
  );
});
