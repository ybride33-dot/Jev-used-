import {formatCode} from '/codeformat.mjs';
self.addEventListener('message',async event=>{
  try { self.postMessage({ok:true,formatted:await formatCode(event.data?.source,event.data?.language)}); }
  catch(error) { self.postMessage({ok:false,error:String(error?.message||'코드 정리에 실패했어.').slice(0,250)}); }
});
