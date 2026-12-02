import test from 'node:test';
import assert from 'node:assert/strict';
import {connectVault,signIn} from '../src/vault.mjs';

test('unverified vault connections and sign-in refuse to execute', async () => {
  let calls = 0;
  await assert.rejects(() => connectVault({apiKey:'never-use-this'}), /disabled/);
  await assert.rejects(() => signIn({callTool(){calls++;}},'https://example.com'), /disabled/);
  assert.equal(calls,0);
});
