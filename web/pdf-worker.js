/* Classic worker: user input remains in this browser; all assets are same-origin. */
self.addEventListener('message', async event => {
  try {
    importScripts('/vendor/pdf-lib.min.js', '/vendor/fontkit.umd.min.js');
    const {makeTextPdf} = await import('/pdf-maker.mjs');
    const response = await fetch('/fonts/NotoSansKR.ttf', {credentials:'same-origin', redirect:'error'});
    if (!response.ok) throw new Error('한글 글꼴을 불러오지 못했어.');
    const fontBytes = await response.arrayBuffer();
    const {bytes, pageCount} = await makeTextPdf(event.data?.text, {pdfLib:self.PDFLib,fontkit:self.fontkit,fontBytes});
    self.postMessage({ok:true, bytes, pageCount}, [bytes.buffer]);
  } catch (error) {
    self.postMessage({ok:false, error:typeof error?.message === 'string' ? error.message.slice(0,250) : 'PDF 변환에 실패했어.'});
  }
});
