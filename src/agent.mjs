/**
 * Errand runner: Jev decides -> Agent acts (sign-in / paid search) -> ledger records.
 * Paid requests are disabled until durable spending controls are implemented.
 */
import { SPEND } from "./config.mjs";
import { appendReceipt, readReceipts, withinDailyCap } from "./ledger.mjs";
import { ACTIONS, decideNext } from "./decisions.mjs";
import { makePayingFetch, paidPost } from "./payments.mjs";
import { buildPlan } from "./thinking.mjs";

const X_SEARCH_URL = "https://gateway.usebuy.ai/v1/social/x/posts/search";

/**
 * @param {{
 *   task: string,
 *   ledgerPath: string,
 *   privateKey?: string,
 *   jevClient?: import("@typesafe-ai/sdk").TypeSafeClient | null,
 *   vaultClient?: any | null,
 *   siteUrl?: string,
 *   maxSteps?: number,
 *   now?: () => Date,
 * }} opts
 */
export async function runErrand(opts) {
  const {
    task,
    ledgerPath,
    privateKey,
    jevClient = null,
    vaultClient = null,
    siteUrl = process.env.VAULT_SITE_URL,
    maxSteps = 6,
    now = () => new Date(),
  } = opts;

  if (!task?.trim()) throw new Error("task is required");

  const receipts = readReceipts(ledgerPath);
  const state = { task, done: [], outcomes: [], spentUsd: 0, step: 0, maxSteps, notes: [] };
  const payingFetch = privateKey ? makePayingFetch({ privateKey }) : null;
  const plan = buildPlan(task);
  if (plan.steps.some((step) => step.id === "reserve")) {
    state.outcomes.push({ action: "reserve", status: "unsupported", reason: "Booking is not implemented and must not be submitted without approval." });
    state.notes.push("reservation not performed: booking is not implemented");
  }
  if (plan.steps.some((step) => step.id === "clarify")) {
    state.outcomes.push({ action: "clarify", status: "needed", reason: "The task needs clarification." });
  }

  while (state.step < maxSteps) {
    const decision = await decideNext(state, jevClient);
    state.step += 1;
    const action = decision.action;
    console.log(`[step ${state.step}] ${action} (via ${decision.source})`);

    if (action === ACTIONS.DONE) break;

    if (action === ACTIONS.SEARCH_X) {
      if (!payingFetch) {
        state.notes.push("search_x skipped: no AGENT_PRIVATE_KEY");
        state.done.push(ACTIONS.SEARCH_X);
        state.outcomes.push({ action: ACTIONS.SEARCH_X, status: "skipped", reason: "Paid search is disabled or no key is configured." });
        continue;
      }
      const quote = await checkDailyCap(receipts, state, 0.01, now());
      if (!quote.ok) {
        state.notes.push(`search_x refused: ${quote.reason}`);
        break;
      }
      const topic = extractTopic(task);
      const { res, body, paid } = await paidPost(payingFetch, X_SEARCH_URL, { query: topic });
      const usd = extractUsd(res, body) ?? 0.001;
      const receipt = {
        ts: now().toISOString(),
        action: ACTIONS.SEARCH_X,
        usd,
        status: res.status,
        topic,
        settlement: paid ?? null,
        tx: extractTx(body),
        source: decision.source,
      };
      appendReceipt(ledgerPath, receipt);
      receipts.push(receipt);
      state.spentUsd += usd;
      state.done.push(ACTIONS.SEARCH_X);
      state.outcomes.push({ action: ACTIONS.SEARCH_X, status: res.ok ? "completed" : "failed" });
      state.notes.push(`search_x ${res.status} $${usd} topic="${topic}"`);
      if (!res.ok) break; // don't keep hammering a failing endpoint
      continue;
    }

    if (action === ACTIONS.SIGN_IN) {
      if (!vaultClient) {
        state.notes.push("sign_in skipped: no Agent Vault connection");
        state.done.push(ACTIONS.SIGN_IN);
        state.outcomes.push({ action: ACTIONS.SIGN_IN, status: "skipped", reason: "No Agent Vault connection." });
        continue;
      }
      const { signIn } = await import("./vault.mjs");
      const result = await signIn(vaultClient, siteUrl);
      const receipt = {
        ts: now().toISOString(),
        action: ACTIONS.SIGN_IN,
        usd: 0,
        status: result.ok ? "ok" : "unconfirmed",
        site: siteUrl,
        detail: result.detail,
        source: decision.source,
      };
      appendReceipt(ledgerPath, receipt);
      receipts.push(receipt);
      state.done.push(ACTIONS.SIGN_IN);
      state.outcomes.push({ action: ACTIONS.SIGN_IN, status: result.ok ? "completed" : "unconfirmed" });
      state.notes.push(`sign_in: ${result.detail}`);
      continue;
    }

    if (action === ACTIONS.REPORT) {
      state.done.push(ACTIONS.REPORT);
      state.outcomes.push({ action: ACTIONS.REPORT, status: "planned", reason: "No evidence-backed task report has been produced." });
      continue;
    }

    // Unknown action from Jev — ignore and let the loop bound handle it.
    state.notes.push(`unknown action "${action}" ignored`);
  }

  return {
    task,
    steps: state.step,
    spentUsd: state.spentUsd,
    done: state.outcomes.filter((o) => o.status === "completed").map((o) => o.action),
    outcomes: state.outcomes,
    status: state.outcomes.some((o) => o.status !== "completed") ? "incomplete" : "reported",
    notes: state.notes,
    spendingEnabled: false,
    localLedgerBelowConfiguredCap: withinDailyCap(receipts, 0, SPEND.dailyCapUsd, now()),
  };
}

async function checkDailyCap(receipts, state, amountUsd, now) {
  if (!withinDailyCap(receipts, amountUsd, SPEND.dailyCapUsd, now)) {
    return { ok: false, reason: `daily cap $${SPEND.dailyCapUsd} would be exceeded` };
  }
  return { ok: true };
}

/** Cheap heuristic topic extraction; Jev could do this too but strings are fine. */
export function extractTopic(task) {
  const quoted = task.match(/["“']([^"”']{3,80})["”']/);
  if (quoted) return quoted[1].trim();
  const m = task.match(/(?:about|for|on|regarding)\s+([^,.;!?]{3,80})/i);
  return (m ? m[1] : task).trim().slice(0, 60);
}

function extractUsd(res, body) {
  const h = res.headers.get("x-payment-response") ?? res.headers.get("x402-payment-response");
  if (h) {
    try {
      const decoded = JSON.parse(Buffer.from(h, "base64").toString("utf8"));
      const amt = decoded?.success?.totalAmount ?? decoded?.totalAmount;
      if (amt != null) return Number(amt);
    } catch {
      /* fall through */
    }
  }
  const amt = body?.payment?.amount ?? body?.amount;
  return amt != null ? Number(amt) : null;
}

function extractTx(body) {
  return body?.transaction?.hash ?? body?.txHash ?? body?.settlement?.transaction ?? null;
}
