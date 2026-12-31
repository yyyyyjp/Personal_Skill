# Design System Analyzer（WorkBuddy 适配版）

从任意网站反推设计规范：通过 CDP 直连本机 Edge/Chromium 读取 CSS，提取 token、动效、交互状态，再按固定模板生成 Design System Prompt。

与上游相比，浏览器控制层由 Chrome DevTools MCP 换成了本技能自带的零依赖 CDP 客户端，因此在没有该 MCP 的宿主（如 WorkBuddy）里也能执行。

## 能力

- 深度提取：CSS 变量、@keyframes、transition、伪类交互状态、字体计算值、圆角/间距/阴影
- 上下文受控：token 50 项配额（按语义优先级分配）、关键帧 10 个、过渡 15 条、交互 15 条
- 反爬处理：识别 Cloudflare/CAPTCHA，暂停并请用户人工过验证，不尝试绕过
- 模板化输出：严格套用 `references/design-system-template.md`

## 目录结构

```
design-system-analyzer/
├── SKILL.md
├── README.md
├── ADAPTATION.md
├── UPSTREAM-SKILL.md              # 上游原文备份
├── references/
│   ├── design-system-template.md
│   ├── analysis-guide.md
│   └── setup-guide.md
└── scripts/
    ├── cdp.js                     # CDP 客户端：status / tabs / open / eval / text
    └── probes/
        ├── 00-challenge.js
        ├── 01-tokens.js
        ├── 02-animation.js
        ├── 03-interactions.js
        ├── 04-typography.js
        ├── 05-layout.js
        └── 06-stack.js
```

## 使用

触发语：「分析这个网站的设计」「提取 https://x.com 的 UI 风格」「从这个 URL 建一套设计系统」「学习这个页面的视觉风格」。

快速自检：

```bash
node scripts/cdp.js status
```

## 运行前提

- Node ≥ 21
- Edge/Chromium 以 `--remote-debugging-port=9222` 启动；WorkBuddy 中必须用后台任务方式启动（见 `references/setup-guide.md`）
