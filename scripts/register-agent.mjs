#!/usr/bin/env node
// The project already owns ERC-8004 agent 10197. Do not re-register or
// access a signing key while the identity and spending safety review is open.
console.error("ERC-8004 registration is disabled: agent #10197 already exists. No transaction was sent.");
process.exitCode = 1;
