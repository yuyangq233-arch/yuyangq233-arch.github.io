// 只使用逐条核对过的实拍素材。在线文件变化时按加载失败处理。
function initAnimalBox(root, signal) {
    'use strict';
    const catalog = JSON.parse(root.querySelector('#animal-catalog').textContent);
    const original = root.querySelector('#animal-original');
    const picture = root.querySelector('#animal-image');
    const draw = root.querySelector('#animal-draw');
    const label = draw.querySelector('span');
    const bufferSize = 5;
    const guardSize = 10;
    const historyKey = 'animal-gifs:live:progress';
    const deck = [];
    for (const [group, entries] of Object.entries(catalog)) {
        for (const [file, caption, integrity] of entries) {
            const src = integrity ? file : '/images/animals/' + file;
            const host = integrity ? new URL(src).host : '';
            deck.push({ group, src, integrity, host, alt: group + ' · ' + caption });
        }
    }

    function shuffle() {
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
    }

    // 按显示顺序保存，不把预取的图片算作已看。兼容旧版当前标签页的记录。
    const sources = new Set(deck.map(item => item.src));
    const known = list => Array.isArray(list) ? list.filter(src => sources.has(src)) : [];
    let progress;
    try { progress = JSON.parse(localStorage.getItem(historyKey)); } catch {}
    if (!progress) {
        try { progress = { seen: JSON.parse(sessionStorage.getItem('animal-gifs:live:seen')) }; } catch {}
    }
    const seen = new Set(known(progress?.seen));
    let previous = known(progress?.previous).slice(-guardSize);
    const lastSource = [...seen].at(-1);
    let lastGroup = deck.find(item => item.src === lastSource)?.group;
    let currentUrl;
    let waiting = true;
    let retry = false;
    const urls = new Set();
    const slowHosts = new Set();

    function release(url) {
        if (urls.delete(url)) URL.revokeObjectURL(url);
    }

    async function request({ src, integrity }) {
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal.addEventListener('abort', abort, { once: true });
        // 外站在后台加载，给慢连接更多时间，不占用站内下载名额。
        const timeout = setTimeout(abort, integrity ? 20000 : 8000);
        try {
            const response = await fetch(src, {
                integrity, priority: integrity ? 'low' : 'auto',
                signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
            });
            if (!response.ok) throw new Error('请求失败');
            const limit = 10 * 1024 * 1024;
            if (Number(response.headers.get('Content-Length')) > limit) throw new Error('文件太大');
            const blob = await response.blob();
            if (blob.type !== 'image/gif' || blob.size > limit) throw new Error('动图格式或大小异常');
            return blob;
        } finally {
            clearTimeout(timeout);
            signal.removeEventListener('abort', abort);
        }
    }

    async function prepare(item) {
        item.loading = true;
        let url;
        try {
            const blob = await request(item);
            if (signal.aborted) return;
            if (!isAnimatedGif(new Uint8Array(await blob.arrayBuffer()))) throw new Error('不是多帧动图');
            if (signal.aborted) return;
            url = URL.createObjectURL(blob);
            urls.add(url);
            const image = new Image();
            image.src = url;
            await image.decode();
            if (!signal.aborted) item.ready = image;
        } catch (error) {
            release(url);
            item.failed = true;
            if (item.host && (error.name === 'AbortError' || error.name === 'TypeError')) {
                slowHosts.add(item.host);
            }
        } finally {
            item.loading = false;
            if (!signal.aborted) update();
        }
    }

    function show(item) {
        const old = currentUrl;
        currentUrl = item.ready.src;
        item.ready = null;
        picture.src = currentUrl;
        picture.alt = item.alt;
        original.href = item.src;
        original.hidden = false;
        release(old);
        lastGroup = item.group;
        seen.add(item.src);
        // 只有真正展示的动图计入旅途成就。换轮清空的抽取记录与累计进度分开。
        document.dispatchEvent(new CustomEvent('yq:animal-view', {
            detail: { seen: [...previous, ...seen], sources }
        }));
        try {
            localStorage.setItem(historyKey, JSON.stringify({ seen: [...seen], previous }));
        } catch {} // 禁用浏览器存储时仍在当前页面内去重。
        waiting = false;
        label.textContent = '再抽一张';
        draw.disabled = false;
    }

    function remaining() {
        const pool = deck.filter(item => !item.failed && !seen.has(item.src)
            && (item.ready || !slowHosts.has(item.host)));
        if (seen.size >= guardSize) return pool;
        const fresh = pool.filter(item => !previous.includes(item.src));
        return fresh.length ? fresh : pool;
    }

    function refill(pool) {
        const ready = pool.filter(item => item.ready).length;
        let localBusy = pool.filter(item => !item.host && item.loading).length;
        const hosts = new Set(pool.filter(item => item.host && item.loading)
            .map(item => item.host));

        // 并行下载最多两张站内图，每个外站一次请求。外站下载中不计入可用库存。
        for (const item of pool) {
            if (ready + localBusy >= bufferSize) break;
            if (item.loading || item.ready) continue;
            if (item.host) {
                if (!currentUrl || hosts.has(item.host)) continue;
                hosts.add(item.host);
            } else {
                if (localBusy >= 2) continue;
                localBusy++;
            }
            prepare(item);
        }
        // 轮末额外准备下轮的开头，不能让它们占用本轮未完成动图的位置。
        if (ready + localBusy >= bufferSize || localBusy >= 2) return;
        const tail = [...seen].slice(-guardSize);
        const reserve = deck.filter(item => !item.host && !item.failed
            && seen.has(item.src) && !tail.includes(item.src));
        const spare = reserve.filter(item => item.ready || item.loading).length;
        const room = bufferSize - ready - localBusy - spare;
        const slots = 2 - localBusy - reserve.filter(item => item.loading).length;
        if (room > 0 && slots > 0) {
            reserve.filter(item => !item.ready && !item.loading).slice(0, Math.min(room, slots)).forEach(prepare);
        }
    }

    function update() {
        let pool = remaining();
        if (waiting) {
            // 没有未抽过的站内图或已就绪的外站图时换轮，不等外站超时。
            if (seen.size && !pool.some(item => !item.host || item.ready)
                && deck.some(item => !item.host && !item.failed)) {
                previous = [...seen].slice(-guardSize);
                seen.clear();
                shuffle();
                pool = remaining();
            }
            const ready = pool.filter(item => item.ready);
            const item = ready.find(item => item.group !== lastGroup) || ready[0];
            if (item) {
                show(item);
                pool = remaining();
            } else if (!pool.length || (!currentUrl && pool.every(item => item.host))) {
                waiting = false;
                retry = true;
                label.textContent = '再试一次';
                draw.disabled = false;
                return;
            } else {
                label.textContent = '抽取中…';
                draw.disabled = true;
            }
        }
        refill(pool);
    }

    draw.addEventListener('click', () => {
        if (waiting || signal.aborted) return;
        if (retry) {
            retry = false;
            slowHosts.clear();
            for (const item of deck) item.failed = false;
        }
        waiting = true;
        update();
    }, { signal });
    signal.addEventListener('abort', () => {
        for (const url of urls) release(url);
        for (const item of deck) item.ready = null;
    }, { once: true });

    shuffle();
    if (!signal.aborted) update();
}
