/** Local-only, non-executing syntax and narrow heuristic checks. */
import { parse } from '../node_modules/acorn/dist/acorn.mjs';

const MAX_LENGTH = 30000;
const MAX_NODES = 20000;
const MAX_FINDINGS = 25;

function finding(node, rule, message) {
  return {rule, message, line:node.loc.start.line, column:node.loc.start.column + 1};
}
function propertyName(member) {
  if (member?.type !== 'MemberExpression') return null;
  if (!member.computed && member.property.type === 'Identifier') return member.property.name;
  if (member.computed && member.property.type === 'Literal' && typeof member.property.value === 'string') return member.property.value;
  return null;
}
function inspectAst(ast) {
  const stack = [ast], findings = []; let visited = 0, truncated = false;
  while (stack.length) {
    if (++visited > MAX_NODES) { truncated = true; break; }
    const node = stack.pop();
    let result = null;
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'eval') {
      result = finding(node, 'eval', 'eval 사용: 외부 입력이 코드로 실행될 수 있는지 확인해요.');
    } else if (['CallExpression','NewExpression'].includes(node.type) && node.callee.type === 'Identifier' && node.callee.name === 'Function') {
      result = finding(node, 'dynamic-function', 'Function 생성: 문자열을 코드로 실행하는지 확인해요.');
    } else if (node.type === 'AssignmentExpression' && ['innerHTML','outerHTML'].includes(propertyName(node.left))) {
      result = finding(node, 'html-assignment', 'HTML 직접 대입: 신뢰하지 않는 입력이 들어가면 XSS 위험이 있어요.');
    } else if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'fetch' && node.arguments[0]?.type === 'Literal' && typeof node.arguments[0].value === 'string' && /^http:\/\//i.test(node.arguments[0].value)) {
      result = finding(node, 'http-fetch', '암호화되지 않은 HTTP 요청: 민감한 정보를 보내지 않는지 확인해요.');
    } else if (node.type === 'DebuggerStatement') {
      result = finding(node, 'debugger', 'debugger 문이 남아 있어요. 배포 전에 필요한지 확인해요.');
    }
    if (result) {
      if (findings.length < MAX_FINDINGS) findings.push(result);
      else truncated = true;
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (const child of value) if (child && typeof child.type === 'string') stack.push(child);
      } else if (value && typeof value === 'object' && typeof value.type === 'string') stack.push(value);
    }
  }
  findings.sort((a,b) => a.line - b.line || a.column - b.column);
  return {findings, truncated};
}

export function checkCode(code, language = 'javascript-module') {
  if (typeof code !== 'string' || !code.trim()) throw new Error('검사할 코드를 입력해줘.');
  if (code.length > MAX_LENGTH) throw new Error('코드는 최대 30,000자까지 검사할 수 있어.');
  if (!['javascript-module','javascript-script','json'].includes(language)) throw new Error('지원하지 않는 형식이야.');
  if (language === 'json') {
    try { JSON.parse(code); return {language, syntax:'valid', findings:[], truncated:false}; }
    catch (error) { return {language, syntax:'invalid', error:{message:'JSON 문법 오류: '+String(error.message).slice(0,160)}, findings:[], truncated:false}; }
  }
  let ast;
  try {
    ast = parse(code, {ecmaVersion:'latest', sourceType:language === 'javascript-module' ? 'module' : 'script', locations:true});
  } catch (error) {
    if (!(error instanceof SyntaxError)) return {language, syntax:'unknown', error:{message:'코드가 너무 복잡해 문법을 확인하지 못했어요.'}, findings:[], truncated:true};
    return {language, syntax:'invalid', error:{message:'JavaScript 문법 오류: '+String(error.message).slice(0,160), line:error.loc?.line, column:Number.isInteger(error.loc?.column) ? error.loc.column + 1 : undefined}, findings:[], truncated:false};
  }
  return {language, syntax:'valid', ...inspectAst(ast)};
}
