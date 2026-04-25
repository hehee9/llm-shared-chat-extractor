export class ShareExtractError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ShareExtractError';
  }
}

const DEFAULT_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'accept-language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
};

export function detectShareUrl(value) {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  let match = url.match(/^https?:\/\/(?:www\.)?chatgpt\.com\/share\/([^/?#\s]+)/i);
  if (match) return { service: 'chatgpt', shareId: match[1], url: stripFragment(url) };
  match = url.match(/^https?:\/\/(?:www\.)?claude\.ai\/share\/([^/?#\s]+)/i);
  if (match) return { service: 'claude', shareId: match[1], url: stripFragment(url) };
  match = url.match(/^https?:\/\/(?:www\.)?gemini\.google\.com\/share\/([^/?#\s]+)/i);
  if (match) return { service: 'gemini', shareId: match[1], url: stripFragment(url) };
  return null;
}

function stripFragment(url) {
  const parsed = new URL(url);
  parsed.hash = '';
  return parsed.toString();
}

function requireSupported(url) {
  const parsed = detectShareUrl(url);
  if (!parsed) throw new ShareExtractError('supported URLs: chatgpt.com/share, claude.ai/share, gemini.google.com/share');
  return parsed;
}

async function fetchText(url, { referer } = {}) {
  const response = await fetch(url, { headers: { ...DEFAULT_HEADERS, accept: 'text/html,application/xhtml+xml,*/*', ...(referer ? { referer } : {}) } });
  if (!response.ok) throw new ShareExtractError(`HTTP ${response.status} for ${url}`);
  return await response.text();
}

async function fetchJson(url, { referer } = {}) {
  const response = await fetch(url, { headers: { ...DEFAULT_HEADERS, accept: 'application/json,*/*', ...(referer ? { referer } : {}) } });
  if (!response.ok) throw new ShareExtractError(`HTTP ${response.status} for ${url}`);
  return await response.json();
}

async function postForm(url, data, { referer } = {}) {
  const body = new URLSearchParams(data).toString() + '&';
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      ...DEFAULT_HEADERS,
      accept: '*/*',
      'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
      origin: new URL(url).origin,
      'x-same-domain': '1',
      ...(referer ? { referer } : {})
    },
    body
  });
  if (!response.ok) throw new ShareExtractError(`HTTP ${response.status} for ${url}`);
  return await response.text();
}

function titleFromHtml(rawHtml) {
  const match = String(rawHtml || '').match(/<title>([\s\S]*?)<\/title>/i);
  if (!match) return null;
  let title = htmlUnescape(match[1]).replace(/\s+/g, ' ').trim();
  if (title.startsWith('ChatGPT - ')) title = title.slice('ChatGPT - '.length);
  return title || null;
}

function htmlUnescape(text) {
  return String(text || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function isoTime(value) {
  if (value == null) return null;
  try {
    if (Array.isArray(value) && value.length > 0) {
      let seconds = Number(value[0]);
      if (value.length > 1 && value[1]) seconds += Number(value[1]) / 1_000_000_000;
      return Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : null;
    }
    if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value)) return value;
    const seconds = Number(value);
    return Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : null;
  } catch {
    return null;
  }
}

function makeMessage(role, content, { timestamp = null, id = null, model = null } = {}) {
  return { role, content, timestamp, id: id == null ? null : String(id), model: model == null ? null : String(model) };
}

function makeConversation(service, parsed, title, messages, metadata = {}) {
  if (!Array.isArray(messages) || messages.length === 0) throw new ShareExtractError('no visible user/final assistant messages found');
  return { service, share_id: parsed.shareId, source_url: parsed.url, title: title || parsed.shareId, messages, metadata };
}

export function extractChatGPTStreamTable(rawHtml) {
  const pattern = /streamController\.enqueue\(("(?:\\.|[^"\\])*")\)/g;
  let match;
  while ((match = pattern.exec(String(rawHtml || ''))) !== null) {
    let chunk;
    try { chunk = JSON.parse(match[1]); } catch { continue; }
    if (typeof chunk !== 'string' || chunk.trim()[0] !== '[') continue;
    try {
      const table = JSON.parse(chunk);
      if (Array.isArray(table) && table.length > 0) return table;
    } catch {}
  }
  throw new ShareExtractError('ChatGPT streamController data was not found');
}

export function decodeReactRouterTable(table) {
  const memo = new Map();
  const resolving = new Set();
  const isRefKey = key => typeof key === 'string' && /^_\d+$/.test(key);

  function decodeValue(value) {
    if (typeof value === 'number') return decodeRef(value);
    if (Array.isArray(value)) return value.map(decodeValue);
    if (value && typeof value === 'object') {
      const out = {};
      for (const [key, child] of Object.entries(value)) {
        const decodedKey = isRefKey(key) ? String(decodeRef(Number(key.slice(1)))) : key;
        out[decodedKey] = decodeValue(child);
      }
      return out;
    }
    return value;
  }

  function decodeRef(index) {
    if (index === -5) return null;
    if (typeof index !== 'number' || index < 0 || index >= table.length) return null;
    if (memo.has(index)) return memo.get(index);
    if (resolving.has(index)) return { $ref: index };
    resolving.add(index);
    const raw = table[index];
    let out;
    if (Array.isArray(raw)) {
      out = [];
      memo.set(index, out);
      out.push(...raw.map(decodeValue));
    } else if (raw && typeof raw === 'object') {
      out = {};
      memo.set(index, out);
      for (const [key, child] of Object.entries(raw)) {
        const decodedKey = isRefKey(key) ? String(decodeRef(Number(key.slice(1)))) : key;
        out[decodedKey] = decodeValue(child);
      }
    } else {
      out = raw;
      memo.set(index, out);
    }
    resolving.delete(index);
    return out;
  }

  return decodeRef(0);
}

export function getChatGPTShareData(decodedRoot) {
  const loader = decodedRoot?.loaderData || {};
  for (const [key, value] of Object.entries(loader)) {
    if (key.startsWith('routes/share.') && value?.serverResponse?.data) return value.serverResponse.data;
  }
  throw new ShareExtractError('ChatGPT share data was not found in loaderData');
}

function chatGPTContentToText(content) {
  const type = content?.content_type;
  if (type === 'text' || type === 'multimodal_text') return (content.parts || []).filter(part => typeof part === 'string').join('\n');
  if (type === 'code') {
    const text = content.text || (content.parts || []).filter(part => part != null).map(String).join('\n');
    return text ? `\`\`\`${content.language || ''}\n${text}\n\`\`\`` : '';
  }
  return '';
}

function replaceChatGPTReferences(text, references) {
  let result = String(text || '');
  if (Array.isArray(references)) {
    const replacements = [];
    for (const ref of references) {
      if (!ref || ref.type === 'sources_footnote' || typeof ref.matched_text !== 'string' || !ref.matched_text.trim()) continue;
      const urls = [];
      for (const item of ref.items || []) if (item?.url) urls.push(item.url);
      for (const url of ref.safe_urls || []) if (typeof url === 'string') urls.push(url);
      const label = ref.name || ref.alt || 'source';
      replacements.push([ref.matched_text, urls[0] ? `[${label}](${urls[0]})` : String(label)]);
    }
    replacements.sort((a, b) => b[0].length - a[0].length);
    for (const [matched, markdown] of replacements) result = result.split(matched).join(markdown);
  }
  return result.replace(/filecite([^]+)/g, '[file citation: $1]').replace(/cite([^]+)/g, '[citation: $1]');
}

async function extractChatGPT(parsed) {
  const rawHtml = await fetchText(parsed.url);
  const data = getChatGPTShareData(decodeReactRouterTable(extractChatGPTStreamTable(rawHtml)));
  const messages = [];
  for (const node of data.linear_conversation || []) {
    const message = node?.message;
    if (!message) continue;
    const metadata = message.metadata || {};
    if (metadata.is_visually_hidden_from_conversation || metadata.is_redacted) continue;
    const role = message.author?.role;
    const content = message.content || {};
    if (role === 'user') {
      const text = chatGPTContentToText(content).trim();
      if (text) messages.push(makeMessage('user', text, { timestamp: isoTime(message.create_time), id: message.id }));
    } else if (role === 'assistant' && message.channel === 'final' && ['text', 'code'].includes(content.content_type)) {
      const text = replaceChatGPTReferences(chatGPTContentToText(content), metadata.content_references).trim();
      if (text) messages.push(makeMessage('assistant', text, { timestamp: isoTime(message.create_time), id: message.id, model: metadata.model_slug || metadata.default_model_slug || data.default_model_slug }));
    }
  }
  return makeConversation('chatgpt', parsed, data.title || titleFromHtml(rawHtml) || parsed.shareId, messages, { default_model_slug: data.default_model_slug || null });
}

function stripThinkBlocks(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

async function extractClaude(parsed) {
  const apiUrl = `https://claude.ai/api/chat_snapshots/${encodeURIComponent(parsed.shareId)}?rendering_mode=messages&render_all_tools=true`;
  const data = await fetchJson(apiUrl, { referer: parsed.url });
  if (!Array.isArray(data?.chat_messages)) throw new ShareExtractError('Claude snapshot messages were not found');
  const messages = [];
  for (const raw of data.chat_messages) {
    const role = raw.sender === 'human' ? 'user' : raw.sender === 'assistant' ? 'assistant' : null;
    if (!role) continue;
    const parts = Array.isArray(raw.content) ? raw.content.filter(part => part && typeof part === 'object') : [];
    let text = '';
    if (role === 'user') {
      text = parts.filter(part => part.type === 'text').map(part => String(part.text || '')).filter(Boolean).join('\n\n').trim();
    } else {
      const toolIndices = parts.map((part, index) => ['tool_use', 'tool_result'].includes(part.type) ? index : -1).filter(index => index >= 0);
      const lastToolIndex = toolIndices.length ? Math.max(...toolIndices) : -1;
      text = parts
        .map((part, index) => part.type === 'text' && (!toolIndices.length || index >= lastToolIndex) ? stripThinkBlocks(part.text) : '')
        .filter(Boolean)
        .join('\n\n')
        .trim();
    }
    if (text) messages.push(makeMessage(role, text, { timestamp: isoTime(raw.created_at), id: raw.uuid, model: role === 'assistant' ? raw.model : null }));
  }
  return makeConversation('claude', parsed, data.snapshot_name || parsed.shareId, messages, { conversation_uuid: data.conversation_uuid || null, raw_api_url: apiUrl });
}

export function extractWizValue(rawHtml, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = String(rawHtml || '').match(new RegExp(`"${escaped}"\\s*:\\s*"([^"]+)"`));
  if (!match) throw new ShareExtractError(`Gemini WIZ_global_data.${key} was not found`);
  return match[1];
}

export function parseBatchExecuteResponse(raw, rpcid) {
  for (const line of String(raw || '').split(/\r?\n/)) {
    if (!line.startsWith('[[')) continue;
    let rows;
    try { rows = JSON.parse(line); } catch { continue; }
    for (const row of rows) {
      if (Array.isArray(row) && row.length >= 3 && row[0] === 'wrb.fr' && row[1] === rpcid) return row[2] == null ? null : JSON.parse(row[2]);
    }
  }
  throw new ShareExtractError(`Gemini batchexecute payload ${rpcid} was not found`);
}

function geminiPromptText(prompt) {
  return Array.isArray(prompt) && Array.isArray(prompt[0]) ? prompt[0].filter(item => item != null).map(String).join('\n') : '';
}

function geminiAnswerText(answerBlock) {
  if (!Array.isArray(answerBlock) || !answerBlock.length) return ['', null];
  const candidate = Array.isArray(answerBlock[0]) && answerBlock[0].length ? answerBlock[0][0] : null;
  if (!Array.isArray(candidate)) return ['', null];
  const responseId = candidate[0] == null ? null : String(candidate[0]);
  const text = Array.isArray(candidate[1]) ? candidate[1].filter(item => typeof item === 'string').join('\n') : '';
  return [text, responseId];
}

async function extractGemini(parsed) {
  const rawHtml = await fetchText(parsed.url);
  const bl = extractWizValue(rawHtml, 'cfb2h');
  const fsid = extractWizValue(rawHtml, 'FdrFJe');
  const rpcid = 'ujx1Bf';
  const query = new URLSearchParams({ rpcids: rpcid, 'source-path': `/share/${parsed.shareId}`, bl, 'f.sid': fsid, hl: 'en-US', _reqid: '325091', rt: 'c' });
  const endpoint = `https://gemini.google.com/_/BardChatUi/data/batchexecute?${query}`;
  const fReq = JSON.stringify([[[rpcid, JSON.stringify([null, parsed.shareId, [4]]), null, 'generic']]]);
  const payload = parseBatchExecuteResponse(await postForm(endpoint, { 'f.req': fReq }, { referer: parsed.url }), rpcid);
  const root = Array.isArray(payload) && payload.length ? payload[0] : null;
  if (!Array.isArray(root) || !Array.isArray(root[1])) throw new ShareExtractError('Gemini conversation turns were not found');
  const meta = Array.isArray(root[2]) ? root[2] : [];
  const messages = [];
  for (const turn of root[1]) {
    if (!Array.isArray(turn) || turn.length < 4) continue;
    const turnIds = Array.isArray(turn[0]) ? turn[0] : [];
    const timestamp = isoTime(turn.length > 4 ? turn[4] : null);
    const userText = geminiPromptText(turn[2]).trim();
    if (userText) messages.push(makeMessage('user', userText, { timestamp, id: turnIds.length > 1 ? turnIds[1] : null }));
    const [answerText, responseId] = geminiAnswerText(turn[3]);
    if (answerText.trim()) messages.push(makeMessage('assistant', answerText.trim(), { timestamp, id: responseId }));
  }
  const title = typeof meta[1] === 'string' && meta[1] ? meta[1] : (titleFromHtml(rawHtml) || parsed.shareId);
  return makeConversation('gemini', parsed, title, messages, { rpcid });
}

export async function extractShare(url) {
  const parsed = requireSupported(url);
  if (parsed.service === 'chatgpt') return await extractChatGPT(parsed);
  if (parsed.service === 'claude') return await extractClaude(parsed);
  if (parsed.service === 'gemini') return await extractGemini(parsed);
  throw new ShareExtractError(`unsupported service: ${parsed.service}`);
}

export function toMarkdown(conversation) {
  const lines = [`# ${conversation.title || conversation.share_id}`, '', `service: ${conversation.service}`, `source: ${conversation.source_url}`, ''];
  for (const [index, message] of (conversation.messages || []).entries()) {
    lines.push(`## ${index + 1}. ${message.role}`);
    if (message.timestamp) lines.push(`time: ${message.timestamp}`);
    if (message.model) lines.push(`model: ${message.model}`);
    lines.push('', message.content || '', '');
  }
  return lines.join('\n');
}
