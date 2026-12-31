#!/usr/bin/env node
/**
 * 九分学长考雅机考平台 —— 作答数据抓取器（只读）
 *
 * 仅发起 GET 请求，不修改账号内任何数据。
 *
 * 用法:
 *   node capture.mjs --out ./xxgg-answers
 *   node capture.mjs --out ./xxgg-answers --months 24 --keep-raw
 *   node capture.mjs --token eyJ... --out ./xxgg-answers
 *   node capture.mjs --user-data "%APPDATA%\\xxgg-electron" --out ./xxgg-answers
 *
 * 目标应用: 九分学长考雅机考平台（安装目录如 D:\雅思\xxgg-ielts，域 www.9fnnn.com）
 *
 * 退出码: 0 成功 / 2 找不到可用 token / 3 接口不可达
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/* ----------------------------- 参数 ----------------------------- */
const argv = process.argv.slice(2);
const arg = (name, def = null) => {
  const i = argv.indexOf('--' + name);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};
const flag = (name) => argv.includes('--' + name);

const BASE = arg('base', 'https://www.9fnnn.com/api').replace(/\/$/, '');
const MONTHS = Math.max(1, Math.min(60, parseInt(arg('months', '12'), 10) || 12));
const OUT = path.resolve(arg('out', path.join(process.cwd(), 'xxgg-answers')));
const KEEP_RAW = flag('keep-raw');
const HISTORY_MODES = ['regular']; // 服务端仅接受 regular；spelling_recall 等值返回 PRACTICE_HISTORY_MODE_INVALID
const PAGE_SIZE = 50;
const CONCURRENCY = 4;

let TOKEN = arg('token', process.env.XXGG_TOKEN || '');

/* --------------------------- 工具函数 --------------------------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowMonth = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const shiftMonth = (base, delta) => {
  const [y, m] = base.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

function saveRaw(kind, id, data) {
  if (!KEEP_RAW) return;
  const dir = path.join(OUT, 'raw', kind);
  fs.mkdirSync(dir, { recursive: true });
  const safe = String(id).replace(/[^\w.-]/g, '_') || 'index';
  fs.writeFileSync(path.join(dir, `${safe}.json`), JSON.stringify(data, null, 2));
}

class ApiError extends Error {
  constructor(msg, code, status) { super(msg); this.code = code; this.status = status; }
}

async function api(p, qs, { retries = 2, soft = true } = {}) {
  const url = BASE + p + (qs && Object.keys(qs).length ? '?' + new URLSearchParams(qs).toString() : '');
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 20000);
      const res = await fetch(url, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', token: TOKEN, 'Cache-Control': 'no-cache' },
        signal: ctl.signal,
      });
      clearTimeout(timer);
      const text = await res.text();
      let body;
      try { body = JSON.parse(text); } catch { throw new ApiError(`non-JSON (HTTP ${res.status})`, null, res.status); }

      const code = body?.code;
      const ok = code === 200 || code === '200';
      if (ok) return body.data;
      if (code === 401 || code === '401') {
        throw new ApiError(body.msg || body.message || 'unauthorized', code, res.status);
      }
      if (soft) return null;
      throw new ApiError(body.msg || body.message || `code=${code}`, code, res.status);
    } catch (e) {
      lastErr = e;
      if (e instanceof ApiError && String(e.code) === '401') throw e; // 鉴权失败不重试
      if (attempt < retries) await sleep(350 * (attempt + 1));
    }
  }
  if (!soft) throw lastErr;
  console.warn(`    ! ${p} -> ${lastErr?.message}`);
  return null;
}

/* ------------------------- Token 自动发现 ------------------------- */
/* 本机可能同时装有其它的雅思类 Electron 应用（例如「雅思哥机考软件」，域 ieltsbro.com），
 * 它们的 Local Storage 里同样存 JWT。若不加区分地扫，可能读到别的平台的账号。
 * 目标应用（九分学长考雅机考平台）会在 userData 下写 logs/startup.log（含 "event":"app-ready"），
 * 其它应用不写该文件，以此判身份；新装、尚未启动过的环境用已知目录名兜底。 */

const USER_DATA = arg('user-data', process.env.XXGG_USER_DATA || '');
const KNOWN_USER_DATA = ['xxgg-electron', 'xxgg-ielts', '九分学长考雅机考平台'];

function roamingDir() {
  return process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
}

function looksLikeTarget(root) {
  const logFile = path.join(root, 'logs', 'startup.log');
  if (!fs.existsSync(logFile)) return false;
  try {
    const s = fs.readFileSync(logFile).toString('latin1');
    return s.includes('"event":"app-ready"') && s.includes('"appVersion"');
  } catch { return false; }
}

function collectUserData() {
  if (USER_DATA) {
    const root = path.resolve(USER_DATA);
    const ldb = path.join(root, 'Local Storage', 'leveldb');
    const list = fs.existsSync(ldb) ? [{ root, name: path.basename(root), target: true, dir: ldb }] : [];
    return { all: list, targets: list };
  }
  const base = roamingDir();
  let entries = [];
  try { entries = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return { all: [], targets: [] }; }

  const all = [];
  for (const e of entries) {
    const root = path.join(base, e.name);
    const ldb = path.join(root, 'Local Storage', 'leveldb');
    if (!fs.existsSync(ldb)) continue;
    const target = looksLikeTarget(root) || KNOWN_USER_DATA.includes(e.name);
    all.push({ root, name: e.name, target, dir: ldb });
  }
  return { all, targets: all.filter((d) => d.target) };
}

function scanTokens() {
  const { all, targets } = collectUserData();
  if (!all.length) return [];
  // 识别出目标应用时，只采信它的 token，避免读到同机其它雅思 App 的账号
  const restrict = targets.length > 0;
  if (!restrict) console.warn(`  ! 未识别出目标应用目录，退化为扫描全部 ${all.length} 个目录（token 仍需通过练习接口校验）`);

  const found = [];
  const skipped = new Set();
  for (const app of all) {
    const local = [];
    let files = [];
    try { files = fs.readdirSync(app.dir).filter((f) => /\.(log|ldb)$/.test(f)); } catch { continue; }
    for (const f of files) {
      const full = path.join(app.dir, f);
      let stat;
      try { stat = fs.statSync(full); } catch { continue; }
      const buf = fs.readFileSync(full);
      for (const enc of ['latin1', 'utf16le']) {
        const s = buf.toString(enc);
        for (const m of s.matchAll(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g)) {
          local.push({ token: m[0], app: app.name, file: f, mtime: stat.mtimeMs });
        }
      }
    }
    if (restrict && !app.target) { if (local.length) skipped.add(app.name); continue; }
    found.push(...local);
  }
  if (skipped.size) console.log(`  · 已跳过非目标应用的数据目录: ${[...skipped].join(', ')}`);

  // 新文件优先，去重
  const seen = new Set();
  return found
    .sort((a, b) => b.mtime - a.mtime)
    .filter((c) => (seen.has(c.token) ? false : (seen.add(c.token), true)));
}

function decodeJwt(token) {
  try {
    const [, payload] = token.split('.');
    const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
  } catch { return {}; }
}

/** 从 token 中读出账号标识，便于用户确认抓的是哪个账号（服务端接口不返回 userno） */
function accountOf(token) {
  const c = decodeJwt(token);
  return {
    userid: c.userid ?? c.userId ?? null,
    userno: c.userno ?? null,
    tokenExp: c.exp ? new Date(c.exp * 1000).toISOString() : null,
  };
}

async function resolveToken() {
  if (TOKEN) {
    const ok = await api('/practice/v1/me/practice-stats', {}, { retries: 0, soft: true });
    if (ok) return { token: TOKEN, source: '--token / XXGG_TOKEN', account: accountOf(TOKEN) };
    console.warn('  ! 指定的 token 对练习接口无效（可能已过期或属于账号域而非练习域），转为自动发现');
    TOKEN = '';
  }
  const cands = scanTokens();
  if (!cands.length) return null;
  console.log(`  发现 ${cands.length} 个候选 token，逐一校验…`);
  for (const c of cands) {
    TOKEN = c.token;
    const ok = await api('/practice/v1/me/practice-stats', {}, { retries: 0, soft: true });
    if (ok) return { token: c.token, source: `${c.app}/${c.file}`, account: accountOf(c.token) };
    TOKEN = '';
  }
  return null;
}

/* ----------------------------- 抓取 ----------------------------- */
const warnings = [];

async function fetchHistory(months) {
  const days = new Set();
  const endBase = nowMonth();
  for (let off = 0; off < months; off += 12) {
    const count = Math.min(12, months - off);
    const endMonth = shiftMonth(endBase, -off);
    const win = await api('/practice/v1/me/practice-history/calendar-window', {
      endMonth, monthCount: String(count), historyMode: HISTORY_MODES[0],
    });
    for (const m of win?.months || []) {
      for (const d of m.days || []) if (d.hasRecords) days.add(d.date);
    }
  }
  const sorted = [...days].sort();
  console.log(`  日历: ${sorted.length} 天有记录`);
  return sorted;
}

async function fetchDayRecords(date) {
  const out = [];
  for (const mode of HISTORY_MODES) {
    let pageNo = 1, totalPages = 1;
    do {
      const page = await api('/practice/v1/me/practice-history/records', {
        date, pageNo: String(pageNo), pageSize: String(PAGE_SIZE),
        historyMode: mode, includeEntryModes: 'memory_link,spelling_recall',
      });
      if (!page) break;
      for (const r of page.records || []) out.push(r);
      totalPages = Number(page.totalPages) || 1;
      pageNo++;
    } while (pageNo <= totalPages && pageNo <= 40);
  }
  return out;
}

function collectTargets(records) {
  const targets = new Map();
  const push = (t, ctx) => {
    if (!t || !t.type) return;
    const key = `${t.type}:${t.attemptId || t.unitId || ''}`;
    if (!t.attemptId) return;
    if (!targets.has(key)) targets.set(key, { ...t, ctx });
  };
  for (const r of records) {
    push(r.reviewTarget, { date: r.completedAt, channel: r.channel, title: r.titleZh || r.displayTitle || r.titleEn });
    for (const it of r.items || []) {
      push(it.reviewTarget, { date: r.completedAt, channel: it.channel || r.channel, title: it.zh || it.en, part: it.part });
    }
  }
  return [...targets.values()];
}

async function fetchAttempts(targets) {
  const results = { practice: {}, spelling: {} };
  const queue = [...targets];
  let done = 0, failed = 0;

  async function worker() {
    while (queue.length) {
      const t = queue.shift();
      done++;
      try {
        if (t.type === 'single_attempt') {
          const id = t.attemptId;
          const detail = await api(`/practice/v1/results/${encodeURIComponent(id)}`, {});
          const review = await api(`/practice/v1/results/${encodeURIComponent(id)}/review`, {});
          if (detail || review) {
            results.practice[id] = { target: t, detail, review };
            saveRaw('practice', id, { detail, review });
          } else failed++;
        } else if (t.type === 'spelling_recall_attempt') {
          const id = t.attemptId;
          const detail = await api(`/practice/v1/spelling-recall/attempts/${encodeURIComponent(id)}`, {});
          const review = await api(`/practice/v1/spelling-recall/attempts/${encodeURIComponent(id)}/review`, {});
          if (detail || review) {
            results.spelling[id] = { target: t, detail, review };
            saveRaw('spelling', id, { detail, review });
          } else failed++;
        }
      } catch (e) {
        failed++;
        warnings.push(`评阅抓取失败 ${t.type}/${t.attemptId}: ${e.message}`);
      }
      if (done % 5 === 0) process.stdout.write(`    进度 ${done}/${targets.length}\n`);
      await sleep(120);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(1, targets.length)) }, worker));
  console.log(`  评阅: 成功 ${Object.keys(results.practice).length + Object.keys(results.spelling).length}, 失败 ${failed}`);
  return results;
}

async function fetchWrongWords() {
  const all = [];
  let offset = 0;
  const limit = 100;
  for (let i = 0; i < 50; i++) {
    const page = await api('/practice/v1/spelling-recall/wrong-words', { offset: String(offset), limit: String(limit) });
    if (!page) break;
    all.push(...(page.words || []));
    if (!page.hasMore || !(page.words || []).length) break;
    offset += limit;
    await sleep(120);
  }
  console.log(`  错词本: ${all.length} 条`);
  return all;
}

async function fetchWriting() {
  const albums = await api('/practice/v1/units/writing/albums', {});
  const albumList = Array.isArray(albums) ? albums : albums?.albums || [];
  const attempts = {};
  for (const album of albumList) {
    const albumId = album.id || album.albumId;
    if (!albumId) continue;
    const units = await api(`/practice/v1/units/writing/albums/${encodeURIComponent(albumId)}/units`, {});
    const unitList = Array.isArray(units) ? units : units?.units || [];
    for (const u of unitList) {
      const unitId = u.id || u.unitId;
      if (!unitId) continue;
      const latest = await api('/practice/v1/units/writing/attempts/latest', { unitId });
      if (!latest) continue;
      const attemptId = latest?.attempt?.attemptId || latest?.attemptId || latest?.attempt?.id;
      let review = null;
      if (attemptId) review = await api(`/practice/v1/units/writing/attempts/${encodeURIComponent(attemptId)}/review`, {});
      attempts[unitId] = { unit: u, latest, review };
      saveRaw('writing', unitId, { unit: u, latest, review });
      await sleep(120);
    }
  }
  console.log(`  写作: ${Object.keys(attempts).length} 个单元有作答`);
  return attempts;
}

/* ----------------------------- 主流程 ----------------------------- */
(async () => {
  const t0 = Date.now();
  fs.mkdirSync(OUT, { recursive: true });
  console.log(`目标: ${BASE}`);
  console.log(`输出: ${OUT}`);

  console.log('\n[1/6] 解析登录态…');
  const resolved = await resolveToken();
  if (!resolved) {
    console.error('\n✗ 未找到可用 token。请先打开「九分学长考雅机考平台」并保持登录，然后重试；');
    console.error('  或手动传入: --token <jwt>');
    process.exit(2);
  }
  TOKEN = resolved.token;
  const account = resolved.account || accountOf(TOKEN);
  console.log(`  ✓ token 可用（来源: ${resolved.source}）`);
  console.log(`  ✓ 账号: userno=${account.userno ?? '-'} userid=${account.userid ?? '-'} token有效期至 ${account.tokenExp ?? '-'}`);

  console.log('\n[2/6] 拉取账号概览…');
  const stats = await api('/practice/v1/me/practice-stats', {});
  const entitlements = await api('/practice/v1/me/feature-entitlements', {});
  console.log(`  ✓ 统计: 听力 ${stats?.listening?.attempted ?? 0} 题 / 阅读 ${stats?.reading?.attempted ?? 0} 题（服务端 attempted 计的是题目数，不是套数）`);

  console.log('\n[3/6] 扫描练习日历…');
  const dates = await fetchHistory(MONTHS);

  console.log('\n[4/6] 拉取历史记录…');
  const records = [];
  const seen = new Set();
  for (const d of dates) {
    const rows = await fetchDayRecords(d);
    for (const r of rows) {
      const k = `${r.recordId}|${r.completedAt}`;
      if (seen.has(k)) continue;
      seen.add(k);
      records.push(r);
    }
    process.stdout.write(`  · ${d} -> 累计 ${records.length}\n`);
    await sleep(120);
  }

  console.log('\n[5/6] 拉取逐题评阅…');
  const targets = collectTargets(records);
  const attempts = await fetchAttempts(targets);

  console.log('\n[6/6] 拉取错词本与写作…');
  const wrongWords = await fetchWrongWords();
  const writing = await fetchWriting();

  const dataset = {
    meta: {
      capturedAt: new Date().toISOString(),
      baseUrl: BASE,
      monthsScanned: MONTHS,
      account,
      tool: 'xxgg-ielts-answer-export',
      readOnly: true,
    },
    stats,
    entitlements,
    dates,
    records,
    practiceAttempts: attempts.practice,
    spellingAttempts: attempts.spelling,
    wrongWords,
    writingAttempts: writing,
    warnings,
  };

  const outFile = path.join(OUT, 'dataset.json');
  fs.writeFileSync(outFile, JSON.stringify(dataset, null, 2));

  const qCount = countQuestions(dataset);
  console.log(`\n✓ 完成，用时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`  记录 ${records.length} 条 | 试卷 ${Object.keys(attempts.practice).length} 份 | 题目 ${qCount} 道 | 拼写 ${Object.keys(attempts.spelling).length} 次 | 错词 ${wrongWords.length} 个`);
  console.log(`  → ${outFile}`);
  if (warnings.length) console.log(`  ⚠ ${warnings.length} 条警告（见 dataset.json 的 warnings）`);
  if (!records.length) {
    console.log('\n提示: 该账号在扫描区间内没有任何练习记录，所以产物是空表（这不是脚本故障）。');
    console.log('  · 若刚装客户端：先在「九分学长考雅机考平台」里做几套题再重跑');
    console.log('  · 若练习在其它账号：在新账号登录后重跑（当前账号见上方的 userno）');
  }
})().catch((e) => {
  console.error('\n✗ 抓取失败:', e.message);
  if (/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(e.message)) process.exit(3);
  process.exit(1);
});

function countQuestions(ds) {
  let n = 0;
  for (const a of Object.values(ds.practiceAttempts)) {
    const p = a.review?.resultParts || a.detail?.parts || [];
    for (const part of p) for (const g of part.groups || []) n += (g.questions || []).length;
  }
  return n;
}
