import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeReactRouterTable,
  detectShareUrl,
  getChatGPTShareData,
  parseBatchExecuteResponse,
  extractWizValue
} from '../src/index.mjs';

test('detectShareUrl supports three providers', () => {
  assert.equal(detectShareUrl('https://chatgpt.com/share/abc?x=1').service, 'chatgpt');
  assert.equal(detectShareUrl('https://claude.ai/share/abc').shareId, 'abc');
  assert.equal(detectShareUrl('https://gemini.google.com/share/abc#frag').url, 'https://gemini.google.com/share/abc');
  assert.equal(detectShareUrl('https://example.com/share/abc'), null);
});

test('decodeReactRouterTable restores ChatGPT loader data', () => {
  const table = [
    { loaderData: 1 },
    { 'routes/share.abc': 2 },
    { serverResponse: 3 },
    { data: 4 },
    { title: 5, linear_conversation: 6 },
    'Fixture title',
    []
  ];
  const data = getChatGPTShareData(decodeReactRouterTable(table));
  assert.equal(data.title, 'Fixture title');
});

test('parseBatchExecuteResponse extracts Gemini RPC payload', () => {
  const rpcPayload = ['ok'];
  const payload = [['wrb.fr', 'ujx1Bf', JSON.stringify(rpcPayload), null]];
  const parsed = parseBatchExecuteResponse(`)]}'\n${JSON.stringify(payload)}`, 'ujx1Bf');
  assert.deepEqual(parsed, rpcPayload);
});

test('extractWizValue reads Gemini global data', () => {
  assert.equal(extractWizValue('{"cfb2h":"abc"}', 'cfb2h'), 'abc');
});
