import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runErrand, extractTopic } from "../src/agent.mjs";
import { readReceipts } from "../src/ledger.mjs";
import { ACTIONS } from "../src/decisions.mjs";

function ledger() {
  return join(mkdtempSync(join(tmpdir(), "errand-")), "l.jsonl");
}

test("extractTopic pulls quoted/after-about phrases", () => {
  assert.equal(extractTopic('Search X for posts about "celo agents"'), "celo agents");
  assert.equal(extractTopic("find recent posts about celo hackathon rules"), "celo hackathon rules");
});

test("errand without key or vault completes with skips, no crash", async () => {
  const p = ledger();
  const result = await runErrand({ task: "Search X for posts about celo", ledgerPath: p, maxSteps: 6 });
  assert.ok(!result.done.includes(ACTIONS.SEARCH_X));
  assert.equal(result.status, "incomplete");
  assert.ok(result.outcomes.some((o) => o.action === ACTIONS.SEARCH_X && o.status === "skipped"));
  assert.ok(result.notes.some((n) => n.includes("no AGENT_PRIVATE_KEY")));
  assert.equal(result.spentUsd, 0);
  assert.equal(readReceipts(p).length, 0); // nothing recorded when nothing spent
});

test("errand never invokes a supplied vault client while sign-in is disabled", async () => {
  const p = ledger();
  let calls = 0;
  const vaultClient = {callTool: () => { calls++; throw new Error("must not call"); }};
  const result = await runErrand({
    task: "Sign into my site then search X for celo", ledgerPath: p,
    vaultClient, siteUrl: "https://example.com/login", maxSteps: 6,
  });
  assert.equal(calls, 0);
  assert.ok(result.outcomes.some(o => o.action === ACTIONS.SIGN_IN && o.status === "skipped"));
  assert.equal(readReceipts(p).length, 0);
});

test("agent refuses paid execution with a key even when the ledger is empty", async () => {
  const p = ledger();
  await assert.rejects(
    () => runErrand({ task: "Search X for celo", ledgerPath: p, privateKey: "0x" + "11".repeat(32) }),
    /Paid requests are disabled/,
  );
  assert.equal(readReceipts(p).length, 0);
});

test("empty task throws", async () => {
  await assert.rejects(() => runErrand({ task: "  ", ledgerPath: ledger() }), /task is required/);
});
