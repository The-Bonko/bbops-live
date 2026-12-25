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
// A line can say more about its choice, with " | " between: "Swarm | swarm | Every node, loose and flowing" is its name,
// its icon (a name of ICONS, the name of a node, or the d of an svg path in 24 by 24) and a sentence that shows beside it.
// A line that begins with "+ " is a switch of its own, on and off, beside the choice ("++ " begins on); a line "---"
// puts a space between the heads before and after it.
export function treeOf(text) {
  const out = []; let gap = false;
  for (const raw of String(text ?? '').split('\n')) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    if (/^\s*-{3,}\s*$/.test(raw)) { gap = true; continue; }
    const m = /^(\s*)(.*?)(?:\s+>\s+(.*?))?\s*$/.exec(raw), one = { label: m[2], to: m[3] || '' };
    const sw = /^(\+\+?)\s+(.*)$/.exec(one.label);
    if (sw) { one.label = sw[2]; one.toggle = sw[1].length; }
    if (/\s\|\s/.test(one.label)) { const [label, icon = '', tip = ''] = one.label.split(/\s+\|\s+/); Object.assign(one, { label: label.trim(), icon: icon.trim(), tip: tip.trim() }); }
    if (m[1] && out.length) out[out.length - 1].items.push(one);
    else { if (gap && out.length) one.gap = true; gap = false; out.push({ ...one, items: [] }); }
  }
  return out;
}
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const textOf = (tree) => {
  const more = (q) => (q.icon || q.tip ? ` | ${clean(q.icon)}${q.tip ? ' | ' + clean(q.tip) : ''}` : '');
  const line = (q, inn) => `${q.gap && !inn ? '---\n' : ''}${inn}${q.toggle ? '+'.repeat(Math.min(2, q.toggle)) + ' ' : ''}${clean(q.label).replace(/ > /g, ' › ').replace(/ \| /g, ' ¦ ').replace(/^#/, '＃').replace(/^\+/, '＋') || 'Item'}${more(q)}${clean(q.to) ? ' > ' + clean(q.to) : ''}`;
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
    const more = (q) => ({ icon: q.icon || '', tip: q.tip || '', toggle: q.toggle || 0, gap: !!q.gap });
    out.push({ label: h.label, head: -1, kids: h.items.length, to: targetOf(h.to), ...more(h) });
    for (const q of h.items) out.push({ label: q.label, head: at, kids: 0, to: targetOf(q.to), ...more(q) });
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
  ...Object.fromEntries(['chosen', 'scene', 'opened', 'at', 'placed'].map((k) => [k, { v: 0, hidden: true }])),
  // the switches that are on, as one number: 1 for the first switch, 2 for the second, 4 for the third ... added up
  switches: { v: 0, hidden: true, late: true, only: (get) => itemsOf(get('items')).some((q) => q.toggle) } };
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
  switches: (c) => (itemsOf(c.choice('items')).some((q) => q.toggle) ? `  return vec4f(${c.u('switches')});` : '  return vec4f(0.0);'),
};

// ---------------------------------------------------------------- on the page
// Icons a choice can name, drawn with lines in a square of 24 (as the icons of the nodes are). A name that is not here may
// be the name of a node (its own icon: ICON_OF.node, filled in by nodes.js), or the d of a path of its own.
export const ICONS = {
  swarm: '<circle cx="4" cy="17" r="1.2"/><circle cx="7.5" cy="12" r="1.5"/><circle cx="12" cy="9" r="1.8"/><circle cx="16.5" cy="9.5" r="1.5"/><circle cx="20" cy="13" r="1.2"/><circle cx="9" cy="17.5" r="1"/><circle cx="15" cy="15" r="1"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
  rings: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="10"/>',
  spiral: '<path d="M12 12c0-1 1-1.6 1.8-1.1 1.3.8 1 2.9-.4 3.6-2.1 1-4.4-.7-4.4-3 0-3 3.2-4.8 5.9-3.8 3.6 1.3 4.4 6 2 8.6-3 3.2-8.6 2.4-10.5-1.6"/>',
  families: '<circle cx="6.5" cy="7.5" r="3"/><circle cx="17.5" cy="7.5" r="3"/><circle cx="12" cy="17" r="3"/>',
  register: '<rect x="2.5" y="4" width="7" height="5" rx="1"/><rect x="14.5" y="4" width="7" height="5" rx="1"/><rect x="8.5" y="15" width="7" height="5" rx="1"/><path d="M6 9v2.5h6V15M18 9v2.5h-6"/>',
  rain: '<path d="M7 3l-2 5M13 3l-2 5M19 3l-2 5M10 11l-2 5M16 11l-2 5"/><circle cx="6.5" cy="20" r="1.4"/><circle cx="12.5" cy="20.5" r="1.4"/><circle cx="18" cy="19.5" r="1.4"/>',
  paint: '<path d="M20 4l-7 7"/><path d="M10.6 10.4l3 3"/><path d="M10.6 10.4c-2.6-.3-4.4 1.5-4.4 4.1 0 1.9-.9 3.4-2.4 4.1 3.6.7 8.3-.4 9.8-5.2"/>',
  waves: '<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3-1 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3-1 4 0"/>',
  sound: '<path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
  about: '<path d="M9 9.2a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.8v.7"/><circle cx="12" cy="17.6" r=".9"/>',
  home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/>',
  back: '<path d="M10 6l-6 6 6 6M4 12h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
};
export const ICON_OF = { node: () => '' };
// An svg element for the icon of a choice, or null.
function iconFor(name) {
  const k = clean(name);
  if (!k) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  Object.assign(svg.style, { width: '1.2em', height: '1.2em', flex: 'none', fill: 'none', stroke: 'currentColor', strokeWidth: '1.6', strokeLinecap: 'round', strokeLinejoin: 'round', display: 'block' });
  const own = ICONS[k.toLowerCase()] || ICON_OF.node(k.toLowerCase().replace(/\s+/g, ''));
  if (own) svg.innerHTML = own; // (from this file, or a node: never from a project)
  else if (/^[Mm][\d\s.,+\-MmLlHhVvCcSsQqTtAaZz]*$/.test(k)) { const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', k); svg.append(path); }
  else return null;
  return svg;
}
// light words on a dark ground and dark words on a light one
const onGround = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.5 ? [0.03, 0.035, 0.045] : [0.97, 0.97, 0.97]);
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
    const icon = iconFor(q.icon);
    if (icon) e.append(icon);
    const word = make('span', e, { textContent: q.label });
    e.dataset.item = i;
    if (q.tip || icon) e.setAttribute('aria-label', q.tip ? `${q.label}: ${q.tip}` : q.label);
    if (q.toggle && !q.kids) e.setAttribute('aria-pressed', 'false');
    const dot = q.gap ? make('i', li) : null;
    if (dot) { dot.setAttribute('aria-hidden', 'true'); dot.dataset.gap = ''; }
    els.push({ li, e, word, icon, dot });
    if (icon || q.tip) {
      const on = () => tell(i), off = () => untell(i);
      e.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') on(); }); e.addEventListener('pointerleave', off);
      e.addEventListener('focus', on); e.addEventListener('blur', off);
    }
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
  // The name and the sentence of a choice, beside it while the pointer or the keys are on it (and for a moment after a
  // tap that went on to the next one, in "narrow"). One element, that goes to the choice it is about.
  const tip = document.createElement('span');
  tip.setAttribute('aria-hidden', 'true');
  let tipFor = -1, tipTimer = 0, look = {};
  function tell(i, ms = 0) {
    const q = t.items[i], { e, li, icon } = els[i];
    if (!q || (!q.tip && !icon)) return;
    clearTimeout(tipTimer);
    tip.textContent = '';
    const name = document.createElement('b'); name.textContent = q.label; Object.assign(name.style, { display: 'block', fontWeight: '600' }); tip.append(name);
    if (q.tip) { const say = document.createElement('span'); say.textContent = q.tip; tip.append(say); }
    const g = rgb(look.ground || [0.1, 0.1, 0.12]), r = pane.rect(e.getBoundingClientRect()), down = r.top < (look.view?.[1] || 1e9) / 2;
    Object.assign(tip.style, { position: 'absolute', left: '50%', [down ? 'top' : 'bottom']: '100%', [down ? 'bottom' : 'top']: 'auto', transform: 'translateX(-50%)', margin: down ? '0.45em 0 0' : '0 0 0.45em', zIndex: '2',
      width: 'max-content', maxWidth: '15em', padding: '0.5em 0.75em', borderRadius: '0.55em', fontSize: '0.6em', fontWeight: '400', lineHeight: '1.3', letterSpacing: '0', whiteSpace: 'normal', textAlign: 'center',
      background: css(g, Math.max(0.92, +look.solid || 0)), color: css(onGround(g)), pointerEvents: 'none', display: 'block' });
    li.append(tip); tipFor = i;
    if (ms) tipTimer = setTimeout(() => untell(i), ms);
  }
  function untell(i) { if (tipFor !== i) return; tip.remove(); tipFor = -1; }
  let compact = false;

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
    // "narrow": on a narrow canvas only one head is left (the chosen one: paint), and the heads lie on top of each other
    compact = p.narrow === 'one button' && !places && view[0] < (+p.below || 0) && t.items.filter((q) => q.head < 0 && !q.kids && !q.toggle).length > 1;
    const buttons = p.look === 'buttons';
    look = { ground: p.ground, solid: p.solid, view };
    Object.assign(list.style, bare, { display: compact ? 'grid' : 'flex', flexDirection: column ? 'column' : 'row', flexWrap: column ? 'nowrap' : 'wrap', gap: compact ? '0' : column ? gap + 'px' : `${gap / 2}px ${gap}px`, justifyContent: column || compact ? '' : side, alignItems: column ? side : buttons ? 'center' : '', justifyItems: compact ? 'center' : '' });
    els.forEach(({ e, word, mark, li, icon, dot }, i) => {
      const q = t.items[i], own = places?.[onAll ? i : q.head < 0 ? heads.indexOf(i) : -1];
      Object.assign(e.style, { display: 'inline-block', position: 'relative', zIndex: '1', margin: '0', padding: '0.3em 0.45em', border: '0', background: 'none', font: 'inherit', fontStretch: 'inherit', letterSpacing: 'inherit', color: 'inherit', textDecoration: 'none', whiteSpace: 'nowrap', cursor: 'pointer', pointerEvents: 'auto', borderRadius: '0.25em' });
      word.style.display = buttons && icon ? 'none' : 'inline-block'; // (a button with an icon says its name beside it: tell)
      if (buttons) Object.assign(e.style, { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4em', padding: icon ? '0.42em' : '0.42em 0.8em', minWidth: '2.1em', minHeight: '2.1em', boxSizing: 'border-box', borderRadius: '999px' });
      else if (icon) Object.assign(e.style, { display: 'inline-flex', alignItems: 'center', gap: '0.35em' });
      if (icon) Object.assign(icon.style, buttons ? { width: '1.25em', height: '1.25em' } : { width: '1em', height: '1em' });
      // a gap ("---"): room before this head, with a small dot in it
      if (dot) Object.assign(dot.style, { display: compact || column ? 'none' : 'block', position: 'absolute', left: `${-gap / 2 - 2}px`, top: '50%', width: '4px', height: '4px', marginTop: '-2px', borderRadius: '50%', background: css(rgb(p.colour), 0.35), pointerEvents: 'none' });
      if (dot) li.style.marginLeft = compact || column ? '' : gap * 0.6 + 'px';
      // one button: the heads in one cell of a grid; switches and what folds out are not there
      li.style.gridArea = compact ? '1 / 1' : '';
      li.style.display = compact && (q.toggle || q.kids) && q.head < 0 ? 'none' : '';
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
    rects = els.map(({ e, li }, i) => (li.style.display === 'none' ? [0, 0, 0, 0] : at(e))); boxes = new Map(onAll ? [] : [...subs].map(([i, { ul }]) => [i, at(ul)]));
    for (const [i, { ul, box }] of subs) { const r = ul.style; Object.assign(box.style, { position: 'absolute', left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: ul.offsetWidth + 'px', height: ul.offsetHeight + 'px', borderRadius: p.corners + 'px', background: css(rgb(p.ground), p.solid), boxSizing: 'border-box', border: p.thick > 0 ? `${p.thick}px solid ${css(rgb(p.line))}` : '0', pointerEvents: 'none' }); }
    seen = '';
  }
  const heads = t.items.flatMap((q, i) => (q.head < 0 ? [i] : []));
  // What moves: s: { hover, open, on } of every choice, and which one is open and chosen.
  let seen = '';
  function paint(p, s) {
    const sig = JSON.stringify([s.hover, s.open, s.on, s.opened, s.chosen, p.show, compact]);
    if (sig === seen) return;
    seen = sig;
    const plain = rgb(p.colour), lit = rgb(p.accent);
    els.forEach(({ e, word, mark }, i) => {
      const q = t.items[i], v = q.head < 0 ? 1 : s.open[i], z = word.style, off = (1 - v) * 0.5;
      const lift = Math.max(s.on[i], s.hover[i] * (p.look === 'buttons' ? 0.35 : 0.6));
      z.opacity = String(v * p.show);
      // buttons: the chosen one is filled, and its words keep their colour
      if (p.look === 'buttons') { z.color = css(plain); e.style.background = lift > 0.004 ? css(lit, lift * p.show) : 'none'; } else z.color = css(mix(plain, lit, lift));
      if (els[i].icon) { els[i].icon.style.color = z.color; els[i].icon.style.opacity = z.opacity; }
      if (q.toggle && !q.kids) { const pressed = String(s.on[i] > 0.5); if (e.getAttribute('aria-pressed') !== pressed) e.setAttribute('aria-pressed', pressed); }
      if (compact && q.head < 0) { const k = s.chosen >= 0 && t.items[s.chosen].head < 0 ? s.chosen : t.items.findIndex((x) => x.head < 0 && !x.kids && !x.toggle); if (!q.toggle && !q.kids) els[i].li.style.display = i === k ? '' : 'none'; }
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
    get compact() { return compact; }, told: (i) => tell(i, 1800),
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
    const first = m.items[m.start] && !m.items[m.start].kids && !m.items[m.start].toggle ? m.start : -1, chosen = first;
    const st = { opened: -1, chosen, scene: Math.max(0, m.items[chosen]?.scene ?? 0), at: NEVER, hover: m.items.map(() => 0), open: [], on: [], flip: m.items.map((q) => +(q.toggle === 2)) };
    const w = want(m, st); st.open = w.open; st.on = w.on;
    return st;
  };
  const want = (m, st) => ({ open: m.items.map((q, i) => (q.kids ? +(st.opened === i) : q.head < 0 ? 1 : +(st.opened === q.head))), on: m.items.map((q, i) => (q.toggle && !q.kids ? +!!st.flip?.[i] : +(st.chosen === i || (q.kids > 0 && m.items[st.chosen]?.head === i)))) });
  let now, kept, next, press, queue = [], felt = {}; // felt: the choice a pointer hit last, and when: a screen reader may send its click as well
  const clean = () => { now = Object.fromEntries(list.map((m) => [m.id, blank(m)])); kept = new Map(); next = 0; press = undefined; queue = []; };
  clean();
  // A click on choice i; -1: beside all of them.
  function choose(m, st, i, time) {
    if (i < 0) { st.opened = -1; return; }
    const q = m.items[i];
    if (q.kids) { st.opened = st.opened === i ? -1 : i; return; }
    if (q.toggle) { st.flip = st.flip.map((v, k) => (k === i ? 1 - v : v)); return; } // (a switch: on or off, and the choice stays)
    // one button (narrow): a tap on the head that is left goes on to the next head that can be chosen
    if (bar(m.id).compact && q.head < 0) {
      const heads = m.items.map((x, k) => k).filter((k) => m.items[k].head < 0 && !m.items[k].kids && !m.items[k].toggle);
      if (heads.length > 1 && heads.includes(st.chosen)) { i = heads[(heads.indexOf(st.chosen) + 1) % heads.length]; bar(m.id).told?.(i); }
    }
    const to = m.items[i];
    st.chosen = i; st.at = time; if (to.scene >= 0) st.scene = to.scene;
    if (to.head < 0 || bar(m.id).params.after === 'close') st.opened = -1;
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
    if (m.items.some((q) => q.toggle)) put(`${m.id}_switches`, m.items.reduce((n, q, i) => { if (q.toggle) { if (st.flip?.[i]) n.v += n.k; n.k *= 2; } return n; }, { v: 0, k: 1 }).v);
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
    hand: () => Object.fromEntries(list.map((m) => { const st = now[m.id], w = (i) => m.items[i]?.label; return [m.id, { chosen: w(st.chosen), opened: w(st.opened), at: st.at, scene: st.scene, on: m.items.filter((q, i) => q.toggle && st.flip?.[i]).map((q) => q.label) }]; })),
    take(was, f) {
      next = f;
      for (const m of list) {
        const old = was?.[m.id], st = now[m.id];
        if (!old) continue;
        const find = (w, kids) => (w === undefined ? -1 : m.items.findIndex((q) => q.label === w && !!q.kids === kids));
        st.chosen = find(old.chosen, false); st.opened = find(old.opened, true); st.at = old.at;
        st.scene = Math.max(0, m.items[st.chosen]?.scene >= 0 ? m.items[st.chosen].scene : old.scene);
        if (old.on) st.flip = m.items.map((q) => +(!!q.toggle && old.on.includes(q.label)));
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
