# WorkBuddy 适配说明（design-system-analyzer）

上游：`https://github.com/NakanoSanku/OhMySkills`（MIT），技能子目录 `design-system-analyzer`。原始 `SKILL.md` 已备份为 `UPSTREAM-SKILL.md`。

## 核心问题

上游把浏览器控制硬编码在 `mcp__chrome-devtools__*` 上（`navigate_page`、`evaluate_script`），WorkBuddy 没有这个 MCP。不改造的话技能被触发后必然失败。适配方向是把控制层换成零依赖的本地 CDP 客户端，与已安装的 `edge-browser-control` 共用同一套 9222 端口与浏览器配置。

## 新增文件

| 文件 | 作用 |
|---|---|
| `scripts/cdp.js` | CDP 客户端。子命令：`status` / `tabs` / `open <url>` / `eval <file.js> [tab]` / `text [tab]`。零依赖，Node ≥ 21。内置代理绕过（用 `node:http` 而非 fetch，避免 HTTP_PROXY 劫持回环流量） |
| `scripts/probes/00-challenge.js` | 反爬检测：强信号包括 Cloudflare 文案、`Verify you are human`、`Just a moment` 标题、`challenge/captcha/access denied` 标题、hCaptcha/reCAPTCHA/Turnstile 组件；正文少于 10 字符才单独判 `empty-body`。上游把「正文少于 40 字符」当挑战，会把正常单屏页误判 |
| `scripts/probes/01-tokens.js` | 设计 token 提取。递归 `@media`/`@supports`/`@layer`，接受含 `:root` 的主题选择器 |
| `scripts/probes/02-animation.js` | @keyframes、animation 用法、transition |
| `scripts/probes/03-interactions.js` | `:hover`/`:focus`/`:active` 可视变化 |
| `scripts/probes/04-typography.js` | 七类元素的字体计算值 |
| `scripts/probes/05-layout.js` | 圆角、gap、阴影取样 |
| `scripts/probes/06-stack.js` | 技术栈指纹 |

## 改写文件

| 文件 | 改动 |
|---|---|
| `SKILL.md` | 流程改为四步（打开 → 反爬 → 六项提取 → 按模板合成）；所有命令改为 `node "$C" ...`；补充 WorkBuddy 后台启动浏览器的要求；新增「已知限制」 |
| `references/analysis-guide.md` | 从「把 JS 贴进 MCP 的 evaluate_script」改为「探针文件清单 + 字段含义 + 异常判读」；脚本实体移入 `scripts/probes/` |
| `references/setup-guide.md` | 从 Chrome DevTools MCP 配置说明改为 CDP 调试端口配置与排错表 |
| `README.md` | 说明适配后的能力、目录与运行前提 |

## 提取逻辑上的两处实质改进

1. **token 配额制**：上游只取前 50 个 CSS 变量。实测 GitHub 首页有 2161 个自定义属性，按源码顺序取前 50 会全是 `--base-duration-*` 这类动效变量，颜色一个都拿不到。改为分类后按语义优先级分配配额（colors 26 / spacing 8 / typography 8 / motion 6 / other 2），并对 `var()` 引用、`brand`/`icon`/`scale` 类变量降权。实测同一页面现在能拿到 `--fgColor-default: #1f2328`、`--bgColor-muted: #f6f8fa`、`--fgColor-accent: #0969da` 等核心颜色。
2. **选择器放宽**：上游只认 `:root` / `html` / `:root, :host` 三种精确选择器。实际站点普遍写成 `:root, [data-color-mode=light][data-light-theme=light]`，会被漏掉。改为「包含 `:root` 或匹配 `[data-color-mode|theme|appearance]`」后，同一页面可发现变量数从 651 增至 2161。
3. **导航改为显式 `Page.navigate`**：实测 `/json/new?<url>` 对 github.com 这类重定向链会长期停在 about:blank（连续轮询 10 次均为空页）。改为先开 about:blank 再用 `Page.navigate` 导航，并把「可用」判据从 `readyState` 单条件放宽为「已到目标主机 + （readyState 就绪 或 正文非空）」，github.com 现在可稳定进入提取。
4. **标签页定位用 `last`**：`open` 会把新标签页 id 写入 `%TEMP%\dsa-last-tab-9222.json`，后续命令写 `last` 即定位到它，不受标签页增删导致的索引漂移影响（实测 4→7 个标签页仍准确）。

## 验证结果（本机实测）

| 场景 | 结果 |
|---|---|
| `cdp.js status` | `CDP: up (port 9222) | Edg/157.0.4341.60 | tabs: N` |
| 本地构造页（含 CSS 变量、2 个 keyframes、hover/focus、动画） | 七个探针全部返回预期数据：token 8 项、keyframes 2 个、transition 2 条、交互 2 条、字体 4 类、圆角 2 个 |
| 真实站点 example.com / example.org | 反爬检测 `OK`，`bodyChars 917` |
| 真实站点 github.com | 反爬 `OK`；token 50 项且颜色为核心语义色；keyframes 10、transition 15、交互 15、字体 7 类、技术栈 `React` |
| 标签页漂移 | `open` 后写 `last` 定位，不受后续标签页增删影响（实测 4→7 个标签页仍准确） |
| 异常输入 | 缺文件名报 `Usage`；不存在的标签页报 `No tab matching`；CDP 未启动时报明确指引 |
| 生命周期 | `status`/`tabs`/`open`/`eval`/`text` 五个命令均验证通过 |

## 已知限制

1. 跨域样式表无法读取；SaaS 后台若用运行时 CSS-in-JS，`document.styleSheets` 可能取不到规则，token 会为空。这是浏览器同源策略的边界，不是实现缺陷。
2. 大站只能抽样（50 项配额）。`01-tokens.js` 会返回 `totalFound` 与 `omitted`，输出时必须说明是抽样，不得声称覆盖全部配色。
3. Shadow DOM 内部样式、canvas/WebGL 渲染的视觉无法提取。
4. 反爬只做识别与暂停，不做绕过；需要用户在浏览器窗口里人工完成验证。
5. 浏览器必须在 WorkBuddy 里以后台任务方式启动，否则进程被回收、端口消失。
