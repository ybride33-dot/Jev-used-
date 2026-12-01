#!/usr/bin/env node
/**
 * Retry the USD₮ faucet until it has enough balance to cover a claim,
 * or until timeout. The faucet balance was 0.0052 USD₮ vs 0.10 needed.
 * Owner may refill; this polls and claims the moment it can.
 */
const BACKEND = "https://faucetdrops-backend.onrender.com";
const SLUG = "celo-agentic-hackathons-usdt-c654";
const FAUCET = "0x38e18a785b818ecf8e0e80aa3b4df1f546c2c654";
const CODE = "QXO4ND";
const CHAIN = 42220;
const ADDRESS = process.env.CLAIM_ADDRESS ?? "0x16461E348972F50A49C5461C17F802e87C35F302";
const MAX_MINUTES = Number(process.env.WAIT_MINUTES ?? 8);
const DEADLINE = Date.now() + MAX_MINUTES * 60_000;

function log(msg) {
  console.log(msg);
  if (process.env.GITHUB_STEP_SUMMARY) {
    import("node:fs").then(({ appendFileSync }) => appendFileSync(process.env.GITHUB_STEP_SUMMARY, msg + "\n"));
  }
}

async function status() {
  const res = await fetch(`${BACKEND}/api/faucet/slug/${SLUG}`);
  return res.json();
}

async function claim() {
  const res = await fetch(`${BACKEND}/claim`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      userAddress: ADDRESS,
      faucetAddress: FAUCET,
      secretCode: CODE,
      chainId: CHAIN,
      shouldWhitelist: true,
    }),
  });
  const text = await res.text();
  return { status: res.status, text };
}

log(`## USD₮ faucet retry (up to ${MAX_MINUTES} min)`);
let attempt = 0;
while (Date.now() < DEADLINE) {
  attempt += 1;
  const st = await status();
  const bal = Number(st.balance);
  const need = Number(st.claim_amount);
  log(`- attempt ${attempt}: balance=${bal} need=${need} active=${st.is_claim_active}`);
  if (st.is_claim_active && !st.is_paused && bal >= need) {
    const r = await claim();
    log(`- claim HTTP ${r.status}: ${r.text.slice(0, 500)}`);
    if (r.status < 400) {
      log("✅ USD₮ claimed!");
      process.exit(0);
    }
    // AlreadyClaimed also counts as success
    if (r.text.includes("AlreadyClaimed") || r.text.includes("0x646cf558")) {
      log("✅ Already claimed earlier");
      process.exit(0);
    }
  }
  await new Promise((r) => setTimeout(r, 20_000));
}
log("❌ Faucet still empty after waiting — needs refill by owner, or swap CELO for USDT.");
process.exit(1);
