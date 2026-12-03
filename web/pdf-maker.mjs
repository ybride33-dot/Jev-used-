/** Text-to-PDF core. Does not fetch, execute, or transmit user content. */
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const FONT_SIZE = 12;
const LINE_HEIGHT = 19;
const MAX_TEXT = 20000;
const MAX_PAGES = 40;

export function normalizePdfInput(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('PDF로 만들 글을 입력해줘.');
  if (text.length > MAX_TEXT) throw new Error('글은 최대 20,000자까지 변환할 수 있어.');
  return text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
}

/** pdfLib, fontkit and font bytes are loaded separately; dependency injection
 * makes this core testable without a browser or remote calls. */
export async function makeTextPdf(text, {pdfLib, fontkit, fontBytes} = {}) {
  const normalized = normalizePdfInput(text);
  if (!pdfLib?.PDFDocument || !fontkit || !fontBytes?.byteLength) throw new Error('PDF 도구를 불러오지 못했어.');
  const pdf = await pdfLib.PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, {subset:true});
  const charset = new Set(font.getCharacterSet());
  // Never silently replace an unsupported symbol (e.g. emoji) with a blank glyph.
  const unsupported = new Set();
  for (const char of normalized) {
    if (char !== '\n' && !charset.has(char.codePointAt(0))) unsupported.add(`U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')}`);
  }
  if (unsupported.size) throw new Error(`지원하지 않는 문자가 있어 PDF를 만들 수 없어: ${[...unsupported].slice(0,5).join(', ')}. 이모지나 특수문자를 빼고 다시 시도해줘.`);
  let page, y, count = 0;
  const addPage = () => {
    if (++count > MAX_PAGES) throw new Error('글이 너무 길어 40페이지 안에 담을 수 없어.');
    page = pdf.addPage([PAGE_WIDTH,PAGE_HEIGHT]); y = PAGE_HEIGHT - MARGIN - FONT_SIZE;
  };
  const draw = line => {
    if (!page || y < MARGIN) addPage();
    if (line) page.drawText(line, {x:MARGIN,y,size:FONT_SIZE,font});
    y -= LINE_HEIGHT;
  };
  // Wrap by Unicode code points; the accumulated width is measured by the same
  // font that is embedded. Explicit newlines and blank lines are preserved.
  for (const paragraph of normalized.split('\n')) {
    let line = '';
    for (const char of paragraph) {
      const next = line + char;
      if (line && font.widthOfTextAtSize(next,FONT_SIZE) > PAGE_WIDTH - MARGIN * 2) {
        draw(line); line = char;
      } else line = next;
    }
    draw(line);
  }
  const bytes = await pdf.save();
  return {bytes, pageCount:count};
}
