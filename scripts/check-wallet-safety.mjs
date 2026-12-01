#!/usr/bin/env node
// This key was disclosed in chat. Do not sign with or fund its address.
import { privateKeyToAccount } from "viem/accounts";

const exposed = "0x16461e348972f50a49c5461c17f802e87c35f302";
const key = process.env.AGENT_PRIVATE_KEY;
if (key) {
  let address;
  try {
    address = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`).address;
  } catch {
    console.error("Invalid AGENT_PRIVATE_KEY; replace it with a securely generated key.");
    process.exit(1);
  }
  if (address.toLowerCase() === exposed) {
    console.error("Refusing to use a previously exposed wallet. Replace AGENT_PRIVATE_KEY with a new secure wallet.");
    process.exit(1);
  }
}
