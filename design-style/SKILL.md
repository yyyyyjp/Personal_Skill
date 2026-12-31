---
name: design-style
description: Use when the user asks to build, design, develop or improve any frontend interface, web page, UI component or visual element — landing pages, websites, web apps, dashboards, portfolios, React/Vue/Next.js/Svelte projects, CSS/Tailwind styling, or a named aesthetic (neo-brutalism, modern dark, minimal, luxury, cyberpunk, etc.). Trigger proactively for any frontend/UI/UX work. Loads one of 32 design system prompts from the skill's prompts/ directory to produce distinctive, production-grade code instead of generic UI. 当用户要做网页、前端界面、UI 组件、落地页、仪表盘，或指定某种视觉风格时使用。
---

# Design Style Skill

## Purpose

本技能通过检索 `prompts/` 目录下的设计系统提示词，产出有明确美学特征的前端界面，而不是通用模板化 UI。

**提示词根目录（绝对路径）**：`C:\Users\Yang\.workbuddy\skills\design-style\prompts\`
下文所有 `prompts/<Style>.md` 均指该目录下的文件；读取时请用绝对路径，勿依赖当前工作目录。

## When to Use

This skill is **automatically invoked** when:
- User asks to build a web page, landing page, or web application
- User requests a UI component with a specific design style
- User mentions frontend, React, Vue, or web development
- User asks for a specific aesthetic (e.g., "make it look modern and dark" or "use a brutalist style")

## Available Design Styles

The following design systems are available in the `prompts/` directory:

- **Academia** - Scholarly, classic, refined
- **ArtDeco** - Luxurious 1920s glamour
- **Bauhaus** - Functionalist, geometric minimalism
- **BoldTypography** - Type-driven design
- **Botanical** - Nature-inspired, organic
- **Claymorphism** - Soft, clay-like 3D elements
- **Cyberpunk** - Futuristic, neon, high-tech
- **Enterprise** - Professional, corporate, scalable
- **FlatDesign** - Clean, minimal, 2D
- **Fluent2** - Microsoft Fluent 2 Design System
- **HumanistLiterary** - Warm, literary, conversational (Claude aesthetic)
- **Industrial** - Raw, mechanical, utilitarian
- **Kinetic** - Dynamic, motion-focused
- **Luxury** - Premium, elegant, sophisticated
- **Material** - Google Material Design
- **Maximalism** - Bold, expressive, abundant
- **MinimalDrak** - Minimal dark theme (note: typo in original)
- **ModernDark** - Contemporary dark UI with depth
- **Monochrome** - Black and white, high contrast
- **Neo-brutalism** - Bold, raw, colorful brutalism
- **Neumorphism** - Soft UI, skeuomorphic
- **Newsprint** - Newspaper-inspired
- **Organic** - Natural, flowing forms
- **PlayfulGeometric** - Fun geometric shapes
- **Professional** - Clean, business-focused
- **Retro** - Vintage, nostalgic
- **Saas** - Modern SaaS aesthetic
- **Sketch** - Hand-drawn, artistic
- **Swiss** - International Typographic Style
- **TerminalCLI** - Command-line interface aesthetic
- **Vaporwave** - 80s/90s aesthetic, nostalgic
- **Web3** - Decentralized, crypto-inspired

## How It Works

### Step 1: Understand User Intent

When the user requests frontend work, first determine:
1. **Tech stack** - What framework are they using? (React, Vue, Next.js, etc.)
2. **Design preference** - Did they mention a specific style or aesthetic?
3. **Component scope** - Single component, full page, or entire application?

### Step 2: Select Design Style

**If user specifies a style:**
- Match their request to available styles (e.g., "brutalist" → Neo-brutalism)
- Case-insensitive matching (brutalism, Brutalism, BRUTALISM all work)

**If user doesn't specify:**
- For modern, professional projects → **ModernDark** or **Professional**
- For creative, bold projects → **Neo-brutalism** or **BoldTypography**
- For minimal, clean projects → **FlatDesign** or **Swiss**
- For enterprise/corporate → **Enterprise**

Ask the user if you're uncertain about which style fits their needs.

### Step 3: Retrieve Design System

用文件读取工具加载对应提示词，路径为绝对路径：

```
Read: C:\Users\Yang\.workbuddy\skills\design-style\prompts\<StyleName>.md
```

例如：
- `C:\Users\Yang\.workbuddy\skills\design-style\prompts\Neo-brutalism.md`
- `C:\Users\Yang\.workbuddy\skills\design-style\prompts\ModernDark.md`
- `C:\Users\Yang\.workbuddy\skills\design-style\prompts\Cyberpunk.md`

文件名与风格名并非总是逐一对应（如 `SaaS` → `Saas.md`、`Minimal Dark` → `MinimalDrak.md`，后者是上游保留的拼写）。不确定时先列出目录再读，不要猜测文件名。

### Step 4: Apply Design System

Once you've loaded the design system prompt:

1. **Internalize the design philosophy** - Understand the core principles, visual signatures, and differentiation factors
2. **Extract design tokens** - Colors, typography, spacing, shadows, borders
3. **Follow component patterns** - Use the specified button styles, card layouts, etc.
4. **Apply the "Bold Factor"** - Implement signature elements that make the design authentic
5. **Avoid anti-patterns** - Don't use techniques that break the aesthetic

### Step 5: Build with Context

**Before writing code:**
- Identify the user's existing tech stack
- Understand their component architecture
- Note any constraints (CSS frameworks, design libraries, etc.)

**When writing code:**
- Match their existing patterns and conventions
- Centralize design tokens in CSS variables or a config file
- Create reusable, composable components
- Explain your architectural choices briefly

**Quality standards:**
- Preserve or improve accessibility
- Ensure responsive design across devices
- Make deliberate, creative design choices (not generic boilerplate)
- Leave the codebase cleaner than you found it

## Examples

### Example 1: User Specifies Style

**User:** "Create a landing page for my SaaS product with a neo-brutalist design"

**Skill Actions:**
1. Detect keywords: "landing page", "neo-brutalist"
2. Map "neo-brutalist" → `prompts/Neo-brutalism.md`
3. Read the design system prompt
4. Ask clarifying questions: "What tech stack are you using? React, Vue, or plain HTML/CSS?"
5. Build the landing page following Neo-brutalism principles (thick borders, hard shadows, bold colors, etc.)

### Example 2: User Doesn't Specify Style

**User:** "Help me build a portfolio website"

**Skill Actions:**
1. Detect: "portfolio website" (creative context)
2. Suggest options: "Would you like a specific design style? I can create it in Modern Dark (sophisticated), Neo-brutalism (bold and creative), or Swiss (minimal and clean)."
3. User responds with preference
4. Load appropriate prompt and build

### Example 3: Component Request

**User:** "Add a contact form to my Next.js app. Make it look modern and professional."

**Skill Actions:**
1. Keywords: "Next.js", "modern and professional"
2. Select: `ModernDark.md` (modern) or `Professional.md` (professional)
3. Read design system
4. Build form component matching their Next.js patterns
5. Use design tokens from the prompt (colors, typography, shadows, etc.)

## Quick Reference Commands

实现时可快速检索特定章节（路径均为上文的绝对路径根目录）：

**Colors:**
```
Grep: pattern "Token|Value|Usage" path "C:\Users\Yang\.workbuddy\skills\design-style\prompts\<Style>.md"
```

**Typography:**
```
Grep: pattern "Font|Weight|Size" path "C:\Users\Yang\.workbuddy\skills\design-style\prompts\<Style>.md"
```

**Component Patterns:**
```
Grep: pattern "Button|Card|Input" path "C:\Users\Yang\.workbuddy\skills\design-style\prompts\<Style>.md"
```

## Tips for Best Results

1. **Read the full prompt** - Don't just skim. The design philosophy and differentiation sections are critical.
2. **Implement signature elements** - 多数提示词用 "Bold Factor"、"Non-Generic Bold Choices" 或 "Key Visual Signatures" 命名这一节。**实测 32 套中只有 14 套出现 "Bold Factor" 字样、16 套出现 "Avoid"**，所以不要按固定标题找：先看 Design Philosophy 里的 "Key Visual Signatures / The DNA"，再决定哪些元素必须落地。
3. **Avoid anti-patterns** - 22 套提示词没有独立的 Anti-Patterns 章节，反面约束散落在 Design Philosophy 与 Colors 小节。找不到该章节时，从「rejecting / avoid / never / not」这类措辞里归纳，不要声称提示词给出了 Anti-Patterns 清单。
4. **Ask questions** - If the user's needs are unclear, ask before building.
5. **Match existing code** - Don't fight their tech stack. Integrate the design system into their existing patterns.

## Notes

- 32 套提示词都有 `<role>` 与成对的 `<design-system>` 包裹，但**内部章节命名并不统一**：常见有 `Design Philosophy`、`Design Token System (The DNA)`、`Component Stylings`、`Layout Strategy`、`Responsive Strategy` 等，编号风格也不一致（部分文件名带 `1.` 前缀）。读取时按语义定位，不要假定固定标题存在。
- Prompts include detailed color palettes, typography scales, component patterns, and implementation examples
- Each style is production-ready and has been carefully crafted for visual distinctiveness
- The prompts are designed to prevent generic, AI-looking interfaces

## Future Enhancements

Potential improvements to this skill:
- Style combination support (e.g., "Cyberpunk + Minimal")
- Custom style creation workflow
- Design token extraction to JSON/CSS
- Component library generation from prompts
