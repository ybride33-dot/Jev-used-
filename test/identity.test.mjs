import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRegistrationFile, registrationDataUri, encodeRegisterCall } from "../src/identity.mjs";
import { attributionCodes, IDENTITY_REGISTRY } from "../src/config.mjs";

test("registration file has mandatory spec fields", () => {
  const f = buildRegistrationFile({
    name: "Test Agent",
    description: "desc",
    endpoint: "https://example.com",
  });
  assert.equal(f.type, "https://eips.ethereum.org/EIPS/eip-8004#registration-v1");
  assert.equal(f.name, "Test Agent");
  assert.ok(Array.isArray(f.services) && f.services.length >= 1);
  assert.equal(f.x402Support, true);
});

test("data URI roundtrips to the same JSON", () => {
  const f = buildRegistrationFile({ name: "A", description: "B", endpoint: "https://x.example" });
  const uri = registrationDataUri(f);
  assert.ok(uri.startsWith("data:application/json;base64,"));
  const decoded = JSON.parse(Buffer.from(uri.split(",")[1], "base64").toString("utf8"));
  assert.deepEqual(decoded, f);
});

test("codeFromRepo for this repo is stable and 12 hex chars", () => {
  const [repoCode] = attributionCodes({ repo: "ybride33-dot/Jev-used-", extra: "" });
  assert.match(repoCode, /^celo_[0-9a-f]{12}$/);
  // Known value computed from sha256("ybride33-dot/jev-used-") first 12 hex
  assert.equal(repoCode, "celo_caa1590c8a1e");
});

test("extra codes are merged without duplicates", () => {
  const codes = attributionCodes({ repo: "ybride33-dot/Jev-used-", extra: "celo_caa1590c8a1e,celo_deadbeef0000" });
  assert.deepEqual(codes, ["celo_caa1590c8a1e", "celo_deadbeef0000"]);
});

test("encodeRegisterCall appends attribution suffix and targets the registry", () => {
  const uri = registrationDataUri(buildRegistrationFile({ name: "A", description: "B", endpoint: "https://e.x" }));
  const { to, data, codes } = encodeRegisterCall(uri, ["celo_caa1590c8a1e"]);
  assert.equal(to, IDENTITY_REGISTRY);
  assert.ok(data.startsWith("0x"));
  assert.ok(data.length % 2 === 0, "hex must be even length");
  // register(string) selector = keccak("register(string)")[0:4]
  assert.equal(data.slice(0, 10), "0xf2c298be");
  assert.ok(codes.length >= 1);
  // suffix is strictly longer than bare calldata (schema byte + codes appended)
  assert.ok(data.length > 10 + 64 * 2 + 2);
});

test("encodeRegisterCall requires at least one code", () => {
  assert.throws(() => encodeRegisterCall("data:application/json;base64,e30=", []), /attribution code/);
});
