// Minimal JavaScript library usage example.
//
// Run from the repository root:
//
// node examples/js-usage.mjs "https://chatgpt.com/share/..."

import { extractShare } from '../js/src/index.mjs';

if (process.argv.length !== 3) {
  console.error('usage: node examples/js-usage.mjs <share-url>');
  process.exit(1);
}

const conversation = await extractShare(process.argv[2]);
console.log(`${conversation.service}: ${conversation.title}`);
console.log(`messages: ${conversation.messages.length}`);
for (const message of conversation.messages) {
  const firstLine = (message.content || '').split(/\r?\n/)[0] || '';
  console.log(`- ${message.role}: ${firstLine.slice(0, 100)}`);
}
