/** Free, read-only repository research. Only the fixed public GitHub search API
 * is contacted; no authentication, wallet, model API or write action is used.
 */
import { containsSensitiveText } from './thinking.mjs';

const ENDPOINT = 'https://api.github.com/search/repositories';
const MAX_BYTES = 262144;

export function validateQuery(query) {
  if (typeof query !== 'string') throw new Error('검색어를 입력해줘.');
  const value = query.trim().replace(/\s+/g, ' ');
  if (!value || value.length > 100) throw new Error('검색어는 1~100자로 입력해줘.');
  if (containsSensitiveText(value)) throw new Error('개인키나 비밀번호는 입력하지 마.');
  // Avoid accepting arbitrary GitHub search operators, URLs or control characters.
  if (!/^[\p{L}\p{N} ._+\-]+$/u.test(value)) throw new Error('검색어에는 글자와 숫자만 입력해줘.');
  return value;
}

async function boundedJson(response) {
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > MAX_BYTES) throw new Error('GitHub response too large');
  if (!response.body) throw new Error('Missing GitHub response');
  const reader = response.body.getReader();
  const chunks = []; let total = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) { await reader.cancel(); throw new Error('GitHub response too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function searchGithub(query, { fetchImpl = globalThis.fetch, now = () => new Date(), timeoutMs = 10000 } = {}) {
  const value = validateQuery(query);
  const url = new URL(ENDPOINT);
  url.searchParams.set('q', `${value} in:name,description,topics`);
  url.searchParams.set('sort', 'stars');
  url.searchParams.set('order', 'desc');
  url.searchParams.set('per_page', '5');
  const response = await fetchImpl(url.href, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'Jev-Research/1.0', 'x-github-api-version':'2022-11-28' },
    redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    if (response.status === 403 || response.status === 429) throw new Error('GitHub 검색 한도에 도달했어. 조금 뒤에 다시 시도해줘.');
    throw new Error('GitHub 검색에 실패했어. 잠시 뒤 다시 시도해줘.');
  }
  const data = await boundedJson(response);
  if (!Array.isArray(data.items) || typeof data.total_count !== 'number') throw new Error('GitHub 검색 응답을 확인할 수 없어.');
  const results = data.items.slice(0, 5).flatMap((item) => {
    const name = typeof item?.full_name === 'string' ? item.full_name : '';
    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(name) || name.includes('..')) return [];
    const description = typeof item.description === 'string' ? item.description.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 500) : '';
    return [{ name, url:`https://github.com/${name}`, description,
      stars:Number.isSafeInteger(item.stargazers_count) && item.stargazers_count >= 0 ? item.stargazers_count : null,
      updatedAt: typeof item.updated_at === 'string' && !Number.isNaN(Date.parse(item.updated_at)) ? item.updated_at : null }];
  });
  return { query:value, source:'GitHub public repository search', sourceUrl:url.href, retrievedAt:now().toISOString(), totalCount:data.total_count, incomplete:!!data.incomplete_results, results };
}
