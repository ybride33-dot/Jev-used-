import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchGithub, validateQuery } from '../src/research.mjs';
import { createAppServer } from '../src/server.mjs';

test('query validation rejects credentials, URL operators, and oversized input', () => {
  assert.equal(validateQuery('  celo   agent '), 'celo agent');
  for (const input of ['', 'a'.repeat(101), 'https://evil.test', 'user:person', '0x' + 'ab'.repeat(32), 'password: secret']) {
    assert.throws(() => validateQuery(input));
  }
});

test('real GitHub adapter uses only the fixed public endpoint and sanitizes source records', async () => {
  let requests = 0;
  const fakeFetch = async (url, options) => {
    requests++;
    const parsed = new URL(url);
    assert.equal(parsed.origin, 'https://api.github.com');
    assert.equal(parsed.pathname, '/search/repositories');
    assert.equal(parsed.searchParams.get('q'), 'celo agent in:name,description,topics');
    assert.equal(parsed.searchParams.get('per_page'), '5');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.authorization, undefined);
    return new Response(JSON.stringify({total_count:2,incomplete_results:false,items:[
      {full_name:'celo-org/celo-mcp',html_url:'https://evil.test/',description:'A repo',stargazers_count:5,updated_at:'2026-01-01T00:00:00Z'},
      {full_name:'bad/../../evil',description:'should be ignored'},
    ]}),{status:200,headers:{'content-type':'application/json'}});
  };
  const result = await searchGithub('celo agent',{fetchImpl:fakeFetch,now:()=>new Date('2026-01-01T00:00:00Z')});
  assert.equal(requests, 1);
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].url, 'https://github.com/celo-org/celo-mcp');
  assert.equal(result.totalCount, 2);
});

test('adapter fails closed on rate limits and oversized data', async () => {
  await assert.rejects(() => searchGithub('celo',{fetchImpl:async()=>new Response('',{status:429})}), /한도/);
  await assert.rejects(() => searchGithub('celo',{fetchImpl:async()=>new Response('x'.repeat(262145),{status:200})}), /too large/);
});

test('preview research endpoint validates requests and can be tested without network', async (t) => {
  let query;
  const server=createAppServer({search: async (q) => {query=q;return {query:q,results:[],totalCount:0};}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}`;
  const request=(body)=>fetch(base+'/api/research',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await request({query:'celo agent'})).status,200);
  assert.equal(query,'celo agent');
  assert.equal((await request({query:'https://evil.test'})).status,400);
  assert.equal((await fetch(base+'/api/research',{method:'POST',body:'celo'})).status,415);
});
