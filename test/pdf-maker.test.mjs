import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {makeTextPdf, normalizePdfInput} from '../web/pdf-maker.mjs';
import {createAppServer} from '../src/server.mjs';

const fontBytes = await readFile(new URL('../web/fonts/NotoSansKR.ttf',import.meta.url));
const deps={pdfLib:{PDFDocument},fontkit,fontBytes};

test('generates a real PDF with embedded Korean font and long content wraps into pages', async () => {
  const text='안녕하세요! Hello 한글 PDF 123\n'+'테스트 문장\n'.repeat(60);
  const {bytes,pageCount}=await makeTextPdf(text,deps);
  assert.equal(Buffer.from(bytes).subarray(0,5).toString(),'%PDF-');
  assert.ok(pageCount > 1);
  const pdf=await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(),pageCount);
});

test('validates before creating a PDF and refuses unsupported glyphs and excessive pages', async () => {
  assert.throws(()=>normalizePdfInput('   '),/입력/);
  assert.throws(()=>normalizePdfInput('x'.repeat(20001)),/20,000/);
  assert.equal(normalizePdfInput('a\r\nb\tc'),'a\nb    c');
  await assert.rejects(()=>makeTextPdf('안녕 😀',deps),/지원하지 않는 문자/);
  await assert.rejects(()=>makeTextPdf('\n'.repeat(3000)+'a',deps),/40페이지/);
});

test('fixed PDF assets are served and unrelated node_modules paths remain private', async t => {
  const server=createAppServer(); await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}`;
  assert.match(await (await fetch(base+'/')).text(),/글을 PDF로 만들기/);
  for(const path of ['/pdf-worker.js','/pdf-maker.mjs','/vendor/pdf-lib.min.js','/vendor/fontkit.umd.min.js','/fonts/NotoSansKR.ttf']) {
    const res=await fetch(base+path); assert.equal(res.status,200); await res.arrayBuffer();
  }
  assert.equal((await fetch(base+'/node_modules/pdf-lib/package.json')).status,404);
});
