import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendReceipt, readReceipts, spentOnDay, withinDailyCap, dayKey } from "../src/ledger.mjs";

function freshLedger() {
  return join(mkdtempSync(join(tmpdir(), "ledger-")), "l.jsonl");
}

test("dayKey is UTC yyyy-mm-dd", () => {
  assert.equal(dayKey(new Date("2026-12-07T08:59:59Z")), "2026-12-07");
  assert.equal(dayKey(new Date("2026-12-07T09:00:00Z")), "2026-12-07");
});

test("append + read roundtrip", () => {
  const p = freshLedger();
  appendReceipt(p, { ts: new Date().toISOString(), action: "search_x", usd: 0.001 });
  appendReceipt(p, { ts: new Date().toISOString(), action: "sign_in", usd: 0 });
  const rs = readReceipts(p);
  assert.equal(rs.length, 2);
  assert.equal(rs[0].action, "search_x");
});

test("spentOnDay sums only today's receipts", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const receipts = [
    { ts: "2026-12-01T10:00:00Z", usd: 0.01 },
    { ts: "2026-12-01T11:00:00Z", usd: 0.02 },
    { ts: "2026-11-30T23:00:00Z", usd: 5 },
  ];
  assert.equal(spentOnDay(receipts, now), 0.03);
});

test("withinDailyCap refuses when cap would be exceeded", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const receipts = [{ ts: "2026-12-01T10:00:00Z", usd: 0.09 }];
  assert.equal(withinDailyCap(receipts, 0.01, 0.1, now), true); // exactly at cap
  assert.equal(withinDailyCap(receipts, 0.011, 0.1, now), false); // one cent over
  assert.equal(withinDailyCap(receipts, 0, 0.1, now), true);
});

test("empty ledger allows spending", () => {
  assert.equal(withinDailyCap([], 0.1, 0.1, new Date()), true);
  assert.equal(withinDailyCap([], 0.1001, 0.1, new Date()), false);
});
