(() => {
  const MAX_TOTAL = 50;
  const QUOTA = { colors: 26, spacing: 8, typography: 8, motion: 6, other: 2 };
  const buckets = { colors: [], spacing: [], typography: [], motion: [], other: [] };
  const seen = new Set();

  const COLOR_VALUE = /^(#|rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color\(|transparent$|currentcolor$|white$|black$|canvastext$|canvas$)/i;

  const categorize = (name, value) => {
    const n = name.toLowerCase();
    const v = String(value).trim();
    if (/duration|delay|easing|bezier|transition|animation|timing/.test(n)) return 'motion';
    if (COLOR_VALUE.test(v)) return 'colors';
    if (/radius|width|height|size|space|gap|margin|padding|inset/.test(n)) return 'spacing';
    if (/color|bg|background|fill|stroke/.test(n)) return 'colors';
    if (/font|text|line-height|letter-spacing|weight/.test(n)) return 'typography';
    return 'other';
  };

  const collect = (rules) => {
    Array.from(rules).forEach((rule) => {
      // 递归任何分组规则：@media / @supports / @layer / @container 等
      if (rule.cssRules && rule.type !== CSSRule.STYLE_RULE && rule.type !== CSSRule.KEYFRAMES_RULE) {
        try { collect(rule.cssRules); } catch (e) {}
        return;
      }
      const sel = rule.selectorText || '';
      // 接受 :root / html 以及包含 :root 的主题选择器（如 ":root, [data-color-mode=light]"）
      const isRootish =
        sel === 'html' ||
        sel === 'body' ||
        sel.includes(':root') ||
        /\[data-(color-mode|theme|appearance)/i.test(sel);
      if (!isRootish) return;
      for (let i = 0; i < rule.style.length; i++) {
        const prop = rule.style[i];
        if (!prop.startsWith('--')) continue;
        if (seen.has(prop)) continue;
        seen.add(prop);
        const val = rule.style.getPropertyValue(prop).trim();
        if (!val) continue;
        buckets[categorize(prop, val)].push([prop, val]);
      }
    });
  };

  try {
    Array.from(document.styleSheets).forEach((sheet) => {
      try { collect(sheet.cssRules); } catch (e) {}
    });
  } catch (e) {}

  // 排序：语义核心 token（前景/背景/边框/强调色/字号层级）优先，字面值优先于 var() 引用
  const CORE = /(^|[-_])(fg|fgcolor|bg|bgcolor|canvas|surface|text|border|accent|primary|secondary|muted|subtle|danger|success|warning|link|focus)([-_]|$)/i;
  const score = (prop, val) => {
    let s = 0;
    if (CORE.test(prop)) s += 10;
    if (/var\(/.test(val)) s -= 3;
    if (/brand|icon|logo|scale-|palette-\d/i.test(prop)) s -= 4;
    s -= Math.min(prop.length, 60) / 100;
    return s;
  };

  const tokens = { colors: {}, spacing: {}, typography: {}, motion: {}, other: {} };
  const omitted = {};
  let count = 0;
  Object.keys(QUOTA).forEach((cat) => {
    const take = Math.min(QUOTA[cat], MAX_TOTAL - count);
    buckets[cat]
      .slice()
      .sort((a, b) => score(b[0], b[1]) - score(a[0], a[1]))
      .slice(0, take)
      .forEach(([k, v]) => {
        tokens[cat][k] = v;
        count++;
      });
    if (buckets[cat].length > take) omitted[cat] = buckets[cat].length - take;
  });

  return {
    tokenCount: count,
    totalFound: seen.size,
    quota: QUOTA,
    omitted,
    tokens
  };
})()
