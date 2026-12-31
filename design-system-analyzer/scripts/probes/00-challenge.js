(() => {
  const text = (document.body ? document.body.innerText : '').toLowerCase();
  const title = (document.title || '').toLowerCase();
  const html = (document.documentElement ? document.documentElement.innerHTML : '').toLowerCase();

  const strong = [
    ['cloudflare', text.includes('cloudflare') || title.includes('cloudflare')],
    ['verify-you-are-human', text.includes('verify you are human')],
    ['just-a-moment', title.includes('just a moment')],
    ['challenge-title', /challenge|captcha|attention required|access denied/.test(title)],
    ['captcha-widget', /hcaptcha|recaptcha|turnstile|cf-challenge/.test(html)]
  ].filter(([, hit]) => hit).map(([n]) => n);

  const emptyBody = text.trim().length < 10;

  // 只有强信号，或正文几乎为空（<10 字符）才判定为挑战页。
  // 短正文本身不算挑战：小页面、单屏落地页的正常正文可能只有几十个字符。
  const detected = strong.length > 0 || emptyBody;
  const signals = emptyBody ? [...strong, 'empty-body'] : strong;

  return {
    url: location.href,
    title: document.title,
    bodyChars: text.trim().length,
    verdict: detected ? 'CHALLENGE_DETECTED' : 'OK',
    signals
  };
})()
