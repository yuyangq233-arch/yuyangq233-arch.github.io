// FM 与本地歌单共用 audio，每次进入 FM 时仅注册当前面板需要的事件。
function createBlogRadio({ root, audio, get, label, showList, playSource }) {
    const genres = { all: '全部随机', pop: '华语流行', anime: '日系动漫', lofi: 'Lo-Fi', piano: '纯音乐' };
    // Radio Browser 的 HTTPS 电台。保存可直接连接的地址，首次播放无需等待目录响应。
    const stations = [
        { genre: 'pop', id: '00498bb2-0d1a-4b63-b69e-4ecec0a26a5f', name: 'The Maestro Radio · China', src: 'https://radio.themaestroradio.com/listen/maestro_china/radio.mp3' },
        { genre: 'pop', id: '9a09b7c9-3254-4a1c-be15-d039938742b4', name: 'YES 933', src: 'https://playerservices.streamtheworld.com/api/livestream-redirect/YES933_PREM.aac' },
        { genre: 'pop', id: '578d9dae-2168-40a1-a9a2-cb18e84700b2', name: 'REDfm', src: 'https://22273.live.streamtheworld.com/RED_FMAAC.aac' },
        { genre: 'pop', id: '90d57966-01d3-4bdc-9232-35794ba1aac4', name: 'Neon Current', src: 'https://stream.neoncurrent.dev/radio.mp3' },
        { genre: 'anime', id: 'acfe5e71-7e9a-40bf-b12c-92a980e95fcb', name: 'Anime FM', src: 'https://animefm.stream.laut.fm/animefm' },
        { genre: 'anime', id: 'a72e7bd3-72a5-462f-8bcd-edeeb60fb063', name: 'Radio Animu', src: 'https://stream.animu.moe/320' },
        { genre: 'anime', id: 'd847f067-69b8-4ab6-aad0-e3f5b59f24ca', name: 'Japanradio.de', src: 'https://stream.japanradio.de/live' },
        { genre: 'anime', id: '9cdbf78f-2503-4dee-9574-da839474c1b4', name: 'Yumi Co. Radio', src: 'https://yumicoradio.net/stream' },
        { genre: 'lofi', id: 'c1484aa5-b758-47a1-b098-69db58d6fb78', name: 'I Love Chillhop', src: 'https://streams.ilovemusic.de/iloveradio17.mp3' },
        { genre: 'lofi', id: '9467b580-dd8b-44d6-b99a-6ac688a50786', name: 'ISEKOI Radio · Chill Zone', src: 'https://public.isekoi-radio.com/listen/chill/radio.mp3' },
        { genre: 'lofi', id: 'ef52b56c-6830-4346-b4d3-e42e5ae5d928', name: 'Lofi · laut.fm', src: 'https://stream.laut.fm/lofi' },
        { genre: 'lofi', id: '93bc647b-4641-48ff-962e-6e43783f2679', name: 'LoFi Beats', src: 'https://lofi-beats.stream.laut.fm/lofi-beats' },
        { genre: 'piano', id: '2c6fcb10-d03b-4af3-9081-b284bf6594e0', name: 'MPR Classical Piano', src: 'https://holiday.stream.publicradio.org/peacefulpiano.mp3' },
        { genre: 'piano', id: '0c4bd0db-ed2c-4c01-ad5b-c50118180831', name: 'Whisperings: Solo Piano', src: 'https://pianosolo.streamguys1.com/live' },
        { genre: 'piano', id: 'a9d9e283-3af7-4953-acd4-5c86c9bef378', name: 'Piano Dreams', src: 'https://stream.laut.fm/piano-dreams' },
        { genre: 'piano', id: '323a5037-2173-438c-9e0b-221f1ad87356', name: 'Jazz Piano', src: 'https://jzr-piano.ice.infomaniak.ch/jzr-piano.mp3' }
    ];
    const byId = new Map(stations.map(station => [station.id, station]));
    const status = get('status'), list = get('list');
    let saved;
    try { saved = JSON.parse(localStorage.getItem('music-radio')); } catch {}
    let genre = Object.hasOwn(genres, saved?.genre) ? saved.genre : 'all';
    const favorites = new Set((Array.isArray(saved?.favorites) ? saved.favorites : []).filter(id => byId.has(id)));
    const history = [];
    let current, session, refreshed = false;
    const offline = new Set();

    function save() {
        try {
            localStorage.setItem('music-radio', JSON.stringify({ genre, favorites: [...favorites] }));
        } catch {}
    }

    // 只读取收录频道的在线状态。目录不可用时仍可播放，不执行远程返回的链接。
    async function refreshDirectory() {
        if (refreshed || !window.fetch) return;
        refreshed = true;
        const ids = [...byId.keys()].join(',');
        for (const server of ['de1', 'fi1']) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            try {
                const response = await fetch('https://' + server + '.api.radio-browser.info/json/stations/byuuid?uuids=' + ids,
                    { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                if (!response.ok) continue;
                for (const row of await response.json()) {
                    if (row.lastcheckok === 0 && byId.has(row.stationuuid)) offline.add(row.stationuuid);
                }
                return;
            } catch {} finally { clearTimeout(timer); }
        }
        refreshed = false;
    }

    function draw(exclude) {
        const pool = stations.filter(s => (genre === 'all' || genre === s.genre) && !exclude.has(s.id));
        const healthy = pool.filter(s => !offline.has(s.id));
        const candidates = healthy.length ? healthy : pool;
        return candidates[Math.floor(Math.random() * candidates.length)];
    }

    function updateFavorite() {
        const active = !!current && favorites.has(current.id);
        get('mode').disabled = !current;
        get('mode').setAttribute('aria-pressed', String(active));
        label('mode', active ? '取消收藏电台' : '收藏电台', 'heart');
        get('mode').querySelector('i').className = (active ? 'fa-solid' : 'fa-regular') + ' fa-heart';
        list.replaceChildren();
        if (!favorites.size) {
            const hint = list.appendChild(document.createElement('li'));
            hint.className = 'music-list-empty';
            hint.textContent = '点亮爱心，收藏喜欢的电台';
        }
        for (const id of favorites) {
            const station = byId.get(id);
            const item = list.appendChild(document.createElement('li'));
            const button = item.appendChild(document.createElement('button'));
            button.type = 'button';
            button.textContent = station.name + ' · ' + genres[station.genre];
            button.classList.toggle('is-current', station === current);
            button.addEventListener('click', () => {
                showList(false);
                choose(station.genre);
                start(station);
            });
        }
    }

    function render() {
        for (const button of get('genres').children) {
            button.setAttribute('aria-pressed', String(genre === button.value));
        }
        const title = current?.name || genres[genre];
        get('title').textContent = get('title').title = title;
        get('artist').textContent = current ? genres[current.genre] + ' · 网络电台' : '随心听 FM · 网络电台';
        get('prev').disabled = history.length === 0;
        label('play', session ? '停止直播' : '播放电台', session ? 'stop' : 'play');
        updateFavorite();
    }

    function stop(message = '直播已停止') {
        session?.abort();
        session = null;
        if (audio.hasAttribute('src')) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        }
        root.classList.remove('is-playing');
        status.textContent = message;
        label('play', '播放电台', 'play');
    }

    function start(station, tried = new Set()) {
        stop('');
        refreshDirectory();
        current = station;
        tried.add(station.id);
        session = new AbortController();
        const { signal } = session;
        status.textContent = tried.size > 1 ? '正在尝试其他电台…' : '正在连接电台…';
        render();
        let timeout, started = false;
        function fail(error) {
            if (signal.aborted) return;
            if (error?.name === 'NotAllowedError') {
                stop('浏览器暂停了播放，请再点一次播放');
                return;
            }
            offline.add(station.id);
            const next = tried.size < 3 && draw(tried);
            if (next) start(next, tried);
            else stop('暂时连不上，点播放重试或换个风格');
        }
        function armTimeout() {
            clearTimeout(timeout);
            timeout = setTimeout(fail, 9000);
        }
        signal.addEventListener('abort', () => clearTimeout(timeout), { once: true });
        audio.addEventListener('playing', () => {
            started = true;
            clearTimeout(timeout);
            offline.delete(station.id);
            root.classList.add('is-playing');
            status.textContent = '正在直播 · 换台听听其他频道';
        }, { signal });
        audio.addEventListener('waiting', () => {
            status.textContent = '正在缓冲…';
            armTimeout();
        }, { signal });
        // 首次连接的错误交由 playSource 处理，避免原生回退和自动换台同时触发。
        audio.addEventListener('error', e => { if (started) fail(e); }, { signal });
        audio.addEventListener('ended', fail, { signal });
        audio.addEventListener('pause', () => {
            if (audio.paused && !audio.ended && !audio.error) stop();
        }, { signal });
        armTimeout();
        playSource(station.src, signal).catch(fail);
    }

    function remember() {
        if (!current || history.at(-1) === current) return;
        history.push(current);
        if (history.length > 30) history.shift();
    }

    function choose(key) {
        remember();
        genre = key;
        current = null;
        save();
    }

    for (const [key, name] of Object.entries(genres)) {
        const button = get('genres').appendChild(document.createElement('button'));
        button.type = 'button';
        button.value = key;
        button.textContent = name;
        button.addEventListener('click', () => {
            if (key === genre) return;
            const previous = current;
            choose(key);
            if (session) start(draw(new Set([previous.id])));
            else {
                status.textContent = '点击播放，随机收听一个电台';
                render();
            }
        });
    }

    return function mountRadio(signal) {
        status.textContent = current ? '点击播放，重新连接电台' : '点击播放，随机收听一个电台';
        label('prev', '上一个电台', 'backward-step');
        label('next', '随机换台', 'forward-step');
        list.setAttribute('aria-label', '收藏的电台');
        render();
        get('play').addEventListener('click', () => {
            if (session) stop();
            else start(current || draw(new Set()));
        }, { signal });
        get('next').addEventListener('click', () => {
            remember();
            start(draw(new Set([current?.id])));
        }, { signal });
        get('prev').addEventListener('click', () => {
            const station = history.pop();
            if (!station) return;
            if (genre !== 'all') genre = station.genre;
            save();
            start(station);
        }, { signal });
        get('mode').addEventListener('click', () => {
            if (!current) return;
            if (favorites.has(current.id)) favorites.delete(current.id);
            else favorites.add(current.id);
            save();
            updateFavorite();
        }, { signal });
        signal.addEventListener('abort', () => stop(''), { once: true });
    };
}
