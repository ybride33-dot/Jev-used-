#!/usr/bin/env node
/**
 * One-shot ERC-8004 registration on Celo mainnet with attribution suffix.
 * Usage: node scripts/register-agent.mjs [--force]
 * Skips if AGENT_ID_FILE already records an agentId (unless --force).
 */
import { createWalletClient, createPublicClient, http, isAddress, parseEventLogs } from "viem";
import { celo } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import {
  IDENTITY_REGISTRY,
  RPC_URL,
  attributionCodes,
  requireEnv,
} from "../src/config.mjs";
import {
  IDENTITY_ABI,
  buildRegistrationFile,
  registrationDataUri,
  encodeRegisterCall,
} from "../src/identity.mjs";

const AGENT_ID_FILE = new URL("../agent-id.json", import.meta.url).pathname;
const force = process.argv.includes("--force");

if (existsSync(AGENT_ID_FILE) && !force) {
  const prev = JSON.parse(readFileSync(AGENT_ID_FILE, "utf8"));
  console.log(`Already registered: agentId=${prev.agentId} tx=${prev.txHash} (use --force to re-register)`);
  process.exit(0);
}

const key = requireEnv("AGENT_PRIVATE_KEY");
const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);

const file = buildRegistrationFile({
  name: "Jev-used Errand Agent",
  description:
    "An errand agent that lets Jev (TypeSafe System One) decide the next action, signs into websites through Agent Vault without exposing credentials, and pays per request over x402 on Celo mainnet inside hard spending caps (per-payment + daily ledger). Built for the Celo Agents Open for Business hackathon.",
  image: "https://raw.githubusercontent.com/ybride33-dot/Jev-used-/main/assets/agent.png",
  endpoint: "https://github.com/ybride33-dot/Jev-used-",
});
const agentURI = registrationDataUri(file);
const codes = attributionCodes();
const { to, data } = encodeRegisterCall(agentURI, codes);

console.log(`Sender:   ${account.address}`);
console.log(`Registry: ${to}`);
console.log(`Codes:    ${codes.join(", ")}`);
console.log(`agentURI: data:application/json;base64,... (${agentURI.length} chars)`);

const wallet = createWalletClient({ account, chain: celo, transport: http(RPC_URL) });
const publicClient = createPublicClient({ chain: celo, transport: http(RPC_URL) });

const balance = await publicClient.getBalance({ address: account.address });
console.log(`Balance:  ${balance} wei`);
if (balance === 0n) {
  console.error("Wallet has 0 CELO. Claim the hackathon faucet first (see docs/SETUP.md).");
  process.exit(1);
}

const hash = await wallet.sendTransaction({ to, data });
console.log(`Tx sent:  https://celoscan.io/tx/${hash}`);
const receipt = await publicClient.waitForTransactionReceipt({ hash });
if (receipt.status !== "success") {
  console.error("Registration tx failed");
  process.exit(1);
}

// agentId = tokenId of the Transfer(0x0 -> sender) event
const transfers = parseEventLogs({
  abi: [
    {
      type: "event",
      name: "Transfer",
      inputs: [
        { name: "from", type: "address", indexed: true },
        { name: "to", type: "address", indexed: true },
        { name: "tokenId", type: "uint256", indexed: true },
      ],
    },
  ],
  logs: receipt.logs,
  strict: false,
});
const mint = transfers.find(
  (l) => l.args?.to?.toLowerCase() === account.address.toLowerCase() && l.args?.from === "0x0000000000000000000000000000000000000000",
);
const agentId = mint ? String(mint.args.tokenId) : null;

writeFileSync(
  AGENT_ID_FILE,
  JSON.stringify(
    {
      agentId,
      agentRegistry: `eip155:42220:${IDENTITY_REGISTRY}`,
      owner: account.address,
      txHash: hash,
      blockNumber: Number(receipt.blockNumber),
      codes,
      agentURI,
      registeredAt: new Date().toISOString(),
    },
    null,
    2,
  ) + "\n",
);
console.log(`agentId:  ${agentId ?? "unknown (check celoscan)"}`);
console.log(`Saved ${AGENT_ID_FILE}`);
