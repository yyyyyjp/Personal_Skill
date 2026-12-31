# Mechanical-Perspective Pedagogy & Visual Patterns

## 0. 《知识讲解示范》标准讲解骨架（渐进式教学模板）

参考 [知识讲解示范.md](./知识讲解示范.md)，讲解新算法/新概念时默认遵循以下 8 段式推进（短问题可合并部分环节，但保持“先作用 → 标量例子 → 工程应用 → 互动自检”的节奏）：

1. **开篇路线预告**：2–3 句话说明学习顺序（如“先理解作用 → 再理解核心公式 → 手算一个数字例子 → 看看在电机控制里怎么用”），并声明纯代数/数值计算将标为 `【数学计算】` 直接给结果。
2. **一、它到底是干什么的（问题驱动）**：用最简单的具体测量/控制问题（例如测电阻有噪声、转速估算有误差）或机械/生活类比引出痛点，最后用**一句话加粗总结核心思想**。
3. **二、最小标量模型与核心公式拆解**：
   - 先用一维/标量最简模型（不急着上矩阵）讲清结构与核心公式；
   - 核心公式用 `\boxed{...}` 突出；
   - 每个物理量/符号均标注**英文全称** + 中文含义 + 直观作用 + 典型取值影响（如“太大易震荡、太小收敛慢”）。
4. **三、极简手算数字例子（Toy Numerical Walkthrough）**：
   - 选取一眼能看懂真实答案的模型（如 $y = 2x$），明确初始条件；
   - 逐项走完**第 1 次**与**第 2 次**更新（强调第 2 次承接第 1 次的结果）；
   - 紧接嵌入**迭代收敛曲线卡**或**数值演进卡**，让读者直观看到连续更新如何逼近真实值。
5. **四、推广到一般/矩阵形式**（如适用）：说明工程中多参数如何打包为向量/矩阵（如 $\varphi_k$、$\theta$、$P$），强调“只是打包写法变了，预测 → 误差 → 增益 → 更新的逻辑完全一样”。
6. **五、在电机控制中的实际应用与文献心法**：
   - 举 1–2 个具体电机控制场景（如 PMSM $R/L$ 在线辨识、SMO/PLL 谐波补偿、$J/B$ 机械参数辨识）；
   - 点明简化假设与实际工程非理想因素（反电动势误差、微分噪声、离散化误差、磁饱和、温升、死区、可辨识性）；
   - 给出**读电机文献的快速抓手**（例如“先找输入 $\boldsymbol{x}$、输出 $\hat y$、权重 $\boldsymbol{w}$ 这三样东西”）。
7. **六、易混概念横向对比**（如适用）：用对比表区分相近算法或概念（如 Adaline+LMS vs RLS、Adaline vs 感知机），点破常见误解。
8. **七、互动入门小测 + 精炼总结与下一步**：
   - 嵌入 `generative_ui` **互动入门小测卡片**（3–4 题概念理解题，点击即反馈）；
   - 用“今天你需要掌握什么”速查表或“记住这三件事”收尾，并给出自然的下一步学习建议。

### `【数学计算】` 标注规范
- **目的**：避免繁琐算术、求导或矩阵代数稀释对核心原理的注意力。
- **做法**：在写明物理/算法公式后，数值代入结果、极值求解结果或考研数学（高数/线代）标准公式直接给出并标 `【数学计算】`（例：`【数学计算】 $K_1 = \frac{1000}{1001} \approx 0.999001$`）。
- **例外**：当用户专门询问“这个公式怎么推出来的”时，启用下方第 2 节的“四步显式推导法”逐行展开。

---

## 1. Mechanical ↔ Electrical / Control Analogy Dictionary

Use these physical mappings to build intuition *before* manipulating equations:

| 电机 / 控制概念 | 机械工程类比 | 数学对应与工程直觉 |
| :--- | :--- | :--- |
| **电阻 $R_s$** | 粘性阻尼器 $B$ (摩擦耗能) | 消耗能量转化为热：$u_R = i R_s \leftrightarrow F_b = v B$ |
| **电感 $L$** | 质量 $m$ / 转动惯量 $J$ | 阻碍“速度(电流)”突变，储存动能(磁能)：$u_L = L \frac{di}{dt} \leftrightarrow F_m = m \frac{dv}{dt}$ |
| **电容 $C$** | 弹簧柔度 $1/k$ | 储存势能，阻碍“电压(力)”突变：$i_C = C \frac{du}{dt}$ |
| **电压 $u$** | 驱动力 $F$ / 驱动转矩 $T$ | 推动“流动(电流/运动)”的广义势/驱动源 |
| **电流 $i$** | 速度 $v$ / 角速度 $\omega$ | 广义流；在永磁同步电机中，$i_q$ 直接等价于产生驱动力的“有效切向力臂电流” |
| **磁链 $\psi = L i$** | 动量 $p = m v$ / 角动量 $J \omega$ | “惯量 × 速度”；能量变化必须先改变动量/磁链，因此电流不能瞬变 |
| **反电动势 $\omega_e \psi_f$** | 随速度增大的反向空气阻力 / 运动反力 | 电机转得越快，自己发出的电压越顶着电源电压，限制了最高转速（引出弱磁需求） |
| **Clarke 变换 ($abc \to \alpha\beta$)** | 把平面内 3 个互成 $120^\circ$ 的力合成到正交 $X\text{-}Y$ 轴 | 空间力系的正交分解，不随转子转动，仍是交流正弦量 |
| **Park 变换 ($\alpha\beta \to dq$)** | 从**地面静止坐标系**跳到**随转子一起旋转的动坐标系** | 理论力学中的动系变换！站在转子上看旋转磁场，磁场静止了（交流变直流） |
| **耦合项 $\pm \omega_e L i$** | 旋转非惯性系中的**牵连/科氏惯性力项** ($\vec{\omega} \times \vec{p}$) | 对旋转坐标求导必然多出 $\omega \times$ 项；电流环前馈解耦就是提前抵消这个“科氏力” |
| **一阶电气环节 $\frac{1}{L s + R}$** | 一阶机械惯性系统 $\frac{1}{J s + B}$ | 时间常数 $\tau = L/R \leftrightarrow J/B$；带宽受限于电感惯性 |
| **s 平面极点位置** | 机械振动系统的模态（固有频率 $\omega_n$、阻尼比 $\zeta$） | 极点越靠左衰减越快；虚轴偏移越大振荡频率越高；阻尼比 $\zeta < 0.707$ 出现超调震荡 |
| **状态观测器 (Luenberger/SMO/ESO)** | 带动力学模型的“软传感器” | 用已知输入 + 动力学方程推算不可测状态，再用实测输出误差做闭环修正 |

---

## 2. 数学推导“四步解剖法”模板

### 反面示例（禁止）
> 由电压方程 $u_q = R_s i_q + L_q \frac{di_q}{dt} + \omega_e(L_d i_d + \psi_f)$，经拉氏变换并忽略耦合项后易得电流环传递函数 $G(s) = \frac{1}{L_q s + R_s}$。（× 读者不知道怎么消掉扰动、为什么能做拉氏变换、$s$ 从哪来）

### 标准示例（推荐）
1. **① 物理起点（定律 + 符号表 + 假设）**
   - 定律：在同步旋转 $dq$ 坐标系下，定子 $q$ 轴的基尔霍夫电压平衡（类比转子切向受力平衡）：
     $$u_q(t) = R_s i_q(t) + L_q \frac{di_q(t)}{dt} + \omega_e(t)\bigl(L_d i_d(t) + \psi_f\bigr)$$
   - 符号与单位：$u_q$ (V) 为定子 $q$ 轴电压，$i_q$ (A) 为转矩分量电流，$R_s$ ($\Omega$) 为相电阻，$L_q$ (H) 为 $q$ 轴电感，$\omega_e$ (rad/s) 为电角速度，$\psi_f$ (Wb) 为永磁体磁链。
   - 假设：忽略磁路饱和、铁耗与交叉饱和效应；在电流环极短采样周期内，假设转速 $\omega_e$ 变化远慢于电流（准稳态假设）。
2. **② 目标预告**
   - 我们的目标是把时域微分方程变成复频域 $s$ 域的“输入-输出比例关系”（传递函数），把电机 $q$ 轴看成“输入是有效电压、输出是电流”的被控对象。
3. **③ 逐行显式变换**
   - 定义扰动/反电势补偿总项 $d_q(t) \triangleq \omega_e(L_d i_d + \psi_f)$，记有效驱动电压 $u_{q,\text{eff}}(t) \triangleq u_q(t) - d_q(t)$  *(移项分离出外部耦合扰动)*
   - 原方程写为：$u_{q,\text{eff}}(t) = R_s i_q(t) + L_q \frac{di_q(t)}{dt}$  *(标准一阶常系数线性微分方程)*
   - 对等式两边作拉普拉斯变换（设初始电流 $i_q(0^-) = 0$）：$U_{q,\text{eff}}(s) = R_s I_q(s) + L_q s I_q(s)$  *(利用微分性质 $\mathcal{L}\{f'(t)\} = sF(s) - f(0^-)$)*
   - 右侧提取公因式 $I_q(s)$：$U_{q,\text{eff}}(s) = (L_q s + R_s) I_q(s)$  *(纯代数合并)*
   - 两边同除以 $U_{q,\text{eff}}(s)$ 和 $(L_q s + R_s)$，得传递函数：$G_p(s) = \frac{I_q(s)}{U_{q,\text{eff}}(s)} = \frac{1}{L_q s + R_s}$  *(得到标准的电压-电流一阶惯性对象)*
4. **④ 结果物理翻译**
   - 分子 `1` 与分母 `L_q s + R_s` 类比机械系统 $\frac{V(s)}{F(s)} = \frac{1}{m s + B}$。
   - 电气时间常数 $\tau_e = \frac{L_q}{R_s}$ 决定了不加控制时电流跟上电压阶跃的快慢；在 FOC 代码中，通过前馈补偿 $+ \hat{\omega}_e(\hat{L}_d i_d + \hat{\psi}_f)$ 把 $d_q(t)$ 抵消掉，PI 控制器面对的就正是这个纯粹的 $\frac{1}{L_q s + R_s}$ 对象。

---

## 3. Recommended Interactive Visualization Catalog (Inline `generative_ui`)

All visuals below should use inline SVG or HTML5 `<canvas>` (listening to `window.addEventListener('themechange', draw)` for Canvas), keep height `<= 450px` when embedded inline, and keep controls to at most 1 compact bar:

1. **电机定转子截面 + 坐标变换同步器**
   - Left: 2D cross-section with A/B/C coils (color/glow scaled by instantaneous current), rotating PM rotor (N/S), fixed $\alpha\beta$ axes, rotating $dq$ axes, and resultant space vector $\vec{i}_s$.
   - Right: Live bar/waveform comparison showing $i_a, i_b, i_c$ oscillating vs $i_d, i_q$ staying DC.
   - Control: $\theta_e$ slider + Play/Pause button.

2. **SVPWM 空间矢量六边形与扇区合成**
   - Hexagonal space-vector diagram ($U_1 \sim U_6$, zero vectors $U_0/U_7$), rotating reference vector $\vec{U}_{\text{ref}}$ inside modulation circle, live projection onto two adjacent basic vectors with $T_1, T_2, T_0$ duty-cycle bars.

3. **s 平面零极点 ↔ 时域阶跃响应实时联动**
   - Left: Complex $s$-plane with draggable/slider-controlled pole pair $-\zeta\omega_n \pm j\omega_d$ (or PI parameters $K_p, K_i$).
   - Right: Real-time step response curve $y(t)$ updating overshoot, rise time, and settling time simultaneously.

4. **MTPA 与弱磁控制工作点极限图 ($i_d\text{-}i_q$ 平面)**
   - Current limit circle $i_d^2 + i_q^2 \le I_{\max}^2$, shrinking voltage limit ellipse as $\omega_e$ increases, constant-torque hyperbolas, and MTPA trajectory with a speed slider $\omega_e$.

5. **迭代/动态过程收敛曲线卡片（如「Adaline 权重学习过程」/「RLS 参数估计过程」）**
   - **适用场景**：递推辨识（RLS/LMS/Adaline）、观测器收敛、阶跃响应、参数自适应更新。
   - **推荐布局**（清爽单卡片，高度 `<= 420px`，使用语义 CSS 变量适配明暗主题）：
     - **头部**：加粗卡片标题 + 1 行参数设定副标题（如 `输入 x = 2，期望输出 d = 4，学习率 η = 0.1`）+ 1 行核心结论（如 `权重逐步接近理论值 2。`）。
     - **KPI 读数块**：左侧带蓝色/主色竖条，上方小号标签（如 `权重估计值`），下方大号等宽数字（如 `1.906688`），随步数或滑块实时更新。
     - **曲线区（内联 SVG）**：简洁虚线水平参考网格、柔和蓝色平滑折线/曲线、右端当前点高亮圆点及标注（如 `第 6 次`），横轴标明 `初始 → Step → 第 N 次`，纵轴带单位/物理量标签。
     - **紧凑交互栏（可选）**：1 个步数滑块或关键超参数滑块（如学习率 $\eta$ / 遗忘因子 $\lambda$），让学习者亲手拖动看“太小收敛慢、太大震荡发散”。
     - **底栏**：左侧 `最终理论目标`，右侧突出显示目标值（如 `w = 2`），下方 1 行精炼总结句。

6. **互动「入门小测」卡片（核心概念讲解标配）**
   - **适用场景**：每次新概念/新算法讲解末尾，替代纯文本单题，用于 30 秒快速检验原理直觉。
   - **推荐布局**（清爽卡片，3–4 道概念选择题，无需复杂计算）：
     - **顶栏**：左侧加粗标题（如 `Adaline 入门小测`），右侧淡蓝色胶囊计数徽章（实时更新 `0/4 已作答` → `4/4 已作答`）。
     - **题目区**：每题包含清晰题干 + 3 个单选选项（自定义圆形 radio 样式，悬停高亮）。
     - **即时反馈盒**：点击任意选项后，立即在该题下方平滑展开圆角反馈卡片：
       - 答对：绿色对勾图标 + 加粗 `回答正确` + 1–2 句原理解析。
       - 答错：红色叉号图标 + 加粗 `正确答案：…` + 1–2 句原理解析。
     - **允许重选或锁定**：建议点击即锁定该题（或允许查看解析后继续作答其余题目），确保计数徽章准确递增；全部作答完可在底部显示简短总评。

7. **算法结构图 / 工作流程卡 & 数值演进对比卡**
   - **算法结构/流程卡**：用简洁内联 SVG 呈现“输入 → 乘权重/计算预测 → 求误差 → 更新参数 → 循环”的信号流，避免纯文字堆砌。
   - **数值演进对比卡**：在手算数字例子结束后，用横向步骤卡片清晰展示 `初始值 → 第 1 次更新 → 第 2 次更新` 与 `真实目标值` 的数值逼近对比。
