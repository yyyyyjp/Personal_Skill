(() => {
  const result = { keyframes: {}, animationUsage: [], transitions: [] };
  let kfCount = 0, transCount = 0;
  const MAX_KF = 10, MAX_TRANS = 15;
  const seenSelectors = new Set();

  const processRules = (rules) => {
    Array.from(rules).forEach((rule) => {
      if (rule.type === CSSRule.KEYFRAMES_RULE && kfCount < MAX_KF) {
        const frames = {};
        Array.from(rule.cssRules).forEach((frame) => {
          frames[frame.keyText] = frame.style.cssText;
        });
        result.keyframes[rule.name] = frames;
        kfCount++;
      } else if (rule.type === CSSRule.MEDIA_RULE) {
        processRules(rule.cssRules);
      } else if (rule.style) {
        const sel = rule.selectorText || '';
        if (rule.style.animation || rule.style.animationName) {
          const anim = rule.style.animation || rule.style.animationName;
          if (!seenSelectors.has(sel + ':anim')) {
            result.animationUsage.push({
              selector: sel,
              animation: anim,
              duration: rule.style.animationDuration || '',
              timing: rule.style.animationTimingFunction || '',
              delay: rule.style.animationDelay || ''
            });
            seenSelectors.add(sel + ':anim');
          }
        }
        const trans = rule.style.transition;
        if (trans && trans !== 'none' && trans !== 'all 0s ease 0s' && transCount < MAX_TRANS) {
          if (!seenSelectors.has(sel + ':trans')) {
            result.transitions.push({ selector: sel, transition: trans });
            seenSelectors.add(sel + ':trans');
            transCount++;
          }
        }
      }
    });
  };

  try {
    Array.from(document.styleSheets).forEach((sheet) => {
      try {
        processRules(sheet.cssRules);
      } catch (e) {}
    });
  } catch (e) {}

  document.querySelectorAll('[style*="animation"], [style*="transition"]').forEach((el) => {
    const s = el.style;
    if (s.animation && result.animationUsage.length < 20) {
      result.animationUsage.push({
        selector: el.tagName + (el.className ? '.' + String(el.className).split(' ')[0] : ''),
        animation: s.animation,
        inline: true
      });
    }
  });

  return {
    keyframeCount: Object.keys(result.keyframes).length,
    transitionCount: result.transitions.length,
    animationUsageCount: result.animationUsage.length,
    data: result
  };
})()
