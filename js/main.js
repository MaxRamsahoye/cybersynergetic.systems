(() => {
  const root = document.documentElement, body = document.body;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const save = (k, v) => { try { localStorage.setItem('cs-' + k, v); } catch {} };
  const wide = matchMedia('(min-width:992px)');

  // toolbar
  const themes = ['orange', 'teal', 'yellow', 'blue', 'violet'];
  $('#b-theme').onclick = () => {
    const t = themes[(themes.indexOf(root.dataset.theme) + 1) % themes.length];
    root.dataset.theme = t; save('theme', t);
  };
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
  const targets = [...links.keys()].map(id => document.getElementById(id)).filter(Boolean);
  let current;
  function reveal() {
    if (!current) return;
    const a = links.get(current.id), r = a.getBoundingClientRect(), n = nav.getBoundingClientRect();
    if (r.height && (r.top < n.top || r.bottom > n.bottom)) nav.scrollTop += r.top - n.top - n.height / 3;
  }
  function track() {
    const y = innerHeight * .3;
    let lo = 0, hi = targets.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; targets[m].getBoundingClientRect().top <= y ? lo = m : hi = m - 1; }
    if (targets[lo] === current) return;
    if (current) { links.get(current.id).classList.remove('on'); links.get(current.id).removeAttribute('aria-current'); }
    current = targets[lo];
    const a = links.get(current.id);
    a.classList.add('on'); a.setAttribute('aria-current', 'true'); reveal();
    const year = current.classList.contains('entry') && current.querySelector('.bar time')?.textContent;
    const slice = year && $(`.axis a[data-year="${year}"]`);
    now.style.display = slice ? 'block' : 'none';
    if (slice) now.style.top = slice.style.top;
  }
  let queued = false;
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; track(); }); }
  }, { passive: true });
  addEventListener('resize', track);
  track();

  // footnote previews
  const note = $('#note');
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
    hits.textContent = t.length > 1 ? String(found.length) : '';
  }
  function step(d) {
    if (!found.length) return;
    at = at < 0 && d < 0 ? found.length - 1 : (at + d + found.length) % found.length;
    const r = found[at];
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
    if (e.key === 'Escape') { note.hidden = true; if (body.classList.contains('toc-open')) toc(false); if (e.target === q) closeSearch(); }
  });
})();
