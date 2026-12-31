---
name: edge-browser-control
description: 用 CDP（DevTools 协议）直接控制本机 Edge/Chromium 浏览器——打开页面、点击、填表、读取正文、截图、触发并等待文件下载。当需要操作真实浏览器完成网页任务（登录态下载、动态渲染页面抓取、表单提交、页面截图取证）时使用。零依赖，仅需 Node ≥ 21。
allowed-tools: Bash
---

# Edge 浏览器控制（CDP）

通过 DevTools 协议控制一个带调试端口的 Edge 实例。无需 Playwright / Puppeteer / npm 安装。

**入口脚本**：`C:\Users\Yang\.workbuddy\skills\edge-browser-control\bcli.js`（下称 `bcli`）

所有命令都在 Bash 中执行：

```bash
B="C:/Users/Yang/.workbuddy/skills/edge-browser-control/bcli.js"
node "$B" <command> [args]
```

## 前置：启动浏览器

```bash
node "$B" status      # 检查端口 9222 是否已就绪
node "$B" start       # 未启动则拉起 Edge（独立配置目录，保留登录态）
```

> **在本工作台（WorkBuddy）里必须用后台任务方式启动**，否则浏览器会在命令结束时被回收：
> 把下面这条命令交给 Bash 工具的 `run_in_background: true` 执行，而不是用 `bcli start`。
>
> ```bash
> "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
>   --remote-debugging-port=9222 \
>   --user-data-dir="C:/Users/Yang/.agent-browser/edge-profile" \
>   --no-first-run --no-default-browser-check \
>   --disable-features=msEdgeSidebarV2 "about:blank"
> ```
>
> 原因是 Bash 工具会清理脱离进程组的子进程（`detached + unref` 也救不回来）。`bcli start` 只适合在常驻终端里用。

- 调试端口：`9222`（可用 `CDP_PORT` 覆盖）
- 配置目录：`C:\Users\Yang\.agent-browser\edge-profile`（可用 `CDP_PROFILE` 覆盖）
- 该目录是**独立的浏览器配置**，与日常 Edge 配置互不影响。首次使用需在该窗口内登录目标网站，之后 Cookie 会持久保留。
- `start --headless` 可无头启动，但登录类网站建议有头运行，便于处理验证码。

## 命令速查

| 目的 | 命令 |
|---|---|
| 状态 / 标签页列表 | `status`、`tabs` |
| 新开页面 | `open <url>` |
| 导航 / 后退 | `nav <tab> <url>`、`back <tab>` |
| 读取正文 | `text <tab> [selector]` |
| 读取 HTML | `html <tab> [selector]` |
| 执行 JS | `js <tab> "<expression>"` |
| 读属性 | `attr <tab> <selector> <name>` |
| 截图 | `shot <tab> <file.png>` |
| 点击 | `click <tab> <selector>` |
| 填写 / 回车提交 | `type <tab> <selector> "<text>"`（文本末尾加 `\n` 表示回车） |
| 等元素 / 等文字 | `wait <tab> <selector> [ms]`、`waittext <tab> "<text>" [ms]` |
| 下载并等待落盘 | `dl <tab> <selector> <dir>` |
| 同源链接触发下载 | `dlhref <tab> <url> <dir> [文件名]` |
| 页内 fetch 存文件 | `grab <tab> <url> <dir> [文件名]` |
| 导航触发下载 | `dlnav <tab> <url> <dir>` |
| 仅等待落盘 | `dlwait <tab> <dir> [ms]` |

`<tab>` 可写索引 `0`/`1`、URL 或标题的子串（如 `cnki`），写 `""` 表示第一个标签页。

## 典型工作流

### 1. 抓取动态页面正文

```bash
node "$B" open "https://example.com/list"
node "$B" wait 0 ".item" 15000
node "$B" text 0 ".item"
```

### 2. 触发下载并确认文件落地

```bash
node "$B" dl 0 "a.download-btn" "F:/目标目录"
# 输出 SAVED <路径> (<字节数>) 即成功
# 输出 NO FILE 则表示点击后未产生文件（多为未登录 / 无权限 / 走了弹窗）
```

下载行为通过 `Browser.setDownloadBehavior` 设定，会覆盖浏览器默认下载目录；`.crdownload` 未完成文件会被忽略，只有文件大小稳定后才判定完成。

### 3. 判断登录态

```bash
node "$B" js 0 "document.body.innerText.includes('我的账户') ? 'logged-in' : 'guest'"
```

## 注意事项

1. **一个调试端口只能属于一个浏览器实例**。若 `status` 显示 down 但 Edge 已在运行，需先完全退出该浏览器再启动，否则端口不会打开。
2. **下载目录可能被忽略**：部分 Edge 版本会无视 `Browser.setDownloadBehavior`，文件仍落到 `C:\Users\Yang\Downloads`。若 `dl`/`grab` 报 `NO FILE`，先检查默认下载目录，再把文件 `mv` 到目标位置。`grab` 输出 `OK <字节数>` 说明内容已取到，只是落盘位置不对。
3. 点击用 `element.click()`（JS 派发）实现，覆盖绝大多数场景；若页面框架（如知网的部分按钮）只响应真实鼠标事件，改用 `js` 命令直接调用页面函数或跳转链接：
   ```bash
   node "$B" js 0 "location.href=document.querySelector('a.dl').href"
   ```
4. 部分站点在无头模式下会触发风控，遇到验证码/滑块时应改为有头模式人工过一次。
5. 下载目录必须是已存在的可写路径，`dl` / `dlhref` 会自动创建。
6. 任务结束后可用 `stop` 关闭浏览器（发送 `Browser.close`）。

## 付费墙判定（重要）

抓取文献前先确认有没有订阅权限，否则会白跑。判定方法：

```bash
node "$B" js 0 "JSON.stringify([...document.querySelectorAll('a,button')].map(e=>e.innerText.trim()).filter(t=>/sign in|purchase|subscribe|access/i.test(t)))"
```

- 出现 `Sign In or Purchase`、`Sign in to Continue Reading`、`Get Access` → 无权限，不要继续尝试，直接告知用户需要机构订阅。
- ScienceDirect 出现 `Are you a robot?` / captcha challenge → 反爬拦截，需人工过验证，脚本无法绕过。
- 开放获取（MDPI、Frontiers、部分 Elsevier OA）可直接 `dlhref` 到 `/pdf` 路径。
