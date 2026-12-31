(() => {
  const typography = {};
  const elements = {
    h1: document.querySelector('h1'),
    h2: document.querySelector('h2'),
    h3: document.querySelector('h3'),
    body: document.body,
    p: document.querySelector('p'),
    button: document.querySelector('button'),
    a: document.querySelector('a')
  };

  Object.entries(elements).forEach(([name, el]) => {
    if (el) {
      const cs = getComputedStyle(el);
      typography[name] = {
        fontFamily: cs.fontFamily.split(',')[0].replace(/['"]/g, ''),
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing !== 'normal' ? cs.letterSpacing : null
      };
    }
  });

  return typography;
})()
