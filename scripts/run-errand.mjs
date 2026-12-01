#!/usr/bin/env node
/** Offline-first errand runner. Paid requests and remote Vault execution are disabled. */
import { runErrand } from '../src/agent.mjs';
import { makeJevClient } from '../src/decisions.mjs';
import { think, MODES, containsSensitiveText } from '../src/thinking.mjs';

const args = process.argv.slice(2);
let mode = process.env.THINK_MODE || 'deep';
if (args[0] === '--mode') { mode = args[1]; args.splice(0, 2); }
const task = args.join(' ').trim();
if (!task || !MODES.includes(mode)) {
  console.error('Usage: node scripts/run-errand.mjs [--mode standard|deep|ultra] "task"');
  process.exitCode = 2;
} else if (containsSensitiveText(task)) {
  console.error('Task appears to contain a secret. Remove it before running.');
  process.exitCode = 2;
} else {
  try {
    const allowExternal = process.env.THINK_API_CONSENT === 'true';
    const advisory = await think({
      task, mode, allowExternal,
      jevClient: allowExternal && process.env.TYPESAFE_API_KEY ? makeJevClient() : null,
      openaiKey: allowExternal ? process.env.OPENAI_API_KEY : '',
      openaiModel: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    });
    const ledgerPath = process.env.LEDGER_PATH ?? new URL('../receipts/ledger.jsonl', import.meta.url).pathname;
    // Advisory model output cannot decide or execute actions. No wallet or vault key is used.
    const result = await runErrand({ task, ledgerPath, jevClient: null, vaultClient: null });
    console.log(JSON.stringify({ advisory, result }, null, 2));
    if (process.env.GITHUB_STEP_SUMMARY) {
      const { appendFileSync } = await import('node:fs');
      appendFileSync(process.env.GITHUB_STEP_SUMMARY,
        `## Errand (non-paying)\n\n- Mode: ${mode}\n- Status: ${result.status}\n- API calls: ${advisory.externalCalls}\n- Completed: ${result.done.join(', ') || 'none'}\n- Skipped or unconfirmed: ${result.outcomes.filter((o) => o.status !== 'completed').map((o) => o.action).join(', ') || 'none'}\n`);
    }
    // An incomplete errand must not be mistaken for an end-to-end success.
    if (result.status === 'incomplete') process.exitCode = 1;
  } catch (error) {
    console.error(`Errand failed: ${error.message}`);
    process.exitCode = 1;
  }
}
