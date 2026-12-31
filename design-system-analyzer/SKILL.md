---
name: design-system-analyzer
description: Analyze any website's UI style through a real browser (Edge/Chromium over CDP) to extract precise CSS tokens, animations and interaction states, then generate a complete Design System Prompt. Handles anti-bot pages by pausing for manual verification. Triggers on "analyze this site", "extract UI style", "create design system from <URL>", "learn visual style". 当用户要求分析某个网站的设计风格、提取配色与动效、或据网页反推设计规范时使用。WorkBuddy 适配版：浏览器控制改用本地 CDP 脚本，不依赖 Chrome DevTools MCP。
---

# Design System Analyzer

从在线网站反推设计规范：提取 CSS 变量、颜色与间距 token、@keyframes、transition、伪类交互状态、字体栈与技术栈，最后按固定模板产出一份完整的 Design System Prompt。

## 硬性约束

1. 最终输出必须严格使用 `references/design-system-template.md` 的结构，不得增删章节。
2. 必须控制提取体量，防止上下文溢出（上限见下节与 probes 脚本内置限制），不得改写 probes 里的上限。
3. 模板中的每个占位符都要填实测值；确实无法观测的写 `Not observed`，不得留空。
4. 不要截图。所有视觉数据从 CSS 提取即可，截图只消耗上下文。

## 环境要求

- Node ≥ 21（依赖全局 `WebSocket`，无需 npm 安装）。
- 本机 Edge 或 Chromium，以 `--remote-debugging-port=9222` 启动（详见 `references/setup-guide.md`）。
- 本技能自带 CDP 客户端，零依赖：

```bash
C="C:/Users/Yang/.workbuddy/skills/design-system-analyzer/scripts/cdp.js"
node "$C" status
```

在 WorkBuddy 中启动浏览器必须用后台任务方式，否则进程会在命令结束时被回收：

```bash
"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
  --remote-debugging-port=9222 \
  --user-data-dir="C:/Users/Yang/.agent-browser/edge-profile" \
  --no-first-run --no-default-browser-check \
  --disable-features=msEdgeSidebarV2 "about:blank"
```

把上面这条交给 Bash 工具的 `run_in_background: true` 执行。端口可用 `CDP_PORT` 覆盖。

## 工作流

```
[1 打开页面] → [2 反爬检测] → [3 六项深度提取] → [4 按模板合成]
```

### 第 1 步：打开目标页

```bash
node "$C" open "https://example.com"
```

输出 `opened [n] <url>` 与 `ready: <state> | bodyChars: N | title: ...`。脚本先开空白页再显式 `Page.navigate`，避免 `/json/new?<url>` 在重定向链上卡在 about:blank；判定「可用」的条件是已导航到目标主机且（readyState 为 interactive/complete 或正文已非空），所以重站显示 `loading（正文已就绪）` 属正常，可直接进入下一步。

后续命令的 `<tab>` 参数**优先写 `last`**（脚本记录了最近一次 open 的标签页 id，不受标签页增删导致的索引漂移影响）；也可写索引、URL 片段或标题片段。`open` 会等真实导航开始且 readyState 到 interactive/complete 才返回，最长等 20 秒，慢站可加 `--timeout 40000`。

### 第 2 步：反爬检测（必须先做）

```bash
node "$C" eval "C:/Users/Yang/.workbuddy/skills/design-system-analyzer/scripts/probes/00-challenge.js" last
```

返回 `verdict: OK` 才继续。若返回 `CHALLENGE_DETECTED`：

1. 立即暂停，不做任何后续提取。
2. 告诉用户：目标站有机器人校验，请在已打开的浏览器窗口里人工完成验证，完成后回复确认。
3. 等用户确认后重跑第 2 步；仍为 `CHALLENGE_DETECTED` 则如实说明无法绕过，终止分析。

### 第 3 步：六项深度提取

按顺序执行，每步一条命令，输出即 JSON。全部脚本位于 `scripts/probes/`。

| 顺序 | 探针 | 提取内容 | 上限 |
|---|---|---|---|
| 1 | `01-tokens.js` | CSS 变量与设计 token（颜色/间距/字体/动效），按语义优先级挑选 | 50 项（配额 colors 26 / spacing 8 / typography 8 / motion 6 / other 2） |
| 2 | `02-animation.js` | @keyframes、animation 用法、transition | 10 关键帧、15 过渡 |
| 3 | `03-interactions.js` | `:hover` / `:focus` / `:active` 规则 | 15 条 |
| 4 | `04-typography.js` | h1/h2/h3/body/p/button/a 的字体计算值 | 7 个元素 |
| 5 | `05-layout.js` | 圆角、gap、阴影取样 | 各 5 项 |
| 6 | `06-stack.js` | 技术栈指纹（Tailwind/React/Vue/Next 等） | — |

```bash
P="C:/Users/Yang/.workbuddy/skills/design-system-analyzer/scripts/probes"
node "$C" eval "$P/01-tokens.js" last
node "$C" eval "$P/02-animation.js" last
node "$C" eval "$P/03-interactions.js" last
node "$C" eval "$P/04-typography.js" last
node "$C" eval "$P/05-layout.js" last
node "$C" eval "$P/06-stack.js" last
```

若某个探针返回 `tokenCount: 0` 或空数组，说明该站样式不在可访问的样式表内（跨域 CSS、Shadow DOM 或构建时注入），如实记录为 `Not observed`，不得编造。

`01-tokens.js` 还会返回 `totalFound` 与 `omitted`：前者是页面实际定义的自定义属性总数，后者是各分类因配额被裁掉的数量。**当 `omitted.colors > 0` 时不要声称已覆盖全部配色**，模板里应注明「仅取语义核心的 N 个 token，完整清单见站点 CSS」。大型设计系统（如 GitHub 有 2000+ 个变量）只能抽样，这是刻意设计。

### 第 4 步：合成 Design System Prompt

严格按 `references/design-system-template.md` 填写。映射关系：

| 提取数据 | 模板章节 |
|---|---|
| tokens.colors | Design Token System > Colors |
| tokens.spacing + layout.borderRadius | Spacing, Radius & Borders |
| tokens.typography + typography 计算结果 | Typography |
| keyframes / animationUsage / transitions / tokens.motion | Animation & Motion |
| interactions | Component Styling > State Transitions |
| layout.gaps / layout.shadows | Layout Principles |
| 06-stack 结果 | Implementation Notes |

输出前逐项核对模板清单：`<role>` 块、`<design-system>` 包裹、Design Philosophy、Design Token System、Component Styling Principles、Layout Principles、The "Signature" Factor（3 项）、Animation & Motion、Accessibility Constraints、Anti-Patterns、Implementation Notes、Aesthetic Checklist（4 项）、闭合标签。

## 资源

- `references/design-system-template.md`：强制输出模板
- `references/analysis-guide.md`：各探针的字段含义与提取逻辑
- `references/setup-guide.md`：浏览器调试端口配置与排错
- `scripts/cdp.js`：CDP 客户端（status / tabs / open / eval / text）
- `scripts/probes/`：七个提取脚本

## 已知限制

1. 跨域样式表无法读取，只能拿到同源 CSS；这类站点 token 会偏少。
2. 仅分析 CSS 可推导的信息，不判断设计优劣，也不替代人工设计评审。
3. Shadow DOM 内部样式、canvas/WebGL 渲染的视觉无法提取；SaaS 后台页大量用 CSS-in-JS 运行时注入时，`document.styleSheets` 可能拿不到规则。
4. 反爬属正常现象，本技能只能提示人工过验证，不做绕过。
5. 大型设计系统的变量规模远超 50 项配额，输出的是抽样而非全集；要全集请直接导出站点 CSS。
