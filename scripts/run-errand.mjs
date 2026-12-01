#!/usr/bin/env node
/**
 * Run one errand end-to-end. Designed for GitHub Actions (phone-friendly: trigger
 * from the Actions tab) or any machine with Node 22 + secrets.
 *
 * Usage:
 *   node scripts/run-errand.mjs "Search X for recent posts about celo agents"
 */
import { runErrand } from "../src/agent.mjs";
import { connectVault, closeVault } from "../src/vault.mjs";
import { makeJevClient } from "../src/decisions.mjs";
import { SPEND } from "../src/config.mjs";

const task = process.argv.slice(2).join(" ").trim();
if (!task) {
  console.error('Usage: node scripts/run-errand.mjs "<task description>"');
  process.exit(2);
}

const ledgerPath = process.env.LEDGER_PATH ?? new URL("../receipts/ledger.jsonl", import.meta.url).pathname;
const jevClient = makeJevClient();
console.log(`Jev:      ${jevClient ? "enabled (TYPESAFE_API_KEY set)" : "fallback plan (no key)"}`);
console.log(`Ledger:   ${ledgerPath}`);
console.log(`Caps:     $${SPEND.maxPerPaymentUsd}/payment, $${SPEND.dailyCapUsd}/day`);
console.log(`Task:     ${task}`);

let vaultClient = null;
if (process.env.AGENTVAULT_API_KEY && process.env.VAULT_SITE_URL) {
  try {
    console.log("Vault:    connecting to local Agent Vault MCP...");
    vaultClient = await connectVault();
    console.log("Vault:    connected");
  } catch (err) {
    console.warn(`Vault:    unavailable (${err?.message ?? err}); sign_in steps will be skipped`);
  }
} else {
  console.log("Vault:    not configured (AGENTVAULT_API_KEY / VAULT_SITE_URL); sign_in will be skipped");
}

try {
  const result = await runErrand({
    task,
    ledgerPath,
    privateKey: process.env.AGENT_PRIVATE_KEY,
    jevClient,
    vaultClient,
    siteUrl: process.env.VAULT_SITE_URL,
  });
  console.log("\n=== Errand complete ===");
  console.log(JSON.stringify(result, null, 2));
  // Machine-readable summary for GitHub Actions step summary
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## Errand result\n\n- **Task:** ${task}\n- **Spent:** $${result.spentUsd.toFixed(4)} today\n- **Steps:** ${result.steps}\n- **Done:** ${result.done.join(", ") || "—"}\n\n${result.notes.map((n) => `- ${n}`).join("\n")}\n`,
    );
  }
  process.exit(0);
} catch (err) {
  console.error("Errand failed:", err);
  process.exit(1);
} finally {
  if (vaultClient) await closeVault(vaultClient);
}
