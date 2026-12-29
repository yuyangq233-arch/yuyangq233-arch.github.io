// 弹窗在 #layout 外常驻，所有站内页面共用一次按需读取的搜索索引。
(() => {
  'use strict';
  const dialog = document.getElementById('site-search');
  if (!dialog) return;
  const field = dialog.querySelector('#site-query');
  const list = dialog.querySelector('#site-matches');
  const status = dialog.querySelector('#site-search-state');
  const retry = dialog.querySelector('#site-search-retry');
  let index, loading = false, selected;

  function readEntry(item) {
    if (typeof item?.url !== 'string' || !item.url || typeof item.title !== 'string' || !item.title.trim()) return;
    let url;
    try { url = new URL(item.url, location.origin); } catch { return; }
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol) || url.username || url.password) return;
    const labels = [item.categories, item.tags].flat().filter(v => typeof v === 'string' && v.trim());
    const title = item.title.trim();
    const content = typeof item.content === 'string' ? item.content.replace(/\s+/g, ' ').trim() : '';
    const meta = [...new Set(labels)].join(' · ');
    return {
      title, content, meta, href: url.href,
      kind: item.type === 'post' ? '文章' : '页面',
      fields: [title, meta, content].map(value => value.toLowerCase())
    };
  }

  // 同时满足所有关键词，优先展示命中标题的页面，其次为分类和标签。
  function score(entry, terms) {
    let points = 0;
    for (const word of terms) {
      const hit = entry.fields.findIndex(text => text.includes(word));
      if (hit < 0) return -1;
      points += [8, 3, 1][hit];
      if (entry.fields[0] === word) points += 8;
    }
    return points;
  }

  function highlighted(parent, value, pattern) {
    if (!pattern) {
      parent.textContent = value;
      return;
    }
    // 保留匹配片段原有的大小写，索引和查询内容都只作纯文本处理。
    value.split(pattern).forEach((part, i) => {
      if (i % 2) {
        const mark = document.createElement('mark');
        mark.textContent = part;
        parent.append(mark);
      } else if (part) parent.append(part);
    });
  }

  function result(entry, i, pattern) {
    const link = document.createElement('a');
    link.href = entry.href;
    link.id = 'site-match-' + i;
    link.tabIndex = -1;
    link.setAttribute('role', 'option');
    link.setAttribute('aria-selected', 'false');
    const kind = document.createElement('span');
    kind.className = 'finder-kind';
    kind.textContent = entry.kind;
    const summary = document.createElement('span');
    const title = document.createElement('strong');
    highlighted(title, entry.title, pattern);
    summary.append(title);
    if (pattern) {
      function detail(text) {
        const snippet = document.createElement('small');
        highlighted(snippet, text, pattern);
        summary.append(snippet);
      }
      if (pattern.test(entry.meta)) detail(entry.meta);
      const start = entry.content.search(pattern);
      if (start >= 0) {
        const from = Math.max(0, start - 12);
        const excerpt = entry.content.slice(from, from + 72)
          .replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g, '');
        detail((from ? '…' : '') + excerpt + (entry.content.length > from + 72 ? '…' : ''));
      }
    }
    link.append(kind, summary);
    return link;
  }

  function select(link, scroll = false) {
    if (!link || link === selected) return;
    selected?.setAttribute('aria-selected', 'false');
    selected = link;
    link.setAttribute('aria-selected', 'true');
    field.setAttribute('aria-activedescendant', link.id);
    if (scroll) link.scrollIntoView({ block: 'nearest' });
  }

  function render() {
    if (!index || !dialog.open) return;
    const terms = [...new Set(field.value.toLowerCase().split(/\s+/).filter(Boolean))];
    const pattern = terms.length ? new RegExp('(' + terms.sort((a, b) => b.length - a.length)
      .map(t => t.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&')).join('|') + ')', 'iu') : null;
    const matches = pattern
      ? index.map(entry => ({ entry, rank: score(entry, terms) })).filter(item => item.rank >= 0)
        .sort((a, b) => b.rank - a.rank).map(item => item.entry)
      : index.filter(entry => entry.kind === '页面' || entry.content).slice(0, 6);
    status.textContent = !matches.length ? '没有找到匹配内容，换个关键词试试。'
      : pattern ? '找到 ' + matches.length + ' 条结果' : '快速访问';
    list.replaceChildren(...matches.map((entry, i) => result(entry, i, pattern)));
    list.scrollTop = 0;
    selected = undefined;
    field.removeAttribute('aria-activedescendant');
    field.setAttribute('aria-expanded', String(Boolean(matches.length)));
    select(list.firstElementChild);
  }

  async function load() {
    if (index) return render();
    if (loading) return;
    loading = true;
    retry.hidden = true;
    status.textContent = '正在加载搜索索引…';
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 8000);
    try {
      const response = await fetch(dialog.dataset.index, {
        mode: 'same-origin', cache: 'no-cache', signal: request.signal
      });
      if (!response.ok) throw new Error('搜索索引未就绪');
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('索引格式错误');
      const entries = data.map(readEntry).filter(Boolean);
      if (!entries.length) throw new Error('空索引');
      index = entries;
    } catch {
      status.textContent = '暂时无法加载搜索索引。';
      retry.hidden = false;
    } finally {
      loading = false;
      clearTimeout(timeout);
    }
    render();
  }

  // 部分移动浏览器展开软键盘时只缩小可见窗口，避免末行被键盘挡住。
  function fitKeyboard() {
    if (dialog.open && window.visualViewport) {
      dialog.style.setProperty('--finder-viewport', window.visualViewport.height + 'px');
    }
  }
  window.visualViewport?.addEventListener('resize', fitKeyboard);

  function open() {
    if (document.querySelector('dialog[open]:not(#site-search)')) return;
    if (!dialog.open) {
      field.value = '';
      dialog.showModal();
      fitKeyboard();
      load();
    }
    field.focus({ preventScroll: true });
    field.select();
  }

  document.addEventListener('click', event => {
    if (event.target.closest('[data-search-open]')) open();
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.defaultPrevented || event.altKey || event.shiftKey) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (!event.repeat) open();
    }
  }, true);

  dialog.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dialog.close();
    } else if (event.target === field && selected) {
      if (event.key === 'Enter') {
        event.preventDefault();
        selected.click();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        select(event.key === 'ArrowDown' ? selected.nextElementSibling || list.firstElementChild
          : selected.previousElementSibling || list.lastElementChild, true);
      }
    }
  });
  field.addEventListener('input', event => { if (!event.isComposing) render(); });
  field.addEventListener('compositionend', render);
  list.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') select(event.target.closest('a'));
  });
  // 保留普通链接点击的冒泡，复用全站的无刷新跳转和播放器。
  list.addEventListener('click', event => {
    if (event.target.closest('a') && !event.ctrlKey && !event.metaKey && !event.shiftKey) dialog.close();
  });
  retry.addEventListener('click', () => { field.focus(); load(); });
  dialog.querySelector('#site-search-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  document.addEventListener('blog:before-swap', () => dialog.close());
})();
