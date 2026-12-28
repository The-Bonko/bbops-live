// bbops live — the design layer of a graph.
//
// A Text node is real text: an element of the page, drawn by the browser, so
// it is sharp at every size, can be selected and is read by a screen reader.
// This file makes those elements and keeps them in step with the parameters of
// their nodes. The graph gets the shape of the letters as a mask (roles.js
// draws it, the Text node reads it), so effects can be built on the text
// while the text itself stays what it is.
//
// Sizes and places are parts of the canvas (the window), so a design keeps its
// proportions on every screen: size in % of the height, x, y and width in %.

import { pane } from '../core/pane.js';
import { letterRows, measure } from './letters.js';
import { anchorIn, screen, within } from './layout.js';
import { fillIn, holesOf } from './holes.js';
import { createBar, safeLink } from './menu.js';
import { cleanCss, cleanHtml } from './html.js';
import { STRETCH, familyOf, fileOf, fontOf, onFont, setSize } from './textfit.js';

const hex = (c) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
const rgba = (c, a) => `rgba(${c.slice(0, 3).map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)).join(',')},${Math.min(1, Math.max(0, a)).toFixed(3)})`;
// The edge and the shadow of a card (Text "edge", "edge width", "edge opacity", "shadow"): CSS, or '' where there is none.
// A low shadow is a hard line of 2 px just below the card; towards 1 it grows into a soft shadow that lifts it.
// A part of a Text in a colour of its own: "bbops.live [#ddff75]●[/]". The colour is a hex colour; "[/]" (or the end of
// the text) closes it. Only the page sees the parts: the letters, their points and their mask are read from it, so the
// words stay the same everywhere and only their colour differs. A text without such a part is written as it always was.
const PART = /\[(#[0-9a-fA-F]{3,8})\]([\s\S]*?)(?:\[\/\]|$)/g;
export const hasParts = (text) => typeof text === 'string' && /\[#[0-9a-fA-F]{3,8}\]/.test(text);
export const withoutParts = (text) => (hasParts(text) ? text.replace(PART, '$2') : text);
function write(el, text) {
  if (!hasParts(text)) { if (el.textContent !== text) el.textContent = text; delete el.dataset.parts; return; }
  if (el.dataset.parts === text) return;
  el.dataset.parts = text; el.textContent = '';
  let at = 0;
  for (const m of text.matchAll(PART)) {
    if (m.index > at) el.append(text.slice(at, m.index));
    const part = document.createElement('span'); part.style.color = m[1]; part.textContent = m[2]; el.append(part);
    at = m.index + m[0].length;
  }
  if (at < text.length) el.append(text.slice(at));
}

export function edgeOf(p) {
  const c = Array.isArray(p.edge) ? p.edge : [0.03, 0.035, 0.045], w = +p.edgewidth || 0, s = Math.min(1, Math.max(0, +p.shadow || 0));
  const line = w > 0 ? `${w}px solid ${rgba(c, p.edgeopacity ?? 0.25)}` : '';
  const drop = s > 0 ? `0 ${(2 + 14 * s * s).toFixed(1)}px ${(40 * s * s * s).toFixed(1)}px ${rgba(c, 0.08 + 0.12 * s)}` : '';
  return { line, drop };
}

const rgb = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

// cut: its letters are points, each by itself, so no two of them share a shape.
// area: the block of a Layout it stands in, [x, y, w, h] in pixels, or null for the canvas.
// view: the size of the canvas it is a part of. grow: 'x' or 'y' when that block hugs this text: that way it measures by the canvas.
const against = (area, grow, view) => [grow === 'x' ? view[0] : area[2], grow === 'y' ? view[1] : area[3]];
function style(el, p, inPlace = true, cut = false, area = null, view = [pane.w, pane.h], grow = null) {
  // Hidden letters stay in the page: still text for a screen reader and for search.
  const on = p.letters === 'always' || (p.letters !== 'never' && inPlace);
  const shift = { left: '0', center: '-50%', right: '-100%' }[p.align] || '-50%';
  Object.assign(el.style, {
    position: 'absolute', margin: '0',
    left: p.x + '%', top: p.y + '%',
    transform: `translate(${shift}, -50%)`,
    textAlign: p.align, fontFamily: familyOf(p), fontWeight: String(Math.round(p.weight)),
    letterSpacing: p.tracking + 'em', lineHeight: String(p.leading),
    color: typeof p.colour === 'string' ? p.colour : hex(p.colour), opacity: String(on ? p.show : 0),
  });
  if (p.stretch !== 'normal' || el.style.fontStretch) el.style.fontStretch = (STRETCH[p.stretch] || 100) + '%';
  if (cut) el.style.fontVariantLigatures = p.per === 'letter' ? 'none' : '';
  write(el, p.text);
  if (!el.isConnected) return; // (nothing to measure yet)
  if (!area) { setSize(el, p, ...view); return; }
  setSize(el, p, ...against(area, grow, view));
  const r = pane.rect(el.getBoundingClientRect()), [x, y] = anchorIn(area, r.width, r.height, p.pin, p.x, p.y, { left: 0, center: -0.5, right: -1 }[p.align] ?? -0.5);
  Object.assign(el.style, { left: x + 'px', top: y + 'px' });
}

// A Text with points in "data": one text for each of them, on its place. got: { list, gap, down } (table.js), rows of
// { x, y, … } in pixels of the canvas. foot: the same points on their axis; what stands there shifts the other way.
// words: write them as well; without it only their places follow, with what they said.
const MOST_LABELS = 1000;
function labels(t, view, words, say) {
  const { el, params: p, got } = t, s = el.style, a = t.area ? against(t.area, t.grow, view) : view, other = { left: 'right', right: 'left' };
  style(el, { ...p, text: el.textContent, fit: 'off' }, t.inPlace, !!t.grid);
  let size = p.size / 100 * a[1];
  if (p.in) size = within(size, p.min, p.max);
  Object.assign(s, { left: '0', top: '0', width: '100%', height: '100%', maxWidth: 'none', transform: 'none', fontSize: size + 'px', pointerEvents: 'none' });
  const kinds = [p.text, ...(p.foot && got.list[0]?.foot ? [p.foot] : [])], rows = got.list.slice(0, MOST_LABELS), n = rows.length * kinds.length;
  if (el.children.length !== n) words = true;
  while (el.children.length > n || (el.firstChild && el.firstChild.nodeType === 3)) el.lastChild.remove();
  while (el.children.length < n) { const e = document.createElement('div'); Object.assign(e.style, { position: 'absolute', width: 'max-content', whiteSpace: 'pre-wrap', pointerEvents: 'auto' }); el.append(e); }
  rows.forEach((q, i) => kinds.forEach((text, k) => {
    const e = el.children[i * kinds.length + k], z = e.style;
    if (!q) { z.display = 'none'; return; }
    // Against the box of its point, when it has one: above it, below it, or in its top left corner.
    const box = !k && p.side && p.side !== 'on the point' && q.width > 0 && q.height > 0 ? p.side : '';
    const at = k ? q.foot : box ? [q.x - q.width / 2, q.y + q.height * (box === 'below its box' ? 0.5 : -0.5)] : [q.x, q.y], way = k ? -1 : 1, align = k ? other[p.align] || p.align : box ? 'left' : p.align;
    if (words) { const s = say(text, q, i); if (e.textContent !== s) e.textContent = s; }
    // Side by side on an axis, a name gets the room there is until the next one.
    const wide = k && !got.down && got.gap > 0 && !p.shiftX ? got.gap * 0.96 : p.width / 100 * a[0];
    Object.assign(z, { display: '', textAlign: align, maxWidth: wide + 'px', left: at[0] + p.shiftX * size * way + 'px', top: at[1] + p.shiftY * size * way + 'px',
      transform: `translate(${{ left: '0', right: '-100%' }[align] || '-50%'}, ${p.shiftY * way > 0 && k ? '0' : p.shiftY * way < 0 && k ? '-100%' : box ? (box === 'above its box' ? '-100%' : '0') : '-50%'})`, opacity: q.seen === undefined ? '' : String(q.seen) }); // (seen: a tracker that lost it lets it fade)
  }));
}

// A Text with points in "data" and "card" on: one card for every row, an element each, stacked in the element of the
// Text, which is where a screen reader and a search engine read them. A Render Type that is given the points of this
// Text carries copies of them over its own points (type.js). Each card: a band, a picture, the first line as its title,
// the other lines below it, and all of it a link when there is one.
const HEXC = /^#[0-9a-f]{6}$/i;
// The words a "tier" column may hold, and what each means.
const TIERS = { big: 'big', hero: 'big', large: 'big', '1': 'big', label: 'label', small: 'label', name: 'label', '3': 'label' };
// "card html" and "card css" of a Text: a card of your own. The HTML is made safe once (html.js: no script, no address
// outside the project) and copied for every row; {column} is filled in as text, never as HTML. An address with a hole
// (href, src) is kept aside while the HTML is cleaned and checked when it is filled in. The CSS holds inside the cards of
// this Text only (@scope), and {column} in it is a variable that every card sets for itself.
const HOLE = /\{\s*([A-Za-z_][\w ]*?)\s*\}/g;
const SHEETS = new Map(); // id of a Text -> its <style>
const plainValue = (v) => { let s = String(v).replace(/[;{}<>\\]/g, ''), was; do { was = s; s = s.replace(/url\s*\(|image-set\s*\(/gi, ''); } while (s !== was); return s.slice(0, 200); }; // (until nothing is taken out: uurl(rl( is no url( either)
function template(t) {
  const p = t.params, key = p.cardhtml + '\u0000' + p.cardcss;
  if (t.mould?.key === key) return t.mould;
  const kept = String(p.cardhtml).replace(/\s(href|src)\s*=\s*("[^"]*\{[^"]*"|'[^']*\{[^']*')/gi, (m, k, v) => ` data-fill-${k.toLowerCase()}=${v}`);
  const { el } = cleanHtml(kept), cols = [];
  const css = cleanCss(p.cardcss).replace(HOLE, (m, k) => { if (!cols.includes(k)) cols.push(k); return `var(--row-${cols.indexOf(k)})`; });
  let sheet = SHEETS.get(t.id);
  if (!sheet) { sheet = document.createElement('style'); sheet.dataset.liveCards = t.id; document.head.append(sheet); SHEETS.set(t.id, sheet); }
  sheet.textContent = `@scope ([data-card-of="${t.id}"]) {\n${css}\n}`;
  return (t.mould = { key, el, cols });
}
function ownCards(t, rows, say) {
  const { el, params: p } = t, m = template(t);
  const made = rows.map((q, i) => {
    const e = document.createElement('div'), fill = (s) => say(s, q, i);
    e.className = 'bbops-live-card'; e.dataset.cardOf = t.id; e.liveRow = q; // (its row, for a Render Type that ranks its cards)
    Object.assign(e.style, { width: p.cardwidth + 'em', boxSizing: 'border-box', marginBottom: '0.6em', lineHeight: String(p.leading), pointerEvents: 'none', color: typeof p.colour === 'string' ? p.colour : hex(p.colour) });
    m.cols.forEach((k, j) => { const v = q[k]; if (v !== undefined && v !== '') e.style.setProperty('--row-' + j, plainValue(v)); });
    e.append(...[...m.el.childNodes].map((n) => n.cloneNode(true)));
    for (const x of e.children) if (!x.style.pointerEvents) x.style.pointerEvents = 'auto'; // (the pointer is on a card where something of it shows, not in the empty part of its box)
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.includes('{')) n.data = fill(n.data);
    for (const x of e.querySelectorAll('*')) for (const a of [...x.attributes]) {
      if (!a.value.includes('{')) continue;
      const v = fill(a.value);
      if (a.name === 'data-fill-href') { x.removeAttribute(a.name); const to = x.localName === 'a' ? safeLink(v.trim(), location.href) : null; if (to) x.setAttribute('href', to); }
      else if (a.name === 'data-fill-src') { x.removeAttribute(a.name); if (x.localName === 'img' && (safeLink(v.trim(), location.href) || /^data:image\//i.test(v.trim()))) { x.setAttribute('src', v.trim()); x.decoding = 'async'; if (!x.hasAttribute('alt')) x.alt = ''; } }
      else if (a.name === 'style') x.setAttribute('style', cleanCss(v));
      else if (!a.name.startsWith('on')) x.setAttribute(a.name, v);
    }
    return e;
  });
  el.replaceChildren(...made);
}
function cards(t, view, words, say) {
  const { el, params: p } = t, rows = (t.got?.list || []).slice(0, MOST_LABELS);
  style(el, { ...p, text: el.textContent, fit: 'off' }, t.inPlace, !!t.grid, t.area, view, t.grow);
  Object.assign(el.style, { maxWidth: 'none', whiteSpace: 'normal', textAlign: 'left' });
  if (el.children.length !== rows.length || (el.firstChild && el.firstChild.nodeType === 3)) { el.textContent = ''; words = true; }
  if (!words) return;
  if (String(p.cardhtml || '').trim()) { ownCards(t, rows, say); return; }
  const col = (q, name) => { const k = String(name || '').trim(); return k && q[k] !== undefined && q[k] !== '' ? String(q[k]) : ''; };
  const made = rows.map((q, i) => {
    const lines = say(p.text, q, i).split(/\n/), href = safeLink(col(q, p.link), location.href), band = col(q, p.band);
    // "tier": a big card is wider, a label is its first line with the band as a dot in front of it (and no picture)
    const tier = TIERS[col(q, p.tier).toLowerCase()] || '', pic = tier === 'label' ? '' : col(q, p.picture);
    const e = document.createElement('div'), inner = document.createElement(href ? 'a' : 'div');
    e.className = 'bbops-live-card';
    if (tier) e.dataset.tier = tier;
    e.style.setProperty('--bbops-fill', hex(p.fill));
    // (a thin edge and a shadow, in the colour "edge": also set as variables, so a card drawn smaller as a label or a dot
    // puts them on what is left of it: type.js)
    const edge = edgeOf(p);
    if (edge.line) { e.style.border = edge.line; e.style.setProperty('--bbops-edge', edge.line); }
    if (edge.drop) { e.style.boxShadow = edge.drop; e.style.setProperty('--bbops-drop', edge.drop); }
    Object.assign(e.style, { width: tier === 'label' ? 'max-content' : (tier === 'big' ? p.cardwidth * (+p.bigwidth || 2) : p.cardwidth) + 'em', maxWidth: tier === 'label' ? p.cardwidth + 'em' : '', boxSizing: 'border-box', background: hex(p.fill), color: typeof p.colour === 'string' ? p.colour : hex(p.colour), borderRadius: '0.5em', overflow: 'hidden', marginBottom: '0.6em', lineHeight: String(p.leading), pointerEvents: 'auto' });
    if (href) { inner.href = href; Object.assign(inner.style, { color: 'inherit', textDecoration: 'none' }); }
    inner.style.display = 'block';
    // (the parts have class names, so a Render Type can show less of a card while it is small on the screen: type.js)
    if (tier === 'label') {
      Object.assign(e.style, { marginBottom: '0.3em' });
      Object.assign(inner.style, { padding: '0.3em 0.6em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' });
      if (HEXC.test(band)) { const b = document.createElement('span'); b.className = 'bbops-live-band'; Object.assign(b.style, { display: 'inline-block', width: '0.55em', height: '0.55em', borderRadius: '50%', marginRight: '0.45em', verticalAlign: '0.05em', background: band }); inner.append(b); }
      const head = document.createElement('span'); head.className = 'bbops-live-title'; head.textContent = lines[0] || '\u2013'; inner.append(head);
      e.append(inner);
      return e;
    }
    if (HEXC.test(band)) { const b = document.createElement('div'); b.className = 'bbops-live-band'; Object.assign(b.style, { height: '0.35em', background: band }); inner.append(b); }
    if (pic) { const im = document.createElement('img'); im.className = 'bbops-live-pic'; im.alt = ''; im.decoding = 'async'; im.loading = 'lazy'; im.src = pic; Object.assign(im.style, { display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'cover' }); inner.append(im); }
    const head = document.createElement('div'); head.className = 'bbops-live-title'; head.textContent = lines[0] || '\u2013'; Object.assign(head.style, { padding: '0.45em 0.6em 0.1em' }); inner.append(head);
    if (lines.length > 1) { const body = document.createElement('div'); body.className = 'bbops-live-sentence'; body.textContent = lines.slice(1).join(' '); Object.assign(body.style, { padding: '0 0.75em 0.6em', fontSize: '0.72em', fontWeight: '400', opacity: '0.8' }); inner.append(body); }
    else head.style.paddingBottom = '0.45em';
    e.append(inner);
    return e;
  });
  el.replaceChildren(...made);
}
// Cards that stand on their own points (a Text with "data" that nothing reads as points): each on its place.
function placeCards(t, view) {
  const { el } = t, rows = t.got?.list || [];
  Object.assign(el.style, { left: '0', top: '0', width: '100%', height: '100%', transform: 'none', pointerEvents: 'none' });
  [...el.children].forEach((e, i) => { const q = rows[i]; Object.assign(e.style, q ? { display: '', position: 'absolute', left: q.x + 'px', top: q.y + 'px', transform: 'translate(-50%, -50%)', marginBottom: '0' } : { display: 'none' }); });
}

// How many pixels a text needs along an axis, for a block that hugs it (layout.js). el: an element on the page to measure on.
export function hugOf(el, p, axis, across, canvas) {
  style(el, p, true, false, null, axis === 'x' ? [canvas[0], across] : [across, canvas[1]]);
  const r = pane.rect(el.getBoundingClientRect());
  return Math.ceil((axis === 'x' ? r.width : r.height) - 0.05);
}

// Between two arrangements of a Layout (glide: { a, b, k }, layout.js). Finding a size tries several, which is too much for
// every picture, and a line that breaks somewhere else on the way would jump. So the size and the lines are worked out
// at both ends, once, and between them the letters go from the one size to the other; the lines change halfway.
function between(t, view) {
  const { el, glide: { a, b, k, grow } } = t, p = t.full || t.params, key = JSON.stringify([p, a, b, view, grow, t.fonts, screen.k]);
  if (t.endsFor !== key) {
    t.ends = [a, b].map((r, i) => { style(el, p, t.inPlace, !!t.grid, r, view, grow[i]); return { size: parseFloat(el.style.fontSize), wide: parseFloat(el.style.maxWidth), space: el.style.whiteSpace }; });
    t.endsFor = key;
  }
  const [from, to] = t.ends, end = k < 0.5 ? from : to, size = from.size + (to.size - from.size) * k, s = el.style;
  s.fontSize = size + 'px'; s.whiteSpace = end.space;
  s.maxWidth = Number.isFinite(end.wide) ? end.wide * size / end.size * 1.002 + 'px' : 'none'; // (a hair more, or a rounding breaks a line)
  const r = pane.rect(el.getBoundingClientRect()), [x, y] = anchorIn(t.area, r.width, r.height, p.pin, p.x, p.y, { left: 0, center: -0.5, right: -1 }[p.align] ?? -0.5);
  s.left = x + 'px'; s.top = y + 'px';
}

// texts: [{ id, channel, params, inPlace, grid }], params complete (defaults filled
// in); inPlace: the shape of the letters reaches the picture where it is.
// channel: its place in the text mask, or null when nothing reads its shape.
// grid: where its letters go as points (letters.js), or null. typed: a Render Type draws them (type.js).
const LONGEST = 500; // letters people can type into a Text
// menus: the Menus, [{ id, items, params }] (menu.js): elements in the same layer.
export function createDesign(texts, menus = []) {
  const layer = document.createElement('div');
  layer.className = 'bbops-live-design';
  Object.assign(layer.style, { position: pane.position(), inset: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '0' });
  const items = texts.map((t) => {
    const el = document.createElement('div');
    el.dataset.liveText = t.id;
    el.style.pointerEvents = 'auto';
    style(el, t.params, t.inPlace, !!t.grid);
    layer.append(el);
    return { ...t, params: { ...t.params }, el, wired: {} };
  });
  pane.lay(layer); pane.host().append(layer);
  const bars = menus.map((m) => ({ ...m, params: { ...m.params }, ...createBar_(m) }));
  if (bars.length) layer.style.zIndex = '1'; // (a Menu lies over the letters and cards that a Render Type carries)
  function createBar_(m) { const bar = createBar(m, layer); return { bar, area: null, places: null, placesFor: '' }; }
  const setBar = (m) => { m.bar.dress(m.params, { area: m.area, view: view(), places: m.places, grow: m.grow }); };
  let ruler = null, said = 0;
  const lengths = new Map(); // what texts measured, for blocks that hug them
  let version = 0, setFor = '', fontsIn = 0, own = null;
  const view = () => own || [pane.w, pane.h];
  // What a Text says (holes.js): the numbers on its wires, the row of a point, words the page gave.
  let word = () => undefined;
  const say = (t, text, q, i) => fillIn(text, { row: i, ...q, wired: t.wired, word });
  // A Text people type in ("field"): what they type goes out under that name, as if the page gave it, and what the page
  // gives under that name stands in it. Until then it shows its own text.
  let typed = () => {};
  const isField = (t) => !!String(t.params.field || '').trim(), nameOf = (t) => String(t.params.field).trim(), busy = (t) => document.activeElement === t.el;
  function typeIn(t) {
    const w = word(nameOf(t));
    if (w !== t.saw) { t.saw = w; if (!busy(t)) t.typed = w; } // (while somebody types, what they typed before is on its way back)
    return t.typed || (busy(t) && t.typed !== undefined ? '' : null);
  }
  function openField(t) {
    const { el } = t, on = isField(t);
    if (on === !!t.field) return;
    t.field = on;
    if (!on) { ['contenteditable', 'role', 'aria-label', 'spellcheck'].forEach((k) => el.removeAttribute(k)); Object.assign(el.style, { outline: '', cursor: '', minWidth: '', minHeight: '' }); t.typed = undefined; return; }
    el.setAttribute('contenteditable', 'plaintext-only');
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    Object.entries({ role: 'textbox', 'aria-label': nameOf(t), spellcheck: 'false' }).forEach(([k, v]) => el.setAttribute(k, v));
    Object.assign(el.style, { outline: 'none', cursor: 'text', minWidth: '0.5em', minHeight: '1em' });
    if (t.heard) return;
    t.heard = true;
    el.addEventListener('focus', () => setTimeout(() => { if (t.field && !t.typed && busy(t)) getSelection().selectAllChildren(el); })); // (typing replaces what stood there; the browser puts its caret after this event)
    el.addEventListener('blur', () => { if (t.field) changed(t); });
    el.addEventListener('keydown', (e) => {
      if (!t.field) return;
      e.stopPropagation(); // (a key that is typed is no shortcut)
      if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey && !e.isComposing)) { e.preventDefault(); el.blur(); }
    });
    el.addEventListener('input', () => {
      if (!t.field) return;
      const all = el.innerText.replace(/\n$/, '').slice(0, LONGEST);
      t.typed = all; typed(nameOf(t), all); changed(t);
    });
  }
  const changed = (t) => { put(t); version++; said++; wake(); };
  const listOfRows = (t) => t.got?.list || [], one = (t) => t.fed && t.params.rows === 'one';
  const many = (t) => t.fed === 'places' && !one(t) && !t.field;
  // The whole text as it stands on the page now, for a Text that is one block of text.
  function textOf(t) {
    const own = t.field ? typeIn(t) : null; if (own !== null) return own;
    const list = listOfRows(t), text = t.params.text;
    if (one(t)) { const n = list.length, at = t.rowIn === undefined ? +t.params.row : t.rowIn + (t.adds ? +t.params.row : 0), k = n ? ((Math.floor(at + 1e-4) % n) + n) % n : 0; return n ? say(t, text, list[k], k) : ''; }
    if (t.fed) { // (a line for every row, so row 3 is line 3; made again only when the rows, the text or what it reads changed)
      const key = JSON.stringify([text, t.wired, holesOf(text).map((n) => word(n))]);
      if (!t.rowText || t.rowText.got !== t.got || t.rowText.key !== key) t.rowText = { got: t.got, key, text: list.map((q, i) => say(t, text, q, i).replace(/\s*\n\s*/g, ' ') || '\u2013').join('\n') };
      return t.rowText.text;
    }
    return holesOf(text).length ? fillIn(text, { wired: t.wired, word, keep: true }) : text;
  }
  const carded = (t) => t.fed && !one(t) && !t.field && t.params.card === 'on';
  const put = (t, words = true) => {
    openField(t);
    if (carded(t)) { t.full = null; cards(t, view(), words, (text, q, i) => say(t, text, q, i)); if (many(t)) placeCards(t, view()); return; }
    if (many(t)) { t.full = null; labels({ ...t, got: t.got || { list: [] } }, view(), words, (text, q, i) => say(t, text, q, i)); return; }
    if (t.el.firstElementChild && !t.el.dataset.parts) { t.el.textContent = ''; t.el.style.height = ''; } // (it was one for every point; not the parts of a text in colours: write() made those)
    if (words || !t.full) t.full = { ...t.params, text: textOf(t) }; else t.full = { ...t.params, text: t.full.text };
    style(t.el, t.full, t.inPlace, !!t.grid, t.area, view(), t.grow); if (t.glide && t.area) { t.fonts = fontsIn; between(t, view()); }
  };
  const dress = () => { setFor = `${view().join(' ')} ${screen.k} ${fontsIn}`; for (const t of items) put(t); for (const m of bars) setBar(m); };
  dress();
  // A font that arrives later sets the text again: one of a Text, or one the page was still loading.
  let wake = () => {};
  const arrived = () => { fontsIn++; said++; version++; wake(); }, stop = onFont(arrived);
  document.fonts.addEventListener('loadingdone', arrived);

  const of = (key) => items.find((x) => key.startsWith(x.id + '_') && key.slice(x.id.length + 1) in x.params) || bars.find((x) => key.startsWith(x.id + '_') && key.slice(x.id.length + 1) in x.params);
  return {
    items,
    // The Menus (menu.js): one of them, for createMenus. places(known): where their points are, when that changed.
    bar(id) { const m = bars.find((x) => x.id === id); return { params: m.params, rects: m.bar.rects, boxes: m.bar.boxes, placed: !!m.places && m.places.length >= m.items.length, compact: m.bar.compact, told: m.bar.told, heard: m.bar.heard, paint: (s) => m.bar.paint(m.params, s) }; },
    get bars() { return bars.length; },
    places(known) {
      for (const m of bars) {
        const got = known(m.id, 'places'), v = got?.v ?? '';
        if (v === m.placesFor) continue;
        m.placesFor = v; m.places = got ? got.list.filter(Boolean) : null; setBar(m);
      }
    },
    drawBars(ctx, k, letters) { for (const m of bars) m.bar.draw(ctx, k, m.params, letters); },
    onChange(f) { wake = f; },
    onType(f) { typed = f; },
    // A canvas of another size than the window: that of a comp in a block, or in a format of its own (instances.js).
    view(w, h) {
      if (own ? own[0] === w && own[1] === h : w === pane.w && h === pane.h) return;
      own = [w, h]; Object.assign(layer.style, { right: 'auto', bottom: 'auto', width: w + 'px', height: h + 'px' });
    },
    // Resolves when the fonts of the Texts are there, or could not be read.
    loaded: () => Promise.all([...items, ...bars].map((t) => fontOf(fileOf(t.params))?.ready)),
    problems: () => [...items, ...bars].map((t) => [t.id, fontOf(fileOf(t.params))?.wrong]).filter(([, w]) => w).concat(bars.flatMap((m) => m.wrong.map((w) => [m.id, w + '.']))),
    has: (key) => !!of(key),
    get(key) { const t = of(key); return t?.params[key.slice(t.id.length + 1)]; },
    set(key, value) {
      const m = of(key);
      if (m?.bar) { const k = key.slice(m.id.length + 1); m.params[k] = typeof m.params[k] === 'number' ? +value : value; setBar(m); said++; return; }
      for (const t of items) {
        const k = key.slice(t.id.length + 1);
        if (!key.startsWith(t.id + '_') || !(k in t.params)) continue;
        t.params[k] = typeof t.params[k] === 'number' ? +value : value;
        put(t);
        version++; said++;
      }
    },
    // The block of a Layout a Text stands in (layout.js), and where it comes from and goes to when it is on its way.
    place(id, area, glide = null, grow = null) {
      for (const m of bars) if (m.id === id && (String(m.area) !== String(area) || (grow || null) !== (m.grow || null))) { m.area = area; m.grow = grow; setBar(m); }
      for (const t of items) if (t.id === id && (String(t.area) !== String(area) || !glide !== !t.glide || (grow || null) !== (t.grow || null))) {
        t.area = area; t.glide = glide; t.grow = grow || null; version++;
        if (glide && !many(t) && t.full) { t.fonts = fontsIn; between(t, view()); } else put(t);
      }
    },
    // What the Texts say now, for those that say something from elsewhere. Says whether anything changed.
    // known(id, 'data'): the points in "data" (orderplan.js). value(id, name): the number on a wire, or null. word(name): what
    // the page gave. time: seconds; still: the clock stands, so what changed is there at once and not at its next turn.
    get open() { return items.some((t) => t.fed || t.says?.length || t.field || holesOf(t.params.text).length); },
    fill({ known = () => null, value = () => null, word: given = () => undefined, time = 0, still = false }) {
      let other = false;
      word = given;
      for (const t of items) {
        if (!t.fed && !t.says?.length && !t.field && !holesOf(t.params.text).length) continue;
        const rate = +t.params.update || 0, turn = rate > 0 ? Math.floor(time * rate + 1e-6) : time, due = still || t.field || t.said === undefined || turn !== t.said;
        let words = false, moved = false;
        if (t.fed) {
          const got = known(t.id, 'data') || { v: '', list: [] };
          if (!t.got || t.got.v !== got.v) { t.got = { v: got.v, list: got.list, gap: got.gap, down: got.down }; t.owes = true; moved = true; }
        }
        if (due) {
          t.said = turn;
          for (const k of t.says || []) { const v = value(t.id, k); if (v === null || !Number.isFinite(v)) continue; if (k === 'row') t.rowIn = v; else t.wired[k] = v; }
          const sig = many(t) ? JSON.stringify([t.wired, holesOf(t.params.text + t.params.foot).map((n) => word(n))]) : textOf(t);
          words = !!t.owes || sig !== t.sig; t.sig = sig; t.owes = false;
          if (!many(t) && words && t.full?.text === sig) words = false; // (it says the same)
        }
        if (!words && !(moved && many(t))) continue;
        put(t, words); version++; other = true;
        if (words) said++;
      }
      return other;
    },
    // How long the longest of these Texts is along an axis with "across" pixels the other way, or null without one: for a
    // block that hugs them. Measured on an element of its own, once for every text and size. said: changes with what they say.
    said: () => said,
    hug(ids, axis, across, canvas) {
      const mine = items.filter((t) => ids.includes(t.id)), nav = bars.filter((m) => ids.includes(m.id));
      if (!mine.length && !nav.length) return null;
      return Math.max(...nav.map((m) => { m.bar.dress(m.params, { area: axis === 'x' ? [0, 0, canvas[0], across] : [0, 0, across, canvas[1]], view: view(), places: null }); const n = m.bar.needs(axis); setBar(m); return n; }), ...mine.map((t) => {
        const p = t.full || t.params, key = JSON.stringify([p, axis, across, canvas, fontsIn, screen.k]);
        if (!lengths.has(key)) {
          if (!ruler) { ruler = document.createElement('div'); ruler.style.visibility = 'hidden'; ruler.setAttribute('aria-hidden', 'true'); layer.append(ruler); }
          if (lengths.size > 200) lengths.clear();
          lengths.set(key, hugOf(ruler, p, axis, across, canvas)); ruler.style.visibility = 'hidden';
        }
        return lengths.get(key);
      }));
    },
    // Only the Texts of the scenes in view are there to select and to be read out (Scenes). weights: for a Text in a
    // scene that a Blend Space mixes ('t:<id>' > its weight), the letters fade with it, on top of their own "show".
    show(inView, weights = null) {
      for (const t of items) {
        const v = inView.has('t:' + t.id) ? '' : 'hidden'; if (t.el.style.visibility !== v) t.el.style.visibility = v;
        const w = weights?.['t:' + t.id], f = w === undefined || w >= 0.999 ? '' : `opacity(${Math.max(0, w).toFixed(4)})`;
        if (t.el.style.filter !== f) t.el.style.filter = f;
      }
    },
    // Changes whenever the letters would land somewhere else in the mask.
    signature() {
      pane.lay(layer, ...view());
      if (setFor !== `${view().join(' ')} ${screen.k} ${fontsIn}`) dress(); // another format, or a font that came in
      let s = '#' + version;
      for (const { el } of items) { const r = pane.rect(el.getBoundingClientRect()); s += '|' + r.left.toFixed(1) + ',' + r.top.toFixed(1) + ',' + r.width.toFixed(1) + ',' + r.height.toFixed(1); }
      return s;
    },
    // The letters of a Text as rows for the GPU, as they stand on the page now.
    letters({ el, params }) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      const list = measure(el, params.per, size, params.tracking * size);
      return { ...letterRows(list, size, typeof params.colour === 'string' ? rgb(params.colour) : params.colour), list, size };
    },
    destroy() { stop(); document.fonts.removeEventListener('loadingdone', arrived); layer.remove(); },
  };
}
