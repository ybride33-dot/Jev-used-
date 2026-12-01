/**
 * Jev decision layer: TypeSafe System One chooses the next action.
 * Falls back to a deterministic plan when no TYPESAFE_API_KEY is set (tests, CI dry runs).
 */
import { TypeSafeClient, choice } from "@typesafe-ai/sdk";

/** The fixed action vocabulary the agent can take. */
export const ACTIONS = {
  SIGN_IN: "sign_in",
  SEARCH_X: "search_x",
  REPORT: "report",
  DONE: "done",
};

const ACTION_CRITERIA = {
  [ACTIONS.SIGN_IN]: "Sign into the target website using the saved Agent Vault login (required first when the task mentions a site).",
  [ACTIONS.SEARCH_X]: "Run a paid X/Twitter post search over x402 for the task's topic (costs a fraction of a cent).",
  [ACTIONS.REPORT]: "Summarize what has been done so far for the user.",
  [ACTIONS.DONE]: "The task is complete; stop calling tools.",
};

/**
 * @param {{task: string, done: string[], spentUsd: number, maxSteps: number, step: number}} state
 * @returns {Promise<{action: string, source: "jev"|"fallback", reasoning?: string}>}
 */
export async function decideNext(state, client = null) {
  const available = availableActions(state);
  if (available.length === 0) return { action: ACTIONS.DONE, source: "fallback" };

  if (client) {
    try {
      const res = await client.systemOne({
        state: {
          task: state.task,
          completed: state.done,
          spentUsd: state.spentUsd,
          step: `${state.step}/${state.maxSteps}`,
        },
        questions: {
          next: choice(
            "Pick the single best next action for this errand. Only pick actions that still make sense given what is already done.",
            Object.fromEntries(available.map((a) => [a, ACTION_CRITERIA[a]])),
          ),
        },
      });
      const picked = res.answers?.next?.choice;
      if (picked && available.includes(picked)) {
        return { action: picked, source: "jev", reasoning: res.answers.next.reasoning };
      }
    } catch (err) {
      // Jev unavailable (no key, network, quota) -> fall through to deterministic plan.
      console.warn(`[decide] Jev failed (${err?.message ?? err}); using fallback plan`);
    }
  }
  return { action: fallbackAction(state, available), source: "fallback" };
}

export function availableActions(state) {
  const text = String(state.task ?? "");
  const wantsSignIn = /\b(sign\s*in(?:to)?|log\s*in|login)\b|로그인/i.test(text);
  const wantsSearch = /\b(search|find|research|lookup|look up|investigate)\b|검색|찾아|조사/i.test(text);
  if (state.step >= state.maxSteps - 1) return [ACTIONS.DONE];
  const out = [];
  if (wantsSignIn && !state.done.includes(ACTIONS.SIGN_IN)) out.push(ACTIONS.SIGN_IN);
  if (wantsSearch && !state.done.includes(ACTIONS.SEARCH_X)) out.push(ACTIONS.SEARCH_X);
  if (!state.done.includes(ACTIONS.REPORT)) out.push(ACTIONS.REPORT);
  return out.length ? out : [ACTIONS.DONE];
}

/** Code controls action ordering; never sign in unless explicitly requested. */
function fallbackAction(state, available) {
  if (available.includes(ACTIONS.SIGN_IN)) return ACTIONS.SIGN_IN;
  if (available.includes(ACTIONS.SEARCH_X)) return ACTIONS.SEARCH_X;
  if (available.includes(ACTIONS.REPORT)) return ACTIONS.REPORT;
  return ACTIONS.DONE;
}

export function makeJevClient() {
  if (!process.env.TYPESAFE_API_KEY) return null;
  return new TypeSafeClient({ logLevel: "off", timeout: 15000, retry: { maxRetries: 0 } });
}
