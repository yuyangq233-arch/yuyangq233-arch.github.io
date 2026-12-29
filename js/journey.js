// 在首屏绘制前按访客本地时间选择背景和配色。
(() => {
  'use strict';
  const root = document.documentElement;
  const images = document.currentScript.dataset;
  // 从晚到早匹配最近的起点，午夜从 0 点重新开始。
  const periods = [
    { id: 'night',  start: 19, scene: 'night', name: '王都夜景' },
    { id: 'sunset', start: 17, scene: 'road',  name: '落日高塔' },
    { id: 'road',   start: 14, scene: 'road',  name: '午后街角' },
    { id: 'noon',   start: 11, scene: 'day',   name: '林梢正午' },
    { id: 'day',    start: 9,  scene: 'day',   name: '水都晴空' },
    { id: 'dawn',   start: 6,  scene: 'day',   name: '晨光高架' },
    { id: 'late',   start: 0,  scene: 'late',  name: '深夜冰窟' }
  ];
  const byId = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  let timer, secondTimer, pending;

  // 仅清理旧版锁定的场景，保留音乐等偏好。
  try { localStorage.removeItem('yq-scene'); } catch { /* 无存储权限时也按时间切换 */ }

  // 每分钟在两个光照采样点之间插值，清晨的暖光逐渐褪去，傍晚才加深暗角。
  const light = [
    // 时刻、亮度、暗角强度、暖光强度
    [0,    .66,  1,    0],
    [5,    .66,  1,    0],
    [6,   1.01,  .37,  1],
    [9,   1.05,  .20,  .10],
    [11,  1.07,  .12,  0],
    [12.5,1.09,  .08,  0],
    [14,  1.04,  .14,  0],
    [16,  1.025, .18,  .15],
    [17,  1.01,  .28,  .55],
    [18,  1.00,  .42,  .15],
    [19,   .98,  1,    0],
    [21,   .98,  1,    0],
    [24,   .66,  1,    0]
  ];
  function illuminate(hour) {
    const next = light.findIndex(([time]) => time > hour);
    const a = light[next - 1], b = light[next];
    const fraction = (hour - a[0]) / (b[0] - a[0]);
    const value = i => (a[i] + fraction * (b[i] - a[i])).toFixed(3);
    root.style.setProperty('--luma', value(1));
    root.style.setProperty('--vignette', value(2));
    root.style.setProperty('--warmth', value(3));
  }

  function landscape(view) {
    if (pending?.view === view) return;
    pending = null;
    if (root.dataset.landscape === view) return;
    const url = images[view];
    function reveal() {
      root.style.setProperty('--landscape-' + view, 'url(' + JSON.stringify(url) + ')');
      root.style.setProperty('--active-landscape', 'var(--landscape-' + view + ')');
      root.dataset.landscape = view;
      document.dispatchEvent(new Event('yq:landscape'));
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

  // XII 在第 0 位。多把剑同时经过同一个数字时，优先显示走得更慢的剑色。
  function lightNumerals(face, now) {
    const seconds = now.getSeconds();
    if (seconds % 5) return;
    const minutes = now.getMinutes();
    const hits = new Map([[seconds / 5, 'second']]);
    if (seconds === 0 && minutes % 5 === 0) hits.set(minutes / 5, 'minute');
    if (seconds === 0 && minutes === 0) hits.set(now.getHours() % 12, 'hour');
    const numerals = face.querySelectorAll('.dial-number');
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    for (const [index, hand] of hits) {
      const numeral = numerals[index];
      if (!numeral?.animate || !numeral.getAnimations) continue;
      if (numeral.getAnimations().some(a => a.id === 'dial-light')) continue;
      const glow = 'var(--' + hand + '-glow)';
      const lit = {
        opacity: 1,
        color: '#fff',
        stroke: 'color-mix(in srgb, ' + glow + ' 26%, #081932)',
        textShadow: '0 0 3px #fff, 0 0 6px ' + glow + ', 0 0 12px ' + glow,
        filter: 'drop-shadow(0 0 4px ' + glow + ')'
      };
      // 留出短暂的峰值让剑身穿过字面，结束后自动回到原有的柔焦样式。
      numeral.animate(reduced ? [lit, lit] : [{ ...lit, offset: .12 }, { ...lit, offset: .42 }], {
        id: 'dial-light', duration: reduced ? 1000 : 1500, delay: -now.getMilliseconds()
      });
    }
  }

  // 平滑走秒由 CSS 负责，只在下一个刻度唤醒；步进走秒沿用同一个计时器。
  function tickSecond(smooth) {
    const hand = byId('dial-seconds');
    if (!hand || document.hidden) return;
    const now = new Date();
    if (!smooth) hand.style.setProperty('--second-angle', (now.getSeconds() * 6) + 'deg');
    lightNumerals(hand.ownerSVGElement, now);
    const step = smooth ? 5000 : 1000;
    secondTimer = setTimeout(() => tickSecond(smooth), step - now.getTime() % step);
  }

  function refresh() {
    const now = new Date();
    const h = now.getHours(), m = now.getMinutes();
    const hour = h + m / 60;
    const { scene, id, name } = periods.find(p => hour >= p.start);
    const dark = scene === 'night' || scene === 'late';
    root.dataset.period = id;
    root.dataset.scene = scene;
    root.dataset.stop = name;
    root.classList.toggle('dark-mode', dark);
    illuminate(hour);
    // 中央表盘显示 12 小时，右下角小表盘显示全天进度。
    root.style.setProperty('--hour-angle', ((h % 12) * 30 + m / 2) + 'deg');
    root.style.setProperty('--minute-angle', (m * 6) + 'deg');
    const elapsed = now.getSeconds() * 1000 + now.getMilliseconds();
    root.style.setProperty('--second-angle', (elapsed * .006) + 'deg');
    root.style.setProperty('--day-angle', (h * 15 + m / 4) + 'deg');
    landscape(id);
    const time = pad(h) + ':' + pad(m);
    const dial = byId('dial-time');
    clearTimeout(secondTimer);
    if (dial) {
      dial.textContent = dial.dateTime = time;
      dial.setAttribute('aria-label', '本地时间 ' + time);
      // CSS 负责平滑走秒。首次显示、重新进入首页或从后台恢复时对齐系统时钟。
      const sweep = byId('dial-seconds')?.getAnimations?.()[0];
      if (sweep) sweep.currentTime = elapsed;
      tickSecond(Boolean(sweep));
    }
    const clock = byId('scene-clock');
    if (clock) {
      clock.textContent = clock.dateTime = time;
      byId('scene-name').textContent = name;
    }
    document.dispatchEvent(new Event('yq:minute'));
    clearTimeout(timer);
    timer = setTimeout(refresh, 60000 - Date.now() % 60000);
  }

  function init() {
    function compact() {
      document.body.classList.toggle('past-hero', window.scrollY > window.innerHeight * .4);
    }
    window.addEventListener('scroll', compact, { passive: true });
    window.addEventListener('resize', compact);
    window.addEventListener('pageshow', () => { refresh(); compact(); });
    document.addEventListener('visibilitychange', refresh);
    window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', refresh);
    document.addEventListener('blog:before-swap', () => clearTimeout(secondTimer));
    document.addEventListener('blog:after-swap', () => { refresh(); compact(); });
    refresh();
    compact();
  }

  refresh();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
