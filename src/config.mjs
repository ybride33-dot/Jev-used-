/** Central configuration: chain, contracts, spend rules, allowlists. */
export const CHAIN_ID = 42220;
export const RPC_URL = process.env.CELO_RPC_URL ?? "https://forno.celo.org";

/** ERC-8004 Identity Registry on Celo mainnet (docs.celo.org/build/agents/8004). */
export const IDENTITY_REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432";

/** Celo mainnet USDC (x402.celo.org token table). */
export const USDC = "0xcebA9300f2b948710d2653dD7B07f33A8B32118C";

/**
 * Spending rules the agent cannot break.
 * - maxPerPaymentUsd: enforced by x402 spendControls BEFORE any signature.
 * - dailyCapUsd: enforced by our ledger on top of x402's own caps.
 * - allowedHosts: fetch allowlist; the paying fetch refuses anything else.
 */
export const SPEND = {
  maxPerPaymentUsd: Number(process.env.MAX_PER_PAYMENT_USD ?? 0.05),
  dailyCapUsd: Number(process.env.DAILY_CAP_USD ?? 0.1),
  allowedHosts: (process.env.ALLOWED_HOSTS ?? "gateway.usebuy.ai")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean),
};

/** ERC-8021 attribution codes appended to every counted transaction. */
export function attributionCodes({ repo = "ybride33-dot/Jev-used-", extra = process.env.ATTRIBUTION_CODES } = {}) {
  const codes = [];
  if (repo) codes.push(codeFromRepoLocal(repo));
  for (const c of String(extra ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
    if (!codes.includes(c)) codes.push(c);
  }
  return codes;
}

// Imported lazily so unit tests can stub it; real dep is @celo/attribution-tags.
import { codeFromRepo as codeFromRepoLocal } from "@celo/attribution-tags";

export function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var ${name}`);
  return v;
}
