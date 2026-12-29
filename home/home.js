// The home of bbops.live: every node and every example as a window on one plane. You come in as a swarm; a scroll or a
// click orders it into the register; an example opens beside its own graph. Plain JavaScript, made from home/data.json
// (tools/homedata.mjs) and the small pictures the studio already has.
{
// (on this computer the library is not built into the folder; its pictures are in the folder that is published, out/site)
// A picture that is not there: data-else is the address to try instead, once (no handler stands in the markup).
addEventListener('error', (e) => { const i = e.target; if (i?.tagName !== 'IMG' || !i.dataset.else) return; const next = i.dataset.else; delete i.dataset.else; i.src = next; }, true);
const STUDIO = '../studio/', LIBRARY = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '../out/site/library/' : '../library/';
const SHELF = { Generate: '#85C4A8', Points: '#B2D3B4', Volume: '#67A69B', Simulate: '#72B8BF', Filter: '#BD91D2', Combine: '#D3A5C0', Adjust: '#B8A7B9', Light: '#E1BD91', Curves: '#C59476', Input: '#8DAEE1', Page: '#9F9FCC', Utility: '#939AA7' };
const FAM = Object.keys(SHELF);
const WIRE = { mono: '#B8BEC9', vector: '#5CC8FF', color: '#F08AD2', colour: '#F08AD2', value: '#8FE08A', points: '#F0D24F', camera: '#B9A3FF', light: '#FFB347', curves: '#FF7A45', volume: '#5FE0D0', surface: '#E8C9A0', cells: '#C59476', audio: '#9F9FCC', any: '#9099A8' };
const GROUP = { rubber: '#DDFF75', bouwdoos: '#FF5C33', solid: '#3B5BFF', wet: '#5CC8FF', measure: '#ECE2EB', kept: '#BD91D2' };
// (the first impression: light scenes first, B 29 Dec 2026; the heavy ones further out, BACK)
const HERO = ['smoke', 'rings', 'hologram', 'shatter', 'caustics', 'goop', 'waterletters', 'livingpaint', 'gold'];
const K = '#08090B', L = '#DDFF75', LAV = '#ECE2EB', OR = '#FF5C33';
const $ = (id) => document.getElementById(id);
const stage = $('stage'), world = $('world'), bg = $('bg'), tint = Object.assign(document.createElement('div'), { id: 'tint' }), b2 = bg.getContext('2d'), cv = $('lines'), g = cv.getContext('2d'), fx = $('fx'), f = fx.getContext('2d');
const note = $('note'), famlab = $('famlab'), ctrl = $('ctrl'), hint = $('hint');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let beat = 0;   // the pulse, 0 to 1: a beat of our own, or of a sound file dropped on the page
let items = [], byKey = {}, edges = [], ghosts = [], view = { x: 0, y: 0, s: .3 }, lens = 'swarm', open = null, hover = null, heat = 1, fam = null, pat = -1, W = 0, H = 0, hier = null, searchSet = null;
const tools = { rain: false, paint: true, sound: false };
let aboutOn = false;
// the clock of the pulses: it runs a little faster on a beat, but never jumps
let clk = 0, lastT = 0;
const ptr = { x: 0, y: 0, wx: 0, wy: 0, on: false, vx: 0, vy: 0 };
const reheat = (h = 1) => { heat = Math.max(heat, h); };
const say = (t, ms = 2600) => { note.textContent = t; note.classList.add('on'); clearTimeout(say.k); if (ms) say.k = setTimeout(() => note.classList.remove('on'), ms); };
const exPic = (k) => `${LIBRARY}pics/example-${encodeURIComponent(k)}.webp`;
const exSmall = (k) => `${STUDIO}demos/${encodeURIComponent(k)}.webp`;
const openHref = (id) => `${STUDIO}?open=${encodeURIComponent(id)}`;

// ---- build: a window per node and per example ----
let recipes = [];
function build([d, pics]) {
  recipes = d.rec || [];
  const R = rng(11), r = () => R() - .5;
  const add = (it, html, cls) => { const e = document.createElement('div'); e.className = 'w ' + cls; e.innerHTML = html; it.el = e; it.x = r() * 2400; it.y = r() * 1600; it.vx = it.vy = 0; it.z = it.zt = 1; it.ph = R() * 6.28; items.push(it); byKey[it.k] = it; world.append(e); };
  for (const n of d.nodes) {
    const tier = n.n >= 3 || n.k === 'output' ? 'b' : 'c';
    add({ k: n.k, n, demo: false, deg: n.n, tier, fam: n.g, bw: tier === 'b' ? 150 : 60, r: tier === 'b' ? 100 : 42, pic: pics[n.k] },
      `<div class="h" style="--c:${SHELF[n.g]}"><span class="t">${esc(n.t)}</span></div>${pics[n.k] ? `<img class="v" alt="" src="${pics[n.k]}">` : ''}<div class="s">${esc(n.s)}</div>`, tier);
  }
  for (const x of d.exs.filter((x) => x.pic)) {
    const hero = HERO.includes(x.k), sub = x.l.includes(':') ? x.l.slice(x.l.indexOf(':') + 1).trim() : '';
    add({ k: 'ex:' + x.k, ex: x, demo: true, deg: x.u.length, tier: hero ? 'a' : 'b', fam: 'demo', bw: hero ? 340 : 150, r: hero ? 210 : 100 },
      `<div class="img"><img alt="" src="${exSmall(x.k)}" data-else="${exPic(x.k)}"></div><div class="h" style="--c:${GROUP[x.g] || K}"><span class="t">${esc(x.t)}</span><a class="go" href="${openHref('example/' + x.k)}">Open demo ↗</a></div><div class="s">${esc(sub || x.l)}</div>`, (hero ? 'a' : 'b') + ' d');
    x.u.forEach((u) => byKey[u] && edges.push([byKey['ex:' + x.k], byKey[u]]));
  }
  items.forEach((it) => { it.nb = new Set([it]); });
  edges.forEach(([A, B]) => { A.nb.add(B); B.nb.add(A); });
  // what you point at lights up its neighbours only once the pointer rests on it a moment, and lets go a moment after it
  // left, so a sweep over many windows does not flicker
  let rest = 0;
  const aim = (it) => { clearTimeout(rest); rest = setTimeout(() => { if (hover !== it) { hover = it; lit(); } }, it ? 140 : 260); };
  items.forEach((it) => { it.el.addEventListener('pointerenter', () => aim(it)); it.el.addEventListener('pointerleave', () => aim(null)); });
  // about thirty examples are on the home from the start; the others wait aside until one like them is opened
  if (d.exs.some((x) => x.home === false)) items.filter((it) => it.demo && it.ex.home === false).forEach((it) => { reserve.push(it); it.el.remove(); });
  hide(reserve);
  colourCard();
  fit(); setLens('swarm', true); requestAnimationFrame(loop);
  // you arrive in the swarm, and a moment later it orders itself into the register, so the dots are seen to be nodes
  // (without its name in words: at the opening nobody asked for an order; a choice in the bar says it)
  setTimeout(() => { if (lens === 'swarm' && !open) setLens('free', false, true); }, 1100);
}

// ---- hierarchy: what comes forward, what goes back ----
function zs() {
  const foc = open ? new Set(open.members || []) : null;
  items.forEach((i) => {
    let z = 1, dim = false, on = false; if (i === items[0]) anyDim = false;
    if (foc) { if (i === open) z = open.zOpen; else if (foc.has(i)) { z = open.zNode; on = true; } else { z = .4; dim = true; } }
    else if (searchSet) { if (searchSet.has(i)) { z = 1.45; on = true; } else { z = .6; dim = true; } }
    else if (fam) { if (i.fam === fam) { z = 1.45; on = true; } else { z = .5; dim = true; } }
    else if (hier) { if (hier.has(i)) { z = i === hier.root ? (view.s > .8 ? 1.3 : 1.9) : 1.35; on = true; } else z = .65; }
    // (a node with its card open, on a computer, grows until it reads well and says what it does itself: route.js adds the rest beside it)
    const routed = !!(hier && hier.routed && i === hier.root); if (routed) z = Math.min(4, Math.max(z, 250 / ((i.tier === 'a' ? i.bw : 150) * view.s)));
    i.el.classList.toggle('routed', routed);
    if (i.lifted) { if (dim) { i.zLow = z; z = 1.45; } else { i.lifted = false; i.el.classList.remove('lift'); } }
    i.zt = z; i.dimmed = dim; i.el.classList.toggle('dim', dim); anyDim ||= dim; i.el.classList.toggle('on', on); i.el.classList.toggle('open', i === open);
  });
}
// when something is in front, what stays behind goes under one frosted layer (a blur and a light tint) instead of
// turning see-through, so it reads calmly on any background
let anyDim = false;
const frost = document.createElement('div'); frost.id = 'frost'; world.append(frost);
function placeFrost() { frost.classList.toggle('on', anyDim); cv.style.zIndex = anyDim ? 5 : '';   // (the wires then lie over the frost)
  // it keeps covering the screen while it fades out too, and reaches past the edges, so no edge of it is ever seen
  if (!anyDim && !frost.fading) return; frost.fading = anyDim ? 1 : frost.fading > 0 ? frost.fading - .03 : 0; const s = view.s, m = 80 / s; frost.style.transform = `translate(${(-view.x / s - m).toFixed(1)}px,${(-view.y / s - m).toFixed(1)}px)`; frost.style.width = (W / s + 2 * m).toFixed(0) + 'px'; frost.style.height = (H / s + 2 * m).toFixed(0) + 'px'; frost.style.setProperty('--b', (8 / s).toFixed(1) + 'px'); }
function lit() {
  // a window under the frost that you point at comes up out of it, sharp, while its wires show; it sinks back when you leave
  const was = items.find((i) => i.lifted), up = hover && hover.dimmed && !open ? hover : null;
  if (was !== up) { if (was) { was.lifted = false; was.el.classList.remove('lift'); was.zt = was.zLow ?? was.zt; } if (up) { up.lifted = true; up.el.classList.add('lift'); up.zLow = up.zt; up.zt = 1.45; } }
  const s = hover && lens !== 'swarm' && !open && !searchSet && !hover.dimmed ? hover.nb : null; items.forEach((i) => i.el.classList.toggle('dim2', !!s && !s.has(i))); }
const ord = (i) => (i.demo ? 99 : FAM.indexOf(i.fam));

// ---- where things want to be ----
function targets() {
  items.forEach((it) => { it.tx = null; it.pm = null; it.late = 0; });
  if (open) return;
  // "?": everything moves out to a wide spiral around the middle, where the words are, and is wired to it
  if (aboutOn) { let acc = 0; [...items].sort((a, b) => ord(a) - ord(b) || b.deg - a.deg).forEach((it) => { acc += it.tier === 'a' ? 3 : it.tier === 'b' ? 1 : .45; const a = acc * 2.39996, rr = 1050 + acc * 6; it.tx = Math.cos(a) * rr * 1.25; it.ty = Math.sin(a) * rr * .85; }); return; }
  if (lens === 'families') items.forEach((it) => { if (it.demo) return; const a = FAM.indexOf(it.fam) / FAM.length * Math.PI * 2 - Math.PI / 2; it.tx = Math.cos(a) * 1250; it.ty = Math.sin(a) * 820; });
  // a family picked on the colour card: its nodes side by side in a calm grid where they are, the most used first
  if (fam && lens !== 'pattern') { const m = items.filter((i) => i.fam === fam && !i.demo).sort((a, b) => b.deg - a.deg || ord(a) - ord(b));
    const cx = m.reduce((a, i) => a + (i.tx ?? i.x), 0) / m.length, cy = m.reduce((a, i) => a + (i.ty ?? i.y), 0) / m.length, cols = Math.ceil(Math.sqrt(m.length * 1.8)), rows = Math.ceil(m.length / cols), Z = 1.45, cw = 150 * Z + 34;
    // each row as tall as its tallest card (measured with its text showing), so nothing overlaps
    stage.classList.add('famon'); const hs = m.map((i) => (i.pic ? 186 : 104) * Z), rh = []; for (let r = 0; r < rows; r++) rh.push(Math.max(...hs.slice(r * cols, (r + 1) * cols)) + 30);   // (a card with a picture and four lines of text, or text only)
    const tot = rh.reduce((a, b) => a + b, 0); let y = cy - tot / 2;
    for (let r = 0; r < rows; r++) { const row = m.slice(r * cols, (r + 1) * cols); row.forEach((it, c) => { it.tx = cx + (c - (row.length - 1) / 2) * cw; it.ty = y + rh[r] / 2; it.late = performance.now() + (r * cols + c) * 25; }); y += rh[r]; } }
  if (lens === 'pattern') {
    const s = [...items].sort((a, b) => ord(a) - ord(b) || b.deg - a.deg), p = pat % 3;
    // each pattern keeps where a window belongs in it (pm), and moves() turns that into a place at every moment
    if (p === 0) { let acc = 0; s.forEach((it) => { acc += it.tier === 'a' ? 3 : it.tier === 'b' ? 1 : .45; it.pm = { a: acc * 2.39996, r: Math.sqrt(acc + 1) * 96, f: acc / 160 }; }); }
    if (p === 1) { const by = {}; s.forEach((it) => (by[ord(it)] ??= []).push(it)); const rings = Object.values(by); rings.forEach((grp, k) => grp.forEach((it, i) => { it.pm = { a: i / grp.length * Math.PI * 2 + k * .4, r: 200 + k * 115, k, n: rings.length, f: i / grp.length }; })); }
    // the wall takes the shape of the screen: as wide as it must be so its rows fill a box of the screen's proportions
    if (p === 2) { let x = 0, y = 0; const sum = s.reduce((a, it) => a + (it.tier === 'a' ? 380 : it.tier === 'b' ? 170 : 70), 0), maxW = Math.max(900, Math.sqrt(sum * 140 * W / H)); s.forEach((it) => { const w = it.tier === 'a' ? 380 : it.tier === 'b' ? 170 : 70; if (x + w > maxW) { x = 0; y += 140; } it.pm = { x: x - maxW / 2 + w / 2, y: y - 700 }; x += w; }); }
    // they come in one after another, in the order of the pattern
    const now = performance.now(); s.forEach((it, i) => { it.late = now + i * 5; });
    moves(now);
  }
}
// the patterns live a little: the spiral turns slowly and breathes in a wave from the middle out, every ring turns the
// other way from the one inside it (the outer ring of examples a little faster), and a soft wave runs along the wall
function moves(t) {
  if (lens !== 'pattern' || open || aboutOn) return;
  const p = pat % 3, T = t / 1000;
  items.forEach((it) => { const m = it.pm; if (!m) return;
    if (p === 0) { const a = m.a + T * .025, r = m.r * (1 + .035 * Math.sin(T * 1.2 - m.f * 9)); it.tx = Math.cos(a) * r; it.ty = Math.sin(a) * r * .72; }
    if (p === 1) { const dir = m.k % 2 ? -1 : 1, a = m.a + T * dir * (m.k === m.n - 1 ? .045 : .02), r = m.r * (1 + .02 * Math.sin(T * 1.5 - m.f * 12.57 * 2)); it.tx = Math.cos(a) * r * 1.4; it.ty = Math.sin(a) * r * .9; }
    if (p === 2) { it.tx = m.x; it.ty = m.y + Math.sin(T * 1.3 - m.x * .002) * 26; }
  });
}

// ---- the system: windows push each other away, wires pull, a lens gives each a place ----
let drag = null;
function step(t) {
  if (lens === 'swarm') { swarm(t); return; }
  if (lens === 'pattern' && !open && !aboutOn) { moves(t); heat = Math.max(heat, .5); }
  if (heat < .003) return;
  const collide = !(lens === 'pattern' && !open);
  if (collide) for (let a = 0; a < items.length; a++) {
    const A = items[a];
    for (let b = a + 1; b < items.length; b++) {
      const B = items[b]; let dx = B.x - A.x, dy = B.y - A.y; const R = (A.r * Math.min(A.z, 3) + B.r * Math.min(B.z, 3)) * (open ? .55 : 1);
      if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
      if ((open || fam) && A.tx != null && B.tx != null) continue;
      const d2 = dx * dx + dy * dy + .01;
      if (d2 < R * R) { const d = Math.sqrt(d2), k = Math.min(6, (R - d) * .08 * heat) / d; dx *= k; dy *= k; const wa = A === open ? 0 : 1, wb = B === open ? 0 : 1; A.vx -= dx * wa; A.vy -= dy * wa; B.vx += dx * wb; B.vy += dy * wb; }
    }
  }
  if (!open && !fam && lens === 'free') edges.forEach(([A, B]) => { if (B.k === 'output') return; const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) + 1, k = (d - 280) * .001 * heat; A.vx += dx / d * k; A.vy += dy / d * k; B.vx -= dx / d * k * .5; B.vy -= dy / d * k * .5; });
  items.forEach((it) => {
    if (it === drag || it === open || it.moon || (hier && it === hier.root)) return;   // what you clicked stays where it is (and its moons go round it: route.js)
    if (it.late > t) return;
    if (it.dimmed && lens !== 'pattern') { it.vx = it.vy = 0; return; }   // under the frost: still
    if (fam && !open && it.fam === fam && it.tx != null) { it.x += (it.tx - it.x) * .12; it.y += (it.ty - it.y) * .12; it.vx = it.vy = 0; return; }   // a picked family: straight into its grid
    if (it.tx != null) { it.vx += (it.tx - it.x) * .035 * heat; it.vy += (it.ty - it.y) * .035 * heat; } else { it.vx -= it.x * .0005 * heat; it.vy -= it.y * .0007 * heat; }
    // a window that was thrown flies on for a while, and pushes the others out of its way
    const damp = it.fling > 0 ? (it.fling--, .955) : .74; it.vx *= damp; it.vy *= damp; it.x += it.vx; it.y += it.vy;
  });
  ghosts.forEach((gh) => { gh.x += (gh.tx - gh.x) * .08; gh.y += (gh.ty - gh.y) * .08; gh.z += (gh.zt - gh.z) * .12; });
  heat *= .992;
}
// a wide screen gets a wider swarm
const aspect = () => clamp(H / W * 1.4, .35, 1.2);
// the swarm: a flow field without collisions; the windows near the pointer come up
let dust = [];
// ---- examples that wait aside: opening an example brings up two or three that are like it (the same nodes, the same
// kind), beside it; after a while, unless you look at them, they go back ----
let reserve = [];
const hide = (list) => { const gone = new Set(list); items = items.filter((i) => !gone.has(i)); edges = edges.filter(([A, B]) => !gone.has(A) && !gone.has(B)); };
function related(it) {
  const u = new Set(it.ex.u), sc = (r) => { const sh = r.ex.u.filter((k) => u.has(k)).length; return sh / Math.sqrt(r.ex.u.length * u.size || 1) + (r.ex.g === it.ex.g ? .25 : 0); };
  const best = reserve.map((r) => [r, sc(r)]).filter(([, v]) => v > .2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r]) => r);
  best.forEach((r, i) => {
    reserve = reserve.filter((q) => q !== r); const a = i / Math.max(1, best.length) * Math.PI * 2 + .6;
    r.x = it.x + Math.cos(a) * 320; r.y = it.y + Math.sin(a) * 240; r.vx = r.vy = 0; r.z = .05; r.until = performance.now() + 150000;
    world.append(r.el); r.el.addEventListener('pointerenter', () => { r.until = performance.now() + 150000; });
    items.push(r); r.ex.u.forEach((k) => byKey[k] && edges.push([r, byKey[k]]));
  });
  return best;
}
// a search finds the examples that wait aside as well: they come up around what else was found, and go back in time
function bring(list, at) {
  list.forEach((r, i) => {
    reserve = reserve.filter((q) => q !== r); const a = i * 2.4 + .6, d = 300 + 70 * i;
    r.x = at.x + Math.cos(a) * d; r.y = at.y + Math.sin(a) * d * .75; r.vx = r.vy = 0; r.z = .05; r.until = performance.now() + 150000;
    world.append(r.el); r.el.addEventListener('pointerenter', () => { r.until = performance.now() + 150000; });
    items.push(r); r.ex.u.forEach((k) => byKey[k] && edges.push([r, byKey[k]]));
  });
}
function retire(t) {
  if (retire.at && t - retire.at < 1000) return; retire.at = t;
  const due = items.filter((i) => i.until && i.until < t && i !== open && i !== hover && !open?.members?.includes(i)); if (!due.length) return;
  due.forEach((r) => { r.until = 0; r.el.remove(); reserve.push(r); }); hide(due); zs();
}
const clear = { at: 0, r: [] };
function swarm(t) {
  const tt = t * .00025;
  const flow = (x, y, o) => Math.sin(x * .0016 + tt + o) * 1.7 + Math.cos(y * .0019 - tt * 1.3) * 1.7 + Math.sin((x + y) * .0007 + tt * .6);
  const push = (p) => { if (!ptr.on) return; const dx = p.x - ptr.wx, dy = p.y - ptr.wy, d = Math.hypot(dx, dy) + 1, R = 110 / view.s; if (d < R) { const k = (1 - d / R) * 2.2; p.vx += dx / d * k; p.vy += dy / d * k; } };
  items.forEach((it) => { const a = flow(it.x, it.y, ord(it) * .22); it.vx += Math.cos(a) * .4; it.vy += Math.sin(a) * .4; it.vx -= it.x * .00017 * aspect(); it.vy -= it.y * .00017; push(it); it.vx *= .95; it.vy *= .95; it.x += it.vx; it.y += it.vy; });
  // the swarm as a whole stays where you look: what it drifts away as one, it is given back
  const keep = (list) => { let mx = 0, my = 0, vx = 0, vy = 0; for (const p of list) { mx += p.x; my += p.y; vx += p.vx; vy += p.vy; } const n = list.length || 1; mx /= n; my /= n; vx /= n; vy /= n; for (const p of list) { p.vx -= vx * .5 + mx * .004; p.vy -= vy * .5 + my * .004; } };
  keep(items); keep(dust);
  // attract, the other way round: the swarm bends around what you must read (the wordmark, the bar, the words), softly
  if (!clear.at || t - clear.at > 500) { clear.at = t; clear.r = ['wm', 'bar', 'hint', 'famlab', 'note'].map((id) => $(id)?.getBoundingClientRect()).filter((r) => r && r.width && r.height); }
  const M = 46, away = (p) => { const x = p.x * view.s + view.x, y = p.y * view.s + view.y; for (const r of clear.r) { const dx = x < r.left ? x - r.left : x > r.right ? x - r.right : 0, dy = y < r.top ? y - r.top : y > r.bottom ? y - r.bottom : 0, d = Math.hypot(dx, dy); if (d > M) continue;
    let nx = dx, ny = dy; if (!d) { nx = x - (r.left + r.right) / 2; ny = y - (r.top + r.bottom) / 2; } const n = Math.hypot(nx, ny) || 1, k = (1 - d / M) * .16 / view.s; p.vx += nx / n * k; p.vy += ny / n * k; } };
  items.forEach(away); dust.forEach(away);
  dust.forEach((p) => { const a = flow(p.x, p.y, 0); p.vx += Math.cos(a) * .3; p.vy += Math.sin(a) * .3; p.vx -= p.x * .00014 * aspect(); p.vy -= p.y * .00014; push(p); p.vx *= .94; p.vy *= .94; p.x += p.vx; p.y += p.vy; });
}

// ---- colour: wet paint behind everything (paint.js, after the Wet Paint node): only the pointer paints; the paint creeps, mixes as pigment, dries with a dark edge and pales again ----
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const PAINT = ['#B5E04A', '#FF7A55', '#6F80F0', '#B07ED6', '#4FB8F0'].map(rgb), PAPER = rgb(LAV);
// parallax: the colour behind everything answers a zoom or a pan of the tree a little, and settles back, so it reads as
// lying further away. Only its canvases move (a CSS transform); a stroke of the pointer is mapped into them.
const par = { x: 0, y: 0, z: 0, vx: null, vy: 0, vs: 0, list: [], n: 0, k: 1.06 };
function parallax() {
  if (par.n-- <= 0) { par.n = 60; const bgc = $('bg'); par.list = [...stage.children].filter((c) => c.tagName === 'CANVAS' && c !== bgc && c.compareDocumentPosition(bgc) & Node.DOCUMENT_POSITION_FOLLOWING); }
  if (par.vx == null || lens === 'swarm') { par.vx = view.x; par.vy = view.y; par.vs = view.s; }
  const ds = Math.log(view.s / par.vs), dx = view.x - par.vx, dy = view.y - par.vy;
  par.vx = view.x; par.vy = view.y; par.vs = view.s;
  par.x = clamp((par.x + dx * .06) * .955, -W * .014, W * .014); par.y = clamp((par.y + dy * .06) * .955, -H * .014, H * .014); par.z = clamp((par.z + ds * .1) * .955, -.03, .03);
  const k = par.k * Math.exp(par.z), tr = Math.abs(par.x) + Math.abs(par.y) + Math.abs(par.z) < .01 ? `scale(${par.k})` : `translate(${par.x.toFixed(2)}px,${par.y.toFixed(2)}px) scale(${k.toFixed(4)})`;
  par.scale = k; for (const c of par.list) if (c.style.transform !== tr) c.style.transform = tr;
}
// where a point of the screen lies in the background canvases, which parallax has moved a little
const inPar = (x, y) => { const k = par.scale || 1; return [(x - W / 2 - par.x) / k + W / 2, (y - H / 2 - par.y) / k + H / 2]; };
const inkNow = () => PAINT[Math.floor(performance.now() / 2500) % PAINT.length];

// ---- rain: balls fall on the windows, and the windows give a little. A ball that has come to rest shrinks away and
// falls again from the top, so the rain never stops and never piles up ----
let balls = [], rainCols = [L, K, '#9b8f99', L, OR, LAV];
const ball = (b = {}) => Object.assign(b, { x: Math.random() * W, y: -10 - Math.random() * 60, vx: (Math.random() - .5) * .6, vy: Math.random() * 2, r: (2.5 + Math.random() * 3.5) * (W < 700 ? .6 : 1), rest: 0, gone: 1, c: rainCols[Math.floor(Math.random() * rainCols.length)] });
function rain() {
  const most = W * H > 1.4e6 ? 420 : W < 700 ? 110 : 260;   // (a phone gets a lighter rain)
  if (balls.length < most) for (let i = 0; i < 3; i++) balls.push(ball());
  const s = view.s, rects = items.filter((i) => !i.el.classList.contains('dim') && (i.tier !== 'c' || i.el.classList.contains('on'))).map((i) => { const w = i.bw * i.z * s, h = i.el.offsetHeight * i.z * s, cx = i.X * s + view.x, cy = i.Y * s + view.y; return { i, l: cx - w / 2, r: cx + w / 2, t: cy - h / 2 }; });
  for (const b of balls) {
    b.vy += .32; b.vx *= .995; const py = b.y; b.x += b.vx; b.y += b.vy;
    for (const q of rects) if (b.x > q.l && b.x < q.r && b.y + b.r > q.t && py + b.r <= q.t + 1) { b.y = q.t - b.r; b.vy *= -.38; b.vx = b.vx * .82 + (b.x - (q.l + q.r) / 2) / (q.r - q.l) * .25; if (Math.abs(b.vy) > 1) { if (!(fam && q.i.fam === fam) && lens !== 'pattern') { q.i.vy += .25; reheat(.05); } ping(q.i); } break; }
    if (b.y + b.r > H) { b.y = H - b.r; b.vy *= -.3; b.vx *= .8; }
    if (b.x < b.r || b.x > W - b.r) { b.vx *= -1; b.x = clamp(b.x, b.r, W - b.r); }
    // at rest for a moment: it shrinks, and comes back as rain
    b.rest = Math.abs(b.vy) < 1.2 && Math.abs(b.y - py) < 1.5 ? b.rest + 1 : Math.max(0, b.rest - 2);
    if (b.rest > 50) b.gone -= .04;
    if (b.gone <= 0) { ball(b); continue; }
    const r = b.r * Math.min(1, b.gone);
    f.fillStyle = b.c; f.beginPath(); f.arc(b.x, b.y, r, 0, 7); f.fill();
    if (b.c === L || b.c === LAV) { f.strokeStyle = K; f.lineWidth = .8; f.stroke(); }
  }
}
function ping(it) { it.el.classList.add('ping'); clearTimeout(it.pt); it.pt = setTimeout(() => it.el.classList.remove('ping'), 160); }

// ---- drawing ----
function draw(t) {
  W = stage.clientWidth; H = stage.clientHeight; const dp = devicePixelRatio, cw = Math.round(W * dp), ch = Math.round(H * dp);
  if (cv.width !== cw || cv.height !== ch) for (const c of [cv, fx, bg]) { c.width = cw; c.height = ch; }
  const s = view.s, far = s < .26, near = s > .8;
  world.className = (far ? 'far' : near ? 'near' : 'mid') + (lens === 'swarm' ? ' swarm' : '') + (open ? ' isopen' : '') + (open?.chips ? ' chips' : '');
  stage.classList.toggle('isopen', !!open);
  // a window is a layer of its own (cheap to move), drawn at the size it had; once the zoom rests, draw them again
  const zs2 = s * (open ? open.z : 1); if (Math.abs(zs2 - (draw.s || 0)) > zs2 * .002) { draw.s = zs2; draw.moved = t; draw.sharp = 0; }
  else if (t - draw.moved > 300 && draw.sharp < 2) { draw.sharp++; }
  world.classList.toggle('sharp', draw.sharp === 1);
  stage.dataset.lens = lens; stage.classList.toggle('famon', !!fam);
  world.style.transform = `translate(${view.x}px,${view.y}px) scale(${s})`;
  placeFrost();
  const tt = t * .00035;
  // the ground: the colour, then a raster of fine points
  b2.setTransform(dp, 0, 0, dp, 0, 0); b2.clearRect(0, 0, W, H); if (!window.Backdrop?.showing) { b2.fillStyle = LAV; b2.fillRect(0, 0, W, H); }
  // the raster of points at every zoom, as in Figma or Blender: two levels at once, the points of the finer one fading
  // out as they come closer than ~60 px and gone at ~30 px, so no step of the wheel ever makes them jump
  { const lv = Math.log2(60 / (100 * s)), k = Math.max(0, Math.ceil(lv)), st = 100 * 2 ** k, fine = st / 2, fa = k === 0 ? 0 : clamp(1 - (lv - (k - 1)), 0, 1);
    const x0 = Math.floor((-view.x / s) / st) * st, y0 = Math.floor((-view.y / s) / st) * st, X1 = (W - view.x) / s, Y1 = (H - view.y) / s, dot = (x, y) => b2.fillRect(x * s + view.x - 1, y * s + view.y - 1, 2, 2);
    b2.fillStyle = '#08090B4a'; for (let x = x0; x < X1; x += st) for (let y = y0; y < Y1; y += st) dot(x, y);
    if (fa > .01) { b2.globalAlpha = fa; for (let x = x0; x < X1; x += fine) for (let y = y0; y < Y1; y += fine) if ((x - x0) % st || (y - y0) % st) dot(x, y); b2.globalAlpha = 1; } }
  // the windows, which breathe a little once they are ordered
  items.forEach((it) => {
    it.z += (it.zt - it.z) * .12;
    const lv = lens === 'swarm' || it === open || it.dimmed ? 0 : open || fam ? .4 : 1;   // (what lies under the frost holds still, so the blur does not shimmer)
    // the register keeps swarming a little: a slow current runs through it, and each window breathes on its own
    let X = it.x + (Math.sin(tt + it.ph) * 6 + Math.sin(it.y * .0011 + tt * 1.7) * 16) * lv, Y = it.y + (Math.cos(tt * .8 + it.ph) * 4 + Math.cos(it.x * .0009 + tt * 1.3) * 12) * lv;
    // an open example makes room: the windows that are not part of it drift out of the way, more the nearer they were (desktop only)
    it.away = (it.away || 0) + ((open && W > 700 && it !== open && it.tx == null ? 1 : 0) - (it.away || 0)) * .06;
    if (it.away > .002) { const ox = (W / 2 - view.x) / s, oy = (H * .42 - view.y) / s, dx = X - ox, dy = (Y - oy) * 1.4, d = Math.hypot(dx, dy) || 1, R = W * .75 / s, p = it.away * R * Math.max(0, 1 - d / (R * 1.6)) ** 1.5; X += dx / d * p; Y += dy / d * p; }
    // attract: in the register a window leans a few pixels toward the pointer as it comes near
    if (lens !== 'swarm' && !open && ptr.on && it.tier !== 'c' && !it.dimmed) { const dx = ptr.x - (X * s + view.x), dy = ptr.y - (Y * s + view.y), d = Math.hypot(dx, dy); if (d < 220) { const k = (1 - d / 220) ** 2 * 7 / s / (d + 1); X += dx * k; Y += dy * k; } }
    // stretch: what moves fast gives a little along its path, and gets its shape back as it slows
    const mx = (X - (it.X ?? X)) * s, my = (Y - (it.Y ?? Y)) * s, sp = Math.hypot(mx, my), st = (it.st || 0) + (Math.min(.08, sp * .0045) - (it.st || 0)) * .25; it.st = st;
    const ux = sp ? Math.abs(mx) / sp : 0, uy = sp ? Math.abs(my) / sp : 0, sx = 1 + st * (ux - uy * .5), sy = 1 + st * (uy - ux * .5);
    it.X = X; it.Y = Y;
    it.el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-50%) scale(${(it.z * sx * (it.rk ?? 1)).toFixed(3)},${(it.z * sy * (it.rk ?? 1)).toFixed(3)})`;
    // a node seen large gets the sharp picture of its page in the library (the small one stays if there is none)
    // an example starts with its small picture (224 wide, a few KB) and gets the large one only once it is seen larger than
    // that: the large ones of all examples at once were 3.7 MB, most of the weight of the home on a phone
    if (!it.hi && it.demo && it.bw * it.z * s * (devicePixelRatio || 1) > 240) { it.hi = true; const im = it.el.querySelector('.img img'); if (im) { const big = new Image(); big.onload = () => { im.src = big.src; }; big.src = exPic(it.ex.k); } }
    if (!it.hi && it.pic && it.bw * it.z * s > 170) { it.hi = true; const im = it.el.querySelector('.v'); if (im) { const big = new Image(); big.onload = () => { im.src = big.src; }; big.src = `${LIBRARY}pics/${encodeURIComponent(it.k)}.webp`; } }
  });
  ghosts.forEach((gh) => { gh.X = gh.x; gh.Y = gh.y; gh.el.style.transform = `translate(${gh.x.toFixed(1)}px,${gh.y.toFixed(1)}px) translate(-50%,-50%) scale(${gh.z.toFixed(3)})`; });
  g.setTransform(dp, 0, 0, dp, 0, 0); g.clearRect(0, 0, W, H);
  const P = (it) => [it.X * s + view.x, it.Y * s + view.y];
  // a wire draws itself from where the picture comes from to where it goes (frac 0 to 1), whenever wires appear
  const wire = (a, b, c, d, col, w, dash, flow = 0, frac = 1) => { if (frac <= 0) return; g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); g.lineDashOffset = -flow; g.beginPath(); g.moveTo(a, b);
    if (frac >= 1) g.bezierCurveTo((a + c) / 2, b, (a + c) / 2, d, c, d); else { const m = (a + c) / 2; for (let i = 1; i <= 20; i++) { const u = i / 20 * frac, v = 1 - u; g.lineTo(v * v * v * a + 3 * v * v * u * m + 3 * v * u * u * m + u * u * u * c, v * v * v * b + 3 * v * v * u * b + 3 * v * u * u * d + u * u * u * d); } }
    g.stroke(); };
  const scene = lens + fam + (open?.k || '') + aboutOn + (searchSet?.size || ''); if (scene !== draw.scene) { draw.scene = scene; draw.t0 = t; }
  if (hover !== draw.hov) { draw.hov = hover; if (hover) { hover.t0 = t; hover.rang = new Set(); } }
  const grow = (e) => clamp((t - draw.t0 - e * 500) / 650, 0, 1);
  // a pulse: a small mark that runs along a wire, the way the picture flows (u from 0 to 1)
  const pulse = (a, b, c, d, u, col, rad) => { const m = (a + c) / 2, v = 1 - u, x = v * v * v * a + 3 * v * v * u * m + 3 * v * u * u * m + u * u * u * c, y = v * v * v * b + 3 * v * v * u * b + 3 * v * u * u * d + u * u * u * d; g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
  f.setTransform(dp, 0, 0, dp, 0, 0);
  if (lens === 'swarm') drawSwarm(); else if (reveal) drawReveal(); else f.clearRect(0, 0, W, H);
  if (open) { drawGraph(wire, pulse, t, grow); placeCtrl(); }
  else if (lens !== 'swarm') {
    // "?": a wire from the words in the middle to every window, and pulses that run out along them
    if (aboutOn) items.forEach((it) => { if (it.tier === 'c') return; const [c, d] = P(it), a = W / 2, b = H * .46, e = edgePh.get(it.k) ?? edgePh.set(it.k, Math.random()).get(it.k), col = it.demo ? K : SHELF[it.fam];
      wire(a, b, c, d, col + '40', .8, [], 0, grow(e)); if (grow(e) >= 1) pulse(a, b, c, d, (clk * .00025 + e) % 1, col, 2.2 * (1 + beat)); });
    else edges.forEach(([A, B]) => {
      if (B.k === 'output') return; const on = hover && (hover === A || hover === B);
      if (!on && fam && A.fam !== fam && B.fam !== fam) return; if (!on && B.tier === 'c' && s < .4) return;
      const [a, b] = P(A), [c, d] = P(B), e = edgePh.get(A.k + B.k) ?? edgePh.set(A.k + B.k, Math.random()).get(A.k + B.k);
      if (on) {
        // propagate: touching a node sends an impulse out along its wires; each neighbour answers when it arrives
        const other = hover === A ? B : A, [p, q] = P(hover), [r, w] = P(other), u = clamp((t - hover.t0) / 420 - e * .15, 0, 1);
        wire(a, b, c, d, (SHELF[B.fam] || '#999') + '55', .7, []);
        wire(p, q, r, w, K, 1.1, [3, 3], t * .02, u);
        if (u < 1) { if (u > 0) { pulse(p, q, r, w, u, K, 4.2); pulse(p, q, r, w, u, L, 3); } }
        else { if (!hover.rang.has(other)) { hover.rang.add(other); ping(other); other.vy -= .6; }
          for (let i = 0; i < 3; i++) pulse(p, q, r, w, (clk * .0005 + i / 3 + e) % 1, K, 1.3); }
      } else {
        const rv = revealWire(A, B);
        if (rv) { const fwd = rv.from === A, [p1, q1, p2, q2] = fwd ? [a, b, c, d] : [c, d, a, b]; wire(p1, q1, p2, q2, (SHELF[B.fam] || '#999') + '77', .8, [], 0, rv.frac); if (rv.frac > 0 && rv.frac < 1) { pulse(p1, q1, p2, q2, rv.frac, K, 2.6); pulse(p1, q1, p2, q2, rv.frac, L, 1.7); } return; }
        wire(a, b, c, d, (SHELF[B.fam] || '#999') + '55', .7, [], 0, grow(e));
        // now and then a pulse runs from the node into the example that uses it
        const cyc = clk * .00018 + e * 7, u = cyc % 1;
        if (Math.floor(cyc) % 5 === 0 && grow(e) >= 1) pulse(c, d, a, b, u, SHELF[B.fam] || '#999', 1.8 * clamp(s * 3, .7, 1.6) * (1 + beat));
      }
    });
    if (travel) { const u = (performance.now() - travel.t0) / travel.leg, i = Math.floor(u);
      if (i >= travel.path.length - 1) travel = null;
      else { for (let j = 0; j <= i; j++) { const [a, b] = P(travel.path[j]), [c, d] = P(travel.path[j + 1]); wire(a, b, c, d, K, 1.4, [], 0, j < i ? 1 : u - i); }
        const [a, b] = P(travel.path[i]), [c, d] = P(travel.path[i + 1]); pulse(a, b, c, d, u - i, K, 5); pulse(a, b, c, d, u - i, L, 3.4); } }
    // the name of each island: a small label with its colour, at the same size at every zoom
    if (lens === 'families') { g.font = '600 12px Inter,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; FAM.forEach((k, i) => {
      const a = i / FAM.length * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * 1560 * s + view.x, y = Math.sin(a) * 1030 * s + view.y, tw = g.measureText(k).width, w = tw + 30, h = 24;
      g.globalAlpha = fam && fam !== k ? .35 : 1; g.fillStyle = '#FBF8FA'; g.strokeStyle = '#08090B40'; g.lineWidth = 1; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 12); g.fill(); g.stroke();
      g.fillStyle = SHELF[k]; g.beginPath(); g.arc(x - w / 2 + 13, y, 5, 0, 7); g.fill(); g.fillStyle = K; g.fillText(k, x - w / 2 + 22, y + .5); g.globalAlpha = 1; }); }
  }
  if (tools.rain && lens !== 'swarm') rain();
}
// from the swarm to the register: the cards come up along the real wires. It starts at the node nearest to where you
// scrolled or clicked (or the middle) and runs out over what is used with what, hop by hop, a little at random within a
// hop, so the order is unexpected but always follows a link; a wire draws itself from the card that came up to the next
const REVEAL_IN = 300;
let reveal = null;
function startReveal(ox, oy) {
  const s = view.s, at = (it) => [(it.X ?? it.x) * s + view.x, (it.Y ?? it.y) * s + view.y], on = new Set(items);
  let seed = null, best = 1e9; for (const it of items) { if (it.tier === 'c') continue; const [x, y] = at(it), d = Math.hypot(x - ox, y - oy); if (d < best) { best = d; seed = it; } }
  const hop = new Map(); if (seed) { hop.set(seed, 0); let ring = [seed]; while (ring.length) { const next = []; for (const it of ring) for (const n of it.nb) if (on.has(n) && !hop.has(n)) { hop.set(n, hop.get(it) + 1); next.push(n); } ring = next; } }
  const far = Math.max(0, ...hop.values()) + 1, step = clamp(1700 / far, 150, 340);
  items.forEach((it) => { const h = hop.get(it); it.rt = h != null ? h * step + Math.random() * step * .7 : far * step + Math.random() * 500; it.rk = .55; it.el.style.opacity = '0'; });
  reveal = { t0: performance.now(), end: Math.max(...items.map((i) => i.rt)) + REVEAL_IN };
}
function drawReveal() {
  const s = view.s, now = performance.now() - reveal.t0, q = Math.min(1, now / reveal.end);
  f.clearRect(0, 0, W, H);
  if (q >= 1) { reveal = null; items.forEach((it) => { it.el.style.opacity = ''; it.rk = 1; }); return; }
  f.globalAlpha = 1 - q; f.fillStyle = '#08090B80'; dust.forEach((p) => f.fillRect(p.x * s + view.x, p.y * s + view.y, 1.6, 1.6)); f.globalAlpha = 1;
  items.forEach((it) => {
    const x = (it.X ?? it.x) * s + view.x, y = (it.Y ?? it.y) * s + view.y, k = clamp((now - it.rt) / REVEAL_IN, 0, 1), kk = k * k * (3 - 2 * k);
    it.el.style.opacity = kk >= .999 ? '' : kk.toFixed(3); it.rk = .55 + .45 * (1 + 2.2 * (kk - 1) ** 3 + 1.2 * (kk - 1) ** 2);   // (a slight overshoot as it lands)
    if (kk >= .999) return;
    const rr = (it.tier === 'a' ? 8 : it.tier === 'b' ? 5 : 3.4) * clamp(s * 3, .9, 2.2), w = rr * (it.demo ? 3 : 2.6), h = rr * 1.7, c = it.demo ? (GROUP[it.ex.g] || L) : SHELF[it.fam] || '#999';
    f.globalAlpha = 1 - kk; f.fillStyle = it.demo ? K : '#FBF8FA'; f.strokeStyle = '#08090B55'; f.lineWidth = 1;
    f.beginPath(); f.roundRect(x - w / 2, y - h / 2, w, h, Math.min(3, h / 3)); f.fill(); f.stroke();
    f.fillStyle = c; f.fillRect(x - w / 2 + .5, y - h / 2 + .5, Math.max(1.5, w * .16), h - 1); f.globalAlpha = 1;
  });
}
// a wire while the cards come up: from the end that came up first to the other, with a mark at its tip; null when it is simply there
function revealWire(A, B) {
  if (!reveal) return null; const now = performance.now() - reveal.t0, first = A.rt <= B.rt ? A : B, last = first === A ? B : A;
  return { from: first, frac: clamp((now - first.rt - REVEAL_IN * .5) / Math.max(120, last.rt - first.rt), 0, 1) };
}
// a route from one node to another along the wires: a mark runs over them, hop by hop (route.js, when you go on to a node)
let travel = null;
function travelTo(a, b) {
  if (!a || !b || a === b) return; const prev = new Map([[a, null]]); let ring = [a];
  for (let d = 0; d < 4 && ring.length && !prev.has(b); d++) { const next = []; for (const it of ring) for (const n of it.nb) if (!prev.has(n) && items.includes(n)) { prev.set(n, it); next.push(n); } ring = next; }
  if (!prev.has(b)) return; const path = []; for (let p = b; p; p = prev.get(p)) path.unshift(p);
  travel = { path, t0: performance.now(), leg: 320 };
}
function drawSwarm() {
  const s = view.s; f.fillStyle = 'rgba(236,226,235,.3)'; f.globalCompositeOperation = 'destination-out'; f.fillRect(0, 0, W, H); f.globalCompositeOperation = 'source-over';
  f.fillStyle = '#08090B80'; dust.forEach((p) => f.fillRect(p.x * s + view.x, p.y * s + view.y, 1.6, 1.6));
  items.forEach((it) => {
    const x = it.x * s + view.x, y = it.y * s + view.y, rr = (it.tier === 'a' ? 8 : it.tier === 'b' ? 5 : 3.4) * clamp(s * 3, .9, 2.2);
    let o = 0; if (ptr.on && it.tier !== 'c') { const d = Math.hypot(x - ptr.x, y - ptr.y); o = clamp(1 - (d - 90) / 230, 0, 1); }
    it.el.style.opacity = o ? o.toFixed(2) : '0';
    // every node a small white note with its colour on the left, every example a dark one: the engine of the site, seen from afar
    const w = rr * (it.demo ? 3 : 2.6), h = rr * 1.7, c = it.demo ? (GROUP[it.ex.g] || L) : SHELF[it.fam] || '#999';
    f.globalAlpha = 1 - o * .85; f.fillStyle = it.demo ? K : '#FBF8FA'; f.strokeStyle = '#08090B55'; f.lineWidth = 1;
    f.beginPath(); f.roundRect(x - w / 2, y - h / 2, w, h, Math.min(3, h / 3)); f.fill(); f.stroke();
    f.fillStyle = c; f.fillRect(x - w / 2 + .5, y - h / 2 + .5, Math.max(1.5, w * .16), h - 1); f.globalAlpha = 1;
  });
}

// ---- an example opens: it stays where it is, grows to a third of the screen, and its own graph unfolds beside it ----
function openDemo(it) {
  window.bbCount?.('example/' + it.k.replace(/^ex:/, ''));
  window.bbRoute?.hide(true); closeDemo(true); open = it; follow = 0; searchSet = null; hier = null; fam = null; syncFam();
  // the example large in the middle at the top, its graph below it from left to right, column by column in the order the
  // picture flows (how many wires lie before a node), so nothing overlaps and no wire crosses the example
  const gn = it.ex.gn.filter((n) => n[1] !== 'output');
  it.outId = (it.ex.gn.find((n) => n[1] === 'output') || [])[0];
  it.depth = {}; const ins = {}; it.ex.gw.forEach(([a, b]) => { (ins[b] ??= []).push(a); });
  const depthOf = (id, seen = new Set()) => { if (it.depth[id] != null) return it.depth[id]; if (seen.has(id)) return 0; seen.add(id); return (it.depth[id] = Math.max(0, ...(ins[id] || []).map((a) => depthOf(a, seen) + 1))); };
  it.ex.gn.forEach((n) => depthOf(n[0]));
  const cols = []; gn.forEach((n) => (cols[it.depth[n[0]]] ??= []).push(n)); const top = 64, bar = 84, gap = 34;
  // a long column (many sources side by side) folds into a few narrower ones, so the example keeps at least ~40% of the height
  const maxRows = Math.max(4, Math.floor((H - top - bar - gap - Math.max(220, H * .4)) / 28)), C = [];
  cols.filter(Boolean).forEach((c) => { c.sort((a, b) => a[3] - b[3]); const k = Math.ceil(c.length / maxRows), per = Math.ceil(c.length / k); for (let i = 0; i < k; i++) C.push(c.slice(i * per, (i + 1) * per)); });
  const rows = Math.max(...C.map((c) => c.length));
  // the example takes what the graph leaves
  const minBand = Math.max(150, rows * 28), aw = Math.min(W * (H > W * 1.1 ? .92 : .56), 760, (H - top - bar - gap - minBand - 40) * 16 / 9), ah = aw * 9 / 16 + 40;
  const vs = clamp(view.s, .38, 1.6);   // (the layout is in screen space, so the zoom you were at can stay)
  const vx = W / 2 - it.x * vs, vy = top + ah / 2 - it.y * vs; camTo({ x: vx, y: vy, s: vs });
  it.zOpen = aw / (it.bw * vs);
  const g0 = top + ah + gap, g1 = H - bar, band = g1 - g0, gx0 = W * .05, gx1 = W * .95, colW = (gx1 - gx0) / C.length, rowH = band / rows;
  // a window with its picture where there is room, else only its name
  const pics = rowH >= Math.min(150, colW * .8) * .62 + 24, ww = Math.min(150, colW * .82, pics ? (rowH - 24) / .55 : 200);
  it.chips = !pics;
  it.zNode = ww / (150 * vs);
  const used = new Set(); it.members = []; it.inst = {};
  C.forEach((col, ci) => col.forEach((n, ri) => {
    const sx = gx0 + colW * (ci + .5), sy = g0 + band / 2 + (ri - (col.length - 1) / 2) * rowH, tx = (sx - vx) / vs, ty = (sy - vy) / vs;
    let m = byKey[n[1]];
    if (m && !used.has(m)) { used.add(m); m.tx = tx; m.ty = ty; it.members.push(m); }
    else { const e = document.createElement('div'); e.className = 'w b ghost on'; e.innerHTML = `<div class="h" style="--c:${SHELF[m?.fam] || '#939AA7'}"><span class="t">${esc(n[4])}</span></div>${m?.pic ? `<img class="v" alt="" src="${m.pic}">` : ''}`; world.append(e); m = { el: e, x: it.x, y: it.y, tx, ty, z: .2, zt: it.zNode, ghost: true }; ghosts.push(m); }
    it.inst[n[0]] = m;
  }));
  $('studio').href = openHref('example/' + it.ex.k);
  const near = related(it); if (near.length) { zs(); setTimeout(() => say(`${near.map((r) => r.ex.t).join(', ')}: like this one, beside it now`, 3200), 1400); }
  // a little notepad beside the example: what it is, what it is made of, and what to try
  const names = [...new Set(gn.map((n) => n[4]))], pad = $('pad');
  pad.innerHTML = `<p>${esc(it.ex.l || '')}</p><small>${gn.length} nodes · ${it.ex.gw.length} wires</small><p class="made">${names.slice(0, 8).map(esc).join(', ')}${names.length > 8 ? ', …' : ''}</p><small>Open it in the studio: every slider is live, and the result is yours.</small>`;
  // the ground takes on the example's colour: the average of its picture, softly, from the middle (desktop only)
  if (W > 700) { const im = it.el.querySelector('.img img'), c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = c.canvas.height = 8;
    const go = () => { try { c.drawImage(im, 0, 0, 8, 8); const d = c.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } const n = d.length / 4; tint.style.setProperty('--t', `rgb(${r / n | 0},${gg / n | 0},${b / n | 0})`); tint.classList.add('on'); } catch (e) { /* no picture yet */ } };
    im?.complete ? go() : im?.addEventListener('load', go, { once: true }); }
  zs(); reheat(1); hover = null; lit();
  say(`${it.ex.t}: ${gn.length} nodes, ${it.ex.gw.length} wires`);
  window.bbStepIn?.open(it.el.querySelector('.img'), it.ex.k); // rest on the picture: it runs live; click: step inside (stepin.js)
}
function closeDemo(quiet) { if (!open) return; window.bbStepIn?.close(); tint.classList.remove('on'); ghosts.forEach((gh) => gh.el.remove()); ghosts = []; items.forEach((i) => { i.tx = null; }); open = null; ctrl.classList.remove('on'); zs(); targets(); reheat(1); if (!quiet) fitSoon(); }
const edgePh = new Map();
function drawGraph(wire, pulse, t, grow) {
  const s = view.s, A = open, P = (m) => [(m.X ?? m.x) * s + view.x, (m.Y ?? m.y) * s + view.y];
  const ax = A.x * s + view.x, ay = A.y * s + view.y + A.el.offsetHeight * A.z * s / 2;
  for (const [fr, to, ty] of A.ex.gw) {
    const a = A.inst[fr], b = to === A.outId ? null : A.inst[to]; if (!a) continue;
    const [x0, y0] = P(a), ww = 150 * (a.z || 1) * s / 2; let x1, y1;
    if (b) { [x1, y1] = P(b); x1 -= 150 * (b.z || 1) * s / 2; } else { x1 = ax; y1 = ay; }
    const col = WIRE[ty] || WIRE.any, depth = A.depth?.[fr] ?? 0;
    const fr2 = grow(depth * .5); wire(x0 + ww, y0, x1, y1, col, 1.4, [7, 5], clk * .025, fr2);
    // where one output feeds several nodes: a small diamond at the split
    if ((A.outs ??= A.ex.gw.reduce((o, [f]) => (o[f] = (o[f] || 0) + 1, o), {}))[fr] > 1 && fr2 > 0) { const r = 3.4; g.setLineDash([]); g.fillStyle = '#FBF8FA'; g.strokeStyle = K; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + ww + 8, y0 - r); g.lineTo(x0 + ww + 8 + r, y0); g.lineTo(x0 + ww + 8, y0 + r); g.lineTo(x0 + ww + 8 - r, y0); g.closePath(); g.fill(); g.stroke(); }
    // the picture runs through the graph: a pulse leaves each node a little after the one before it
    const u = (clk * .00045 - depth * .22) % 1;
    if (u > 0 && fr2 >= 1) { pulse(x0 + ww, y0, x1, y1, u, K, 4.2 * (1 + beat)); pulse(x0 + ww, y0, x1, y1, u, col, 2.8 * (1 + beat)); }
  }
}
function placeCtrl() { const A = open, s = view.s, w = A.bw * A.z * s, h = A.el.offsetHeight * A.z * s, x = A.x * s + view.x, y = A.y * s + view.y; ctrl.classList.add('on'); const side = x + w / 2 + 190 < W; ctrl.classList.toggle('side', side); ctrl.style.left = (side ? x + w / 2 + 12 : Math.max(8, x - w / 2)) + 'px'; ctrl.style.top = (side ? y - h / 2 : Math.min(H - 110, y + h / 2 + 10)) + 'px'; }

// ---- pulse: a beat of its own, with a soft thump (no microphone, so nothing to allow); a sound file dropped on the
// page takes its place, and then the wires and the windows answer that ----
let ac = null, an = null, src = null, buf = null, level = 0, avg = 0, was = 0, next = 0;
const BPM = 108;
async function startSound(file) {
  try {
    ac ??= new AudioContext(); await ac.resume();
    if (!an) { an = ac.createAnalyser(); an.fftSize = 1024; buf = new Float32Array(an.fftSize); }
    stopSource();
    if (file) { const el = new Audio(URL.createObjectURL(file)); el.loop = true; src = ac.createMediaElementSource(el); src.connect(an); src.connect(ac.destination); src.el = el; await el.play(); say(`Listening to ${file.name}`); }
    else { next = ac.currentTime + .05; say('A pulse runs through everything. Drop a sound file on the page and it follows that.', 3600); }
    tools.sound = true; document.querySelector('#bar [data-t=sound]').setAttribute('aria-pressed', true);
  } catch (e) { tools.sound = false; document.querySelector('#bar [data-t=sound]').setAttribute('aria-pressed', false); say('The sound did not start.', 3000); }
}
function stopSource() { if (!src) return; src.disconnect(); src.el?.pause(); src = null; }
function stopSound() { stopSource(); beat = 0; }
// a soft, low thump: a sine that drops in pitch
function thump(at, loud) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(42, at + .18); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(.16 * loud, at + .006); v.gain.exponentialRampToValueAtTime(.0008, at + .32); o.connect(v).connect(ac.destination); o.start(at); o.stop(at + .35); }
function listen() {
  if (!tools.sound) { beat *= .9; return; }
  if (!src) {
    // our own beat: a thump on every count, a stronger one on the first of four
    if (ac.currentTime > next - .03) { const n = Math.round(next * BPM / 60) % 4; thump(next, n ? .55 : 1); setTimeout(() => { beat = n ? .65 : 1; kick(); }, Math.max(0, (next - ac.currentTime) * 1000)); next += 60 / BPM; }
    beat *= .9; return;
  }
  an.getFloatTimeDomainData(buf); let e = 0; for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i];
  level = Math.sqrt(e / buf.length); avg += (level - avg) * .02;
  const hit = clamp((level - avg * 1.35) / (avg + .01), 0, 1);
  beat = Math.max(beat * .9, hit);
  if (beat > .5 && was <= .5) kick();
  was = beat;
}
// on a beat: in the swarm everything jumps away from the middle, in the register some windows jump and light up
function kick() {
  if (lens === 'swarm') { items.forEach((it) => { const d = Math.hypot(it.x, it.y) + 1; it.vx += it.x / d * .8 * beat; it.vy += it.y / d * .8 * beat; }); return; }
  const seen = items.filter((i) => !i.el.classList.contains('dim') && i.tier !== 'c' && i !== open);
  for (let n = 0; n < 7 && seen.length; n++) { const it = seen[Math.floor(Math.random() * seen.length)]; it.vy -= 6; ping(it); }
  reheat(.25);
  if (tools.rain) for (let i = 0; i < 18 && balls.length; i++) Object.assign(ball(balls[Math.floor(Math.random() * balls.length)]), { y: -10, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3 });
}
stage.addEventListener('dragover', (e) => { e.preventDefault(); });
stage.addEventListener('drop', (e) => { e.preventDefault(); const file = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('audio/')); if (file) startSound(file); });

// ---- camera ----
let cam = null, follow = 0, followAt = 0, fitT0 = 0, fitWay = 0, fitFrom = 1;
// the camera fills the screen with what is ordered: the height (or the width) of everything that is not pushed back
// It lands once (B, 26 Dec): the glide starts softly and is slow, so the cards that still find their places have about
// arrived when it does; and once it went one way it does not come back for a few per cent, which read as a hiccup.
function fitStep(t) {
  // (a few loose ones far out do not count: the edges are taken a little inside the outermost)
  const xs = [], ys = [];
  for (const i of items) { if (i.zt < .9) continue; const x = i.tx ?? i.x, y = i.ty ?? i.y, w = i.bw * i.zt / 2, h = (i.el.offsetHeight || i.bw * .9) * i.zt / 2; xs.push(x - w, x + w); ys.push(y - h, y + h); }
  if (xs.length < 4) return; xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
  const q = (a, f) => a[Math.floor(f * (a.length - 1))], x0 = q(xs, .03), x1 = q(xs, .97), y0 = q(ys, .03), y1 = q(ys, .97); const top = 60, bot = fam ? 130 : 76, side = W > 700 ? 150 : 40, s = clamp(Math.min((H - top - bot) / (y1 - y0), (W - side) / (x1 - x0)), .06, 1.4); if (!fam && !searchSet && !open && !aboutOn) fitStep.s = s;
  if (!fitT0) { fitT0 = t; fitWay = 0; fitFrom = view.s; }
  const u = clamp((t - fitT0) / (fitSlow ? 1500 : 500), 0, 1), k = u * u * (3 - 2 * u) * (fitSlow ? 1 : 1.5), off = s / view.s - 1; // (slow: the landing of an order; else an answer to a search or a family)
  if (!fitWay && Math.abs(view.s / fitFrom - 1) > .01) fitWay = Math.sign(view.s - fitFrom); // (the way it went)
  if (Math.sign(off) === fitWay || Math.abs(off) > .12 || !fitWay) view.s += (s - view.s) * .04 * k;
  view.x += (W / 2 - (x0 + x1) / 2 * view.s - view.x) * .06 * k; view.y += (top + (H - top - bot) / 2 - (y0 + y1) / 2 * view.s - view.y) * .06 * k;
}
let fitSlow = false;
const fitSoon = (ms = 4000, wait = 0, slow = false) => { cam = null; const t = performance.now(); followAt = t + wait; follow = followAt + ms; fitT0 = 0; fitSlow = slow; };
function camTo(b, ms = 900, out = false) { cam = { a: { ...view }, b, t0: performance.now(), ms, out }; }
function camStep(t) { if (!cam) return; const q = Math.min(1, Math.max(0, t - cam.t0) / cam.ms), e = cam.out ? 1 - (1 - q) ** 4 : q < .5 ? 4 * q * q * q : 1 - ((-2 * q + 2) ** 3) / 2; for (const k of ['x', 'y', 's']) view[k] = cam.a[k] + (cam.b[k] - cam.a[k]) * e; if (q >= 1) cam = null; }
function fit() { W = stage.clientWidth; H = stage.clientHeight; view.s = .04; view.x = W / 2; view.y = H / 2; }
function zoomAt(k, cx, cy) { cam = null; follow = 0; const s = clamp(view.s * k, .07, 2.4); view.x = cx - (cx - view.x) * s / view.s; view.y = cy - (cy - view.y) * s / view.s; view.s = s; }
function loop(t) {
  retire(t);
  clk += Math.min(50, t - (lastT || t)) * (1 + beat * .8); lastT = t;
  if (follow > t && t >= followAt && !cam) fitStep(t);
  if (window.Backdrop) Backdrop.frame(PAPER);   // (also when off: a change lets the old picture go)
  parallax();
  listen(); knobStep(); camStep(t); step(t); draw(t); requestAnimationFrame(loop);
}

// ---- order (one at a time) and instruments ----
function setLens(l, first, quiet) {
  if (open) closeDemo(true);
  if (aboutOn && !first) about(false);
  if (l === 'pattern') pat = lens === 'pattern' ? pat + 1 : 0;
  const from = lens; lens = l; searchSet = null; hier = null;
  document.querySelectorAll('#bar [data-l]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === lens));
  if (lens === 'swarm') { dust = []; for (let i = 0; i < 1400; i++) dust.push({ x: (Math.random() - .5) * 3600, y: (Math.random() - .5) * 2400, vx: 0, vy: 0 }); items.forEach((i) => { i.vx = (Math.random() - .5) * 6; i.vy = (Math.random() - .5) * 6; }); hint.classList.add('on'); camTo({ x: W / 2, y: H / 2, s: first ? Math.min(clamp(H / 2300, .18, .7), Math.max(.06, Math.min((H - 136) / 1600, (W - (W > 700 ? 150 : 40)) / 1800))) : clamp(H / 2300, .18, .7) }, first ? 1600 : 1300, first); } // (first: the register that follows is about 1800 by 1600, and the swarm is not shown from closer than that will be)
  else {
    hint.classList.remove('on');
    if (from === 'swarm') startReveal(ptr.on && ptr.x > 0 ? ptr.x : W / 2, ptr.on && ptr.x > 0 ? ptr.y : H / 2);
    else { reveal = null; items.forEach((i) => { i.el.style.opacity = ''; i.rk = 1; }); f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, fx.width, fx.height); }
    if (from === 'swarm') items.forEach((i) => { i.vx *= .2; i.vy *= .2; });
    fitSoon(lens === 'free' ? 7000 : 5000, from === 'swarm' ? 350 : 0, true);
  }
  zs(); targets(); reheat(1);
  if (!first && !quiet) say({ swarm: 'Swarm: move through it, and the nodes come up', free: 'Register: everything in its place, with what it is used in', families: 'Families: every shelf an island', pattern: ['Pattern: a spiral', 'Pattern: a ring per family', 'Pattern: a wall'][pat % 3] + ' · again for the next' }[lens]);
}
function setTool(k, v) {
  tools[k] = v; document.querySelector(`#bar [data-t=${k}]`).setAttribute('aria-pressed', v);
  if (k === 'rain') { balls = []; f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, fx.width, fx.height); if (v) { rainCols = [L, K, '#9b8f99', L, OR, LAV]; if (lens === 'swarm') setLens('free', true); say('Rain. Click a node for a new shower.'); } else { hier = null; zs(); } }
  if (k === 'sound') { if (v) startSound(); else stopSound(); }
  if (k === 'paint') window.Backdrop?.show(v);
  reheat(.6);
}
document.querySelectorAll('#bar [data-l]').forEach((b) => { b.onclick = () => setLens(b.dataset.l); });
document.querySelectorAll('#bar [data-t]:not([data-t=search])').forEach((b) => { b.onclick = () => (b.dataset.t === 'paint' && window.Backdrop ? nextBackdrop() : setTool(b.dataset.t, !tools[b.dataset.t])); });
// Colour steps through the backgrounds (backgrounds.js), and after the last one it is off
// the brush passes over Patterns (orange, too loud) and Pastel waves (purple, too close to the blue of Silk)
const SKIP_BG = new Set(['patterns', 'gradient']);
function nextBackdrop() { let on = Backdrop.next(); for (let i = 0; on && SKIP_BG.has(Backdrop.list[Backdrop.now]?.key) && i < Backdrop.list.length; i++) on = Backdrop.next(); setTool('paint', on); say(on ? Backdrop.label : 'Painting off', 1600); brushColour(); }
// the brush takes a house colour per background, so it reads as a small menu you step through
const BRUSH = ['#DDFF75', '#FF5C33', '#3B5BFF', '#08090B', '#B07ED6', '#4FB8F0'];
function brushColour() { const b = document.querySelector('#bar [data-t=paint]'); if (!b || !window.Backdrop) return; const c = BRUSH[(Backdrop.now || 0) % BRUSH.length]; b.style.setProperty('--brush', c); b.classList.toggle('darkbrush', ['#3B5BFF', '#08090B'].includes(c)); }
setTimeout(brushColour, 0);
// families: a strip of swatches, and stepping from one to the next
// out of a family (or a search, or a picked node) in place: the windows stay where they are and only grow back
function leaveFam() { window.bbRoute?.hide(); hier = null; searchSet = null; fam = null; syncFam(); zs(); lit(); items.forEach((i) => { if (lens !== 'pattern') i.tx = null; i.vx = i.vy = 0; }); heat = Math.min(heat, .05); }
function setFam(k) {
  if (open) closeDemo(true); if (lens === 'swarm') setLens('free', true); fam = k; searchSet = null; hier = null; syncFam(); zs(); if (lens !== 'pattern') targets(); reheat(.5);   // (a pattern keeps going; it does not start over)
  fitSoon();   // the family fills the screen (or, with none, everything)
}
// the families as a colour card: one gradient through their colours, and a knob that you slide along it; let go and it
// springs to the nearest family, a little past it and back
const knob = { y: 0, v: 0, to: 0, held: false, on: false };
function colourCard() {
  const el = $('fams'), n = FAM.length;
  el.innerHTML = `<div class="strip" style="background:linear-gradient(${FAM.map((k, i) => `${SHELF[k]} ${((i + .5) / n * 100).toFixed(1)}%`).join(',')})"></div>${FAM.map((k, i) => `<u style="top:${((i + .5) / n * 100).toFixed(1)}%"></u>`).join('')}<div class="knob"><i></i><span></span></div>`;
  el.setAttribute('role', 'slider'); el.setAttribute('aria-label', 'Family'); el.tabIndex = 0;
  const strip = el.querySelector('.strip'), at = (cy) => { const r = strip.getBoundingClientRect(); return clamp(cy - r.top, 0, r.height); }, which = (y) => FAM[clamp(Math.floor(y / strip.clientHeight * n), 0, n - 1)];
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); knob.held = true; knob.on = true; el.classList.add('held'); knob.y = at(e.clientY); knob.v = 0; showKnob(which(knob.y)); });
  el.addEventListener('pointermove', (e) => { if (!knob.held) return; knob.y = at(e.clientY); showKnob(which(knob.y)); });
  const done = () => { if (!knob.held) return; knob.held = false; el.classList.remove('held'); const k = which(knob.y); setFam(k === fam && Math.abs(knob.y - famY(k)) < 4 ? null : k); };
  // let go wherever the button comes up, also outside the card or the window, so the card never keeps the pointer
  el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done); el.addEventListener('lostpointercapture', done); addEventListener('pointerup', done); addEventListener('blur', done);
  el.addEventListener('keydown', (e) => { const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); setFam(FAM[((fam ? FAM.indexOf(fam) : -1) + d + n) % n]); });
}
const famY = (k) => (FAM.indexOf(k) + .5) / FAM.length * ($('fams').querySelector('.strip')?.clientHeight || 264);
function showKnob(k) { const el = $('fams'); el.classList.toggle('on', knob.on); el.style.setProperty('--k', SHELF[k] || '#fff'); el.querySelector('.knob span').textContent = k ? `${k} · ${items.filter((i) => i.fam === k && !i.demo).length}` : ''; el.setAttribute('aria-valuetext', k || 'all'); }
function knobStep() {
  const el = $('fams'); if (!el.firstChild) return;
  if (!knob.held) { knob.v = knob.v * .8 + (knob.to - knob.y) * .14; knob.y += knob.v; }
  el.querySelector('.knob').style.transform = `translateY(${knob.y.toFixed(1)}px)`;
}
function syncFam() {
  if (fam) { knob.on = true; knob.to = famY(fam); showKnob(fam); } else { knob.on = false; showKnob(null); }
  if (fam) { const i = FAM.indexOf(fam); famlab.innerHTML = `<button data-d="-1" aria-label="Previous family">←</button><b style="--c:${SHELF[fam]}">${fam}</b><span>${items.filter((x) => x.fam === fam).length} nodes</span><button data-d="1" aria-label="Next family">→</button><button class="x" aria-label="Leave the family">×</button>`; famlab.classList.add('on'); famlab.querySelectorAll('button[data-d]').forEach((b) => { b.onclick = () => setFam(FAM[(i + +b.dataset.d + FAM.length) % FAM.length]); }); famlab.querySelector('.x').onclick = leaveFam; }
  else famlab.classList.remove('on');
}
// search: what matches comes forward
const words = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(the|and|that|with|make|from|into|for|are|its|this)$/.test(w));
// A node is found by its other names as well (the "also" of its definition, the list the studio searches by): Vellum
// finds Cloth, Pyro finds Smoke. A recipe is no window here: its names find the examples that are built with it.
const said = (i) => i.said || (i.said = words(i.demo ? i.ex.l + ' ' + i.ex.t + ' ' + recipes.filter((r) => i.ex.u.includes(r.k)).map((r) => r.t + ' ' + r.a.join(' ')).join(' ') : i.n.t + ' ' + i.n.s + ' ' + (i.n.a || []).join(' ')));
const found = (text, among = items) => { const q = words(text); return q.length ? among.filter((i) => q.some((w) => said(i).some((x) => x.startsWith(w.slice(0, 5))))) : []; };
// Suggestions under the field: a few words to begin with, and while you type the names that begin so. A name from
// another tool says where it leads ("Vellum → Cloth"). A click searches for it.
const START = ['smoke', 'letters', 'glass', 'cloth', 'particles', 'water', 'light', 'sound', 'camera', 'paint'];
let names = null;
const allNames = () => names || (names = [
  ...items.map((i) => ({ say: i.demo ? i.ex.t : i.n.t, to: i.demo ? i.ex.t : i.n.t, n: i.demo ? 3 : i.n.n })),
  ...recipes.map((r) => ({ say: r.t, to: r.t, n: 2 })),
  ...items.filter((i) => !i.demo).flatMap((i) => (i.n.a || []).map((a) => ({ say: a, to: i.n.t, n: i.n.n, other: true }))),
  ...recipes.flatMap((r) => r.a.map((a) => ({ say: a, to: r.t, n: 1, other: true }))),
]);
function suggest() {
  const box = $('sug'), typed = $('q').value.trim().toLowerCase();
  let list;
  if (typed.length < 2) list = START.filter((w) => found(w).length || found(w, reserve).length).map((w) => ({ say: w, to: w }));
  else {
    const fits = (s) => { const l = s.toLowerCase(); return l.startsWith(typed) ? 2 : l.split(/[^a-z0-9]+/).some((x) => x.startsWith(typed)) ? 1 : 0; };
    const seen = new Set();
    list = allNames().map((x) => ({ ...x, f: fits(x.say) })).filter((x) => x.f && (x.other || x.say.toLowerCase() !== typed))
      .sort((a, b) => (a.other ? 1 : 0) - (b.other ? 1 : 0) || b.f - a.f || b.n - a.n || a.say.length - b.say.length)
      .filter((x) => { const k = x.to.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
  }
  box.textContent = '';
  for (const x of list) {
    const b = document.createElement('button'); b.type = 'button';
    if (x.other) { const s = document.createElement('span'); s.textContent = x.say + ' → '; b.append(s, x.to); } else b.textContent = x.say;
    b.onclick = () => { $('q').value = x.to; search(); $('q').focus(); };
    box.append(b);
  }
}
function search() {
  suggest();
  const q = words($('q').value); if (!q.length) { searchSet = null; zs(); return; }
  if (open) closeDemo(true); if (lens === 'swarm') setLens('free', true);
  const m = found($('q').value), aside = found($('q').value, reserve).slice(0, 8);
  if (aside.length) { const n = m.length || 1; bring(aside, { x: m.reduce((s, i) => s + i.x, 0) / n, y: m.reduce((s, i) => s + i.y, 0) / n }); m.push(...aside); }
  searchSet = new Set(m); zs(); reheat(.6); fitSoon(); say(m.length ? `${m.length} found` : 'Nothing by that name. Try one of the words below.', m.length ? 1500 : 2600);
}
$('q').addEventListener('input', search);
$('q').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { $('q').value = ''; searchSet = null; zs(); $('bar').classList.remove('search'); } });
document.querySelector('#bar [data-t=search]').onclick = () => { const on = $('bar').classList.toggle('search'); document.querySelector('#bar [data-t=search]').setAttribute('aria-pressed', on); if (on) { $('q').focus(); suggest(); } else { $('q').value = ''; searchSet = null; zs(); } };
$('close').onclick = () => closeDemo();
// the "?": what this is, where to go, and why (a small pixelated picture until there is a film)
function about(v = $('about').hidden) {
  $('about').hidden = !v; $('qm').setAttribute('aria-expanded', v); $('qm').setAttribute('aria-pressed', v);
  if (v !== aboutOn) {
    aboutOn = v; if (v) { if (open) closeDemo(true); if (lens === 'swarm') setLens('free', true); hier = null; searchSet = null; fam = null; syncFam(); zs(); }
    targets(); reheat(1); fitSoon();
  }
  if (v && !about.drawn) { about.drawn = true; const im = new Image(); im.onload = () => { const c = $('me').getContext('2d'); c.drawImage(im, 0, 0, 32, 18); }; im.src = exSmall('hair'); }
}
$('qm').onclick = () => about();

function click(it) {
  if (aboutOn) about(false);
  if (lens === 'swarm') { setLens('free'); return; }
  if (tools.rain && !it.demo) { hier = new Set(it.nb); hier.root = it; zs(); balls = []; rainCols = [SHELF[it.fam], L, K, SHELF[it.fam], LAV]; reheat(.8); say(`A new shower around ${it.n.t}`); return; }
  if (it.demo) { if (open !== it) openDemo(it); return; }
  if (open) closeDemo(true); searchSet = null; hier = new Set(it.nb); hier.root = it; hier.routed = !!window.bbRoute && W > 600; zs(); reheat(.6);
  if (window.bbRoute) { bbRoute.show(it); return; }   // (route.js: a card with what it does, its examples and its neighbours; the tree stays where it is)
  const zs2 = Math.max(view.s, .7); camTo({ x: W / 2 - it.x * zs2, y: H / 2 - it.y * zs2, s: zs2 });
  say(`${it.n.t} · ${it.n.g} · in ${it.deg} examples`);
}

// ---- pointer: pan, pinch, wheel, drag, colour ----
let downs = new Map(), moved = 0;
const toWorld = (cx, cy) => { const r = stage.getBoundingClientRect(); return [cx - r.left, cy - r.top, (cx - r.left - view.x) / view.s, (cy - r.top - view.y) / view.s]; };
stage.addEventListener('pointermove', (e) => {
  const [x, y, wx, wy] = toWorld(e.clientX, e.clientY); ptr.vx = x - ptr.x; ptr.vy = y - ptr.y;
  if (tools.paint && ptr.on && window.Backdrop && downs.size < 2 && !e.target.closest('.ui')) { const sp = Math.hypot(ptr.vx, ptr.vy); if (sp > .5 && sp < 400) Backdrop.stroke(...inPar(ptr.x, ptr.y), ...inPar(x, y), clamp(16 + sp * .9, 18, 60) * clamp(W / 1000, .4, 1), inkNow()); }   // (a finger on a phone paints a thinner line)
  Object.assign(ptr, { x, y, wx, wy, on: true });
});
stage.addEventListener('pointerleave', () => { ptr.on = false; });
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.ui,a')) return; try { stage.setPointerCapture(e.pointerId); } catch {}
  // with a background to paint, a drag on the ground paints and the tree stays; Shift, the right button or two fingers move it
  downs.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: !(tools.paint && window.Backdrop) || e.shiftKey || e.button === 2 }); moved = 0;
  const w = e.target.closest('.w'); drag = w ? items.find((i) => i.el === w) || null : null; stage.classList.add('drag');
});
stage.addEventListener('pointermove', (e) => {
  if (!downs.has(e.pointerId)) return; const p = downs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
  if (downs.size === 2) { const [a, b] = [...downs.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y), m0x = (a.x + b.x) / 2, m0y = (a.y + b.y) / 2; p.x = e.clientX; p.y = e.clientY; const [c, d] = [...downs.values()], d1 = Math.hypot(c.x - d.x, c.y - d.y), r = stage.getBoundingClientRect(); if (lens === 'swarm') { setLens('free'); return; } cam = null; follow = 0; view.x += (c.x + d.x) / 2 - m0x; view.y += (c.y + d.y) / 2 - m0y; zoomAt(d1 / d0, (c.x + d.x) / 2 - r.left, (c.y + d.y) / 2 - r.top); return; }   // two fingers move and zoom the tree; one finger only paints when there is colour
  p.x = e.clientX; p.y = e.clientY;
  if (lens === 'swarm') return;   // in the swarm a finger stirs, it does not move the view
  if (drag && moved > 6 && !open) { drag.x += dx / view.s; drag.y += dy / view.s; drag.fvx = (drag.fvx || 0) * .5 + dx / view.s * .5; drag.fvy = (drag.fvy || 0) * .5 + dy / view.s * .5; drag.ft = performance.now(); reheat(.3); } else if ((!drag || open) && p.pan && moved > 10) { cam = null; follow = 0; view.x += dx; view.y += dy; }
});
const up = (e) => {
  if (!downs.has(e.pointerId)) return; downs.delete(e.pointerId); if (downs.size) return; stage.classList.remove('drag');
  if (moved <= 6 && aboutOn && !drag) about(false);
  else if (moved <= 6) { if (drag) click(drag); else if (open) closeDemo(); else if (hier || searchSet || fam) leaveFam(); }   // (a click on the ground lets go of what was picked, and moves nothing else: you may be painting)
  if (drag && moved > 6 && !open && performance.now() - (drag.ft || 0) < 80) { const k = clamp(60 / (Math.hypot(drag.fvx, drag.fvy) + .01), 0, 1); drag.vx = drag.fvx * Math.min(1, k * 1.5); drag.vy = drag.fvy * Math.min(1, k * 1.5); drag.fling = 90; reheat(.8); }
  if (drag) drag.fvx = drag.fvy = 0;
  drag = null;
};
stage.addEventListener('contextmenu', (e) => { if (!e.target.closest('.ui,a')) e.preventDefault(); });
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', (e) => { e.preventDefault(); if (lens === 'swarm') { if (e.deltaY < 0) setLens('free'); return; }
  // far out of the register, it lets go and becomes the swarm again
  if (e.deltaY > 0 && !open && !fam && !aboutOn && !searchSet && fitStep.s && view.s < fitStep.s * .45) { setLens('swarm'); return; } const r = stage.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * .0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === '?') about();
  if (e.key === 'Escape') { if (!$('about').hidden) about(false); else if (open) closeDemo(); else if (fam) leaveFam(); }
  if (fam && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const i = FAM.indexOf(fam); setFam(FAM[(i + (e.key === 'ArrowRight' ? 1 : -1) + FAM.length) % FAM.length]); }
});
bg.after(tint);
if (new URLSearchParams(location.search).get('wm') === 'right') stage.classList.add('wmright');
Promise.all([fetch('data.json').then((r) => r.json()), fetch(STUDIO + 'thumbs-baked.json').then((r) => r.json()).then((t) => t.pictures || {}).catch(() => ({}))])
  .then(build).catch((e) => { say('The register did not load', 0); console.error(e); });
// what route.js (from a node to a demo) may see and do of this page
window.bbHomeApi = { get items() { return items; }, get reserve() { return reserve; }, get byKey() { return byKey; }, get edges() { return edges; }, get view() { return view; }, get W() { return W; }, get H() { return H; },
  get cam() { return cam; }, set cam(v) { cam = v; }, get follow() { return follow; }, set follow(v) { follow = v; },
  world, camTo, openDemo, click, leaveFam, travelTo, esc, SHELF, exSmall, exPic, LIBRARY, clamp };
}
