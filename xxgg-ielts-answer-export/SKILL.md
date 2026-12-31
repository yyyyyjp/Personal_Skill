---
name: xxgg-ielts-answer-export
description: 抓取并整理「九分学长考雅机考平台」（xxgg-ielts 桌面客户端）中本人账号的雅思机考作答数据，输出可直接喂给 AI 分析的结构化数据集（逐题答案、正确答案、对错、解析、错词本、作文原文、用时）。当用户提出"导出/抓取我的雅思作答数据""把机考平台的错题拿出来分析""备份我的练习记录""生成我的雅思薄弱项数据集"等需求，或需要对听力/阅读/写作/拼写练习做数据化复盘时使用。仅限用户本人的账号与本地客户端，只读操作。
agent_created: true
---

# 九分学长考雅机考平台 · 作答数据导出

## 用途

把用户在本机客户端里的雅思机考作答记录，从服务端接口完整拉取并归一化为 AI 友好的数据集。产出三类文件：原始数据集（`dataset.json`）、结构化分析表（`questions.jsonl` 等）、宏观概览（`summary.md`）。

## 何时使用

- 用户想导出、备份、迁移自己的机考练习记录
- 用户想做错题归因、薄弱项诊断、提分规划，需要真实作答数据
- 用户问"我在这个平台练了多少、正确率多少、错在哪"
- 用户要把练习数据交给 AI 做长期跟踪分析

不适用：抓取他人账号、批量刷题、绕过付费权限、分发题库。

## 前置条件

1. **Node.js ≥ 18**（脚本用内置 `fetch`）。
2. **客户端已登录**。数据全部在服务端，未登录或 token 过期会直接失败。
3. 平台账号内有作答记录。全新账号会返回空集（脚本仍会正常退出，产出空表）。

### 确认目标应用（重要）

本技能只针对 **九分学长考雅机考平台**：

| 项 | 值 |
|---|---|
| 安装目录 | 如 `D:\雅思\xxgg-ielts`（以实际安装位置为准，目录名可能不同） |
| 可执行文件 | `九分学长考雅机考平台.exe` |
| 版本标识 | `app.asar` 内 `package.json` 的 `productName` = 九分学长考雅机考平台，`name` = `xxgg-ielts` |
| 接口域名 | `www.9fnnn.com`（更新源 `static.9fnnn.com`） |
| 用户数据目录 | `%APPDATA%\xxgg-electron`（其 `logs/startup.log` 记录 `appVersion` 与 `packaged`） |

同机常见一个**同名近似的不同产品**：`雅思哥机考软件`（目录可能叫 `D:\雅思\yasige`，域 `ieltsbro.com`，用户数据目录 `%APPDATA%\雅思哥机考软件`）。它**不是**本技能的目标，接口与账号体系完全不同，脚本已自动排除。若用户误指该应用，先纠正再执行——两者的作答数据不互通。

## 工作流

### 第 1 步：抓取

```bash
node scripts/capture.mjs --out ./xxgg-answers
```

脚本按顺序完成六件事：解析登录态 → 拉账号概览 → 扫练习日历 → 拉历史记录 → 拉逐题评阅 → 拉错词本与写作。

常用参数：

| 参数 | 说明 |
|---|---|
| `--out <dir>` | 输出目录，默认 `./xxgg-answers` |
| `--months <n>` | 回溯月数，默认 12，上限 60 |
| `--token <jwt>` | 手动指定 token，跳过自动发现 |
| `--user-data <dir>` | 手动指定 userData 目录（如 `%APPDATA%\xxgg-electron`） |
| `--keep-raw` | 额外保存每个接口的原始响应到 `raw/` |
| `--base <url>` | 覆盖接口基址（默认线上环境） |

**token 自动发现**：脚本枚举 `%APPDATA%` 下所有带 Local Storage LevelDB 的 Electron 应用目录，用身份特征（`logs/startup.log` 里的 `"event":"app-ready"`，或已知目录名 `xxgg-electron`）判定哪个属于目标应用，**只采信目标目录的 token**，其余目录（含 `雅思哥机考软件`）直接跳过。随后按 LevelDB 文件修改时间倒序提取候选 JWT，逐个用练习接口校验，取第一个可用的。

**账号确认**：脚本会从 JWT 载荷解出 `userno` / `userid` / 过期时间并打印，同时写入 `dataset.json` 的 `meta.account`。导出前先核对这行，避免导出到另一个账号。

### 第 2 步：归一化

```bash
node scripts/report.mjs --in ./xxgg-answers
```

生成 `questions.jsonl`、`attempts.jsonl`、`spelling.jsonl`、`writing.jsonl`、`summary.md`、`analysis-prompt.md`。

### 第 3 步：分析

把 `questions.jsonl` + `summary.md` 载入上下文，按 `assets/analysis-prompt.md` 的五段结构输出：薄弱环节定位 → 错误模式归类 → 高频失分点 → 提分优先级 → 数据缺口。

先读 `summary.md` 掌握全局，再按需 grep `questions.jsonl` 的特定 `channel` / `groupType` 下钻，避免整份 JSONL 一次性塞进上下文。

## 输出结构

```
xxgg-answers/
├── dataset.json        完整原始数据（含每次作答的 detail 与 review）
├── questions.jsonl     一行一道题 ← AI 分析主力（作答/判定/解析/定位句）
├── groups.jsonl        一行一个题组（指令、题干块、音频直链）
├── passages.jsonl      一行一个 Part 的原文/录音转写（全文 + 段落边界 + 句索引）
├── attempts.jsonl      一行一次作答（正确率、用时、未作答数）
├── spelling.jsonl      一行一个拼写词（含中文释义、近似正确标记）
├── writing.jsonl       一行一篇作文（原文、词数、评分状态）
├── summary.md          宏观概览 + 分渠道/分 Part/分题型正确率 + 错题清单
├── passages.md         原文/转写可读版（段落还原，句末标注对应题号 [Q3]）
├── analysis-prompt.md  可直接粘贴给 AI 的分析指令
└── raw/                各接口原始响应（仅 --keep-raw）
```

### 能取到的数据颗粒度

实测（2 份卷 / 23 题）可达 100% 覆盖的字段：

| 维度 | 内容 |
|---|---|
| 作答 | 我的答案、是否未作答、是否被标记 |
| 判定 | 服务端对错、标准答案、可接受答案集合（多解用 `|` 分隔） |
| 解析 | 每题官方解析，分「解析 / 句子 / 干扰」三类标签 |
| 定位 | `sentenceIndex` + 还原后的原句；阅读为原文句，**听力为录音转写句** |
| 题干 | 判断题干、选择题选项、填空题题干块（笔记/表格）、题目指令 |
| 计时 | 整卷用时、计时模式（`auto_audio` 随音频 / `timed`） |
| 素材 | 听力音频直链、Part 原文全文（阅读含标题/段落 A–F，听力为完整录音脚本） |

服务端**不提供**：单题用时、逐题作答轨迹、耳机/语速等行为数据。

字段字典见 `references/data-schema.md`；接口细节与排错见 `references/api-reference.md`。

## 关键约束

- **只发 GET 请求**。`capture.mjs` 不含任何写操作，不会修改账号数据、不会触发提交或评分。
- **token 等同登录凭证**。不写入日志、不写入产出文件、不回显明文。脚本仅在内存中使用。
- **接口非公开契约**。路径与字段来自客户端代码逆向，平台改版可能失效；排错时先跑 `--months 1` 缩小范围确认连通性。
- **`isCorrect` 可能为 null**。服务端对部分题型（如主观题）不返回机器判定，此时 `judged` 计数会小于总题数，正确率按 `judged` 基数计算，不要误读为"未作答"。

## 排错

| 现象 | 原因 | 处理 |
|---|---|---|
| 退出码 2，提示未找到可用 token | 客户端未登录或会话过期 | 打开客户端重新登录后重试 |
| 退出码 3，`fetch failed` | 网络不通 / 需要代理 | 检查网络，或 `--base` 指向可达环境 |
| `records` 为空但用户确信练过 | 登录的不是练习时的账号；或练习在另一个产品里 | 核对脚本打印的 `userno`；加大 `--months`；确认练的是「九分学长」而非「雅思哥机考软件」 |
| 评阅全为空 | `reviewTarget.type` 未命中 | 用 `--keep-raw` 重跑，检查 `dataset.json` 中 `records[].reviewTarget` 结构 |
| 只有历史记录没有逐题答案 | 该次作答未生成评阅（如中途退出） | 属服务端缺数据，非脚本问题 |
| 传了 `historyMode=spelling_recall` 报 `PRACTICE_HISTORY_MODE_INVALID` | 该参数只接受 `regular` | 已由脚本内置，无需手工指定 |
| `--token` 被判定无效但明文正确 | 该 token 属于账号域（`aud=restapiuser`），不能访问 `/practice/v1/*` | 改用自动发现，或从客户端 `localStorage.token` 取练习域 token |

**关于双域 token**：平台存在两套凭证——练习域 token（载荷含 `userid`/`userno`/`exp`，可访问 `/practice/v1/*`）与账号域 token（载荷含 `userId`/`aud=restapiuser`，仅用于 `/user/v1/*`）。导出作答数据必须用练习域 token。

**关于多应用共存**：`%APPDATA%` 下往往有多个 Electron 应用的 LevelDB，其中 `雅思哥机考软件` 属于另一产品，其 token 对 `9fnnn.com` 无效。脚本按应用身份先做目录筛选，再做 token 校验，双保险避免读错账号。

## 参考文件

- `references/api-reference.md` — 鉴权模型、响应信封、96 个端点清单、核心请求/响应结构
- `references/data-schema.md` — 四张 JSONL 的逐字段说明与取值含义
- `assets/analysis-prompt.md` — 分析提示词模板（`report.mjs` 会基于实际数据重新生成一份）
