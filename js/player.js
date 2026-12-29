// 播放器位于 #layout 外，页面切换时保留同一个 audio 和事件监听。
(() => {
    'use strict';
    const root = document.getElementById('music-player');
    if (!root) return;
    const get = name => root.querySelector('#music-' + name);
    const audio = root.querySelector('audio');
    const panel = get('panel'), list = get('list'), toggle = get('toggle');
    const seek = get('seek'), volume = get('volume'), status = get('status');
    const modes = [['顺序播放', 'arrow-right-long'], ['单曲循环', 'repeat'], ['随机播放', 'shuffle']];
    const storageKey = 'music-player';
    let tracks = [], saved = {};
    try {
        tracks = JSON.parse(get('tracks').textContent).filter(t => typeof t?.src === 'string' && t.src.trim());
    } catch {
        status.textContent = '歌单格式有误';
    }
    try {
        saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {}

    let index = Math.max(0, tracks.findIndex(t => t.src === saved.src));
    let mode = Number.isInteger(saved.mode) && modes[saved.mode] ? saved.mode : 0;
    let position = saved.src === tracks[index]?.src && Number.isFinite(saved.position) && saved.position > 0
        ? saved.position : 0;
    let lyrics = [], controls;
    const mountRadio = typeof createBlogRadio === 'function'
        ? createBlogRadio({ root, audio, get, label, showList, playSource }) : null;

    // 分析的是播放流的副本。始终由原 audio 输出，不把扬声器交给 AudioContext。
    const levels = get('levels');
    const capture = audio.captureStream || audio.mozCaptureStream;
    const Context = window.AudioContext || window.webkitAudioContext;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const nativeOnly = new Set();
    const bands = 36;
    let context, analyser, input, bins, edges, frame, previous = 0;
    let sounding = false, effects = document.documentElement.dataset.effects !== 'off';
    const canMeasure = () => capture && Context && effects && !reduced?.matches;

    function sample(now) {
        frame = null;
        if (!input || context.state !== 'running') return;
        if (now - previous >= 40) {
            previous = now;
            analyser.getByteFrequencyData(bins);
            let bars = '';
            for (let i = 0; i < bands; i++) {
                let peak = 0;
                for (let j = edges[i]; j < edges[i + 1]; j++) peak = Math.max(peak, bins[j]);
                if (peak) bars += 'M' + (i * 5 + 2.5) + ' 22v-' + Math.ceil(peak * 20 / 255);
            }
            levels.setAttribute('d', bars);
        }
        frame = requestAnimationFrame(sample);
    }

    function prepareMeter() {
        if (context || !canMeasure()) return;
        try {
            // 在播放手势内初始化，避免等直播缓冲完才申请音频权限。
            context = new Context();
            analyser = context.createAnalyser();
            analyser.fftSize = 2048;
            analyser.smoothingTimeConstant = .74;
            analyser.minDecibels = -88;
            analyser.maxDecibels = -18;
            bins = new Uint8Array(analyser.frequencyBinCount);
            // 低频细分，高频合并。每个频带至少分配一个采样点。
            const max = Math.min(bins.length, Math.round(16000 * analyser.fftSize / context.sampleRate));
            edges = Array.from({ length: bands + 1 }, (_, i) =>
                1 + i + Math.round((max - 1 - bands) * (80 ** (i / bands) - 1) / 79));
            context.addEventListener('statechange', () => {
                if (input && !frame) sample(0);
            });
        } catch { /* 分析不可用时，保留浏览器的原生播放。 */ }
    }

    function stopMeter() {
        if (frame) cancelAnimationFrame(frame);
        frame = null;
        levels.removeAttribute('d');
        if (input) {
            input.disconnect();
            input.mediaStream.getTracks().forEach(track => track.stop());
            input = null;
        }
        if (context?.state === 'running') context.suspend().catch(() => {});
    }

    function syncMotion() {
        const active = sounding && !audio.paused && !audio.muted && audio.volume > 0 &&
            !document.hidden && effects && !reduced?.matches;
        root.classList.toggle('disc-running', active);
        if (!active || panel.hidden || !canMeasure() || nativeOnly.has(audio.src)) return stopMeter();
        if (input) return;
        prepareMeter();
        if (!analyser) return;
        try {
            const stream = capture.call(audio);
            if (!stream.getAudioTracks().length) return stopMeter();
            input = context.createMediaStreamSource(stream);
            input.connect(analyser);
            if (context.state !== 'running') context.resume().catch(() => {});
            sample(0);
        } catch { stopMeter(); }
    }

    function silent() {
        sounding = false;
        syncMotion();
    }
    audio.addEventListener('playing', () => { sounding = true; syncMotion(); });
    for (const type of ['pause', 'ended', 'error', 'waiting', 'emptied']) audio.addEventListener(type, silent);
    audio.addEventListener('volumechange', syncMotion);
    document.addEventListener('visibilitychange', syncMotion);
    document.addEventListener('yq:effects', e => { effects = e.detail.enabled; syncMotion(); });
    reduced?.addEventListener('change', syncMotion);

    function loadSource(src) {
        silent();
        const url = new URL(src, document.baseURI);
        if (canMeasure() && !nativeOnly.has(url.href) && url.origin !== location.origin && /^https?:$/.test(url.protocol)) {
            audio.crossOrigin = 'anonymous';
        } else audio.removeAttribute('crossorigin');
        audio.src = src;
    }

    async function playSource(src, signal) {
        if (src) loadSource(src);
        const url = audio.src;
        if (!nativeOnly.has(url)) prepareMeter();
        try {
            await audio.play();
        } catch (error) {
            // 未开放跨域读取的频道仍可收听。只在首次加载失败时按原地址原生重试一次。
            if (signal.aborted || url !== audio.src || !audio.crossOrigin ||
                error.name === 'AbortError' || error.name === 'NotAllowedError') throw error;
            nativeOnly.add(url);
            loadSource(url);
            await audio.play();
        }
    }
    function save() {
        try {
            localStorage.setItem(storageKey, JSON.stringify({
                src: tracks[index]?.src, position, mode, volume: audio.volume, muted: audio.muted
            }));
        } catch {} // 存储不可用时仍可正常播放。
    }

    function label(name, text, icon) {
        const button = get(name);
        button.title = text;
        button.setAttribute('aria-label', text);
        if (icon) button.querySelector('i').className = 'fa-solid fa-' + icon;
    }
    function showList(open) {
        list.hidden = !open;
        get('list-toggle').setAttribute('aria-expanded', String(open));
        const type = root.classList.contains('is-radio') ? '收藏电台列表' : '歌单';
        label('list-toggle', (open ? '收起' : '展开') + type);
        if (open) list.scrollIntoView?.({ block: 'nearest' });
    }
    function showPanel(open) {
        panel.hidden = !open;
        root.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        label('toggle', open ? '收起音乐播放器' : '展开音乐播放器');
        if (!open) showList(false);
        syncMotion();
    }
    function close() {
        showPanel(false);
        toggle.focus({ preventScroll: true });
    }
    toggle.addEventListener('click', () => showPanel(panel.hidden));
    get('close').addEventListener('click', close);
    get('list-toggle').addEventListener('click', () => showList(list.hidden));
    document.addEventListener('click', e => {
        if (!panel.hidden && !root.contains(e.target)) showPanel(false);
    });
    document.addEventListener('keydown', e => {
        if (!panel.hidden && e.key === 'Escape') close();
    });

    function fill(input, value, description) {
        input.value = value;
        input.style.setProperty('--fill', (input.max > 0 ? value / input.max * 100 : 0) + '%');
        input.setAttribute('aria-valuetext', description);
    }
    function updateVolume() {
        const value = audio.muted ? 0 : audio.volume;
        fill(volume, value, Math.round(value * 100) + '%');
        label('mute', value ? '静音' : '取消静音',
            !value ? 'volume-xmark' : value < 0.5 ? 'volume-low' : 'volume-high');
    }
    audio.volume = Number.isFinite(saved.volume) ? Math.min(1, Math.max(0, saved.volume)) : Number(volume.value);
    audio.muted = saved.muted === true;
    updateVolume();
    volume.addEventListener('input', () => {
        audio.volume = Number(volume.value);
        audio.muted = false;
        updateVolume();
        save();
    });
    get('mute').addEventListener('click', () => {
        audio.muted = audio.volume > 0 && !audio.muted;
        if (!audio.volume) audio.volume = 0.7;
        updateVolume();
        save();
    });

    function parseLyrics(text) {
        if (typeof text !== 'string') return [];
        const lines = [];
        for (const line of text.split('\n')) {
            const words = line.replace(/\[[^\]]*\]/g, '').trim();
            for (const [, minutes, seconds] of line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) {
                lines.push({ time: Number(minutes) * 60 + Number(seconds), words });
            }
        }
        return lines.sort((a, b) => a.time - b.time);
    }
    function clock(seconds) {
        return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
    }
    function progress(duration) {
        seek.max = duration;
        seek.disabled = !duration;
        const elapsed = clock(position), total = clock(duration);
        get('elapsed').textContent = elapsed;
        get('duration').textContent = total;
        fill(seek, position, elapsed + ' / ' + total);
        const line = lyrics.findLast(line => line.time <= position)?.words || '';
        if (get('lyric').textContent !== line) get('lyric').textContent = line;
    }
    function select(i, resume = 0) {
        index = i;
        const track = tracks[i];
        position = resume;
        lyrics = parseLyrics(track.lyrics);
        get('title').textContent = get('title').title = track.title || '未命名歌曲';
        get('artist').textContent = track.artist || '';
        status.textContent = '';
        const cover = typeof track.cover === 'string' ? track.cover.trim() : '';
        root.querySelectorAll('.music-cover').forEach(el => {
            el.style.backgroundImage = cover ? 'url(' + JSON.stringify(cover) + ')' : '';
        });
        list.querySelectorAll('button').forEach((btn, n) => {
            btn.classList.toggle('is-current', n === i);
            btn.setAttribute('aria-current', String(n === i));
        });
        progress(0);
        loadSource(track.src);
        save();
    }
    async function play() {
        status.textContent = '';
        try {
            if (audio.error) audio.load();
            await playSource(null, controls.signal);
        } catch (e) {
            if (!root.classList.contains('is-radio') && e.name !== 'AbortError') status.textContent = '播放失败，请重试或切换歌曲';
        }
    }
    function move(step) {
        const count = tracks.length;
        if (mode === 2 && count > 1) step = 1 + Math.floor(Math.random() * (count - 1));
        select((index + step + count) % count);
        play();
    }
    function mountLocal(signal) {
        label('prev', '上一首', 'backward-step');
        label('next', '下一首', 'forward-step');
        label('play', '播放', 'play');
        label('mode', ...modes[mode]);
        get('mode').removeAttribute('aria-pressed');
        list.setAttribute('aria-label', '歌单');
        if (!tracks.length) {
            get('title').textContent = '歌单为空';
            get('title').removeAttribute('title');
            get('artist').textContent = '还没有添加歌曲';
            return;
        }
        tracks.forEach((track, i) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = [track.title || '未命名歌曲', track.artist].filter(Boolean).join(' · ');
            button.addEventListener('click', () => {
                if (index !== i) select(i);
                play();
            });
            list.appendChild(document.createElement('li')).appendChild(button);
        });
        get('play').addEventListener('click', () => audio.paused ? play() : audio.pause(), { signal });
        get('prev').addEventListener('click', () => move(-1), { signal });
        get('next').addEventListener('click', () => move(1), { signal });
        get('mode').addEventListener('click', () => {
            mode = (mode + 1) % modes.length;
            label('mode', ...modes[mode]);
            save();
        }, { signal });
        function playing(active) {
            root.classList.toggle('is-playing', active);
            label('play', active ? '暂停' : '播放', active ? 'pause' : 'play');
        }
        audio.addEventListener('playing', () => { status.textContent = ''; playing(true); }, { signal });
        audio.addEventListener('pause', () => { playing(false); save(); }, { signal });
        audio.addEventListener('error', () => {
            playing(false);
            status.textContent = '音频加载失败，请检查歌曲地址';
        }, { signal });
        audio.addEventListener('ended', () => {
            if (mode === 1) move(0);
            else if (mode === 2 || index < tracks.length - 1) move(1);
            else {
                playing(false);
                position = 0;
                progress(audio.duration);
                save();
            }
        }, { signal });
        audio.addEventListener('loadedmetadata', () => {
            if (!Number.isFinite(audio.duration)) return;
            if (position >= audio.duration) position = 0;
            if (position) audio.currentTime = position;
            progress(audio.duration);
        }, { signal });
        audio.addEventListener('timeupdate', () => {
            if (!Number.isFinite(audio.duration)) return;
            const previous = position;
            position = audio.currentTime;
            progress(audio.duration);
            if (Math.floor(previous / 5) !== Math.floor(position / 5)) save();
        }, { signal });
        seek.addEventListener('input', () => {
            position = Number(seek.value);
            audio.currentTime = position;
            progress(audio.duration);
        }, { signal });
        seek.addEventListener('change', save, { signal });
        select(index, position);
    }

    function source(radio) {
        if (controls && radio === root.classList.contains('is-radio')) return;
        silent();
        controls?.abort();
        controls = new AbortController();
        if (audio.hasAttribute('src')) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        }
        root.classList.remove('is-playing');
        root.classList.toggle('is-radio', radio);
        const empty = !radio && !tracks.length;
        root.classList.toggle('is-empty', empty);
        get('radio-tab').setAttribute('aria-pressed', String(radio));
        get('local-tab').setAttribute('aria-pressed', String(!radio));
        get('genres').hidden = get('credit').hidden = !radio;
        for (const name of ['play', 'prev', 'next', 'mode', 'list-toggle']) get(name).disabled = empty;
        seek.disabled = true;
        list.replaceChildren();
        showList(false);
        get('lyric').textContent = status.textContent = '';
        root.querySelectorAll('.music-cover').forEach(el => el.style.backgroundImage = '');
        if (radio) mountRadio(controls.signal);
        else mountLocal(controls.signal);
    }

    get('radio-tab').disabled = !mountRadio;
    get('radio-tab').addEventListener('click', () => source(true));
    get('local-tab').addEventListener('click', () => source(false));
    window.addEventListener('pagehide', save);
    source(!!mountRadio && !tracks.length);
})();
