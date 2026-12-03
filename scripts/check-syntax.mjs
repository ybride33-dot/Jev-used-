#!/usr/bin/env node
/** Fast, no-dependency syntax gate for first-party JavaScript. Never executes files. */
import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {join,relative} from 'node:path';

const roots=['src','web','test','scripts'];
const files=[];
async function collect(dir) {
  let entries;
  try { entries=await readdir(dir,{withFileTypes:true}); }
  catch(error) { if(error.code==='ENOENT') return; throw error; }
  for(const entry of entries) {
    const path=join(dir,entry.name);
    if(entry.isDirectory()) await collect(path);
    else if(entry.isFile() && /\.m?js$/.test(entry.name)) files.push(path);
  }
}
for(const root of roots) await collect(root);
files.sort();
if(!files.length) { console.error('No JavaScript source files found.'); process.exitCode=1; }
let failed=0;
for(const file of files) {
  const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
  if(result.status!==0) {
    failed++;
    console.error(`\n${relative('.',file)}\n${result.stderr.trim() || result.error?.message || 'Syntax check failed'}`);
  }
}
if(failed) { console.error(`\n${failed}/${files.length} JavaScript files failed syntax check.`); process.exitCode=1; }
else console.log(`Syntax OK: ${files.length} JavaScript files checked without execution.`);
