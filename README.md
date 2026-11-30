# Jev-used — an errand agent for Celo mainnet

**Celo "Agents Open for Business" hackathon submission** (Agent Vault track + x402 payments + ERC-8004 identity).

Jev decides, the agent acts:

1. **Jev** (TypeSafe System One) picks the next action for a real task — sign in, run a paid search, report, or stop.
2. **Agent Vault** signs into a website using saved credentials. The agent only ever handles vault tokens (`av_login_*`), never raw passwords.
3. **x402 on Celo mainnet** pays per request in stablecoins for data it needs (e.g. X post search via the `buy` gateway), inside hard spending caps.
4. **ERC-8004** gives the agent an on-chain identity with an **ERC-8021 attribution tag** on every counted transaction.

## Spending rules the agent cannot break

| Layer | Rule | Enforced by |
| --- | --- | --- |
| Host allowlist | Only `gateway.usebuy.ai` may be fetched with payment | `src/payments.mjs` guard (before any I/O) |
| Per-payment cap | ≤ $0.05 per 402 payment | `@x402/fetch` `spendControls` (before any signature) |
| Daily cap | ≤ $0.10 per UTC day | append-only ledger (`src/ledger.mjs`) |

Three independent layers: even a buggy prompt or a hostile 402 response cannot spend past these limits.

## Layout

```
src/
  config.mjs      chain, registry address, spend caps, attribution codes
  decisions.mjs   Jev choice questions + deterministic fallback plan
  payments.mjs    x402 paying fetch with allowlist + spendControls
  identity.mjs    ERC-8004 registration file + register() calldata with suffix
  vault.mjs       Agent Vault local MCP client (sign-in flow)
  ledger.mjs      append-only receipts, daily cap
  agent.mjs       errand loop: decide → act → record
scripts/
  register-agent.mjs   one-shot mainnet ERC-8004 registration
  run-errand.mjs       run one task end-to-end
test/                  offline unit tests (27)
.github/workflows/
  ci.yml          tests on every push
  errand.yml      workflow_dispatch: register + run on real mainnet
```

## Run (any machine with Node 22)

```bash
npm ci
npm test                          # offline, no keys needed
cp .env.example .env              # fill in keys
node scripts/register-agent.mjs   # one-shot ERC-8004 registration
node scripts/run-errand.mjs "Search X for posts about celo agents"
```

**From a phone:** use GitHub → **Actions → errand → Run workflow**. Everything mainnet-facing runs in GitHub Actions with repository secrets.

## Evidence

- Agent registration tx + agentId: `agent-id.json` (uploaded as a workflow artifact after registration)
- Per-action receipts: `receipts/ledger.jsonl` (workflow artifact each run)
- Celoscan links are recorded in each receipt's `tx` field

## Setup

Phone-friendly setup (faucets, keys, secrets): **[docs/SETUP.md](docs/SETUP.md)** — Korean step-by-step.

## References

- [Celo hackathon brief](https://www.loops.house/agents-open-for-business) · [ERC-8004 on Celo](https://docs.celo.org/build/agents/8004) · [x402 skill](https://x402.celo.org/skill.md) · [Agent Vault MCP](https://docs.agentvault.io/mcp/setup) · [attribution tags](https://github.com/celo-org/attribution-tags)
