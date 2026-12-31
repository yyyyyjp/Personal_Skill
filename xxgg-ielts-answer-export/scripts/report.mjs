#!/usr/bin/env node
/**
 * 把 capture.mjs 产出的 dataset.json 归一化为 AI 可分析的数据集。
 *
 * 产出（默认写入 <indir>）:
 *   questions.jsonl   一行一道题：题干、选项、我的答案、正确答案、对错、解析、原文定位句
 *   groups.jsonl      一行一个题组：指令、题干块内容、音频地址
 *   passages.jsonl    一行一个 part 的原文（按句索引，可与 questions 的 sentenceIndex 对齐）
 *   attempts.jsonl    一行一次作答：渠道、日期、题数、正确率、用时
 *   spelling.jsonl    一行一个拼写词
 *   writing.jsonl     一行一篇作文
 *   summary.md        宏观画像与错题清单（给人/模型直接读）
 *   analysis-prompt.md 可直接粘贴给 AI 的分析指令
 *
 * 用法:
 *   node report.mjs --in ./xxgg-answers
 *   node report.mjs --in ./xxgg-answers --selftest
 */
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (n, d = null) => {
  const i = argv.indexOf('--' + n);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
};
const flag = (n) => argv.includes('--' + n);

const IN = path.resolve(arg('in', process.cwd()));
const SELFTEST = flag('selftest');

const CHANNEL_LABEL = { listening: '听力', reading: '阅读', writing: '写作', speaking: '口语' };

/* --------------------------- 读取输入 --------------------------- */
function loadDataset() {
  if (SELFTEST) return synthetic();
  const p = path.join(IN, 'dataset.json');
  if (!fs.existsSync(p)) {
    console.error(`✗ 找不到 ${p}。请先运行 capture.mjs`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

/* --------------------------- 工具 --------------------------- */
const has = (v) => v !== undefined && v !== null && v !== '';

function stripHtml(s) {
  return String(s ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const clip = (s, n) => {
  const t = String(s ?? '');
  return t.length > n ? t.slice(0, n) + '…' : t;
};

const mmss = (sec) => {
  if (!sec && sec !== 0) return '-';
  const s = Math.round(Number(sec));
  if (!Number.isFinite(s)) return '-';
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * capture.mjs 把练习日期/渠道/标题放在 target.ctx 下；旧版本可能已扁平化。
 * 两种形状都兼容。
 */
function flattenCtx(target) {
  const t = target || {};
  const c = t.ctx || {};
  return {
    date: c.date ?? t.date ?? null,
    channel: c.channel ?? t.channel ?? null,
    title: c.title ?? t.title ?? null,
    part: c.part ?? t.part ?? null,
  };
}

/** state: 0=未作答 1=正确 2=错误（服务端以字符串下发） */
function stateOf(q) {
  const raw = q.state ?? q.correct ?? q.isCorrect ?? null;
  if (raw === null || raw === undefined || raw === '') return { state: null, isCorrect: null, skipped: false };
  const s = String(raw).trim();
  if (s === '1' || s === 'true') return { state: 'correct', isCorrect: true, skipped: false };
  if (s === '2' || s === 'false') return { state: 'wrong', isCorrect: false, skipped: false };
  if (s === '0') return { state: 'unanswered', isCorrect: false, skipped: true };
  if (raw === true) return { state: 'correct', isCorrect: true, skipped: false };
  if (raw === false) return { state: 'wrong', isCorrect: false, skipped: false };
  return { state: s, isCorrect: null, skipped: false };
}

/** 解析条目：labelsOne=解析 / labelsTwo=干扰 等 */
function normAnalyses(q) {
  const list = Array.isArray(q.analyses) ? q.analyses : [];
  return list
    .slice()
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((a) => ({ label: a.labelsTwo || a.labelsOne || null, content: String(a.content || '').trim() }))
    .filter((a) => a.content);
}

function normOptions(q) {
  const list = Array.isArray(q.options) ? q.options : [];
  return list
    .slice()
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((o) => ({ num: o.optionNum ?? null, text: stripHtml(o.optionContent ?? o.option ?? '') }))
    .filter((o) => o.text);
}

/** 原文按句索引，用于把 sentenceIndex（如 "14-15"）还原成原句 */
function articleOf(part) {
  const out = { title: null, map: new Map(), paragraphs: [], sentences: [] };
  try {
    const aj = typeof part.articleJson === 'string' ? JSON.parse(part.articleJson) : part.articleJson;
    if (!aj) return out;
    out.title = aj.title || null;
    for (const seg of aj.segments || []) {
      const ss = (seg.sentences || []).filter((s) => Number.isFinite(Number(s.sentence_index)));
      if (!ss.length) continue;
      const from = Number(ss[0].sentence_index);
      const to = Number(ss[ss.length - 1].sentence_index);
      out.paragraphs.push({ from, to });
      for (const s of ss) {
        const i = Number(s.sentence_index);
        const text = String(s.text || '').trim();
        out.map.set(i, text);
        out.sentences.push({ i, text });
      }
    }
    out.sentences.sort((a, b) => a.i - b.i);
  } catch { /* 无 articleJson 的 part（如纯音频题）忽略 */ }
  return out;
}

function sentencesFor(range, map) {
  if (!range || !map.size) return [];
  const nums = String(range).split(/[-,，]/).map((x) => Number(x.trim())).filter(Number.isFinite);
  if (!nums.length) return [];
  const from = Math.min(...nums);
  const to = Math.min(Math.max(...nums), from + 6); // 防止异常区间撑爆
  const out = [];
  for (let i = from; i <= to; i++) if (map.has(i)) out.push(map.get(i));
  return out;
}

/* --------------------------- 归一化 --------------------------- */
function normQuestion(q, ctx) {
  const userAnswer = String(q.userAnswer ?? q.answer ?? '');
  const rightRaw = String(q.rightAnswer ?? q.correctAnswer ?? '');
  const st = stateOf(q);
  const analyses = normAnalyses(q);
  const options = normOptions(q);
  return {
    attemptId: ctx.attemptId,
    date: ctx.date || null,
    channel: ctx.channel || null,
    channelLabel: CHANNEL_LABEL[ctx.channel] || null,
    title: ctx.title || null,
    partId: ctx.partId || q.partId || null,
    partNum: ctx.partNum || null,
    groupId: ctx.groupId || q.questionGroupId || null,
    groupType: ctx.groupType || q.type || null,
    questionId: q.questionId || q.id || null,
    qNumber: String(q.qNumber ?? q.questionNumber ?? ''),
    questionText: stripHtml(q.question || '') || null,
    options: options.length ? options : undefined,
    userAnswer,
    rightAnswer: rightRaw,
    acceptedAnswers: rightRaw ? rightRaw.split('|').map((s) => s.trim()).filter(Boolean) : [],
    state: st.state,
    isCorrect: st.isCorrect,
    skipped: st.skipped,
    sentenceIndex: q.sentenceIndex ?? null,
    sourceSentences: ctx.sentences?.length ? ctx.sentences : undefined,
    analyses: analyses.length ? analyses : undefined,
    bookmarked: q.bookmarked === true,
    elapsedSeconds: ctx.elapsedSeconds ?? null,
    timerMode: ctx.timerMode ?? null,
    ...(q.explanation ? { explanation: String(q.explanation) } : {}),
  };
}

function questionsOfAttempt(item, attemptId) {
  const review = item.review || {};
  const detail = item.detail || {};
  const att = review.attempt || detail.attempt || {};
  const ctxBase = flattenCtx(item.target);
  const elapsedSeconds = att.elapsedSeconds ?? detail.elapsedSeconds ?? null;
  const timerMode = att.timerMode ?? detail.timerMode ?? null;

  const rows = [];
  const groups = [];
  const passages = [];

  const parts = review.attempt?.parts || review.resultParts || detail.parts || [];
  let used = false;

  for (const part of parts) {
    const art = articleOf(part);
    const sMap = art.map;
    const partNum = part.partNum || part.label || null;
    if (sMap.size) {
      const idx = art.sentences.map((s) => s.i);
      passages.push({
        attemptId,
        channel: ctxBase.channel || part.channel || null,
        channelLabel: CHANNEL_LABEL[ctxBase.channel || part.channel] || null,
        partId: part.id || null,
        partNum,
        articleTitle: art.title,
        sentenceCount: sMap.size,
        indexRange: [idx[0], idx[idx.length - 1]],
        paragraphs: art.paragraphs,
        text: art.sentences.map((s) => s.text).join(' '),
        audioUrl: part.audioUrl || null,
        sentences: art.sentences,
      });
    }
    for (const g of part.groups || []) {
      const gq = g.questions || [];
      if (gq.length) {
        groups.push({
          attemptId,
          channel: ctxBase.channel || part.channel || null,
          channelLabel: CHANNEL_LABEL[ctxBase.channel || part.channel] || null,
          partId: part.id || null,
          partNum,
          groupId: g.id || null,
          groupType: g.type || null,
          questionRange: g.qRange || null,
          instruction: clip(stripHtml(g.typeDescription || g.description || ''), 1200) || null,
          contentText: clip(stripHtml(g.contentHtml || ''), 4000) || null,
          hasImage: !!(g.imageUrl && Object.keys(g.imageUrl || {}).length),
          audioUrl: part.audioUrl || null,
        });
      }
      for (const q of gq) {
        rows.push(normQuestion(q, {
          ...ctxBase,
          attemptId,
          partId: part.id,
          partNum,
          groupId: g.id,
          groupType: g.type,
          elapsedSeconds,
          timerMode,
          sentences: sentencesFor(q.sentenceIndex, sMap),
        }));
        used = true;
      }
    }
  }

  // 结构兜底：只有扁平 details 时也能解析
  if (!used) {
    const flat = review.resultDetails || detail.details || [];
    for (const d of flat) {
      rows.push(normQuestion(d, { ...ctxBase, attemptId, partId: d.partId, groupId: d.groupId, elapsedSeconds, timerMode }));
    }
  }

  return { rows, groups, passages, att };
}

function attemptSummary(item, attemptId, rows, att) {
  const ctx = flattenCtx(item.target);
  const answered = rows.filter((r) => r.userAnswer !== '' && !r.skipped);
  const judged = rows.filter((r) => r.isCorrect !== null);
  const correct = judged.filter((r) => r.isCorrect).length;
  return {
    attemptId,
    date: ctx.date || att.submittedAt || att.createdAt || null,
    channel: ctx.channel || att.channel || null,
    channelLabel: CHANNEL_LABEL[ctx.channel || att.channel] || null,
    title: ctx.title || null,
    unitId: att.unitId || null,
    totalQuestions: rows.length,
    answered: answered.length,
    unanswered: rows.length - answered.length,
    judged: judged.length,
    correct,
    accuracy: judged.length ? +(correct / judged.length).toFixed(4) : null,
    elapsedSeconds: att.elapsedSeconds ?? null,
    elapsedText: mmss(att.elapsedSeconds),
    timerMode: att.timerMode ?? null,
    submittedAt: att.submittedAt || att.createdAt || null,
    scoringStatus: att.scoringStatus ?? null,
  };
}

function normWriting(ds) {
  const out = [];
  for (const [unitId, rec] of Object.entries(ds.writingAttempts || {})) {
    const att = rec.review?.attempt || rec.latest?.attempt || {};
    out.push({
      unitId,
      title: rec.unit?.title || rec.unit?.titleZh || null,
      attemptId: att.attemptId || att.id || null,
      answerText: att.answerText || att.text || null,
      wordCount: typeof att.answerText === 'string' ? att.answerText.trim().split(/\s+/).filter(Boolean).length : null,
      elapsedSeconds: att.elapsedSeconds ?? null,
      scoringStatus: att.scoringStatus ?? null,
      scored: !!att.scoringStatus && att.scoringStatus !== 'unscored',
    });
  }
  return out;
}

/* --------------------------- 汇总 --------------------------- */
function buildReport(ds) {
  const questions = [];
  const groups = [];
  const passages = [];
  const attempts = [];
  for (const [id, a] of Object.entries(ds.practiceAttempts || {})) {
    const { rows, groups: g, passages: p, att } = questionsOfAttempt(a, id);
    questions.push(...rows);
    groups.push(...g);
    passages.push(...p);
    attempts.push(attemptSummary(a, id, rows, att));
  }

  const spelling = [];
  for (const [id, a] of Object.entries(ds.spellingAttempts || {})) {
    const d = a.detail || a.review || {};
    for (const r of d.records || []) {
      spelling.push({
        attemptId: id,
        date: a.target?.date || d.submittedAt || null,
        questionId: r.questionId || null,
        answerWord: r.answerWord || null,
        acceptedAnswers: r.acceptedAnswers || [],
        userInput: r.userInput || r.input || null,
        correct: r.correct === true,
        near: r.near === true,
        skipped: r.skipped === true,
        translationZh: r.translationZh || null,
        recordedAt: r.recordedAt || null,
      });
    }
  }

  const writing = normWriting(ds);
  return { questions, groups, passages, attempts, spelling, writing };
}

function buildSummary(ds, norm) {
  const { questions, groups, attempts, spelling, writing } = norm;
  const judged = questions.filter((q) => q.isCorrect !== null);
  const correct = judged.filter((q) => q.isCorrect).length;
  const unanswered = questions.filter((q) => q.skipped).length;

  const byChannel = new Map();
  for (const a of attempts) {
    const k = a.channel || 'unknown';
    const cur = byChannel.get(k) || { attempts: 0, questions: 0, judged: 0, correct: 0, seconds: 0, timed: 0, unanswered: 0 };
    cur.attempts++;
    cur.questions += a.totalQuestions;
    cur.judged += a.judged;
    cur.correct += a.correct;
    cur.unanswered += a.unanswered;
    if (a.elapsedSeconds) { cur.seconds += a.elapsedSeconds; cur.timed++; }
    byChannel.set(k, cur);
  }

  const wrong = judged
    .filter((q) => !q.isCorrect)
    .sort((a, b) => {
      const c = String(a.channel).localeCompare(String(b.channel));
      if (c) return c;
      const p = String(a.partNum).localeCompare(String(b.partNum));
      if (p) return p;
      return Number(a.qNumber) - Number(b.qNumber);
    });

  const L = [];
  L.push('# 作答数据概览');
  L.push('');
  L.push(`- 抓取时间：${ds.meta?.capturedAt || '-'}`);
  L.push(`- 账号：userno ${ds.meta?.account?.userno ?? '-'} / userid ${ds.meta?.account?.userid ?? '-'}`);
  L.push(`- 扫描范围：近 ${ds.meta?.monthsScanned ?? '-'} 个月的练习日历`);
  L.push(`- 有效练习日：${(ds.dates || []).length} 天`);
  L.push(`- 作答记录：${(ds.records || []).length} 条`);
  L.push(`- 试卷：${attempts.length} 份，题目 ${questions.length} 道（有判定 ${judged.length} 道，未作答 ${unanswered} 道）`);
  L.push(`- 总体正确率：${judged.length ? ((correct / judged.length) * 100).toFixed(1) + '%' : '暂无判定数据'}`);
  L.push(`- 拼写作答：${spelling.length} 词；错词本：${(ds.wrongWords || []).length} 个`);
  L.push(`- 写作：${writing.length} 篇（已评分 ${writing.filter((w) => w.scored).length} 篇）`);
  L.push('');

  if (byChannel.size) {
    L.push('## 分渠道表现');
    L.push('');
    L.push('| 渠道 | 试卷 | 题目 | 判定 | 正确 | 正确率 | 未作答 | 用时 |');
    L.push('|---|---|---|---|---|---|---|---|');
    for (const [k, v] of byChannel) {
      const acc = v.judged ? ((v.correct / v.judged) * 100).toFixed(1) + '%' : '-';
      const spent = v.timed ? v.seconds : null;
      L.push(`| ${CHANNEL_LABEL[k] || k} | ${v.attempts} | ${v.questions} | ${v.judged} | ${v.correct} | ${acc} | ${v.unanswered} | ${spent !== null ? mmss(spent) : '-'} |`);
    }
    L.push('');
  }

  // 分 Part
  const byPart = new Map();
  for (const q of judged) {
    const k = `${q.channel || '?'} / ${q.partNum || '?'}`;
    const cur = byPart.get(k) || { n: 0, c: 0 };
    cur.n++; if (q.isCorrect) cur.c++;
    byPart.set(k, cur);
  }
  if (byPart.size > 1) {
    L.push('## 分 Part 正确率');
    L.push('');
    L.push('| 渠道 / Part | 题数 | 正确 | 正确率 |');
    L.push('|---|---|---|---|');
    for (const [k, v] of [...byPart].sort((a, b) => a[0].localeCompare(b[0]))) {
      L.push(`| ${k} | ${v.n} | ${v.c} | ${((v.c / v.n) * 100).toFixed(1)}% |`);
    }
    L.push('');
  }

  const byType = new Map();
  for (const q of judged) {
    const k = q.groupType || 'unknown';
    const cur = byType.get(k) || { n: 0, c: 0 };
    cur.n++; if (q.isCorrect) cur.c++;
    byType.set(k, cur);
  }
  if (byType.size) {
    L.push('## 分题型正确率');
    L.push('');
    L.push('| 题型 | 题数 | 正确 | 正确率 |');
    L.push('|---|---|---|---|');
    for (const [k, v] of [...byType].sort((a, b) => b[1].n - a[1].n)) {
      L.push(`| ${k} | ${v.n} | ${v.c} | ${((v.c / v.n) * 100).toFixed(1)}% |`);
    }
    L.push('');
  }

  const withAnalysis = questions.filter((q) => (q.analyses || []).length).length;
  const withSource = questions.filter((q) => (q.sourceSentences || []).length).length;
  L.push('## 数据完整度');
  L.push('');
  L.push(`- 带官方解析：${withAnalysis} / ${questions.length} 题`);
  L.push(`- 带原文定位句：${withSource} / ${questions.length} 题`);
  L.push(`- 题组元信息（指令/题干块/音频）：${groups.length} 组`);
  L.push(`- 原文分段：${norm.passages.length} 个 part`);
  L.push('');

  L.push(`## 错题清单（${wrong.length} 道）`);
  L.push('');
  if (!wrong.length) {
    L.push('_暂无错题数据。_');
  } else {
    L.push('| 渠道 | 题号 | 题型 | 我的答案 | 正确答案 | 定位句 |');
    L.push('|---|---|---|---|---|---|');
    for (const q of wrong.slice(0, 300)) {
      const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      L.push(`| ${CHANNEL_LABEL[q.channel] || q.channel || '-'} | ${q.qNumber} | ${q.groupType || '-'} | ${esc(q.userAnswer || '（空）')} | ${esc(q.rightAnswer || '-')} | ${esc(q.sentenceIndex || '-')} |`);
    }
    if (wrong.length > 300) L.push(`\n_仅显示前 300 道，完整数据见 questions.jsonl。_`);
    L.push('');
  }

  if ((ds.wrongWords || []).length) {
    L.push('## 拼写错词本');
    L.push('');
    L.push('| 单词 | 中文 | 次数 |');
    L.push('|---|---|---|');
    for (const w of ds.wrongWords.slice(0, 200)) {
      L.push(`| ${w.word || w.answerWord || '-'} | ${w.translationZh || ''} | ${w.wrongCount ?? w.count ?? ''} |`);
    }
    L.push('');
  }

  if (ds.warnings?.length) {
    L.push('## 抓取告警');
    L.push('');
    for (const w of ds.warnings) L.push(`- ${w}`);
    L.push('');
  }
  return L.join('\n');
}

function buildPassagesMd(norm) {
  const L = [];
  L.push('# 原文 / 录音转写');
  L.push('');
  L.push('> 句末 `[Q3]` 表示该句是第 3 题的定位句（来自 `sentenceIndex`）。文末词汇统计口径为空白切分。');
  L.push('');

  // 句索引 -> 题号
  const marks = new Map();
  for (const q of norm.questions) {
    if (!q.sentenceIndex) continue;
    const nums = String(q.sentenceIndex).split(/[-,，]/).map((x) => Number(x.trim())).filter(Number.isFinite);
    if (!nums.length) continue;
    const from = Math.min(...nums);
    const to = Math.max(...nums);
    for (let i = from; i <= to; i++) {
      const k = `${q.attemptId}|${i}`;
      if (!marks.has(k)) marks.set(k, []);
      marks.get(k).push(q.qNumber);
    }
  }

  for (const p of norm.passages) {
    const words = p.text.split(/\s+/).filter(Boolean).length;
    L.push(`## ${p.channelLabel || p.channel || ''} ${p.partNum || ''}${p.articleTitle ? ` — ${p.articleTitle}` : ''}`.trim());
    L.push('');
    L.push(`共 ${p.sentenceCount} 句 / ${words} 词${p.audioUrl ? ' / 含音频' : ''}`);
    L.push('');
    for (const para of p.paragraphs || []) {
      const sents = (p.sentences || []).filter((s) => s.i >= para.from && s.i <= para.to);
      if (!sents.length) continue;
      const txt = sents.map((s) => {
        const mk = marks.get(`${p.attemptId}|${s.i}`);
        return mk ? `${s.text} \`[Q${mk.join(',')}]\`` : s.text;
      }).join(' ');
      L.push(txt);
      L.push('');
    }
  }
  return L.join('\n');
}

function buildPrompt(summaryMd) {
  return `# 雅思机考作答数据分析任务

下面是我在「九分学长考雅机考平台」上的真实作答数据，数据已在同目录下：

- \`questions.jsonl\`：**逐题主表**。字段含 \`channel\` / \`partNum\` / \`groupType\` / \`qNumber\` / \`questionText\` / \`options\` / \`userAnswer\` / \`rightAnswer\` / \`acceptedAnswers\` / \`isCorrect\` / \`state\` / \`skipped\` / \`sentenceIndex\` / \`sourceSentences\` / \`analyses\`
- \`groups.jsonl\`：题组级别信息（题目指令、题干块原文、音频地址），用 \`groupId\` 与逐题表关联
- \`passages.jsonl\`：阅读原文按句索引，可与 \`sentenceIndex\` 对齐还原定位原句
- \`attempts.jsonl\`：每次作答汇总（正确率、用时、未作答题数）
- \`summary.md\`：宏观概览与错题清单

字段含义要点：
- \`state\`：\`correct\` 正确 / \`wrong\` 错误 / \`unanswered\` 未作答（未作答也计入失分，需与真错区分）
- \`rightAnswer\` 是服务端给出的标准答案，\`acceptedAnswers\` 是「|」拆出的可接受答案集合
- \`analyses\` 是平台官方解析，\`label\` 为「解析」或「干扰」，后者专门解释干扰项为何诱人
- \`sourceSentences\` 是题目对应的原文句子，可直接判断「定位错误」还是「同义替换未识别」

请按以下结构分析，不要泛泛而谈，每条结论都要指向数据：

1. **薄弱环节定位**：按 channel + partNum + groupType 三维交叉，找出正确率显著低于个人平均的格子，给出具体数字与样本量。
2. **错误模式归类**：把错题分成「拼写/单复数」「同义替换未识别」「定位错误」「审题/字数限制」「干扰项误选」「未作答/时间不够」等类型，统计各类占比。优先用 \`analyses\` 的官方解析作为归类依据，不要凭答案猜测。
3. **高频失分点**：列出反复出错的题型组合；样本量 <5 题的格子请标注「样本不足」。
4. **时间分配**：结合 \`attempts.jsonl\` 的 \`elapsedSeconds\` 与未作答题数，判断是「不会」还是「没做完」。
5. **提分优先级**：按「影响分数 × 可改进空间」排序，给出前 3 项可执行训练动作。
6. **数据缺口**：指出当前数据无法回答的问题，并说明还需要补什么。

输出用中文，先给结论表格，再给推理依据。

---
${summaryMd}`;
}

/* --------------------------- 合成自检数据 --------------------------- */
function synthetic() {
  return {
    meta: { capturedAt: new Date().toISOString(), monthsScanned: 3, baseUrl: 'selftest', readOnly: true, account: { userno: 0, userid: 'selftest' } },
    dates: ['2026-10-01', '2026-10-02'],
    records: [
      { recordId: 'r1', channel: 'listening', completedAt: '2026-10-01', titleZh: '剑18 Test 1', reviewTarget: { type: 'single_attempt', attemptId: 'a1' }, items: [] },
      { recordId: 'r2', channel: 'reading', completedAt: '2026-10-02', titleZh: '剑18 Test 2', reviewTarget: { type: 'single_attempt', attemptId: 'a2' }, items: [] },
    ],
    practiceAttempts: {
      a1: {
        target: { type: 'single_attempt', attemptId: 'a1', ctx: { date: '2026-10-01', channel: 'listening', title: '剑18 Test 1' } },
        detail: {},
        review: {
          attempt: {
            elapsedSeconds: 1800, timerMode: 'auto_audio', submittedAt: '2026-10-01 10:00:00',
            parts: [{
              id: 'p1', partNum: 'Part 1', channel: 'listening',
              groups: [{
                id: 'g1', type: 'fill-in-the-blank', qRange: 'Questions 1-2',
                typeDescription: 'Complete the notes below.',
                questions: [
                  {
                    qNumber: '1', id: 'q1', userAnswer: 'apple', rightAnswer: 'apples|apple', state: '2', sentenceIndex: '1',
                    analyses: [{ displayOrder: 0, labelsOne: '解析', labelsTwo: null, content: '单复数错误，听到的是复数。' }],
                  },
                  {
                    qNumber: '2', id: 'q2', userAnswer: 'B', rightAnswer: 'B', state: '1', sentenceIndex: '2',
                    question: 'The museum opens at <strong>9am</strong>.',
                    options: [{ displayOrder: 1, optionNum: 'A', optionContent: 'TRUE' }, { displayOrder: 2, optionNum: 'B', optionContent: 'FALSE' }],
                    analyses: [{ displayOrder: 0, labelsOne: '解析', labelsTwo: '干扰', content: '原文明确说 9am。' }],
                  },
                ],
              }],
            }],
          },
        },
      },
      a2: {
        target: { type: 'single_attempt', attemptId: 'a2', ctx: { date: '2026-10-02', channel: 'reading', title: '剑18 Test 2' } },
        detail: {},
        review: {
          attempt: {
            elapsedSeconds: 3600, timerMode: 'auto',
            parts: [{
              id: 'p1', partNum: 'Part 1', channel: 'reading',
              articleJson: JSON.stringify({ segments: [{ sentences: [{ sentence_index: 1, text: 'Cooking was the greatest discovery.' }, { sentence_index: 2, text: 'Language came first.' }] }] }),
              groups: [{
                id: 'g1', type: 'single-choice',
                questions: [
                  { qNumber: '1', id: 'q3', userAnswer: 'A', rightAnswer: 'B', state: '2', sentenceIndex: '1-2', analyses: [{ displayOrder: 0, labelsOne: '解析', labelsTwo: '干扰', content: '忽略了 after language 的限定。' }] },
                  { qNumber: '2', id: 'q4', userAnswer: 'C', rightAnswer: 'C', state: '1', sentenceIndex: '2' },
                ],
              }],
            }],
          },
        },
      },
    },
    spellingAttempts: {
      s1: {
        target: { date: '2026-10-01' },
        detail: { submittedAt: '2026-10-01', records: [
          { questionId: 'w1', answerWord: 'accommodation', correct: false, near: true, translationZh: '住宿' },
          { questionId: 'w2', answerWord: 'environment', correct: true },
        ] },
      },
    },
    wrongWords: [{ word: 'accommodation', translationZh: '住宿', wrongCount: 3 }],
    writingAttempts: {
      u1: { unit: { title: 'Task 2 教育类' }, latest: {}, review: { attempt: { attemptId: 'w1', answerText: 'Some people believe that ...', elapsedSeconds: 2400, scoringStatus: 'scored' } } },
    },
    warnings: [],
  };
}

/* --------------------------- 主流程 --------------------------- */
const ds = loadDataset();
const norm = buildReport(ds);
const summaryMd = buildSummary(ds, norm);

const outDir = SELFTEST ? path.join(process.cwd(), '.selftest-out') : IN;
fs.mkdirSync(outDir, { recursive: true });

const writeJsonl = (name, rows) => {
  const p = path.join(outDir, name);
  fs.writeFileSync(p, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
  return p;
};

writeJsonl('questions.jsonl', norm.questions);
writeJsonl('groups.jsonl', norm.groups);
writeJsonl('passages.jsonl', norm.passages);
writeJsonl('attempts.jsonl', norm.attempts);
writeJsonl('spelling.jsonl', norm.spelling);
writeJsonl('writing.jsonl', norm.writing);
fs.writeFileSync(path.join(outDir, 'summary.md'), summaryMd);
fs.writeFileSync(path.join(outDir, 'passages.md'), buildPassagesMd(norm));
fs.writeFileSync(path.join(outDir, 'analysis-prompt.md'), buildPrompt(summaryMd));

console.log(`✓ questions.jsonl  ${norm.questions.length} 行`);
console.log(`✓ groups.jsonl     ${norm.groups.length} 行`);
console.log(`✓ passages.jsonl   ${norm.passages.length} 行`);
console.log(`✓ attempts.jsonl   ${norm.attempts.length} 行`);
console.log(`✓ spelling.jsonl   ${norm.spelling.length} 行`);
console.log(`✓ writing.jsonl    ${norm.writing.length} 行`);
console.log(`✓ summary.md / passages.md / analysis-prompt.md`);
console.log(`→ ${outDir}`);

if (SELFTEST) {
  const sample = norm.questions[0];
  console.log('\n--- selftest 抽样 ---');
  console.log(JSON.stringify(sample, null, 2));
  const bad = norm.questions.filter((q) => q.qNumber === '' || q.isCorrect === null || !q.channel || !q.date);
  console.log(`selftest: ${norm.questions.length} 题, 异常 ${bad.length} 题`);
  process.exit(bad.length ? 1 : 0);
}
