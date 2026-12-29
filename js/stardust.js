// 剑蝶与九剑共用一个视口坐标系。只有真实鼠标进入可绘制区域后才接管光标。
(() => {
  'use strict';
  if (!window.PointerEvent || !Element.prototype.animate) return;
  const media = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  const root = document.documentElement;
  const layer = document.createElement('div');
  layer.id = 'yq-stardust';
  layer.setAttribute('aria-hidden', 'true');
  let enabled = root.dataset.effects !== 'off';
  let session, last, press, flight, frame, pending, idleTimer;
  let wheelPush = 0, driftX = 0, driftY = 0, clock = 0, previous = 0;
  let active = false, checkTarget = false;
  let perch, perchAt = 0;
  const restDelay = 2400;
  const pos = { x: 0, y: 0, beat: 0, fold: 0, tilt: 0, bank: 0, climb: 0, drive: 0 };

  // 冰晶翅脉由左右两侧复用，前翅、后翅和躯干分别绕胸部转动。
  layer.innerHTML = `<div class="actor">
    <span class="halo"></span>
    <div class="glyph">
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <defs>
          <radialGradient id="yq-bf-ice" cx="0" cy=".85" r="1.13">
            <stop stop-color="#fff"/><stop offset=".2" stop-color="#a2faff"/><stop offset=".53" stop-color="#4ebfff"/><stop offset=".85" stop-color="#2763d7"/><stop offset="1" stop-color="#1a3093"/>
          </radialGradient>
          <linearGradient id="yq-bf-sky" x1="0" y1="0" x2=".83" y2=".8">
            <stop stop-color="#ebffff"/><stop offset=".3" stop-color="#69deff"/><stop offset=".61" stop-color="#358cf6"/><stop offset="1" stop-color="#293ca2"/>
          </linearGradient>
          <linearGradient id="yq-bf-shine" x1="0" x2="1" y1="1" y2="0">
            <stop stop-color="#3f91ff" stop-opacity="0"/><stop offset=".44" stop-color="#82dbff"/><stop offset=".61" stop-color="#fff"/><stop offset=".9" stop-color="#6adeff" stop-opacity=".25"/>
          </linearGradient>
          <linearGradient id="yq-bf-body">
            <stop stop-color="#051533"/><stop offset=".28" stop-color="#4999ff"/><stop offset=".44" stop-color="#e5ffff"/><stop offset=".65" stop-color="#275ca3"/><stop offset="1" stop-color="#071937"/>
          </linearGradient>
          <g id="yq-bf-upper">
            <path d="M0 2C5-22 27-34 57-44Q61-38 57-29L53-24L55-23Q53-17 49-14L50-12Q44-3 38-1Q26 7 0 2Z" fill="#081948" stroke="#c1f7ff" stroke-width="1.55"/>
            <path d="M2 1Q15-26 52-38C50-23 45-10 35-6Q23 0 2 1Z" fill="url(#yq-bf-ice)"/>
            <path d="M2 0C15-15 23-25 52-38M3 1Q23-16 46-24M4 2Q20-5 40-13M21-16Q30-18 28-25" stroke="#173480" stroke-width="1.55"/>
            <path d="M4 0L43-30L23-12ZM8 0L42-20L27-9Z" fill="#d5fbff" opacity=".86"/>
            <path d="M5-6Q23-31 56-42M8 3Q32 5 42-6" stroke="#81dfff" stroke-width="1.2"/>
            <path d="M54-34l-1 3m-3 6-1 2m-3 5-1 1.5M42-13l-2 2M37-8l-2 1M31-5l-2 1" stroke="#efffff" stroke-width="2.5"/>
          </g>
          <g id="yq-bf-lower">
            <path d="M0-2C18-9 35-7 41 2L38 9Q41 16 32 19Q30 24 26 24L40 44L21 28Q18 32 13 27Q3 20 0-2Z" fill="#071647" stroke="#acecff" stroke-width="1.55"/>
            <path d="M3 0Q28-7 36 3Q34 13 25 18L30 30L18 21Q10 24 3 0Z" fill="url(#yq-bf-sky)"/>
            <path d="M2 0Q26 1 35 6M4 0L30 14M5 2Q17 15 29 28" stroke="#153675" stroke-width="1.6"/>
            <path d="M3 0L34 4L18 4ZM3 1L24 17L13 12Z" fill="#dffbff"/>
            <path d="M35 11l-1 2m-3 3-2 1m-4 3-2 1m-6 4-2-1" stroke="#c4fbff" stroke-width="2.2"/>
            <path d="M27 26L40 44L23 24Z" fill="#8ad5ff"/>
          </g>
        </defs>
      </svg>
      <svg class="butterfly wing hind" data-side="-1" viewBox="-72 -60 144 120">
        <g transform="scale(-1 1)"><use href="#yq-bf-lower"/><path class="gleam" d="M1 0Q18-6 37 2L23 6L29 15L10 7Z" fill="url(#yq-bf-shine)"/></g>
      </svg>
      <svg class="butterfly wing hind" data-side="1" viewBox="-72 -60 144 120">
        <use href="#yq-bf-lower"/><path class="gleam" d="M1 0Q18-6 37 2L23 6L29 15L10 7Z" fill="url(#yq-bf-shine)"/>
      </svg>
      <svg class="butterfly wing fore" data-side="-1" viewBox="-72 -60 144 120">
        <g transform="scale(-1 1)"><use href="#yq-bf-upper"/><path class="gleam" d="M2 0C10-17 31-30 54-39Q46-18 2 0Z" fill="url(#yq-bf-shine)"/></g>
      </svg>
      <svg class="butterfly wing fore" data-side="1" viewBox="-72 -60 144 120">
        <use href="#yq-bf-upper"/><path class="gleam" d="M2 0C10-17 31-30 54-39Q46-18 2 0Z" fill="url(#yq-bf-shine)"/>
      </svg>
      <svg class="butterfly thorax" viewBox="-72 -60 144 120">
        <g class="feelers">
          <path d="M-1-9Q-4-21-14-25M1-9Q4-21 14-25" stroke="#d8ffff" stroke-width="1.65"/>
          <path d="M-14-25h-.4M14-25h.4" stroke="#fff" stroke-width="2.8"/>
        </g>
        <path d="M0-13Q7-10 3 9L0 28L-3 9Q-7-10 0-13Z" fill="url(#yq-bf-body)" stroke="#d3fbff" stroke-width="1.55"/>
        <ellipse rx="3.6" ry="6.6" fill="url(#yq-bf-body)"/>
        <circle cy="-11" r="2.7" fill="#d9ffff"/>
      </svg>
    </div>
    <span class="light"></span>
  </div>
  <svg width="0" height="0" focusable="false"><defs>
    <radialGradient id="yq-aura">
      <stop stop-color="#e3fbff" stop-opacity=".92"/>
      <stop offset=".38" stop-color="#76cfff" stop-opacity=".64"/>
      <stop offset="1" stop-color="#368aff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="yq-wake">
      <stop stop-color="#4e9eff" stop-opacity="0"/><stop offset="1" stop-color="#b8edff"/>
    </linearGradient>
    <linearGradient id="yq-arc" x1="111" y1="18" x2="34" y2="-28" gradientUnits="userSpaceOnUse">
      <stop stop-color="#fff"/><stop offset=".32" stop-color="#95e2ff"/>
      <stop offset="1" stop-color="#378cff" stop-opacity="0"/>
    </linearGradient>
    <g id="yq-phantom" fill="none" stroke="#e1f6ff" stroke-linejoin="round" stroke-linecap="round">
    <path d="M2 18l5-3 5 1h16v4H12l-5 1Z" fill="#163a75"/>
    <path d="M10 16l3 4 3-4 3 4 3-4M1 18l5-3 4 3-4 3Z" fill="#68c4ff"/>
    <path d="M24 18l10-7 10 2 46 1 21 4-21 4-46 1-10 2Z" fill="#4da8ff"/>
    <path d="M30 18h81L42 22l-8 3Z" fill="#1758ab" stroke="none"/>
    <path d="M33 13l32 2 37 3H42Z" fill="#c6eeff" stroke="none"/>
    <path d="M33 18l10-2 68 2-68 2Z" fill="white" stroke="white"/>
    <path d="M40 9l21 3-16-1ZM40 27l21-3-16 1Z" fill="#b9eaff" stroke-width=".7"/>
    <path d="M44 1 31 7l-3 5-8-6 4 12-4 12 8-6 3 5 13 6-9-11 6-6-6-6Z" fill="#1d56a3"/>
    <path d="M41 4 31 14l-8-4 6 8-6 8 8-4 10 10M31 10l3 5 10 3-10 3-3 5-4-8Z" fill="#80d6ff"/>
    <path d="M26 18l5-4 5 4-5 4Z" fill="white"/>
    </g>
  </defs></svg>`;
  const actor = layer.querySelector('.actor');
  const glyph = actor.querySelector('.glyph');
  const halo = actor.querySelector('.halo');
  const dot = actor.querySelector('.light');
  const feelers = actor.querySelector('.feelers');
  const wings = [...actor.querySelectorAll('.wing')].map(el => ({
    el, side: Number(el.dataset.side), hind: el.classList.contains('hind'), gleam: el.querySelector('.gleam')
  }));

  const sword = document.createElement('template');
  sword.innerHTML = `<svg class="sword-echo" viewBox="0 0 112 36" focusable="false">
    <ellipse cx="52" cy="18" rx="67" ry="14" fill="url(#yq-aura)"/>
    <ellipse cx="31" cy="18" rx="22" ry="25" fill="url(#yq-aura)" opacity=".75"/>
    <path class="sweep" fill="url(#yq-arc)" d="M111 18A55 55 0 0 0 24.45-27.05C51-42 103-18 109 18Z"/>
    <path class="wake" d="M-72 18 5 16v4ZM-30 3l62 7v2ZM-30 33l62-7v-2Z" fill="url(#yq-wake)"/>
    <path d="M2 18l5-2 17 1 7-4 9 2 71 3-71 3-9 2-7-4-17 1Z" stroke="#093882" stroke-opacity=".68" stroke-width="4" stroke-linejoin="round"/>
    <path d="M2 18l5-2 17 1 7-4 9 2 71 3-71 3-9 2-7-4-17 1Z" fill="#3e92ce" stroke="#ceefff"/>
    <use href="#yq-phantom"/>
    <path class="glint" fill="white" d="M-25 0l23-1.5L0-8l2 6.5L21 0 2 1.5 0 8l-2-6.5Z"/>
  </svg>`;
  // 每把剑都有自己的滞后、振幅和飞行相位，同一批剑也用于点击收招。
  const bladeCount = 9;
  const blades = Array.from({ length: bladeCount }, (_, i) => {
    const el = sword.content.firstElementChild.cloneNode(true);
    return {
      el, face: el.querySelector('use'), glint: el.querySelector('.glint'),
      sweep: el.querySelector('.sweep'), wake: el.querySelector('.wake'),
      depth: i / (bladeCount - 1),
      side: i === 0 ? 0 : i % 2 ? 1 : -1,
      lane: (i * .618034) % 1,
      arm: i % 3 * (2 * Math.PI / 3),
      phase: i * 1.73, roll: i * 1.73,
      opacity: 0
    };
  });
  const burst = Array.from({ length: 6 }, () => document.createElement('i'));
  const wakes = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wakes.classList.add('sword-wakes');
  const ribbon = document.createElementNS(wakes.namespaceURI, 'path');
  wakes.append(ribbon);
  layer.append(wakes);
  layer.append(...blades.map(b => b.el).reverse(), ...burst);
  const clamp = t => Math.max(0, Math.min(1, t));
  const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const ease = (dt, lag) => 1 - Math.exp(-dt / lag);
  const steer = (from, to, amount) =>
    from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;

  // 按走过的距离取样。甩动、掉帧、改变鼠标轮询率都不会改变剑群的间隔。
  function pointAt(distance) {
    const { path, length } = flight;
    const at = length - distance;
    let i = path.length - 1;
    while (i > 1 && path[i - 1].at > at) i--;
    const a = path[i - 1], b = path[i];
    const t = (at - a.at) / Math.max(b.at - a.at, .001);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  // 对比最近两段轨迹的切线。只让领剑两侧的剑在急弯时错开翻转一次。
  function detectTurn(now) {
    if (flight.length < 84 || flight.energy < .32 || now < flight.nextTurn) return;
    const near = pointAt(20), far = pointAt(84);
    const from = Math.atan2(near.y - far.y, near.x - far.x);
    const to = Math.atan2(flight.y - near.y, flight.x - near.x);
    const turn = steer(0, to - from, 1);
    if (Math.abs(turn) < .65) return;
    flight.nextTurn = now + 620;
    blades[1].flip = { start: now, dir: Math.sign(turn) };
    blades[2].flip = { start: now + 55, dir: -Math.sign(turn) };
  }

  function follow(b, now, dt) {
    const { depth, side, lane, phase } = b;
    const energy = flight.energy;
    const time = (now - flight.start) * .001;
    const wave = Math.sin(time * 8 - depth * 6);
    const drift = Math.sin(time * (5 + lane * 4) + phase);
    const spread = .58 + energy * .42;
    const lag = side ? (42 + depth * 176 + drift * 13) * spread : 16;
    const p = pointAt(lag);
    const ahead = pointAt(Math.max(0, lag - 60));
    const heading = Math.atan2(ahead.y - p.y, ahead.x - p.x);
    const wing = 19 + (16 + depth * 80) * (.16 + lane * .76 + drift * .16);
    const offset = side ? (side * wing * (1 - .19 * pos.fold) + (9 + depth * 23) * wave) * spread : 0;
    const x = p.x - Math.sin(heading) * offset;
    const y = p.y + Math.cos(heading) * offset;
    const angle = heading - Math.atan2(offset, 68 + lag * .43) * .76 + side * drift * .13;
    // 短距离只唤出前几把。剑身与朝向分别跟随，急转时尾部会继续滑行。
    const reveal = clamp((flight.length - depth * 196) / 28);
    const density = clamp((.22 + energy ** 1.6 - depth) * 6);
    const alpha = reveal * density * (1 - depth * .43) * (1 - lane * .14);
    if (!b.opacity) Object.assign(b, { x, y, angle });
    const step = ease(dt, side ? 24 + depth * 45 + lane * 13 : 9);
    b.x += (x - b.x) * step;
    b.y += (y - b.y) * step;
    b.angle = steer(b.angle, angle, ease(dt, 21 + depth * 53));
    b.size = side ? (.69 - depth * .29 + drift * .065) * (.75 + energy * .25) : .9;
    b.opacity += (alpha - b.opacity) * ease(dt, alpha > b.opacity ? 44 : 103);
  }

  // 鼠标停下时，从各自的当前位置沿弧线分批俯冲。点击时从三股螺旋飞入。
  function recall(b, elapsed, dt) {
    const { depth, lane, side } = b;
    const { click, x, y } = flight;
    if (!click && !b.opacity) return;
    if (!b.origin) {
      const dx = b.x - x, dy = b.y - y;
      b.origin = {
        radius: click ? 54 + depth * 100 : Math.hypot(dx, dy),
        angle: click ? b.arm + depth * 1.82 + flight.spin : Math.atan2(dy, dx),
        size: click ? .73 - depth * .31 : b.size,
        opacity: click ? 1 - depth * .25 : b.opacity
      };
    }
    const o = b.origin;
    const t = clamp(elapsed / (click ? 405 + depth * 168 : 145 + depth * 204 + lane * 84));
    // 两翼先向外划小弧再加速入鞘，剑尖顺着弧线转向，接住急停前的朝向。
    const spin = click ? 1.42 : -side * (.22 + lane * .43);
    const theta = o.angle + spin * (click ? t * (2 - t) : Math.sin(t * 2.4) ** 2);
    const r = o.radius * (click ? 1 - t ** 2.6 : 1 - .51 * t - .49 * t ** 3);
    b.x = x + Math.cos(theta) * r;
    b.y = y + Math.sin(theta) * r;
    const aim = theta + Math.PI - spin * (click ? (1 - t) * .74 : Math.sin(t * 4.8) * (1 - t));
    b.angle = click ? aim : steer(b.angle, aim, ease(dt, 54 - 35 * t));
    b.opacity = o.opacity * (1 - t ** 5) * (click ? clamp(t * 6) : 1);
    b.size = o.size * (1 - t ** 7);
  }

  // 以刚才的剑柄位置为尾、当前剑身为切线，画一条逐渐变细的弧光。
  function wake(b, dt, tipX, tipY, angle) {
    const dx = Math.cos(angle) * b.size, dy = Math.sin(angle) * b.size;
    const x = tipX - dx * 68, y = tipY - dy * 68;
    const step = ease(dt, 74);
    b.tailX = (b.tailX ?? x) * (1 - step) + x * step;
    b.tailY = (b.tailY ?? y) * (1 - step) + y * step;
    const width = b.opacity * 2;
    const bend = `Q${x - dx * 53} ${y - dy * 53}`;
    return `M${x - dy * width} ${y + dx * width}${bend} ${b.tailX} ${b.tailY}${bend} ${x + dy * width} ${y - dx * width}Z`;
  }

  function paint(b, now, dt) {
    // 绕剑脊侧翻。宽面转到背后时，窄面依然可见，反光从护手扫到剑尖。
    const speed = flight.click ? 6 : 1.6 + flight.energy * 4.2;
    b.roll += dt * .001 * speed * (1 + b.lane * .25) * (b.side || 1);
    const face = Math.cos(b.roll);
    b.face.setAttribute('transform', `translate(0 ${18 * (1 - face)}) scale(1 ${face})`);
    b.glint.setAttribute('transform', `translate(${65 - 31 * face} 18)`);
    b.glint.style.opacity = (1 - face * face) ** 2;

    // 剑身绕重心翻一周，剑尖和剑柄沿同一个圆运动，弧光紧跟剑尖。
    const flip = b.flip;
    const t = flip ? clamp((now - flip.start) / 280) : 0;
    const spin = flip ? flip.dir * Math.PI * 2 * t * t * (3 - 2 * t) : 0;
    const arc = 4 * t * (1 - t);
    if (t === 1) b.flip = null;
    b.sweep.style.opacity = arc * .88;
    b.wake.style.opacity = 1 - arc;
    if (arc) b.sweep.setAttribute('transform', flip.dir < 0 ? 'translate(0 36) scale(1 -1)' : '');
    const angle = b.angle + spin;
    const radius = 42 * b.size;
    const x = b.x + radius * (Math.cos(angle) - Math.cos(b.angle));
    const y = b.y + radius * (Math.sin(angle) - Math.sin(b.angle));
    b.el.style.opacity = b.opacity;
    b.el.style.transform = `translate3d(${x}px,${y}px,0) rotate(${angle}rad) scale(${b.size})`;
    return b.lane < .42 ? wake(b, dt, x, y, angle) : '';
  }

  // 滚轮和触控板共用同一股气流，连续滚动只增加力度，反向时剑身从当前位置转向。
  function impulse(delta, now) {
    const dir = Math.sign(delta);
    if (!flight?.wheel) {
      flight = { wheel: true, start: now, time: now, previous: now - 16, energy: 0, pressure: 0, bend: 0 };
      for (const b of blades) b.flip = b.origin = b.tailX = b.tailY = null;
      last = null;
      driftX = driftY = 0;
    }
    const f = flight;
    const residual = f.dir === dir ? f.pressure * Math.exp(-(now - f.time) / 310) : 0;
    f.pressure = clamp(.38 + Math.sqrt(Math.abs(delta) / 100) * .49 + .54 * residual);
    Object.assign(f, { dir, time: now, anchorX: pos.x, anchorY: pos.y });
  }

  function windFrame(now, dt) {
    const f = flight;
    const strength = f.pressure * (1 - smooth((now - f.time - 230) / 480));
    f.energy += (strength - f.energy) * ease(dt, 45);
    f.bend += (strength * f.dir - f.bend) * ease(dt, 58);
    const room = f.bend > 0 ? innerHeight - pos.y : pos.y;
    f.offset = Math.min(59, Math.max(0, room - 21)) * f.bend;
  }

  function windBlade(b, now, dt) {
    const f = flight, rank = Math.ceil(b.depth * 4);
    const phase = (now - f.start) * .009 - rank * .5;
    const spread = Math.sqrt(f.energy);
    const lateral = rank * 26.5 + 4 * Math.sin(phase);
    const x = pos.x + b.side * spread * lateral * (1.10 - .13 * f.bend);
    const y = pos.y + f.offset - f.bend * (29 + rank * (14 - 2 * f.bend) + 4 * Math.cos(phase));
    const turn = .22 + .057 * rank + .085 * Math.sin(phase) - .075 * f.bend;
    const angle = f.dir * (Math.PI / 2 + b.side * turn);
    const size = (.74 - .075 * rank) * (.6 + .4 * spread);
    const alpha = clamp((f.energy - .16 * rank) * 3.8) * (1 - .095 * rank);
    if (!b.opacity) Object.assign(b, { x: pos.x, y: pos.y, angle, size });
    const step = ease(dt, 29 + rank * 14);
    b.x += (x - b.x) * step;
    b.y += (y - b.y) * step;
    b.angle = steer(b.angle, angle, ease(dt, 34 + rank * 13));
    b.size += (size - b.size) * step;
    b.opacity += (alpha - b.opacity) * ease(dt, 39);
  }

  // 只在指针停稳时找一次落点。块级标题常与正文一样宽，取第一行文字的实际边界。
  function findPerch(now) {
    const radius = Math.min(310, innerWidth * .4, innerHeight * .46);
    const text = document.createRange();
    let best, score = Infinity;
    for (const el of document.querySelectorAll('h1,h2,h3,h4,h5,h6,button,[role="button"],.nav-link,.entry-read,.yq-scroll')) {
      if (el.closest(nativeZone + ', [hidden], [inert], [aria-hidden="true"]')) continue;
      const box = el.getBoundingClientRect();
      if (box.width < 12 || box.height < 10 || box.top > innerHeight || box.bottom < 0 ||
          box.left > pos.x + radius || box.right < pos.x - radius || Math.abs(box.top - pos.y) > radius + 32) continue;
      if (el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) continue;
      const heading = /^H[1-6]$/.test(el.tagName);
      let edge = box;
      if (heading) {
        text.selectNodeContents(el);
        edge = [...text.getClientRects()].find(r => r.width > 5 && r.height > 5);
        if (!edge) continue;
      } else if (el.matches('.nav-link')) {
        edge = el.querySelector('span')?.getBoundingClientRect() || box;
      }
      const y = edge.top - 10;
      if (y < 21 || y > innerHeight - 21) continue;
      const inset = Math.min(edge.width * .27, 19);
      for (const side of [-1, 1]) {
        const x = side < 0 ? edge.left + inset : edge.right - inset;
        if (x < 24 || x > innerWidth - 24) continue;
        const dx = x - pos.x, dy = y - pos.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 21 || distance > radius) continue;
        const rank = distance - (heading ? 26 : 0) - (el.matches(':hover') ? 18 : 0);
        if (rank >= score) continue;
        // 排除被浮层或滚动容器遮住的元素。表盘标题上方有整块可点击区域。
        const hit = document.elementFromPoint(x, edge.top + Math.min(7, edge.height / 2));
        if (!el.contains(hit) && !(el.matches('.yq-name') && hit?.closest('#home-info'))) continue;
        score = rank;
        best = { el, box, dx, dy, side, distance };
      }
    }
    if (!best) return;
    const end = now + 505 + best.distance * .96;
    perch = { ...best, start: now, end, nextBeat: end + 2100, checkAt: end };
    actor.dataset.perch = 'flying';
  }

  function leavePerch() {
    perchAt = 0;
    if (!perch) return;
    perch = null;
    delete actor.dataset.perch;
    pos.tilt = pos.bank = pos.climb = pos.drive = 0;
  }

  function perchPose(now) {
    const p = perch;
    if (!p) return;
    if (now >= p.checkAt) {
      const box = p.el.getBoundingClientRect();
      if (!p.el.isConnected || !box.width || Math.abs(box.left - p.box.left) > 2 ||
          Math.abs(box.top - p.box.top) > 2 || Math.abs(box.width - p.box.width) > 2 ||
          p.el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) {
        leavePerch();
        return;
      }
      p.checkAt = now + 460;
      if (actor.dataset.perch !== 'resting') actor.dataset.perch = 'resting';
    }
    const t = clamp((now - p.start) / (p.end - p.start));
    const progress = smooth(t);
    const arch = Math.sin(progress * Math.PI);
    const height = Math.min(62, 20 + p.distance * .22, Math.max(0, pos.y + Math.min(0, p.dy) - 19));
    const x = p.dx * progress + p.side * 12 * arch * Math.cos(progress * Math.PI);
    const y = p.dy * progress - height * arch;
    const settle = smooth((t - .68) / .32);
    // 落稳后收翅，两次短促的振翅之间留出不等长的停顿。
    if (now > p.nextBeat + 590) p.nextBeat = now + 2600 + Math.random() * 2400;
    const flutter = lag => {
      const ms = now - p.nextBeat - lag * 70;
      return .33 + .43 * Math.sin(Math.PI * clamp(ms / 245)) ** 2
        + .24 * Math.sin(Math.PI * clamp((ms - 265) / 220)) ** 2;
    };
    return { x, y, arch, settle, flutter, side: p.side, heading: Math.atan2(p.dy - height * Math.PI * Math.cos(progress * Math.PI), p.dx) };
  }

  // 悬停时成对轻振，疾飞时连续扇动，后翅晚半拍。
  function beatAt(lag, speed, bend) {
    const u = (clock - lag * .093 + 3.2) % 2.36;
    const idle = .5 - .5 * Math.cos(u * 2 * Math.PI / 1.18);
    const pair = Math.exp(-(((u - .5) / .205) ** 2)) + .75 * Math.exp(-(((u - .94) / .16) ** 2))
      + .46 * Math.exp(-(((u - 1.77) / .26) ** 2));
    const fly = (.5 - .5 * Math.cos(pos.beat - lag)) ** 1.28;
    const mix = Math.sqrt(speed);
    return clamp((.1 * idle + pair * .84) * (1 - mix) + fly * mix)
      * (1 - .82 * Math.max(0, -bend) - .51 * Math.max(0, bend));
  }

  function butterfly(now, dt) {
    const trip = perchPose(now);
    const settled = trip?.settle || 0;
    const age = flight ? Math.max(0, now - flight.time) : 1000;
    const clicked = flight?.click;
    const wind = flight?.wheel ? flight : null;
    const bend = wind?.bend || 0;
    const diving = Math.max(0, bend), rising = Math.max(0, -bend);
    const moving = wind ? wind.energy * .69 : (flight?.energy || 0) * (1 - smooth((age - 40) / 240));
    const target = moving * (.83 + .17 * Math.cos(pos.beat));
    pos.drive += (target - pos.drive) * ease(dt, target > pos.drive ? 46 : 92);
    const speed = trip ? trip.arch * .73 : clamp(pos.drive * 1.16);
    clock += dt * .001;
    pos.beat += dt * .001 * Math.PI * 2 * (1.35 + 3.7 * Math.sqrt(speed));
    const close = clicked ? smooth(age / 165) * (1 - smooth((age - 320) / 155)) : .60 * diving;
    const bloom = clicked ? Math.sin(Math.PI * clamp((age - 367) / 204)) : 0;

    const sway = clock * 2.65 + .28 * Math.sin(clock * 1.87);
    const hover = clicked ? 0 : (1 - Math.sqrt(speed)) * (1 - settled);
    const direction = trip ? trip.heading : flight && !clicked ? blades[0].angle || 0 : 0;
    const across = wind ? .24 * Math.sin((now - wind.start) * .009) * bend : clicked ? 0 : Math.cos(direction) * speed;
    const upwards = wind ? -bend : clicked ? 0 : -Math.sin(direction) * speed;
    const roll = hover * (.21 * Math.cos(sway) + .065 * Math.sin(2.1 * sway)) + .79 * across
      - (trip?.side || 0) * settled * .19;
    const lean = .42 * across + .42 * (roll - pos.tilt) + hover * .32 * Math.sin(sway + .7);
    pos.tilt += (roll - pos.tilt) * ease(dt, 109);
    pos.bank += (lean - pos.bank) * ease(dt, 68);
    pos.climb += (upwards - pos.climb) * ease(dt, 120);
    const beat = lag => settled ? beatAt(lag, speed, bend) * (1 - settled) + trip.flutter(lag) * settled
      : beatAt(lag, speed, bend);
    const lift = beat(0);
    pos.fold = lift * (1 - close) + close;
    const pitch = .37 + .12 * pos.climb + .13 * lift + .12 * hover * Math.sin(1.68 * sway)
      + .26 * close + .29 * diving - .31 * rising;
    const bank = pos.bank * (1 - .57 * pos.fold);
    for (const w of wings) {
      const late = (w.hind ? .63 : 0) + w.side * pos.bank * .33;
      const fold = beat(late) * (1 - close) + close;
      const angle = .06 + fold * (w.hind ? 1.02 : 1.15) + close * .13 + w.side * bank * .16;
      const sweep = (w.hind ? .16 : -.105) * fold + (w.hind ? .036 : -.031) * Math.sin(pos.beat - late) * speed;
      const incidence = angle - w.side * bank;
      const reflect = clamp(.55 + .42 * Math.cos(incidence * 2.5 - .9 + w.side * .45));
      const flash = Math.exp(-(((incidence - .5) / .31) ** 2));
      w.el.style.transform = `translate3d(${w.side * .48}px,${w.hind ? 1.05 : -.15}px,${w.hind ? -.45 : .2}px) rotateY(${-w.side * angle}rad) rotateZ(${w.side * sweep}rad) scale(.333333)`;
      w.gleam.style.opacity = (.04 + .22 * reflect + .53 * flash + .19 * bloom).toFixed(2);
    }

    // 光点始终在实际点击位置。惯性、俯冲和展翼只作用于蝶身。
    const offset = wind?.offset || 0;
    const x = (trip?.x || 0) + driftX + hover * (6.8 * Math.sin(sway) + 1.25 * Math.sin(2.3 * sway)) - pos.tilt * 4 * (1 - settled);
    const y = (trip?.y || 0) + driftY + hover * 3 * Math.sin(2 * sway + .25) + offset
      + (pos.climb * 2.8 + (.42 + 1.12 * speed) * Math.sin(pos.beat - .7)) * (1 - settled);
    const z = hover * 9 * Math.cos(sway + .5) + pos.climb * 6 + 13 * bloom - 14 * close;
    const size = 1 + .10 * bloom - .06 * close + .16 * rising - .11 * settled;
    actor.style.transform = `translate3d(${pos.x}px,${pos.y}px,0)`;
    halo.style.opacity = (.44 + (1 - close) * (.33 + .11 * speed) * lift + .36 * bloom).toFixed(2);
    halo.style.transform = `translate3d(${trip?.x || 0}px,${(trip?.y || 0) + offset}px,0)`;
    glyph.style.transform = `translate3d(${x}px,${y}px,0) perspective(176px) translateZ(${z}px) rotateZ(${pos.tilt}rad) rotateX(${pitch}rad) rotateY(${bank}rad) scale3d(${size},${size},${size})`;
    feelers.style.transform = `rotate(${-pos.bank * .32}rad)`;
    dot.style.transform = trip ? 'scale(1)' : `scale(${.51 + .73 * bloom + .12 * lift})`;
  }

  function swords(now) {
    const dt = Math.max(0, now - flight.previous);
    flight.previous = now;
    const elapsed = now - flight.time - (flight.click ? 0 : 95);
    if (!flight.click && !flight.wheel) {
      flight.energy += (flight.speed - flight.energy) * ease(dt, 100);
      if (elapsed < 0) detectTurn(now);
    }
    let trails = '';
    for (const b of blades) {
      if (flight.wheel) {
        windBlade(b, now, dt);
      } else if (elapsed < 0 && !flight.click) {
        b.origin = null;
        follow(b, now, dt);
      } else recall(b, Math.max(0, elapsed), dt);
      if (b.opacity < .01) {
        b.el.style.opacity = 0;
        b.tailX = b.tailY = null;
        continue;
      }
      trails += paint(b, now, dt);
    }
    ribbon.setAttribute('d', trails);
    if (flight.wheel ? now - flight.time > 840 : elapsed >= (flight.click ? 575 : 435)) resetFlight();
  }

  function shine(star, x, y, dx, dy, size, duration) {
    const start = `translate(${x}px,${y}px)`;
    const end = `translate(${x + dx}px,${y + dy}px)`;
    for (const animation of star.getAnimations()) animation.cancel();
    star.animate([
      { transform: start + ' scale(' + size + ')', opacity: 1 },
      { opacity: .84, offset: .5 },
      { transform: end + ' scale(.13)', opacity: 0 }
    ], { duration, easing: 'cubic-bezier(.17,.56,.4,1)' });
  }

  function resetFlight() {
    ribbon.removeAttribute('d');
    for (const b of blades) {
      b.el.style.opacity = b.opacity = 0;
      b.origin = b.tailX = b.tailY = b.flip = null;
      b.roll = b.phase;
    }
    last = flight = null;
    driftX = driftY = 0;
  }

  function clear() {
    if (!active && !pending && !press && !frame) return;
    cancelAnimationFrame(frame);
    clearTimeout(idleTimer);
    root.classList.remove('yq-sword-cursor');
    leavePerch();
    active = checkTarget = false;
    frame = idleTimer = pending = press = null;
    previous = wheelPush = pos.tilt = pos.climb = pos.bank = pos.drive = 0;
    resetFlight();
    for (const star of burst) for (const animation of star.getAnimations()) animation.cancel();
  }

  function move(x, y, time, sample) {
    if (flight?.wheel) {
      // 滚动时触控板偶有轻微横移，明确移鼠才从滚轮剑阵切回拖尾。
      if (Math.hypot(x - flight.anchorX, y - flight.anchorY) < 10 || Math.hypot(x - pos.x, y - pos.y) < .8) {
        pos.x = x;
        pos.y = y;
        return;
      }
      last = { x: pos.x, y: pos.y, time: time - 16, sample: sample - 16 };
      flight = null;
      for (const b of blades) b.tailX = b.tailY = b.origin = null;
    }
    pos.x = x;
    pos.y = y;
    if (!last || time - last.time > 235) {
      last = { x, y, time, sample };
      return;
    }
    const distance = Math.hypot(x - last.x, y - last.y);
    if (distance < .8) return;
    const speed = clamp(distance / Math.max(4, sample - last.sample) / 1.05);
    if (!flight || flight.click || time - flight.time > 235) {
      flight = {
        start: time, previous: last.time, nextTurn: time, length: 0, energy: speed,
        path: [{ x: last.x, y: last.y, at: 0 }]
      };
    }
    last = { x, y, time, sample };
    flight.length += distance;
    flight.path.push({ x, y, at: flight.length });
    while (flight.path[1].at < flight.length - 300) flight.path.shift();
    Object.assign(flight, { x, y, time, speed });
  }

  function strike(x, y, time) {
    resetFlight();
    pos.x = x;
    pos.y = y;
    flight = { x, y, time, previous: time, click: true, spin: Math.random() * Math.PI * 2 };
    for (const b of blades) b.flip = { start: time + b.depth * 115, dir: 1 };
    burst.forEach((star, i) => {
      const angle = (i + .5) * Math.PI / 3;
      const a = Math.cos(angle), b = Math.sin(angle);
      const radius = i % 2 ? 22 : 34;
      shine(star, x + a * 6, y + b * 6, a * radius, b * radius, i % 2 ? .72 : 1.08, 440);
    });
  }

  const nativeZone = 'input, textarea, select, option, [role="textbox"], [role="slider"], [contenteditable]:not([contenteditable="false"]), iframe, audio, video, dialog, #loading, #preview, #music-panel, :disabled';
  function allowed(target) {
    return target instanceof Element && !target.isContentEditable && !target.closest(nativeZone)
      && window.getSelection()?.isCollapsed !== false;
  }

  function schedule() {
    if (frame != null || !session) return;
    clearTimeout(idleTimer);
    frame = requestAnimationFrame(step);
  }

  function step(now) {
    frame = null;
    const dt = previous ? Math.max(0, Math.min(48, now - previous)) : 16;
    previous = now;
    if (pending || checkTarget || press) {
      leavePerch();
      if (!press) perchAt = now + restDelay;
    }
    // 滚动可能把输入框带到静止的鼠标下。每帧最多做一次命中测试。
    if (checkTarget) {
      checkTarget = false;
      const hit = document.elementFromPoint(pending?.clientX ?? pos.x, pending?.clientY ?? pos.y);
      if (!allowed(hit)) return clear();
    }
    if (pending) {
      const { clientX: x, clientY: y, timeStamp } = pending;
      pending = null;
      if (wheelPush) {
        pos.x = x;
        pos.y = y;
        impulse(wheelPush, now);
        wheelPush = 0;
      } else {
        if (last && now - last.time < 100) {
          driftX += pos.x - x;
          driftY += pos.y - y;
        }
        move(x, y, now, timeStamp);
      }
    }
    const decay = Math.min(Math.exp(-dt / 13), 9 / Math.max(1, Math.hypot(driftX, driftY)));
    driftX *= decay;
    driftY *= decay;
    if (perchAt && now >= perchAt && !flight && !press) {
      perchAt = 0;
      if (allowed(document.activeElement) && !document.querySelector('dialog[open]')) findPerch(now);
    }
    if (flight?.wheel) windFrame(now, dt);
    butterfly(now, dt);
    if (flight) swords(now);
    if (!active) {
      active = true;
      root.classList.add('yq-sword-cursor');
    }
    // 休息时只需偶尔检查落点，输入事件可随时取消等待。
    if (perch && now > perch.end + 280 && now < perch.nextBeat) {
      idleTimer = setTimeout(schedule, Math.min(460, perch.nextBeat - now));
    } else if (perch || flight || last && now - last.time < 180) schedule();
    else idleTimer = setTimeout(schedule, 24);
  }

  function track(event) {
    if (event.pointerType !== 'mouse' || !allowed(event.target)) return clear();
    if (event.buttons) {
      if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 4) return;
      return clear();
    }
    pending = event;
    schedule();
  }

  function wheel(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.buttons) return;
    if (!allowed(event.target)) return clear();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    const amount = event.deltaY * unit;
    if (Math.abs(amount) < .4 || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (wheelPush * amount < 0) wheelPush = 0;
    wheelPush = Math.max(-240, Math.min(240, wheelPush + amount));
    pending = event;
    schedule();
  }

  function down(event) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !allowed(event.target)) return clear();
    leavePerch();
    schedule();
    press = { x: event.clientX, y: event.clientY };
  }

  function up(event) {
    const start = press;
    press = null;
    const { clientX: x, clientY: y } = event;
    if (!start || event.button !== 0 || event.pointerType !== 'mouse' || !allowed(event.target)
      || Math.hypot(x - start.x, y - start.y) > 4) return clear();
    pending = null;
    wheelPush = 0;
    const now = performance.now();
    perchAt = now + restDelay;
    strike(x, y, now);
    schedule();
  }

  function stop() {
    session?.abort();
    session = null;
    clear();
    layer.remove();
  }

  function sync() {
    if (!enabled || !media.matches || document.hidden || !document.hasFocus()) return stop();
    if (session) return;
    document.body.append(layer);
    if (getComputedStyle(layer).position !== 'fixed') return stop();
    session = new AbortController();
    const options = { signal: session.signal, passive: true, capture: true };
    document.addEventListener('pointermove', track, options);
    document.addEventListener('pointerdown', down, options);
    document.addEventListener('pointerup', up, options);
    document.addEventListener('wheel', wheel, options);
    window.addEventListener('resize', clear, options);
    document.addEventListener('scroll', () => {
      if (active || pending) {
        checkTarget = true;
        schedule();
      }
    }, options);
    document.addEventListener('focusin', e => { if (!allowed(e.target)) clear(); }, options);
    document.addEventListener('selectionchange', () => { if (!window.getSelection()?.isCollapsed) clear(); }, options);
    document.addEventListener('pointercancel', clear, options);
    document.addEventListener('dragstart', clear, options);
    root.addEventListener('pointerleave', clear, { signal: session.signal });
  }

  document.addEventListener('yq:effects', event => {
    enabled = event.detail.enabled;
    sync();
  });
  media.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('blog:before-swap', clear);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', sync);
  window.addEventListener('blur', stop);
  window.addEventListener('focus', sync);
  sync();
})();
