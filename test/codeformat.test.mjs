import test from 'node:test';
import assert from 'node:assert/strict';
import {formatCode,supportedCodeFormats} from '../web/codeformat.mjs';
import {createAppServer} from '../src/server.mjs';

test('formats JavaScript, TypeScript, JSON, HTML, CSS and Markdown locally',async()=>{
  assert.deepEqual(supportedCodeFormats,['javascript','typescript','json','html','css','markdown']);
  const cases=[
    ['javascript','const hello=(name)=>{return "hi "+name};',"const hello = (name) => {\n  return 'hi ' + name;\n};\n"],
    ['typescript','const add=(a:number,b:number)=>a+b','const add = (a: number, b: number) => a + b;\n'],
    ['json','{"a":1,"b":[2,3]}','{ "a": 1, "b": [2, 3] }\n'],
    ['html','<main><h1>Hello</h1><p>World</p></main>','<main>\n  <h1>Hello</h1>\n  <p>World</p>\n</main>\n'],
    ['css','a{color:red;margin:0}',"a {\n  color: red;\n  margin: 0;\n}\n"],
    ['markdown','# title\n\n- one\n- two','# title\n\n- one\n- two\n'],
  ];
  for(const [language,source,expected] of cases) assert.equal(await formatCode(source,language),expected,language);
});

test('is idempotent and refuses bad syntax, unsupported formats and oversized input',async()=>{
  const formatted=await formatCode('const x={a:1}', 'javascript');
  assert.equal(await formatCode(formatted,'javascript'),formatted);
  await assert.rejects(()=>formatCode('const = ;','javascript'),/문법/);
  await assert.rejects(()=>formatCode('x','python'),/지원/);
  await assert.rejects(()=>formatCode('x'.repeat(30001)),/30,000/);
  await assert.rejects(()=>formatCode('  '),/입력/);
});

test('serves only exact first-party formatter assets',async t=>{
  const server=createAppServer(); await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}`;
  for(const path of ['/codeformat.mjs','/code-worker.mjs','/node_modules/prettier/standalone.mjs','/node_modules/prettier/plugins/typescript.mjs']) {
    const res=await fetch(base+path); assert.equal(res.status,200,path); await res.arrayBuffer();
  }
  assert.equal((await fetch(base+'/node_modules/prettier/package.json')).status,404);
});
