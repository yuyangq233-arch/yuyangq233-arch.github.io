// 访客在 GitHub 确认发布。站点只读取公开留言，不持有写入凭据。
(() => {
  'use strict';
  const prefix = '[旅行留言] ';
  const draftKey = 'yq-postcard';
  const root = document.documentElement;
  const date = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map(n => String(n).padStart(2, '0')).join('.');
  let controller;

  function init() {
    const book = document.getElementById('guestbook');
    if (!book) return;
    controller = new AbortController();
    const { signal } = controller;
    const get = selector => book.querySelector(selector);
    const form = get('form'), body = get('textarea'), draft = get('#mail-draft');
    const stamps = [...book.querySelectorAll('[data-stamp]')];
    const repo = book.dataset.repository;
    const list = get('#mail-list'), state = get('#mail-state');
    const reload = get('#mail-reload'), more = get('#mail-more');
    const clear = get('#mail-clear');
    let saved, stamp, pending = false;
    try { saved = JSON.parse(sessionStorage.getItem(draftKey)); } catch {}
    if (typeof saved?.body === 'string') body.value = saved.body.slice(0, body.maxLength);
    if (root.dataset.starStamp) get('[data-stamp="blade"]').hidden = false;
    if (root.dataset.nextStamp === 'blade') {
      requestAnimationFrame(() => { if (!signal.aborted) body.focus({ preventScroll: true }); });
    }
    choose(stamps.find(s => !s.hidden && s.dataset.stamp === (root.dataset.nextStamp || saved?.stamp)) || stamps[0]);
    delete root.dataset.nextStamp;

    function postmark() {
      const today = date(new Date());
      const stop = root.dataset.stop;
      get('.postmark time').textContent = today;
      get('.stop-name').textContent = stop;
      form.elements.namedItem('title').value = prefix + [stamp.textContent, stop, today].join(' · ');
    }
    function save() {
      const text = body.value;
      get('#mail-count').textContent = text.length + ' / ' + body.maxLength;
      clear.hidden = !text;
      body.setCustomValidity(text && !text.trim() ? '写点内容再寄出吧。' : '');
      draft.textContent = '';
      try {
        if (text) {
          sessionStorage.setItem(draftKey, JSON.stringify({ body: text, stamp: stamp.dataset.stamp }));
          draft.textContent = '草稿已保存在此标签页';
        } else sessionStorage.removeItem(draftKey);
      } catch { /* 存储被禁用时，仍可填写和寄出明信片。 */ }
    }
    function choose(button) {
      stamp = button;
      for (const s of stamps) s.setAttribute('aria-pressed', String(s === stamp));
      get('.postage use').setAttribute('href', '#post-' + stamp.dataset.stamp);
      postmark();
      save();
    }
    for (const s of stamps) s.addEventListener('click', () => choose(s), { signal });
    document.addEventListener('yq:minute', postmark, { signal });
    body.addEventListener('input', save, { signal });
    clear.addEventListener('click', () => {
      body.value = '';
      save();
      body.focus();
    }, { signal });
    // GET 表单只打开预填页。保留草稿，以免访客取消发布时丢失内容。
    form.addEventListener('submit', () => {
      postmark();
      pending = true;
      draft.textContent = '请在 GitHub 确认发布';
    }, { signal });

    function render(issue) {
      const entry = document.createElement('li');
      const art = get('.postage svg').cloneNode(true);
      const [name, stop] = issue.title.slice(prefix.length).split(' · ');
      const design = stamps.find(s => s.textContent === name) || stamps[0];
      art.querySelector('use').setAttribute('href', '#post-' + design.dataset.stamp);
      const content = document.createElement('div');
      const heading = document.createElement('div');
      heading.className = 'mail-heading';
      const author = document.createElement('bdi');
      author.textContent = '@' + (issue.user?.login || '旅人');
      const when = document.createElement('time');
      when.dateTime = issue.created_at;
      when.textContent = date(new Date(issue.created_at));
      heading.append(author, (stop || '旅途中').slice(0, 12), when);
      const message = document.createElement('p');
      message.dir = 'auto';
      // 只显示纯文本，外部链接固定到本仓库；长消息可在原帖完整阅读。
      message.textContent = issue.body.length > 500 ? issue.body.slice(0, 500) + '…' : issue.body;
      const reply = document.createElement('a');
      reply.textContent = issue.comments ? '查看 ' + issue.comments + ' 条回复 ↗' : '去 GitHub 回复 ↗';
      reply.href = 'https://github.com/' + repo + '/issues/' + issue.number;
      reply.target = '_blank';
      reply.rel = 'noopener noreferrer';
      content.append(heading, message, reply);
      entry.append(art, content);
      return entry;
    }

    let page = 0, busy = false;
    const seen = new Set();
    async function load(next = 1) {
      if (busy || signal.aborted) return;
      busy = more.disabled = reload.disabled = true;
      state.textContent = '正在收取来信…';
      const params = new URLSearchParams({
        q: 'repo:' + repo + ' is:issue is:open in:title "旅行留言"',
        sort: 'created', order: 'desc', per_page: 12, page: next
      });
      const request = new AbortController();
      const abort = () => request.abort();
      signal.addEventListener('abort', abort, { once: true });
      const timeout = setTimeout(abort, 8000);
      try {
        const response = await fetch('https://api.github.com/search/issues?' + params, {
          signal: request.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store'
        });
        if (!response.ok) throw new Error(String(response.status));
        const data = await response.json();
        if (signal.aborted) return;
        if (!Array.isArray(data.items) || data.incomplete_results) throw new Error('incomplete');
        if (next === 1) {
          list.replaceChildren();
          seen.clear();
        }
        for (const item of data.items) {
          if (!item.title?.startsWith(prefix) || item.pull_request || item.state !== 'open' ||
              !Number.isSafeInteger(item.number) || !item.body?.trim() || seen.has(item.number)) continue;
          list.append(render(item));
          seen.add(item.number);
        }
        page = next;
        more.hidden = page * 12 >= Math.min(data.total_count, 1000);
        state.textContent = seen.size || !more.hidden ? '' : '还没有来信。第一张明信片，会从哪里寄来呢？';
      } catch (error) {
        if (!signal.aborted) state.textContent = ['403', '429'].includes(error.message)
          ? 'GitHub 暂时限制了读取次数，稍后刷新或直接在 GitHub 查看。'
          : '暂时没能取回来信，请刷新重试或在 GitHub 查看。';
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener('abort', abort);
        busy = more.disabled = reload.disabled = false;
      }
    }
    reload.hidden = false;
    reload.addEventListener('click', () => load(), { signal });
    more.addEventListener('click', () => load(page + 1), { signal });
    function returned() {
      if (!pending || document.hidden) return;
      pending = false;
      draft.textContent = '新留言可能稍后才会显示';
      load();
    }
    window.addEventListener('focus', returned, { signal });
    document.addEventListener('visibilitychange', returned, { signal });
    load();
  }
  document.addEventListener('blog:before-swap', () => controller?.abort());
  document.addEventListener('blog:after-swap', init);
  init();
})();
