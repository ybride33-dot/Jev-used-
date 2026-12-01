import { test } from "node:test";
import assert from "node:assert/strict";
import { makePayingFetch } from "../src/payments.mjs";

test("makePayingFetch requires a key", () => {
  assert.throws(() => makePayingFetch({}), /privateKey/);
});

test("paid requests fail closed even with a key and custom spending settings", () => {
  assert.throws(
    () => makePayingFetch({ privateKey: "0x" + "11".repeat(32), maxAmountPerPayment: 100 }),
    /Paid requests are disabled/,
  );
});
