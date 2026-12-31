# 浏览器调试端口配置

本技能通过 Chrome DevTools Protocol 读取页面 CSS，需要浏览器以调试端口启动。WorkBuddy 环境下推荐用独立 Edge 配置目录，不影响日常浏览器的登录态与设置。

## 1. 关闭已占用 9222 端口的实例

一个调试端口只能属于一个浏览器实例。若 `node scripts/cdp.js status` 显示 down，但 Edge 正在运行，先完全退出该实例再启动。

## 2. 启动带调试端口的浏览器

Windows：

```bash
"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
  --remote-debugging-port=9222 \
  --user-data-dir="C:/Users/Yang/.agent-browser/edge-profile" \
  --no-first-run --no-default-browser-check \
  --disable-features=msEdgeSidebarV2 "about:blank"
```

macOS / Linux 把可执行文件路径换成对应位置即可。

**在 WorkBuddy 里必须把这条命令交给 Bash 工具以 `run_in_background: true` 执行**，否则浏览器进程会在命令结束时被回收，端口随即消失。

## 3. 验证

```bash
node "C:/Users/Yang/.workbuddy/skills/design-system-analyzer/scripts/cdp.js" status
```

期望输出 `CDP: up (port 9222) | ... | tabs: N`。也可直接访问 `http://127.0.0.1:9222/json/version` 看原始 JSON。

## 4. 为什么用独立配置目录

- `--user-data-dir` 指向的目录与日常 Edge 配置互不影响，Cookie 会持久保留，第二次分析同一站点时往往已处于登录态。
- 登录墙后的页面可直接分析，无需额外处理认证。
- 有头模式更容易通过人机校验；本技能不做验证码绕过，遇到挑战时由用户手动完成。

## 5. 排错

| 现象 | 处理 |
|---|---|
| `CDP: down` | 端口未开。确认 Edge 是以 `--remote-debugging-port` 启动，且没有另一个实例占用该端口 |
| `WS connection failed` | 端口活着但目标已关闭。重跑 `status` 看标签页列表 |
| `No tab matching "xxx"` | 用 `tabs` 列出实际标题/URL，改用索引 |
| 页面能开但探针全空 | 多为跨域样式表或 Shadow DOM，属正常限制，记为 `Not observed` |
| 浏览器一启动就被回收 | 忘了用后台任务方式启动。改用 Bash 的 `run_in_background: true` |
