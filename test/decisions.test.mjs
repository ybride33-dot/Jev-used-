import { test } from "node:test";
import assert from "node:assert/strict";
import { ACTIONS, availableActions, decideNext } from "../src/decisions.mjs";

const base = { task: "Search X for celo agents", done: [], spentUsd: 0, maxSteps: 6, step: 1 };

test("fresh state offers search first", () => {
  const a = availableActions(base);
  assert.ok(a.includes(ACTIONS.SEARCH_X));
  assert.ok(!a.includes(ACTIONS.SIGN_IN)); // sign_in only after first step (needs site context)
});

test("fallback plan picks search_x when not done", async () => {
  const d = await decideNext(base, null);
  assert.equal(d.action, ACTIONS.SEARCH_X);
  assert.equal(d.source, "fallback");
});

test("search-only task reports without an unrelated login", async () => {
  const d = await decideNext({ ...base, done: [ACTIONS.SEARCH_X], step: 2 }, null);
  assert.equal(d.action, ACTIONS.REPORT);
});

test("last step forces DONE", async () => {
  const d = await decideNext({ ...base, step: 5 }, null);
  assert.equal(d.action, ACTIONS.DONE);
});

test("all done -> DONE", async () => {
  const d = await decideNext(
    { ...base, done: [ACTIONS.SEARCH_X, ACTIONS.SIGN_IN, ACTIONS.REPORT], step: 4 },
    null,
  );
  assert.equal(d.action, ACTIONS.DONE);
});

test("jev client is used when provided", async () => {
  const fake = {
    systemOne: async () => ({
      answers: { next: { choice: ACTIONS.SIGN_IN, reasoning: "task names a site" } },
    }),
  };
  // Make SIGN_IN available
  const state = { ...base, task: "Log in then search X", done: [ACTIONS.SEARCH_X], step: 2 };
  const d = await decideNext(state, fake);
  assert.equal(d.action, ACTIONS.SIGN_IN);
  assert.equal(d.source, "jev");
});

test("jev returning an unavailable action falls back", async () => {
  const fake = {
    systemOne: async () => ({ answers: { next: { choice: "hallucinated_action" } } }),
  };
  const d = await decideNext(base, fake);
  assert.equal(d.source, "fallback");
  assert.equal(d.action, ACTIONS.SEARCH_X);
});

test("jev throwing falls back without crashing", async () => {
  const fake = { systemOne: async () => { throw new Error("quota"); } };
  const d = await decideNext(base, fake);
  assert.equal(d.source, "fallback");
});

test("login is ordered before search when explicitly requested", async () => {
  const result = await decideNext({ ...base, task: "Log in then search X", done: [] });
  assert.equal(result.action, ACTIONS.SIGN_IN);
});
