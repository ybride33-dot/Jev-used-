import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, containsSensitiveText, think } from '../src/thinking.mjs';
import { runErrand } from '../src/agent.mjs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';

test('Korean and English intent analysis identifies booking, search and evidence needs', () => {
  const ids = buildPlan('서울 식당 검색하고 예약해줘').steps.map((s) => s.id);
  assert.ok(ids.includes('search'));
  assert.ok(ids.includes('reserve'));
  assert.ok(ids.includes('report'));
  assert.ok(buildPlan('do something').steps.some((s) => s.id === 'clarify'));
  assert.ok(buildPlan('Sign into my account').steps.some((s) => s.id === 'sign_in'));
});

test('deep reviews the plan offline', async () => {
  const result = await think({task:'Search for Celo news',mode:'deep',allowExternal:true,jevClient:{systemOne(){throw Error('must not call')}}});
  assert.equal(result.externalCalls, 0);
  assert.ok(result.review.warnings.some((w) => w.includes('disabled')));
});

test('ultra never calls configured providers without explicit consent', async () => {
  let calls = 0;
  const result = await think({task:'search Celo',mode:'ultra',jevClient:{systemOne(){calls++;}},openaiKey:'key',fetchImpl(){calls++;}});
  assert.equal(calls, 0);
  assert.equal(result.externalCalls, 0);
  assert.equal(result.providers[0].status, 'skipped');
});

test('ultra invokes each configured provider at most once with explicit consent', async () => {
  let calls = 0;
  const jevClient = {systemOne: async (input, options) => {
    calls++;
    assert.equal(options.retry.maxRetries, 0);
    assert.ok(input.state.note.includes('untrusted'));
    return {answers:{review:{choice:'evidence',reasoning:'Verify sources'}}};
  }};
  const fetchImpl = async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(options.redirect, 'error');
    assert.equal(JSON.parse(options.body).max_output_tokens, 250);
    return new Response(JSON.stringify({output:[{content:[{type:'output_text',text:'Check the evidence.'}]}]}), {status:200,headers:{'content-type':'application/json'}});
  };
  const result = await think({task:'Search Celo',mode:'ultra',allowExternal:true,jevClient,openaiKey:'test',fetchImpl});
  assert.equal(calls, 2);
  assert.equal(result.externalCalls, 2);
  assert.deepEqual(result.providers.map((p) => p.status), ['ok','ok']);
  assert.equal(result.providers[0].review, 'evidence');
});

test('Ultra skips missing providers, rejects secrets and fails safely', async () => {
  const secret = '0x' + 'ab'.repeat(32);
  assert.equal(containsSensitiveText('private key: '+secret), true);
  let calls = 0;
  const blocked = await think({task:'password: mypassword',mode:'ultra',allowExternal:true,jevClient:{systemOne(){calls++;}},openaiKey:'x',fetchImpl(){calls++;}});
  assert.equal(calls, 0);
  assert.equal(blocked.providers[0].status, 'blocked');
  const failure = await think({task:'search Celo',mode:'ultra',allowExternal:true,jevClient:{systemOne: async () => {throw Error('do not disclose');}},openaiKey:'x',fetchImpl: async () => new Response('',{status:401})});
  assert.deepEqual(failure.providers.map((p) => p.status), ['failed','failed']);
  assert.ok(!JSON.stringify(failure).includes('do not disclose'));
});

test('does not claim a reservation was made', async () => {
  const ledger = join(mkdtempSync(join(tmpdir(),'think-')), 'ledger.jsonl');
  const result = await runErrand({task:'서울 식당 예약해줘',ledgerPath:ledger});
  assert.equal(result.status,'incomplete');
  assert.ok(result.outcomes.some((o) => o.action === 'reserve' && o.status === 'unsupported'));
});

test('invalid mode and empty tasks are rejected', async () => {
  await assert.rejects(() => think({task:'ok',mode:'magic'}), /Unsupported mode/);
  await assert.rejects(() => think({task:' '}), /task is required/);
});

test('deep mode identifies missing booking details and zero-spend constraint', async () => {
  const r = await think({task:'무료로 서울 식당 예약해줘',mode:'deep'});
  assert.ok(r.review.questions.some((q) => q.includes('date')));
  assert.ok(r.review.questions.some((q) => q.includes('time')));
  assert.ok(r.review.questions.some((q) => q.includes('people')));
  assert.ok(r.review.warnings.some((w) => w.includes('no spending')));
});
