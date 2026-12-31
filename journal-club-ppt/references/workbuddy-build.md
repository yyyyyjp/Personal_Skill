# WorkBuddy 构建链：slidep + K105

本文是 [SKILL.md](../SKILL.md) 第四节的执行细则。上游 `build-api.md` / `presentation-build.md` 描述的是 Codex 的 `@oai/artifact-tool` 构建器，在本环境**不适用**，仅作历史留档。

## 1. 已验证的运行时

在本机（Windows / WorkBuddy）实测通过：

| 组件 | 位置 / 版本 | 状态 |
|---|---|---|
| `slidep` | `C:\Users\Yang\.workbuddy\binaries\node\versions\22.22.2-6\slidep`，converter 0.4.4-alpha | `create` / `upsert-dsl` / `lint` 均通过 |
| Python | `C:\Users\Yang\.workbuddy\binaries\python\versions\3.13.12\python.exe`（3.13.14） | `workflow.py`、`prepare_sources.py` 通过 |
| PDF 依赖 | pypdf 6.21.4 / Pillow 13.0.0 / pypdfium2 5.14.0 | `preflight` = `ready` |
| 时区数据 | tzdata 2026.6 | Windows 不自带 IANA 库；`workflow.py --timezone Asia/Shanghai` 需要它 |
| editor_sdk | `http://localhost:39099`（slidep 默认） | `create` / `upsert-dsl` 依赖该本地服务，需保持编辑器可用 |

`slidep create` 与 `upsert-dsl` 通过本地 editor_sdk 写入；`lint` 是纯本地布局检查，不依赖该服务。

**工作目录**：所有 `slidep` 命令在**项目目录**下执行，不要在技能目录下执行。实测 slidep 会在当前工作目录生成 `.cache/`（媒体缓存）与 `.slidep/`（命令日志），在技能目录下运行会污染安装目录。

## 2. 目录与命令

```text
<workspace>/
└── <项目目录>/                      # 目录名 = pptx 文件名去后缀
    ├── assets/                      # 裁图、原图（文件名用英文/数字/下划线）
    ├── slides/01.slide, 02.slide…   # 每页一个 DSL 源文件
    └── <项目目录>.pptx
```

```bash
# 0) 任务状态与三项确认（python 为本机默认 Python）
python scripts/workflow.py init --workdir <任务目录> --pdf <论文.pdf> [--pdf <其他.pdf>]
python scripts/workflow.py confirm-pages --workdir <任务目录> --pages 12 --user-answer "<原话>"
python scripts/workflow.py confirm-theme --workdir <任务目录> --theme blue --user-answer "<原话>"
python scripts/workflow.py confirm-presenter --workdir <任务目录> --name "<称呼>" --user-answer "<原话>"
#   明确不显示时把 --name 换成 --omit

# 1) PDF 预处理与裁图（详见 source-preparation.md）
python scripts/prepare_sources.py preflight
python scripts/prepare_sources.py prepare --workdir <任务目录>
python scripts/prepare_sources.py crop-batch --workdir <任务目录> --items <裁图列表.json> --dpi 220

# 2) 套用用户所选主题色（模板以蓝色为基准，必须先替换）
python scripts/wb_apply_theme.py --theme <blue|teal|red|purple> --src examples/slides --out "<项目目录>/slides"

# 3) 建空白文稿，成功后立即 present_files 打开预览面板
cd "<项目目录>" && slidep create "<项目名>.pptx"

# 4) 逐页：写入 → 追加 → 检查；不通过则替换同一页再检查
slidep upsert-dsl "<项目目录>/<项目名>.pptx" --dsl-file "slides/01.slide"
slidep lint "<项目目录>/<项目名>.pptx" --dsl-file "slides/01.slide" --page-index 0
slidep upsert-dsl "<项目目录>/<项目名>.pptx" --dsl-file "slides/01.slide" --page-index 0

# 5) 交付门禁
python scripts/workflow.py check-pptx --workdir <任务目录> --pptx "<项目目录>/<项目名>.pptx"
```

**页下标**：首页为 0，按写入顺序递增；修复时复用同一 `--page-index`，不要按文件名或目录排序推断。`lint` 返回 `ok: false` 时按 `diagnostics` 的 `ruleId`（`no-overflow` / `zero-size-text` / `component-overlap` / `child-containment` / `zero-position`）修 `.slide`，再 `upsert-dsl --page-index N` 覆盖并重新 `lint`。

`check-pptx` 校验：实际页数 = 用户确认页数、无隐藏页、每页至少一段原生文字、无模板占位符（`请输入` / `请根据` / `20XX` / `汇报人：XXX`）。已实测可正确解析 slidep 生成的 PPTX。

## 3. K105 版式参数

画布固定 **1280 × 720 px**（与 slidep 默认一致，16:9）。几何取自 [starter-manifest.json](../assets/k105-blue/starter-manifest.json)，字号取自 [layout-catalog.json](../assets/k105-blue/layout-catalog.json)。

| 元素 | 参数 |
|---|---|
| 封面/结束页横带 | `x=0, y=211.42, w=1280, h=261.78`，主色实底；带中央大标题 |
| 左上角短线（3 条，主色） | `(36.365, 27.573, 62.635, 6.396)`、`(36.365, 38.178, 45.439, 6.396)`、`(36.365, 48.784, 30.604, 6.396)` |
| 右下角短线（3 条，主色） | `(1181, 686.367, 62.635, 6.396)`、`(1198.196, 675.761, 45.439, 6.396)`、`(1213.03, 665.156, 30.604, 6.396)` |
| 封面标题 | 66pt 粗体白字，横带内居中 |
| 结束页标题 | 44pt 白字「汇报完毕，敬请老师同学批评指正！」 |
| 正文页标题 | 24pt；双层标题：左上「篇号.小节号 小节名」，其下为本页具体主题 |
| 正文 / 目录 | 12–18pt / 20pt |
| 署名与日期 | 横带下方居中，20pt 深色；日期 `YYYY.MM.DD` |

**配色唯一来源**为 [theme-palettes.json](../assets/theme-palettes.json)，按用户所选主题整体替换，不要混用：

| theme | primary | light | rule | ink | gray | muted_on_primary |
|---|---|---|---|---|---|---|
| blue | `#32497B` | `#E9EDF5` | `#A9B6D0` | `#252B35` | `#626873` | `#D6DBE5` |
| teal | `#2F6B76` | `#EAF0F1` | `#ACC4C8` | `#252B35` | `#626873` | `#D5E1E4` |
| red | `#AD2C34` | `#F7EAEB` | `#DEABAE` | `#252B35` | `#626873` | `#EFD5D6` |
| purple | `#671D6F` | `#F0E8F1` | `#C2A5C5` | `#252B35` | `#626873` | `#E1D2E2` |

原文科研图保持原色，不随主题改色。

## 4. SlideDSL 约束（已实测）

- 每页最后一个表达式必须是 `<Slide>`；禁止 `import` / `export` / hooks / `module`。
- 仅支持 Flex 布局（`display: 'flex'`），禁止 `grid`、`calc()`。
- 总高度必须 ≤ 720px；`Slide` 的 `padding` 是安全区，不得用绝对定位绕过。背景装饰可绝对定位。
- 换行用 `<br />`，局部样式用 `<span style={{...}}>`，不用 `\n` / `<strong>` / `<em>`。
- 图片 `src` 必须是项目内相对路径（如 `assets/fig3.png`），先落盘再写页面，禁止在线 URL 和占位符。
- **字体名必须用英文**：`fontFamily: 'Microsoft YaHei'`。实测写中文字面名 `微软雅黑` 会触发 `couldn't load font … falling back to "Sans"`，中文宽度按回退字体计算，布局检查失真；`Microsoft YaHei` / `SimHei` / `Noto Sans SC` 均无此告警。PPTX 内仍写入对应字体名，Windows 上可正常显示。
- 组件文档位于内置技能：`…/workbuddy-pptx/skills/workbuddy-pptx/references/dsl/{slide,box,text,image,svg,table,chart}.md`。

## 5. 页面模板

[examples/slides](../examples/slides) 提供已通过 `lint` 的 K105 版式起点：

| 文件 | 用途 |
|---|---|
| `01-cover.slide` | 固定封面：横带 + 角落短线 + 组会汇报 + 署名日期 |
| `02-contents.slide` | 多篇总目录：细边框 + 序号短题名列表 |
| `03-section-divider.slide` | 章节过渡：大号章节号 + 当前篇高亮 |
| `04-paper-info.slide` | `n.1 文献基本信息`：双层标题 + 元信息表 |
| `05-content-text.slide` | 正文：双层标题 + 自然段落（独立短说明） |
| `06-content-figure.slide` | 正文：双层标题 + 单图 + 图注 + 读图提示 |
| `07-content-two-figures.slide` | 正文：双图并排 |
| `08-closing.slide` | 固定结束页 |

模板中的中文为示意文字，替换时保持几何与字号。`06`/`07` 引用的 `assets/sample_figure.png` 是示例图，实际使用须换成 `crop` 产出的真实裁图并复制到项目 `assets/`。

**模板以蓝色（`#32497B` 系）为基准书写**，不能直接用于青/红/紫主题。必须先执行主题替换，再写入 PPTX：

```bash
python scripts/wb_apply_theme.py --theme purple --src examples/slides --out "<项目目录>/slides"
```

脚本只重写 `theme-palettes.json` 中的六个色位（primary / light / rule / ink / gray / muted_on_primary，其中四主题相同的 ink、gray、white 不会被改动），输出 JSON 报告：`mapping` 为实际替换表，`unmapped` 列出未映射的十六进制色值。`unmapped` 非空时必须判别那是科研图原色还是漏改的模板色。实测 blue 基准 0 处替换、teal / red / purple 各 75 处，替换后成品 XML 中蓝色主色完全消失。

## 6. 已知限制（不得隐瞒）

1. **无全稿 PNG 渲染验收**。上游 `--finalize-pptx` 依赖 Codex Presentations 渲染器，本环境没有。可用的是 `slidep lint` 的逐页布局诊断、预览面板实时查看和用户复核；不能声称「已完整渲染并逐页目视检查」。
2. **`check-plan` / `finalize` 默认跳过**。二者要求上游 `papers.json`、`deck-plan.json`、`review.json` 的严格字段与散列绑定；适配版不强制维护这些文件。
3. **不复用 upstream starter.pptx**。它是 25 页参考模板与已清理的 11 页 starter，slidep 在空白文稿上逐页重建原生对象，因此成品是全新可编辑 PPTX，视觉上逼近 K105 而非二进制同源。
4. **`build_deck.mjs` 系列不可执行**：依赖 `@oai/artifact-tool`（私有包）、`sharp` 与 Codex Presentations 定稿，本环境无这些组件。
5. 中文长文本的字宽按 `Microsoft YaHei` 计算，若用户机器缺少该字体，PowerPoint 会回退并在极少数密集页产生换行差异；密集页建议保留 10–15% 余量。
