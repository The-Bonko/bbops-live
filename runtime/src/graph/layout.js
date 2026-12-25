// bbops live — the Layout node: rows, columns and grids of blocks with a name, for the whole canvas.
//
// One node holds everything that depends on the shape of the screen. Its text is a list of blocks:
//
//   row                     the canvas is a row (or a column, or "grid 3": three columns)
//     column 1              a column in that row, one part wide
//       title 2             a block called title, two parts high
//       menu 1 min 80       one part, never lower than 80 pixels
//     picture 60%           a block of 60% of the canvas between its edges
//     side 320px            a block of 320 pixels
//     note hug              as large as the Text in it: as high in a column, as wide in a row
//
// A name that stands there more than once is a repeat: "card" three times is the same content three times. The blocks
// are then called card, card 2 and card 3, and what stands in "card" stands in all of them (resolveRepeats). A copy may
// have values of its own, which its node keeps under "copies".
//
// What stands further in lies in the line above it, four deep at most. A block that is a whole design in itself is a comp.
//
//   picture 2 at 60% right bottom        smaller than its place: 60% of it, in that corner. "at 60% 40%" is a width and a height
//   detail logo 120px 60px in picture right bottom        over the others, held to that corner of "picture"
//   detail note 240px hug left top 24px                   the same on the whole canvas, as high as its Text, 24 pixels from the corner
//
// A detail keeps its distance to its corner whatever happens to the mask it lies in: without a number that is "inset". In a
// mask that is too small for it, it gets smaller, so it never sticks out. In one that repeats, every copy has it.
//
// In the studio a block is called a mask, and all of this is dragged on the canvas (studio/masks.js); this text is how it is kept.
//
// The nodes that make something (Text, Shape, Image, Film In, Camera In) name their block with "in". Everything they
// measure is then a part of that block instead of the canvas. Sizes go from the outside in: the canvas says how large
// a block is and the block says how large its content is, so no two rules can disagree. A block that hugs its Text is the
// one exception, and it has one rule: in the direction it grows, that Text measures itself by the canvas.
//
// A second arrangement for a tall screen says only what is different ("tall", see tallOf). Which of the two counts
// follows from the shape of the canvas, or from a slider ("arrange"), and going from one to the other takes "glide" seconds.
// A third one for a tablet ("tablet", in the same words, also against the first) lies between them: a screen that is
// not tall but less wide than "tablet ratio" (or fewer pixels than "tablet width") has it. Without it there are two.
//
// Plain code, without a page: the runtime (createAreas), the kernels of a node in a block (nodes.js), the text
// (design.js), the curves and the handles of the studio all use this file, so they always agree.

import { PORT } from './types.js';
import { FIELD, FIELD_OUT, fieldAt, MOVING, REST, motionOf, moveLine } from './flowing.js';
import { seedOf, variedIn } from './vary.js';

export const PINS = ['off', 'left top', 'top', 'right top', 'left', 'middle', 'right', 'left bottom', 'bottom', 'right bottom'];
// A pin as two numbers: -1 left or top, 0 the middle, 1 right or bottom. null: "off", its place is x and y alone.
// Pinned, x and y still move it, counted from 50.
export const pinOf = (pin) => (!pin || pin === 'off' || !PINS.includes(pin) ? null : [/left/.test(pin) ? -1 : /right/.test(pin) ? 1 : 0, /top/.test(pin) ? -1 : /bottom/.test(pin) ? 1 : 0]);
// A height that stays between two limits; 0 as the largest is no limit. Limits are there for who looks: they count in pixels
// of the page, however large a canvas with a format is shown there (screen.k, see core/pane.js).
export const screen = { k: 1 };
export const within = (v, min, max) => Math.max((+min || 0) / screen.k, max > 0 ? Math.min(v, max / screen.k) : v);
// The numbers and choices every node that can stand in a block has. They exist only while "in" names one ("placed"), so
// a graph without a Layout keeps its kernels to the letter. ax to ah: the block in pixels, filled in by the runtime.
export const inBlock = (more = {}, page = false) => ({
  in: { v: '', text: true, fixed: true, wire: false, blocks: true, tab: 'Place', ...more, help: 'the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask' },
  pin: { placed: true, v: 'off', choice: PINS, ...(page ? { dom: true } : { fixed: true }), tab: 'Place', ...more, help: 'to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is' },
  min: { placed: true, late: true, v: 0, min: 0, max: 4000, soft: [0, 400], ...(page ? { dom: true } : null), tab: 'Place', ...more, help: page ? 'the smallest its letters get, in pixels, whatever the mask' : 'the lowest it gets, in pixels, whatever the mask; its proportions stay' },
  max: { placed: true, late: true, v: 0, min: 0, max: 4000, soft: [0, 1000], ...(page ? { dom: true } : null), tab: 'Place', ...more, help: page ? 'the largest its letters get, in pixels, whatever the mask. 0 is no limit' : 'the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit' },
  ...(page ? null : Object.fromEntries(['ax', 'ay', 'aw', 'ah'].map((k) => [k, { placed: true, late: true, v: 0, hidden: true }]))),
});

export const MOST_BLOCKS = 24;
const DEEP = 4, KINDS = ['row', 'column', 'grid'];

// ---------------------------------------------------------------- reading
// The text as a tree: { root, wrong: [messages] }. A node of the tree: { kind (null: a block without others in it), name, n (columns of a grid),
// size: { v, unit: 'part' | '%' | 'px' }, min, max, at (null: it fills its place, else { w, h: %, pin }), line (its number in the text), items }.
// root.details: { name, detail: true, w, h: { v, unit: 'px' | '%' | 'hug' }, inside (the block it lies in, '' the canvas), pin, off (null, or [x, y] in pixels) }.
const SIDES = ['left', 'right', 'top', 'bottom', 'middle'];
// Up to two words that say a side or a corner, taken from the front of words. null: they contradict each other.
function pinFrom(words) {
  const q = []; while (words.length && q.length < 2 && SIDES.includes(words[0].toLowerCase())) q.push(words.shift().toLowerCase());
  const x = q.filter((s) => s === 'left' || s === 'right'), y = q.filter((s) => s === 'top' || s === 'bottom');
  return x.length > 1 || y.length > 1 ? null : [...x, ...y].join(' ') || 'middle';
}
const LENGTH = /^(\d+\.?\d*|\.\d+)(px|%)?$/i, lengthOf = (w) => { const m = LENGTH.exec(w || ''); return m && { v: +m[1], unit: m[2] === '%' ? '%' : 'px' }; };
const noted = (raw, it, above) => { const note = /#.*$/.exec(raw)?.[0]; if (note) it.note = note.trimEnd(); if (above.length) it.above = above.splice(0); };
function readDetail(words, line) {
  const it = { kind: null, detail: true, name: words[0], said: words[0], w: null, h: null, inside: '', pin: 'right bottom', off: null, line, items: [], n: 1, size: { v: 1, unit: 'part' }, min: 0, max: 0 };
  words = words.slice(1);
  it.w = lengthOf(words[0]); if (it.w) words.shift();
  if (it.w && words[0]?.toLowerCase() === 'hug') { it.h = { v: 1, unit: 'hug' }; words.shift(); } else if (it.w && lengthOf(words[0])) it.h = lengthOf(words.shift());
  if (!it.w || !(it.w.v > 0) || it.h && !(it.h.v > 0)) return 'a detail needs a size, as "detail logo 120px 60px" or "detail note 240px hug"';
  it.h ||= { ...it.w };
  if (words[0]?.toLowerCase() === 'in') {
    words.shift(); if (!words.length) return '"in" says in which mask it lies';
    it.inside = words.shift(); if (/^\d+$/.test(words[0] || '')) it.inside += ' ' + words.shift();
  }
  if (words.length && SIDES.includes(words[0].toLowerCase())) { it.pin = pinFrom(words); if (!it.pin) return 'those two sides are across from each other'; }
  if (words.length && lengthOf(words[0])) { const x = lengthOf(words.shift()), y = lengthOf(words[0]) || x; if (words.length) words.shift(); if (x.unit === '%' || y.unit === '%') return 'the distance to its corner is in pixels'; it.off = [x.v, y.v]; }
  return words.length ? `"${words[0]}" is not understood: a detail is a name, a size, "in" and a mask, a corner, and perhaps its distance to that corner in pixels` : it;
}
// One text by itself: { root, details, wrong }, the details not yet put into their masks (settle).
export function parseLayout(text) {
  const wrong = [], top = [], open = [], details = [], above = [], names = new Map(); // open: the lines that this one may lie in, with how far in they stand
  String(text ?? '').split('\n').forEach((raw, line) => {
    const bare = raw.replace(/#.*$/, '').replace(/\t/g, '  ');
    if (!bare.trim()) { if (raw.trim()) above.push(raw.trimEnd()); return; }
    const bad = (why) => { wrong.push(`"${bare.trim()}": ${why}`); };
    const far = /^ */.exec(bare)[0].length, words = bare.trim().split(/\s+/);
    if (words[0].toLowerCase() === 'detail' && /^[a-z_][\w-]*$/i.test(words[1] || '') && !/^(min|max|hug|at)$/i.test(words[1])) {
      const it = readDetail(words.slice(1), line);
      if (typeof it === 'string') bad(it); else { noted(raw, it, above); details.push(it); }
      return;
    }
    const it = { kind: null, name: '', n: 1, size: { v: 1, unit: 'part' }, min: 0, max: 0, at: null, line, items: [] };
    if (KINDS.includes(words[0].toLowerCase())) {
      it.kind = words.shift().toLowerCase();
      if (it.kind === 'grid') { const n = +words.shift(); if (!(n >= 1 && n <= 12 && n % 1 === 0)) return bad('a grid says how many columns it has, 1 to 12, as "grid 3"'); it.n = n; }
    }
    if (words.length && /^[a-z_][\w-]*$/i.test(words[0]) && !/^(min|max)$/i.test(words[0])) it.name = words.shift();
    if (words[0]?.toLowerCase() === 'hug') {
      if (it.kind) return bad('only a block hugs its text, not a row, a column or a grid');
      words.shift(); it.size = { v: 1, unit: 'hug' }; it.sized = true;
    } else if (words.length && /^[\d.]+(%|px)?$/i.test(words[0])) {
      const w = words.shift(), v = parseFloat(w);
      if (!(v > 0)) return bad('a size is more than 0');
      it.size = { v, unit: /%$/.test(w) ? '%' : /px$/i.test(w) ? 'px' : 'part' }; it.sized = true;
    }
    while (words.length) {
      const k = words.shift().toLowerCase();
      if (k === 'at') {
        const w = lengthOf(words[0]); if (w?.unit !== '%' || !(w.v > 0)) return bad('"at" says how much of its place it takes, as "at 60%" or "at 60% 40% right bottom"');
        words.shift(); const h = lengthOf(words[0])?.unit === '%' ? lengthOf(words.shift()) : w, pin = pinFrom(words);
        if (!pin) return bad('those two sides are across from each other');
        if (it.kind) return bad('only a block can be smaller than its place, not a row, a column or a grid');
        if (it.size.unit === 'hug') return bad('a block that hugs its text has the size of that text');
        it.at = { w: Math.min(100, w.v), h: Math.min(100, h.v || 100), pin }; continue;
      }
      const v = parseFloat(words[0]);
      if (!(k === 'min' || k === 'max') || !(v >= 0) || !/^[\d.]+(px)?$/i.test(words[0])) return bad(`"${k}" is not understood: a line is a name, a size (2, 40%, 300px or hug) and perhaps "min 80", "max 400" or "at 60% right bottom"`);
      it[k] = v; words.shift();
    }
    if (!it.kind && !it.name) return bad('a block needs a name');
    if (it.name) {
      const key = it.name.toLowerCase(), nth = (names.get(key) || 0) + 1;
      if ([...names.values()].reduce((s, n) => s + n, 0) >= MOST_BLOCKS) return bad(`${MOST_BLOCKS} blocks is the most`);
      names.set(key, nth); it.said = it.name;
      if (nth > 1) it.name = `${it.name} ${nth}`; // (a name in the text has no space, so this one is free)
    }
    while (open.length && open[open.length - 1].far >= far) open.pop();
    const up = open[open.length - 1]?.it;
    if (up && !up.kind) return bad(`it stands inside "${up.name}", which is a block: write "row ${up.name}" or "column ${up.name}" to put others in it`);
    if (it.kind && open.length >= DEEP) return bad(`that is more than ${DEEP} deep. Make it a comp of its own`);
    if (up?.kind === 'grid' && it.sized) return bad('every cell of a grid is as large as the others, so it takes no size');
    noted(raw, it, above); (up ? up.items : top).push(it);
    open.push({ far, it });
  });
  // One row, column or grid on the first line holds everything; without it the lines are a row.
  const root = top.length === 1 && top[0].kind ? top[0] : { kind: 'row', name: '', n: 1, size: { v: 1, unit: 'part' }, min: 0, max: 0, at: null, line: -1, items: top };
  if (above.length) root.below = above;
  return { root, details, wrong };
}
// The details in their masks. One that lies in a mask that repeats lies in every copy of it, as a repeat itself (first: the line it is of).
function settle({ root, details, wrong }) {
  const all = blocksOf({ ...root, details: [] }), count = new Map(), out = [];
  for (const n of all) count.set(baseOf(n), (count.get(baseOf(n)) || 0) + 1);
  let many = all.length;
  const add = (d, inside, first) => {
    if (many >= MOST_BLOCKS) { const m = `${MOST_BLOCKS} blocks is the most`; if (!wrong.includes(m)) wrong.push(m); return null; }
    const key = keyOf(d.said), nth = (count.get(key) || 0) + 1; count.set(key, nth); many++;
    const it = first ? { ...d, first, inside } : d; it.inside = inside; it.name = nth > 1 ? `${d.said} ${nth}` : d.said; out.push(it); return it;
  };
  const times = new Map(); for (const n of all) times.set(baseOf(n), (times.get(baseOf(n)) || 0) + 1);
  for (const d of details) {
    d.within = d.inside; // as the line says it
    const key = keyOf(d.inside), known = all.some((n) => keyOf(n) === key), each = known && !/ \d+$/.test(d.inside) ? times.get(key) || 1 : 1;
    if (d.inside && !known) { wrong.push(`"detail ${d.said}": there is no mask "${d.inside}" to lie in, so it takes the canvas`); add(d, ''); continue; }
    const one = add(d, d.inside && key); if (one) for (let i = 2; i <= each; i++) add(d, `${key} ${i}`, one);
  }
  root.details = out;
  return { root, wrong };
}
export const readLayout = (text) => settle(parseLayout(text));
// ---------------------------------------------------------------- the second arrangement
// "tall" says only what is different from the first text ("rows"):
//
//   menu 0.6                a line by itself: that block has another size, where it is
//   column                  only a first line: the whole turns, everything in it stays as it was
//   column                  a first line with lines in it: a new division. A block without a size keeps the one it
//     picture 3             had, and a block that is not named comes after the others, so none can get lost
//     title 2
//   detail logo 60px in title left top      that detail lies somewhere else, or has another size; the others stay
//
// Gives { root, wrong } as readLayout does, or null when there is no second arrangement.
export function tallOf(rows, tall) {
  const more = parseLayout(tall);
  if (!more.root.items.length && more.root.line < 0 && !more.details.length) return more.wrong.length ? { root: readLayout(rows).root, wrong: more.wrong } : null;
  const { root, details: first } = parseLayout(rows), wrong = more.wrong, named = new Map(), bare = (n) => { delete n.note; delete n.above; delete n.below; n.items.forEach(bare); };
  bare(root); first.forEach(bare); // (the notes of the first text are not those of this one)
  // The details of the first arrangement, each as this one says it when it does.
  const nth = (list, d) => list.filter((q) => keyOf(q.said) === keyOf(d.said)).indexOf(d), said = new Set();
  const details = first.map((d) => { const o = more.details.find((q) => keyOf(q.said) === keyOf(d.said) && nth(more.details, q) === nth(first, d)); if (o) said.add(o); return o || d; }).concat(more.details.filter((q) => !said.has(q)));
  const done = (r) => settle({ root: r, details, wrong });
  (function walk(n) { if (n.name) named.set(n.name.toLowerCase(), n); n.items.forEach(walk); })(root);
  const sized = (to, from) => { if (from.sized) Object.assign(to, { size: from.size, min: 0, max: 0, sized: true }); if (from.min) to.min = from.min; if (from.max) to.max = from.max; if (from.at) to.at = from.at; };
  if (more.root.line < 0) {
    for (const it of more.root.items) {
      const own = named.get(it.name.toLowerCase()), once = it.name === it.said && !more.root.items.some((q) => q !== it && q.said?.toLowerCase() === it.said?.toLowerCase());
      if (!own || it.items.length) wrong.push(`"${it.name || it.kind}": in the tall arrangement a line by itself changes a block there is. For another division start with "row" or "column", and put the blocks in it`);
      else for (const n of once ? [...named.values()].filter((q) => q.said.toLowerCase() === it.said.toLowerCase()) : [own]) sized(n, it); // (said once: every repeat of it)
    }
    return done(root);
  }
  if (!more.root.items.length) return done({ ...root, kind: more.root.kind, n: more.root.n });
  const got = new Set(blocksOf(more.root).map((x) => x.toLowerCase()));
  (function walk(n) { n.items.forEach((it) => { const own = it.name && named.get(it.name.toLowerCase()); if (own && !it.sized) { const { min, max } = it; Object.assign(it, { size: own.size, min: min || own.min, max: max || own.max }); } if (own && !it.at && it.size.unit !== 'hug') it.at = own.at; walk(it); }); })(more.root);
  for (const [k, n] of named) if (!n.items.length && !n.kind && !got.has(k)) more.root.items.push(n);
  return done(more.root);
}
// The blocks of a Layout in a fixed order: those of the first arrangement, then what only the tall one has. This is the
// order of its points, and the place of every block in its numbers.
export const blockList = (rows, tall, tablet = '') => { const seen = new Map(); for (const r of [readLayout(rows).root, tallOf(rows, tall)?.root, tablet ? tallOf(rows, tablet)?.root : null]) if (r) for (const n of blocksOf(r)) if (!seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n); return [...seen.values()].slice(0, MOST_BLOCKS); };
// A division as text again (the borders of a tall arrangement that says only a part are dragged: then all of it is written down).
// than: the details of the first arrangement; those that are the same are left out. bare: a tall text that says only a few lines.
const tidyNumber = (v) => String(+(+v).toFixed(2)), detailLine = (d) => {
  const len = (q) => (q.unit === 'hug' ? 'hug' : tidyNumber(q.v) + q.unit), same = d.w.v === d.h.v && d.w.unit === d.h.unit, inside = d.within ?? d.inside;
  return ['detail', d.said, len(d.w), !same && len(d.h), inside && 'in ' + inside, d.pin, d.off && tidyNumber(d.off[0]) + 'px', d.off && d.off[0] !== d.off[1] && tidyNumber(d.off[1]) + 'px'].filter(Boolean).join(' ');
};
export function writeLayout(root, { than = [], bare = false } = {}) {
  const lines = [], num = tidyNumber, size = (i) => (i.size.unit === 'hug' ? 'hug' : i.size.unit === 'part' ? num(i.size.v) : num(i.size.v) + i.size.unit);
  const at = (a) => a && ['at', num(a.w) + '%', a.h !== a.w && num(a.h) + '%', a.pin !== 'middle' && a.pin].filter(Boolean).join(' ');
  const put = (n, line) => { lines.push(...(n.above || []), line + (n.note ? '  ' + n.note : '')); };
  const walk = (n, far, cell) => {
    put(n, ' '.repeat(far) + [n.kind && (n.kind === 'grid' ? 'grid ' + n.n : n.kind), n.said || n.name, (far || bare) && !cell && (!bare || n.sized) && size(n), n.min > 0 && 'min ' + num(n.min), n.max > 0 && 'max ' + num(n.max), at(n.at)].filter(Boolean).join(' '));
    n.items.forEach((i) => walk(i, far + 2, n.kind === 'grid'));
  };
  if (bare && root.line < 0) root.items.forEach((i) => walk(i, 0, false)); else walk(root, 0, true);
  const known = than.map(detailLine);
  for (const d of root.details || []) if (!d.first && !known.includes(detailLine(d))) put(d, detailLine(d));
  if (root.below) lines.push(...root.below);
  return lines.join('\n');
}
// The key of a block, as "in" says it: small letters, and "card 1" is the first of them, which is just "card".
export const keyOf = (name) => String(name ?? '').trim().toLowerCase().replace(/ 1$/, '');
export const baseOf = (name) => keyOf(name).replace(/ \d+$/, '');
export const blocksOf = (root) => { const out = []; (function walk(n) { if (n.name) out.push(n.name); n.items.forEach(walk); })(root); for (const d of root.details || []) out.push(d.name); return out; };

// ---------------------------------------------------------------- measuring
// How long every item is along a row or a column of "room" pixels (the gaps are out of it already).
// own: what every item that hugs its text needs, or null: without a text it is one part.
function lengths(items, room, own) {
  const base = items.map((i, k) => (own[k] !== null ? own[k] : i.size.unit === 'px' ? i.size.v : i.size.unit === '%' ? i.size.v / 100 * room : 0));
  const out = items.map((i, k) => within(base[k], i.min, i.max));
  // The parts share what is left. One that runs into its min or max keeps that, and the others share again.
  let free = items.map((_, k) => k).filter((k) => items[k].size.unit === 'part' || items[k].size.unit === 'hug' && own[k] === null);
  while (free.length) {
    const rest = Math.max(0, room - out.reduce((s, v, k) => s + (free.includes(k) ? 0 : v), 0)), sum = free.reduce((s, k) => s + items[k].size.v, 0);
    const want = free.map((k) => rest * items[k].size.v / sum), got = free.map((k, j) => within(want[j], items[k].min, items[k].max)), over = got.reduce((s, v, j) => s + v - want[j], 0);
    // (as in CSS: when the limits together ask for more, the ones that grew are settled first; for less, the ones that shrank)
    const held = free.filter((_, j) => (Math.abs(over) < 1e-6 ? true : over > 0 ? got[j] > want[j] : got[j] < want[j]));
    free.forEach((k, j) => { if (held.includes(k)) out[k] = got[j]; });
    free = free.filter((k) => !held.includes(k));
  }
  // More than there is room for: everything gets smaller by as much, so nothing leaves the canvas.
  const all = out.reduce((s, v) => s + v, 0);
  return all > room && all > 0 ? out.map((v) => v * room / all) : out;
}
// view: [w, h] of the canvas in CSS pixels. gap, pad: in % of its shorter side.
// hug(name, axis, across, view): how many pixels the texts in that block need along the axis, with "across" pixels in the
// other direction; null when there is none.
// inset: how far a detail stays from its corner, in % of that shorter side as well.
// Gives { blocks: Map(name in small letters -> [x, y, w, h] in pixels), grown: Map(name -> 'x' or 'y') of those that hug, edges: [{ a, b, axis, at, from, to, room }] }: the borders that can be dragged,
// items: Map(name -> its part of the tree), cells: Map(name -> the place of one that is smaller than that).
// move: how the masks move now (flowing.js), null for a Layout that stands still. rounds: Map(name -> how often it has gone by).
export function solveLayout(root, view, gap = 0, pad = 0, hug = () => null, inset = 0, move = null) {
  const short = Math.min(view[0], view[1]) / 100, g = Math.max(0, gap) * short, m = Math.min(Math.max(0, pad) * short, Math.min(view[0], view[1]) / 2 - 1);
  const blocks = new Map(), edges = [], grown = new Map(), items = new Map(), cells = new Map(), rounds = new Map(), ages = new Map(), stream = move?.flows ? streamOf(root) : null;
  let lines = 0; // (every mask and group counts one, so chance is another for each)
  const rect = (x, y, w, h) => { const l = Math.round(x), t = Math.round(y); return [l, t, Math.max(1, Math.round(x + w) - l), Math.max(1, Math.round(y + h) - t)]; };
  const moved = (o) => moveLine({ m: move, view, ...o });
  // The masks beside each other along an axis, each where it is now: put(i, at, length, round).
  const along = (wide, x, y, w, h, len, items, gg, flows, put) => {
    const all = wide ? w : h, start = wide ? x : y, side = view[wide ? 0 : 1], whole = flows ? [start <= m + 1, start + all >= side - m - 1] : [false, false];
    const from = whole[0] ? 0 : start, to = whole[1] ? side : start + all;
    const got = moved({ len, fixed: items.map((q) => !!q && (q.size?.unit === 'px' || q.size?.unit === 'hug')), line: items.map(() => lines++), from, all: to - from, gap: gg, flows, whole,
      limit: (l) => lengths(items.map((q, i) => ({ size: { unit: q?.size?.unit === 'px' || q?.size?.unit === 'hug' ? 'px' : 'part', v: Math.max(1e-3, l[i]) }, min: q?.min, max: q?.max })), len.reduce((s, v) => s + v, 0), items.map(() => null)),
      rectOf: (at, l) => (wide ? [at, y, l, h] : [x, at, w, l]) });
    got.forEach((q, i) => put(i, q.at, q.len, q.round, q.age));
    // The borders where they are now: between two that lie beside each other at this moment. How long each is at rest is what a drag changes.
    for (let i = 0; i < items.length - 1; i++) {
      const a = items[i], b = items[i + 1], end = got[i].at + got[i].len;
      if (a && b && a.size.unit !== 'hug' && b.size.unit !== 'hug' && Math.abs(got[i + 1].at - end - gg) < 1) edges.push({ a, b, axis: wide ? 'x' : 'y', at: end + gg / 2, from: wide ? y : x, to: wide ? y + h : x + w, room: all - gg * (items.length - 1), len: [len[i], len[i + 1]] });
    }
  };
  (function lay(n, x, y, w, h, round = 0, age = undefined) {
    if (w < 1 || h < 1) { x = y = -9; w = h = 1; } // (folded away: outside the picture)
    // On whole pixels, so a border is sharp, and two blocks beside each other keep the same gap.
    if (n.name) {
      if (round) rounds.set(n.name.toLowerCase(), round);
      if (age !== undefined) ages.set(n.name.toLowerCase(), age);
      const key = n.name.toLowerCase(), a = n.at, q = a && pinOf(a.pin), aw = a && w * a.w / 100, ah = a && h * a.h / 100;
      items.set(key, n);
      if (a) cells.set(key, rect(x, y, w, h));
      blocks.set(key, a ? rect(x + (w - aw) * (q[0] + 1) / 2, y + (h - ah) * (q[1] + 1) / 2, aw, ah) : rect(x, y, w, h));
    }
    if (!n.items.length) return;
    if (n.kind === 'grid') {
      const rows = Math.ceil(n.items.length / n.n), gx = Math.min(g, w / n.n / 2), gy = Math.min(g, h / rows / 2), cw = (w - gx * (n.n - 1)) / n.n, ch = (h - gy * (rows - 1)) / rows;
      if (move) {
        along(false, x, y, w, h, Array(rows).fill(ch), Array(rows).fill(null), gy, n === stream, (r, ry, rh, turn, old) => along(true, x, ry, w, rh, Array(n.n).fill(cw), Array(n.n).fill(null), gx, false, (c, cx, cl) => { const q = n.items[r * n.n + c]; if (q) lay(q, cx, ry, cl, rh, round + turn, old ?? age); }));
        return;
      }
      n.items.forEach((q, i) => lay(q, x + (i % n.n) * (cw + gx), y + Math.floor(i / n.n) * (ch + gy), cw, ch));
      return;
    }
    const wide = n.kind === 'row', all = wide ? w : h, gg = Math.min(g, all / n.items.length / 2), room = all - gg * (n.items.length - 1);
    const own = n.items.map((q) => { const s = q.size.unit === 'hug' ? hug(q.name.toLowerCase(), wide ? 'x' : 'y', wide ? h : w, view) : null; if (s !== null) grown.set(q.name.toLowerCase(), wide ? 'x' : 'y'); return s; }), len = lengths(n.items, room, own);
    if (move) { along(wide, x, y, w, h, len, n.items, gg, n === stream, (i, at, l, turn, old) => (wide ? lay(n.items[i], at, y, l, h, round + turn, old ?? age) : lay(n.items[i], x, at, w, l, round + turn, old ?? age))); return; }
    let at = wide ? x : y;
    n.items.forEach((q, i) => {
      if (wide) lay(q, at, y, len[i], h); else lay(q, x, at, w, len[i]);
      at += len[i];
      if (i < n.items.length - 1 && q.size.unit !== 'hug' && n.items[i + 1].size.unit !== 'hug') edges.push({ a: q, b: n.items[i + 1], axis: wide ? 'x' : 'y', at: at + gg / 2, from: wide ? y : x, to: wide ? y + h : x + w, room, len: [len[i], len[i + 1]] });
      at += gg;
    });
  })(root, m, m, view[0] - 2 * m, view[1] - 2 * m);
  for (const d of root.details || []) {
    const [ax, ay, aw, ah] = (d.inside && blocks.get(d.inside)) || [0, 0, ...view], key = d.name.toLowerCase(), q = pinOf(d.pin), side = Math.min(aw, ah), len = (l) => (l.unit === '%' ? l.v / 100 * side : l.v);
    const off = [0, 1].map((i) => (d.off ? d.off[i] * (q[i] || 1) : q[i] * Math.max(0, inset) * short)), need = (i, v) => v + Math.abs(off[i]) * (q[i] ? 1 : 2); // (in the middle it can only be moved to the right and down)
    let w = len(d.w), h;
    if (d.h.unit === 'hug') { w = Math.max(1, Math.min(w, aw - Math.abs(off[0]))); const t = hug(key, 'y', w, view); if (t !== null) grown.set(key, 'y'); h = Math.min(t ?? w, Math.max(1, ah - Math.abs(off[1]))); } else h = len(d.h);
    const k = Math.min(1, aw / need(0, w), ah / need(1, h));
    items.set(key, d);
    blocks.set(key, rect(...[[ax, aw, w], [ay, ah, h]].map(([a, l, v], i) => a + (l - v * k) * (q[i] + 1) / 2 - off[i] * k * (q[i] ? 1 : -1)), w * k, h * k));
  }
  return { blocks, edges, grown, items, cells, rounds, ages };
}
// What flows: the outermost group in which a name is there more than once, in more than one of its parts. A grid flows by its rows.
export function streamOf(root) {
  const namesIn = (n, out = new Set()) => { if (n.name) out.add(baseOf(n.name)); n.items.forEach((q) => namesIn(q, out)); return out; };
  const look = [root];
  for (const n of look) {
    const parts = n.kind === 'grid' ? Array.from({ length: Math.ceil(n.items.length / n.n) }, (_, r) => n.items.slice(r * n.n, (r + 1) * n.n)) : n.items.map((q) => [q]), seen = new Set();
    for (const p of parts) { const mine = new Set(p.flatMap((q) => [...namesIn(q)])); if ([...mine].some((x) => seen.has(x))) return n; mine.forEach((x) => seen.add(x)); }
    look.push(...n.items);
  }
  return null;
}

// ---------------------------------------------------------------- changing
// The text after a border was dragged by "by" pixels: only the sizes of the two blocks beside it change, and each keeps its unit.
export function dragEdge(text, edge, by) {
  const [la, lb] = edge.len, a = Math.min(la + lb - 4, Math.max(4, la + by)), b = la + lb - a;
  const lines = String(text).split('\n'), { a: A, b: B } = edge;
  const put = (it, s) => { if (it.line >= 0) lines[it.line] = sizeIn(lines[it.line], it, s); };
  const own = (it, len) => (it.size.unit === 'px' ? Math.round(len) + 'px' : it.size.unit === '%' ? +(len / edge.room * 100).toFixed(1) + '%' : null);
  if (A.size.unit === 'part' && B.size.unit === 'part') {
    const sum = A.size.v + B.size.v, v = Math.min(sum - 0.01, Math.max(0.01, sum * a / (la + lb)));
    put(A, String(+v.toFixed(2))); put(B, String(+(sum - v).toFixed(2)));
  } else { for (const [it, len] of [[A, a], [B, b]]) { const s = own(it, len); if (s) put(it, s); } }
  return lines.join('\n');
}
// One line with another size; what else stands in it stays as it is.
function sizeIn(line, it, size) {
  const note = /#.*$/.exec(line)?.[0] || '', bare = line.slice(0, line.length - note.length), end = /\s*$/.exec(bare)[0], body = bare.slice(0, bare.length - end.length);
  const m = /^(\s*(?:(?:row|column|grid\s+\d+)(?=\s|$))?(?:\s*(?!(?:min|max)\b)[a-z_][\w-]*)?)(\s+[\d.]+(?:%|px)?(?=\s|$))?(.*)$/i.exec(body);
  return m ? `${m[1]} ${size}${m[3]}${end}${note}` : line;
}

// ---------------------------------------------------------------- material
// The numbers of the blocks, as the kernels of the Layout read them: b0x, b0y, b0w, b0h … in pixels. Only as many as it has blocks.
export const BLOCK_PARAMS = Object.fromEntries(Array.from({ length: MOST_BLOCKS }, (_, i) => ['x', 'y', 'w', 'h'].map((k) => [`b${i}${k}`, { v: 0, hidden: true, block: i }])).flat());
const listOf = (get) => blockList(get('rows'), get('tall'), get('tablet'));
// Which of its blocks "block" says: a number, or -1 for all of them.
export const pickedOf = (get) => { const n = keyOf(get('block')); return n ? listOf(get).findIndex((x) => x.toLowerCase() === n) : -1; };
export const blockPoints = (get) => (get('block') ? 1 : Math.max(1, listOf(get).length));
const rect = (c, i) => `vec4f(${['x', 'y', 'w', 'h'].map((k) => c.u(`b${i}${k}`)).join(', ')})`;
const chosen = (c) => { const n = listOf(c.choice).length, i = pickedOf(c.choice); return c.choice('block') ? (i < 0 ? [] : [i]) : Array.from({ length: n }, (_, j) => j); };
export const LAYOUT_OUT = {
  // 1 inside a block. In pixels, so the edge is as sharp as that of a Shape.
  mask: (c) => `  let at: vec2f = p * U.cell;\n  var m: f32 = 0.0;\n${chosen(c).map((i) => `  { let r: vec4f = ${rect(c, i)}; let e: vec2f = abs(at - r.xy - r.zw * 0.5) - r.zw * 0.5; if (r.z > 0.0) { m = max(m, 1.0 - smoothstep(-0.5, 0.5, max(e.x, e.y))); } }\n`).join('')}  return vec4f(m);`,
  // A point in the middle of every block, as large as fits in it, with its width and height in pixels beside it.
  points: (c) => `  var r: vec4f = vec4f(0.0);\n${chosen(c).map((i, j) => `  if (i == ${j}u) { r = ${rect(c, i)}; }\n`).join('')}  return mkPoint(vec3f((r.xy + r.zw * 0.5) / U.cell, 0.0), 0.0, vec3f(0.0), 0.0, vec4f(1.0), min(r.z, r.w) * 0.5 / U.cell, 0.0, r.z, r.w);`,
  // The chosen block in the measures of the sliders of a Shape or a Light: % of the canvas, a size in % of its height.
  ...Object.fromEntries(Object.entries({ x: '(r.x + r.z * 0.5) / U.view.x', y: '(r.y + r.w * 0.5) / U.view.y', width: 'r.z / U.view.y', height: 'r.w / U.view.y' }).map(([k, v]) => [k, (c) => { const [i] = chosen(c); return i === undefined ? '  return vec4f(0.0);' : `  let r: vec4f = ${rect(c, i)};\n  return vec4f(${v} * 100.0);`; }])),
  field: FIELD_OUT, // (not the first: that one is the preview)
};
// The same numbers in plain code, for curves that read them (curves/values.js).
export function layoutValue(c, out) {
  const [i] = chosen(c), [vw, vh] = c.env.view;
  if (i === undefined) return 0;
  const [x, y, w, h] = ['x', 'y', 'w', 'h'].map((k) => c.num(`b${i}${k}`));
  return 100 * { x: (x + w / 2) / vw, y: (y + h / 2) / vh, width: w / vh, height: h / vh }[out];
}

// ---------------------------------------------------------------- content
// The place of something of w by h pixels in block A: its middle. pin, x, y: as on the node.
export const middleIn = (A, w, h, pin, x, y) => { const q = pinOf(pin) || [0, 0]; return [A[0] + A[2] * x / 100 + q[0] * (A[2] - w) / 2, A[1] + A[3] * y / 100 + q[1] * (A[3] - h) / 2]; };
// A picture of w by h pixels in block A, as the kernels place it (nodes.js): its left top corner and how much it is scaled.
export function pictureIn(A, w, h, { fit, pin, x, y, scale, min, max }) {
  const r = [A[2] / w, A[3] / h], k0 = (fit === 'contain' ? Math.min(...r) : Math.max(...r)) * Math.max(scale, 0.001), k = k0 * within(h * k0, min, max) / Math.max(h * k0, 0.001);
  const [cx, cy] = middleIn(A, w * k, h * k, pin, x, y);
  return { x: cx - w * k / 2, y: cy - h * k / 2, k };
}
// The same for a text, which stands at the point it is aligned on: shift is 0, -0.5 or -1 (left, centre, right).
export const anchorIn = (A, w, h, pin, x, y, shift) => {
  if (!pinOf(pin)) return [A[0] + A[2] * x / 100, A[1] + A[3] * y / 100];
  const [cx, cy] = middleIn(A, w, h, pin, x, y);
  return [cx - w / 2 - shift * w, cy];
};

// ---------------------------------------------------------------- which arrangement
// l: { rows, tall, tablet, choose, ratio, narrow, tabletratio, tabletnarrow, arrange } of one Layout. 0 is the first
// arrangement, 1 the tall one, between them is between them. With a tablet arrangement that one is 0.5: from the first
// to the tall one the masks go by way of it.
export const BY_SHAPE = 'by shape', BY_SLIDER = 'by slider';
export const hasTablet = (l) => !!(l?.tablet && String(l.tablet).trim() && tallOf(l.rows, l.tablet));
export const wantedOf = (l, view) => (l.choose === BY_SLIDER ? Math.min(1, Math.max(0, +l.arrange || 0)) : view[0] / view[1] < l.ratio || view[0] * screen.k < l.narrow ? 1
  : hasTablet(l) && (view[0] / view[1] < (l.tabletratio ?? 1.6) || view[0] * screen.k < (l.tabletnarrow ?? 0)) ? 0.5 : 0);
// The screen a value of wantedOf is: 'wide', 'tablet' or 'tall'.
export const classOf = (v, tablet) => (tablet ? (v >= 0.75 ? 'tall' : v >= 0.25 ? 'tablet' : 'wide') : v >= 0.5 ? 'tall' : 'wide');
// The easing from one arrangement to the next: with a tablet one, each half by itself.
export const easeWay = (k, tablet) => (tablet ? (k <= 0.5 ? ease(k * 2) / 2 : 0.5 + ease(k * 2 - 1) / 2) : ease(k));
// Which two arrangements a moment lies between: [from, to, how far], from the stops 0 (first), 0.5 (tablet) and 1 (tall).
// What is not there is left out: without a tall one a tall screen keeps the tablet arrangement.
export function between(k, first, tablet, tall) {
  const stops = [[0, first], ...(tablet ? [[0.5, tablet]] : []), ...(tall ? [[1, tall]] : [])];
  if (stops.length === 1) return [first, first, 0];
  if (k >= stops[stops.length - 1][0]) return [stops[stops.length - 2][1], stops[stops.length - 1][1], 1];
  for (let i = 1; i < stops.length; i++) if (k < stops[i][0] || i === stops.length - 1) { const [a, A] = stops[i - 1], [b, B] = stops[i]; return [A, B, Math.min(1, Math.max(0, (k - a) / (b - a)))]; }
  return [first, first, 0];
}

// The blocks of several Layouts together. list: [{ id, rows, tall, gap, pad, inset, at }], at: how far it is towards the tall
// arrangement, 0 to 1. Gives { all: Map(name -> { at: where it is, a, b: where it is in both, k, grow: the way it hugs its text in both }), wrong, own }. The first Layout with a name has it;
// own: the blocks of every Layout by itself (id -> such a Map).
export function blocksFor(list, view, hug) {
  const all = new Map(), wrong = [], own = new Map();
  for (const l of list) {
    const mine = new Map(); own.set(l.id, mine);
    const first = readLayout(l.rows), late = tallOf(l.rows, l.tall), mid = l.tablet ? tallOf(l.rows, l.tablet) : null;
    for (const m of [...first.wrong, ...(late?.wrong || []), ...(mid?.wrong || [])]) wrong.push([l.id, `A line is not understood: ${m}.`]);
    // (without a tablet arrangement this is the first and the tall one, as it always was)
    const [one0, two0, k0] = mid ? between(l.at || 0, first, mid, late) : [first, late || first, late ? l.at || 0 : 0], k = k0, tall = two0 === one0 ? null : two0, start = one0;
    const asked = (name, ...a) => { const s = hug ? hug(name, ...a) : null; const m = `"${name}" hugs its text, but no Text stands in it.`; if (s === null && !wrong.some((x) => x[1] === m)) wrong.push([l.id, m]); return s; };
    const A = solveLayout(start.root, view, l.gap, l.pad, asked, l.inset, l.move), B = tall ? solveLayout(tall.root, view, l.gap, l.pad, asked, l.inset, l.move) : A, one = A.blocks, two = B.blocks;
    if (l.move?.flows && !streamOf((k >= 0.5 && tall ? tall : start).root)) wrong.push([l.id, 'Nothing flows: only masks that are there more than once do, and they have to be below or beside each other.']);
    for (const name of new Set([...one.keys(), ...two.keys()])) {
      const a = one.get(name) || two.get(name), b = two.get(name) || a;
      const got = { a, b, k, grow: [(one.has(name) ? A : B).grown.get(name), (two.has(name) ? B : A).grown.get(name)], at: k <= 0 ? a : k >= 1 ? b : a.map((v, i) => v + (b[i] - v) * k), round: (k >= 0.5 ? B : A).rounds.get(name) || 0, age: (k >= 0.5 ? B : A).ages.get(name) || 0, move: l.move };
      mine.set(name, got);
      if (all.has(name)) wrong.push([l.id, `Another Layout has a mask "${name}" already: that one counts.`]); else all.set(name, got);
    }
  }
  return { all, wrong, own };
}

// ---------------------------------------------------------------- repeats
// How often a block with this name stands in the Layouts of a graph.
export function timesOf(name, layouts) {
  if (!name || /\s/.test(String(name).trim())) return 1; // ("card 2": only that one)
  const key = keyOf(name);
  return Math.max(1, ...layouts.map((l) => blockList(l.rows, l.tall, l.tablet).filter((x) => baseOf(x) === key).length));
}
export const AGAIN = 'Again'; // the id of the third copy of n5 is n5Again3; the first is n5 itself
const JOIN = { color: ['blend', 'a', 'b', { mode: 'over' }], mono: ['math', 'a', 'b', { op: 'max' }], distance: ['math', 'a', 'b', { op: 'min' }], curves: ['curvejoin', 'a', 'b', {}] };
// Before compiling, on the flat graph: a node in a block that is there more than once gets a copy for every other one,
// with the same wires, and what it gives becomes that of all of them together. A Comp has an instance for each copy.
// node.copies: { 2: { name: value } }: the values of a copy that are its own; keys and wires of those do not count
// there. Without a repeat the graph is given back as it is. repeats: for the runtime, so a slider reaches every copy.
// node.vary = { name: rule }: what a slider is in each copy, by a rule (vary.js); a value of its own goes before that.
// paramsOf(node): the sliders of a node, those that a comp puts outside too.
export function resolveRepeats(graph, library, paramsOf = (n) => library[n.type]?.params || {}) {
  const nodes = graph?.nodes || {}, valueOf = (n, k) => n.params?.[k] ?? library[n.type].params[k].v;
  const layouts = Object.values(nodes).filter((n) => n.type === 'layout' && !n.bypass).map((n) => ({ rows: valueOf(n, 'rows'), tall: valueOf(n, 'tall'), tablet: n.params?.tablet ?? '' }));
  if (!layouts.length) return graph;
  let out = null;
  for (const [id, n] of Object.entries(nodes)) {
    const def = library[n.type], many = def?.params?.in?.blocks && !n.bypass && n.params?.in ? timesOf(n.params.in, layouts) : 1;
    if (many < 2) continue;
    out ||= { ...graph, nodes: { ...nodes }, wires: [...(graph.wires || [])], repeats: [] };
    const own = (i) => Object.fromEntries(Object.entries(n.copies?.[i] || {}).filter(([k, v]) => k !== 'in' && v !== undefined));
    const sliders = n.vary ? paramsOf(n) : null, vary = (i) => (sliders ? variedIn(n, sliders, i - 1, many, seedOf(graph.seed)) : {});
    const one = (i) => {
      const mine = own(i), { copies, vary: _rules, ...bare } = n, keys = Object.fromEntries(Object.entries(n.keys || {}).filter(([k]) => !(k in mine)));
      return { ...bare, params: { ...n.params, ...vary(i), ...mine, ...(i > 1 ? { in: `${n.params.in} ${i}` } : null) }, ...(n.keys ? { keys } : null), ...(i > 1 ? { owner: n.owner || id, copyOf: id, owns: Object.keys(mine) } : null) };
    };
    const ids = Array.from({ length: many }, (_, i) => (i ? id + AGAIN + (i + 1) : id)), dropped = (i, to) => to.startsWith(PORT) && to.slice(PORT.length) in own(i);
    const into = (graph.wires || []).filter((w) => w.to[0] === id);
    ids.forEach((at, i) => { out.nodes[at] = one(i + 1); });
    out.wires = out.wires.filter((w) => w.to[0] !== id || !dropped(1, w.to[1]));
    for (let i = 1; i < many; i++) for (const w of into) if (!dropped(i + 1, w.to[1])) out.wires.push({ ...w, to: [ids[i], w.to[1]] });
    out.repeats.push({ ...(sliders ? { fresh: { in: keyOf(n.params.in), many, node: { vary: n.vary }, sliders: Object.fromEntries(Object.keys(n.vary).filter((k) => sliders[k] && !sliders[k].choice).map((k) => [k, sliders[k]])), seed: seedOf(graph.seed) } } : null), id, ids, own: ids.map((_, i) => Object.keys(own(i + 1))), ...(sliders ? { vary: Object.keys(vary(1)) } : null) });
    if (n.type === 'text') continue; // its copies are drawn into the same letters (compile.js, "copyOf")
    for (const o of Object.keys(def.out || {})) {
      const readers = out.wires.filter((w) => w.from[0] === id && w.from[1] === o), seen = graph.view === id && (graph.viewOut ?? Object.keys(def.out)[0]) === o;
      if (!readers.length && !seen) continue;
      const t = def.types?.[o], join = JOIN[o === 'distance' ? o : typeof t === 'string' ? t : t?.type];
      if (!join) continue;
      let last = [id, o];
      for (let i = 1; i < many; i++) {
        const at = `${id}Join${i}${o}`;
        out.nodes[at] = { type: join[0], owner: n.owner || id, params: join[3] };
        out.wires.push({ from: last, to: [at, join[1]] }, { from: [ids[i], o], to: [at, join[2]] });
        last = [at, 'out'];
      }
      out.wires = out.wires.map((w) => (readers.includes(w) ? { ...w, from: last } : w));
      if (seen) { out.view = last[0]; out.viewOut = 'out'; }
    }
  }
  return out || graph;
}
// The names of sliders as the studio and a page say them, for every copy that follows: a value for n5_x goes to n5Again2_x
// as well, unless that copy has its own. A value for n5Again1_x is for the first copy alone. list: feature.repeats.
// A slider with a Vary is another number in every copy, so what the slider itself is does not reach them (keys do: keyed).
export function spreadRepeats(list, params, keyed = false) {
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    const r = list.find((q) => k.startsWith(q.id + '_') || k.startsWith(q.id + AGAIN));
    if (!r) { out[k] = v; continue; }
    const m = k.startsWith(r.id + '_') ? null : new RegExp(`^${AGAIN}(\\d+)_`).exec(k.slice(r.id.length)), i = m ? +m[1] - 1 : -1;
    const p = m ? k.slice(r.id.length + m[0].length) : k.slice(r.id.length + 1);
    if (m) { if (r.ids[i]) { if (!r.own[i].includes(p)) r.own[i].push(p); out[`${r.ids[i]}_${p}`] = v; } continue; }
    if (!keyed && r.vary?.includes(p)) continue;
    r.ids.forEach((id, j) => { if (!r.own[j].includes(p)) out[`${id}_${p}`] = v; });
  }
  return out;
}

// ---------------------------------------------------------------- building
// A wire into "arrange" of a Layout that goes by its slider: a click that toggles, the state of a Director, a Counter. The
// runtime has to know that number itself, and a Director (director.js) already knows how: a hidden one with two states
// goes to "tall" while the wire is above the middle. The graph it is given is left as it is.
export const FLIP = 'Flip';
export function resolveLayouts(graph) {
  const nodes = graph?.nodes || {}, wire = (id) => (graph.wires || []).findLast((w) => w.to[0] === id && w.to[1] === PORT + 'arrange' && nodes[w.from[0]]);
  const ids = Object.keys(nodes).filter((id) => nodes[id].type === 'layout' && !nodes[id].bypass && nodes[id].params?.choose === BY_SLIDER && wire(id));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: graph.wires.filter((w) => !(ids.includes(w.to[0]) && w.to[1] === PORT + 'arrange')) };
  for (const id of ids) {
    const w = wire(id), [lo, hi] = w.range ? [+w.range[0], +w.range[1]] : [0, 1], own = w.add ? +nodes[id].params.arrange || 0 : 0;
    const half = hi === lo ? Infinity : (0.5 - own - lo) / (hi - lo), at = Number.isFinite(half) ? +half.toFixed(5) : 1e6, up = hi >= lo;
    out.nodes[id + FLIP] = { type: 'director', like: id, params: { states: 'wide, tall', start: 0, cues: `wide > tall after 0 if a ${up ? '>' : '<'} ${at}\ntall > wide after 0 if a ${up ? '<=' : '>='} ${at}` } };
    out.wires.push({ from: w.from, to: [id + FLIP, 'a'] });
    out.nodes[id] = { ...nodes[id], flip: id + FLIP };
  }
  return out;
}

// ---------------------------------------------------------------- running
// what: what compile.js found: { layouts: [{ id, rows, tall, choose, flip, blocks (its names in order, when its kernels read them) }], placed: [{ id, say (the node to tell it to), key, in, text }] }.
// Before every picture and every step apply() works the blocks out, when anything changed, and tells every node in a
// block where that block is. flip: the number that says the arrangement, when a wire does (resolveLayouts).
const STEPS = 60, ease = (k) => k * k * (3 - 2 * k);
export function createAreas(what) {
  const texts = new Map(what.layouts.flatMap((l) => [[l.id + '_rows', l.rows], [l.id + '_tall', l.tall], [l.id + '_tablet', l.tablet || '']]));
  // Where every Layout is between its arrangements: on its way since step "since", from "from" to "to". What it is at a
  // step follows from these three, so the steps of one picture may be asked for in any order.
  const ways = new Map();
  let last = '', wrong = [];
  const along = (w, f, glide) => { const n = glide * STEPS, far = n > 0 ? Math.max(0, f - w.since) / n : 1; return w.to > w.from ? Math.min(w.to, w.from + far) : Math.max(w.to, w.from - far); };
  return {
    has: (k) => texts.has(k),
    set(k, v) { texts.set(k, String(v)); last = ''; },
    get problems() { return wrong; },
    // What a mask is now, each from 0 to 1 (vary.js): its size beside the others with its name, the field there, and its age.
    live(name) {
      const A = this.got?.all.get(name); if (!A) return { size: 0.5, field: 0.5, age: 0 };
      if (!this.got.usual) this.got.usual = new Map();
      const kin = baseOf(name), usual = this.got.usual;
      if (!usual.has(kin)) { let sum = 0, n = 0; for (const [k, q] of this.got.all) if (baseOf(k) === kin && q.at[2] > 1) { sum += Math.sqrt(q.at[2] * q.at[3]); n++; } usual.set(kin, n ? sum / n : 1); }
      return { size: Math.min(1, Math.max(0, 0.5 + Math.log2(Math.max(1, Math.sqrt(A.at[2] * A.at[3])) / usual.get(kin)) / 2)), field: fieldAt(A.move, A.at, this.view), age: A.age };
    },
    // How often a mask has gone by (flowing.js).
    round(name) { return this.got?.all.get(name)?.round || 0; },
    // Everything a Layout is worked out with at this step, for the studio: it draws the masks where they are in the picture.
    get moment() { return Object.fromEntries((this.list || []).map(({ id, gap, pad, inset, at, move }) => [id, { gap, pad, inset, at, move }])); },
    // How far every Layout is towards its tall arrangement now, for the studio.
    get now() { return Object.fromEntries([...ways].map(([id, w]) => [id, w.now])); },
    // frame: the step. still: the clock stands, so another arrangement is there at once. num(key): a number now. keyed(key):
    // it has keys. put(key, v): into the numbers of the kernels (and the curves). design: the Texts on the page, to be put in
    // their places. letters: the same Texts, only to measure what a block that hugs them needs.
    // said(id, name): what is wired into a slider of the Layout, null for nothing.
    apply({ frame = 0, still = false, view, num, said = () => null, keyed = () => false, put, design, letters = design }) {
      const list = what.layouts.map((l) => {
        const of = (k) => +num(`${l.id}_${k}`) || 0, one = { id: l.id, rows: texts.get(l.id + '_rows'), tall: texts.get(l.id + '_tall'), tablet: texts.get(l.id + '_tablet'), gap: of('gap'), pad: of('pad'), inset: of('inset'), choose: l.choose, ratio: of('ratio'), narrow: of('narrow'), tabletratio: +(num(`${l.id}_tabletratio`) ?? 1.6), tabletnarrow: +(num(`${l.id}_tabletnarrow`) ?? 0), arrange: l.flip ? num(l.flip) : of('arrange') };
        // (with a tablet arrangement "glide" is the time from one arrangement to the next: half the way)
        const mid = hasTablet(one), to = wantedOf(one, view), glide = of('glide') * (mid ? 2 : 1), w = ways.get(l.id);
        // At the start, after a jump back, when it changes while the clock stands and with keys on the slider there is
        // nothing to glide: it is there. (Paused halfway it stays halfway.)
        if (!w || still && w.to !== to || frame < w.since - 12 || l.choose === BY_SLIDER && !l.flip && keyed(l.id + '_arrange')) ways.set(l.id, { from: to, to, since: frame, now: to, straight: true });
        else if (w.to !== to) ways.set(l.id, { from: along(w, frame, glide), to, since: frame });
        const v = ways.get(l.id), k = along(v, frame, glide);
        v.now = k; one.at = v.straight ? k : easeWay(k, mid);
        const now = Object.fromEntries(MOVING.map((q) => { const own = num(`${l.id}_${q}`), s = l.says?.[q], got = s && said(l.id, q); return [q, got === null || got === undefined ? own : s.add ? (own ?? REST[q]) + got : got]; }));
        one.move = motionOf(now, frame / STEPS, keyed(l.id + '_flow') || !!l.says?.flow);
        return one;
      });
      this.list = list;
      const hugs = letters && list.some((l) => /\bhug\b/i.test(l.rows + '\n' + l.tall)), textsIn = (name) => what.placed.filter((p) => p.text && keyOf(p.in) === name).map((p) => p.id);
      const sig = `${view} ${screen.k} ${list.map((l) => `${l.gap} ${l.pad} ${l.inset} ${l.at} ${l.move?.sig || ''}`)}${hugs ? ' ' + letters.said() : ''}`;
      if (sig === last && !design) return;
      if (sig !== last || !this.got) { this.got = blocksFor(list, view, hugs ? (name, ...a) => letters.hug(textsIn(name), ...a) : null); wrong = this.got.wrong; }
      const fresh = sig !== last; last = sig; this.view = view;
      if (fresh) for (const l of list) for (const [k, q] of Object.entries(FIELD)) put(`${l.id}_${k}`, l.move ? l.move[q] : q === 'reach' ? 30 : 0); // (the picture of the field)
      // What the kernels of the Layout itself read. A block that is gone is nothing: no size.
      if (fresh) for (const l of what.layouts) l.blocks?.forEach((name, i) => { const r = this.got.own.get(l.id).get(name.toLowerCase())?.at || [0, 0, 0, 0]; ['x', 'y', 'w', 'h'].forEach((k, j) => put(`${l.id}_b${i}${k}`, r[j])); });
      for (const p of what.placed) {
        const A = this.got.all.get(keyOf(p.in));
        if (!A && fresh) wrong.push([p.say, `There is no mask "${p.in}" in a Layout: it takes the whole canvas.`]);
        const r = A?.at || [0, 0, view[0], view[1]];
        if (p.text) design?.place(p.id, r, A && A.k > 0 && A.k < 1 ? A : null, A?.grow[A.k < 1 ? 0 : 1]); else if (fresh) ['ax', 'ay', 'aw', 'ah'].forEach((k, i) => put(p.key + k, r[i]));
      }
    },
  };
}
