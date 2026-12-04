# Celo Agents Open for Business — project draft prepared, not submitted

**Status: honest project draft prepared; Loops project not submitted and not track-qualified on current evidence.** The owner explicitly authorized the assistant to submit after improvements. A proposed, truthful project description and demo flow are in [`CELO_PROJECT_DRAFT.md`](./CELO_PROJECT_DRAFT.md). Submission cannot be performed without the owner's authenticated Loops session; the official login currently redirects to sign-in. Do not say the agent has performed a paid search, signed in, booked a website, or completed a real user job. The current preview generates offline plans and can perform separate, explicitly requested public GitHub/Wikipedia searches. It also has local code inspection/formatting and text-to-PDF utilities. Automatic paid requests and Agent Vault sign-in remain disabled.

## What is verifiable

- Public project: https://github.com/ybride33-dot/Jev-used-
- ERC-8004 agent ID **10197**, created on Celo mainnet: https://celoscan.io/tx/0x67826a2d461e24ff708bc408d8544e81e279f04a6aeef70dfc591002a0b360a9
- Agent identity transferred to the replacement wallet: https://celoscan.io/tx/0xbc737da4034308529c81e723e288790ec56e84d08c7121d98fb9a16e60a271d4
- The registration transaction input ends with an ERC-8021 suffix decoded by `@celo/attribution-tags` as `celo_caa1590c8a1e`, which also matches `codeFromRepo('ybride33-dot/Jev-used-')`. This is evidence of a repo-derived tag in that transaction, **not** evidence that Loops issued or accepted it; verify the organizer's instructions and credit separately.
- The immutable registration transaction's embedded agent description claims working Agent Vault sign-in, x402 payments and hard spending caps. Those claims are not established by the current implementation and are misleading. Do not repeat them in a submission. Correcting the agent URI requires a separate authorized onchain update; none has been performed.
- No successful x402 transaction or real Agent Vault task has been demonstrated.
- A live, unauthenticated GitHub search for `celo agent` returned real public repository links (for example, [Celo-HaiTi/celoht-dapp](https://github.com/Celo-HaiTi/celoht-dapp)); this is a free informational demo, not onchain payment or evidence of track qualification.
- The preview includes a free, explicitly requested source brief combining GitHub and Wikipedia results. It is source collection, not automated verification or AI analysis.
- The preview includes local JavaScript/JSON syntax and heuristic checks, Prettier formatting for JavaScript/JSX, TypeScript/TSX, JSON, HTML, CSS, and Markdown, and Korean text-to-PDF generation. These are browser-side utilities, not hackathon payment/login integrations.
- The phone-friendly planner works offline. Live AI providers, task execution and increased accuracy have not been verified.

## Loops registration status and next steps

- The owner reports completing enrollment in the browser. The assistant cannot access that browser session and has not independently verified a confirmation or project submission.
- An unauthenticated official Loops CLI 0.7.1 check on GitHub Actions successfully looked up the public event, but the actual enrollment command returned `NOT_AUTHENTICATED`. See [diagnostic run](https://github.com/ybride33-dot/Jev-used-/actions/runs/46885166898). The diagnostic did not use account credentials or submit a project.
- Official enrollment is at https://www.loops.house/agents-open-for-business/enroll. Authentication and a display name are required; optional demographic information must not be invented. The owner's existing GitHub CLI access is not a Loops session.
- Participant enrollment is owner-reported. Project submission is a separate action and has not happened. The current page redirects to official Loops sign-in, and the agent has no authenticated Loops session. The owner authorized submission, but credentials/OTP/session cookies must never be solicited in chat or sent to another service. Once an authorized session exists, use the draft in `CELO_PROJECT_DRAFT.md`, review the live form and submit only if its fields allow accurate descriptions; then record the real confirmation URL.
- Follow the organizer's attribution instructions and record the actual code if one is issued. Do not claim a locally derived code was issued by the organizer. Previous transactions cannot be modified retroactively; whether they qualify requires independent verification.

## Remaining requirements

1. Verify the owner-reported [Loops House](https://www.loops.house/agents-open-for-business) enrollment when feasible; confirm whether the repository/project has been submitted, and confirm the project wallet and organizer-issued attribution instructions.
2. For the desired Agent Vault track, implement and safely demonstrate a real task, website sign-in and required checkout/x402 flow. Capture actual evidence, with the user's permission. No fabricated receipts.
3. Build and test enforceable spending controls, secure secret handling, and durable reconciliation before connecting a funded signing key.
4. Record a concise demo and prepare a submission with real proof; submit only after eligibility and track requirements are met.
5. Organizer states submissions close **7 Dec 2026 09:00 GMT** (18:00 Korea time). Verify the live page before submission.

Enrollment is owner-reported, not independently verified; no project submission is claimed.
