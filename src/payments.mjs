/**
 * Paid x402 requests are intentionally disabled until the budget is durable
 * across runs, atomic, and reconciled against the actual authorization.
 */
export function makePayingFetch({ privateKey } = {}) {
  if (!privateKey) throw new Error("privateKey is required to build a paying fetch");
  throw new Error("Paid requests are disabled: the spending limit is not yet safe across runs");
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
