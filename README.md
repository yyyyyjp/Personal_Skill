# Personal_Skill

个人自定义 AI Skill 仓库，用于集中管理、版本控制和跨项目同步自己制作的所有 Skill。

## 技能目录（Skill 列表）

| 文件夹 | 中文名称与描述 | 适用场景 | 入口文件 |
| :--- | :--- | :--- | :--- |
| [`motor-control-tutor`](./motor-control-tutor) | **电机学与控制理论导师（机械工程视角 + 渐进式可视化）**：面向机械工程研一（电机控制方向）的理论讲解与算法推导技能。采用“先理解作用 → 最小标量模型 → 极简数字手算 → 推广矩阵形式 → 电机控制应用 → 互动小测”的渐进式教学骨架，配合课本级 SVG 控制框图、迭代收敛曲线卡、交互式电机空间图解与入门小测卡片。 | 自动控制原理、现代控制、PID、传递函数、状态空间、观测器、RLS/LMS/Adaline、参数辨识、电机学、PMSM、FOC、SVPWM、坐标变换、MTPA、弱磁、无感控制 | [`SKILL.md`](./motor-control-tutor/SKILL.md) |
| [`design-style`](./design-style) | **前端视觉风格设计**：内置 32 套设计系统提示词，生成具有辨识度、非模板化的前端界面代码。 | 网页/前端开发、UI 组件、落地页、仪表盘、指定美学风格（新粗野主义、极简、赛博朋克等） | [`SKILL.md`](./design-style/SKILL.md) |
| [`design-system-analyzer`](./design-system-analyzer) | **网站设计规范分析**：通过本地 CDP 控制真实浏览器提取 CSS 变量、配色、间距、动效与交互状态，生成完整 Design System Prompt。 | 分析网站 UI 风格、提取设计 token、据网页反推设计规范 | [`SKILL.md`](./design-system-analyzer/SKILL.md) |
| [`edge-browser-control`](./edge-browser-control) | **Edge 浏览器控制（CDP）**：零依赖直接控制本机 Edge/Chromium 完成页面打开、点击、填表、正文读取、截图与文件下载。 | 登录态网页操作、动态页面抓取、表单提交、截图取证（需 Node ≥ 21） | [`SKILL.md`](./edge-browser-control/SKILL.md) |
| [`journal-club-ppt`](./journal-club-ppt) | **组会文献汇报 PPT**：将一篇或多篇学术论文 PDF 制作成可编辑的中文组会汇报 PPT（K105 模板，WorkBuddy slidep 适配版）。 | 学术论文汇报、组会 PPT 制作、文献精读演示 | [`SKILL.md`](./journal-club-ppt/SKILL.md) |
| [`reverse-engineer-anything`](./reverse-engineer-anything) | **逆向工程（REA）**：对原生、.NET、Electron/JS、打包应用、固件与浏览器目标进行逆向分析与重建，支持构建 AgentEnv 环境包。 | 程序逆向、反编译分析、版本行为对比、Web 应用抓取重建 | [`SKILL.md`](./reverse-engineer-anything/SKILL.md) |
| [`xxgg-ielts-answer-export`](./xxgg-ielts-answer-export) | **九分学长雅思作答导出**：抓取并整理本人账号在九分学长机考平台（桌面客户端）的雅思作答数据，输出结构化数据集供 AI 复盘分析。 | 雅思听力/阅读/写作作答备份、错题导出、薄弱项数据分析 | [`SKILL.md`](./xxgg-ielts-answer-export/SKILL.md) |
| [`research-topic-design`](./research-topic-design) | **科研选题设计工作坊**：交互式引导科研选题、研究问题收敛、文献空白核验与候选方向对比，最终产出带可追溯证据与可执行研究设计的完整选题报告。 | 缺乏研究方向、选题过于宽泛、评估已有想法、在多个候选课题间做取舍 | [`SKILL.md`](./research-topic-design/SKILL.md) |

## 新增 Skill 规范

1. 每个 Skill 独立放在仓库根目录下的一个文件夹中（文件夹名使用英文小写短横线命名，便于工具识别）。
2. 每个 Skill 文件夹内需包含：
   - `SKILL.md`：Skill 主定义文件（含 YAML frontmatter `name` 与 `description`）。
   - `README.md`：面向人类阅读的中文说明，描述该 Skill 的用途、目录结构、核心特点与适用场景。
   - `references/`（可选）：扩展规范与参考文档。
3. 新增后同步更新本根目录 `README.md` 的技能目录表格。

## Windows 跨工作区同步（目录联接 Junction）

为了实现“修改一处、多处同步生效”，可使用 Windows 目录联接（无需管理员权限）：

```powershell
New-Item -ItemType Junction `
  -Path "<目标工作区>\.agents\skills\<skill-name>" `
  -Target "F:\Skill\Personal_Skill\<skill-name>"
```

> 提示：删除联接时请直接删除目标路径的联接文件夹本身，不要删除其内部子文件，否则会同步删除源目录中的文件。

> 最后修改时间：2026-12-31 09:23:00
