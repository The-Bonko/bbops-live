// bbops live — the Menu node: a list of choices, of which one is chosen and one can be folded out.
//
// Its text is the list, one choice a line. What stands further in is folded in under the line above it. Behind " > "
// stands where a choice goes:
//
//   Home > scene Home            a scene of the Scenes (or a state of the Director) that "scene" is wired to
//   Work                         has choices below it, so a click folds it out
//     Smoke > scene 1            a scene by its number; the first is 0
//     Shop > https://…           an address: a real link
//   About                        goes nowhere: only the number changes, for an effect
//
// The words are real elements of the page: buttons and links in a <nav>, so Tab, Enter, Escape and a screen reader
// work, also when the words are not drawn. Without points in "places" they are a bar or a column. With them every
// choice stands on a point: on one of its own when there are enough, else the heads do and the rest hangs below them.
//
// What is open and chosen is worked out here in plain code, at every fixed step, from the pointer and the clicks of
// that step (as a Director does), so a Scenes knows it at the step itself and a second run is the same run. In a still
// image and without a video card there are no steps: then a click counts at once.

import { pane } from '../core/pane.js';
import { anchorIn, screen, within } from './layout.js';
import { STRETCH, familyOf } from './textfit.js';
import { PORT } from './types.js';

export const MOST_ITEMS = 32;
const DT = 1 / 60, NEVER = -1e6;

// ---------------------------------------------------------------- the list
// The text as a tree: [{ label, to, items: [{ label, to }] }], to: the words behind " > ". Lines with # in front are notes.
export function treeOf(text) {
  const out = [];
  for (const raw of String(text ?? '').split('\n')) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const m = /^(\s*)(.*?)(?:\s+>\s+(.*?))?\s*$/.exec(raw), one = { label: m[2], to: m[3] || '' };
    if (m[1] && out.length) out[out.length - 1].items.push(one); else out.push({ ...one, items: [] });
  }
  return out;
}
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const textOf = (tree) => {
  const line = (q, inn) => `${inn}${clean(q.label).replace(/ > /g, ' › ').replace(/^#/, '＃') || 'Item'}${clean(q.to) ? ' > ' + clean(q.to) : ''}`;
  return tree.flatMap((h) => [line(h, ''), ...(h.items || []).map((q) => line(q, '  '))]).join('\n');
};
// Where a choice goes: { kind: 'nothing' | 'scene' | 'link', name }.
export function targetOf(to) {
  const t = clean(to), s = /^scene\s+(.+)$/i.exec(t);
  return !t || /^nothing$/i.test(t) ? { kind: 'nothing', name: '' } : s ? { kind: 'scene', name: s[1] } : { kind: 'link', name: t };
}
// An address that may be a link, or null: a project of somebody else cannot run code on the page.
export function safeLink(name, base = 'https://page.example/') {
  const t = /^www\./i.test(name) ? 'https://' + name : name;
  try { return ['http:', 'https:', 'mailto:', 'tel:'].includes(new URL(t, base).protocol) ? t : null; } catch { return null; }
}
// The choices as a flat list, in the order of their numbers: [{ label, head (the number of the one it is folded in, or -1), kids, to }].
export function itemsOf(text) {
  const out = [];
  for (const h of treeOf(text)) {
    const at = out.length;
    out.push({ label: h.label, head: -1, kids: h.items.length, to: targetOf(h.to) });
    for (const q of h.items) out.push({ label: q.label, head: at, kids: 0, to: targetOf(q.to) });
  }
  return out.slice(0, MOST_ITEMS);
}

// ---------------------------------------------------------------- where it goes
// The scenes a Menu can go to: the names on the Scenes (or the states of the Director) its "scene" is wired to, or null
// when it is wired to none. A scene without a name is ''.
export function scenesFor(graph, id) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [], split = (t) => String(t ?? '').split(',').map((s) => s.trim());
  const ends = wires.filter((w) => w.from[0] === id && w.from[1] === 'scene'), seen = new Set();
  for (const w of ends) {
    const to = nodes[w.to[0]];
    if (!to || seen.has(w)) continue;
    seen.add(w);
    if (to.type === 'null') { ends.push(...wires.filter((x) => x.from[0] === w.to[0])); continue; }
    if (to.type === 'scenes' && w.to[1] === PORT + 'pick') {
      const names = split(to.params?.names), many = Math.max(0, ...wires.filter((x) => x.to[0] === w.to[0] && /^scene\d$/.test(x.to[1])).map((x) => +x.to[1].slice(5) + 1));
      return Array.from({ length: many }, (_, i) => names[i] || '');
    }
    if (to.type === 'director') return split(to.params?.states ?? 'home, one, two').filter(Boolean);
  }
  return null;
}
export function sceneOf(name, scenes) {
  if (!scenes) return -1;
  const k = scenes.findIndex((s) => s && s.toLowerCase() === clean(name).toLowerCase());
  return k >= 0 ? k : /^\d+$/.test(clean(name)) && +name < scenes.length ? +name : -1;
}
// Before the wires into a Scenes and a Director are taken apart: every Menu gets the scenes it can go to. A graph
// without a Menu is given back as it is.
export function resolveMenus(graph) {
  const ids = Object.keys(graph?.nodes || {}).filter((id) => graph.nodes[id].type === 'menu');
  if (!ids.length) return graph;
  return { ...graph, nodes: { ...graph.nodes, ...Object.fromEntries(ids.map((id) => [id, { ...graph.nodes[id], scenes: scenesFor(graph, id) }])) } };
}
// What the runtime needs of one Menu: its choices with the number of their scene and their address, and what is wrong.
export function menuOf(id, text, scenes, start) {
  const wrong = [], items = itemsOf(text).map((q) => {
    if (q.kids) return { ...q, scene: -1, href: null };
    const scene = q.to.kind === 'scene' ? sceneOf(q.to.name, scenes) : -1, href = q.to.kind === 'link' ? safeLink(q.to.name) : null;
    if (q.to.kind === 'scene' && !scenes) wrong.push(`"${q.label}" goes to a scene, and "scene" is not wired: wire it into the "pick" of a Scenes`);
    else if (q.to.kind === 'scene' && scene < 0) wrong.push(`"${q.label}" goes to a scene "${q.to.name}", and there is none with that name or number`);
    if (q.to.kind === 'link' && !href) wrong.push(`"${q.label}": ${q.to.name.slice(0, 60)} is no address a link can go to`);
    return { ...q, scene, href };
  });
  const all = treeOf(text).reduce((n, h) => n + 1 + h.items.length, 0);
  if (all > MOST_ITEMS) wrong.push(`it holds ${all} choices, and shows the first ${MOST_ITEMS}`);
  return { id, items, start: Math.round(+start || 0), wrong };
}

// ---------------------------------------------------------------- the kernels
// The numbers of the choices, as the kernels read them: their place and size in pixels, and three that glide from 0 to 1.
const EACH = ['x', 'y', 'w', 'h', 'hover', 'open', 'on'];
// Only the choices there are take places among the sliders of a graph (there are 640 of those for everything).
export const MENU_PARAMS = { ...Object.fromEntries(Array.from({ length: MOST_ITEMS }, (_, i) => EACH.map((k) => [`i${i}${k}`, { v: 0, hidden: true, only: (get) => i < itemsOf(get('items')).length }])).flat()),
  ...Object.fromEntries(['chosen', 'scene', 'opened', 'at', 'placed'].map((k) => [k, { v: 0, hidden: true }])) };
const count = (c) => itemsOf(c.choice('items')).length;
const each = (c, f) => Array.from({ length: count(c) }, (_, i) => f((k) => c.u(`i${i}${k}`), i)).join('');
export const MENU_OUT = {
  out: (c) => `  var r: vec4f = vec4f(0.0);
  var s: vec3f = vec3f(0.0);
${each(c, (u, i) => `  if (i == ${i}u) { r = vec4f(${['x', 'y', 'w', 'h'].map(u).join(', ')}); s = vec3f(${['hover', 'open', 'on'].map(u).join(', ')}); }\n`)}  var q: Point = mkPoint(vec3f((r.xy + r.zw * 0.5) / U.cell, 0.0), 0.0, vec3f(0.0), 0.0, vec4f(1.0), min(r.z, r.w) * 0.5 / U.cell, 0.0, 0.0, 0.0);
${c.wired('places') ? `  if (${c.u('placed')} > 0.5) { q = ${c.pts('places')}(i); }\n` : ''}  q.${c.slot('hover')} = s.x;
  q.${c.slot('open')} = s.y;
  q.${c.slot('on')} = s.z;
  return q;`,
  mask: (c) => `  let at: vec2f = p * U.cell;\n  var m: f32 = 0.0;\n${each(c, (u) => `  { let r: vec4f = vec4f(${['x', 'y', 'w', 'h'].map(u).join(', ')}); let e: vec2f = abs(at - r.xy - r.zw * 0.5) - r.zw * 0.5; m = max(m, ${u('open')} * (1.0 - smoothstep(-0.5, 0.5, max(e.x, e.y)))); }\n`)}  return vec4f(m);`,
  chosen: (c) => `  return vec4f(${c.u('chosen')});`,
  scene: (c) => `  return vec4f(${c.u('scene')});`,
  opened: (c) => `  return vec4f(${c.u('opened')});`,
};

// ---------------------------------------------------------------- on the page
const rgb = (c) => (typeof c === 'string' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) : c);
const css = (c, a = 1) => `rgba(${c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)).join(', ')}, ${+a.toFixed(4)})`;
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const same = (el, k, v) => { if (el[k] !== v) el[k] = v; };

// One Menu as elements in the layer of the Texts (design.js). t: { id, items, params }.
export function createBar(t, layer) {
  const nav = document.createElement('nav'), make = (tag, at, more = {}) => { const e = Object.assign(document.createElement(tag), more); at.append(e); return e; };
  nav.dataset.liveMenu = t.id;
  const list = make('ul', nav), subs = new Map(), els = [], heard = { click: () => {}, escape: () => {} };
  const bare = { listStyle: 'none', margin: '0', padding: '0' };
  t.items.forEach((q, i) => {
    const li = make('li', q.head < 0 ? list : subs.get(q.head).ul), e = make(q.href ? 'a' : 'button', li, q.href ? { href: q.href } : { type: 'button' });
    Object.assign(li.style, { position: 'relative', flex: 'none' });
    const word = make('span', e, { textContent: q.label });
    e.dataset.item = i;
    els.push({ li, e, word });
    if (!q.kids) return;
    const box = make('i', li), ul = make('ul', li);
    ul.id = `live-menu-${t.id}-${i}`; box.setAttribute('aria-hidden', 'true');
    e.setAttribute('aria-expanded', 'false'); e.setAttribute('aria-controls', ul.id);
    subs.set(i, { ul, box });
    els[i].mark = make('span', e, { textContent: '▾' }); els[i].mark.setAttribute('aria-hidden', 'true');
  });
  nav.addEventListener('click', (ev) => { const e = ev.target.closest('[data-item]'); if (e) heard.click(+e.dataset.item, ev, t.items[+e.dataset.item]); });
  nav.addEventListener('keydown', (ev) => { if (ev.key !== 'Escape') return; const sub = [...subs].find(([, s]) => s.ul.contains(document.activeElement)); if (sub) els[sub[0]].e.focus(); heard.escape(); });
  layer.append(nav);

  // What it looks like at rest: the letters, the way it lies, its place. area: the block of a Layout, or null.
  // places: points in pixels, or null. Its rectangles come from here, so a moving part never moves where a click counts.
  let rects = [], boxes = new Map(), way = [0, -1];
  // grow: 'x' or 'y' when the block hugs it: that way it measures by the canvas.
  function dress(p, { area, view, places, grow = null }) {
    const s = nav.style, high = area && grow !== 'y' ? area[3] : view[1], wide = area && grow !== 'x' ? area[2] : view[0], onAll = !!places && places.length >= t.items.length, column = p.direction === 'column';
    let size = p.size / 100 * high;
    if (p.in) size = within(size, p.min, p.max);
    const gap = p.gap / 100 * Math.min(...view), side = { left: 'flex-start', right: 'flex-end' }[p.align] || 'center';
    Object.assign(s, { position: 'absolute', margin: '0', pointerEvents: 'none', fontFamily: familyOf(p), fontSize: size + 'px', fontWeight: String(Math.round(p.weight)), fontStretch: (STRETCH[p.stretch] || 100) + '%',
      letterSpacing: p.tracking + 'em', lineHeight: '1.2', width: places ? '0' : 'max-content', maxWidth: places ? 'none' : p.width / 100 * wide + 'px', left: '0', top: '0', transform: 'none' });
    Object.assign(list.style, bare, { display: 'flex', flexDirection: column ? 'column' : 'row', flexWrap: column ? 'nowrap' : 'wrap', gap: column ? gap + 'px' : `${gap / 2}px ${gap}px`, justifyContent: column ? '' : side, alignItems: column ? side : '' });
    els.forEach(({ e, word, mark, li }, i) => {
      const q = t.items[i], own = places?.[onAll ? i : q.head < 0 ? heads.indexOf(i) : -1];
      Object.assign(e.style, { display: 'inline-block', position: 'relative', zIndex: '1', margin: '0', padding: '0.3em 0.45em', border: '0', background: 'none', font: 'inherit', fontStretch: 'inherit', letterSpacing: 'inherit', color: 'inherit', textDecoration: 'none', whiteSpace: 'nowrap', cursor: 'pointer', pointerEvents: 'auto', borderRadius: '0.25em' });
      word.style.display = 'inline-block';
      if (mark) Object.assign(mark.style, { display: places ? 'none' : 'inline-block', marginLeft: '0.35em', fontSize: '0.75em' });
      const free = { left: '', top: '', transform: '' }, stands = own && { position: 'absolute', left: own.x + 'px', top: own.y + 'px', transform: 'translate(-50%, -50%)' };
      // (with a point for all, each stands by itself on the canvas; else what is folded in hangs on its head)
      Object.assign(li.style, onAll ? { position: 'static', ...free } : stands || { position: 'relative', ...free });
      Object.assign(e.style, onAll ? stands : free);
    });
    for (const [, { ul, box }] of subs) Object.assign(ul.style, bare, onAll ? { display: 'block', position: 'static' } : { display: 'flex', flexDirection: 'column', alignItems: 'stretch', position: 'absolute', left: '0', right: 'auto', top: '100%', bottom: 'auto', padding: '0.35em', minWidth: '100%', boxSizing: 'border-box', width: 'max-content' }), box.style.display = onAll ? 'none' : 'block';
    const at = (e) => { const r = pane.rect(e.getBoundingClientRect()); return [r.left, r.top, r.width, r.height]; };
    if (!places) {
      const [, , w, h] = at(nav), A = area || [0, 0, ...view], shift = { left: 0, center: -0.5, right: -1 }[p.align] ?? -0.5, [x, y] = anchorIn(A, w, h, area ? p.pin : 'off', p.x, p.y, shift);
      s.left = x + shift * w + 'px'; s.top = y - h / 2 + 'px';
    }
    // What folds out goes to where there is room: down or up, and beside a column to the right or the left.
    way = [0, -1];
    if (!onAll) for (const [i, { ul }] of subs) {
      const head = at(els[i].li), r = at(ul), beside = column && !places, [vw, vh] = view;
      const up = beside ? head[1] + r[3] > vh : head[1] + head[3] + r[3] > vh && head[1] - r[3] >= 0, left = beside ? head[0] + head[2] + r[2] > vw && head[0] - r[2] >= 0 : head[0] + r[2] > vw;
      if (beside) { Object.assign(ul.style, { left: left ? 'auto' : '100%', right: left ? '100%' : 'auto', top: up ? 'auto' : '0', bottom: up ? '0' : 'auto', minWidth: '0' }); way = [left ? 1 : -1, 0]; }
      else { Object.assign(ul.style, { left: left ? 'auto' : '0', right: left ? '0' : 'auto', top: up ? 'auto' : '100%', bottom: up ? '100%' : 'auto' }); way = [0, up ? 1 : -1]; }
    }
    rects = els.map(({ e }) => at(e)); boxes = new Map(onAll ? [] : [...subs].map(([i, { ul }]) => [i, at(ul)]));
    for (const [i, { ul, box }] of subs) { const r = ul.style; Object.assign(box.style, { position: 'absolute', left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: ul.offsetWidth + 'px', height: ul.offsetHeight + 'px', borderRadius: p.corners + 'px', background: css(rgb(p.ground), p.solid), boxSizing: 'border-box', border: p.thick > 0 ? `${p.thick}px solid ${css(rgb(p.line))}` : '0', pointerEvents: 'none' }); }
    seen = '';
  }
  const heads = t.items.flatMap((q, i) => (q.head < 0 ? [i] : []));
  // What moves: s: { hover, open, on } of every choice, and which one is open and chosen.
  let seen = '';
  function paint(p, s) {
    const sig = JSON.stringify([s.hover, s.open, s.on, s.opened, s.chosen, p.show]);
    if (sig === seen) return;
    seen = sig;
    const plain = rgb(p.colour), lit = rgb(p.accent);
    els.forEach(({ e, word, mark }, i) => {
      const q = t.items[i], v = q.head < 0 ? 1 : s.open[i], z = word.style, off = (1 - v) * 0.5;
      z.opacity = String(v * p.show); z.color = css(mix(plain, lit, Math.max(s.on[i], s.hover[i] * 0.6)));
      z.transform = off ? `translate(${way[0] * off}em, ${way[1] * off}em)` : 'none';
      if (mark) { mark.style.opacity = String(p.show * 0.7); mark.style.transform = `rotate(${180 * s.open[i]}deg)`; }
      e.style.visibility = q.head < 0 || s.opened === q.head ? 'visible' : 'hidden'; // (what is folded in cannot be reached with Tab)
      word.style.visibility = v > 0.004 ? 'visible' : 'hidden';
      if (q.kids) { const open = String(s.opened === i); if (e.getAttribute('aria-expanded') !== open) e.setAttribute('aria-expanded', open); subs.get(i).box.style.opacity = String(s.open[i]); subs.get(i).box.style.visibility = s.open[i] > 0.004 ? 'visible' : 'hidden'; }
      if (s.chosen === i) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current');
    });
  }
  return {
    dress, paint, heard, nav,
    get rects() { return rects; }, get boxes() { return boxes; },
    // How many pixels it needs along an axis, for a block that hugs it.
    needs: (axis) => { const r = pane.rect(nav.getBoundingClientRect()); return Math.ceil(axis === 'x' ? r.width : r.height); },
    // Into a picture (a render): the grounds, and then the words the way they are now. letters(el): draws those of an element.
    draw(ctx, k, p, letters) {
      ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0);
      for (const { box } of subs.values()) {
        const a = parseFloat(box.style.opacity) || 0;
        if (!(a > 0.004) || box.style.display === 'none') continue;
        const r = pane.rect(box.getBoundingClientRect());
        ctx.globalAlpha = a; ctx.fillStyle = css(rgb(p.ground), p.solid);
        ctx.beginPath(); ctx.roundRect(r.left, r.top, r.width, r.height, p.corners); ctx.fill();
        if (p.thick > 0) { const t = p.thick; ctx.strokeStyle = css(rgb(p.line)); ctx.lineWidth = t; ctx.beginPath(); ctx.roundRect(r.left + t / 2, r.top + t / 2, r.width - t, r.height - t, Math.max(0, p.corners - t / 2)); ctx.stroke(); }
      }
      ctx.restore();
      letters(els.filter(({ word }) => word.style.visibility !== 'hidden').map(({ word }) => ({ el: word })));
    },
    destroy() { nav.remove(); },
  };
}

// ---------------------------------------------------------------- running
const KEEP = 600; // steps that are kept as they were: what is asked for again is the same
// list: what compile.js found (feature.menus). bar(id): its { rects, boxes, params, placed } (design.js). put(key, v): into the
// numbers of the kernels. direct(): there are no steps now, so a click counts at once.
export function createMenus(list, { bar, put, direct = () => false, changed = () => {} }) {
  const inside = (r, x, y) => !!r && x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
  const blank = (m) => {
    const chosen = m.items[m.start] && !m.items[m.start].kids ? m.start : -1, st = { opened: -1, chosen, scene: Math.max(0, m.items[chosen]?.scene ?? 0), at: NEVER, hover: m.items.map(() => 0), open: [], on: [] };
    const w = want(m, st); st.open = w.open; st.on = w.on;
    return st;
  };
  const want = (m, st) => ({ open: m.items.map((q, i) => (q.kids ? +(st.opened === i) : q.head < 0 ? 1 : +(st.opened === q.head))), on: m.items.map((q, i) => +(st.chosen === i || (q.kids > 0 && m.items[st.chosen]?.head === i))) });
  let now, kept, next, press, queue = [], felt = {}; // felt: the choice a pointer hit last, and when: a screen reader may send its click as well
  const clean = () => { now = Object.fromEntries(list.map((m) => [m.id, blank(m)])); kept = new Map(); next = 0; press = undefined; queue = []; };
  clean();
  // A click on choice i; -1: beside all of them.
  function choose(m, st, i, time) {
    if (i < 0) { st.opened = -1; return; }
    const q = m.items[i];
    if (q.kids) { st.opened = st.opened === i ? -1 : i; return; }
    st.chosen = i; st.at = time; if (q.scene >= 0) st.scene = q.scene;
    if (q.head < 0 || bar(m.id).params.after === 'close') st.opened = -1;
  }
  // Which choice is at a place: what is folded out lies on top. -2: on the ground of what is folded out.
  function under(m, st, x, y) {
    const { rects, boxes } = bar(m.id), order = m.items.map((_, i) => i).sort((a, b) => (m.items[b].head >= 0) - (m.items[a].head >= 0));
    const hit = order.find((i) => (m.items[i].head < 0 || st.opened === m.items[i].head) && inside(rects[i], x, y));
    return hit ?? (st.opened >= 0 && inside(boxes.get(st.opened), x, y) ? -2 : -1);
  }
  const spread = (m, st) => {
    const { rects, placed } = bar(m.id);
    m.items.forEach((_, i) => { const r = rects[i] || [0, 0, 0, 0]; ['x', 'y', 'w', 'h'].forEach((k, j) => put(`${m.id}_i${i}${k}`, r[j])); for (const k of ['hover', 'open', 'on']) put(`${m.id}_i${i}${k}`, st[k][i]); });
    for (const k of ['chosen', 'scene', 'opened', 'at']) put(`${m.id}_${k}`, st[k]);
    put(`${m.id}_placed`, placed ? 1 : 0);
  };
  function step(m, f, { pointer, marks }, clicked) {
    const st = { ...now[m.id] }, time = f * DT, glide = Math.max(0, +bar(m.id).params.glide || 0), k = glide > 0 ? 1 - Math.exp(-3 * DT / glide) : 1;
    for (const q of queue) if (q.id === m.id) choose(m, st, q.i, time);
    const over = under(m, st, pointer.x, pointer.y);
    if (clicked && over !== -2) { choose(m, st, over, time); felt = { id: m.id, i: over, at: performance.now() }; }
    const to = { hover: m.items.map((_, i) => +(pointer.on && over === i)), ...want(m, st) };
    now[m.id] = { ...st, ...Object.fromEntries(['hover', 'open', 'on'].map((n) => [n, st[n].map((v, i) => { const x = v + (to[n][i] - v) * k; return Math.abs(x - to[n][i]) < 0.002 ? to[n][i] : x; })])) };
  }
  const drop = (f) => { for (const k of kept.keys()) if (k >= f) kept.delete(k); };
  const settle = () => { for (const m of list) { const st = now[m.id]; Object.assign(st, want(m, st)); } };
  const api = {
    // Steps are taken from here on. After a jump back it goes on as it was: what people chose does not follow the clock.
    from(f) { if (f < next) { next = f; drop(f); for (const m of list) now[m.id] = { ...now[m.id], at: Math.min(now[m.id].at, f * DT) }; } },
    // The numbers of the Menus at a step. One after the last is worked out; one before it is looked up.
    at(f, input) {
      if (f > next + KEEP) next = f; // (a graph that begins further on)
      for (; next <= f; next++) {
        const clicked = press !== undefined && input.marks.press !== press && !direct();
        press = input.marks.press;
        for (const m of list) step(m, next, input, clicked);
        queue = [];
        kept.set(next, { ...now }); kept.delete(next - KEEP);
      }
      const is = kept.get(f) || now;
      for (const m of list) spread(m, is[m.id]);
    },
    paint() { for (const m of list) bar(m.id).paint(now[m.id]); },
    // From the elements themselves: a click with the keyboard or by a screen reader (detail 0), or any click while no
    // steps are taken. A click with the pointer is felt at the step, where the choice is.
    click(id, i, detail) {
      if (!direct()) { if (i < 0 || (detail === 0 && !(felt.id === id && felt.i === i && performance.now() - felt.at < 500))) { queue.push({ id, i }); changed(null); } return; }
      const m = list.find((x) => x.id === id);
      choose(m, now[id], i, next * DT); settle(); kept.clear();
      spread(m, now[id]); api.paint(); changed(id);
    },
    now: (id) => now[id],
    reset: clean,
    // To the graph that takes the place of this one, by the words of the choices: the list may have changed.
    hand: () => Object.fromEntries(list.map((m) => { const st = now[m.id], w = (i) => m.items[i]?.label; return [m.id, { chosen: w(st.chosen), opened: w(st.opened), at: st.at, scene: st.scene }]; })),
    take(was, f) {
      next = f;
      for (const m of list) {
        const old = was?.[m.id], st = now[m.id];
        if (!old) continue;
        const find = (w, kids) => (w === undefined ? -1 : m.items.findIndex((q) => q.label === w && !!q.kids === kids));
        st.chosen = find(old.chosen, false); st.opened = find(old.opened, true); st.at = old.at;
        st.scene = Math.max(0, m.items[st.chosen]?.scene >= 0 ? m.items[st.chosen].scene : old.scene);
        Object.assign(st, want(m, st));
      }
    },
  };
  return api;
}
// The elements tell the Menus what was clicked. Gives what ends it. In the studio a link opens beside it, or the studio
// would lose its page.
export function hearMenus(design, list, click) {
  for (const m of list) {
    const { heard } = design.bar(m.id);
    heard.click = (i, ev, q) => {
      click(m.id, i, ev.detail);
      if (q.href && !ev.defaultPrevented && document.documentElement.dataset.liveStudioOpen) { ev.preventDefault(); window.open(new URL(q.href, location.href).href, '_blank', 'noopener'); }
    };
    heard.escape = () => click(m.id, -1, 0);
  }
  const beside = (ev) => { if (!ev.target.closest?.('[data-live-menu]')) for (const m of list) click(m.id, -1, -1); };
  document.addEventListener('click', beside);
  return () => document.removeEventListener('click', beside);
}
