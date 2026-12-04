import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { think, MODES, containsSensitiveText } from './thinking.mjs';
import { searchGithub, validateQuery } from './research.mjs';

const files = {
  '/': ['../web/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['../web/app.js', 'text/javascript; charset=utf-8'],
  '/wiki.mjs': ['../web/wiki.mjs', 'text/javascript; charset=utf-8'],
  '/brief.mjs': ['../web/brief.mjs', 'text/javascript; charset=utf-8'],
  '/codecheck.mjs': ['../web/codecheck.mjs', 'text/javascript; charset=utf-8'],
  '/codeformat.mjs': ['../web/codeformat.mjs', 'text/javascript; charset=utf-8'],
  '/code-worker.mjs': ['../web/code-worker.mjs', 'text/javascript; charset=utf-8'],
  '/node_modules/prettier/standalone.mjs': ['../node_modules/prettier/standalone.mjs', 'text/javascript; charset=utf-8'],
  '/node_modules/prettier/plugins/babel.mjs': ['../node_modules/prettier/plugins/babel.mjs', 'text/javascript; charset=utf-8'],
  '/node_modules/prettier/plugins/estree.mjs': ['../node_modules/prettier/plugins/estree.mjs', 'text/javascript; charset=utf-8'],
  '/node_modules/prettier/plugins/typescript.mjs': ['../node_modules/prettier/plugins/typescript.mjs', 'text/javascript; charset=utf-8'],
  '/node_modules/prettier/plugins/html.mjs': ['../node_modules/prettier/plugins/html.mjs', 'text/javascript; charset=utf-8'],
  '/node_modules/prettier/plugins/postcss.mjs': ['../node_modules/prettier/plugins/postcss.mjs', 'text/javascript; charset=utf-8'],
  '/node_modules/prettier/plugins/markdown.mjs': ['../node_modules/prettier/plugins/markdown.mjs', 'text/javascript; charset=utf-8'],
  '/pdf-maker.mjs': ['../web/pdf-maker.mjs', 'text/javascript; charset=utf-8'],
  '/pdf-worker.js': ['../web/pdf-worker.js', 'text/javascript; charset=utf-8'],
  '/vendor/pdf-lib.min.js': ['../node_modules/pdf-lib/dist/pdf-lib.min.js', 'text/javascript; charset=utf-8'],
  '/vendor/fontkit.umd.min.js': ['../node_modules/@pdf-lib/fontkit/dist/fontkit.umd.min.js', 'text/javascript; charset=utf-8'],
  '/fonts/NotoSansKR.ttf': ['../web/fonts/NotoSansKR.ttf', 'font/ttf'],
  '/node_modules/acorn/dist/acorn.mjs': ['../node_modules/acorn/dist/acorn.mjs', 'text/javascript; charset=utf-8'],
  '/style.css': ['../web/style.css', 'text/css; charset=utf-8'],
};
const headers = {
  'Content-Security-Policy': "default-src 'self'; connect-src 'self' https://ko.wikipedia.org https://en.wikipedia.org; object-src 'none'; base-uri 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store',
};
function json(res, code, data) {
  res.writeHead(code, {...headers, 'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
}
async function readJson(req) {
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 12000) throw new Error('Request is too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function createAppServer({ search = searchGithub } = {}) {
  return createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      if (req.method === 'GET' && files[pathname]) {
        const [path, type] = files[pathname];
        const content = await readFile(new URL(path, import.meta.url));
        res.writeHead(200, {...headers, 'Content-Type':type});
        return res.end(content);
      }
      if (req.method === 'POST' && pathname === '/api/research') {
        if (!(req.headers['content-type'] ?? '').startsWith('application/json')) return json(res, 415, {error:'JSON 요청이 필요해요.'});
        const body = await readJson(req);
        let query;
        try { query = validateQuery(body.query); } catch (error) { return json(res, 400, {error:error.message}); }
        try { return json(res, 200, await search(query)); }
        catch { return json(res, 502, {error:'GitHub 검색에 실패했어요. 검색 한도나 연결 상태를 확인하고 나중에 다시 시도해줘.'}); }
      }
      if (req.method === 'POST' && pathname === '/api/think') {
        if (!(req.headers['content-type'] ?? '').startsWith('application/json')) return json(res, 415, {error:'JSON 요청이 필요해요.'});
        const body = await readJson(req);
        if (typeof body.task !== 'string' || !body.task.trim() || body.task.length > 4000 || !MODES.includes(body.mode)) return json(res, 400, {error:'작업과 모드를 확인해주세요.'});
        if (containsSensitiveText(body.task)) return json(res, 400, {error:'개인키나 비밀번호는 입력하지 마세요.'});
        // Public preview never uses server-side credentials or makes paid calls.
        const result = await think({task:body.task, mode:body.mode, allowExternal:false});
        return json(res, 200, result);
      }
      json(res, 404, {error:'Not found'});
    } catch {
      json(res, 400, {error:'요청을 처리하지 못했어요.'});
    }
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  createAppServer().listen(port, '0.0.0.0', () => console.log(`Jev preview listening on ${port}`));
}
