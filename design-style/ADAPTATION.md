# WorkBuddy 适配说明（design-style）

上游：`https://github.com/NakanoSanku/OhMySkills`（MIT），技能子目录 `design-style`。原始 `SKILL.md` 已备份为 `UPSTREAM-SKILL.md`。

## 改动清单

| 文件 | 改动 | 原因 |
|---|---|---|
| `SKILL.md` | `description` 由 YAML 块标量（`description: \|` + 12 行缩进）压成单行 | WorkBuddy 的 frontmatter 解析按行取键值，块标量会让描述只剩一个 `\|`，触发条件全部丢失 |
| `SKILL.md` | 删除 `allowed-tools: Read, Glob, Grep` | 该字段会被解析成工具白名单，而本技能的产出是前端代码，必须保留写入能力；WorkBuddy 下无必要限制 |
| `SKILL.md` | `prompts/` 相对路径改为绝对路径 `C:\Users\Yang\.workbuddy\skills\design-style\prompts\` | 技能被调用时工作目录不固定，相对路径会读空 |
| `SKILL.md` | 补充文件名与风格名不一致的提醒（`SaaS`→`Saas.md`、`Minimal Dark`→`MinimalDrak.md`） | 上游文件名有拼写遗留，直接按名字拼路径会 404 |
| `reference.md` | 顶部加同样的绝对路径说明 | 该文件是补充指南，原先也只用相对路径 |
| `SKILL.md` | 修正上游两处不实描述：①「每套提示词都有 Bold Factor 章节」实测仅 14/32；②「所有提示词结构相同」实测仅 `<role>`/`<design-system>` 包裹相同，内部章节命名差异很大（22/32 无独立 Anti-Patterns）。改为按语义定位 | 若照原文执行，模型会去找并不存在的章节，轻则漏掉 Signature 要素，重则编造“提示词列出的反面模式” |
| `scripts/list-styles.sh` | 重写：用 `BASH_SOURCE` 定位脚本目录，`PROMPTS_DIR="$SKILL_DIR/prompts"` | 上游写的 `../../../prompts` 是三层上级，实际指向技能目录之外，必然失败 |
| `scripts/verify-skill.sh` | 重写：去掉对不存在的 `README.md` 的检查，改为校验实际目录与本机路径 | 上游脚本假设 `.claude/skills/design-style` 布局且要求一个仓库里根本没有的 README，永远报 FAIL |
| `styles-mapping.json` | `metadata.description` 去掉 Claude Code 字样 | 避免误导为宿主专有 |

未改动内容：`prompts/` 下 32 个提示词的文字内容（仅把 CRLF 行尾统一为 LF）、`styles-mapping.json` 的 32 条风格映射。

## 验证结果（本机实测）

| 项目 | 结果 |
|---|---|
| `prompts/` 文件数 | 32，与 `styles-mapping.json` 的 `totalStyles: 32` 一致 |
| 包裹结构 | 32/32 含 `<role>` 与成对的 `<design-system>` |
| 章节命名分布 | `Design Philosophy` 19、`Typography` 24、`Buttons` 26；`Bold Factor` 仅 14、`Non-Generic Bold Choices` 2、`Anti-Pattern` 10、`Avoid` 16 - 说明上游「结构统一」的描述不成立 |
| `scripts/list-styles.sh` | 列出 32 个风格，退出码 0 |
| `scripts/verify-skill.sh` | 通过 10 项，缺失 0 项 |
| 体量 | 最小 6.6 KB、最大 33.7 KB、平均 18.1 KB；单个风格按需读取，不会一次性灌入上下文 |

## 已知限制

1. 提示词本体是英文，产出代码里的注释与文案会随提示词走英文；需要中文界面文案时须在请求里明确要求。
2. `MinimalDrak` 是上游文件名拼写遗留（应为 Minimal Dark），为保证与 `styles-mapping.json` 的 `file` 字段一致，未改名。
3. 技能不判断用户项目的技术栈约束，是否引入 Tailwind/shadcn 等由实现时的上下文决定。
4. 32 套提示词质量不齐：体量从 6.6 KB 到 33.7 KB，章节命名与细致度差异明显；同一风格在不同提示词中给出的字体/颜色具体度不同，不要假定都能给出完整 token 表。
5. 提示词是 2025-12 的版本，内置字体与配色方案可能已有更新（如 Fluent2、Material 的规范迭代），不保证与厂商最新设计语言一致。
