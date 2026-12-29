/* global Vue, mixins */
// ParticleX 的页面根节点可替换，播放器和旅途彩蛋始终留在根节点外。
(() => {
  'use strict';
  const entry = document.currentScript.src;
  let layout = document.getElementById('layout');
  let current = new URL(location.href);
  let request;

  // 即使 Vue 加载失败，保留静态正文、站内导航和正在播放的音频。
  function mountStatic(root, signal) {
    for (const element of root.querySelectorAll('[v-show]')) element.style.display = 'none';
    const background = root.querySelector('#home-background');
    if (background) {
      background.style.backgroundImage = 'url(' + JSON.stringify(background.dataset.images.split(',')[0]) + ')';
    }
    const items = root.querySelector('#mobile-menu .items');
    const curtain = root.querySelector('#menu-curtain');
    const toggle = root.querySelector('#mobile-menu .title');
    if (items && curtain && toggle) {
      const setOpen = open => {
        items.style.display = curtain.style.display = open ? '' : 'none';
        toggle.setAttribute('aria-expanded', String(open));
      };
      setOpen(false);
      toggle.addEventListener('click', () => setOpen(items.style.display === 'none'));
      curtain.addEventListener('click', () => setOpen(false));
      items.addEventListener('click', () => setOpen(false));
      window.addEventListener('resize', () => {
        if (window.innerWidth > 900) setOpen(false);
      }, { signal });
      root.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || items.style.display === 'none') return;
        setOpen(false);
        toggle.focus();
      });
    }
    root.querySelector('#search-bar')?.addEventListener('input', event => {
      const query = event.target.value.toLowerCase().replace(/\s+/g, '');
      for (const item of root.querySelectorAll('.timeline[data-title]')) {
        item.style.display = item.dataset.title.includes(query) ? '' : 'none';
      }
    });
  }

  function mount(root, initial) {
    const listeners = new AbortController();
    const { signal } = listeners;
    // Tab 或搜索快捷键让焦点离开菜单时，先撤下遮罩。两种挂载方式共用。
    root.addEventListener('focusout', event => {
      const menu = event.target.closest('#mobile-menu');
      if (menu && event.relatedTarget && !menu.contains(event.relatedTarget)) {
        menu.querySelector('.title[aria-expanded="true"]')?.click();
      }
    }, { signal });
    if (!window.Vue) {
      mountStatic(root, signal);
      root.querySelector('button.avatar')?.addEventListener('click', event => {
        location.assign(event.currentTarget.querySelector('img').src);
      }, { signal });
      return { unmount: () => listeners.abort() };
    }
    // 原图片预览会在每次挂载后向 window 追加监听。改成局部委托，随页面释放。
    const extensions = Object.entries(mixins)
      .filter(([key]) => {
        if (key === 'preview') return false;
        if (key === 'search') return root.querySelector('#search-bar');
        if (key === 'home') return root.querySelector('#home-head');
        if (key === 'highlight') return typeof window.hljs?.lineNumbersBlock === 'function';
        return true;
      }).map(([, mixin]) => mixin);
    const app = Vue.createApp({
      mixins: extensions,
      data: () => ({
        loading: initial && document.readyState !== 'complete',
        hiddenMenu: false, showMenuItems: false,
        previewShow: false, renderers: [], scrollTop: 0
      }),
      mounted() {
        if (this.loading) {
          window.addEventListener('load', () => { this.loading = false; }, { once: true, signal });
        }
        window.addEventListener('scroll', this.onScroll, { passive: true, signal });
        window.addEventListener('resize', () => {
          this.previewShow = false;
          if (window.innerWidth > 900) this.showMenuItems = false;
        }, { signal });
        root.addEventListener('click', event => {
          const image = event.target.matches('button.avatar') ? event.target.querySelector('img') : event.target;
          if (this.previewShow) {
            this.previewShow = false;
          } else if (this.$refs.previewContent && image.matches('.content img, .avatar img')) {
            this.$refs.previewContent.src = image.currentSrc || image.src;
            this.$refs.previewContent.alt = image.alt;
            this.previewShow = true;
          }
        }, { signal });
        document.addEventListener('keydown', event => {
          if (event.key !== 'Escape') return;
          if (this.showMenuItems) root.querySelector('#mobile-menu .title')?.focus();
          this.previewShow = this.showMenuItems = false;
        }, { signal });
        this.render();
      },
      beforeUnmount() { listeners.abort(); },
      methods: {
        render() { this.renderers.forEach(fn => fn()); },
        onScroll() {
          const y = Math.max(0, window.scrollY);
          this.hiddenMenu = y > 90 && this.scrollTop < y;
          if (this.hiddenMenu) this.showMenuItems = false;
          this.scrollTop = y;
        }
      }
    });
    app.mount(root);
    return app;
  }

  let app = mount(layout, true);
  if (!window.fetch || !window.history.pushState) return;

  // 剑身、护手和剑柄由独立晶片拼成。只在新页面就绪后播放，切页无需等动画结束。
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  let effects = document.documentElement.dataset.effects !== 'off';
  let blueprint, blade, expiry;

  function dismissBlade() {
    clearTimeout(expiry);
    blade?.remove();
    blade = null;
  }

  function showBlade() {
    dismissBlade();
    if (!effects || !still || still.matches || document.hidden) return;
    if (!blueprint) {
      const template = document.createElement('template');
      template.innerHTML = `<svg id="yq-blade-transition" viewBox="0 0 480 160"
        width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="yq-frost-edge" x1="0" y1="0" x2=".3" y2="1">
            <stop stop-color="#f5feff"/><stop offset=".48" stop-color="#86daff"/>
            <stop offset="1" stop-color="#2472c6"/>
          </linearGradient>
        </defs>
        <g fill="url(#yq-frost-edge)" stroke="#d9f7ff" stroke-width=".9" stroke-linejoin="round">
          <path d="M13 80 31 72 41 80 31 88Z M43 77H102L110 80 102 83H43L36 80Z"/>
          <path fill="#2366aa" d="M20 80 31 76 36 80 31 84Z M47 76H58L65 84H54Z M65 76H76L83 84H72Z M83 76H94L101 84H90Z"/>
          <path d="M112 80 79 53 109 65 135 29 125 65 159 56Z"/>
          <path d="M112 80 79 107 109 95 135 131 125 95 159 104Z"/>
          <path fill="#3073c2" d="M100 68 112 73 126 49 119 74 139 65 116 80Z"/>
          <path fill="#3073c2" d="M100 92 112 87 126 111 119 86 139 95 116 80Z"/>
          <path d="M127 80 167 61 195 67 157 81Z"/>
          <path d="M127 80 157 79 195 93 167 99Z"/>
          <path fill="#4ca2ed" d="M157 80 195 67 238 80 195 93Z"/>
          <path d="M195 67 268 69 238 80Z"/>
          <path fill="#285ea9" d="M195 93 238 80 268 91Z"/>
          <path d="M238 80 268 69 334 80 268 91Z"/>
          <path d="M268 69 370 72 334 80Z"/>
          <path fill="#285ea9" d="M268 91 334 80 370 88Z"/>
          <path d="M334 80 370 72 464 80 370 88Z"/>
          <path fill="#f7ffff" d="M125 80 172 76 456 80 172 84Z"/>
          <path fill="#3572b9" d="M94 80 112 75 117 56 123 75 142 80 123 85 117 104 112 85Z"/>
          <path fill="white" d="M107 80 117 70 127 80 117 90Z"/>
        </g>
        <path class="edge-flash" fill="white" d="M0-23 3-3 37 0 3 3 0 23-3 3-37 0-3-3Z"/>
      </svg>`;
      blueprint = template.content.firstElementChild;
    }
    blade = blueprint.cloneNode(true);
    blade.addEventListener('animationend', event => {
      if (event.target === blade) dismissBlade();
    });
    document.body.append(blade);
    // 样式加载失败或动画被浏览器取消时同样回收。
    expiry = setTimeout(dismissBlade, 1100);
  }

  document.addEventListener('yq:effects', event => {
    effects = event.detail.enabled;
    if (!effects) dismissBlade();
  });
  still?.addEventListener?.('change', dismissBlade);
  window.addEventListener('pagehide', dismissBlade);
  document.addEventListener('visibilitychange', dismissBlade);

  function position(url) {
    let target;
    if (url.hash) {
      try { target = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch {}
    }
    if (target) target.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: history.state?.blogY || 0, behavior: 'instant' });
  }

  function savePosition() {
    history.replaceState({ ...history.state, blogY: window.scrollY }, '');
  }

  function cancelVisit() {
    request?.abort();
    dismissBlade();
    layout.removeAttribute('aria-busy');
  }

  async function visit(url, back = false) {
    request?.abort();
    dismissBlade();
    request = new AbortController();
    const { signal } = request;
    layout.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(url, { signal, mode: 'same-origin' });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
        throw new Error('页面不可用');
      }
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (signal.aborted) return;
      const next = doc.getElementById('layout');
      if (!next || !Array.from(doc.scripts).some(s => s.src === entry)) {
        throw new Error('目标页面使用其他布局');
      }
      if (!back) {
        savePosition();
        history.pushState({ blogY: 0 }, '', url);
      }
      current = url;
      document.dispatchEvent(new Event('blog:before-swap'));
      app?.unmount();
      layout.replaceWith(next);
      layout = next;
      document.title = doc.title;
      app = mount(layout, false);
      document.dispatchEvent(new Event('blog:after-swap'));
      const main = layout.querySelector('#main');
      main.tabIndex = -1;
      main.focus({ preventScroll: true });
      position(url);
    } catch (error) {
      if (signal.aborted) return;
      // 保留浏览器对未接入本主题的页面和 404 的默认处理。
      if (back || location.href === url.href) location.replace(url);
      else location.assign(url);
      return;
    } finally {
      if (!signal.aborted) layout.removeAttribute('aria-busy');
    }
    showBlade();
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || link.target && link.target !== '_self') return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    if (/\.[^/]+$/.test(url.pathname) && !url.pathname.endsWith('.html')) return;
    if (url.pathname === location.pathname && url.search === location.search &&
        (url.hash || link.getAttribute('href').startsWith('#'))) {
      cancelVisit();
      return;
    }
    event.preventDefault();
    // Hexo 和 GitHub Pages 的目录页使用尾斜线，保留相对资源路径基准。
    if (!url.pathname.endsWith('/') && !url.pathname.endsWith('.html')) url.pathname += '/';
    if (url.href === location.href && current.pathname === url.pathname && current.search === url.search) {
      cancelVisit();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    visit(url);
  });
  window.addEventListener('popstate', () => {
    const url = new URL(location.href);
    if (url.pathname === current.pathname && url.search === current.search) {
      cancelVisit();
      current = url;
      return;
    }
    visit(url, true);
  });
})();
