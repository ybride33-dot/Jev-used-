#!/usr/bin/env node
import { think, MODES, containsSensitiveText } from '../src/thinking.mjs';
import { makeJevClient } from '../src/decisions.mjs';

const args = process.argv.slice(2);
let mode = 'deep';
if (args[0] === '--mode') { mode = args[1]; args.splice(0,2); }
if (!MODES.includes(mode) || !args.length) {
  console.error('Usage: node scripts/think.mjs [--mode standard|deep|ultra] "task"');
  process.exitCode = 2;
} else if (containsSensitiveText(args.join(' '))) {
  console.error('Task appears to contain a secret. Remove it before running.');
  process.exitCode = 2;
} else {
  try {
    const allowExternal = process.env.THINK_API_CONSENT === 'true';
    const result = await think({
      task: args.join(' '), mode, allowExternal,
      jevClient: allowExternal && process.env.TYPESAFE_API_KEY ? makeJevClient() : null,
      openaiKey: allowExternal ? process.env.OPENAI_API_KEY : '',
      openaiModel: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(`Thinking failed: ${error.message}`);
    process.exitCode = 1;
  }
}
