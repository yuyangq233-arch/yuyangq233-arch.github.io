// 星印与播放器一样常驻在 #layout 外，进度不依赖登录或远端服务。
(() => {
  'use strict';
  const root = document.documentElement;
  const panel = document.getElementById('journey-badges');
  const notice = document.getElementById('badge-notice');
  const player = document.getElementById('music-panel');
  const key = 'yq-travel-badges-v1';
  const total = Number(panel.dataset.count);
  const stops = [
    ['dawn', '清晨', '06–09'], ['day', '上午', '09–11'], ['noon', '正午', '11–14'],
    ['road', '午后', '14–17'], ['sunset', '黄昏', '17–19'], ['night', '夜晚', '19–24'], ['late', '深夜', '00–06']
  ];
  const earned = {}, scenes = new Set(), animals = new Set();
  const stamps = [
    ['first', '旅途的开始', '第一次来到这里',
      'M2 15h20M5 12a7 7 0 0 1 14 0M12 1v2M2 4l2 2M22 4l-2 2M10 15l-5 7m9-7 5 7M12 18v2'],
    ['late', '不眠的王都', '在凌晨 0 点至 6 点到访',
      'M12 2a9.7 9.7 0 1 0 10 13A10 10 0 0 1 12 2ZM18 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z'],
    ['meteor', '星之眷顾', '在首页遇见一场流星雨',
      'M16 1l1.8 5.2L23 8l-5.2 1.8L16 15l-1.8-5.2L9 8l5.2-1.8ZM11 13l-9 9m5-11-4 4m10 2-5 5'],
    ['crest', '星徽密信', '发现藏在首页星徽里的信',
      'M9 5H2v15h20V5h-6M2 7l10 7 10-7M3 19l6-7m12 7-6-7M12 1l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z'],
    ['animals', '驯兽大师', '抽到所有不同的小动物动图',
      'M6 17c0-2 2-3 3-5a3.5 3.5 0 0 1 6 0c1 2 3 3 3 5 0 5-4 2-6 2s-6 3-6-2ZM5 10a1.7 2.4-25 1 1-3 1.5A1.7 2.4-25 1 1 5 10Zm6-5a1.9 2.6 0 1 1-3.8 0 1.9 2.6 0 1 1 3.8 0Zm6 0a1.9 2.6 0 1 1-3.8 0 1.9 2.6 0 1 1 3.8 0Zm5 5a1.7 2.4 25 1 1-3 1.5 1.7 2.4 25 1 1 3-1.5Z'],
    ['tour', '环游世界', '在首页见过全部七个时段',
      'M12 3a9 9 0 1 0 .01 0ZM12 1v4m0 14v4M1 12h4m14 0h4M17 7l-3 7-7 3 3-7ZM10 10l4 4']
  ];
  const cards = new Map();
  let persistent = true, hero, timer, pending = [];

  function merge() {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '{}');
      for (const [id] of stamps) {
        const date = data?.earned?.[id];
        if (Number.isFinite(date) && date > 0 && date <= 8.64e15) earned[id] = Math.min(earned[id] || date, date);
      }
      for (const [id] of stops) if (Array.isArray(data?.scenes) && data.scenes.includes(id)) scenes.add(id);
      if (Array.isArray(data?.animals)) {
        for (const src of data.animals.slice(0, total)) if (typeof src === 'string') animals.add(src);
      }
    } catch { /* 存储被禁用或记录受损时，仍可继续探索。 */ }
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ earned, scenes: [...scenes], animals: [...animals] }));
    } catch {
      persistent = false;
    }
  }

  // 图形和文案均来自上方的静态定义，浏览器中的记录只控制日期和点亮状态。
  for (const [id, title, hint, path] of stamps) {
    const card = document.createElement('li');
    card.dataset.badge = id;
    card.innerHTML = `<span class="star-seal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg></span>
      <div><h3>${title}</h3><p>${hint}</p><small></small></div>`;
    cards.set(id, card);
    panel.querySelector('#badges-list').append(card);
  }
  const route = panel.querySelector('#badges-route');
  for (const [id, label, hours] of stops) {
    const pin = document.createElement('li');
    pin.dataset.stop = id;
    pin.innerHTML = `<span>${label}</span><small>${hours}</small>`;
    route.append(pin);
  }
  panel.querySelector('#badges-total').textContent = stamps.length;
  const dateText = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  function render() {
    const count = Object.keys(earned).length;
    panel.querySelector('#badges-earned').textContent = count;
    if (!persistent) panel.querySelector('#badges-storage').textContent = '浏览器存储不可用，本次进度仅在当前页面保留';
    for (const [id, card] of cards) {
      card.classList.toggle('earned', !!earned[id]);
      const progress = id === 'animals' ? animals.size + ' / ' + total : id === 'tour' ? scenes.size + ' / ' + stops.length : '';
      card.querySelector('small').textContent = earned[id] ? '已点亮 · ' + dateText.format(earned[id]) : progress || '未点亮';
    }
    for (const pin of route.children) {
      const found = scenes.has(pin.dataset.stop);
      pin.classList.toggle('found', found);
      pin.setAttribute('aria-label', pin.firstChild.textContent + (found ? '，已到访' : '，未到访'));
    }
  }

  function announce() {
    if (!pending.length || document.hidden || player?.hidden === false || document.querySelector('dialog[open]')) return;
    const id = pending[0];
    const card = cards.get(id);
    notice.replaceChildren(card.firstElementChild.cloneNode(true));
    const text = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = card.querySelector('h3').textContent;
    text.append('旅途成就已解锁', title);
    notice.append(text);
    notice.hidden = false;
    timer = setTimeout(() => {
      pending.shift();
      notice.hidden = true;
      if (pending.length) timer = setTimeout(announce, 220);
    }, 3200);
  }
  function collect(id, changed = false) {
    if (id && !earned[id]) {
      earned[id] = Date.now();
      pending.push(id);
      changed = true;
      if (notice.hidden) {
        clearTimeout(timer);
        timer = setTimeout(announce, id === 'first' ? 950 : 380);
      }
    }
    if (!changed) return;
    save();
    if (panel.open) render();
  }

  function visit() {
    if (document.hidden || document.readyState !== 'complete') return;
    collect('first');
    if (root.dataset.period === 'late') collect('late');
    if (root.dataset.starStamp === 'found') collect('crest');
    const id = root.dataset.landscape;
    if (!hero || id !== root.dataset.period || scenes.has(id) || !stops.some(s => s[0] === id)) return;
    const rect = hero.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) return;
    scenes.add(id);
    collect(scenes.size === stops.length && 'tour', true);
  }
  const observer = window.IntersectionObserver && new IntersectionObserver(rows => {
    if (rows.some(row => row.isIntersecting)) visit();
  });
  function mount() {
    hero = document.getElementById('home-background');
    if (hero) observer?.observe(hero);
    visit();
  }
  document.addEventListener('yq:animal-view', ({ detail: { sources, seen } }) => {
    const before = animals.size;
    for (const src of animals) if (!sources.has(src)) animals.delete(src);
    for (const src of seen) if (sources.has(src)) animals.add(src);
    collect(animals.size === total && 'animals', before !== animals.size);
  });
  document.addEventListener('yq:meteor', () => collect('meteor'));
  document.addEventListener('yq:stamp', () => collect('crest'));
  document.addEventListener('yq:minute', visit);
  document.addEventListener('yq:landscape', visit);
  document.addEventListener('blog:before-swap', () => {
    observer?.disconnect();
    hero = null;
    if (panel.open) panel.close();
  });
  document.addEventListener('blog:after-swap', mount);
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-badges-open]') || document.querySelector('dialog[open]')) return;
    render();
    panel.showModal();
  });
  panel.querySelector('button').addEventListener('click', () => panel.close());
  panel.addEventListener('click', e => {
    if (e.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) panel.close();
  });
  function resume() {
    visit();
    if (pending.length && notice.hidden) {
      clearTimeout(timer);
      timer = setTimeout(announce, 600);
    }
  }
  document.addEventListener('close', resume, true);
  // 手机端电台展开时保留未读提示，等收起面板后再显示。
  if (player) new MutationObserver(() => {
    if (player.hidden) resume();
    else {
      clearTimeout(timer);
      notice.hidden = true;
    }
  }).observe(player, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('storage', e => {
    if (e.key !== key) return;
    merge();
    if (panel.open) render();
  });
  merge();
  mount();
  window.addEventListener('load', visit, { once: true });
})();
