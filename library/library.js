// bbops live library: what a page does besides being read.
//  - The picture of a page comes to life when it is in view: the runtime runs its graph in the figure (mount({ into })).
//    On a phone, or when the page asks for less motion, it waits for a press on Play.
//  - The search box searches the whole library in the browser, with the search of the studio (catalogue.js: search()).

// A picture with data-gone that is not there goes (no handler stands in the markup): one that failed before this ran,
// and every later one.
for (const i of document.querySelectorAll('img[data-gone]')) if (i.complete && !i.naturalWidth) i.remove();
addEventListener('error', (e) => { if (e.target?.tagName === 'IMG' && e.target.hasAttribute('data-gone')) e.target.remove(); }, true);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(pointer: coarse)').matches;

// ---- the live picture
const fig = document.querySelector('.live[data-graph]');
if (fig) {
  let started = false, early = null;
  // Building a big graph takes a few seconds, and until then the picture is a still one: the badge says which it is.
  const state = document.createElement('span'); state.className = 'state'; state.textContent = 'waking up'; fig.append(state);
  fig.addEventListener('pointerdown', (e) => { if (!fig.classList.contains('running') && !e.target.closest('a, button')) { early = [e.clientX, e.clientY]; state.textContent = 'one moment'; } });
  const start = async () => {
    if (started) return; started = true;
    try {
      const job = await (await fetch(fig.dataset.graph)).json();
      if (job.comps) return; // (a project of several comps opens in the studio; here its picture stays)
      const stage = document.createElement('div'); stage.className = 'stage'; fig.prepend(stage);
      const { mount } = await import('/runtime/src/index.js');
      await mount({ into: stage, graph: job.graph, style: job.look, quality: 'auto' });
      fig.classList.add('running'); state.textContent = 'live';
      // A press on the still picture, while the graph was still being built, is given to it now: it was meant for it.
      if (early) setTimeout(() => { for (const t of ['pointermove', 'pointerdown', 'pointerup']) window.dispatchEvent(new PointerEvent(t, { clientX: early[0], clientY: early[1], pointerType: 'mouse', bubbles: true })); early = null; }, 300);
    } catch (e) { console.warn('bbops live: this picture stays still', e); state.remove(); if (!fig.querySelector('img')) fig.classList.add('none'); fig.querySelector('.stage')?.remove(); }
  };
  if (reduced || phone) {
    const play = document.createElement('button'); play.type = 'button'; play.className = 'play'; play.textContent = 'Play';
    state.textContent = 'still'; play.onclick = () => { play.remove(); state.textContent = 'waking up'; start(); };
    fig.append(play);
  } else {
    const seen = new IntersectionObserver((list) => { if (list.some((x) => x.isIntersecting)) { seen.disconnect(); start(); } }, { rootMargin: '100px' });
    seen.observe(fig);
  }
}

// ---- the search
const form = document.querySelector('.find'), box = form?.querySelector('input'), hits = form?.querySelector('.hits');
if (form && !document.querySelector('.overview')) { // (on the overview the same box filters the page itself, below)
  let ready = null, pick = -1;
  const load = () => (ready ||= Promise.all([fetch('search.json').then((r) => r.json()), import('/runtime/src/graph/catalogue.js')]));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const kind = { node: 'node', choice: 'kind', preset: 'preset', recipe: 'recipe', example: 'example', background: 'background' };
  const show = async () => {
    const q = box.value.trim();
    if (!q) { hits.hidden = true; return; }
    const [{ entries, library }, { search }] = await load();
    if (box.value.trim() !== q) return;
    const got = search(entries, library, q).slice(0, 12);
    pick = -1;
    hits.innerHTML = got.length ? got.map(({ entry: e, why }) => `<a href="${esc(e.href)}"><b>${esc(e.title)}</b><small>${esc(kind[e.kind] || e.kind)}${why ? ` · ${esc(why)}` : ''}</small></a>`).join('') : '<p class="small" style="margin:8px 10px">Nothing for that. Try other words, in English.</p>';
    hits.hidden = false;
  };
  box.addEventListener('focus', load, { once: true });
  box.addEventListener('input', show);
  box.addEventListener('keydown', (e) => {
    const links = [...hits.querySelectorAll('a')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick = Math.max(0, Math.min(links.length - 1, pick + (e.key === 'ArrowDown' ? 1 : -1))); links.forEach((a, i) => a.classList.toggle('on', i === pick)); links[pick]?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Escape') { hits.hidden = true; box.blur(); }
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); const links = [...hits.querySelectorAll('a')]; const a = links[Math.max(0, pick)]; if (a) location.href = a.href; });
  document.addEventListener('pointerdown', (e) => { if (!form.contains(e.target)) hits.hidden = true; });
  // A search in the address (index.html?q=…), as a search engine or a link may give it.
  const q = new URLSearchParams(location.search).get('q');
  if (q && !document.querySelector('.overview')) { box.value = q; show(); }
}

// ---- the overview (index.html): the search filters the page itself, as you type, in the order the studio would answer
const ask = document.querySelector('.overview') && document.querySelector('.bar .find');
if (ask) {
  const box = ask.querySelector('input'), found = document.querySelector('.found'), shelves = document.querySelector('.shelves');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const kind = { node: 'node', choice: 'kind', preset: 'preset', recipe: 'recipe', example: 'demo', background: 'background' };
  let ready = null, turn = 0;
  const load = () => (ready ||= Promise.all([fetch('search.json').then((r) => r.json()), import('/runtime/src/graph/catalogue.js')]));
  const icon = (e) => document.querySelector(`.tile[data-id="${CSS.escape(e.type === 'example' || e.type === 'recipe' ? e.id : e.type)}"] .pic i`)?.innerHTML || '';
  const show = async () => {
    const q = box.value.trim(), mine = ++turn;
    history.replaceState(null, '', q ? `?q=${encodeURIComponent(q)}` : location.pathname);
    if (!q) { found.hidden = true; shelves.hidden = false; return; }
    const [{ entries, library }, { search, wordsOf, STOP }] = await load();
    if (mine !== turn) return;
    // The whole sentence first; then what each of its words finds, so a long question still shows enough to choose from.
    const got = search(entries, library, q), seen = new Set(got.map((h) => h.entry.id));
    for (const w of wordsOf(q).filter((w) => w.length > 2 && !STOP.has(w))) for (const h of search(entries, library, w)) if (got.length < 36 && !seen.has(h.entry.id)) { seen.add(h.entry.id); got.push({ entry: h.entry, why: '' }); }
    got.length = Math.min(got.length, 36);
    // The best three first, big: what has most of the words of the question in its own name and line; the rest below, as a list.
    const asked = wordsOf(q).filter((w) => w.length > 1 && !STOP.has(w));
    const fit = ({ entry: e }) => { const own = wordsOf(`${e.title} ${e.short || ''} ${e.line || ''} ${(e.also || []).join(' ')}`); return asked.length ? asked.filter((w) => own.some((h) => h.startsWith(w) || w.startsWith(h) && h.length > 3)).length / asked.length : 1; };
    const scored = got.map((h, i) => ({ h, i, f: fit(h) })), top = Math.max(0, ...scored.map((x) => x.f));
    const best = scored.filter((x) => x.f >= Math.max(0.5, top - 0.2)).sort((a, b) => b.f - a.f || a.i - b.i).slice(0, 3).map((x) => x.h);
    const rest = got.filter((h) => !best.includes(h)), first = best.length ? best : got.slice(0, 3), others = best.length ? rest : got.slice(3);
    found.querySelector('h2').textContent = got.length ? `Best for “${q}”` : `Nothing for “${q}” yet: try other words, or one thing at a time`;
    found.querySelector('ul.best').innerHTML = first.map(({ entry: e, why }) => `<li class="tile" style="--c:${e.c || '#939AA7'}"><a href="${esc(e.href)}" title="${esc(e.title)}"><span class="pic"><i>${icon(e)}</i><img src="pics/${esc(e.pic)}.webp" alt="" loading="lazy" data-gone></span><b>${esc(e.short || e.title)}</b><small><em>${esc(kind[e.kind] || e.kind)}</em>${esc(why ? ` · ${why}` : e.line ? ` · ${e.line}` : '')}</small></a></li>`).join('');
    found.querySelector('h3.more').hidden = !others.length; found.querySelector('h3.more').textContent = `${others.length} more`;
    found.querySelector('ul.more').innerHTML = others.map(({ entry: e, why }) => `<li><a href="${esc(e.href)}"><b>${esc(e.short || e.title)}</b></a> <small>${esc(kind[e.kind] || e.kind)}</small><span>${esc(why || e.line || '')}</span></li>`).join('');
    found.hidden = false; shelves.hidden = true;
    if (found.getBoundingClientRect().top < 0) found.scrollIntoView();
  };
  box.addEventListener('focus', load, { once: true });
  box.addEventListener('input', show);
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { box.value = ''; show(); } });
  ask.addEventListener('submit', (e) => { e.preventDefault(); const a = found.querySelector('a'); if (a && !found.hidden) location.href = a.href; });
  const q = new URLSearchParams(location.search).get('q');
  if (q) { box.value = q; show(); }
}

// ---- a graph: the node under the pointer and its wires stand out
for (const fig of document.querySelectorAll('figure.graph')) {
  const paths = [...fig.querySelectorAll('.wires path')];
  for (const n of fig.querySelectorAll('.gn')) {
    n.addEventListener('pointerenter', () => {
      const id = n.dataset.id, near = new Set([id]);
      for (const p of paths) { const on = p.dataset.a === id || p.dataset.b === id; p.classList.toggle('on', on); if (on) { near.add(p.dataset.a); near.add(p.dataset.b); } }
      for (const m of fig.querySelectorAll('.gn')) m.classList.toggle('on', near.has(m.dataset.id));
      fig.classList.add('lit');
    });
    n.addEventListener('pointerleave', () => fig.classList.remove('lit'));
  }
}

// ---- a tile comes to life under the pointer: its graph runs in the picture (one at a time, as the runtime runs one)
if (!reduced && !phone) {
  let on = null, timer = 0, api = null, turn = 0;
  const leave = () => { clearTimeout(timer); turn++; api?.destroy?.(); api = null; on?.classList.remove('alive'); on?.querySelector('.pic .stage')?.remove(); on = null; };
  document.addEventListener('pointerover', (ev) => {
    const tile = ev.target.closest?.('.tile[data-graph], .card[data-graph]');
    if (tile === on) return;
    leave();
    if (!tile) return;
    on = tile; const mine = turn;
    timer = setTimeout(async () => {
      try {
        const job = await (await fetch(tile.dataset.graph)).json();
        if (mine !== turn) return;
        const stage = document.createElement('div'); stage.className = 'stage'; tile.querySelector('.pic').append(stage);
        const { mount } = await import('/runtime/src/index.js');
        const got = await mount({ into: stage, graph: job.graph, style: job.look, quality: 'low', stale: () => mine !== turn });
        if (mine !== turn) { if (got !== api) got?.destroy?.(); return; }
        api = got; tile.classList.add('alive');
      } catch { /* it stays a picture */ }
    }, 280);
  });
}

// ---- motifs: a small drawing per topic, in ink and lime on the light window, that says what the topic is about
const MOTIF = (() => {
  const K = '#08090b', L = '#ddff75', V = '#b9a3ff', O = '#ff5c33', B = '#5cc8ff';
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const noise = (x, y, t) => Math.sin(x * 1.7 + t) * 0.5 + Math.sin(y * 2.3 - t * 0.7 + x) * 0.3 + Math.sin((x + y) * 3.1 + t * 1.3) * 0.2;
  const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  return {
    text: (g, t, w, h) => { g.font = '800 64px Anybody, sans-serif'; g.textBaseline = 'middle'; [...'Aa'].forEach((c, i) => { g.fillStyle = i ? K : O; g.fillText(c, 70 + i * 70, h / 2 + Math.sin(t * 2 + i) * 14); }); },
    layout: (g, t, w, h) => { const f = (Math.sin(t) + 1) / 2; g.strokeStyle = K; g.lineWidth = 2; g.strokeRect(20, 20, 120 + 140 * f, 60); g.fillStyle = L; g.fillRect(20, 96, 260 - 140 * f, 64); g.strokeRect(20, 96, 260 - 140 * f, 64); g.strokeRect(160 + 140 * f - 20, 20, 140 - 140 * f, 60); },
    noise: (g, t, w, h) => { for (let y = 0; y < h; y += 5) for (let x = 0; x < w; x += 5) { const v = (noise(x / 70, y / 70, t * 0.6) + 1) / 2; g.fillStyle = `rgba(8, 9, 11, ${(v * v).toFixed(2)})`; g.fillRect(x, y, 5, 5); if (Math.abs(v - 0.62) < 0.025) { g.fillStyle = O; g.fillRect(x, y, 5, 5); } } },
    patterns: (g, t, w, h) => { for (let j = 0; j < 6; j++) for (let i = 0; i < 10; i++) { g.save(); g.translate(15 + i * 30, 15 + j * 30); g.rotate(((i + j) % 2 ? 1 : -1) * t * 0.6); g.fillStyle = (i + j) % 2 ? K : L; g.fillRect(-11, -11, 22, 22); g.restore(); } },
    motion: (g, t, w, h) => { g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, h / 2 + Math.sin(x / 30 - t * 2) * 40); g.stroke(); const x = (t * 60) % w; disc(g, x, h / 2 + Math.sin(x / 30 - t * 2) * 40, 9, O); },
    particles: (g, t, w, h) => { for (let i = 0; i < 90; i++) { const x = (rnd(i) * w + t * 20 * (0.5 + rnd(i + 9))) % w, y = (rnd(i + 3) * h + Math.sin(t + i) * 8 + h) % h; disc(g, x, y, 1.5 + rnd(i + 5) * 3, i % 7 ? K : O); } },
    'water-and-smoke': (g, t, w, h) => { for (let i = 0; i < 26; i++) { const k = (t * 0.25 + rnd(i)) % 1; g.globalAlpha = (1 - k) * 0.35; disc(g, w / 2 + Math.sin(t + i * 1.7) * 30 * k + (rnd(i + 2) - 0.5) * 50 * k, h - k * h * 1.1, 10 + k * 40, i % 3 ? V : B); } g.globalAlpha = 1; },
    dynamics: (g, t, w, h) => { const T = t % 6; g.fillStyle = K; g.fillRect(0, h - 10, w, 10); for (let i = 0; i < 6; i++) { const start = i * 0.5, s = Math.max(0, T - start), floor = h - 10 - 24 - Math.floor(i / 3) * 26; let y = 10 + 300 * s * s; if (y > floor) { const b = Math.max(0, 1 - (s - Math.sqrt((floor - 10) / 300)) * 3); y = floor - Math.abs(Math.sin((s - Math.sqrt((floor - 10) / 300)) * 9)) * 20 * b; } g.save(); g.translate(60 + (i % 3) * 70 + (i > 2 ? 35 : 0), y + 12); g.rotate(y < floor - 1 ? s * 2 : 0); g.fillStyle = i % 2 ? L : O; g.fillRect(-28, -12, 56, 24); g.strokeStyle = K; g.lineWidth = 2; g.strokeRect(-28, -12, 56, 24); g.restore(); } },
    cloth: (g, t, w, h) => { g.strokeStyle = K; g.lineWidth = 1.2; const p = (i, j) => [30 + i * 24 + Math.sin(t * 2 + j * 0.6) * j * 1.5, 16 + j * 14 + Math.sin(t * 1.5 + i * 0.5) * j * 0.9]; for (let j = 0; j < 11; j++) { g.beginPath(); for (let i = 0; i < 11; i++) g.lineTo(...p(i, j)); g.stroke(); } for (let i = 0; i < 11; i++) { g.beginPath(); for (let j = 0; j < 11; j++) g.lineTo(...p(i, j)); g.stroke(); } },
    'hair-and-lines': (g, t, w, h) => { g.lineWidth = 2; for (let i = 0; i < 30; i++) { g.strokeStyle = i % 5 ? K : O; g.beginPath(); const x0 = 20 + i * 9; g.moveTo(x0, 10); for (let k = 1; k <= 10; k++) g.lineTo(x0 + Math.sin(t * 1.6 + i * 0.3 + k * 0.25) * k * 2.2, 10 + k * 15); g.stroke(); } },
    '3d': (g, t, w, h) => { const V3 = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))), c = Math.cos(t), s = Math.sin(t), q = V3.map(([x, y, z]) => { const X = x * c - z * s, Z = x * s + z * c, Y = y * Math.cos(0.5) - Z * Math.sin(0.5); return [w / 2 + X * 48, h / 2 + Y * 48]; }); g.strokeStyle = K; g.lineWidth = 2; for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) if ([0, 1, 2].filter((k) => V3[a][k] !== V3[b][k]).length === 1) { g.beginPath(); g.moveTo(...q[a]); g.lineTo(...q[b]); g.stroke(); } q.forEach((p) => disc(g, ...p, 4, O)); },
    light: (g, t, w, h) => { const lx = w / 2 + Math.cos(t) * 110, ly = 24; const gr = g.createRadialGradient(lx, ly, 4, lx, ly, 220); gr.addColorStop(0, '#fff6d6'); gr.addColorStop(1, '#e8dde6'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const dx = (w / 2 - lx) * 0.5; g.fillStyle = 'rgba(8,9,11,.22)'; g.beginPath(); g.ellipse(w / 2 + dx, h - 22, 40, 10, 0, 0, 7); g.fill(); disc(g, w / 2, h - 66, 34, V); disc(g, lx, ly, 8, '#ffb347'); },
    'film-and-camera': (g, t, w, h) => { g.fillStyle = K; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = '#ece2eb'; g.fillRect(((i * 36 - t * 40) % (w + 36) + w + 36) % (w + 36) - 30, 6, 20, 12); g.fillRect(((i * 36 - t * 40) % (w + 36) + w + 36) % (w + 36) - 30, h - 18, 20, 12); } const x = w / 2 + Math.sin(t) * 80, y = h / 2 + Math.cos(t * 1.3) * 20; disc(g, x, y, 16, V); g.strokeStyle = L; g.lineWidth = 2; g.strokeRect(x - 26, y - 26, 52, 52); },
    'charts-and-icons': (g, t, w, h) => { for (let i = 0; i < 7; i++) { const v = 0.3 + 0.6 * (Math.sin(t * 1.2 + i * 0.9) + 1) / 2; g.fillStyle = i === 4 ? O : K; g.fillRect(24 + i * 38, h - 16 - v * (h - 40), 26, v * (h - 40)); } g.fillStyle = K; g.fillRect(16, h - 14, w - 32, 2); },
    stylize: (g, t, w, h) => { for (let y = 8; y < h; y += 14) for (let x = 8; x < w; x += 14) { const v = (Math.sin(Math.hypot(x - w / 2, y - h / 2) / 18 - t * 2) + 1) / 2; disc(g, x, y, 1 + v * 6, K); } },
    recipes: (g, t, w, h) => { const P = [[40, 60], [150, 40], [150, 120], [260, 80]]; g.lineWidth = 3; [[0, 1, B], [0, 2, '#f0d24f'], [1, 3, '#f08ad2'], [2, 3, '#f08ad2']].forEach(([a, b, c]) => { g.strokeStyle = c; g.beginPath(); g.moveTo(P[a][0] + 24, P[a][1]); g.bezierCurveTo(P[a][0] + 70, P[a][1], P[b][0] - 46, P[b][1], P[b][0] - 24, P[b][1]); g.stroke(); const k = (t * 0.6 + a * 0.3) % 1; disc(g, P[a][0] + 24 + (P[b][0] - P[a][0] - 48) * k, P[a][1] + (P[b][1] - P[a][1]) * k * k * (3 - 2 * k), 4, K); }); P.forEach(([x, y], i) => { g.fillStyle = '#fbf8fa'; g.strokeStyle = K; g.lineWidth = 1.5; g.fillRect(x - 24, y - 13, 48, 26); g.strokeRect(x - 24, y - 13, 48, 26); g.fillStyle = ['#85C4A8', '#BD91D2', '#E1BD91', K][i]; g.fillRect(x - 24, y - 13, 4, 26); }); },
    interaction: (g, t, w, h, m) => { const x = m ? m[0] : w / 2 + Math.cos(t) * 90, y = m ? m[1] : h / 2 + Math.sin(t * 2) * 40; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, px = w / 2 + Math.cos(a) * 60, py = h / 2 + Math.sin(a) * 50, d = Math.hypot(px - x, py - y), k = Math.max(0, 1 - d / 90); disc(g, px + (px - x) * k * 0.5, py + (py - y) * k * 0.5, 3 + k * 3, k > 0.3 ? O : K); } disc(g, x, y, 6, L); },
  };
})();
for (const c of document.querySelectorAll('canvas.motif')) {
  const draw = MOTIF[c.dataset.motif]; if (!draw) { c.remove(); continue; }
  const g = c.getContext('2d'), w = c.width, h = c.height; let seen = false, mouse = null;
  c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); mouse = [(e.clientX - r.left) / r.width * w, (e.clientY - r.top) / r.height * h]; });
  c.addEventListener('pointerleave', () => { mouse = null; });
  const frame = (ms) => { g.clearRect(0, 0, w, h); g.save(); draw(g, ms / 1000, w, h, mouse); g.restore(); };
  if (reduced) { frame(2000); continue; }
  new IntersectionObserver((l) => { seen = l.some((x) => x.isIntersecting); }).observe(c);
  const loop = (ms) => { if (seen) frame(ms); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

// ---- the mark: its letters fall and land when the pointer comes near, as the blocks on Dynamics do (a nod to the home)
const mark = document.querySelector('.bar .mark');
if (mark && !reduced && !phone) {
  mark.setAttribute('aria-label', mark.textContent);
  mark.innerHTML = [...mark.textContent].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${c}</span>`).join('');
  mark.addEventListener('pointerenter', () => { mark.classList.remove('drop'); void mark.offsetWidth; mark.classList.add('drop'); });
}

// ---- on Nodes: the family you are reading is marked in the side bar, so you always know where you are
const subs = [...document.querySelectorAll('.topics .sub')];
if (subs.length) {
  const mark = () => {
    let here = null;
    for (const a of subs) { const s = document.getElementById(a.hash.slice(1)); if (s && s.getBoundingClientRect().top < 160) here = a; }
    for (const a of subs) a.classList.toggle('here', a === here);
  };
  addEventListener('scroll', mark, { passive: true }); mark();
}
