import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../src/server.mjs';

test('phone preview serves an offline plan and never enables external providers', async (t) => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(base + '/');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Deep Thinking/);
  const response = await fetch(base + '/api/think', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({task:'서울 식당을 검색하고 예약해줘',mode:'ultra',allowExternal:true}) });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.externalCalls, 0);
  assert.ok(result.plan.steps.some((s) => s.id === 'reserve'));
  const secretResponse = await fetch(base + '/api/think', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({task:'password: secret123',mode:'deep'})});
  assert.equal(secretResponse.status, 400);
  const invalid = await fetch(base + '/api/think', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({task:'hello',mode:'unknown'})});
  assert.equal(invalid.status, 400);
});
