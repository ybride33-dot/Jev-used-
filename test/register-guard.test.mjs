import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/register-agent.mjs", import.meta.url));

test("existing agent prevents direct registration, even with --force and a key configured", () => {
  for (const args of [[], ["--force"]]) {
    const result = spawnSync(process.execPath, [script, ...args], {
      encoding: "utf8",
      env: { ...process.env, AGENT_PRIVATE_KEY: "never-read-or-print-this" },
      timeout: 5000,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /agent #10197 already exists/);
    assert.match(result.stderr, /No transaction was sent/);
    assert.doesNotMatch(result.stdout + result.stderr, /never-read-or-print-this/);
  }
});
