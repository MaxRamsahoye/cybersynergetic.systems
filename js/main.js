(() => {
  const root = document.documentElement, body = document.body;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const save = (k, v) => { try { localStorage.setItem('cs-' + k, v); } catch {} };
  const wide = matchMedia('(min-width:992px)');

  const note = $('#note');

  // loading screen: the name decodes while fonts and cover load, then the screen breaks into pixels
  const loader = $('#loader');
  if ('loading' in root.dataset) {
    try { sessionStorage.setItem('cs-loaded', '1'); } catch {}
    const word = 'cybersynergetic', noise = '01<>/\\[]{}#%&*+=?', label = $('#loader b');
    const canvas = $('#loader canvas'), ctx = canvas.getContext('2d');
    const css = getComputedStyle(root), bg = `rgb(${css.getPropertyValue('--bg')})`, accent = `rgb(${css.getPropertyValue('--rgb')})`;
    const cell = Math.max(16, Math.round(innerWidth / 60));
    const cols = canvas.width = Math.ceil(innerWidth / cell), rows = canvas.height = Math.ceil(innerHeight / cell);
    canvas.style.cssText = `width:${cols * cell}px;height:${rows * cell}px`;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cols, rows);
    loader.classList.add('ready');
    const cover = new Image(); cover.src = 'img/cover.png';
    let loaded = false, skip = false, out = 0;
    Promise.all([document.fonts.ready, cover.decode().catch(() => {})]).then(() => { loaded = true; });
    const end = () => { delete root.dataset.loading; loader.remove(); removeEventListener('keydown', hurry); };
    const hurry = () => { skip = true; };
    loader.onclick = hurry; addEventListener('keydown', hurry);
    // each pixel gets a moment to go: random, but spreading from the centre
    const cells = Array.from({ length: cols * rows }, (_, i) => {
      const x = i % cols, y = i / cols | 0;
      return { x, y, t: Math.random() * 300 + 300 * Math.hypot(x / cols - .5, y / rows - .5) };
    });
    const t0 = performance.now();
    const frame = now => {
      if (!out) {
        // hold at 90% until everything has arrived, for 3 seconds at most
        const t = now - t0, p = Math.min(1, t / 1100, loaded || t > 3000 ? 1 : .9), fixed = Math.floor(p * word.length);
        label.textContent = word.slice(0, fixed) + (fixed < word.length ? noise[Math.random() * noise.length | 0] : '');
        loader.style.setProperty('--p', Math.round(p * 100) + '%');
        if (p === 1 && t > 1250 || skip) { out = now; loader.classList.add('out'); }
      } else {
        const t = now - out;
        for (const c of cells) {
          if (t > c.t + 90) ctx.clearRect(c.x, c.y, 1, 1);
          else if (t > c.t) { ctx.fillStyle = accent; ctx.fillRect(c.x, c.y, 1, 1); }
        }
        if (t > 620) return end();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } else loader.remove();

  // toolbar
  const themes = ['orange', 'teal', 'yellow', 'blue', 'violet'];
  $('#b-theme').onclick = () => {
    const t = themes[(themes.indexOf(root.dataset.theme) + 1) % themes.length];
    root.dataset.theme = t; save('theme', t);
  };
  const modeBtn = $('#b-mode');
  const setMode = m => { root.dataset.mode = m; modeBtn.setAttribute('aria-pressed', m === 'light'); };
  setMode(root.dataset.mode);
  modeBtn.onclick = () => { setMode(root.dataset.mode === 'light' ? 'dark' : 'light'); save('mode', root.dataset.mode); };
  const size = d => {
    const v = Math.min(20, Math.max(13, parseInt(getComputedStyle(root).getPropertyValue('--size')) + d));
    root.style.setProperty('--size', v + 'px'); save('size', v);
  };
  $('#b-minus').onclick = () => size(-1);
  $('#b-plus').onclick = () => size(1);
  const markBtn = $('#b-mark');
  const syncMark = () => markBtn.setAttribute('aria-pressed', root.dataset.mark !== 'false');
  markBtn.onclick = () => { root.dataset.mark = root.dataset.mark === 'false'; save('mark', root.dataset.mark); syncMark(); };
  syncMark();
  $('#b-mail').onclick = () => { location.href = 'mailto:cybersynergetic@protonmail.com'; };
  const full = $('#b-full');
  if (!document.fullscreenEnabled) full.hidden = true, full.style.display = 'none';
  full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen();

  // panels
  $('#p-left').onclick = () => body.classList.toggle('no-toc');
  $('#p-right').onclick = () => body.classList.toggle('no-time');
  const toc = open => {
    body.classList.toggle('toc-open', open);
    $('#b-toc').textContent = body.classList.contains('toc-open') ? 'Hide Contents' : 'Show Contents';
    reveal();
  };
  $('#b-toc').onclick = () => toc();
  $('#b-close').onclick = () => toc(false);
  $('#contents').addEventListener('click', e => { if (e.target.closest('a')) toc(false); });

  // scroll position → contents rail and timeline
  const nav = $('#contents nav'), now = $('#now');
  const links = new Map($$('#contents a').map(a => [a.hash.slice(1), a]));
  const all = [...links.keys()].map(id => document.getElementById(id)).filter(Boolean);
  let targets = all, current;
  function reveal() {
    if (!current) return;
    const a = links.get(current.id), r = a.getBoundingClientRect(), n = nav.getBoundingClientRect();
    if (r.height && (r.top < n.top || r.bottom > n.bottom)) nav.scrollTop += r.top - n.top - n.height / 3;
  }
  function track() {
    const y = Math.max(innerHeight * .3, 8 * parseFloat(getComputedStyle(root).fontSize));
    let lo = 0, hi = targets.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; targets[m].getBoundingClientRect().top <= y ? lo = m : hi = m - 1; }
    if (targets[lo] === current) return;
    note.hidden = true;
    if (current) { links.get(current.id).classList.remove('on'); links.get(current.id).removeAttribute('aria-current'); }
    current = targets[lo];
    const a = links.get(current.id);
    a.classList.add('on'); a.setAttribute('aria-current', 'true'); reveal();
    const year = current.classList.contains('entry') && current.querySelector('.bar time')?.textContent;
    const slice = year && $(`.axis a[data-year="${year}"]`);
    now.style.display = slice ? 'block' : 'none';
    if (slice) now.style.top = slice.style.top;
  }

  // views: one category at a time, or all in line
  const single = () => root.dataset.view === 'single';
  const views = $$('.view'), tabs = $$('#tabs a'), rail = $$('#contents li');
  rail.forEach(li => {
    li.view = document.getElementById(li.firstElementChild.hash.slice(1)).closest('.view');
  });
  function activate(view) {
    if (!view) return;
    views.forEach(v => v.classList.toggle('active', v === view));
    rail.forEach(li => li.classList.toggle('off', li.view !== view && !li.classList.contains('group') && li !== rail[0]));
    tabs.forEach(t => {
      const on = t.dataset.view === view.dataset.view;
      if (!on) return t.removeAttribute('aria-current');
      t.setAttribute('aria-current', 'true');
      const strip = t.parentElement;
      strip.scrollLeft = t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2;
    });
    targets = single() ? all.filter(el => view.contains(el)) : all;
  }
  $('#tabs').addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.currentTarget.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });
  const linked = hash => document.getElementById(decodeURIComponent(hash.slice(1)) || 'cover');
  // show the right view before the browser scrolls to the link's target
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const el = linked(a.hash);
    if (el) { activate(el.closest('.view')); requestAnimationFrame(track); }
  });
  addEventListener('popstate', () => {
    const el = linked(location.hash), view = el?.closest('.view');
    if (single() && view && !view.classList.contains('active')) { activate(view); el.scrollIntoView(); }
    requestAnimationFrame(track);
  });
  const linearBtn = $('#b-linear');
  const syncView = () => linearBtn.setAttribute('aria-pressed', !single());
  function toggleView() {
    const el = current || all[0], top = el.getBoundingClientRect().top;
    root.dataset.view = single() ? 'linear' : 'single';
    save('view', root.dataset.view);
    activate(el.closest('.view'));
    scrollBy(0, el.getBoundingClientRect().top - top);
    syncView(); track(); reveal();
  }
  linearBtn.onclick = toggleView;
  syncView();
  const start = linked(location.hash) || all[0];
  activate(start.closest('.view'));
  // tab widths change once the font arrives
  document.fonts.ready.then(() => activate($('.view.active')));
  if (location.hash) start.scrollIntoView();

  let queued = false;
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; track(); }); }
  }, { passive: true });
  addEventListener('resize', track);
  track();

  // footnote previews
  const showNote = a => {
    const li = document.getElementById(a.hash.slice(1));
    if (li) { note.innerHTML = `<b>${a.textContent}</b> ${li.innerHTML}`; note.hidden = false; }
  };
  $$('sup a[href^="#fn-"]').forEach(a => {
    a.addEventListener('mouseenter', () => showNote(a));
    a.addEventListener('focus', () => showNote(a));
    a.addEventListener('click', e => { if (!wide.matches) { e.preventDefault(); showNote(a); } });
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#note, sup a')) note.hidden = true; });
  addEventListener('scroll', () => { if (!note.hidden && !note.matches(':hover')) note.hidden = true; }, { passive: true });

  // search: Enter / Shift+Enter step through matches, "/" focuses, Esc clears
  const q = $('#q'), hits = $('#hits'), canPaint = 'highlights' in CSS;
  const nodes = [];
  const walk = document.createTreeWalker($('#main'), NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) if (walk.currentNode.data.trim()) nodes.push([walk.currentNode, walk.currentNode.data.toLowerCase()]);
  const items = $$('#contents li').map(li => {
    const el = document.getElementById(li.firstElementChild.hash.slice(1));
    return [li, el];
  });
  let found = [], at = -1, timer;
  function search() {
    const t = q.value.trim().toLowerCase();
    found = []; at = -1;
    if (canPaint) CSS.highlights.clear();
    const inside = new Set();
    if (t.length > 1) for (const [n, s] of nodes) {
      for (let i = s.indexOf(t); i > -1; i = s.indexOf(t, i + t.length)) {
        const r = new Range(); r.setStart(n, i); r.setEnd(n, i + t.length); found.push(r);
        inside.add(n.parentElement.closest('section, .sub'));
      }
    }
    if (canPaint && found.length) CSS.highlights.set('q', new Highlight(...found));
    items.forEach(([li, el]) => li.classList.toggle('miss', t.length > 1 && !inside.has(el)));
    body.classList.toggle('searching', t.length > 1);
    hits.textContent = t.length > 1 ? String(found.length) : '';
  }
  function step(d) {
    if (!found.length) return;
    at = at < 0 && d < 0 ? found.length - 1 : (at + d + found.length) % found.length;
    const r = found[at];
    if (single()) activate(r.startContainer.parentElement.closest('.view'));
    if (canPaint) { const h = new Highlight(r); h.priority = 1; CSS.highlights.set('q-now', h); }
    scrollTo({ top: scrollY + r.getBoundingClientRect().top - innerHeight * .4 });
    hits.textContent = `${at + 1}/${found.length}`;
  }
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 120); });
  $('#search').addEventListener('submit', e => e.preventDefault());
  q.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); if (at < 0) search(); step(e.shiftKey ? -1 : 1); }
  });
  const closeSearch = () => { q.value = ''; search(); q.blur(); body.classList.remove('finding'); };
  $('#b-find').onclick = () => body.classList.contains('finding') ? closeSearch() : (body.classList.add('finding'), q.focus());
  addEventListener('keydown', e => {
    if (e.key === '/' && e.target !== q) { e.preventDefault(); if (!wide.matches) body.classList.add('finding'); q.focus(); }
    // l: linear view, t: light/dark theme, c: colour
    const press = { l: toggleView, t: () => modeBtn.click(), c: () => $('#b-theme').click() }[e.key.toLowerCase()];
    if (press && e.target !== q && !('loading' in root.dataset) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) press();
    if (e.key === 'Escape') { note.hidden = true; if (body.classList.contains('toc-open')) toc(false); if (e.target === q) closeSearch(); }
  });
})();
