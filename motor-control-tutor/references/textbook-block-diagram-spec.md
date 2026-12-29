# Textbook-Style Control Block Diagram Specification (SVG + `generative_ui`)

Use this specification whenever drawing control system block diagrams (经典控制框图、电流环/速度环/位置环结构图、观测器框图、前馈解耦框图). Goal: match the clarity and conventions of standard textbooks (胡寿松《自动控制原理》、Katsuhiko Ogata *Modern Control Engineering*、袁雷《现代永磁同步电机控制原理》).

---

## 1. Mandatory `generative_ui` & CSP Constraints
- **Allowed external script**: ONLY `<script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>`. Never load external fonts, KaTeX, MathJax, D3, or CDN scripts (blocked by CSP).
- **Flush inline layout**: Use `<body class="bg-transparent text-[var(--foreground)] antialiased p-0 m-0">`. Do NOT wrap the entire widget in an outer `bg-[var(--card)]` box.
- **No `:root` fallbacks**: Never declare fallback colors on `:root` or use `bg-slate-900` / `text-white` hardcoded light/dark colors. Use semantic tokens (`--foreground`, `--muted-foreground`, `--card`, `--card-border`, `--border`, `--primary`, `--chart-1`..`--chart-6`, `--warning`, `--error`).
- **Sizing**: Never use `h-screen`, `min-h-screen`, `100vh`, or `height: 100%` on a top-level container. Keep inline block diagram widgets compact (`<= 450px` total height, typically `240px–340px`), responsive via SVG `viewBox="0 0 W H"` and `class="w-full h-auto"`.
- **Minimum font size**: Keep all text `>= 12px` (`font-size="12"` or larger in SVG `<text>`, or `text-xs` in HTML).

---

## 2. Standard Textbook Visual Grammar

### A. Arrowhead Marker (`<defs>`)
Use crisp filled triangular arrowheads aligned flush with block borders and summing junctions:
```xml
<defs>
  <marker id="arrow" viewBox="0 0 10 7" refX="8.5" refY="3.5" markerWidth="8" markerHeight="6" orient="auto-start-reverse">
    <path d="M 0 0.8 L 9 3.5 L 0 6.2 z" fill="var(--foreground)" />
  </marker>
  <marker id="arrow-warn" viewBox="0 0 10 7" refX="8.5" refY="3.5" markerWidth="8" markerHeight="6" orient="auto-start-reverse">
    <path d="M 0 0.8 L 9 3.5 L 0 6.2 z" fill="var(--warning)" />
  </marker>
</defs>
```

### B. Summing Junction (比较点 / 综合点)
- Circle radius `r="13"`, `stroke="var(--foreground)"`, `stroke-width="1.8"`, `fill="var(--card)"`.
- Place `+` and `−` (use true Unicode minus `&#x2212;` / `−`, NEVER ASCII hyphen `-`) neatly outside the circle in the quadrant just before each incoming arrow:
  - Left horizontal entry (`y = cy`): `+` at `(cx - 21, cy - 8)`
  - Bottom vertical feedback entry (`x = cx`): `−` at `(cx + 10, cy + 24)`
  - Top vertical disturbance entry (`x = cx`): `−` or `+` at `(cx + 10, cy - 18)`
- Optional subtle cross inside circle (`stroke-opacity="0.25"`, `stroke-width="1"`), or clean hollow circle. Keep it consistent across the diagram.

### C. Transfer Function Block (方框) with Symbol + True Horizontal Fraction Bar
- **Textbook Symbol Convention**: Following standard control textbooks (Ogata, 胡寿松), label **forward-path blocks** with $G$ (e.g., $G_c(s)$ for controller, $G_p(s)$ for plant, $G_i(s)/G_\omega(s)$ for inner/outer loop blocks) and **feedback-path blocks** with $H(s)$ (even for unity feedback, draw an explicit $H(s) = 1$ block or clearly label feedback gain so the closed-loop formula $\frac{G}{1+GH}$ maps 1-to-1 to the diagram).
- **Mandatory `Symbol = Expression` inside every block**: Never write only the formula or only the symbol—always write `G_c(s) = K_p + K_i/s`, `G_p(s) = 1/(L_q s + R_s)`, `H(s) = 1`, etc., so each block maps directly to the system transfer function listed underneath.
- Rectangle: `rx="3"`, `stroke="var(--foreground)"`, `stroke-width="1.8"`, `fill="var(--card)"`. Widen the rectangle enough so `G_p(s) =` sits comfortably to the left of the fraction bar without crowding.
- **Math typography inside blocks**:
  - Use `font-family="Georgia, 'Times New Roman', serif"` for algebraic math.
  - Variables (`s`, `G`, `H`, `K`, `L`, `R`, `J`, `B`, `ω`, `ψ`) in italic (`font-style="italic"`), numbers/parentheses/operators upright.
  - Subscripts with `<tspan dy="3" font-size="12">` (avoid tiny `< 12px` subscripts; use `12px` subscript with `15px` base variable!).
  - **NEVER write inline slashes like `1/(Ls+R)` inside a textbook transfer block**. Always draw a true horizontal fraction `<line>` with numerator centered above and denominator centered below:
```xml
<!-- Example: G_p(s) = 1 / (L_q s + R_s) inside x=510..700 -->
<g class="diag-node" data-id="plant">
  <rect class="node-shape" x="510" y="76" width="190" height="64" rx="3" fill="var(--card)" stroke="var(--foreground)" stroke-width="1.8" />
  <text x="562" y="113" text-anchor="end" fill="var(--foreground)" font-family="Georgia, 'Times New Roman', serif" font-size="14">
    <tspan font-style="italic">G</tspan><tspan dy="3" font-size="12" font-style="italic">p</tspan><tspan dy="-3">(</tspan><tspan font-style="italic">s</tspan><tspan>) =</tspan>
  </text>
  <text x="630" y="98" text-anchor="middle" fill="var(--foreground)" font-family="Georgia, 'Times New Roman', serif" font-size="15">1</text>
  <line x1="574" y1="106" x2="686" y2="106" stroke="var(--foreground)" stroke-width="1.3" />
  <text x="630" y="126" text-anchor="middle" fill="var(--foreground)" font-family="Georgia, 'Times New Roman', serif" font-size="15">
    <tspan font-style="italic">L</tspan><tspan dy="3" font-size="12" font-style="italic">q</tspan><tspan dy="-3"> </tspan><tspan font-style="italic">s</tspan><tspan> + </tspan><tspan font-style="italic">R</tspan><tspan dy="3" font-size="12" font-style="italic">s</tspan>
  </text>
</g>
```
- For a PI controller $G_c(s) = K_p + \frac{K_i}{s}$: place `G_c(s) = K_p +` to the left of the mini fraction $\frac{K_i}{s}$.

### D. Takeoff / Branch Point (引出点)
- Solid dot `r="3.2"` with `fill="var(--foreground)"`.
- Feedback path leaves **orthogonally** (strictly vertical down, strictly horizontal left, strictly vertical up into the summing junction). Never use diagonal lines for block diagram routing.

### E. Signal Labels & Disturbance Paths
- Signal names ($i_q^*(s)$, $e_q(s)$, $u_q^*(s)$, $i_q(s)$) sit `8–10px` above horizontal lines (or `8px` beside vertical lines), using `font-family="Georgia, 'Times New Roman', serif"` italic variables + upright `(s)`.
- External disturbances (load torque $T_L(s)$, back-EMF $-\omega_e \psi_f$, cross-coupling $-\omega_e L_d i_d$) enter **vertically from the top** into a summing junction, styled with `var(--warning)` or `var(--chart-2)` so the learner immediately separates "control effort" from "physical disturbance".

### F. Lightweight Interactivity & Compact Transfer-Function Summary
- Add `cursor: pointer` on blocks, summing junctions, and disturbance arrows.
- Clicking or hovering highlights the selected element (`stroke: var(--primary)`, subtle tint) and updates a single compact 1-line readout bar directly below the SVG showing:
  - **环节名称** | **数学表达式** | **物理意义 & 机械类比**
- **System / Per-Loop Transfer Function Strip**: Directly below the readout bar inside the widget (using pure HTML/CSS horizontal fraction bars, keeping total inline widget height `<= 450px`), display the closed-loop transfer function(s) clearly:
  - **Single-loop**: Show symbolic form + expanded rational polynomial (plus disturbance transfer function if disturbance is drawn).
  - **Multi-loop (e.g., 电流内环 + 速度外环 + 位置环)**: List every loop's closed-loop transfer function **from innermost to outermost loop** ($\Phi_{\text{inner}}(s) \to \Phi_{\text{outer}}(s) \to \Phi_{\text{total}}(s)$), or if >3 formulas would push the inline widget over `450px`, show the compact per-loop symbolic formulas inside the widget and the full expanded derivations in KaTeX immediately below `<agent-embed>`.

---

## 3. Mandatory Companion Explanation Below `<agent-embed>`
Every embedded block diagram MUST be followed in the chat message by a structured walkthrough:
1. **前向通道 (Forward Path)**：信号从输入经过哪些环节到达输出，每步把什么物理量变成什么物理量。
2. **反馈通道 (Feedback Path)**：引出点取了什么量、经过什么传感器/计算环节送回比较点。
3. **比较点与扰动 (Summing Junctions & Disturbances)**：每个 `+`/`−` 号的物理意义（例如偏差生成、反电动势抵消）。
4. **整机与逐环传递函数 (System & Per-Loop Transfer Functions)**：先给出系统闭环传递函数（多环系统按“内环 → 外环 → 总系统”逐环列出每个环的闭环传递函数），再简要说明核心极点/带宽直觉。
