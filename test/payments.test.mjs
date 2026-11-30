import { test } from "node:test";
import assert from "node:assert/strict";
import { makePayingFetch } from "../src/payments.mjs";

// A throwaway key purely for constructing the wrapper (no network in these tests).
const TEST_KEY = "0x" + "11".repeat(32);

test("makePayingFetch requires a key", () => {
  assert.throws(() => makePayingFetch({}), /privateKey/);
});

test("guard refuses non-allowlisted hosts before any I/O", async () => {
  const f = makePayingFetch({ privateKey: TEST_KEY });
  await assert.rejects(
    () => f("https://evil.example.com/steal", { method: "GET" }),
    /non-allowlisted host/,
  );
});

test("allowlisted host passes the guard (then fails on network, not policy)", async () => {
  const f = makePayingFetch({ privateKey: TEST_KEY });
  // gateway.usebuy.ai is allowlisted; sandbox has no route, so we expect a
  // network-level failure — NOT the policy error.
  await assert.rejects(
    () => f("https://gateway.usebuy.ai/v1/catalog", { method: "GET" }),
    (err) => !/non-allowlisted host/.test(err.message),
  );
});
