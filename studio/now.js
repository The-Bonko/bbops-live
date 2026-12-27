// bbops live studio — the summary at the top of the context panel: the node you work on, as it is now.
//
// It stands above whatever view is open, for a selected node that gives a field (mono, vector, color):
//
//   the picture and how its numbers are spread, with the lowest, the mean and the highest
//   one observation, when there is something to see ("38% clipped"), with one thing to do about it
//   up to three nodes that fit after it
//   the probe: a point you drag over the picture; every node of the chain says what it is there
//
// All of it is read together, from one and the same step ("together" in runtime/src/studio.js), so what goes into a
// Clamp and what comes out of it can be compared while the picture moves. What is shown follows from the type of the
// wire and from the numbers; a node says nothing about it itself. While the panel is closed nothing is read.
//
//   const now = createNow(root, { reader, editor, spot, onPin, library, changed })
//   now.show(subject)     an output of a node (context.js), or null
//   now.next              the nodes it offers, so the library does not say them again

import { iconOf } from './icons.js';
import { fmt, paint } from './inspect.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const FIELDS = ['mono', 'vector', 'color'];
const PIN = '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 7 4 4H6l4-4zM12 14v7"/></svg>';
const AIM = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>';
const LIME = '#ddff75', GREY = 'rgba(214,219,230,0.62)', BACK = 'rgba(214,219,230,0.2)', RGB = ['rgba(255,110,110,0.6)', 'rgba(120,225,140,0.6)', 'rgba(110,160,255,0.65)'];
const LATELY = 300; // how many steps a curve of the probe goes back
const SEEN = 5; // an observation has to be there this many readings in a row
const short = (v) => (Math.abs(v) >= 1e8 ? fmt(v) : Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(3)).replace('-', '−');
const part = (x) => (x > 0 && x < 0.01 ? '<1%' : Math.round(x * 100) + '%');

export function createNow(root, { reader, editor, spot, onPin, library, changed }) {
  const dot = el('i'), name = el('b'), kind = el('span', { className: 'nkind' });
  const compare = el('button', { type: 'button', className: 'ntext', textContent: 'Compare', title: 'Before and after this node, in one picture. Drag the line' });
  const aim = el('button', { type: 'button', className: 'icon naim', innerHTML: AIM, title: 'Probe: a point on the picture that you drag. Every node of the chain says what it is there', ariaLabel: 'Probe' });
  const pin = el('button', { type: 'button', className: 'icon', innerHTML: PIN, title: 'Pin: keep this output in Inspect while you select something else', ariaLabel: 'Pin this output', onclick: () => subject && onPin(subject) });
  const view = el('canvas', { className: 'npic' }), graph = el('canvas', { className: 'nbars' }), ends = el('div', { className: 'nends' });
  const said = el('div', { className: 'nsaid', hidden: true }), cutLine = el('u', { className: 'ncut' });
  const body = el('div', { className: 'nbody' }, el('div', { className: 'nview' }, view, cutLine), el('div', { className: 'nside' }, el('div', { className: 'nsays' }, said), graph, ends)); // (what is said has its room there always, so nothing below it moves when it comes)
  const next = el('div', { className: 'nnext' }), rows = el('div', { className: 'nrows', hidden: true });
  root.append(el('div', { className: 'nhead' }, dot, name, kind, el('span', { className: 'grow' }), compare, aim, pin), body, next, rows);
  root.hidden = true;

  let subject = null, chain = [], me = -1, pair = null, last = null; // pair: what goes in, when it is of the same type as what comes out
  let place = null, both = false, cut = 0.5, seen = 0, seenKind = '', share = null, drawn = '';
  const past = new Map(); // flat -> [[step, number]], at the place of the probe

  // ---------------------------------------------------------------- what to ask for
  function show(s) {
    const id = s && !s.to && s.flat && FIELDS.includes(s.type) ? s.from[0] : null;
    if (!id || !editor()) { subject = null; last = null; root.hidden = true; reader.together(null); spot.hide(); return; }
    if (subject?.flat.join() !== s.flat.join() || subject.type !== s.type) { last = null; both = false; seen = 0; seenKind = drawn = ''; share = null; said.hidden = true; body.classList.add('wait'); }
    subject = s; root.hidden = false;
    chain = editor().chainOf(id, s.from[1]); me = chain.findIndex((c) => c.id === id);
    const before = chain[me - 1]; pair = before && before.type === s.type ? before : null;
    name.textContent = name.title = chain[me]?.title || s.fromTitle; dot.className = 't-' + s.type; kind.textContent = s.type + (s.label ? ` · ${s.label}` : '');
    if (!pair) both = false;
    compare.hidden = !pair || drawn.startsWith('clip');
    root.classList.toggle('both', both); compare.classList.toggle('on', both); aim.classList.toggle('on', !!place);
    drawNext(); ask();
  }
  function ask() {
    if (!subject) return;
    const key = ({ flat: [node, out] }, full) => ({ node, out, full }), list = [...(pair ? [key(pair, true)] : []), key(subject, true)];
    if (place) for (const c of chain) if (c.flat.join() !== subject.flat.join() && c !== pair) list.push(key(c, false));
    reader.together({ list, at: place, pair: !!pair }, heard, moved);
    if (place) spot.show(place, put); else spot.hide();
  }

  // ---------------------------------------------------------------- what came back
  const find = (m, c) => m.items.find((i) => i.node === c.flat[0] && i.out === c.flat[1]);
  function heard(m) {
    if (!subject) return;
    const out = find(m, subject), into = pair && find(m, pair);
    if (!out) return;
    if (out.missing) { said.hidden = false; said.replaceChildren(el('span', { textContent: 'Cannot be read now' })); delete said.dataset.kind; drawn = 'missing'; last = null; body.classList.add('wait'); return; }
    if (drawn === 'missing') { drawn = ''; said.hidden = true; }
    last = { m, out, into: into && !into.missing ? into : null, clip: m.clip }; body.classList.remove('wait');
    if (place && m.at?.join() === place.join()) for (const c of chain) { const i = find(m, c); if (i?.at) keep(c, m.frame, i); }
    draw(); changed?.(out, m);
  }
  // Another place, answered from what was read last.
  function moved(m) {
    if (!last || !place || m.at.join() !== place.join() || m.values?.length !== last.m.items.length) return;
    m.values.forEach((v, k) => { last.m.items[k].at = v; });
    drawRows(); drawBars();
  }
  const numberOf = (i) => (i.type === 'vector' ? Math.hypot(i.at[0], i.at[1]) : i.type === 'color' ? (i.at[0] + i.at[1] + i.at[2]) / 3 : i.at[0]);
  function keep(c, f, i) {
    const k = c.flat.join('|'); let p = past.get(k) || [];
    if (p.length && f < p.at(-1)[0]) p = []; // the clock went back
    if (p.at(-1)?.[0] === f) p.pop();
    p.push([f, numberOf(i)]); past.set(k, p.filter(([q]) => q > f - LATELY));
  }

  // ---------------------------------------------------------------- drawing
  function sized(cv, w, h) { const d = devicePixelRatio || 1; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); return c; }
  function draw() { if (!last) return; drawSaid(); drawPicture(); drawBars(); drawRows(); }
  const spare = document.createElement('canvas');
  function drawPicture() {
    const { out, into, clip } = last, { w, h } = out.picture;
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    // One scale for both, or the difference would not show.
    const c = view.getContext('2d'), scale = both && into && out.type === 'mono' && out.label !== 'distance' ? [Math.min(0, into.lo[0], out.lo[0]), Math.max(1, into.hi[0], out.hi[0])] : null;
    c.putImageData(paint(out, scale), 0, 0);
    if (!both || !into) return;
    const img = paint(into, scale), px = img.data, a = into.picture.data, x1 = Math.round(cut * w);
    // Before: what is going to be cut off is marked.
    if (clip) for (let k = 0; k < w * h * 4; k += 4) {
      const v = into.type !== 'color' ? [a[k]] : a[k + 3] > 1e-4 ? [0, 1, 2].map((q) => a[k + q] / a[k + 3]) : [clip.lo];
      if (v.some((x) => x < clip.lo - 1e-5 || x > clip.hi + 1e-5)) { px[k] = px[k] * 0.45 + 122; px[k + 1] = px[k + 1] * 0.45 + 140; px[k + 2] = px[k + 2] * 0.45 + 64; }
    }
    spare.width = w; spare.height = h; spare.getContext('2d').putImageData(img, 0, 0);
    if (x1 > 0) c.drawImage(spare, 0, 0, x1, h, 0, 0, x1, h);
    cutLine.style.left = cut * 100 + '%';
  }
  function drawBars() {
    const w = graph.clientWidth, h = graph.clientHeight, { m, out, into, clip } = last;
    if (!w || !h || !m.axis) return;
    const c = sized(graph, w, h), [lo, hi] = m.axis, X = (v) => (v - lo) / (hi - lo) * w;
    // The highest bars are cut a little lower: one full bar (all that was clamped) must not flatten the rest.
    const top = (bars) => { const s = bars.flat().sort((a, b) => b - a), most = s[0] || 1; return Math.min(most, (s[Math.min(4, s.length - 1)] || most) * 1.6); };
    const most = Math.max(top(out.bars), into ? top(into.bars) : 0), bar = w / out.bars[0].length, three = out.bars.length === 3;
    const lay = (bars, colour) => { c.fillStyle = colour; bars.forEach((n, i) => { if (n) { const y = Math.max(1, Math.min(1, n / most) * (h - 3)); c.fillRect(i * bar, h - 1 - y, Math.max(1, bar - 0.75), y); } }); };
    if (three) c.globalCompositeOperation = 'lighter';
    if (into) into.bars.forEach((b) => lay(b, BACK));
    out.bars.forEach((b, i) => lay(b, three ? RGB[i] : GREY));
    c.globalCompositeOperation = 'source-over';
    // What is cut off, in the bars of what goes in.
    if (into && clip && clip.low + clip.high > 0) { const mid = (i) => lo + (i + 0.5) / into.bars[0].length * (hi - lo); into.bars.forEach((b) => lay(b.map((n, i) => (mid(i) < clip.lo || mid(i) > clip.hi ? n : 0)), three ? 'rgba(221,255,117,0.35)' : LIME)); }
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(0, h - 1, w, 1);
    if (place && out.at) { c.fillStyle = '#fff'; c.fillRect(Math.round(Math.max(0, Math.min(w - 1, X(numberOf(out))))), 0, 1, h); }
    const [a, b] = span(out), text = [short(a), out.type === 'mono' ? 'mean ' + short(out.mean[0]) : '', short(b)];
    if (ends.textContent !== text.join('')) ends.replaceChildren(...text.map((t) => el('span', { textContent: t })));
  }
  const span = (m) => (m.type === 'vector' ? m.length : m.type === 'color' ? [Math.min(...m.lo.slice(0, 3)), Math.max(...m.hi.slice(0, 3))] : [m.lo[0], m.hi[0]]);

  // One observation, and only when it has been there for a while.
  function look() {
    const { m, out, clip, into } = last, all = { mono: [0], vector: [0, 1], color: [0, 1, 2] }[out.type];
    if (!out.bad && all.every((k) => out.lo[k] === out.hi[k])) return chain[me - 1] ? { kind: 'flat', text: out.type === 'mono' ? `Flat · ${fmt(out.lo[0])}` : out.type === 'color' ? 'One colour' : 'Flat', to: 'Go to input', go: () => editor().select(chain[me - 1].id) } : null;
    // The mean of the last readings, so the number stands still while the picture moves.
    share = clip && into ? (share === null || m.paused ? [clip.low, clip.high] : [clip.low, clip.high].map((v, i) => share[i] + (v - share[i]) * 0.2)) : null;
    if (!share || share[0] + share[1] < (seenKind === 'clip' ? 0.01 : 0.03)) return null;
    const side = (k, word, at) => (share[k] >= 0.005 ? `${part(share[k])} ${word} ${fmt(at)}` : '');
    return { kind: 'clip', text: `${part(share[0] + share[1])} clipped`, to: both ? 'Close' : 'Compare', go: flip, more: both ? [side(0, 'below', clip.lo), side(1, 'above', clip.hi)].filter(Boolean).join(' · ') : '' };
  }
  function drawSaid() {
    const o = look();
    seen = o && o.kind === seenKind ? seen + 1 : 0; seenKind = o?.kind || '';
    const on = !!o && (seen >= SEEN || last.m.paused), sig = on ? [o.kind, o.text, o.to, o.more].join('|') : '';
    compare.hidden = !pair || on && o.kind === 'clip'; // the observation has that button
    if (sig === drawn) return;
    drawn = sig; said.hidden = !on;
    if (!on) return;
    let b = said.querySelector('button'); // (the same one while only the number changes, so a click is not lost)
    if (!b) said.replaceChildren(el('span'), b = el('button', { type: 'button' }), el('small'));
    said.firstChild.textContent = o.text; b.textContent = o.to; b.onclick = o.go; said.lastChild.textContent = o.more || ''; said.dataset.kind = o.kind;
  }
  function flip() { both = !both && !!pair; root.classList.toggle('both', both); compare.classList.toggle('on', both); draw(); }
  compare.onclick = flip;

  // ---------------------------------------------------------------- what fits after it
  let offers = [], shown = '';
  function drawNext() {
    const f = editor().follows?.(), pool = library();
    offers = f && f.from[0] === subject.from[0] ? f.ids.slice(0, 3) : [];
    const sig = offers.join(); if (sig === shown) return; shown = sig;
    next.hidden = !offers.length;
    next.replaceChildren(...offers.map((t) => el('button', { type: 'button', title: 'Add it behind this node', onclick: () => editor().add(t, undefined, null, true) }, el('i', { innerHTML: iconOf(t) || '' }), pool[t]?.title || t, el('em', { textContent: '+' }))));
    next.querySelectorAll('button').forEach((b, i) => { b.dataset.type = offers[i]; });
  }

  // ---------------------------------------------------------------- the probe
  function put(at) { place = at; aim.classList.add('on'); past.clear(); ask(); }
  aim.onclick = () => { if (!place) { put([0.5, 0.5]); return; } place = null; past.clear(); aim.classList.remove('on'); ask(); draw(); };
  let lines = '';
  function drawRows() {
    rows.hidden = !place;
    if (!place) return;
    const sig = JSON.stringify([chain.map((c) => [c.flat, c.title]), me]);
    if (sig !== lines) {
      lines = sig;
      rows.replaceChildren(...chain.map((c, i) => el('button', { type: 'button', className: i === me ? 'on' : '', title: 'Go to this node', onclick: () => editor().select(c.id) }, el('span', { textContent: c.title }), el('canvas'), el('em'))));
    }
    chain.forEach((c, i) => {
      const item = find(last.m, c), at = item?.at, row = rows.children[i], value = row.lastChild, colour = !!at && item.type === 'color';
      const text = item?.missing ? 'not read' : !at ? '…' : item.type === 'vector' ? `${short(at[0])}  ${short(at[1])}` : colour ? at.slice(0, 3).map((v) => v.toFixed(2)).join(' ') : short(at[0]);
      if (value.textContent !== text) value.textContent = text;
      value.classList.toggle('swatch', colour);
      if (colour) value.style.setProperty('--c', `rgb(${at.slice(0, 3).map((v) => Math.round(255 * Math.min(1, Math.max(0, v)))).join()})`);
      if (i === me) spot.say(at ? text : '');
      const cv = row.children[1], w = cv.clientWidth, h = cv.clientHeight, p = past.get(c.flat.join('|')) || [];
      if (!w) return;
      const q = sized(cv, w, h);
      if (p.length < 2) return;
      const f1 = p.at(-1)[0], lo = Math.min(...p.map((x) => x[1])), hi = Math.max(...p.map((x) => x[1])), flat = hi - lo < 1e-6;
      q.strokeStyle = GREY; q.lineWidth = 1.2; q.beginPath();
      p.forEach(([f, v], k) => { const x = w - 1 - (f1 - f) / LATELY * w, y = flat ? h / 2 : h - 2 - (v - lo) / (hi - lo) * (h - 4); if (k) q.lineTo(x, y); else q.moveTo(x, y); });
      q.stroke();
    });
  }
  // A hand on the small picture: it moves the line of Compare, else it puts the probe there.
  let held = false;
  const hand = (e) => {
    const r = view.getBoundingClientRect(), at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map((v) => Math.min(1, Math.max(0, v)));
    if (!both) put(at); else { cut = at[0]; if (last) drawPicture(); }
  };
  view.addEventListener('pointerdown', (e) => { if (e.button) return; held = true; view.setPointerCapture(e.pointerId); hand(e); });
  view.addEventListener('pointermove', (e) => { if (held) hand(e); });
  for (const end of ['pointerup', 'pointercancel']) view.addEventListener(end, () => { held = false; });
  new ResizeObserver(() => { if (last && !root.hidden) drawBars(); }).observe(graph);

  return {
    show, clear() { place = null; past.clear(); },
    probe: (at) => put(at), // (the menu of a right click on the picture)
    get next() { return root.hidden ? [] : offers; }, get subject() { return subject; },
    // For the tests: what is on screen, and of which step.
    get state() { return last && { frame: last.m.frame, clip: last.clip, axis: last.m.axis, items: last.m.items.map(({ node, out, lo, hi, at }) => ({ node, out, lo, hi, at })) }; },
  };
}

// The point on the picture. frame(): where the picture is on screen; visible(): is it there to be probed.
export function createSpot(host, { frame, visible }) {
  const dot = el('div', { className: 'nspot', hidden: true, title: 'Drag it over the picture' }), text = el('span');
  dot.append(text); host.append(dot);
  let at = null, tell = null, busy = false, off = null; // off: how far the hand is from the middle, while it holds the point
  const clamped = (v) => Math.min(1, Math.max(0, v));
  function lay() {
    busy = false;
    if (!at) return;
    const f = frame(), h = host.getBoundingClientRect();
    dot.hidden = !visible(); dot.classList.toggle('left', at[0] > 0.85);
    dot.style.transform = `translate(${f.left - h.left + at[0] * f.width}px, ${f.top - h.top + at[1] * f.height}px)`;
    wake();
  }
  const wake = () => { if (!busy) { busy = true; requestAnimationFrame(lay); } };
  dot.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault(); e.stopPropagation(); dot.setPointerCapture(e.pointerId); dot.classList.add('held');
    const f = frame(); off = [f.left + at[0] * f.width - e.clientX, f.top + at[1] * f.height - e.clientY];
  });
  dot.addEventListener('pointermove', (e) => { if (!off) return; const f = frame(); tell([clamped((e.clientX + off[0] - f.left) / f.width), clamped((e.clientY + off[1] - f.top) / f.height)]); });
  for (const end of ['pointerup', 'pointercancel']) dot.addEventListener(end, () => { off = null; dot.classList.remove('held'); });
  return {
    show(place, moved) { at = place; tell = moved; wake(); },
    hide() { at = null; off = null; dot.hidden = true; },
    say(t) { if (text.textContent !== t) text.textContent = t; },
  };
}
