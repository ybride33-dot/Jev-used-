import { searchWikipedia } from './wiki.mjs';
import { collectBrief } from './brief.mjs';
const $ = (selector) => document.querySelector(selector);
for (const button of document.querySelectorAll('[data-example]')) button.addEventListener('click', () => { $('#task').value = button.dataset.example; $('#task').focus(); });
$('#run').addEventListener('click', async () => {
  const task = $('#task').value.trim(); const mode = document.querySelector('input[name="mode"]:checked').value;
  $('#error').textContent = ''; $('#result').hidden = true;
  if (!task) { $('#error').textContent = '먼저 부탁할 일을 적어줘!'; return; }
  $('#run').disabled = true;
  try {
    const response = await fetch('/api/think', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({task,mode}) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || '요청에 실패했어요.');
    const titles = { sign_in:'로그인 확인', search:'정보 찾기', reserve:'예약 조건 확인', report:'결과 정리', clarify:'필요한 정보 확인' };
    const descriptions = { sign_in:'승인된 로그인 수단과 대상 사이트가 필요해요.', search:'사용할 검색 도구와 출처를 확인해야 해요.', reserve:'장소, 날짜, 시간, 인원과 최종 승인이 필요해요.', report:'확인된 사실과 아직 모르는 내용을 구분해요.', clarify:'목표와 필요한 정보를 더 알려줘야 해요.' };
    const plan = $('#plan'); plan.replaceChildren();
    data.plan.steps.forEach((step,index) => { const item=document.createElement('div');item.className='step';const n=document.createElement('div');n.className='number';n.textContent=String(index+1).padStart(2,'0');const body=document.createElement('div');const title=document.createElement('b');title.textContent=titles[step.id]||step.id;const detail=document.createElement('p');detail.textContent=descriptions[step.id]||'필요한 정보를 확인해요.';body.append(title,detail);item.append(n,body);plan.append(item); });
    const warnings=$('#warnings');warnings.replaceChildren();const notes=[];
    if(mode!=='standard') notes.push('⚑ 계획과 위험을 점검했어. 외부 내용은 그대로 믿지 않아.');
    if(data.plan.steps.some(s=>s.id==='search')) notes.push('⚑ 실제 검색은 아직 실행되지 않았어. 유료 검색은 안전 점검 중이야.');
    if(data.plan.steps.some(s=>s.id==='reserve')) notes.push('⚑ 실제 예약은 지원되지 않아. 예약 전에는 반드시 확인이 필요해.');
    if(mode!=='standard' && data.review?.questions?.length) notes.push('⚑ 더 필요한 정보: ' + (data.plan.steps.some(s=>s.id==='reserve') ? '예약할 곳과 날짜·시간·인원, 최종 승인' : '구체적인 목표와 조건') + '.');
    if(mode==='ultra') notes.push('⚑ 이 화면에서는 외부 AI를 호출하지 않았어. API 연결은 별도 설정과 동의가 필요해.');
    notes.forEach(text=>{const p=document.createElement('p');p.textContent=text;warnings.append(p)});
    $('#mode-badge').textContent=({standard:'Standard',deep:'Deep Thinking',ultra:'Ultra'})[mode]; $('#result').hidden=false; $('#result').scrollIntoView({behavior:'smooth',block:'start'});
  } catch (error) { $('#error').textContent=error.message || '다시 시도해줘.'; } finally { $('#run').disabled=false; }
});

$('#research-run').addEventListener('click', async () => {
  const query = $('#research-query').value.trim();
  $('#research-error').textContent = ''; $('#research-results').hidden = true;
  if (!query) { $('#research-error').textContent = '검색할 키워드를 적어줘!'; return; }
  $('#research-run').disabled = true;
  try {
    const response = await fetch('/api/research', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query})});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '검색에 실패했어.');
    const list = $('#research-list'); list.replaceChildren();
    for (const repo of data.results) {
      const link = document.createElement('a'); link.className = 'repo'; link.href = repo.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      const title = document.createElement('b'); title.textContent = `${repo.name} ↗`;
      const description = document.createElement('p'); description.textContent = repo.description || '설명 없음';
      const meta = document.createElement('small'); meta.textContent = `★ ${repo.stars ?? '확인 불가'} · 마지막 업데이트 ${repo.updatedAt ? repo.updatedAt.slice(0, 10) : '확인 불가'}`;
      link.append(title, description, meta); list.append(link);
    }
    $('#research-meta').textContent = data.results.length ? `GitHub 공개 저장소 ${data.totalCount.toLocaleString()}개 중 최대 5개 · 검색 시각 ${new Date(data.retrievedAt).toLocaleString()}` : '일치하는 공개 저장소가 없어요.';
    $('#research-results').hidden = false;
  } catch (error) { $('#research-error').textContent = error.message || '검색에 실패했어.'; }
  finally { $('#research-run').disabled = false; }
});


$('#wiki-run').addEventListener('click', async () => {
  const query = $('#wiki-query').value.trim();
  const language = $('#wiki-language').value;
  $('#wiki-error').textContent = ''; $('#wiki-results').hidden = true;
  if (!query) { $('#wiki-error').textContent = '검색할 키워드를 적어줘!'; return; }
  $('#wiki-run').disabled = true;
  try {
    const data = await searchWikipedia(query, {language});
    const list = $('#wiki-list'); list.replaceChildren();
    for (const page of data.results) {
      const link = document.createElement('a'); link.className = 'repo'; link.href = page.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      const title = document.createElement('b'); title.textContent = `${page.title} ↗`;
      const extract = document.createElement('p'); extract.textContent = page.extract || '요약이 없어요. 원문을 확인해주세요.';
      const meta = document.createElement('small'); meta.textContent = language === 'ko' ? '한국어 위키백과' : 'English Wikipedia';
      link.append(title, extract, meta); list.append(link);
    }
    $('#wiki-meta').textContent = data.results.length ? `위키백과 문서 ${data.results.length}개` : '일치하는 문서가 없어요. 다른 검색어를 써봐!';
    $('#wiki-results').hidden = false;
  } catch (error) { $('#wiki-error').textContent = error.message || '위키백과 검색에 실패했어.'; }
  finally { $('#wiki-run').disabled = false; }
});


$('#brief-run').addEventListener('click', async () => {
  const query=$('#brief-query').value.trim(), language=$('#brief-language').value;
  $('#brief-error').textContent=''; $('#brief-results').hidden=true;
  if (!query) { $('#brief-error').textContent='조사할 주제를 적어줘!'; return; }
  $('#brief-run').disabled=true;
  try {
    const brief=await collectBrief(query,{language});
    const list=$('#brief-list'); list.replaceChildren();
    for (const source of brief.sources) {
      const heading=document.createElement('h3'); heading.className='brief-heading'; heading.textContent=source.name; list.append(heading);
      if (source.status === 'failed' || source.items.length === 0) {
        const note=document.createElement('p'); note.className='result-note'; note.textContent=source.status === 'failed' ? '이 출처는 연결하지 못했어. 나중에 다시 시도해줘.' : '일치하는 결과가 없어요.'; list.append(note); continue;
      }
      for (const item of source.items) {
        const link=document.createElement('a'); link.className='repo'; link.href=item.url; link.target='_blank'; link.rel='noopener noreferrer';
        const title=document.createElement('b'); title.textContent=item.title+' ↗';
        const detail=document.createElement('p'); detail.textContent=item.description || '설명이 없어요. 원문을 확인해주세요.';
        link.append(title,detail); list.append(link);
      }
    }
    $('#brief-meta').textContent=`주제: ${brief.query} · 검색 시각 ${new Date(brief.retrievedAt).toLocaleString()}`;
    $('#brief-results').hidden=false;
  } catch (error) { $('#brief-error').textContent=error.message || '조사에 실패했어.'; }
  finally { $('#brief-run').disabled=false; }
});


$('#code-run').addEventListener('click', async () => {
  $('#code-error').textContent=''; $('#code-results').hidden=true; $('#code-run').disabled=true;
  try {
    const { checkCode } = await import('./codecheck.mjs');
    const result=checkCode($('#code-input').value, $('#code-language').value);
    const labels={valid:'문법 검사 통과', invalid:'문법 오류 발견', unknown:'문법 검사 미완료'};
    $('#code-summary').textContent=labels[result.syntax];
    const list=$('#code-list'); list.replaceChildren();
    const add = text => {const p=document.createElement('p');p.className='result-note';p.textContent=text;list.append(p);};
    if (result.error) add(`${result.error.line ? result.error.line+'행 '+result.error.column+'열 · ' : ''}${result.error.message}`);
    if (result.metrics) add(`함수 ${result.metrics.functions}개 · 최대 복잡도 ${result.metrics.maximumComplexity} · 반복문 ${result.metrics.loops}개`);
    for (const item of result.findings) add(`${item.line}행 ${item.column}열 · ${item.message}`);
    if (result.syntax==='valid' && !result.findings.length && result.language!=='json') add('지원하는 주의 패턴이 발견되지 않았어요.');
    if (result.truncated) add('코드가 복잡하거나 결과가 많아 검사가 일부만 표시됐어요.');
    $('#code-results').hidden=false;
  } catch (error) { $('#code-error').textContent=error.message || '검사에 실패했어.'; }
  finally { $('#code-run').disabled=false; }
});


let pdfUrl = null;
$('#pdf-run').addEventListener('click', () => {
  $('#pdf-error').textContent=''; $('#pdf-result').hidden=true;
  if (pdfUrl) { URL.revokeObjectURL(pdfUrl); pdfUrl=null; }
  const text=$('#pdf-input').value;
  if (!text.trim()) { $('#pdf-error').textContent='PDF로 만들 글을 입력해줘!'; return; }
  $('#pdf-run').disabled=true;
  let worker;
  try { worker=new Worker('/pdf-worker.js'); }
  catch { $('#pdf-error').textContent='이 브라우저에서 PDF 변환을 시작하지 못했어.'; $('#pdf-run').disabled=false; return; }
  const finish=()=>{clearTimeout(timer); worker.terminate(); $('#pdf-run').disabled=false;};
  const timer=setTimeout(()=>{finish(); $('#pdf-error').textContent='변환 시간이 너무 길어졌어. 글을 줄여 다시 시도해줘.';},60000);
  worker.onerror=()=>{finish(); $('#pdf-error').textContent='PDF 변환 도구를 불러오지 못했어. 연결을 확인하고 다시 시도해줘.';};
  worker.onmessage=event=>{
    finish();
    if (!event.data?.ok) { $('#pdf-error').textContent=event.data?.error || 'PDF 변환에 실패했어.'; return; }
    pdfUrl=URL.createObjectURL(new Blob([event.data.bytes],{type:'application/pdf'}));
    $('#pdf-download').href=pdfUrl;
    $('#pdf-status').textContent=`PDF ${event.data.pageCount}페이지가 준비됐어. 아래를 눌러 저장해줘.`;
    $('#pdf-result').hidden=false;
  };
  worker.postMessage({text});
});
window.addEventListener('pagehide',()=>{if(pdfUrl) URL.revokeObjectURL(pdfUrl);});


let formattedCode = '';
$('#format-run').addEventListener('click',()=>{
  $('#format-error').textContent=''; $('#format-result').hidden=true; $('#format-run').disabled=true;
  const source=$('#format-input').value, language=$('#format-language').value;
  let worker;
  try {worker=new Worker('/code-worker.mjs',{type:'module'});}
  catch {$('#format-error').textContent='이 브라우저에서 코드 정리를 시작하지 못했어.';$('#format-run').disabled=false;return;}
  const finish=()=>{clearTimeout(timer);worker.terminate();$('#format-run').disabled=false;};
  const timer=setTimeout(()=>{finish();$('#format-error').textContent='정리 시간이 너무 길어. 코드를 줄여 다시 시도해줘.';},30000);
  worker.onerror=()=>{finish();$('#format-error').textContent='정리 모듈을 불러오지 못했어. 연결 상태를 확인해줘.';};
  worker.onmessage=event=>{
    finish();
    if(!event.data?.ok){$('#format-error').textContent=event.data?.error||'정리에 실패했어.';return;}
    formattedCode=event.data.formatted;$('#format-output').value=formattedCode;
    $('#format-status').textContent=formattedCode===source?'이미 정돈된 코드야.':'정리가 끝났어. 동작이 달라지지 않았는지 확인하고 테스트한 뒤 적용해줘.';
    $('#format-result').hidden=false;
  };
  worker.postMessage({source,language});
});
$('#format-copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(formattedCode);$('#format-status').textContent='정리된 코드를 복사했어. 적용 전에 diff와 테스트를 확인해줘.';}
  catch{$('#format-error').textContent='복사 권한이 없어. 결과 칸을 길게 눌러 직접 복사해줘.';}
});
$('#format-apply').addEventListener('click',()=>{
  $('#format-input').value=formattedCode;$('#format-status').textContent='정리 결과를 입력란에 반영했어. 저장 전 diff와 테스트를 꼭 확인해줘.';
});
