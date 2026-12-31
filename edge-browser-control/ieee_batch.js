#!/usr/bin/env node
/**
 * ieee_batch.js —— 按 DOI / arnumber 批量下载 IEEE Xplore 论文 PDF
 *
 * 用法:
 *   node ieee_batch.js <输出目录> <清单文件> [--dry]
 *
 * 清单文件每行一条，字段用制表符或空格分隔（# 开头为注释）:
 *   10.1109/TPEL.2022.3223941    AlKaf2023_TPEL_Hybrid-Current-Controller.pdf
 *   9960822                      （也可直接写 arnumber，文件名自动生成）
 *
 * 前置条件:
 *   1. 受控 Edge 已在 9222 端口运行，且该浏览器已登录有 IEEE 订阅权限的机构账号
 *      （CARSI / 校园 VPN / 个人订阅均可）。脚本不负责登录，只负责批量取文件。
 *   2. 依赖同目录下的 bcli.js。
 *
 * 判定逻辑:
 *   页面出现 "Sign In or Purchase" 或 "Sign in to Continue Reading" 即判定无权限，
 *   直接记为 NO_ACCESS 并跳过，不会把登录页当成 PDF 存下来。
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const BCLI = path.join(__dirname, 'bcli.js');
const TAB = '0';
const DOWNLOADS = path.join(os.homedir(), 'Downloads');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function bcli(args, { allowFail = false } = {}) {
  try {
    return execFileSync(process.execPath, [BCLI, ...args], {
      encoding: 'utf8',
      timeout: 180000,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (e) {
    if (allowFail) return (e.stdout || '') + (e.stderr || '');
    throw new Error(`bcli ${args[0]} 失败: ${(e.stderr || e.message).toString().slice(0, 300)}`);
  }
}

function js(expr) {
  return bcli(['js', TAB, expr], { allowFail: true });
}

async function goto(url, waitMs = 6000) {
  bcli(['nav', TAB, url], { allowFail: true });
  await sleep(waitMs);
}

function safeName(s) {
  return s.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 160);
}

/** 等待某个文件完成落盘（大小稳定且非 .crdownload） */
async function waitForFile(dirs, before, timeoutMs = 90000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    for (const dir of dirs) {
      if (!fs.existsSync(dir)) continue;
      const fresh = fs
        .readdirSync(dir)
        .filter((f) => !before.has(dir + '/' + f) && !f.endsWith('.crdownload') && !f.endsWith('.tmp'));
      for (const f of fresh) {
        const p = path.join(dir, f);
        let s1 = 0;
        try {
          s1 = fs.statSync(p).size;
        } catch {
          continue;
        }
        if (s1 < 1000) continue;
        await sleep(1200);
        let s2 = 0;
        try {
          s2 = fs.statSync(p).size;
        } catch {
          continue;
        }
        if (s1 === s2) return { path: p, bytes: s2 };
      }
    }
    await sleep(800);
  }
  return null;
}

function snapshot(dirs) {
  const set = new Set();
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) set.add(d + '/' + f);
  }
  return set;
}

async function resolveArn(token) {
  if (/^\d{6,9}$/.test(token)) return token;
  const doi = token.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:/i, '');
  await goto('https://doi.org/' + doi, 7000);
  const href = js('location.href');
  const m = href.match(/ieeexplore\.ieee\.org\/document\/(\d+)/);
  if (!m) throw new Error('DOI 未解析到 IEEE 页面: ' + href.slice(0, 120));
  return m[1];
}

function hasAccess() {
  const txt = js(
    "((document.querySelector('.document-main, #article, body')||document.body).innerText||'').replace(/\\s+/g,' ')"
  ).slice(0, 4000);
  if (/Sign In or Purchase|Sign in to Continue Reading|Get Access/i.test(txt)) return false;
  return true;
}

async function downloadOne(arn, outDir, name) {
  await goto(`https://ieeexplore.ieee.org/document/${arn}`, 7000);
  const title = (js('document.title') || '').replace(/\s*\|\s*IEEE.*$/i, '').trim();
  if (!hasAccess()) return { ok: false, reason: 'NO_ACCESS', title };

  const fileName = safeName(name || `${arn}_${title || 'paper'}.pdf`).replace(/\.pdf$/i, '') + '.pdf';
  const pdfUrl =
    js("(()=>{const a=document.querySelector('a[href*=\"stampPDF\"],a[href*=\"stamp/stamp.jsp\"],iframe#pdfFrame');" +
       "return a?(a.href||a.src||''):''})()") ||
    `https://ieeexplore.ieee.org/stampPDF/getPDF.jsp?tp=&arnumber=${arn}&ref=`;

  const dirs = [outDir, DOWNLOADS];
  const before = snapshot(dirs);
  const r = bcli(['dlhref', TAB, pdfUrl, outDir, fileName, '90000'], { allowFail: true });
  let got = await waitForFile(dirs, before, 90000);

  // 若落在默认下载目录，直接搬过去
  const finalPath = path.join(outDir, fileName);
  if (got && path.resolve(got.path) !== path.resolve(finalPath)) {
    try {
      fs.copyFileSync(got.path, finalPath);
      fs.unlinkSync(got.path);
      got = { path: finalPath, bytes: got.bytes };
    } catch {}
  }
  if (!got) return { ok: false, reason: 'NO_FILE', title, detail: r.slice(0, 120) };

  const head = fs.readFileSync(got.path).slice(0, 5).toString('latin1');
  if (head !== '%PDF-') {
    const snippet = fs.readFileSync(got.path).slice(0, 200).toString('utf8').replace(/\s+/g, ' ');
    fs.unlinkSync(got.path); // 不是 PDF，删掉，避免留下垃圾文件
    return { ok: false, reason: 'NOT_PDF', title, detail: snippet.slice(0, 100) };
  }
  return { ok: true, file: got.path, bytes: got.bytes, title };
}

async function main() {
  const [outDirArg, listArg] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
  if (!outDirArg || !listArg) {
    console.error('用法: node ieee_batch.js <输出目录> <清单文件> [--dry]');
    process.exit(1);
  }
  const outDir = path.resolve(outDirArg);
  fs.mkdirSync(outDir, { recursive: true });

  const lines = fs
    .readFileSync(path.resolve(listArg), 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  console.log(`共 ${lines.length} 条待处理 -> ${outDir}\n`);
  const results = [];

  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(/[\t ]+/);
    const token = parts[0];
    const name = parts.slice(1).join(' ') || null;
    process.stdout.write(`[${i + 1}/${lines.length}] ${token} ... `);
    try {
      const arn = await resolveArn(token);
      const r = await downloadOne(arn, outDir, name);
      results.push({ token, arn, ...r });
      if (r.ok) console.log(`OK  ${(r.bytes / 1048576).toFixed(2)}MB  ${path.basename(r.file)}`);
      else console.log(`FAIL ${r.reason}${r.title ? '  《' + r.title.slice(0, 40) + '》' : ''}`);
    } catch (e) {
      results.push({ token, ok: false, reason: 'ERROR', detail: e.message });
      console.log('ERROR ' + e.message.slice(0, 120));
    }
  }

  const ok = results.filter((r) => r.ok);
  console.log(`\n完成: ${ok.length}/${results.length} 成功`);
  if (ok.length < results.length) {
    console.log('未成功的条目:');
    for (const r of results.filter((x) => !x.ok)) console.log(`  - ${r.token}  ${r.reason}  ${r.detail || ''}`);
  }
  process.exitCode = ok.length === results.length ? 0 : 5;
}

main().catch((e) => {
  console.error('FATAL: ' + e.message);
  process.exit(1);
});
