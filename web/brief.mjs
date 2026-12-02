/** Explicitly requested, free source collection. No AI, wallet or paid calls. */
import { searchWikipedia, validateWikiQuery } from './wiki.mjs';

async function searchGithubFromPreview(query) {
  const response = await fetch('/api/research', {
    method:'POST', headers:{'content-type':'application/json'},
    body:JSON.stringify({query}), signal:AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('GitHub search failed');
  const data = await response.json();
  if (!Array.isArray(data.results)) throw new Error('Invalid GitHub response');
  return data;
}

function githubItems(data) {
  if (!Array.isArray(data?.results)) throw new Error('Invalid GitHub results');
  return data.results.slice(0, 5).flatMap(item => {
    const name = typeof item?.name === 'string' ? item.name : '';
    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(name) || name.includes('..')) return [];
    return [{title:name, url:`https://github.com/${name}`, description:typeof item.description === 'string' ? item.description.slice(0,500) : ''}];
  });
}
function wikipediaItems(data, language) {
  if (!Array.isArray(data?.results)) throw new Error('Invalid Wikipedia results');
  const host = `${language}.wikipedia.org`;
  return data.results.slice(0, 5).flatMap(item => {
    try {
      const url = new URL(item.url);
      if (url.protocol !== 'https:' || url.hostname !== host || url.port || url.username || url.password || url.pathname !== '/' || !/^[1-9]\d*$/.test(url.searchParams.get('curid') || '')) return [];
      if (typeof item.title !== 'string') return [];
      return [{title:item.title.slice(0,200), url:`https://${host}/?curid=${url.searchParams.get('curid')}`, description:typeof item.extract === 'string' ? item.extract.slice(0,700) : ''}];
    } catch { return []; }
  });
}

export async function collectBrief(query, {language='ko', github=searchGithubFromPreview, wikipedia=searchWikipedia, now=()=>new Date()} = {}) {
  const term = validateWikiQuery(query);
  if (term.length > 100 || !/^[\p{L}\p{N} ._+\-]+$/u.test(term)) throw new Error('검색어는 100자 이하의 글자와 숫자로 입력해줘.');
  if (!['ko','en'].includes(language)) throw new Error('지원하지 않는 언어야.');
  const calls = [
    Promise.resolve().then(() => github(term)).then(githubItems),
    Promise.resolve().then(() => wikipedia(term, {language})).then(data => wikipediaItems(data, language)),
  ];
  const results = await Promise.allSettled(calls);
  const sources = results.map((result, i) => ({
    name:i === 0 ? 'GitHub' : (language === 'ko' ? '한국어 위키백과' : 'English Wikipedia'),
    status:result.status === 'fulfilled' ? 'ok' : 'failed',
    items:result.status === 'fulfilled' ? result.value : [],
  }));
  return {query:term, retrievedAt:now().toISOString(), sources};
}
