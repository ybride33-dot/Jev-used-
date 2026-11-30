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

test("allowlisted host passes the guard (policy check does not fire)", async () => {
  const f = makePayingFetch({ privateKey: TEST_KEY });
  // The guard must NOT reject allowlisted hosts. The wrapped fetch may then
  // succeed or fail for network/x402 reasons — either is fine; we only assert
  // the policy error never appears. (Real network I/O is not asserted so CI
  // and offline sandboxes both pass.)
  try {
    await f("https://gateway.usebuy.ai/v1/catalog", { method: "GET" });
  } catch (err) {
    assert.ok(
      !/non-allowlisted host/.test(err.message),
      `policy guard must not fire for allowlisted host, got: ${err.message}`,
    );
  }
});
