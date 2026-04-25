#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { extractShare, ShareExtractError, toMarkdown } from './src/index.mjs';

function parseArgs(argv) {
  const args = { format: 'json', pretty: false, output: null, url: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-o' || arg === '--output') args.output = argv[++i];
    else if (arg === '--format') args.format = argv[++i];
    else if (arg === '--pretty') args.pretty = true;
    else if (!args.url) args.url = arg;
    else throw new Error(`unknown argument: ${arg}`);
  }
  if (!args.url) throw new Error('usage: node js/cli.mjs <share-url> [-o file] [--format json|markdown] [--pretty]');
  if (!['json', 'markdown'].includes(args.format)) throw new Error('--format must be json or markdown');
  return args;
}

try {
  const args = parseArgs(process.argv.slice(2));
  const conversation = await extractShare(args.url);
  const text = args.format === 'markdown' ? toMarkdown(conversation) : JSON.stringify(conversation, null, args.pretty ? 2 : 0);
  if (args.output) {
    await mkdir(dirname(args.output), { recursive: true });
    await writeFile(args.output, text, 'utf8');
  } else {
    console.log(text);
  }
} catch (error) {
  const prefix = error instanceof ShareExtractError ? 'error' : 'fatal';
  console.error(`${prefix}: ${error.message}`);
  process.exit(error instanceof ShareExtractError ? 2 : 1);
}
