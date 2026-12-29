// 首页的天气只读本地时段，跟随背景切换，不请求定位或天气服务。
(() => {
  'use strict';
  if (!window.IntersectionObserver || !window.ResizeObserver) return;
  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const skies = {
    dawn:   { type: 'mist',      density: 28, tint: '#ffdf9b' },
    day:    { type: 'petals',    density: 23 },
    noon:   { type: 'fireflies', density: 32, tint: '#dcff82' },
    road:   { type: 'leaves',    density: 16 },
    sunset: { type: 'fireflies', density: 40, tint: '#ffba41' },
    night:  { type: 'rain',      density: 134 },
    late:   { type: 'snow',      density: 96, tint: '#bde7ff' }
  };
  const clamp = n => Math.min(1, Math.max(0, n));
  const wrap = (n, size) => ((n % size) + size) % size;

  // 光晕预绘一次，逐帧只改变大小、位置和亮度。
  function glow(tint, snow) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 64;
    const ctx = tile.getContext('2d');
    const light = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, '#fff');
    light.addColorStop(snow ? .32 : .11, '#fff');
    light.addColorStop(snow ? .55 : .18, tint);
    light.addColorStop(snow ? .72 : .44, tint + '48');
    light.addColorStop(1, tint + '00');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 64, 64);
    return tile;
  }

  function mount(background) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.className = 'journey-weather';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none';
    background.append(canvas);
    const dial = document.getElementById('home-info');
    const events = new AbortController();
    const options = { signal: events.signal };
    const points = [];
    let sky, sprite, width, height, radius, count;
    let visible = false, focused = document.hasFocus(), frame, last, time = 0;

    function resize() {
      width = background.clientWidth;
      height = background.clientHeight;
      radius = dial.offsetWidth * .6;
      // 大屏限制像素预算，手机按显示面积减少粒子数。
      const area = Math.max(1, width * height);
      const scale = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1800000 / area));
      const w = Math.round(width * scale), h = Math.round(height * scale);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.lineCap = 'round';
      count = Math.round(sky.density * Math.min(1.5, Math.max(.44, area / 1050000)));
      while (points.length < count) {
        points.push({ x: Math.random(), y: Math.random(), z: Math.random(), phase: Math.random() * 2 * Math.PI });
      }
    }

    function changeSky() {
      const next = skies[root.dataset.period] || skies.day;
      if (next === sky) return;
      sky = next;
      canvas.dataset.weather = sky.type;
      sprite = sky.tint && glow(sky.tint, sky.type === 'snow');
      time = 0;
      resize();
    }

    function draw() {
      const { type } = sky;
      const rain = type === 'rain', snow = type === 'snow', mist = type === 'mist';
      const leaves = type === 'leaves', petals = type === 'petals';
      ctx.clearRect(0, 0, width, height);
      if (mist) {
        // 两缕低雾从高架两侧掠过，在表盘下缘逐渐消散。
        ctx.globalAlpha = .075;
        for (const side of [.13, .87]) {
          const x = side + .07 * Math.sin(time * .18 + side * 5);
          ctx.drawImage(sprite, (x - .34) * width, height * .59, width * .68, height * .32);
        }
      }
      const wind = Math.sin(time * .55);
      for (let i = 0; i < count; i++) {
        const p = points[i], z = p.z;
        const phase = p.phase + time * (.72 + .75 * z);
        let x = p.x * width, y = p.y * height;
        if (rain) {
          const fall = time * (370 + 360 * z);
          x -= fall * .23;
          y += fall;
        } else if (snow || leaves || petals) {
          x += time * (snow ? 8 : leaves ? 66 : 29) * (.7 + z) + 25 * Math.sin(phase) + 22 * wind;
          y += time * (snow ? 22 + 46 * z : 15 + 22 * z) + 9 * Math.cos(phase * 1.6);
        } else {
          x += 27 * Math.sin(phase) + 13 * Math.sin(.48 * phase);
          y += 17 * Math.cos(phase * .86) - time * (mist ? 11 : 4);
        }
        x = wrap(x + 28, width + 56) - 28;
        y = wrap(y + 28, height + 56) - 28;
        // 留出罗盘、导航、底部小字的空间，不给正文叠加任何天气层。
        const alpha = clamp((Math.hypot(x - width / 2, y - height / 2) - radius) / 76)
          * clamp(Math.min(y - 32, height - y - 22) / 72) * (.43 + .57 * z);
        if (!alpha) continue;
        if (rain) {
          const length = 9 + 16 * z;
          ctx.globalAlpha = alpha * .53;
          ctx.strokeStyle = '#d0efff';
          ctx.lineWidth = .52 + .69 * z;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - .23 * length, y + length);
          ctx.stroke();
        } else if (leaves || petals) {
          const size = 2.8 + z * 4.7;
          ctx.save();
          ctx.globalAlpha = alpha * .9;
          ctx.translate(x, y);
          ctx.rotate(phase * 1.35 + wind);
          ctx.scale(size, size * (.16 + .84 * Math.abs(Math.cos(phase))));
          ctx.beginPath();
          ctx.moveTo(-1, 0);
          ctx.quadraticCurveTo(.1, -.95, 1, 0);
          ctx.quadraticCurveTo(petals ? -.92 : -.24, 1.08, -1, 0);
          ctx.fillStyle = leaves ? (i % 2 ? '#da862d' : '#ffdb78') : (i % 2 ? '#fff' : '#ffe0cd');
          ctx.fill();
          ctx.restore();
        } else {
          const pulse = .5 + .5 * Math.sin(1.73 * phase);
          const size = snow ? 1.2 + 3.4 * z : (mist ? 6 : 13) * (.45 + z);
          ctx.globalAlpha = alpha * (snow ? .93 : .22 + .78 * pulse * pulse);
          ctx.drawImage(sprite, x - size, y - size, size * 2, size * 2);
        }
      }
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (last && now - last < 32) return;
      if (last) time += Math.min(now - last, 80) / 1000;
      last = now;
      draw();
    }
    function pause() {
      cancelAnimationFrame(frame);
      frame = last = undefined;
    }
    function sync() {
      if (events.signal.aborted || !focused || !visible || document.hidden) pause();
      else if (frame === undefined) frame = requestAnimationFrame(tick);
    }
    changeSky();
    const period = new MutationObserver(changeSky);
    period.observe(root, { attributes: true, attributeFilter: ['data-period'] });
    const bounds = new ResizeObserver(resize);
    bounds.observe(background);
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    viewport.observe(background);
    window.addEventListener('blur', () => { focused = false; sync(); }, options);
    window.addEventListener('focus', () => { focused = true; sync(); }, options);
    window.addEventListener('pagehide', pause, options);
    window.addEventListener('pageshow', () => { focused = document.hasFocus(); sync(); }, options);
    document.addEventListener('visibilitychange', sync, options);
    return () => {
      pause();
      events.abort();
      viewport.disconnect();
      bounds.disconnect();
      period.disconnect();
      canvas.remove();
    };
  }

  let enabled = root.dataset.effects !== 'off', dispose;
  function stop() {
    dispose?.();
    dispose = undefined;
  }
  function refresh() {
    if (motion.matches || !enabled) return stop();
    if (document.readyState === 'loading') return;
    const background = document.getElementById('home-background');
    if (background && !dispose) dispose = mount(background);
  }
  document.addEventListener('blog:before-swap', stop);
  document.addEventListener('blog:after-swap', refresh);
  document.addEventListener('yq:effects', event => {
    enabled = event.detail.enabled;
    refresh();
  });
  motion.addEventListener('change', refresh);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh, { once: true });
  else refresh();
})();
