# Personal_Skill

个人自定义 AI Skill 仓库，用于集中管理、版本控制和跨项目同步自己制作的所有 Skill。

## 技能目录（Skill 列表）

| 文件夹 | 中文名称与描述 | 适用场景 | 入口文件 |
| :--- | :--- | :--- | :--- |
| [`motor-control-tutor`](./motor-control-tutor) | **电机学与控制理论导师（机械工程视角 + 渐进式可视化）**：面向机械工程研一（电机控制方向）的理论讲解与算法推导技能。采用“先理解作用 → 最小标量模型 → 极简数字手算 → 推广矩阵形式 → 电机控制应用 → 互动小测”的渐进式教学骨架，配合课本级 SVG 控制框图、迭代收敛曲线卡、交互式电机空间图解与入门小测卡片。 | 自动控制原理、现代控制、PID、传递函数、状态空间、观测器、RLS/LMS/Adaline、参数辨识、电机学、PMSM、FOC、SVPWM、坐标变换、MTPA、弱磁、无感控制 | [`SKILL.md`](./motor-control-tutor/SKILL.md) |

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

> 最后修改时间：2026-12-29 16:20:03
