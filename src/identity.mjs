/**
 * ERC-8004 identity: registration file + on-chain register() with ERC-8021 attribution suffix.
 * Spec: erc-8004/erc-8004-contracts ERC8004SPEC.md — agentURI may be a data: URI
 * (fully on-chain metadata), which is what we use so judging never depends on hosting.
 */
import { encodeFunctionData } from "viem";
import { toDataSuffix } from "@celo/attribution-tags";
import { IDENTITY_REGISTRY, attributionCodes } from "./config.mjs";

/** Minimal ABI: the register(string) overload. */
export const IDENTITY_ABI = [
  {
    type: "function",
    name: "register",
    stateMutability: "nonpayable",
    inputs: [{ name: "agentURI", type: "string" }],
    outputs: [{ name: "agentId", type: "uint256" }],
  },
];

/**
 * Build the ERC-8004 registration file (all fields mandatory per spec).
 * @param {{name: string, description: string, image?: string, endpoint: string}} opts
 */
export function buildRegistrationFile({ name, description, image, endpoint }) {
  return {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name,
    description,
    ...(image ? { image } : {}),
    services: [
      { name: "web", endpoint },
      { name: "x402Support", endpoint }, // flag consumed by Celo tooling per docs.celo.org
    ],
    x402Support: true,
  };
}

/** Encode the registration file as a data: URI (no external hosting). */
export function registrationDataUri(file) {
  const json = JSON.stringify(file);
  return `data:application/json;base64,${Buffer.from(json, "utf8").toString("base64")}`;
}

/**
 * Encode register(agentURI) calldata with the ERC-8021 attribution suffix appended.
 * Trailing bytes are invisible to the contract (EVM discards them) but indexed by explorers.
 * @param {string} agentURI
 * @param {string[]} [codes] defaults to codeFromRepo + ATTRIBUTION_CODES env
 */
export function encodeRegisterCall(agentURI, codes = attributionCodes()) {
  if (!agentURI) throw new Error("agentURI is required");
  if (codes.length === 0) throw new Error("at least one attribution code is required");
  const data = encodeFunctionData({ abi: IDENTITY_ABI, functionName: "register", args: [agentURI] });
  const suffix = toDataSuffix(codes); // "0x..." hex of schema + codes
  return { to: IDENTITY_REGISTRY, data: data + suffix.slice(2), codes };
}
