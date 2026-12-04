# Jev-used — phone-first research and coding utility

A free, mobile-friendly prototype with explicit-click GitHub/Wikipedia research, a local JavaScript/JSON checker, local multi-language formatter, and Korean text-to-PDF export. The separate planner is an offline prototype; it does not carry out errands.

> **Hackathon disclosure:** ERC-8004 agent ID 10197 exists on Celo mainnet, but this repo has not demonstrated a real user job, Agent Vault sign-in, a successful x402 payment, or an accepted organizer-issued attribution tag. Paid requests and Vault sign-in are disabled. The previous agent registration metadata overstates capabilities and requires an authorized onchain correction. This is not a qualifying claim for any track without the missing evidence.

The preview's browser tools run locally except when the user explicitly starts a search: GitHub search sends the query to GitHub; Wikipedia search sends it and the browser IP to Wikipedia. The formatter, static checker, and PDF generator do not upload or execute pasted content. See their per-tool privacy notices in the UI.

## Payment security status

There is **no enforced daily cap across GitHub Actions runs**. The old ledger is local to each ephemeral runner, checks a fixed estimate rather than the actual authorization, and can miss failed/uncertain payments or concurrent runs. Host allowlisting and per-payment limits also require end-to-end verification. Paid requests fail closed until durable, atomic, tested accounting and settlement reconciliation are implemented. Do not use the agent with a funded key.

## Thinking modes

- **Standard:** offline intent-based plan.
- **Deep Thinking:** the plan plus deterministic risk and evidence checks. It does not imply a more powerful model or hidden chain-of-thought.
- **Ultra (beta):** the same plan plus at most one advisory Jev review and one optional OpenAI review when configured and explicitly opted in. Provider advice never executes tools or overrides policy. Missing keys, invalid output, or provider errors are reported as skipped/failed.

The phone preview plans offline in all modes and never uses model credentials. Its separate, explicitly clicked GitHub research tool performs a free, read-only public repository search and sends the entered search query to GitHub. A combined source brief can search GitHub and Wikipedia together on an explicit click, presenting snippets and links, not AI-generated analysis. Wikipedia search is also explicitly clicked; the browser connects directly to Korean or English Wikipedia and sends the query and the browser IP address to Wikimedia. Wikipedia excerpts are attributed via the article links and are subject to the applicable Wikipedia content license. It does not search the wider web or X, sign in, book, or make payments. To call configured external APIs from the CLI or Actions you must separately enable `THINK_API_CONSENT=true` (or check `api_consent` in the workflow). Such calls **may cost money** and send the task text to providers; there is no monetary API spending cap. No external AI calls are made by default; GitHub and Wikipedia are contacted only when their respective search buttons are clicked. Never include passwords or private keys in a task. No claim is made that Ultra accesses every AI or that it is measured to improve accuracy.

```bash
npm ci
npm run dev                                      # phone-friendly preview on port 3000
npm run think -- --mode deep "Search Celo news"   # offline planning
npm run think -- --mode ultra "Search Celo news"  # offline unless explicitly opted in
```

External API configuration, if separately authorized: `TYPESAFE_API_KEY` and/or `OPENAI_API_KEY`, optional `OPENAI_MODEL`, and `THINK_API_CONSENT=true`. Never put credentials in the task or commit them. Ultra makes at most two provider requests and disables Jev retries, but provider billing is outside this code's control. Neither provider has been tested with real credentials in this build. The separate GitHub search is unauthenticated and may be rate-limited. If your Node installation does not trust the system CA store, enable the system CA store (for example, `NODE_USE_SYSTEM_CA=1 npm run dev` on a supporting Node version); do not disable TLS verification.

## Text-to-PDF

The browser preview turns pasted text into a PDF locally, with an embedded Noto Sans KR font for Korean and automatic page wrapping. No text is uploaded. The first conversion downloads the PDF libraries and font (about 11 MB). Emoji and unsupported glyphs are reported instead of silently lost. The input is limited to 20,000 characters / 40 pages. Save the output with the browser download link. Font license and attribution are in `web/fonts/OFL.txt` and `web/fonts/NOTICE.md`.

## Browser code formatter

The preview also provides a local Prettier formatter for JavaScript/JSX, TypeScript/TSX, JSON, HTML, CSS, and Markdown. Formatting runs in a module worker; source is not uploaded or executed. Users can copy or apply its output. Formatting is not a logic-preserving guarantee—review the result and run tests before using it. Formatter modules are fetched from this app on first use (~2 MB).

## JavaScript quality check

Run `npm run check` to syntax-check every first-party `.js` / `.mjs` file in `src/`, `web/`, `test/`, and `scripts/` without executing it. `npm run verify` runs that gate and the full test suite; CI uses the same command. The browser code checker also reports JavaScript complexity, long functions, nested loops, sequential `await` in loops, loose equality, and a few security/style patterns. These are heuristic review hints, not proof of correctness or a complete security audit.

## Dependency security

The `ws` dependency is overridden to 8.23.1 to address [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr). The upstream `viem` package pins an older release; WebSocket-based Celo integration with this override has not been tested end-to-end. A clean `npm audit` does not guarantee security.

## Local code checker

The preview can check JavaScript (module or script) and JSON syntax in the browser, without running or uploading the input. JavaScript also gets a few heuristic warnings (dynamic code execution, direct HTML assignment, plaintext HTTP, and debugger). The checker does not support TypeScript or JSX and is not a comprehensive security audit or AI review. Findings can be false positives, and no findings does not mean code is safe. The parser is downloaded from this server only when the checker is used; do not paste passwords or private keys.

## Layout

```
src/
  config.mjs      chain, registry address, spend caps, attribution codes
  decisions.mjs   Jev choice questions + deterministic fallback plan
  payments.mjs    paid requests disabled pending safety work
  identity.mjs    ERC-8004 registration file + register() calldata with suffix
  vault.mjs       Agent Vault sign-in disabled pending review
  ledger.mjs      append-only receipts, daily cap
  agent.mjs       errand loop: decide → act → record
scripts/
  register-agent.mjs   safety guard: existing agent #10197, no registration
  run-errand.mjs       run one task end-to-end
test/                  offline unit tests
.github/workflows/
  ci.yml          tests on every push
  errand.yml      workflow_dispatch: unkeyed, non-paying dry run
```

## Run (any machine with Node 22)

```bash
npm ci
npm test                          # offline, no keys needed
node scripts/run-errand.mjs "Search X for posts about celo agents" # dry run: search skipped
```

**From a phone:** use GitHub → **Actions → errand → Run workflow**. The current branch runs without the wallet secret; it cannot make paid searches. The default branch must be updated separately before relying on these protections.

## Hackathon submission status

The current prototype submission copy and evidence checklist are in [docs/CELO_PROJECT_DRAFT.md](docs/CELO_PROJECT_DRAFT.md). It has **not** been submitted to Loops. The owner reports participant enrollment, but the agent cannot access the authenticated Loops account. The draft makes no unsupported track claims; project submission, real user job evidence, accepted attribution, x402, and Agent Vault remain unverified.

## Evidence

- Existing agent identity: [Celo agent #10197 registration](https://celoscan.io/tx/0x67826a2d461e24ff708bc408d8544e81e279f04a6aeef70dfc591002a0b360a9).
- [Identity transfer to replacement wallet](https://celoscan.io/tx/0xbc737da4034308529c81e723e288790ec56e84d08c7121d98fb9a16e60a271d4).
- No successful paid errand has been verified.

## Setup

Phone-friendly setup (faucets, keys, secrets): **[docs/SETUP.md](docs/SETUP.md)** — Korean step-by-step.

## References

- [Celo hackathon brief](https://www.loops.house/agents-open-for-business) · [ERC-8004 on Celo](https://docs.celo.org/build/agents/8004) · [x402 skill](https://x402.celo.org/skill.md) · [Agent Vault MCP](https://docs.agentvault.io/mcp/setup) · [attribution tags](https://github.com/celo-org/attribution-tags)
