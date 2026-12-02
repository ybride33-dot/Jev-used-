import test from 'node:test';
import assert from 'node:assert/strict';
import {checkCode} from '../web/codecheck.mjs';
import {createAppServer} from '../src/server.mjs';

test('validates JavaScript and JSON without evaluating code', () => {
  globalThis.__codeCheckRan = false;
  const source='globalThis.__codeCheckRan = true;\nexport const answer = 42;';
  assert.equal(checkCode(source).syntax,'valid');
  assert.equal(globalThis.__codeCheckRan,false);
  delete globalThis.__codeCheckRan;
  assert.equal(checkCode('const = ;').syntax,'invalid');
  assert.equal(checkCode('{"ok":true}','json').syntax,'valid');
  assert.equal(checkCode('{broken}','json').syntax,'invalid');
  assert.equal(checkCode('export const n = 1;', 'javascript-script').syntax,'invalid');
});

test('detects explicit risky patterns but not code inside strings or comments', () => {
  const source = `// eval(\"not code\")\nconst text = "eval('not code')";\neval(user);\nnode['innerHTML'] = user;\nfetch('http://example.com');\ndebugger;\nnew Function('return 1');`;
  const result = checkCode(source);
  assert.equal(result.syntax,'valid');
  assert.deepEqual(result.findings.map(f=>f.rule),['eval','html-assignment','http-fetch','debugger','dynamic-function']);
  assert.equal(result.findings[0].line,3);
});

test('limits input and reports unsupported formats', () => {
  assert.throws(()=>checkCode(''), /입력/);
  assert.throws(()=>checkCode('x'.repeat(30001)), /30,000/);
  assert.throws(()=>checkCode('x','typescript'), /지원/);
  const result=checkCode(Array(30).fill('debugger;').join('\n'));
  assert.equal(result.findings.length,25);
  assert.equal(result.truncated,true);
});

test('server serves the local checker and only the explicit parser asset', async t=>{
  const server=createAppServer(); await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}`;
  assert.match(await (await fetch(base+'/')).text(), /코드 검사/);
  for (const path of ['/codecheck.mjs','/node_modules/acorn/dist/acorn.mjs']) {
    const res=await fetch(base+path); assert.equal(res.status,200); assert.match(res.headers.get('content-type'),/javascript/);
  }
  assert.equal((await fetch(base+'/node_modules/acorn/package.json')).status,404);
});
