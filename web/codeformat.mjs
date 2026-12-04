/** Local-only formatter; Prettier parses and prints source without evaluating it. */
import * as prettier from '../node_modules/prettier/standalone.mjs';
import babel from '../node_modules/prettier/plugins/babel.mjs';
import estree from '../node_modules/prettier/plugins/estree.mjs';
import typescript from '../node_modules/prettier/plugins/typescript.mjs';
import html from '../node_modules/prettier/plugins/html.mjs';
import postcss from '../node_modules/prettier/plugins/postcss.mjs';
import markdown from '../node_modules/prettier/plugins/markdown.mjs';

const FORMATS = Object.freeze({
  javascript:{parser:'babel',plugins:[babel,estree]},
  typescript:{parser:'typescript',plugins:[typescript,estree]},
  json:{parser:'json',plugins:[babel,estree]},
  html:{parser:'html',plugins:[html]},
  css:{parser:'css',plugins:[postcss]},
  markdown:{parser:'markdown',plugins:[markdown]},
});
const MAX_LENGTH=30000;
export async function formatCode(source, language='javascript') {
  if(typeof source!=='string'||!source.trim()) throw new Error('정리할 코드를 입력해줘.');
  if(source.length>MAX_LENGTH) throw new Error('코드는 최대 30,000자까지 정리할 수 있어.');
  const config=FORMATS[language];
  if(!config) throw new Error('지원하지 않는 코드 형식이야.');
  try {
    const formatted=await prettier.format(source,{...config,printWidth:80,tabWidth:2,useTabs:false,semi:true,singleQuote:true,trailingComma:'all',endOfLine:'lf'});
    if(typeof formatted!=='string'||formatted.length>MAX_LENGTH*2) throw new Error('정리 결과가 너무 길어.');
    return formatted;
  } catch(error) {
    if(error?.message?.includes('너무 길어')) throw error;
    const location=Number.isInteger(error?.loc?.start?.line)?`${error.loc.start.line}행 ${error.loc.start.column+1}열 · `:'';
    throw new Error(`${location}문법을 읽지 못해 정리할 수 없어. 괄호, 따옴표와 구문을 확인해줘.`);
  }
}
export const supportedCodeFormats=Object.freeze(Object.keys(FORMATS));
