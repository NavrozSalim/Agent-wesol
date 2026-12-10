// Local proxy for Claude Code: passes every request to Anthropic as normal, and when Anthropic
// answers 429 (usage limit reached) it re-sends the same request to free OpenRouter models
// until the limit resets. No dependencies; needs Node 18+.
//
// Point Claude Code at it with ANTHROPIC_BASE_URL=http://127.0.0.1:3457 (claude-auto.ps1 does this).
// Settings live in %USERPROFILE%\.claude-fallback\ (openrouter.key, config.json, proxy.log).

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

// FALLBACK_HOST=0.0.0.0 is only for running inside Docker, where the container network is private.
// On a normal PC keep the default so nothing outside this machine can use the proxy.
const PORT = Number(process.env.FALLBACK_PORT || 3457);
const HOST = process.env.FALLBACK_HOST || '127.0.0.1';
const ANTHROPIC = 'https://api.anthropic.com';
const OPENROUTER = 'https://openrouter.ai/api';
const DIR = process.env.FALLBACK_DIR || path.join(os.homedir(), '.claude-fallback');
const KEY_FILE = path.join(DIR, 'openrouter.key');
const CONFIG_FILE = path.join(DIR, 'config.json');
const LOG_FILE = path.join(DIR, 'proxy.log');

// Free OpenRouter models with tool support, tried in order (list checked 2026-12-10).
const DEFAULT_CONFIG = {
  models: [
    'nvidia/nemotron-3-ultra-550b-a55b:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'google/gemma-4-31b-it:free',
    'meta/muse-ember-1.1:free',
  ],
  // Used when Anthropic's 429 does not say when the limit resets.
  defaultCooldownMinutes: 30,
};

fs.mkdirSync(DIR, { recursive: true });
if (!fs.existsSync(CONFIG_FILE)) fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2));

// FALLBACK_MODELS (comma-separated) overrides the model list in config.json.
function config() {
  let cfg;
  try { cfg = { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) }; }
  catch { cfg = { ...DEFAULT_CONFIG }; }
  const envModels = (process.env.FALLBACK_MODELS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (envModels.length) cfg.models = envModels;
  return cfg;
}

function openRouterKey() {
  const fromEnv = (process.env.OPENROUTER_API_KEY || '').trim();
  if (fromEnv) return fromEnv;
  try { return fs.readFileSync(KEY_FILE, 'utf8').trim(); } catch { return ''; }
}

function log(msg) {
  const line = `${new Date().toISOString()} ${msg}`;
  console.log(line);
  try { fs.appendFileSync(LOG_FILE, line + '\n'); } catch {}
}

// While this is in the future, /v1/messages calls skip Anthropic and go straight to the free models.
let fallbackUntil = 0;
const inFallback = () => Date.now() < fallbackUntil;

const DROP_REQ = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'keep-alive', 'accept-encoding']);
const DROP_RES = new Set(['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'keep-alive']);

function forwardHeaders(h) {
  const out = {};
  for (const [k, v] of Object.entries(h)) if (!DROP_REQ.has(k.toLowerCase()) && v !== undefined) out[k] = Array.isArray(v) ? v.join(', ') : v;
  return out;
}

function sendFetchResponse(r, res, extra = {}) {
  const headers = {};
  r.headers.forEach((v, k) => { if (!DROP_RES.has(k)) headers[k] = v; });
  res.writeHead(r.status, { ...headers, ...extra });
  if (!r.body) return res.end();
  Readable.fromWeb(r.body).pipe(res);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function resetTimeFrom(r) {
  const now = Date.now();
  const unified = Number(r.headers.get('anthropic-ratelimit-unified-reset'));
  if (unified && unified * 1000 > now) return unified * 1000;
  const retryAfter = Number(r.headers.get('retry-after'));
  if (retryAfter > 0) return now + Math.max(60, retryAfter) * 1000;
  return now + config().defaultCooldownMinutes * 60_000;
}

// Claude's thinking blocks carry Anthropic signatures other providers reject, and server tools
// (web search etc.) only exist on Anthropic, so both are removed before the request goes out.
// Anthropic-only settings are dropped too, and so is metadata (it carries your device/account ids).
const toBlocks = (content) => (Array.isArray(content) ? content : [{ type: 'text', text: String(content ?? '') }]);

function cleanForOpenRouter(body) {
  for (const k of ['thinking', 'context_management', 'output_config', 'metadata', 'container', 'mcp_servers', 'service_tier']) delete body[k];

  if (Array.isArray(body.tools)) {
    body.tools = body.tools
      .filter((t) => (!t.type || t.type === 'custom') && t.name !== 'DeferredToolPlaceholder')
      .map(({ defer_loading, ...t }) => t);
    if (body.tools.length === 0) { delete body.tools; delete body.tool_choice; }
  }

  if (Array.isArray(body.messages)) {
    // Claude Code sends mid-conversation `role: "system"` messages, which only Anthropic accepts.
    // Their text is appended to the end of the nearest user turn (after any tool_result blocks).
    const out = [];
    let pending = [];
    const reminder = (m) => toBlocks(m.content)
      .filter((b) => b.type === 'text')
      .map((b) => ({ type: 'text', text: `<system-reminder>\n${b.text}\n</system-reminder>` }));
    for (const m of body.messages) {
      if (m.role === 'system') {
        const last = out[out.length - 1];
        if (last && last.role === 'user') last.content = [...toBlocks(last.content), ...reminder(m)];
        else pending.push(...reminder(m));
        continue;
      }
      const msg = { ...m, content: toBlocks(m.content) };
      msg.content = msg.content
        .filter((b) => b.type !== 'thinking' && b.type !== 'redacted_thinking')
        .map((b) => (b.type === 'tool_result' && Array.isArray(b.content)
          ? { ...b, content: b.content.map((c) => (c.type === 'tool_reference' ? { type: 'text', text: `Tool loaded: ${c.tool_name}` } : c)) }
          : b));
      if (msg.role === 'user' && pending.length) { msg.content.push(...pending); pending = []; }
      if (msg.content.length === 0) msg.content = [{ type: 'text', text: '(continued)' }];
      const last = out[out.length - 1];
      if (last && last.role === msg.role) last.content.push(...msg.content); // keep user/assistant alternating
      else out.push(msg);
    }
    if (pending.length) {
      const last = out[out.length - 1];
      if (last && last.role === 'user') last.content.push(...pending);
      else out.push({ role: 'user', content: pending });
    }
    body.messages = out;
  }
  return body;
}

// Free models return thinking blocks with an empty signature. Once the conversation goes back
// to Anthropic those would be rejected, so they are removed (and thinking is switched off for
// that one request, since Anthropic expects signed thinking before tool calls when it is on).
function cleanForAnthropic(bodyBuf) {
  let body;
  try { body = JSON.parse(bodyBuf.toString('utf8')); } catch { return bodyBuf; }
  if (!Array.isArray(body.messages)) return bodyBuf;
  let stripped = false;
  for (const m of body.messages) {
    if (!Array.isArray(m.content)) continue;
    const kept = m.content.filter((b) => !(b.type === 'thinking' && !b.signature));
    if (kept.length !== m.content.length) {
      stripped = true;
      m.content = kept.length ? kept : [{ type: 'text', text: '(continued)' }];
    }
  }
  if (!stripped) return bodyBuf;
  delete body.thinking;
  log('removed unsigned thinking from free-model turns before sending to Anthropic');
  return Buffer.from(JSON.stringify(body));
}

async function sendToFreeModels(pathname, bodyBuf, res) {
  const key = openRouterKey();
  if (pathname.startsWith('/v1/messages/count_tokens')) {
    // OpenRouter has no token-count endpoint; a rough estimate is enough for Claude Code.
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ input_tokens: Math.ceil(bodyBuf.length / 4) }));
  }
  const body = cleanForOpenRouter(JSON.parse(bodyBuf.toString('utf8')));
  let last = null;
  for (const model of config().models) {
    body.model = model;
    const r = await fetch(`${OPENROUTER}/v1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'anthropic-version': '2023-06-01',
        authorization: `Bearer ${key}`,
        'x-title': 'Claude Code fallback',
      },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      log(`free model answered: ${model}`);
      return sendFetchResponse(r, res, { 'x-claude-fallback-model': model });
    }
    const text = await r.text();
    log(`free model ${model} failed ${r.status}: ${text.slice(0, 200).replace(/sk-or-[\w-]+/g, '[key]')}`);
    // Keep the last rejected request on disk (local only) so a format problem can be diagnosed.
    try { fs.writeFileSync(path.join(DIR, 'last-failed-request.json'), JSON.stringify(body, null, 2)); } catch {}
    last = { status: r.status, text };
  }
  // A plain 400 with a clear message, so Claude Code shows the reason instead of "model not found".
  let reason = last?.text || '';
  try { reason = JSON.parse(reason).error?.message || reason; } catch {}
  res.writeHead(400, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: `Claude limit reached and all free fallback models failed. Last error: ${reason.slice(0, 300)}` } }));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://local');
    if (url.pathname === '/__fallback') {
      if (req.method === 'POST' && url.searchParams.get('mode') === 'on') fallbackUntil = Date.now() + 60 * 60_000;
      if (req.method === 'POST' && url.searchParams.get('mode') === 'off') fallbackUntil = 0;
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({
        fallback: inFallback(),
        fallbackUntil: inFallback() ? new Date(fallbackUntil).toLocaleString() : null,
        keySet: Boolean(openRouterKey()),
        models: config().models,
      }, null, 2));
    }

    const bodyBuf = ['GET', 'HEAD'].includes(req.method) ? null : await readBody(req);
    const isMessages = url.pathname.startsWith('/v1/messages');

    if (isMessages && inFallback() && openRouterKey()) return await sendToFreeModels(url.pathname, bodyBuf, res);

    const outBody = isMessages && bodyBuf ? cleanForAnthropic(bodyBuf) : bodyBuf;
    const r = await fetch(ANTHROPIC + req.url, { method: req.method, headers: forwardHeaders(req.headers), body: outBody });

    if (r.status === 429 && isMessages && openRouterKey()) {
      const text = await r.text();
      fallbackUntil = resetTimeFrom(r);
      log(`Anthropic limit hit (429): ${text.slice(0, 200)} -> free models until ${new Date(fallbackUntil).toLocaleString()}`);
      return await sendToFreeModels(url.pathname, bodyBuf, res);
    }
    if (r.status === 429 && isMessages) log('Anthropic limit hit (429) but no OpenRouter key is set; passing the error through.');
    return sendFetchResponse(r, res);
  } catch (err) {
    log(`proxy error: ${err?.message || err}`);
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ type: 'error', error: { type: 'api_error', message: `fallback proxy: ${err?.message || err}` } }));
  }
});

server.listen(PORT, HOST, () => {
  log(`Claude fallback proxy on http://${HOST}:${PORT} | OpenRouter key ${openRouterKey() ? 'set' : 'NOT set (run set-openrouter-key.ps1)'}`);
});
