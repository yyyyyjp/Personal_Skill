(() => {
  const stack = [];
  const hasClassPrefix = (prefix) =>
    Array.from(document.querySelectorAll('[class]')).some((el) =>
      String(el.className).split(/\s+/).some((c) => c.startsWith(prefix))
    );

  if (document.querySelector('[class*="tw-"], .flex, .grid, .text-center')) stack.push('Tailwind CSS');
  if (document.querySelector('.btn-primary, .container-fluid')) stack.push('Bootstrap');
  if (Object.keys(window).find((k) => k.startsWith('__react'))) stack.push('React');
  if (document.querySelector('[data-v-app], [data-v]')) stack.push('Vue');
  if (window.__NEXT_DATA__) stack.push('Next.js');
  if (window.__NUXT__) stack.push('Nuxt');
  if (document.querySelector('[data-framer-appear-id]')) stack.push('Framer Motion');
  if (hasClassPrefix('chakra-')) stack.push('Chakra UI');
  if (hasClassPrefix('mantine-')) stack.push('Mantine');
  if (hasClassPrefix('ant-')) stack.push('Ant Design');
  if (hasClassPrefix('Mui')) stack.push('MUI');
  if (hasClassPrefix('css-')) stack.push('Emotion/styled');
  return stack.length > 0 ? stack : ['Unknown/Custom CSS'];
})()
