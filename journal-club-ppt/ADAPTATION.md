# WorkBuddy 适配记录

上游：[SciToolsmith/journal-club-ppt](https://github.com/SciToolsmith/journal-club-ppt)，安装版本 `f943bbd`（main）。安装位置：`C:\Users\Yang\.workbuddy\skills\journal-club-ppt`（WorkBuddy 用户级技能目录）。

## 为什么需要适配

上游是 **Codex 技能**。经代码核实，其构建链硬依赖 Codex 宿主专有组件，WorkBuddy 均不提供：

| 依赖 | 证据 |
|---|---|
| `load_workspace_dependencies` | `SKILL.md:24`、`scripts/prepare_sources.py`、`scripts/build_deck.mjs:37/362/376/446` |
| `@oai/artifact-tool`（私有包，不从公共 npm 安装） | `scripts/build_deck.mjs:39`；`README.md:131` |
| `sharp` | `scripts/build_deck.mjs:42` |
| Codex Presentations 技能（定稿与渲染） | `scripts/build_deck.mjs:375-401` |
| PDF / Presentations / 配套工作区运行时 | `README.md:32` |

若只安装不适配，技能会被加载但无法产出 PPTX。

## 改动清单

| 文件 | 处理 |
|---|---|
| `SKILL.md` | **重写**为 WorkBuddy 适配版：保留三项逐项提问、组会结构、内容/证据规范；替换第四节执行链为 `prepare_sources.py` + `slidep` DSL + `check-pptx`；明确禁用 Codex 专有调用 |
| `UPSTREAM-SKILL.md` | **新增**，原 `SKILL.md` 完整备份 |
| `ADAPTATION.md` | **新增**，本文件 |
| `references/workbuddy-build.md` | **新增**，构建命令、K105 几何、四套配色、DSL 约束、限制说明 |
| `examples/slides/*.slide` | **新增** 8 个 K105 页面模板，全部通过 `slidep lint` |
| `examples/assets/sample_figure.png` | **新增**，模板用的示例图（来自上游预览） |
| `scripts/prepare_sources.py` | **修复 2 处 Windows 兼容问题**：`_paper_lock` 原用 POSIX 专有 `fcntl`，改为 Windows 走 `msvcrt` 字节范围锁；补 `import os`。另把依赖报错中的 Codex 提示改为通用安装提示 |
| `scripts/wb_apply_theme.py` | **新增**，把蓝色基准模板机械替换为用户所选主题色，堵住「选紫色却出蓝色」的缺口 |
| `references/*.md`、`assets/*`、`agents/`、`tests/`、`scripts/build_deck.mjs` 等 | **原样保留**，作为规范与上游留档 |

未改动：`workflow.py`（实测可直接在 WorkBuddy 下运行）、`report-sections.json`、`theme-palettes.json`、K105 模板与预览资源。

## 复核中发现并已修复的缺陷

模板把 K105 蓝色写成字面色值，而 `check-pptx` 只校验页数与原生文字，**不校验配色**。因此「用户选紫色、成品仍是蓝色」不会被任何门禁拦住。实测证据：确认 `theme=purple` 的任务生成 8 页后，PPTX XML 中色值仍为 `32497B / E9EDF5 / A9B6D0`。已用 `scripts/wb_apply_theme.py` 修复，并要求在写页面前先执行替换。

## 环境准备（已完成）

- 安装 PDF 预处理依赖到 WorkBuddy 内置 Python 3.13.14：`pypdf 6.21.4`、`Pillow 13.0.0`、`pypdfium2 5.14.0`。
- 安装 `tzdata 2026.6`：Windows 不自带 IANA 时区库，缺它会使 `workflow.py --timezone Asia/Shanghai` 报「未知 IANA 时区」。
- `slidep` 已内置于 `C:\Users\Yang\.workbuddy\binaries\node\versions\22.22.2-6\slidep`，converter `0.4.4-alpha`。

## 验证记录（2026-11-06，本机实测）

| 验证项 | 结果 |
|---|---|
| `slidep create` | `ok: true`，生成空白 PPTX |
| `slidep upsert-dsl` + `lint` | 8 个模板逐页 `ok: true`，`diagnostics: []` |
| 完整 8 页写入后 `workflow.py check-pptx` | `status: pass`，`slide_count: 8`；第 6 页 1 张图、第 7 页 2 张图，每页均有原生文字 |
| `workflow.py init` / `confirm-pages` / `confirm-theme` / `confirm-presenter` | 全部成功 |
| `prepare_sources.py preflight` | `status: ready`，renderer `pdfium 5.14.0` |
| `prepare_sources.py prepare` / `crop` | 生成 `fulltext.txt`、`pages.json`、页面预览、裁图与 sidecar |
| 字体名 | `微软雅黑` 触发 `falling back to "Sans"` 告警；`Microsoft YaHei` / `SimHei` / `Noto Sans SC` 无告警，已写入规范 |
| 上游回归测试 `python -m unittest discover -s tests -p 'test_*.py'` | 69 项运行，68 项通过；唯一错误为 `test_symlink_output_escape_is_rejected`（Windows 创建符号链接需特权，`WinError 1314`），与适配改动无关 |
| 并发锁互斥（两进程） | A 持锁期间 B 立即被拒并给出原文错误；A 释放后 B 可正常获取 |
| 真实论文预处理（`agriculture-15-02007.pdf`） | 22 页、0 提取问题、2.4 秒，生成全文 / 页映射 / 22 张预览；裁图成功并写 sidecar |
| 主题替换（四主题） | blue 0 处、teal / red / purple 各 75 处，`unmapped` 均为空；成品 XML 抽样：purple 仅余 `671D6F/F0E8F1/C2A5C5`，teal 仅余 `2F6B76/EAF0F1/ACC4C8`，红色同理，蓝色主色完全消失 |
| 成品字体落盘 | PPTX XML 中 `typeface="Microsoft YaHei"`，未回退为 Sans |
| 文档相对链接 | SKILL.md / ADAPTATION.md / workbuddy-build.md 共 24 个相对链接，缺失 0 |
| 模板结构 | 8 个 `.slide` 均以 `</Slide>` 收尾，无 `import` / `export` / `grid` / `calc()`；行尾统一 LF |

验证使用空白 1 页 PDF 与示例图，验证的是**工具链连通性与版式**，不证明对任意论文的科学理解、选图或排版正确。

## 仍然存在的限制

1. **无全稿 PNG 渲染验收**：上游 `--finalize-pptx` 依赖 Codex Presentations 渲染器，本环境没有。替代方案是逐页 `slidep lint` + 预览面板 + 用户复核；不得声称已完成全稿渲染目视验收。
2. **`check-plan` / `finalize` 默认跳过**：二者绑定上游 `papers.json`、`deck-plan.json`、`review.json` 的严格字段与散列。适配版以 `check-pptx` 作为页数/隐藏页/原生文字/占位符门禁。
3. **不复用 starter.pptx**：slidep 在空白文稿上重建原生对象，成品视觉逼近 K105 但非模板二进制同源。
4. **`build_deck.mjs` / `deck_components.mjs` / `prepare_template.mjs` / `navigation.mjs` 不可执行**，仅留档。
5. 上游 `references/build-api.md`、`presentation-build.md` 描述旧构建器，勿按其中命令操作。
6. **`check-pptx` 只做包结构与页数校验**：不校验配色、字号、可读性或科学内容。配色靠 `wb_apply_theme.py` 的机读报告，可读性与事实靠逐页 `lint` + 人工/代理复核；不能把 `check-pptx: pass` 当作成品合格的充分条件。
7. **`slidep` 依赖本地 editor_sdk**（默认 `http://localhost:39099`）；服务不可用时 `create` / `upsert-dsl` 直接失败，`lint` 仍可用。

## 同步上游

当前改动在 git 工作区中**未提交**，可用 `git diff` 审阅。同步上游前建议：

```bash
cd C:/Users/Yang/.workbuddy/skills/journal-club-ppt
git diff > ../journal-club-ppt-wb.patch   # 保存适配补丁
git stash                                  # 暂存本地改动
git pull --ff-only
git stash pop                              # 重新应用，冲突时以 SKILL.md / prepare_sources.py 为准
```

`SKILL.md` 与 `scripts/prepare_sources.py` 是最可能与上游冲突的两个文件；`references/workbuddy-build.md`、`examples/`、`ADAPTATION.md`、`UPSTREAM-SKILL.md` 为本地新增，不受影响。
