(() => {
  const interactions = [];
  const MAX = 15;
  const seenBase = new Set();
  const prioritySelectors = ['button', 'a', 'input', 'nav', 'card', 'btn', 'link'];

  const getPriority = (sel) => {
    const s = sel.toLowerCase();
    for (let i = 0; i < prioritySelectors.length; i++) {
      if (s.includes(prioritySelectors[i])) return i;
    }
    return 99;
  };

  try {
    const allInteractions = [];
    Array.from(document.styleSheets).forEach((sheet) => {
      try {
        Array.from(sheet.cssRules).forEach((rule) => {
          const sel = rule.selectorText || '';
          if (sel.includes(':hover') || sel.includes(':focus') || sel.includes(':active')) {
            const style = rule.style;
            const changes = [];
            ['color', 'backgroundColor', 'background', 'transform', 'boxShadow', 'borderColor', 'opacity', 'scale', 'filter'].forEach((prop) => {
              const val = style[prop] || style.getPropertyValue(prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()));
              if (val) changes.push(prop + ': ' + val);
            });
            if (changes.length > 0) {
              const base = sel.replace(/:hover|:focus|:active/g, '');
              if (!seenBase.has(base)) {
                allInteractions.push({ selector: sel, changes: changes.join('; '), priority: getPriority(sel) });
                seenBase.add(base);
              }
            }
          }
        });
      } catch (e) {}
    });
    allInteractions.sort((a, b) => a.priority - b.priority);
    interactions.push(...allInteractions.slice(0, MAX));
  } catch (e) {}

  return { count: interactions.length, interactions };
})()
