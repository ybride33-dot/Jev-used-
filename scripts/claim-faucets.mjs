#!/usr/bin/env node
/**
 * Claim both hackathon faucets via the FaucetDrops backend API.
 * No wallet app, no signature — the backend transfers to userAddress.
 *
 * POST https://faucetdrops-backend.onrender.com/claim
 * body: { userAddress, faucetAddress, secretCode, chainId }
 */
const BACKEND = "https://faucetdrops-backend.onrender.com";
const CHAIN_ID = 42220;

const FAUCETS = [
  {
    name: "CELO",
    slug: "celo-agentic-hackathons-celo-3585",
    faucetAddress: "0xe0a88d9408460c097bfc4552b1a4a4055ed23585",
    secretCode: "PM2M4C",
  },
  {
    name: "USD₮",
    slug: "celo-agentic-hackathons-usdt-c654",
    faucetAddress: "0x38e18a785b818ecf8e0e80aa3b4df1f546c2c654",
    secretCode: "QXO4ND",
  },
];

const userAddress = process.env.CLAIM_ADDRESS ?? "0x16461E348972F50A49C5461C17F802e87C35F302";

async function claim(f) {
  const url = `${BACKEND}/claim`;
  const body = {
    userAddress,
    faucetAddress: f.faucetAddress,
    secretCode: f.secretCode,
    chainId: CHAIN_ID,
    shouldWhitelist: true,
  };
  console.log(`\n=== Claim ${f.name} (${f.slug}) ===`);
  console.log(`POST ${url}`);
  console.log(JSON.stringify(body));
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  console.log(`HTTP ${res.status}`);
  console.log(text.slice(0, 2000));
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { name: f.name, status: res.status, json, text };
}

async function statusOf(f) {
  const res = await fetch(`${BACKEND}/api/faucet/slug/${f.slug}`);
  return res.json();
}

const results = [];
for (const f of FAUCETS) {
  try {
    const st = await statusOf(f);
    console.log(`\n[${f.name}] faucet balance=${st.balance} claim_amount=${st.claim_amount} active=${st.is_claim_active} paused=${st.is_paused}`);
    if (!st.is_claim_active || st.is_paused) {
      results.push({ name: f.name, skipped: "not active" });
      continue;
    }
    results.push(await claim(f));
  } catch (err) {
    console.error(`[${f.name}] error:`, err?.message ?? err);
    results.push({ name: f.name, error: String(err?.message ?? err) });
  }
}

console.log("\n=== Summary ===");
console.log(JSON.stringify(results, null, 2));

if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import("node:fs");
  let md = "## Faucet claim results\n\n";
  for (const r of results) {
    const ok = !r.error && r.status && r.status < 400;
    md += `- **${r.name}**: ${ok ? "✅" : "❌"} HTTP ${r.status ?? "-"} — \`${(r.text ?? r.error ?? r.skipped ?? "").slice(0, 400)}\`\n`;
  }
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
}

const failed = results.some((r) => r.error || (r.status && r.status >= 400));
process.exit(failed ? 1 : 0);
