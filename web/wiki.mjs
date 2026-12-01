/** Wikipedia's anonymous, read-only search. Requests go straight from the user's
 * browser to the selected Wikipedia language, never through our server. */
const HOSTS = Object.freeze({ ko: 'ko.wikipedia.org', en: 'en.wikipedia.org' });
const SECRET_PATTERN = /\b0x[a-f0-9]{64}\b|\bsk-[a-z0-9_-]{16,}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:password|api[_ -]?key|개인키|비밀번호)\s*[:=]\s*\S+/i;

export function validateWikiQuery(input) {
  if (typeof input !== 'string') throw new Error('검색어를 입력해줘.');
  const query = input.trim().replace(/\s+/g, ' ');
  if (!query || query.length > 120) throw new Error('검색어는 1~120자로 입력해줘.');
  if (SECRET_PATTERN.test(query)) throw new Error('개인키나 비밀번호는 입력하지 마.');
  if (/[\u0000-\u001f\u007f]/.test(query)) throw new Error('검색어를 확인해줘.');
  return query;
}

export async function searchWikipedia(query, { language = 'ko', fetchImpl = globalThis.fetch, timeoutMs = 12000 } = {}) {
  const term = validateWikiQuery(query);
  const host = Object.hasOwn(HOSTS, language) ? HOSTS[language] : undefined;
  if (!host) throw new Error('지원하지 않는 언어야.');
  const url = new URL(`https://${host}/w/api.php`);
  for (const [key,value] of Object.entries({action:'query',generator:'search',gsrsearch:term,gsrlimit:'5',prop:'extracts',exintro:'1',explaintext:'1',exchars:'350',format:'json',formatversion:'2',origin:'*'})) url.searchParams.set(key,value);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url.href, {method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
    if (!res.ok) throw new Error('위키백과에 연결하지 못했어. 잠시 뒤 다시 시도해줘.');
    const data = await res.json();
    if (!data || typeof data !== 'object' || data.error || (!data.query && !data.batchcomplete) || (data.query && !Array.isArray(data.query.pages))) throw new Error('위키백과 응답을 확인할 수 없어.');
    const pages = Array.isArray(data.query?.pages) ? data.query.pages : [];
    const results = pages.slice(0,5).filter(page => Number.isSafeInteger(page.pageid) && page.pageid > 0 && typeof page.title === 'string')
      .sort((a,b) => (Number.isSafeInteger(a.index) ? a.index : 999) - (Number.isSafeInteger(b.index) ? b.index : 999))
      .map(page => ({title:page.title.slice(0,200), extract:typeof page.extract === 'string' ? page.extract.slice(0,700) : '', url:`https://${host}/?curid=${page.pageid}`}));
    return { query:term, language, results };
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('위키백과 응답이 늦어졌어. 다시 시도해줘.');
    throw error;
  } finally { clearTimeout(timeout); }
}
