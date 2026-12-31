# 提取探针说明

每个探针是一个自执行的 CSS 读取脚本，位于 `scripts/probes/`，通过 `scripts/cdp.js eval` 在目标页上下文里执行，返回 JSON。所有上限都写死在脚本内部，不要调高——这是防上下文溢出的主要手段。

## 运行方式

```bash
C="C:/Users/Yang/.workbuddy/skills/design-system-analyzer/scripts/cdp.js"
P="C:/Users/Yang/.workbuddy/skills/design-system-analyzer/scripts/probes"
node "$C" eval "$P/00-challenge.js" 0
```

`0` 是标签页参数，可换成 URL 片段或标题片段。

## 探针清单

| 文件 | 返回字段 | 说明 |
|---|---|---|
| `00-challenge.js` | `verdict`、`signals`、`title`、`bodyChars` | 反爬检测。强信号为 Cloudflare 文案、`Verify you are human`、`Just a moment` 标题、`challenge/captcha/access denied` 标题、页面含 hCaptcha/reCAPTCHA/Turnstile 组件；正文少于 10 字符单独判为 `empty-body`。**短正文本身不算挑战**，避免把单屏落地页误判。`CHALLENGE_DETECTED` 时必须停下来让用户人工过验证 |
| `01-tokens.js` | `tokenCount`、`totalFound`、`omitted`、`tokens.{colors,spacing,typography,motion,other}` | 读取 `:root` 及带 `:root` 的主题选择器（含 `[data-color-mode]`、`@media`/`@supports`/`@layer` 递归）内的 `--*` 自定义属性。分类后按语义优先级排序（前景/背景/边框/强调色优先，`var()` 引用与 brand/icon 类降权），配额 colors 26 / spacing 8 / typography 8 / motion 6 / other 2，共 50 项 |
| `02-animation.js` | `keyframeCount`、`transitionCount`、`data.{keyframes,animationUsage,transitions}` | 递归进入 `@media`；关键帧 10 个、过渡 15 条；另取样内联 animation 元素 |
| `03-interactions.js` | `count`、`interactions[].{selector,changes}` | 只保留 `color/background/transform/boxShadow/borderColor/opacity/scale/filter` 这类可视变化，按 button/a/input 优先排序，上限 15 条 |
| `04-typography.js` | 以 `h1/h2/h3/body/p/button/a` 为键 | 读取 `getComputedStyle` 的 fontFamily 首项、fontSize、fontWeight、lineHeight、letterSpacing |
| `05-layout.js` | `borderRadius[]`、`gaps[]`、`shadows[]` | 从容器与按钮取样，各上限 5 项，阴影最多 3 条 |
| `06-stack.js` | 字符串数组 | 检测 Tailwind / Bootstrap / React / Vue / Next / Nuxt / Framer / Chakra / Mantine / AntD / MUI |

## 常见异常及判读

1. `tokenCount: 0`：站点没有在 `:root` 定义 CSS 变量，或样式表跨域不可读。记为 `Not observed`，不要凭空补色值。
2. `keyframeCount: 0` 但页面明显有动画：动画可能由 JS 库（Framer、GSAP）内联驱动，或来自跨域 CSS。如实记录。
3. 探针报 `Page JS error`：说明脚本在页面上下文抛错，通常是页面尚未加载完。先 `node "$C" text 0` 确认页面已就绪，再重跑该探针。
4. 所有探针都返回空：检查 `cdp.js status` 的标签页列表是否指向正确的标签页。`open` 会新开标签页，**用 `last` 而不是 `0`**。
5. `01-tokens.js` 返回的 `omitted.colors > 0`：说明站点配色变量比配额多，输出里要注明这是抽样结果，不得声称覆盖全部配色。
6. `06-stack.js` 只做启发式判断，同站可能出现多项命中（例如 React 应用同时被识别为 Emotion），落到模板时以主要框架为准并标注不确定。

## 输出映射

| 提取数据 | 模板章节 |
|---|---|
| `01` 的 colors | Design Token System > Colors |
| `01` 的 spacing + `05` 的 borderRadius | Spacing, Radius & Borders |
| `01` 的 typography + `04` | Typography |
| `02` 的 keyframes / animationUsage / transitions | Animation & Motion |
| `03` 的 interactions | Component Styling > State Transitions |
| `05` 的 gaps | Layout Principles |
| `06` | Implementation Notes |
