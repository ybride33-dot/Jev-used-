/** Agent Vault integration is disabled until its official flow is implemented
 * and verified. Never launch remote code or pass credentials during this hold. */
export async function connectVault() {
  throw new Error('Agent Vault integration is disabled pending security review.');
}
export async function signIn() {
  throw new Error('Agent Vault integration is disabled pending security review.');
}
export async function closeVault() {
  // Nothing can have been opened by the disabled adapter.
}
