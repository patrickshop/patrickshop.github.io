'use strict';
// Game Pass catalog: search + "coming soon" / "leaving soon" shelves.
// Data comes from data/gamepass.json, made by tools/update-gamepass.py.
(() => {
  const section = document.getElementById('catalog');
  if (!section) return;
  const input = document.getElementById('game-search');
  const results = document.getElementById('search-results');
  const status = document.getElementById('search-status');
  const LIMIT = 8;
  let data = null, loading = null, index = [];

  const normalize = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[™®©]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9а-яё]+/g, ' ').trim();
  const slug = s => normalize(s).replace(/\s+/g, '-') || 'game';
  const storeUrl = (id, title) => 'https://www.xbox.com/en-US/games/store/' + slug(title) + '/' + id;
  const searchUrl = q => 'https://www.xbox.com/en-US/search?q=' + encodeURIComponent(q);
  const poster = (url, w) => url ? url + '?q=85&w=' + w + '&h=' + Math.round(w * 1.5) : '';

  function load() {
    if (!loading) {
      loading = fetch('data/gamepass.json', {cache: 'no-cache'})
        .then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); })
        .then(json => {
          data = json;
          const consoleSet = new Set(json.console), pcSet = new Set(json.pc);
          index = [...new Set([...json.console, ...json.pc])].map(id => {
            const [title, img, category] = json.games[id];
            return {id, title, img, category, key: normalize(title), xbox: consoleSet.has(id), pc: pcSet.has(id)};
          });
          renderShelves();
          const updated = new Date(json.updated + 'T12:00:00');
          document.getElementById('catalog-date').textContent = 'Данные каталога Xbox (США) от ' +
            updated.toLocaleDateString('ru-RU', {day: 'numeric', month: 'long', year: 'numeric'}).replace(/\s*г\.$/, '') +
            '. Набор игр в других регионах может немного отличаться.';
          if (input.value.trim()) search();
        })
        .catch(() => {
          status.replaceChildren('Не удалось загрузить каталог. ', link(searchUrl(input.value.trim()), 'Проверь игру на xbox.com'));
          section.classList.add('catalog-failed');
        });
    }
    return loading;
  }

  function link(href, text) {
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text;
    return a;
  }

  function card(game, {width, meta}) {
    const li = document.createElement('li');
    const a = link(storeUrl(game.id, game.title), '');
    const img = document.createElement('img');
    img.src = poster(game.img, width); img.alt = ''; img.loading = 'lazy';
    img.width = width; img.height = Math.round(width * 1.5);
    const text = document.createElement('span');
    const name = document.createElement('b'); name.textContent = game.title;
    text.append(name);
    if (meta) { const m = document.createElement('span'); m.textContent = meta; text.append(m); }
    a.append(img, text);
    li.append(a);
    return li;
  }

  const platforms = g => [g.xbox && 'Xbox', g.pc && 'ПК'].filter(Boolean).join(' и ');

  function search() {
    const raw = input.value.trim();
    const q = normalize(raw);
    section.classList.toggle('searching', !!q);
    if (!q) { results.replaceChildren(); status.textContent = ''; return; }
    if (!data) { status.textContent = 'Загружаем каталог…'; load(); return; }
    const words = q.split(' ');
    const found = index.filter(g => words.every(w => g.key.includes(w)))
      .sort((a, b) => (b.key.startsWith(q) - a.key.startsWith(q)) || a.key.length - b.key.length);
    results.replaceChildren(...found.slice(0, LIMIT).map(g =>
      card(g, {width: 120, meta: platforms(g) + (g.category ? ' · ' + g.category : '')})));
    if (found.length) {
      status.textContent = found.length > LIMIT
        ? 'Есть в Game Pass. Показаны первые ' + LIMIT + ' из ' + found.length + ' — уточни название.'
        : 'Есть в Game Pass: ' + found.length + ' ' + (found.length === 1 ? 'игра' : found.length < 5 ? 'игры' : 'игр') + '.';
    } else {
      const hint = /[а-яё]/i.test(raw) ? ' Названия в каталоге на английском — попробуй так.' : ' Проверь написание.';
      status.replaceChildren('Не нашли «' + raw + '» в каталоге Game Pass.' + hint + ' ', link(searchUrl(raw), 'Поискать в магазине Xbox'));
    }
  }

  function renderShelves() {
    const today = new Date().toISOString().slice(0, 10);
    const fmt = iso => new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', {day: 'numeric', month: 'long'});
    const shelf = (id, ids, meta) => {
      const list = document.getElementById(id);
      const games = ids.map(gid => ({id: gid, title: data.games[gid][0], img: data.games[gid][1], release: data.games[gid][3]}));
      list.replaceChildren(...games.map(g => card(g, {width: 160, meta: meta(g)})));
      list.closest('div').hidden = !games.length;
    };
    // Show a date only for future releases; Microsoft uses 9998-12-30 for "date not announced".
    shelf('coming', data.coming, g => g.release > today && g.release < '9000' ? 'Выход ' + fmt(g.release) : '');
    shelf('leaving', data.leaving, () => '');
  }

  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 120); });
  input.addEventListener('focus', load, {once: true});
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { input.value = ''; search(); } });

  // Load the shelves a little before the section scrolls into view.
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); near.disconnect(); } }, {rootMargin: '600px'});
    near.observe(section);
  } else load();
})();
