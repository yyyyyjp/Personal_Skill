(() => {
  const layout = { borderRadius: new Set(), gaps: new Set(), shadows: new Set() };

  const containers = document.querySelectorAll('main, section, article, .container, .card, [class*="card"], [class*="container"]');
  const buttons = document.querySelectorAll('button, [class*="btn"], a[class*="button"]');

  const addVal = (set, val, max = 5) => {
    if (val && val !== '0px' && val !== 'none' && set.size < max) set.add(val);
  };

  containers.forEach((el) => {
    const cs = getComputedStyle(el);
    addVal(layout.borderRadius, cs.borderRadius);
    addVal(layout.gaps, cs.gap);
    addVal(layout.shadows, cs.boxShadow);
  });

  buttons.forEach((el) => {
    const cs = getComputedStyle(el);
    addVal(layout.borderRadius, cs.borderRadius);
  });

  return {
    borderRadius: [...layout.borderRadius],
    gaps: [...layout.gaps],
    shadows: [...layout.shadows].slice(0, 3)
  };
})()
