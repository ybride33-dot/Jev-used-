/** Append-only receipt ledger with a hard daily cap. */
import { appendFileSync, existsSync, readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function dayKey(now = new Date()) {
  return now.toISOString().slice(0, 10); // UTC day, matches hackathon's GMT deadlines
}

export function readReceipts(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export function appendReceipt(path, receipt) {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, JSON.stringify(receipt) + "\n");
}

/** Sum of USD amounts recorded for the given UTC day. */
export function spentOnDay(receipts, now = new Date()) {
  const key = dayKey(now);
  return receipts
    .filter((r) => dayKey(new Date(r.ts)) === key)
    .reduce((sum, r) => sum + (Number(r.usd) || 0), 0);
}

/**
 * True when `amountUsd` may be spent now without breaching the daily cap.
 * Refuses on equality edge too — the cap is never exceeded, only reached.
 */
export function withinDailyCap(receipts, amountUsd, capUsd, now = new Date()) {
  return spentOnDay(receipts, now) + amountUsd <= capUsd + 1e-9;
}
