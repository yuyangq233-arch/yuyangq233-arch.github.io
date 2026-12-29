// 标签、首页星徽和动效偏好只初始化一次，随站内导航更新页面内容。
(() => {
  'use strict';
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const title = document.querySelector('title');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const letter = byId('star-letter');
  const effectsKey = 'yq-effects';
  const stampKey = 'yq-star-stamp';

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, value); } catch { /* 本次访问内有效 */ }
  }
  let preference = read(effectsKey) !== 'off';
  if (read(stampKey) === 'found') root.dataset.starStamp = 'found';

  function syncEffects() {
    const enabled = preference && !reduced.matches;
    root.dataset.effects = enabled ? 'on' : 'off';
    const button = byId('journey-effects');
    if (button) {
      button.hidden = false;
      button.disabled = reduced.matches;
      button.setAttribute('aria-pressed', String(enabled));
      button.querySelector('.effects-state').textContent = reduced.matches ? '随系统关闭' : enabled ? '开' : '关';
    }
    if (!enabled) byId('shooting-stars')?.remove();
    document.dispatchEvent(new CustomEvent('yq:effects', { detail: { enabled } }));
  }
  reduced.addEventListener('change', syncEffects);
  window.addEventListener('storage', event => {
    if (event.key === effectsKey || event.key === null) {
      preference = event.newValue !== 'off';
      syncEffects();
    }
  });
  syncEffects();

  // 离开时只换标签文案，窗口内的音频和阅读位置不受影响。
  title.dataset.pageTitle = document.title;
  let away = false, blurTimer, welcomeTimer;
  function resetTitle() {
    clearTimeout(blurTimer);
    clearTimeout(welcomeTimer);
    document.title = title.dataset.pageTitle;
    away = false;
  }
  function leave() {
    clearTimeout(blurTimer);
    clearTimeout(welcomeTimer);
    away = true;
    byId('shooting-stars')?.remove();
    document.title = '(・_・) 咦，队友呢？';
  }
  function welcome() {
    clearTimeout(blurTimer);
    if (!away || document.hidden) return;
    away = false;
    document.title = '(＾▽＾) 人齐啦，出发！';
    welcomeTimer = setTimeout(resetTitle, 1800);
  }
  window.addEventListener('blur', () => {
    clearTimeout(blurTimer);
    if (!away) blurTimer = setTimeout(leave, 220);
  });
  window.addEventListener('focus', welcome);
  document.addEventListener('visibilitychange', () => document.hidden ? leave() : welcome());
  window.addEventListener('pagehide', resetTitle);
  window.addEventListener('pageshow', e => { if (e.persisted) resetTitle(); });

  // 复用表盘的分钟刷新。只在首页可见时播一次，不另外轮询系统时间。
  let meteorHour;
  function meteorShower() {
    const now = new Date();
    const hour = Math.floor(now.getTime() / 3600000);
    const sky = byId('home-background');
    if (now.getMinutes() !== 15 || !sky || document.readyState !== 'complete' || hour === meteorHour || !document.hasFocus() ||
        document.hidden || root.dataset.effects !== 'on' || sky.getBoundingClientRect().bottom <= 0) return;
    meteorHour = hour;
    const layer = document.createElement('div');
    layer.id = 'shooting-stars';
    layer.setAttribute('aria-hidden', 'true');
    sky.append(layer);
    for (let n = 0; n < 15; n++) {
      const star = document.createElement('i');
      star.style.left = (n % 2 ? 84 + Math.random() * 26 : 36 + Math.random() * 22) + '%';
      star.style.top = (4 + Math.random() * 29) + '%';
      star.style.animationDelay = (n * .25 + Math.random() * .2) + 's';
      layer.append(star);
    }
    document.dispatchEvent(new Event('yq:meteor'));
    setTimeout(() => layer.remove(), 5400);
  }
  document.addEventListener('yq:minute', meteorShower);
  window.addEventListener('focus', meteorShower);
  window.addEventListener('load', meteorShower, { once: true });

  let taps = 0, timer;
  function resetCrest() {
    clearTimeout(timer);
    taps = 0;
    const crest = document.querySelector('button.yq-crest');
    if (!crest) return;
    delete crest.dataset.steps;
    crest.setAttribute('aria-label', '点亮星徽');
    crest.title = '点亮星徽';
  }
  function tap(crest) {
    clearTimeout(timer);
    if (++taps < 3) {
      crest.dataset.steps = taps;
      crest.title = '再点' + (3 - taps) + '次';
      crest.setAttribute('aria-label', crest.title);
      timer = setTimeout(resetCrest, 3000);
      return;
    }
    resetCrest();
    root.dataset.starStamp = 'found';
    store(stampKey, 'found');
    letter.showModal();
    document.dispatchEvent(new Event('yq:stamp'));
  }
  document.addEventListener('click', event => {
    if (event.target.closest('#journey-effects')) {
      preference = !preference;
      store(effectsKey, preference ? 'on' : 'off');
      syncEffects();
    }
    const crest = event.target.closest('button.yq-crest');
    if (crest) tap(crest);
  });
  letter.querySelector('a').addEventListener('click', () => {
    root.dataset.nextStamp = 'blade';
    letter.close();
  });
  letter.querySelector('button').addEventListener('click', () => letter.close());
  letter.addEventListener('click', event => {
    if (event.target !== letter) return;
    const r = letter.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) letter.close();
  });
  document.addEventListener('blog:before-swap', () => {
    if (letter.open) letter.close();
    resetCrest();
    clearTimeout(welcomeTimer);
  });
  document.addEventListener('blog:after-swap', () => {
    title.dataset.pageTitle = document.title;
    if (away || document.hidden) leave();
    syncEffects();
  });
})();
