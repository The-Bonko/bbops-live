// bbops live studio: the masks of a Layout by hand, on the canvas itself.
//
// While a Layout is selected its masks lie over the picture. A click chooses one and shows a bar with what can be done
// with it; a drag brings it to the side of another mask (or, in the middle, swaps the two); the grip in its corner makes
// it smaller. A detail follows the hand and holds to the nearest corner. A node is dragged into a mask from its badge
// ("in picture") or from the list in the panel of the Layout: in the middle it fills the mask, near a corner it gets a
// detail of its own there. What every change does to the text of the Layout is in maskedit.js.
//
//   build(n, f)    the outlines, names and borders, for gizmo.js     rest()       no Layout is selected
//   take(e)        a press on the empty graph over the canvas        hover(e)     the same, only looking
//   carry(e, id)   a node is dragged to a mask                       panel(id)    arrangements to begin with, and the nodes

import { baseOf, blockList, keyOf, pinOf, PINS, readLayout, solveLayout, tallOf, writeLayout } from '../runtime/src/graph/layout.js';
import { PORT } from '../runtime/src/graph/types.js';
import { HUG, STACKS, secondOf, addDetail, dropMask, followMasks, freeName, landContent, landMask, maskAt, nameMask, px, restDetail, setDetail, shapeMask, solved, splitMask, stackMasks, toPlace, treeOf } from './maskedit.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}, text = '') => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text) n.textContent = text; return n; };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const ICON = {
  right: '<svg viewBox="0 0 16 12"><rect x="1" y="1" width="14" height="10" rx="1.5"/><path d="M8 1v10"/></svg>',
  bottom: '<svg viewBox="0 0 16 12"><rect x="1" y="1" width="14" height="10" rx="1.5"/><path d="M1 6h14"/></svg>',
  detail: '<svg viewBox="0 0 16 12"><rect x="1" y="1" width="14" height="10" rx="1.5"/><path d="M9 6.5h4v2.5H9z"/></svg>',
};
const SLOP = 4; // so far a press may move and still be a click

// api: editor(), layouts() (all of them as they are now, with inTall), view() the canvas in CSS pixels, frame() where it
// is on the screen (gizmo.js), hug, taken() what the nodes say in "in", placeable() the nodes of this level that can
// stand in a mask, behind(): the graph lies over the picture, redraw(), live(id, k, text) and done(id): a drag that only
// changes numbers, commit(): the graph is another one.
export function createMasks(host, api) {
  const bar = el('div', { className: 'maskbar', hidden: true }), over = sv('svg', { class: 'gizmo maskdrop' });
  host.append(over, bar);
  let shown = null; // the Layout that is drawn: { id, l, inTall, got, f }
  let sel = null;   // the mask that is chosen: { id, key }
  let drag = null, barFor = '', barKey = '', under = '';

  const nodeOf = (id) => api.editor().graph.nodes[id];
  const textsOf = (id) => { const n = nodeOf(id), d = api.editor().def(id).params, others = api.layouts().filter((l) => l.id !== api.editor().level.prefix + id).flatMap((l) => blockList(l.rows, l.tall, l.tablet)); return { rows: n.params?.rows ?? d.rows.v, tall: n.params?.tall ?? '', tablet: n.params?.tablet ?? '', others }; };
  const namesOf = (p) => blockList(p.rows, p.tall, p.tablet);
  const saidOf = (id, key) => { const p = textsOf(id), names = namesOf(p); return names.find((n) => keyOf(n) === key) || key; };
  const at = (e, f) => { const h = host.getBoundingClientRect(); return [(e.clientX - h.left - f.l) / f.k, (e.clientY - h.top - f.t) / f.k]; };
  const chosen = () => (shown && sel?.id === shown.id && shown.got.items.has(sel.key) ? sel.key : '');

  // ---- what is drawn
  // The Layout as it is in the picture now: its text from the graph, its numbers and what moves it from the page.
  // With a tablet arrangement the page says where it is from 0 (first) by 0.5 (tablet) to 1 (tall): here "at" is how far
  // it is from the first one to the one that is drawn, so it is 1 there (between two there are no borders to take).
  // inTall (in shown, drag): false for the first arrangement, else the text of the one that is drawn, 'tall' or 'tablet'.
  const layoutOf = (n) => {
    const v = (k) => n.node.params?.[k] ?? n.def.params[k]?.v, second = n.second || 'tall', now = n.map ? null : api.now(n.id), mid = String(v('tablet') ?? '').trim();
    const at = now && mid && typeof now.at === 'number' ? (second === 'tablet' ? 1 - Math.min(1, Math.abs(now.at - 0.5) * 2) : n.tall ? 1 - Math.min(1, (1 - now.at) * 2) : Math.min(1, now.at * 2)) : now?.at;
    return { rows: v('rows'), tall: v('tall') ?? '', tablet: v('tablet') ?? '', toward: mid ? 'tablet' : 'tall', gap: v('gap'), pad: v('pad'), inset: v('inset'), ...now, ...(at === undefined ? null : { at }) };
  };
  // The part of a mask that is on the canvas, or null: one that flows is over the edge for a while.
  const seen = ([x, y, w, h], [W, H]) => { const l = Math.max(0, x), t = Math.max(0, y), r = [l, t, Math.min(W, x + w) - l, Math.min(H, y + h) - t]; return r[2] > 0 && r[3] > 0 ? r : null; };
  function build(n, f) {
    const l = layoutOf(n), moving = !!l.move;
    const inTall = drawnOf(n, l), got = solved(l, inTall, f.css, api.hug), text = textOf(l, inTall), own = !n.map;
    shown = own ? { id: n.id, l, inTall, got, f } : null;
    const key = chosen(), used = own && api.taken(), shapes = [], parts = [], rect = (r, more = {}) => sv('rect', { x: f.l + r[0] * f.k, y: f.t + r[1] * f.k, width: Math.max(0, r[2] * f.k), height: Math.max(0, r[3] * f.k), ...more });
    if (own && !api.behind()) for (const [k, it] of got.items) if (!it.kind) { const r = seen(got.cells.get(k) || got.blocks.get(k), f.css); if (!r) continue; const hit = rect(r, { class: 'gmaskhit' }); hit.addEventListener('pointerdown', (e) => { if (take(e, k)) { e.preventDefault(); e.stopPropagation(); } }); parts.push(hit); }
    if (own && got.cells.has(key)) parts.push(rect(got.cells.get(key), { class: 'gmaskcell' }));
    for (const [k, full] of got.blocks) {
      const r = seen(full, f.css); if (!r) continue;
      const it = got.items.get(k), name = namesOf(l).find((x) => keyOf(x) === k) || it?.name || k;
      shapes.push(rect(r, { 'data-mask': k })); if (k === under) shapes.at(-1).classList.add('over');
      if (own && k === key) parts.push(rect(r, { class: 'gmaskon' }));
      const empty = own && it && !it.kind && !used.has(k) && !used.has(baseOf(k));
      const label = sv('text', { x: f.l + r[0] * f.k + 7, y: f.t + r[1] * f.k + 17, class: 'gnote' }, name); if (empty) label.append(sv('tspan', { class: 'dim' }, ' · empty'));
      parts.push(label);
    }
    edgesOf(text, l, f).forEach((e, i) => {
      const a = e.from * f.k, b = e.to * f.k, m = e.at * f.k, line = sv('line', { ...(e.axis === 'x' ? { x1: f.l + m, x2: f.l + m, y1: f.t + a, y2: f.t + b } : { x1: f.l + a, x2: f.l + b, y1: f.t + m, y2: f.t + m }), class: `border ${e.axis}`, 'data-h': 'edge' + i });
      line.append(sv('title', {}, 'Drag this border: the two masks beside it change, the others stay')); parts.push(line);
    });
    const it = got.items.get(key);
    if (it && !it.kind && it.size?.unit !== 'hug' && seen(got.blocks.get(key), f.css)) {
      const g = gripOf(it, got.blocks.get(key)), c = sv('rect', { x: f.l + g.at[0] * f.k - 6, y: f.t + g.at[1] * f.k - 6, width: 12, height: 12, rx: 3, class: 'gmaskgrip', style: `cursor:${g.q[0] * g.q[1] >= 0 ? 'nwse' : 'nesw'}-resize` });
      c.append(sv('title', {}, it.detail ? 'Its size (Shift keeps the proportions)' : 'Smaller than its place (Shift keeps the proportions)'));
      c.addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); e.stopPropagation(); begin(e, { grip: true, key }); } }); parts.push(c);
    }
    if (own) drawBar(moving); else rest();
    if (own && moving && drag?.moved && drag.last && drag.id === n.id && !drag.grip && !drag.it.detail) moveMaskTo(drag.last); // the hand stands still, the masks do not
    return { shapes, handles: [], parts };
  }
  // The arrangement that is in the picture as a text with a line for each of its masks, and the borders as they stand in it.
  const drawnOf = (n, l) => { const sec = n.second || 'tall'; return n.tall && tallOf(l.rows, l[sec] ?? '') ? sec : false; };
  const textOf = (l, inTall) => (inTall ? { key: secondOf(inTall), text: writeLayout(treeOf(l, inTall), { than: readLayout(l.rows).root.details.filter((d) => !d.first) }) } : { key: 'rows', text: l.rows });
  const edgesOf = ({ text }, l, f) => (l.at > 0 && l.at < 1 ? [] : solveLayout(readLayout(text).root, f.css, l.gap, l.pad, api.hug, l.inset, l.move).edges);
  const border = (n, f, i) => { const l = layoutOf(n), t = textOf(l, drawnOf(n, l)); return { ...t, edge: edgesOf(t, l, f)[i] }; };
  // The corner that sizes it: across from the side it holds to.
  function gripOf(it, r) {
    const pin = it.detail ? it.pin : it.at?.pin || 'left top', q = pinOf(pin) || [0, 0], to = q.map((x) => (x > 0 ? -1 : 1));
    return { pin, q: to, held: q, at: [r[0] + (to[0] > 0 ? r[2] : 0), r[1] + (to[1] > 0 ? r[3] : 0)] };
  }
  function rest() { if (shown && !drag) sel = null; if (!drag) shown = null; bar.hidden = true; barFor = ''; }

  // ---- the bar
  // While the masks move it stays where it came up: buttons that run away cannot be pressed.
  function drawBar(moving = false) {
    const key = chosen(), it = key && shown.got.items.get(key);
    if (!it || it.kind || drag?.moved) { bar.hidden = true; barFor = ''; return; }
    const stays = moving && !bar.hidden && barKey === key;
    barKey = key;
    const { id, f, got } = shown, p = textsOf(id), sig = JSON.stringify([id, key, p.rows, p.tall, p.tablet, shown.inTall, nodeOf(id).params?.block]);
    bar.hidden = false;
    if (sig !== barFor && !bar.contains(document.activeElement)) { barFor = sig; fillBar(id, key, it); }
    if (stays) return;
    const r = got.blocks.get(key), h = host.getBoundingClientRect(), x = f.l + r[0] * f.k, y = f.t + r[1] * f.k, w = bar.offsetWidth, high = bar.offsetHeight;
    const top = y - high - 6 >= f.t ? y - high - 6 : r[3] * f.k > high + 60 ? y + 26 : Math.min(h.height - high - 6, y + r[3] * f.k + 8);
    let left = Math.max(6, Math.min(h.width - w - 6, x));
    for (const p of document.querySelectorAll('.nodefloat:not([hidden])')) { // beside a panel, not under it
      const q = p.getBoundingClientRect(), a = q.left - h.left, b = q.right - h.left;
      if (left < b && left + w > a && top < q.bottom - h.top && top + high > q.top - h.top) left = a - w - 8 >= 6 ? a - w - 8 : Math.min(b + 8, h.width - w - 6);
    }
    bar.style.left = left + 'px'; bar.style.top = top + 'px';
  }
  function fillBar(id, key, it) {
    const go = (work) => () => apply(id, work(textsOf(id), shown.inTall)), said = saidOf(id, key), out = keyOf(nodeOf(id).params?.block) === key && !!nodeOf(id).params?.block;
    const button = (label, title, onclick, on = null, icon = '') => { const b = el('button', { type: 'button', title, onclick, className: on ? 'on' : '' }); if (icon) b.innerHTML = icon; else b.textContent = label; if (on !== null) b.setAttribute('aria-pressed', String(on)); if (icon) b.setAttribute('aria-label', label); return b; };
    const name = el('input', { type: 'text', value: it.said || it.name, spellcheck: false, size: 9, title: 'The name of this mask. A name that is there already makes it a repeat of that one' });
    name.setAttribute('aria-label', 'Name of the mask');
    name.oninput = () => name.classList.remove('wrong');
    name.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); name.blur(); } else if (e.key === 'Escape') { name.value = it.said || it.name; name.blur(); } };
    name.onchange = () => {
      const now = name.value.trim(), p = textsOf(id);
      if (now === (it.said || it.name)) return;
      const r = !p.others.some((o) => baseOf(o) === now.toLowerCase()) && nameMask(p, key, now);
      if (r) apply(id, r); else { name.classList.add('wrong'); name.title = 'A name is one word that starts with a letter, and no other Layout has it'; }
    };
    const pins = (now, put) => el('div', { className: 'pins', title: 'The side or corner it holds to' }, ...PINS.slice(1).map((pin) => { const b = el('button', { type: 'button', className: pin === now ? 'on' : '', title: pin, onclick: put(pin) }); b.setAttribute('aria-label', pin); return b; }));
    const small = !!it.at && !(it.at.w === 100 && it.at.h === 100), tail = [button('Output', out ? 'The outputs of the Layout are about this mask. Click: about all of them' : 'Let the outputs of the Layout (mask, points, x, y, width, height) be about this mask', () => { nodeOf(id).params = { ...nodeOf(id).params, block: out ? '' : said }; api.commit(); }, out), button('×', 'Take this mask away (Delete). What stands in it goes to the canvas', () => remove(id, key))];
    if (it.detail) bar.replaceChildren(name, pins(it.pin, (pin) => go((p, tall) => setDetail(p, tall, key, { pin, off: null }))),
      button('Text height', 'As high as the Text in it', go((p, tall) => setDetail(p, tall, key, { h: it.h.unit === 'hug' ? { ...it.w } : HUG })), it.h.unit === 'hug'),
      button('Into the grid', 'No detail any more, but a mask of the division', go((p) => toPlace(p, key))), ...tail);
    else bar.replaceChildren(name,
      ...(it.size.unit === 'hug' ? [] : [el('div', { className: 'seg' }, button('Fill', 'As large as its place', go((p, tall) => shapeMask(p, tall, key, null)), !small), button('Smaller', 'Smaller than its place: then drag its corner', go((p, tall) => shapeMask(p, tall, key, { w: 60, h: 60, pin: 'middle' })), small))]),
      ...(small ? [pins(it.at.pin, (pin) => go((p, tall) => shapeMask(p, tall, key, { ...it.at, pin })))] : []),
      button('Split into two beside each other', 'Split: an empty mask to the right', go((p, tall) => splitMask(p, tall, key, 'right')), null, ICON.right), button('Split into two above each other', 'Split: an empty mask below', go((p, tall) => splitMask(p, tall, key, 'bottom')), null, ICON.bottom),
      button('Add a detail in its corner', 'A detail: a small mask that holds to a corner of this one', go((p) => addDetail(p, freeName(p, 'corner'), { w: { v: 22, unit: '%' }, inside: said.replace(/ \d+$/, '') })), null, ICON.detail), ...tail);
  }
  function remove(id, key) { sel = null; apply(id, dropMask(textsOf(id), key)); }

  // ---- a change of the whole: the names in the graph go along
  function apply(id, r, more = null) {
    if (!r) return false;
    const node = nodeOf(id), p = textsOf(id), before = namesOf(p), after = namesOf(r.p), to = followMasks(r.map, before, after), lib = api.library();
    const word = (n, k) => { const was = n.params?.[k]; if (!was) return; const now = to.name(was); if (now !== was) n.params[k] = now; };
    (function walk(g) {
      for (const n of Object.values(g.nodes || {})) {
        if (n.type === 'layout') continue;
        const was = n.params?.in;
        if (was && n.copies) { const c = to.copies(was, n.copies); if (c) n.copies = c; else delete n.copies; }
        for (const [k, q] of Object.entries(lib[n.type]?.params || {})) if (q.blocks) word(n, k);
        if (n.graph) walk(n.graph);
      }
    })(api.graph());
    word(node, 'block');
    node.params = { ...node.params, rows: r.p.rows };
    for (const sec of ['tall', 'tablet']) if (r.p[sec]) node.params[sec] = r.p[sec]; else delete node.params[sec];
    more?.(after);
    sel = r.key ? { id, key: r.key } : null; barFor = '';
    api.commit(); return true;
  }

  // ---- the pointer
  const FREE = '.node, .port, .hit, .mark, .minimap, .flag, [data-note], .addmenu, .nedit, button, input, textarea, select';
  function maskUnder(e) {
    if (!shown || !api.behind() || e.target.closest?.(FREE)) return null;
    const [x, y] = at(e, api.frame()), [w, h] = shown.got.view;
    return x < 0 || y < 0 || x > w || y > h ? null : maskAt(shown.got, x, y, { whole: true });
  }
  function take(e, key = maskUnder(e)) {
    if (e.button !== 0 || e.altKey || e.shiftKey || e.ctrlKey || e.metaKey || !shown || api.editor().level.locked) return false;
    if (!key) { if (sel && key === '') { sel = null; api.redraw(); return true; } return false; }
    if (bar.contains(document.activeElement)) document.activeElement.blur();
    begin(e, { key }); return true;
  }
  function hover(e) {
    const key = under = drag ? '' : maskUnder(e) || '';
    for (const r of host.querySelectorAll('[data-mask]')) r.classList.toggle('over', r.dataset.mask === key);
    return !!key;
  }
  function begin(e, what) {
    const { id, l, inTall, got } = shown, f = api.frame(), it = got.items.get(what.key), holder = e.currentTarget?.closest?.('svg') || e.currentTarget;
    drag = { ...what, id, l, inTall, got, it, f, p: { ...textsOf(id) }, r: got.blocks.get(what.key), from: at(e, f), x: e.clientX, y: e.clientY, moved: false, to: null, live: false };
    listen(e, holder, moveMaskTo, dropMaskAt);
  }
  // The pointer stays with this drag, also over the picture (which is a page of its own).
  function listen(e, holder, move, end) {
    try { holder.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
    const stop = (q, keep) => { removeEventListener('pointermove', onMove, true); removeEventListener('pointerup', onUp, true); removeEventListener('pointercancel', onCancel, true); removeEventListener('keydown', onKey, true); over.replaceChildren(); ghost(null); end(q, keep); };
    const onMove = (q) => { if (q.pointerId === e.pointerId) move(q); }, onUp = (q) => { if (q.pointerId === e.pointerId) stop(q, true); }, onCancel = (q) => { if (q.pointerId === e.pointerId) stop(q, false); }, onKey = (q) => { if (q.key === 'Escape') { q.preventDefault(); q.stopImmediatePropagation(); stop(q, false); } };
    addEventListener('pointermove', onMove, true); addEventListener('pointerup', onUp, true); addEventListener('pointercancel', onCancel, true); addEventListener('keydown', onKey, true);
  }
  let label = null;
  function ghost(e, text = '', fits = false) {
    if (!e) { label?.remove(); label = null; return; }
    if (!label) { label = el('div', { className: 'maskghost' }); document.body.append(label); }
    label.textContent = text; label.classList.toggle('fits', fits); label.style.left = e.clientX + 12 + 'px'; label.style.top = e.clientY + 10 + 'px';
  }
  function mark(f, r, more = '') { over.replaceChildren(...(r ? [sv('rect', { x: f.l + r[0] * f.k, y: f.t + r[1] * f.k, width: Math.max(2, r[2] * f.k), height: Math.max(2, r[3] * f.k), rx: 2, class: 'gmaskdrop ' + more })] : [])); }

  function moveMaskTo(e) {
    const d = drag;
    if (!d.moved) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < SLOP) return; d.moved = true; sel = { id: d.id, key: d.key }; bar.hidden = true; }
    d.last = e;
    // The masks as they are now: they can move while the hand holds one.
    const here = shown?.id === d.id ? shown : d, got = here.got, [x, y] = at(e, d.f), l = { ...here.l, ...d.p };
    if (!d.grip && !d.it.detail) {
      const to = landMask(l, d.inTall, got.view, api.hug, d.key, x, y); d.to = to?.done || null;
      ghost(e, to ? `${d.it.said || d.it.name}: ${{ swap: 'swap with', left: 'left of', right: 'right of', top: 'above', bottom: 'below' }[to.side]} ${saidOf(d.id, to.key)}` : d.it.said || d.it.name, !!to); mark(d.f, to?.r, to?.side === 'swap' ? 'swap' : '');
      return;
    }
    const r = d.grip ? sized(d, x, y, e.shiftKey) : setDetail(d.p, d.inTall, d.key, restDetail({ ...got, blocks: new Map(got.blocks).set(d.key, d.r) }, d.key, d.r[0] + x - d.from[0], d.r[1] + y - d.from[1], (l.inset / 100) * Math.min(...got.view), [x, y], 7 / d.f.k));
    if (!r) return;
    // As long as the masks are the same ones the picture goes along; else it waits until the hand lets go.
    d.to = r; const which = d.inTall ? secondOf(d.inTall) : 'rows', same = String(namesOf(r.p)) === String(namesOf(d.p));
    if (same) { d.live = true; mark(d.f, null); ghost(null); api.live(d.id, which, r.p[which]); } else { const s = solved({ ...l, ...r.p }, d.inTall, d.got.view, api.hug); mark(d.f, s.blocks.get(r.key)); ghost(e, d.it.said, true); }
    d.same = same;
  }
  // The corner is pulled: a detail in pixels or in % of its mask, another mask in % of its place.
  function sized(d, x, y, even) {
    const { it, r, got } = d, g = gripOf(it, r), dx = x - d.from[0], dy = y - d.from[1], times = g.held.map((q) => (q ? 1 : 2));
    let w = Math.max(8, r[2] + dx * g.q[0] * times[0]), h = Math.max(8, r[3] + dy * g.q[1] * times[1]);
    if (even) { const k = Math.max(w / r[2], h / r[3]); w = r[2] * k; h = r[3] * k; }
    if (!it.detail) { const c = got.cells.get(d.key) || r; return shapeMask(d.p, d.inTall, d.key, { w: Math.min(100, (w / c[2]) * 100), h: Math.min(100, (h / c[3]) * 100), pin: g.pin }); }
    const home = got.blocks.get(keyOf(it.inside)) || [0, 0, ...got.view], short = Math.min(home[2], home[3]), unit = (l, v) => (l.unit === '%' ? { v: (v / short) * 100, unit: '%' } : l.unit === 'hug' ? l : px(v));
    return setDetail(d.p, d.inTall, d.key, { w: unit(it.w, w), h: unit(it.h, h) });
  }
  function dropMaskAt(e, keep) {
    const d = drag; drag = null;
    if (!d.moved) { if (keep && !d.grip) { sel = sel?.id === d.id && sel.key === d.key ? null : { id: d.id, key: d.key }; api.redraw(); } return; }
    const which = d.inTall ? secondOf(d.inTall) : 'rows';
    if (d.live) { api.live(d.id, which, keep && d.same ? d.to.p[which] : d.p[which]); if (keep && d.same) { sel = { id: d.id, key: d.to.key || d.key }; barFor = ''; api.done(d.id); api.redraw(); return; } }
    if (keep && d.to) apply(d.id, d.to); else { if (d.live) api.done(d.id); api.redraw(); }
  }

  // ---- a node on its way to a mask
  const slug = (s) => String(s || '').trim().toLowerCase().split(/[^a-z0-9_]+/).filter(Boolean)[0]?.replace(/^\d+/, '') || 'detail';
  const layoutsHere = () => { const { prefix } = api.editor().level; return api.layouts().filter((l) => l.id.startsWith(prefix) && api.editor().graph.nodes[l.id.slice(prefix.length)]?.type === 'layout').map((l) => ({ ...l, id: l.id.slice(prefix.length) })); };
  function landingFor(e) {
    const f = api.frame(), [x, y] = at(e, f);
    if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.nodepanel, .nodefloat, #nodepanel, .maskbar')) return null; // over a panel
    for (const l of layoutsHere()) { const got = solved(l, l.inTall, api.view(), api.hug), to = landContent(got, x, y); if (to) return { ...to, l, got, f }; }
    return null;
  }
  // How large a detail starts: a Text as wide as reads well and as high as it needs, anything else a small square.
  const startSize = (node, r) => (node.type === 'text' ? { w: px(Math.min(0.4 * r[2], 320)), h: HUG } : { w: { v: 22, unit: '%' }, h: { v: 22, unit: '%' } });
  function carry(e, id, holder) {
    const node = nodeOf(id), name = node.name || api.editor().def(id).title, x = e.clientX, y = e.clientY;
    let to = null, moved = false;
    listen(e, holder || e.currentTarget, (q) => {
      if (!moved && Math.hypot(q.clientX - x, q.clientY - y) < SLOP) return;
      moved = true; to = landingFor(q);
      const said = to && saidOf(to.l.id, to.key); ghost(q, !to ? name : to.pin ? `${name}: a detail in ${said}, ${to.pin}` : `${name}: in ${said}`, !!to);
      if (to?.pin) { const s = startSize(node, to.r), side = Math.min(to.r[2], to.r[3]), w = s.w.unit === '%' ? s.w.v / 100 * side : s.w.v, h = s.h.unit === '%' ? s.h.v / 100 * side : 48, m = (to.l.inset / 100) * Math.min(...to.got.view), [a, b] = pinOf(to.pin); mark(to.f, [a < 0 ? to.r[0] + m : to.r[0] + to.r[2] - m - w, b < 0 ? to.r[1] + m : to.r[1] + to.r[3] - m - h, w, h]); } else mark(to?.f, to?.r);
    }, (q, keep) => { if (!keep) return; if (!moved) { const key = chosen(); if (key && e.target.closest?.('.maskchips')) place(id, shown.id, key, null); return; } if (to) place(id, to.l.id, to.key, to.pin); });
  }
  function place(id, lay, key, pin) {
    const node = nodeOf(id), d = api.editor().def(id).params, p = textsOf(lay), l = layoutsHere().find((q) => q.id === lay), got = solved(l, l.inTall, api.view(), api.hug), said = saidOf(lay, key), now = keyOf(node.params?.in);
    // It stands alone in a detail: that one goes along, or goes away.
    const mine = now && got.items.get(now)?.detail && api.count(now) < 2 ? now : '';
    const stand = (name) => {
      const put = { in: name }; node.params ||= {};
      const free = (k) => d[k] && !node.keys?.[k] && !node.drives?.[k] && !api.editor().graph.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k);
      if (now !== keyOf(name)) { for (const k of ['x', 'y']) if (free(k)) put[k] = 50; }
      // Letters stand at the side they are set to.
      if (node.type === 'text' && (pin || !pinOf(node.params.pin))) put.pin = { left: 'left', right: 'right' }[node.params.align] || 'middle';
      if (d.fit?.choice?.includes('fill')) put.fit = 'fill';
      if (pin && node.type === 'text' && free('width')) put.width = 100;
      Object.assign(node.params, put);
    };
    const whole = /^(.*) \d+$/.exec(said)?.[1] || said; // in a mask that repeats it stands in every copy
    if (!pin) return key !== now && apply(lay, mine ? dropMask(p, mine) : { p, key, map: new Map(namesOf(p).map((n) => [keyOf(n), keyOf(n)])) }, () => stand(whole));
    if (mine) return apply(lay, setDetail(p, l.inTall, mine, { inside: whole, pin, off: null }));
    const name = freeName(p, slug(node.name || api.editor().def(id).title));
    return apply(lay, addDetail(p, name, { ...startSize(node, got.blocks.get(key)), inside: whole, pin }), () => stand(name));
  }

  // ---- in the panel of the Layout
  function sketch(text) {
    const r = [...solveLayout(readLayout(text).root, [36, 24], 4, 4, () => null, 6).blocks].map(([, [x, y, w, h]]) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1"/>`).join('');
    return `<svg width="36" height="24" viewBox="0 0 36 24">${r}</svg>`;
  }
  function panel(id) {
    const list = api.placeable(), inTall = () => layoutsHere().find((l) => l.id === id)?.inTall;
    const stacks = el('div', { className: 'stacks' }, ...Object.entries(STACKS).map(([name, [rows]]) => el('button', { type: 'button', title: `${name}. What stands in a mask stays; empty masks make place`, ariaLabel: name, innerHTML: sketch(rows), onclick: () => { sel = null; apply(id, stackMasks(textsOf(id), inTall(), name, [...api.taken()].map(baseOf))); } })));
    const chips = el('div', { className: 'maskchips' }, ...list.map(({ id: k, node, def }) => {
      const c = el('button', { type: 'button', title: 'Drag it onto a mask: in the middle it fills the mask, near a corner it becomes a detail there. Or choose a mask and click here' }, el('span', { textContent: node.name || def.title }), ...(node.params?.in ? [el('small', { textContent: node.params.in })] : []));
      c.dataset.node = k; c.addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); carry(e, k, c); } });
      c.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && chosen()) { e.preventDefault(); place(k, shown.id, chosen(), null); } };
      return c;
    }));
    return el('div', { className: 'maskpanel' }, stacks, ...(list.length ? [el('p', { className: 'nodehelp', textContent: 'Drag a node onto a mask' }), chips] : []));
  }

  // Delete and Escape are for the mask that is chosen, before they are for the node.
  addEventListener('keydown', (e) => {
    if (!chosen() || bar.hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || e.ctrlKey || e.metaKey || !document.querySelector('.addmenu')?.hidden) return;
    if (e.key === 'Escape') { sel = null; api.redraw(); } else if (e.key === 'Delete' || e.key === 'Backspace') remove(shown.id, sel.key); else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  for (const type of ['pointerdown', 'wheel', 'dblclick', 'contextmenu']) bar.addEventListener(type, (e) => e.stopPropagation());

  return { build, border, rest, take, hover, carry, panel, get busy() { return !!drag; }, get chosen() { return chosen(); } };
}
