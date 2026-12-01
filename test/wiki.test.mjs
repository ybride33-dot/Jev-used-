import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchWikipedia, validateWikiQuery } from '../web/wiki.mjs';
import { createAppServer } from '../src/server.mjs';

test('search sends one anonymous request to the selected fixed Wikipedia host', async () => {
  let calls = 0;
  const fetchImpl = async (url, opts) => {
    calls++;
    const parsed = new URL(url);
    assert.equal(parsed.origin, 'https://ko.wikipedia.org');
    assert.equal(parsed.pathname, '/w/api.php');
    assert.equal(parsed.searchParams.get('gsrsearch'), '인공지능');
    assert.equal(parsed.searchParams.get('origin'), '*');
    assert.equal(parsed.searchParams.get('explaintext'), '1');
    assert.equal(parsed.searchParams.get('gsrlimit'), '5');
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.referrerPolicy, 'no-referrer');
    return new Response(JSON.stringify({query:{pages:[
      {pageid:42,title:'두번째',index:2,extract:'설명'},
      {pageid:99,title:'첫번째',index:1,extract:'안전한 본문',fullurl:'https://evil.test/'},
      {pageid:'invalid',title:'bad',index:3,extract:'bad'},
    ]}}), {status:200});
  };
  const data = await searchWikipedia('인공지능', {fetchImpl});
  assert.equal(calls,1);
  assert.deepEqual(data.results.map(x=>x.title),['첫번째','두번째']);
  assert.equal(data.results[0].url,'https://ko.wikipedia.org/?curid=99');
  assert.equal(data.results[0].extract,'안전한 본문');
});

test('language and secret checks fail before any request', async () => {
  let calls = 0;
  const fetchImpl = () => {calls++;};
  await assert.rejects(() => searchWikipedia('hello',{language:'toString',fetchImpl}),/지원하지/);
  await assert.rejects(() => searchWikipedia('password: secret',{fetchImpl}),/비밀번호/);
  await assert.rejects(() => searchWikipedia('0x' + 'ab'.repeat(32),{fetchImpl}),/개인키/);
  assert.throws(() => validateWikiQuery('x'.repeat(121)), /120/);
  assert.equal(calls,0);
});

test('empty results and API errors are reported honestly', async () => {
  const empty = await searchWikipedia('x',{language:'en',fetchImpl:async()=>new Response(JSON.stringify({batchcomplete:true}),{status:200})});
  assert.deepEqual(empty.results,[]);
  await assert.rejects(() => searchWikipedia('x',{fetchImpl:async()=>new Response(JSON.stringify({error:{code:'failed'}}),{status:200})}),/응답/);
  await assert.rejects(() => searchWikipedia('x',{fetchImpl:async()=>new Response('',{status:503})}),/연결/);
});

test('preview serves the Wikipedia module and CSP permits only the configured Wikipedia hosts', async (t) => {
  const server = createAppServer();
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(base + '/');
  assert.match(await page.text(), /위키백과 찾아보기/);
  const csp = page.headers.get('content-security-policy');
  assert.match(csp, /connect-src 'self' https:\/\/ko\.wikipedia\.org https:\/\/en\.wikipedia\.org/);
  const script = await fetch(base + '/wiki.mjs');
  assert.equal(script.status,200);
  assert.match(script.headers.get('content-type'),/javascript/);
});
