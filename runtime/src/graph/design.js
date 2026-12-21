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
import { anchorIn } from './layout.js';
import { fillIn, holesOf } from './holes.js';
import { STRETCH, familyOf, fontOf, onFont, setSize } from './textfit.js';

const hex = (c) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');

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
  if (el.textContent !== p.text) el.textContent = p.text;
  if (!el.isConnected) return; // (nothing to measure yet)
  if (!area) { setSize(el, p, ...view); return; }
  setSize(el, p, ...against(area, grow, view));
  const r = el.getBoundingClientRect(), [x, y] = anchorIn(area, r.width, r.height, p.pin, p.x, p.y, { left: 0, center: -0.5, right: -1 }[p.align] ?? -0.5);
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
  if (p.in) size = Math.min(p.max > 0 ? p.max : Infinity, Math.max(p.min > 0 ? p.min : 0, size));
  Object.assign(s, { left: '0', top: '0', width: '100%', height: '100%', maxWidth: 'none', transform: 'none', fontSize: size + 'px', pointerEvents: 'none' });
  const kinds = [p.text, ...(p.foot && got.list[0]?.foot ? [p.foot] : [])], rows = got.list.slice(0, MOST_LABELS), n = rows.length * kinds.length;
  if (el.children.length !== n) words = true;
  while (el.children.length > n || (el.firstChild && el.firstChild.nodeType === 3)) el.lastChild.remove();
  while (el.children.length < n) { const e = document.createElement('div'); Object.assign(e.style, { position: 'absolute', width: 'max-content', whiteSpace: 'pre-wrap', pointerEvents: 'auto' }); el.append(e); }
  rows.forEach((q, i) => kinds.forEach((text, k) => {
    const e = el.children[i * kinds.length + k], z = e.style;
    if (!q) { z.display = 'none'; return; }
    const at = k ? q.foot : [q.x, q.y], way = k ? -1 : 1, align = k ? other[p.align] || p.align : p.align;
    if (words) { const s = say(text, q, i); if (e.textContent !== s) e.textContent = s; }
    // Side by side on an axis, a name gets the room there is until the next one.
    const wide = k && !got.down && got.gap > 0 && !p.shiftX ? got.gap * 0.96 : p.width / 100 * a[0];
    Object.assign(z, { display: '', textAlign: align, maxWidth: wide + 'px', left: at[0] + p.shiftX * size * way + 'px', top: at[1] + p.shiftY * size * way + 'px',
      transform: `translate(${{ left: '0', right: '-100%' }[align] || '-50%'}, ${p.shiftY * way > 0 && k ? '0' : p.shiftY * way < 0 && k ? '-100%' : '-50%'})` });
  }));
}

// How many pixels a text needs along an axis, for a block that hugs it (layout.js). el: an element on the page to measure on.
export function hugOf(el, p, axis, across, canvas) {
  style(el, p, true, false, null, axis === 'x' ? [canvas[0], across] : [across, canvas[1]]);
  const r = el.getBoundingClientRect();
  return Math.ceil((axis === 'x' ? r.width : r.height) - 0.05);
}

// Between two arrangements of a Layout (glide: { a, b, k }, layout.js). Finding a size tries several, which is too much for
// every picture, and a line that breaks somewhere else on the way would jump. So the size and the lines are worked out
// at both ends, once, and between them the letters go from the one size to the other; the lines change halfway.
function between(t, view) {
  const { el, glide: { a, b, k, grow } } = t, p = t.full || t.params, key = JSON.stringify([p, a, b, view, grow, t.fonts]);
  if (t.endsFor !== key) {
    t.ends = [a, b].map((r, i) => { style(el, p, t.inPlace, !!t.grid, r, view, grow[i]); return { size: parseFloat(el.style.fontSize), wide: parseFloat(el.style.maxWidth), space: el.style.whiteSpace }; });
    t.endsFor = key;
  }
  const [from, to] = t.ends, end = k < 0.5 ? from : to, size = from.size + (to.size - from.size) * k, s = el.style;
  s.fontSize = size + 'px'; s.whiteSpace = end.space;
  s.maxWidth = Number.isFinite(end.wide) ? end.wide * size / end.size * 1.002 + 'px' : 'none'; // (a hair more, or a rounding breaks a line)
  const r = el.getBoundingClientRect(), [x, y] = anchorIn(t.area, r.width, r.height, p.pin, p.x, p.y, { left: 0, center: -0.5, right: -1 }[p.align] ?? -0.5);
  s.left = x + 'px'; s.top = y + 'px';
}

// texts: [{ id, channel, params, inPlace, grid }], params complete (defaults filled
// in); inPlace: the shape of the letters reaches the picture where it is.
// channel: its place in the text mask, or null when nothing reads its shape.
// grid: where its letters go as points (letters.js), or null. typed: a Render Type draws them (type.js).
const LONGEST = 500; // letters people can type into a Text
export function createDesign(texts) {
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
  pane.host().append(layer);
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
    if (t.fed) return list.map((q, i) => say(t, text, q, i).replace(/\s*\n\s*/g, ' ') || '\u2013').join('\n'); // (a line for every row, so row 3 is line 3)
    return holesOf(text).length ? fillIn(text, { wired: t.wired, word, keep: true }) : text;
  }
  const put = (t, words = true) => {
    openField(t);
    if (many(t)) { t.full = null; labels({ ...t, got: t.got || { list: [] } }, view(), words, (text, q, i) => say(t, text, q, i)); return; }
    if (t.el.firstElementChild) { t.el.textContent = ''; t.el.style.height = ''; } // (it was one for every point)
    if (words || !t.full) t.full = { ...t.params, text: textOf(t) }; else t.full = { ...t.params, text: t.full.text };
    style(t.el, t.full, t.inPlace, !!t.grid, t.area, view(), t.grow); if (t.glide && t.area) { t.fonts = fontsIn; between(t, view()); }
  };
  const dress = () => { setFor = `${view().join(' ')} ${fontsIn}`; for (const t of items) put(t); };
  dress();
  // A font that arrives later sets the text again: one of a Text, or one the page was still loading.
  let wake = () => {};
  const arrived = () => { fontsIn++; said++; version++; wake(); }, stop = onFont(arrived);
  document.fonts.addEventListener('loadingdone', arrived);

  return {
    items,
    onChange(f) { wake = f; },
    onType(f) { typed = f; },
    // A canvas of another size than the window: that of a comp in a block, or in a format of its own (instances.js).
    view(w, h) {
      if (own ? own[0] === w && own[1] === h : w === pane.w && h === pane.h) return;
      own = [w, h]; Object.assign(layer.style, { right: 'auto', bottom: 'auto', width: w + 'px', height: h + 'px' });
    },
    // Resolves when the fonts of the Texts are there, or could not be read.
    loaded: () => Promise.all(items.map((t) => fontOf(t.params.file)?.ready)),
    problems: () => items.map((t) => [t.id, fontOf(t.params.file)?.wrong]).filter(([, w]) => w),
    has: (key) => items.some((t) => key.startsWith(t.id + '_') && key.slice(t.id.length + 1) in t.params),
    get(key) { const t = items.find((x) => key.startsWith(x.id + '_') && key.slice(x.id.length + 1) in x.params); return t?.params[key.slice(t.id.length + 1)]; },
    set(key, value) {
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
      const mine = items.filter((t) => ids.includes(t.id));
      if (!mine.length) return null;
      return Math.max(...mine.map((t) => {
        const p = t.full || t.params, key = JSON.stringify([p, axis, across, canvas, fontsIn]);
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
      if (setFor !== `${view().join(' ')} ${fontsIn}`) dress(); // another format, or a font that came in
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
