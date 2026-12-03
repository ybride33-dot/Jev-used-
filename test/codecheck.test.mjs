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

test('reports measurable complexity, nested loops, sequential awaits, and code style hotspots', () => {
  const source = `async function process(items) {\n  var total = 0;\n  for (const item of items) {\n    if (item && item.ok) {\n      await save(item);\n      for (const child of item.children) total += child.value;\n    }\n  }\n  return total == 0 ? null : total;\n}`;
  const result=checkCode(source);
  assert.equal(result.syntax,'valid');
  assert.equal(result.metrics.functions,1);
  assert.equal(result.metrics.loops,2);
  assert.equal(result.metrics.maximumComplexity,6);
  for(const rule of ['var-declaration','nested-loop','await-in-loop','loose-equality']) assert.ok(result.findings.some(f=>f.rule===rule),`expected ${rule}`);
  const branches=Array.from({length:12},(_,i)=>`if (x === ${i}) { x++; }`).join('\n');
  const complex=checkCode(`function tangled(x) { ${branches} return x; }`);
  assert.ok(complex.metrics.maximumComplexity>10);
  assert.ok(complex.findings.some(f=>f.rule==='complex-function'));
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
