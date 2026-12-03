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
const LOOP_TYPES = new Set(['ForStatement','ForInStatement','ForOfStatement','WhileStatement','DoWhileStatement']);
const FUNCTION_TYPES = new Set(['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression']);
function children(node) {
  const result=[];
  for (const [key,value] of Object.entries(node)) {
    if (key === 'loc' || key === 'start' || key === 'end') continue;
    if (Array.isArray(value)) {
      for (const item of value) if (item && typeof item.type === 'string') result.push(item);
    } else if (value && typeof value.type === 'string') result.push(value);
  }
  return result;
}
function complexityOf(fn) {
  let score=1; const stack=[...children(fn)];
  while(stack.length) {
    const node=stack.pop(); if(FUNCTION_TYPES.has(node.type)) continue;
    if(['IfStatement','ForStatement','ForInStatement','ForOfStatement','WhileStatement','DoWhileStatement','CatchClause','ConditionalExpression'].includes(node.type)) score++;
    if(node.type==='SwitchCase' && node.test) score++;
    if(node.type==='LogicalExpression' && ['&&','||','??'].includes(node.operator)) score++;
    stack.push(...children(node));
  }
  return score;
}
function inspectAst(ast) {
  const stack=[{node:ast,loopDepth:0}], findings=[]; let visited=0,truncated=false,loopCount=0;
  const functions=[];
  const add=(item)=>{if(findings.length<MAX_FINDINGS)findings.push(item);else truncated=true;};
  while(stack.length) {
    if(++visited>MAX_NODES){truncated=true;break;}
    const {node,loopDepth}=stack.pop(); let result=null;
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'eval') {
      result=finding(node,'eval','eval 사용: 외부 입력이 코드로 실행될 수 있는지 확인해요.');
    } else if (['CallExpression','NewExpression'].includes(node.type) && node.callee.type === 'Identifier' && node.callee.name === 'Function') {
      result=finding(node,'dynamic-function','Function 생성: 문자열을 코드로 실행하는지 확인해요.');
    } else if (node.type === 'AssignmentExpression' && ['innerHTML','outerHTML'].includes(propertyName(node.left))) {
      result=finding(node,'html-assignment','HTML 직접 대입: 신뢰하지 않는 입력이 들어가면 XSS 위험이 있어요.');
    } else if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'fetch' && node.arguments[0]?.type === 'Literal' && typeof node.arguments[0].value === 'string' && /^http:\/\//i.test(node.arguments[0].value)) {
      result=finding(node,'http-fetch','암호화되지 않은 HTTP 요청: 민감한 정보를 보내지 않는지 확인해요.');
    } else if (node.type === 'DebuggerStatement') {
      result=finding(node,'debugger','debugger 문이 남아 있어요. 배포 전에 필요한지 확인해요.');
    } else if (node.type==='VariableDeclaration' && node.kind==='var') {
      result=finding(node,'var-declaration','var 대신 const 또는 let을 쓰면 변수 범위를 더 명확히 관리할 수 있어요.');
    } else if (node.type==='BinaryExpression' && ['==','!='].includes(node.operator)) {
      result=finding(node,'loose-equality','느슨한 동등 비교예요. 의도한 형변환인지 확인하고 보통은 === 또는 !==를 사용해요.');
    } else if (LOOP_TYPES.has(node.type)) {
      loopCount++;
      if(loopDepth>0) result=finding(node,'nested-loop','반복문 안에 반복문이 있어 입력이 커지면 실행 시간이 빠르게 늘 수 있어요.');
    } else if (node.type==='AwaitExpression' && loopDepth>0) {
      result=finding(node,'await-in-loop','반복문에서 await를 순차 실행해요. 독립 작업이면 Promise.all 등 병렬 처리를 검토해요.');
    }
    if(result)add(result);
    if(FUNCTION_TYPES.has(node.type)) {
      const complexity=complexityOf(node), lines=node.loc.end.line-node.loc.start.line+1;
      functions.push({complexity,lines});
      if(complexity>10)add(finding(node,'complex-function',`함수 복잡도가 ${complexity}예요. 작은 함수로 나누면 테스트와 수정이 쉬워져요.`));
      if(lines>60)add(finding(node,'long-function',`함수가 ${lines}줄이에요. 역할을 나눌지 검토해요.`));
    }
    for(const child of children(node)) stack.push({node:child,loopDepth:FUNCTION_TYPES.has(node.type)?0:loopDepth+(LOOP_TYPES.has(node.type)?1:0)});
  }
  findings.sort((a,b)=>a.line-b.line||a.column-b.column);
  return {findings,truncated,metrics:{functions:functions.length,maximumComplexity:functions.reduce((max,fn)=>Math.max(max,fn.complexity),0),loops:loopCount}};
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
