// 在页面绘制前确定配色。播放器和场景选择器常驻 #layout 外，不随站内跳转重建。
(() => {
  'use strict';
  const root = document.documentElement;
  const images = document.currentScript.dataset;
  const names = { day: '水都', road: '海岸公路', night: '王都', late: '王都 · 深夜' };
  const key = 'yq-scene';
  const byId = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  let mode = 'auto';
  let timer, pending;

  function readMode() {
    try {
      const saved = localStorage.getItem(key);
      mode = Object.hasOwn(names, saved) ? saved : 'auto';
    } catch { /* 本地存储关闭时保留本次选择 */ }
  }

  function sceneAt(hour) {
    if (hour < 6) return 'late';
    if (hour < 14) return 'day';
    if (hour < 19) return 'road';
    return 'night';
  }

  // 日出后渐亮，傍晚与夜深时渐暗。手动选景时采用该场景的典型亮度。
  function brightness(scene, hour) {
    if (mode !== 'auto') return scene === 'late' ? .66 : 1;
    if (scene === 'late') return .66 + .2 * Math.max(0, hour - 5);
    if (scene === 'day') return .9 + .12 * Math.min(1, (hour - 6) / 2);
    if (scene === 'road') return 1 - .15 * Math.max(0, hour - 17);
    return .98 - .1 * Math.max(0, hour - 21);
  }

  function landscape(scene) {
    const view = scene === 'late' ? 'night' : scene;
    if (pending?.view === view) return;
    pending = null;
    if (root.dataset.landscape === view) return;
    const url = images[view];
    function reveal() {
      root.style.setProperty('--landscape-' + view, 'url(' + JSON.stringify(url) + ')');
      root.dataset.landscape = view;
    }
    // 首屏只预载当前时段。换景时先保留上一张，等新图解码完成再淡入。
    if (!root.dataset.landscape && 'home' in images) {
      const preload = document.createElement('link');
      preload.rel = 'preload';
      preload.as = 'image';
      preload.fetchPriority = 'high';
      preload.href = url;
      document.head.append(preload);
    }
    if (!root.dataset.landscape || !byId('home-background')) return reveal();
    const photo = new Image();
    pending = { view, photo };
    photo.onload = async () => {
      try { await photo.decode(); } catch { /* 已触发 load 的图片可直接显示 */ }
      if (pending?.photo !== photo) return;
      pending = null;
      reveal();
    };
    photo.onerror = () => { if (pending?.photo === photo) pending = null; };
    photo.src = url;
  }

  function refresh() {
    const now = new Date();
    const h = now.getHours(), m = now.getMinutes();
    const scene = mode === 'auto' ? sceneAt(h) : mode;
    const dark = scene === 'night' || scene === 'late';
    root.dataset.scene = scene;
    root.classList.toggle('dark-mode', dark);
    root.style.setProperty('--luma', brightness(scene, h + m / 60).toFixed(3));
    // 24 小时一圈，零点在顶部。手动切换场景不改变时刻。
    root.style.setProperty('--day-angle', (h * 15 + m / 4) + 'deg');
    landscape(scene);
    const clock = byId('scene-clock');
    if (clock) {
      const time = pad(h) + ':' + pad(m);
      clock.textContent = clock.dateTime = time;
      byId('local-time').textContent = time;
      byId('scene-name').textContent = names[scene];
      byId('scene-toggle').title = names[scene] + ' ' + time + (mode === 'auto' ? ' · 自动' : ' · 手动');
      for (const button of document.querySelectorAll('[data-scene-choice]')) {
        button.setAttribute('aria-pressed', String(button.dataset.sceneChoice === mode));
      }
      const quick = byId('theme-toggle');
      quick.setAttribute('aria-pressed', String(dark));
      quick.title = dark ? '切换到水都日景' : '切换到王都夜景';
      quick.querySelector('i').className = 'fa-solid ' + (dark ? 'fa-sun' : 'fa-moon');
    }
    clearTimeout(timer);
    timer = setTimeout(refresh, 60000 - Date.now() % 60000);
  }

  function init() {
    const picker = byId('scene-picker');
    const panel = byId('scene-panel');
    const toggle = byId('scene-toggle');
    function expand(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    }
    function close() {
      expand(false);
      toggle.focus({ preventScroll: true });
    }
    function choose(choice) {
      mode = choice;
      try {
        if (choice === 'auto') localStorage.removeItem(key);
        else localStorage.setItem(key, choice);
      } catch { /* 本次访问仍可选景 */ }
      refresh();
      close();
    }
    toggle.setAttribute('aria-describedby', 'scene-name scene-clock');
    toggle.addEventListener('click', () => expand(panel.hidden));
    panel.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button?.dataset.sceneChoice) choose(button.dataset.sceneChoice);
      if (button?.id === 'theme-toggle') choose(root.classList.contains('dark-mode') ? 'day' : 'night');
    });
    function outside(event) {
      if (!panel.hidden && !picker.contains(event.target)) expand(false);
    }
    document.addEventListener('click', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) close();
    });
    function compact() {
      document.body.classList.toggle('past-hero', window.scrollY > window.innerHeight * .4);
    }
    window.addEventListener('scroll', compact, { passive: true });
    window.addEventListener('resize', compact);
    window.addEventListener('pageshow', () => { refresh(); compact(); });
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) { readMode(); refresh(); }
    });
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('blog:before-swap', () => expand(false));
    document.addEventListener('blog:after-swap', () => { refresh(); compact(); });
    refresh();
    compact();
  }

  readMode();
  refresh();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
