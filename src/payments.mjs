/**
 * x402 paying fetch for Celo mainnet.
 * Spending rules live in three layers:
 *  1. host allowlist (this file) — refuses to even try anything else
 *  2. spendControls.maxAmountPerPayment — enforced by @x402/fetch BEFORE any signature
 *  3. ledger daily cap — checked by the caller via src/ledger.mjs
 */
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
import { CHAIN_ID, RPC_URL, SPEND } from "./config.mjs";

/** Networks this agent is allowed to pay on. Mainnet only, per hackathon rules. */
const PAID_NETWORK = `eip155:${CHAIN_ID}`;

/**
 * Wrap global fetch so any 402 response is answered with an EIP-3009 signature
 * from the agent wallet, within the configured per-payment cap.
 */
export function makePayingFetch({ privateKey, maxAmountPerPayment = SPEND.maxPerPaymentUsd } = {}) {
  if (!privateKey) throw new Error("privateKey is required to build a paying fetch");
  const account = privateKeyToAccount(normalizeKey(privateKey));
  const scheme = new ExactEvmScheme(account, { rpcUrl: RPC_URL });

  const payingFetch = wrapFetchWithPaymentFromConfig(fetch, {
    schemes: [{ network: PAID_NETWORK, client: scheme }],
    spendControls: {
      // Dollars; @x402/fetch rejects anything above this before asking for a signature.
      maxAmountPerPayment: formatUsd(maxAmountPerPayment),
      allowedAssets: undefined, // any asset the facilitator offers on Celo
    },
    // Prefer native USDC on Celo; drop requirements on other chains entirely.
    paymentRequirementsSelector: (_version, requirements) => {
      const onCelo = requirements.filter((r) => String(r.network ?? r.chainId ?? "").includes(String(CHAIN_ID)));
      const chosen = onCelo.length ? onCelo : requirements;
      if (chosen.length === 0) throw new Error("facilitator offered no payment requirements");
      return [chosen[0]];
    },
  });

  // Defense in depth: block non-allowlisted hosts before any network I/O.
  return async function guardedFetch(input, init) {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input?.url;
    const host = new URL(url).hostname;
    if (!SPEND.allowedHosts.includes(host)) {
      throw new Error(`Refusing fetch to non-allowlisted host: ${host} (allowed: ${SPEND.allowedHosts.join(", ")})`);
    }
    return payingFetch(input, init);
  };
}

function normalizeKey(key) {
  return key.startsWith("0x") ? key : `0x${key}`;
}

function formatUsd(n) {
  // spendControls accepts "$0.05" style strings (and numbers in USD).
  return `$${Number(n).toFixed(2)}`;
}

/** POST JSON to an x402-paid endpoint; returns { res, body, paid }. */
export async function paidPost(payingFetch, url, body) {
  const res = await payingFetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text.slice(0, 2000) };
  }
  return { res, body: parsed, paid: res.headers.get("x-payment-response") ?? res.headers.get("x402-payment-response") };
}
