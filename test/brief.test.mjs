import test from 'node:test';
import assert from 'node:assert/strict';
import { collectBrief } from '../web/brief.mjs';
import { createAppServer } from '../src/server.mjs';

test('brief collects and attributes only safe links from both requested sources', async () => {
  const called=[];
  const result=await collectBrief('  celo   agent  ', {
    language:'en', now:()=>new Date('2026-01-01T00:00:00Z'),
    github:async q=>{called.push(['github',q]);return {results:[{name:'celo-org/celo-mcp',url:'https://evil.test/',description:'repo'}, {name:'bad/../../path'}]};},
    wikipedia:async(q,options)=>{called.push(['wiki',q,options.language]);return {results:[{title:'Celo',url:'https://en.wikipedia.org/?curid=123&tracking=x',extract:'article'}, {title:'bad',url:'https://evil.test/?curid=1'}]};},
  });
  assert.deepEqual(called,[['github','celo agent'],['wiki','celo agent','en']]);
  assert.equal(result.retrievedAt,'2026-01-01T00:00:00.000Z');
  assert.equal(result.sources[0].items[0].url,'https://github.com/celo-org/celo-mcp');
  assert.equal(result.sources[1].items[0].url,'https://en.wikipedia.org/?curid=123');
  assert.equal(result.sources[0].items.length,1);
  assert.equal(result.sources[1].items.length,1);
});

test('one failed source does not hide the other or invent results', async () => {
  const result=await collectBrief('celo', {github:async()=>{throw new Error('network');},wikipedia:async()=>({results:[]})});
  assert.deepEqual(result.sources.map(s=>s.status),['failed','ok']);
  assert.deepEqual(result.sources.map(s=>s.items),[[],[]]);
});

test('invalid, sensitive, or unsupported requests fail before either source is called', async () => {
  let calls=0; const github=()=>{calls++;}; const wikipedia=()=>{calls++;};
  for (const [query,language] of [['password: secret','ko'],['https://bad.test','ko'],['x'.repeat(101),'ko'],['valid','fr']]) {
    await assert.rejects(()=>collectBrief(query,{language,github,wikipedia}));
  }
  assert.equal(calls,0);
});

test('preview serves the brief module', async t => {
  const server=createAppServer(); await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}`;
  assert.match(await (await fetch(base+'/')).text(),/두 출처에서 한 번에 조사/);
  const res=await fetch(base+'/brief.mjs'); assert.equal(res.status,200); assert.match(res.headers.get('content-type'),/javascript/);
});
