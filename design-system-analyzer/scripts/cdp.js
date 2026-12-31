#!/usr/bin/env node
/**
 * cdp - minimal Chrome DevTools Protocol client for design-system-analyzer.
 * Zero dependencies. Requires Node >= 21 (global WebSocket).
 *
 * Usage:
 *   node scripts/cdp.js status
 *   node scripts/cdp.js tabs
 *   node scripts/cdp.js open <url> [--timeout ms]
 *   node scripts/cdp.js eval <file.js> [tab] [--timeout ms]
 *   node scripts/cdp.js text [tab]
 *
 * <tab> accepts "last" (most recently opened tab), an index (0,1,...),
 * a target id, a URL/title substring, or "" for the first tab.
 * Env: CDP_HOST (default 127.0.0.1), CDP_PORT (default 9222)
 */
'use strict';

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const HOST = process.env.CDP_HOST || '127.0.0.1';
const PORT = Number(process.env.CDP_PORT || 9222);
// 记住最近一次 open 的标签页，避免索引因标签页增删而漂移
const LAST_TAB_FILE = path.join(os.tmpdir(), `dsa-last-tab-${PORT}.json`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Use node:http directly so HTTP_PROXY / HTTPS_PROXY can never hijack loopback.
function httpJson(p, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: HOST, port: PORT, path: p, method, timeout: 15000 },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`HTTP ${res.statusCode} on ${p}`));
          }
          if (!body) return resolve(null);
          try {
            resolve(JSON.parse(body));
          } catch {
            resolve(body);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout on ' + p)));
    req.on('error', reject);
    req.end();
  });
}

async function isUp() {
  try {
    await httpJson('/json/version');
    return true;
  } catch {
    return false;
  }
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const t = setTimeout(() => reject(new Error('WS connect timeout')), 10000);
    ws.addEventListener('open', () => {
      clearTimeout(t);
      resolve(ws);
    });
    ws.addEventListener('error', () => {
      clearTimeout(t);
      reject(new Error('WS connection failed: ' + wsUrl));
    });
  });
}

function mkSend(ws) {
  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    let msg;
    try {
      msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
    } catch {
      return;
    }
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
  });
  return (method, params = {}, timeout = 30000) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, timeout);
      pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
}

async function pageTargets() {
  const list = await httpJson('/json/list');
  return (list || []).filter((t) => t.type === 'page');
}

async function pickTab(match) {
  const pages = await pageTargets();
  if (!pages.length) throw new Error('No page targets. Run: node scripts/cdp.js open <url>');
  if (match === 'last') {
    let id = null;
    try {
      id = JSON.parse(fs.readFileSync(LAST_TAB_FILE, 'utf8')).id;
    } catch {}
    const hit = id && pages.find((p) => p.id === id);
    if (hit) return hit;
    throw new Error('No "last" tab recorded. Run open again or pass an index.');
  }
  if (match === undefined || match === null || match === '') return pages[0];
  if (/^\d+$/.test(String(match))) {
    const i = Number(match);
    if (!pages[i]) throw new Error(`Tab index ${i} out of range (have ${pages.length})`);
    return pages[i];
  }
  const byId = pages.find((p) => p.id === match);
  if (byId) return byId;
  const hit = pages.find(
    (p) => (p.url || '').includes(match) || (p.title || '').includes(match)
  );
  if (!hit) throw new Error(`No tab matching "${match}"`);
  return hit;
}

async function withPage(match, fn) {
  const tab = await pickTab(match);
  const ws = await connect(tab.webSocketDebuggerUrl);
  const send = mkSend(ws);
  try {
    return await fn(send, tab);
  } finally {
    try {
      ws.close();
    } catch {}
  }
}

async function evaluate(send, expression) {
  const r = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error('Page JS error: ' + (d.exception?.description || d.text));
  }
  return r.result?.value;
}

async function cmdStatus() {
  if (!(await isUp())) {
    console.log(`CDP: down (port ${PORT})`);
    console.log('Start Edge with --remote-debugging-port=' + PORT + ' first (see references/setup-guide.md).');
    process.exitCode = 1;
    return;
  }
  const pages = await pageTargets();
  const v = await httpJson('/json/version');
  console.log(`CDP: up (port ${PORT}) | ${v.Browser || 'unknown'} | tabs: ${pages.length}`);
  pages.forEach((p, i) => console.log(`  [${i}] ${p.title || '(no title)'} — ${p.url}`));
}

async function cmdTabs() {
  const pages = await pageTargets();
  if (!pages.length) return console.log('(no page targets)');
  pages.forEach((p, i) => console.log(`[${i}] ${p.title || '(no title)'} — ${p.url}`));
}

async function cmdOpen(url, timeoutMs) {
  // 先开空白页再显式导航：/json/new?<url> 在部分站点（重定向链、慢站）会长期停在 about:blank
  const t = await httpJson('/json/new?' + encodeURIComponent('about:blank'), 'PUT');
  if (!t || !t.id) throw new Error('Failed to create tab');
  try {
    fs.writeFileSync(LAST_TAB_FILE, JSON.stringify({ id: t.id, url }), 'utf8');
  } catch {}
  const pages = await pageTargets();
  const idx = pages.findIndex((p) => p.id === t.id);
  console.log(`opened [${idx}] ${url}`);
  console.log('后续命令的 <tab> 建议写 last，避免标签页增删导致索引漂移');

  if (!url || url === 'about:blank') {
    console.log('ready: about:blank（未导航，跳过加载等待）');
    return;
  }

  try {
    await withPage(t.id, async (send) => {
      await send('Page.enable');
      await send('Page.navigate', { url });
    });
  } catch (e) {
    console.log('warn: Page.navigate failed, fallback to /json/new?url — ' + e.message);
  }

  const deadline = Date.now() + timeoutMs;
  const wantHost = (() => {
    try {
      return new URL(url).host;
    } catch {
      return '';
    }
  })();
  while (Date.now() < deadline) {
    try {
      const info = await withPage(t.id, (send) =>
        evaluate(
          send,
          '({href: location.href, state: document.readyState, title: document.title, chars: (document.body ? document.body.innerText.trim().length : 0)})'
        )
      );
      const href = (info && info.href) || '';
      const state = (info && info.state) || '';
      const chars = (info && info.chars) || 0;
      // 新标签页初始是 about:blank 且 readyState=complete，必须等真实导航开始
      const navigated = href && href !== 'about:blank' && (!wantHost || href.includes(wantHost));
      const loaded = state === 'complete' || state === 'interactive';
      // 重站（GitHub 等）常因长连接/懒加载长期停在 loading，此时只要已有正文即可提取
      const usable = navigated && (loaded || chars > 0);
      if (usable) {
        console.log(`ready: ${state}${loaded ? '' : '（正文已就绪，仍有后续资源加载）'} | bodyChars: ${chars} | title: ${info.title}`);
        return;
      }
    } catch {}
    await sleep(300);
  }
  console.log('warn: page did not become usable within timeout; 继续提取前请先用 text 命令确认正文');
}

async function cmdEval(file, tab) {
  const code = fs.readFileSync(file, 'utf8');
  if (!code.trim()) throw new Error('Empty probe file: ' + file);
  const out = await withPage(tab, (send) => evaluate(send, code));
  console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 2));
}

async function cmdText(tab) {
  const out = await withPage(tab, (send) => evaluate(send, 'document.body ? document.body.innerText : ""'));
  console.log(out ?? '(null)');
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  let timeoutMs = 20000;
  const args = [];
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--timeout') timeoutMs = Number(argv[++i]);
    else args.push(argv[i]);
  }

  if (!cmd || cmd === '-h' || cmd === '--help' || cmd === 'help') {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]);
    return;
  }

  if (!(await isUp()) && cmd !== 'status') {
    throw new Error(
      `CDP is down on port ${PORT}. Start Edge with --remote-debugging-port=${PORT} first ` +
        '(see references/setup-guide.md).'
    );
  }

  if (cmd === 'status') return cmdStatus();
  if (cmd === 'tabs') return cmdTabs();
  if (cmd === 'open') return cmdOpen(args[0] || 'about:blank', timeoutMs);
  if (cmd === 'eval') {
    if (!args[0]) throw new Error('Usage: cdp.js eval <file.js> [tab]');
    return cmdEval(args[0], args[1]);
  }
  if (cmd === 'text') return cmdText(args[0]);
  throw new Error('Unknown command: ' + cmd);
}

main().catch((e) => {
  console.error('ERROR: ' + e.message);
  process.exit(1);
});
