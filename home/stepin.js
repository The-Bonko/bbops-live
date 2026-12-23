// bbops live home: step inside a demo (design "Stap in een demo", choices A to I, 22 Dec 2026).
//
// An open example window has two stages. Rest the pointer on its picture and the demo starts live in it, with a Lens
// under the pointer that shows the field the picture is made of. Click and you step in: the demo grows to the whole
// screen in its own style (graph.style.colours of the example), you take hold of it with the mouse, a thin strip shows
// its graph, and a node of the strip under the pointer is what the Lens shows. Esc or the corner takes you back.
//
// Only examples with a Lens node take part, and never on a phone. One demo runs at a time; leaving it lets go of all of
// it, GPU and all. The home says which window is open and when it closes, and nothing else:
//
//   window.bbStepIn.open(element, key)   the picture of the open window, and the example's key
//   window.bbStepIn.close()
//
// Everything of it is here, so the home as a graph can use the same module.

const ROOT = new URL('..', import.meta.url).href;
const DWELL = 300, LINGER = 1600, GROW = 560, PICK = 260;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const able = () => innerWidth > 700 && matchMedia('(pointer: fine)').matches;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let lib = null;
const load = () => (lib ??= Promise.all([import(ROOT + 'studio/examples.js'), import(ROOT + 'runtime/src/index.js'), import(ROOT + 'runtime/src/graph/nodes.js')])
  .then(([e, r, n]) => ({ EXAMPLES: e.EXAMPLES, mount: r.mount, NODES: n.NODES })));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// the types a Lens can show
const SHOWN = new Set(['color', 'mono', 'vector', 'value']);

const S = { host: null, key: '', ex: null, box: null, layer: null, back: null, ui: null, live: null, t: 0, goal: 0, from: 0, at: 0, timer: 0, raf: 0, off: [], under: null, mounting: null, gen: 0 };
window.bbStepIn = { open, close, get state() { return { key: S.key, ready: !!S.ex, live: !!S.live, inside: S.goal === 1, t: S.t, under: S.under }; } };
// the modules a demo needs, fetched while the page is quiet, so the first rest on a picture does not wait for them
if (able()) (window.requestIdleCallback || setTimeout)(() => load().catch(() => {}), { timeout: 4000 });

const CSS = `
.stepin{position:fixed;z-index:60;overflow:hidden;border-radius:12px;pointer-events:none;contain:strict}
.stepin.in{pointer-events:auto}
.stepin .lay{position:absolute;left:0;top:0;width:100vw;height:100vh;transform-origin:0 0}
.stepback{position:fixed;inset:0;z-index:59;pointer-events:none;opacity:0;background:var(--g)}
.stepui{position:fixed;inset:0;z-index:61;pointer-events:none;color:var(--x);font:14px/1.3 Inter,system-ui,sans-serif;opacity:0;transition:opacity .3s}
.stepui.on{opacity:1}
.stepui .top{position:absolute;left:24px;right:24px;top:18px;display:flex;gap:16px;align-items:baseline}
.stepui h2{margin:0;font:var(--f);font-size:clamp(22px,2.4vw,34px);line-height:1.05;max-width:60vw;background:var(--g);padding:6px 12px;border-radius:10px;margin-left:-12px}
.stepui .top span{flex:1}
.stepui a,.stepui button{pointer-events:auto;color:var(--x);background:none;border:1px solid currentColor;border-radius:999px;padding:6px 13px;font:inherit;cursor:pointer;text-decoration:none}
.stepui a{background:var(--a);color:var(--g);border-color:var(--a)}
.stepui .strip{position:absolute;left:24px;right:24px;bottom:18px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.stepui .strip small{margin-right:6px;background:var(--g);padding:3px 8px;border-radius:6px}
.stepui .strip b{pointer-events:auto;font-weight:500;font-size:12.5px;border:1px solid color-mix(in srgb,var(--x) 40%,transparent);border-radius:6px;padding:3px 8px;cursor:default;background:color-mix(in srgb,var(--g) 70%,transparent)}
.stepui .strip b.no{opacity:.4}
.stepui .strip b.on{background:var(--a);color:var(--g);border-color:var(--a)}
.stepui .strip i{opacity:.45;font-style:normal}
.stephint{position:fixed;z-index:61;pointer-events:none;font:12px Inter,system-ui,sans-serif;color:#fff;background:#08090Bcc;border-radius:999px;padding:3px 10px;opacity:0;transition:opacity .25s}
.stephint.on{opacity:1}
`;
let styled = false;
const put = (cls, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; document.body.append(e); return e; };
const listen = (t, type, fn, o) => { t.addEventListener(type, fn, o); S.off.push(() => t.removeEventListener(type, fn, o)); };

// ------------------------------------------------------------------ the window that is open
function open(host, key) {
  close();
  if (!host || !able()) return;
  S.host = host; S.key = key;
  load().then(({ EXAMPLES }) => {
    if (S.host !== host) return;
    const ex = EXAMPLES[key];
    if (!ex?.graph || !Object.values(ex.graph.nodes || {}).some((n) => n.type === 'lens')) { S.host = null; return; } // only demos with a Lens
    S.ex = ex;
    S.hint = put('stephint', 'Click to step inside');
    listen(host, 'pointerenter', () => { clearTimeout(S.timer); if (!S.live && !S.mounting) S.timer = setTimeout(live, DWELL); });
    listen(host, 'pointerleave', () => { clearTimeout(S.timer); if (S.goal !== 1) S.timer = setTimeout(stop, LINGER); });
    // a click on the live picture steps in (and does nothing else of the home)
    listen(host, 'click', (e) => { if (!S.live) return; e.preventDefault(); e.stopPropagation(); inside(true); }, true);
    listen(window, 'keydown', (e) => { if (e.key === 'Escape' && S.goal === 1) { e.preventDefault(); e.stopImmediatePropagation(); inside(false); } }, true);
    if (host.matches(':hover')) S.timer = setTimeout(live, DWELL);
  }).catch(() => { S.host = null; });
}
function close() { clearTimeout(S.timer); stop(); S.off.forEach((f) => f()); S.off = []; S.hint?.remove(); S.hint = null; S.host = null; S.key = ''; S.ex = null; }

// ------------------------------------------------------------------ live in the window
async function live(graph = S.ex?.graph, keep = false) {
  if (!graph) return;
  const { mount } = await load(), gen = ++S.gen;
  if (!S.ex) return;
  if (!styled) { const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); styled = true; }
  if (!S.box) {
    const c = S.ex.graph.style?.colours || {};
    S.back = put('stepback'); S.box = put('stepin', '<div class="lay"></div>'); S.layer = S.box.firstChild;
    for (const e of [S.back, S.box]) e.style.setProperty('--g', c.ground || '#08090B');
    S.t = 0; S.goal = 0; frame();
  }
  S.mounting = mount({ into: S.layer, graph: { detail: 'fine', ...graph }, format: 'x1080', layer: 'front', keep, backend: new URLSearchParams(location.search).get('backend') || 'auto', governor: true, stale: () => gen !== S.gen || !S.box })
    .then((api) => { if (gen !== S.gen || !S.box) return; S.live = api; S.hint?.classList.toggle('on', S.goal === 0); setTimeout(() => S.hint?.classList.remove('on'), 2200); })
    .catch(() => stop())
    .finally(() => { if (gen === S.gen) S.mounting = null; });
  return S.mounting;
}
function stop() {
  S.gen++; cancelAnimationFrame(S.raf); S.raf = 0;
  try { S.live?.destroy(); } catch (e) { /* gone already */ }
  S.live = null; S.mounting = null; S.under = null;
  for (const e of [S.box, S.back, S.ui]) e?.remove();
  S.box = S.layer = S.back = S.ui = null; S.t = S.goal = 0;
  document.documentElement.classList.remove('steppedin');
  S.hint?.classList.remove('on');
}

// ------------------------------------------------------------------ stepping in and out
function inside(on) {
  if (!S.box) return;
  S.from = S.t; S.goal = on ? 1 : 0; S.at = performance.now();
  S.box.classList.toggle('in', on);
  S.hint?.classList.remove('on');
  document.documentElement.classList.toggle('steppedin', on);
  if (on) ui(); else { S.ui?.classList.remove('on'); if (S.under) pick(null); if (!S.host?.matches(':hover')) { clearTimeout(S.timer); S.timer = setTimeout(stop, LINGER); } }
  window.bbCount?.('stepin/' + S.key + (on ? '' : '/out'));
}
function frame() {
  S.raf = requestAnimationFrame(frame);
  if (!S.box || !S.host) return;
  const k = Math.min(1, still() ? 1 : (performance.now() - S.at) / GROW);
  S.t = S.from + (S.goal - S.from) * ease(k);
  const r = S.host.getBoundingClientRect(), W = innerWidth, H = innerHeight, t = S.t;
  if (r.width < 24 && t === 0) { S.box.style.display = 'none'; return; }
  S.box.style.display = '';
  const x = r.left * (1 - t), y = r.top * (1 - t), w = r.width + (W - r.width) * t, h = r.height + (H - r.height) * t;
  Object.assign(S.box.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: 12 * (1 - t) + 'px' });
  // the demo is always made at the size of the screen and shown smaller (a simulation keeps its size, nothing is built again)
  const s = Math.max(w / W, h / H);
  S.layer.style.transform = `translate(${(w - W * s) / 2}px,${(h - H * s) / 2}px) scale(${s})`;
  S.back.style.opacity = t;
  if (S.hint) { S.hint.style.left = r.left + 12 + 'px'; S.hint.style.top = r.top + 12 + 'px'; }
}

// ------------------------------------------------------------------ inside: its own style, its graph as a strip
async function ui() {
  const { NODES } = await load();
  if (!S.box || S.goal !== 1) return;
  if (!S.ui) {
    const g = S.ex.graph, c = g.style?.colours || {}, f = g.style?.type?.title || {};
    const nodes = Object.entries(g.nodes).filter(([, n]) => !['output', 'lens'].includes(n.type) && NODES[n.type]);
    // in the order the picture flows: how many wires lie before a node
    const ins = {}; for (const w of g.wires) (ins[w.to[0]] ??= []).push(w.from[0]);
    const depth = {}, d = (id, seen = new Set()) => depth[id] ?? (seen.has(id) ? 0 : (seen.add(id), (depth[id] = Math.max(0, ...(ins[id] || []).map((a) => d(a, seen) + 1)))));
    nodes.sort((a, b) => d(a[0]) - d(b[0]) || (a[1].y || 0) - (b[1].y || 0));
    const shows = ([id, n]) => { const t = NODES[n.type].types || { out: 'color' }; const k = Object.keys(t).find((o) => SHOWN.has(typeof t[o] === 'string' ? t[o] : t[o]?.type || 'color')); return k || null; };
    const chips = nodes.map(([id, n]) => { const o = shows([id, n]); return `<b class="${o ? '' : 'no'}" data-id="${esc(id)}" data-out="${esc(o || '')}">${esc(n.title || NODES[n.type].title)}</b>`; });
    S.ui = put('stepui', `<div class="top"><h2>${esc(S.ex.title)}</h2><span></span><a href="${ROOT}studio/?open=example/${encodeURIComponent(S.key)}" target="_blank" rel="noopener">Open in studio ↗</a><button type="button">Back · Esc</button></div>` +
      `<div class="strip"><small>Point at a block: the lens shows what it gives</small>${chips.join('<i>›</i>')}</div>`);
    for (const [k, v] of Object.entries({ '--g': c.ground || '#08090B', '--x': c.text || '#ECE2EB', '--a': c.accent || '#DDFF75', '--f': `${f.weight || 700} 30px ${f.font || 'Anybody, system-ui, sans-serif'}` })) S.ui.style.setProperty(k, v);
    if (f.stretch) S.ui.querySelector('h2').style.fontStretch = f.stretch;
    S.ui.querySelector('button').addEventListener('click', () => inside(false));
    let wait = 0;
    for (const b of S.ui.querySelectorAll('.strip b:not(.no)')) {
      b.addEventListener('pointerenter', () => { clearTimeout(wait); wait = setTimeout(() => pick(b.dataset.id, b.dataset.out), PICK); });
      b.addEventListener('pointerleave', () => { clearTimeout(wait); wait = setTimeout(() => pick(null), PICK * 2); });
    }
  }
  requestAnimationFrame(() => S.ui?.classList.add('on'));
}
// What the Lens shows: the output of one node of the strip, or what the example chose (null). The graph is mounted again
// with "keep", so a simulation goes on where it was.
async function pick(id, out) {
  if (!S.live || (S.under?.[0] ?? null) === (id ?? null)) return;
  S.under = id ? [id, out] : null;
  S.ui?.querySelectorAll('.strip b').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
  const g = S.ex.graph, lens = Object.keys(g.nodes).find((k) => g.nodes[k].type === 'lens');
  const wires = id ? [...g.wires.filter((w) => !(w.to[0] === lens && w.to[1] === 'under')), { from: [id, out], to: [lens, 'under'] }] : g.wires;
  const was = S.live; S.live = null;
  await live({ ...g, wires }, true);
  if (!S.live) S.live = was;
}
