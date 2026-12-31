#!/usr/bin/env node
/**
 * bcli - zero-dependency Edge/Chromium control over the DevTools Protocol.
 * Requires Node >= 21 (global WebSocket). No npm install needed.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const HOST = process.env.CDP_HOST || '127.0.0.1';
const PORT = process.env.CDP_PORT || '9222';
const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
];
const PROFILE_DIR =
  process.env.CDP_PROFILE || path.join(os.homedir(), '.agent-browser', 'edge-profile');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Uses node:http directly so that HTTP_PROXY / HTTPS_PROXY in the environment
// can never hijack loopback traffic (undici's fetch would honour them).
function cdpHttp(p, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: HOST, port: Number(PORT), path: p, method, timeout: 15000 },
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
    await cdpHttp('/json/version');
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
  const list = await cdpHttp('/json/list');
  return (list || []).filter((t) => t.type === 'page');
}

async function pickTab(match) {
  const pages = await pageTargets();
  if (!pages.length) throw new Error('No page targets. Run: bcli open <url>');
  if (match === undefined || match === null || match === '') return pages[0];
  if (/^\d+$/.test(String(match))) {
    const i = Number(match);
    if (!pages[i]) throw new Error(`Tab index ${i} out of range (have ${pages.length})`);
    return pages[i];
  }
  const hit = pages.find((p) => (p.url || '').includes(match) || (p.title || '').includes(match));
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

async function withBrowser(fn) {
  const v = await cdpHttp('/json/version');
  const ws = await connect(v.webSocketDebuggerUrl);
  const send = mkSend(ws);
  try {
    return await fn(send);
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

async function ensureStarted(show = true) {
  if (await isUp()) return;
  const exe = EDGE_CANDIDATES.find((p) => fs.existsSync(p));
  if (!exe) throw new Error('Edge not found. Set CDP_EXE to the browser executable.');
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  const args = [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE_DIR}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-features=msEdgeSidebarV2',
  ];
  if (!show) args.push('--headless=new');
  args.push('about:blank');
  const child = spawn(process.env.CDP_EXE || exe, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: false,
  });
  child.unref();
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    if (await isUp()) return;
  }
  throw new Error('Browser did not expose CDP port ' + PORT);
}

const HELP = `bcli <command> [args]

Lifecycle
  status                          Show CDP status and tab count
  start [--headless]              Launch browser with remote debugging
  stop                            Close the browser (Browser.close)
  profiles                        Print profile dir in use

Tabs
  tabs                            List page targets (index, title, url)
  open <url>                      Open new tab, print its index
  close <tab>                     Close tab
  nav <tab> <url>                 Navigate in tab
  back <tab>                      History back

Read
  text <tab> [selector]           innerText of page or element
  html <tab> [selector]           outerHTML of page or element
  js <tab> <expression>           Evaluate JS, print JSON result
  attr <tab> <selector> <name>    Read attribute
  shot <tab> <file.png>           Screenshot to file

Act
  click <tab> <selector>          Scroll into view + click
  type <tab> <selector> <text>    Focus, set value, fire input; \\n = Enter
  wait <tab> <selector> [ms]      Wait until selector exists
  waittext <tab> <text> [ms]      Wait until body text contains text

Download
  dl <tab> <selector> <dir>       Set download dir, click, report saved file
  dlwait <tab> <dir> [ms]         Wait for a new completed file in dir

<tab> accepts an index (0,1,...), a URL/title substring, or "" for the first tab.
Env: CDP_PORT, CDP_HOST, CDP_PROFILE, CDP_EXE
`;

async function main() {
  const [cmd, ...a] = process.argv.slice(2);
  if (!cmd || cmd === '-h' || cmd === '--help' || cmd === 'help') {
    process.stdout.write(HELP);
    return;
  }

  if (cmd === 'status') {
    if (!(await isUp())) {
      console.log('CDP: down (port ' + PORT + ')');
      return;
    }
    const v = await cdpHttp('/json/version');
    const pages = await pageTargets();
    console.log(`CDP: up  ${v.Browser}  tabs=${pages.length}  profile=${PROFILE_DIR}`);
    return;
  }

  if (cmd === 'start') {
    await ensureStarted(!a.includes('--headless'));
    const v = await cdpHttp('/json/version');
    console.log('CDP: up  ' + v.Browser + '  profile=' + PROFILE_DIR);
    return;
  }

  if (cmd === 'stop') {
    if (!(await isUp())) return console.log('already down');
    await withBrowser((send) => send('Browser.close'));
    console.log('closed');
    return;
  }

  if (cmd === 'profiles') {
    console.log(PROFILE_DIR);
    return;
  }

  if (cmd === 'tabs') {
    const pages = await pageTargets();
    pages.forEach((p, i) => console.log(`[${i}] ${p.title}  ${p.url}`));
    if (!pages.length) console.log('(no page targets)');
    return;
  }

  if (cmd === 'open') {
    const url = a[0] || 'about:blank';
    const r = await cdpHttp('/json/new?' + encodeURIComponent(url), 'PUT');
    const pages = await pageTargets();
    const idx = pages.findIndex((p) => p.id === r.id);
    console.log(`opened [${idx}] ${url}`);
    return;
  }

  if (cmd === 'close') {
    const t = await pickTab(a[0]);
    await cdpHttp('/json/close/' + t.id);
    console.log('closed tab');
    return;
  }

  if (cmd === 'nav') {
    await withPage(a[0], async (send) => {
      await send('Page.enable');
      await send('Page.navigate', { url: a[1] });
    });
    console.log('navigating -> ' + a[1]);
    return;
  }

  if (cmd === 'back') {
    await withPage(a[0], (send) => evaluate(send, 'history.back()'));
    return;
  }

  if (cmd === 'text') {
    const sel = a[1];
    const out = await withPage(a[0], (send) =>
      evaluate(
        send,
        sel
          ? `(()=>{const e=document.querySelector(${JSON.stringify(sel)});return e?e.innerText:null})()`
          : 'document.body.innerText'
      )
    );
    console.log(out ?? '(null)');
    return;
  }

  if (cmd === 'html') {
    const sel = a[1];
    const out = await withPage(a[0], (send) =>
      evaluate(
        send,
        sel
          ? `(()=>{const e=document.querySelector(${JSON.stringify(sel)});return e?e.outerHTML:null})()`
          : 'document.documentElement.outerHTML'
      )
    );
    console.log(out ?? '(null)');
    return;
  }

  if (cmd === 'js') {
    const out = await withPage(a[0], (send) => evaluate(send, a[1]));
    console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 2));
    return;
  }

  if (cmd === 'attr') {
    const out = await withPage(a[0], (send) =>
      evaluate(
        send,
        `(()=>{const e=document.querySelector(${JSON.stringify(a[1])});return e?e.getAttribute(${JSON.stringify(
          a[2]
        )}):null})()`
      )
    );
    console.log(out ?? '(null)');
    return;
  }

  if (cmd === 'shot') {
    const file = path.resolve(a[1]);
    await withPage(a[0], async (send) => {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    });
    console.log('saved ' + file);
    return;
  }

  if (cmd === 'click') {
    const out = await withPage(a[0], (send) =>
      evaluate(
        send,
        `(()=>{const e=document.querySelector(${JSON.stringify(
          a[1]
        )});if(!e)return 'NOT_FOUND';e.scrollIntoView({block:'center'});e.click();return 'OK'})()`
      )
    );
    console.log(out);
    return;
  }

  if (cmd === 'type') {
    const raw = a[2] ?? '';
    const submit = raw.endsWith('\n');
    const val = submit ? raw.slice(0, -1) : raw;
    const out = await withPage(a[0], async (send) => {
      const r = await evaluate(
        send,
        `(()=>{const e=document.querySelector(${JSON.stringify(
          a[1]
        )});if(!e)return 'NOT_FOUND';e.focus();e.value=${JSON.stringify(
          val
        )};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return 'OK'})()`
      );
      if (r === 'OK' && submit) {
        await send('Input.dispatchKeyEvent', {
          type: 'rawKeyDown',
          windowsVirtualKeyCode: 13,
          nativeVirtualKeyCode: 13,
          key: 'Enter',
          code: 'Enter',
        });
        await send('Input.dispatchKeyEvent', {
          type: 'keyUp',
          windowsVirtualKeyCode: 13,
          nativeVirtualKeyCode: 13,
          key: 'Enter',
          code: 'Enter',
        });
      }
      return r;
    });
    console.log(out);
    return;
  }

  if (cmd === 'wait') {
    const sel = a[1];
    const ms = Number(a[2] || 20000);
    const t0 = Date.now();
    let ok = false;
    while (Date.now() - t0 < ms) {
      try {
        ok = await withPage(a[0], (send) =>
          evaluate(send, `!!document.querySelector(${JSON.stringify(sel)})`)
        );
      } catch {
        ok = false;
      }
      if (ok) break;
      await sleep(500);
    }
    console.log(ok ? 'FOUND after ' + (Date.now() - t0) + 'ms' : 'TIMEOUT ' + ms + 'ms');
    if (!ok) process.exitCode = 2;
    return;
  }

  if (cmd === 'waittext') {
    const needle = a[1];
    const ms = Number(a[2] || 20000);
    const t0 = Date.now();
    let ok = false;
    while (Date.now() - t0 < ms) {
      try {
        ok = await withPage(a[0], (send) =>
          evaluate(send, `document.body.innerText.includes(${JSON.stringify(needle)})`)
        );
      } catch {
        ok = false;
      }
      if (ok) break;
      await sleep(500);
    }
    console.log(ok ? 'FOUND after ' + (Date.now() - t0) + 'ms' : 'TIMEOUT ' + ms + 'ms');
    if (!ok) process.exitCode = 2;
    return;
  }

  if (cmd === 'dl' || cmd === 'dlwait' || cmd === 'grab' || cmd === 'dlnav' || cmd === 'dlhref') {
    let tabArg = a[0];
    let dir, selector = null, grabUrl = null, grabName = null;
    if (cmd === 'dl') {
      selector = a[1];
      dir = path.resolve(a[2]);
    } else if (cmd === 'grab' || cmd === 'dlhref') {
      grabUrl = a[1];
      dir = path.resolve(a[2]);
      grabName = a[3] || null;
    } else if (cmd === 'dlnav') {
      grabUrl = a[1];
      dir = path.resolve(a[2]);
    } else {
      dir = path.resolve(a[1]);
    }
    fs.mkdirSync(dir, { recursive: true });
    const before = new Set(fs.readdirSync(dir));
    await withBrowser((send) =>
      send('Browser.setDownloadBehavior', {
        behavior: 'allow',
        downloadPath: dir,
        eventsEnabled: true,
      })
    ).catch(() => {});
    // Page-level fallback: some Edge builds ignore the browser-level setting.
    await withPage(tabArg, (send) =>
      send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dir })
    ).catch(() => {});
    if (cmd === 'grab') {
      const nameJs = grabName
        ? JSON.stringify(grabName)
        : `(decodeURIComponent(new URL(${JSON.stringify(
            grabUrl
          )}).pathname.split('/').filter(Boolean).pop()||'download.bin')||'download.bin')`;
      const r = await withPage(tabArg, (send) =>
        evaluate(
          send,
          `(async()=>{try{
             const r=await fetch(${JSON.stringify(grabUrl)},{credentials:'include'});
             if(!r.ok) return 'HTTP '+r.status+' '+r.headers.get('content-type');
             const ct=r.headers.get('content-type')||'';
             const b=await r.blob();
             if(b.size<2000) return 'TOO_SMALL '+b.size+' '+ct;
             const a=document.createElement('a');
             a.href=URL.createObjectURL(b);
             a.download=${nameJs};
             document.body.appendChild(a);a.click();a.remove();
             return 'OK '+b.size+' '+ct;
           }catch(e){return 'ERR '+e.message}})()`
        )
      );
      console.log('grab: ' + r);
      if (String(r).startsWith('HTTP') || String(r).startsWith('ERR')) process.exitCode = 3;
    } else if (cmd === 'dlhref') {
      const r = await withPage(tabArg, (send) =>
        evaluate(
          send,
          `(()=>{try{
             const a=document.createElement('a');
             a.href=${JSON.stringify(grabUrl)};
             ${grabName ? `a.download=${JSON.stringify(grabName)};` : ''}
             a.style.display='none';
             document.body.appendChild(a);a.click();a.remove();
             return 'CLICKED';
           }catch(e){return 'ERR '+e.message}})()`
        )
      );
      console.log('dlhref: ' + r);
    } else if (cmd === 'dlnav') {
      await withPage(tabArg, async (send) => {
        await send('Page.enable');
        await send('Page.navigate', { url: grabUrl });
      });
      console.log('navigating -> ' + grabUrl);
    } else if (selector) {
      const r = await withPage(tabArg, (send) =>
        evaluate(
          send,
          `(()=>{const e=document.querySelector(${JSON.stringify(
            selector
          )});if(!e)return 'NOT_FOUND';e.scrollIntoView({block:'center'});e.click();return 'OK'})()`
        )
      );
      console.log('click: ' + r);
      if (r === 'NOT_FOUND') process.exitCode = 3;
    }
    const waitIdx = cmd === 'dl' ? 3 : cmd === 'grab' || cmd === 'dlhref' ? 4 : 2;
    const ms = Number(a[waitIdx] || 120000);
    const t0 = Date.now();
    let done = null;
    while (Date.now() - t0 < ms) {
      const now = fs.readdirSync(dir).filter((f) => !before.has(f) && !f.endsWith('.crdownload'));
      const partial = fs.readdirSync(dir).filter((f) => f.endsWith('.crdownload'));
      if (now.length) {
        const f = now[now.length - 1];
        const p = path.join(dir, f);
        const s1 = fs.statSync(p).size;
        await sleep(1500);
        const s2 = fs.statSync(p).size;
        if (s1 === s2 && s1 > 0) {
          done = { file: p, bytes: s2 };
          break;
        }
      } else if (partial.length) {
        console.log('downloading: ' + partial.join(', '));
      }
      await sleep(700);
    }
    if (done) console.log(`SAVED ${done.file} (${done.bytes} bytes)`);
    else {
      console.log('NO FILE after ' + ms + 'ms');
      process.exitCode = 4;
    }
    return;
  }

  throw new Error('Unknown command: ' + cmd + '\n\n' + HELP);
}

main().catch((e) => {
  console.error('ERROR: ' + e.message);
  process.exit(1);
});
