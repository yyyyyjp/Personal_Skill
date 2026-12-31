# 数据集字段字典

六张 JSONL 均为「一行一条记录」，可直接流式读取、grep、或分批载入模型上下文。表之间用 `attemptId` / `groupId` 关联。

```
attempts.jsonl ──attemptId──> questions.jsonl ──groupId──> groups.jsonl
                     │              │
                     │              └──sentenceIndex──> passages.jsonl.sentences[].i
                     └──channel/date/title（其余表的上下文来源）
```

## questions.jsonl（主力表）

一行一道题，含作答、判定、官方解析与原文定位。

| 字段 | 类型 | 含义 |
|---|---|---|
| `attemptId` | string | 试卷唯一 ID，对应 `/results/{id}` |
| `date` | string \| null | 提交时间（`YYYY-MM-DD HH:mm:ss`） |
| `channel` | `listening` \| `reading` \| null | 科目 |
| `channelLabel` | string \| null | 科目中文名（听力/阅读） |
| `title` | string \| null | 套题名称（中文优先） |
| `partId` | string \| null | Part 的服务端 ID |
| `partNum` | string \| null | 展示用分部，如 `Part 1` |
| `groupId` | string \| null | 题组 ID，关联 `groups.jsonl` |
| `groupType` | string \| null | 题型：`fill-in-the-blank`、`single-choice`、`multiple-choice`、`matching`、`map` 等 |
| `questionId` | string \| null | 题目 ID |
| `qNumber` | string | 题号（字符串） |
| `questionText` | string \| null | 题干（判断/选择类有；填空题题干在 `groups.contentText`） |
| `options` | `{num,text}[]?` | 选项，按 `displayOrder` 排序；仅选择题有 |
| `userAnswer` | string | 用户作答，空串表示未答 |
| `rightAnswer` | string | 服务端标准答案，多选题/多解会用 `\|` 分隔 |
| `acceptedAnswers` | string[] | `rightAnswer` 按 `\|` 拆出的可接受答案集合 |
| `state` | `correct` \| `wrong` \| `unanswered` \| string \| null | 判定状态（服务端原始值 1/2/0 的归一化） |
| `isCorrect` | bool \| null | 是否答对；`null` 表示服务端未判定 |
| `skipped` | bool | 未作答（`state === 'unanswered'`） |
| `sentenceIndex` | string \| null | 原文定位句索引，形如 `14-15`、`21` |
| `sourceSentences` | string[]? | 由 `sentenceIndex` 还原出的原句（阅读=原文，听力=录音转写） |
| `analyses` | `{label,content}[]?` | 平台官方解析，`label` 见下 |
| `bookmarked` | bool | 是否标记 |
| `elapsedSeconds` | number \| null | **整卷**用时（非单题） |
| `timerMode` | string \| null | 计时模式：`auto_audio`（随音频）、`timed`、`auto` |

### analyses.label 取值

| label | 含义 | 复盘价值 |
|---|---|---|
| `解析` | 为什么是这个答案 | 归因的主要依据 |
| `句子` | 答案对应的原文/转写原句 | 判断「定位错误」还是「听漏」 |
| `干扰` | 干扰项为何诱人、易错点提醒 | 识别「被干扰项带偏」的模式 |

> 一题可含多条，顺序按 `displayOrder`。`解析`/`句子` 几乎每题都有（听力阅读均覆盖），`干扰` 只在设计过的题上出现。

## groups.jsonl

一行一个题组（共享题干或素材的一组题）。

| 字段 | 类型 | 含义 |
|---|---|---|
| `attemptId` | string | 试卷 ID |
| `channel` / `channelLabel` | string \| null | 科目 |
| `partId` / `partNum` | string \| null | 所属 Part |
| `groupId` | string \| null | 题组 ID |
| `groupType` | string \| null | 题型 |
| `questionRange` | string \| null | 覆盖题号，如 `Questions 1-10` |
| `instruction` | string \| null | 题目指令（已去 HTML，≤1200 字） |
| `contentText` | string \| null | 题干块正文：填空题的笔记/表格/句子（已去 HTML，≤4000 字） |
| `hasImage` | bool | 是否含配图 |
| `audioUrl` | string \| null | 听力音频直链 |

## passages.jsonl

一行一个 Part 的**完整原文/录音转写**，按句索引组织。实测阅读可取到全文（814 词 / 6 段 A–F）并含文章标题，听力可取到整段录音脚本（764 词 / 79 句，含 "Part one. You will hear..." 的旁白）。

| 字段 | 类型 | 含义 |
|---|---|---|
| `attemptId` | string | 试卷 ID |
| `channel` / `channelLabel` | string \| null | 科目 |
| `partId` / `partNum` | string \| null | 所属 Part |
| `articleTitle` | string \| null | 文章标题（听力为 null） |
| `sentenceCount` | number | 句数 |
| `indexRange` | `[from,to]` | 句索引起止 |
| `paragraphs` | `{from,to}[]` | 段落边界（阅读=自然段 A/B/C…，听力=说话轮次/意群） |
| `text` | string | 全文拼接，可直接喂模型 |
| `audioUrl` | string \| null | 听力音频直链（阅读为 null） |
| `sentences` | `{i,text}[]` | 句子数组，`i` 与 `questions.sentenceIndex` 对齐 |

定位复盘时按 `sentenceIndex` 取 `sentences` 对应项，不要整篇塞进上下文；需要通读全文时用 `text`。

## attempts.jsonl

一行一次作答的汇总。

| 字段 | 类型 | 含义 |
|---|---|---|
| `attemptId` | string | 试卷 ID |
| `date` | string \| null | 提交时间 |
| `channel` / `channelLabel` | string \| null | 科目 |
| `title` | string \| null | 套题名称 |
| `unitId` | string \| null | 单元 ID |
| `totalQuestions` | number | 题目总数 |
| `answered` | number | 实际作答数 |
| `unanswered` | number | 未作答数 |
| `judged` | number | 有判定题数（正确率分母） |
| `correct` | number | 答对数 |
| `accuracy` | number \| null | `correct / judged`，四位小数 |
| `elapsedSeconds` | number \| null | 用时（秒） |
| `elapsedText` | string | 用时 `m:ss` |
| `timerMode` | string \| null | 计时模式 |
| `submittedAt` | string \| null | 服务端记录的提交时间 |
| `scoringStatus` | string \| null | 评分状态 |

## spelling.jsonl

一行一个拼写词。

| 字段 | 类型 | 含义 |
|---|---|---|
| `attemptId` | string | 拼写练习 ID |
| `date` | string \| null | 练习日期 / 提交时间 |
| `questionId` | string \| null | 词条 ID |
| `answerWord` | string \| null | 正确拼写 |
| `acceptedAnswers` | string[] | 可接受答案集合 |
| `userInput` | string \| null | 用户输入（服务端返回时才有） |
| `correct` | bool | 是否正确 |
| `near` | bool | 近似正确（拼写接近） |
| `skipped` | bool | 是否跳过 |
| `translationZh` | string \| null | 中文释义 |
| `recordedAt` | string \| null | 该词作答时间戳 |

`near` 是拼写模块特有的高价值信号：说明"知道是哪个词但拼不准"，与"完全没听出来"是两类不同问题。

## writing.jsonl

一行一篇作文。

| 字段 | 类型 | 含义 |
|---|---|---|
| `unitId` | string | 写作单元 ID |
| `title` | string \| null | 单元标题 |
| `attemptId` | string \| null | 作答 ID |
| `answerText` | string \| null | 作文原文 |
| `wordCount` | number \| null | 英文词数（按空白切分） |
| `elapsedSeconds` | number \| null | 用时（秒） |
| `scoringStatus` | string \| null | 评分状态 |
| `scored` | bool | 是否已评分 |

写作数据只覆盖「最近一次」作答（`/attempts/latest`），历史多稿不在接口范围内。

## dataset.json

原始聚合，供二次开发或排错：

```
meta               抓取元信息（时间、基址、回溯月数、账号 userno/userid、只读标记）
stats              /me/practice-stats 原样
entitlements       /me/feature-entitlements 原样
dates              有记录的日期列表
records            历史记录原始数组（含 reviewTarget）
practiceAttempts   { attemptId: { target:{type,attemptId,ctx:{date,channel,title}}, detail, review } }
spellingAttempts   { attemptId: { target, detail, review } }
wrongWords         错词本原始数组
writingAttempts    { unitId: { unit, latest, review } }
warnings           抓取过程中的非致命告警
```

`--keep-raw` 时另有 `raw/practice/<attemptId>.json`、`raw/spelling/<id>.json`，为逐题评阅的原始响应。

## 分析时的常见误读

1. **把 `state` 当布尔**。服务端下发字符串 `1/2/0`：`1`=正确、`2`=错误、`0`=未作答。未作答计入失分，但要与"答错"分开统计。
2. **把 `stats.attempted` 当套数**。实测它计的是**题目数**（听力 attempted=10 对应 10 道题、1 套卷）。
3. **用 `qNumber` 排序**。复合题号（如 `23.1`）按字符串排序会错位，需 `parseFloat` 后排序。
4. **把 `judged < totalQuestions` 当成"漏做"**。可能是主观题无机器判定，或缺评阅数据；也可能是真未作答，看 `skipped`。
5. **忽略 `sentenceIndex` 的基准**。它索引的是 `passages.jsonl` 里同一 Part 的 `sentences[].i`，听力是转写句，阅读是原文句，不能跨 Part 混用。
6. **把 `near: true` 算作答对**。拼写模块里 `near` 与 `correct` 互斥，`near` 计入错误但值得单列分析。
7. **`elapsedSeconds` 是整卷用时**，不是单题用时；单题用时服务端未提供。
