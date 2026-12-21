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
// What stands further in lies in the line above it. Two deep at most: rows with columns in them. A block that is a
// whole design in itself is a comp.
//
// The nodes that make something (Text, Shape, Image, Film In, Camera In) name their block with "in". Everything they
// measure is then a part of that block instead of the canvas. Sizes go from the outside in: the canvas says how large
// a block is and the block says how large its content is, so no two rules can disagree. A block that hugs its Text is the
// one exception, and it has one rule: in the direction it grows, that Text measures itself by the canvas.
//
// A second arrangement for a tall screen says only what is different ("tall", see tallOf). Which of the two counts
// follows from the shape of the canvas, or from a slider ("arrange"), and going from one to the other takes "glide" seconds.
//
// Plain code, without a page: the runtime (createAreas), the kernels of a node in a block (nodes.js), the text
// (design.js), the curves and the handles of the studio all use this file, so they always agree.

import { PORT } from './types.js';

export const PINS = ['off', 'left top', 'top', 'right top', 'left', 'middle', 'right', 'left bottom', 'bottom', 'right bottom'];
// A pin as two numbers: -1 left or top, 0 the middle, 1 right or bottom. null: "off", its place is x and y alone.
// Pinned, x and y still move it, counted from 50.
export const pinOf = (pin) => (!pin || pin === 'off' || !PINS.includes(pin) ? null : [/left/.test(pin) ? -1 : /right/.test(pin) ? 1 : 0, /top/.test(pin) ? -1 : /bottom/.test(pin) ? 1 : 0]);
// A height that stays between two limits; 0 as the largest is no limit.
export const within = (v, min, max) => Math.max(+min || 0, max > 0 ? Math.min(v, max) : v);
// The numbers and choices every node that can stand in a block has. They exist only while "in" names one ("placed"), so
// a graph without a Layout keeps its kernels to the letter. ax to ah: the block in pixels, filled in by the runtime.
export const inBlock = (more = {}, page = false) => ({
  in: { v: '', text: true, fixed: true, wire: false, blocks: true, tab: 'Place', ...more, help: 'the block of a Layout node it stands in. Every place and size of this node is then a part of that block instead of the canvas. "canvas" is no block' },
  pin: { placed: true, v: 'off', choice: PINS, ...(page ? { dom: true } : { fixed: true }), tab: 'Place', ...more, help: 'to which side or corner of its block it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is' },
  min: { placed: true, late: true, v: 0, min: 0, max: 4000, soft: [0, 400], ...(page ? { dom: true } : null), tab: 'Place', ...more, help: page ? 'the smallest its letters get, in pixels, whatever the block' : 'the lowest it gets, in pixels, whatever the block; its proportions stay' },
  max: { placed: true, late: true, v: 0, min: 0, max: 4000, soft: [0, 1000], ...(page ? { dom: true } : null), tab: 'Place', ...more, help: page ? 'the largest its letters get, in pixels, whatever the block. 0 is no limit' : 'the highest it gets, in pixels, whatever the block; its proportions stay. 0 is no limit' },
  ...(page ? null : Object.fromEntries(['ax', 'ay', 'aw', 'ah'].map((k) => [k, { placed: true, late: true, v: 0, hidden: true }]))),
});

export const MOST_BLOCKS = 24;
const DEEP = 2, KINDS = ['row', 'column', 'grid'];

// ---------------------------------------------------------------- reading
// The text as a tree: { root, wrong: [messages] }. A node of the tree: { kind (null: a block without others in it), name, n (columns of a grid),
// size: { v, unit: 'part' | '%' | 'px' }, min, max, line (its number in the text), items }.
export function readLayout(text) {
  const wrong = [], top = [], open = [], names = new Set(); // open: the lines that this one may lie in, with how far in they stand
  String(text ?? '').split('\n').forEach((raw, line) => {
    const bare = raw.replace(/#.*$/, '').replace(/\t/g, '  ');
    if (!bare.trim()) return;
    const bad = (why) => { wrong.push(`"${bare.trim()}": ${why}`); };
    const far = /^ */.exec(bare)[0].length, words = bare.trim().split(/\s+/);
    const it = { kind: null, name: '', n: 1, size: { v: 1, unit: 'part' }, min: 0, max: 0, line, items: [] };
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
      const k = words.shift().toLowerCase(), v = parseFloat(words[0]);
      if (!(k === 'min' || k === 'max') || !(v >= 0) || !/^[\d.]+(px)?$/i.test(words[0])) return bad(`"${k}" is not understood: a line is a name, a size (2, 40%, 300px or hug) and perhaps "min 80" or "max 400"`);
      it[k] = v; words.shift();
    }
    if (!it.kind && !it.name) return bad('a block needs a name');
    if (it.name) {
      if (names.has(it.name.toLowerCase())) return bad(`there are two blocks called "${it.name}"`);
      if (names.size >= MOST_BLOCKS) return bad(`${MOST_BLOCKS} blocks is the most`);
      names.add(it.name.toLowerCase());
    }
    while (open.length && open[open.length - 1].far >= far) open.pop();
    const up = open[open.length - 1]?.it;
    if (up && !up.kind) return bad(`it stands inside "${up.name}", which is a block: write "row ${up.name}" or "column ${up.name}" to put others in it`);
    if (it.kind && open.length >= DEEP) return bad('that is three deep: two is the most. Make it a comp of its own');
    if (up?.kind === 'grid' && it.sized) return bad('every cell of a grid is as large as the others, so it takes no size');
    (up ? up.items : top).push(it);
    open.push({ far, it });
  });
  // One row, column or grid on the first line holds everything; without it the lines are a row.
  const root = top.length === 1 && top[0].kind ? top[0] : { kind: 'row', name: '', n: 1, size: { v: 1, unit: 'part' }, min: 0, max: 0, line: -1, items: top };
  return { root, wrong };
}
// ---------------------------------------------------------------- the second arrangement
// "tall" says only what is different from the first text ("rows"):
//
//   menu 0.6                a line by itself: that block has another size, where it is
//   column                  only a first line: the whole turns, everything in it stays as it was
//   column                  a first line with lines in it: a new division. A block without a size keeps the one it
//     picture 3             had, and a block that is not named comes after the others, so none can get lost
//     title 2
//
// Gives { root, wrong } as readLayout does, or null when there is no second arrangement.
export function tallOf(rows, tall) {
  const more = readLayout(tall);
  if (!more.root.items.length && more.root.line < 0) return more.wrong.length ? { root: readLayout(rows).root, wrong: more.wrong } : null;
  const { root } = readLayout(rows), wrong = more.wrong, named = new Map();
  (function walk(n) { if (n.name) named.set(n.name.toLowerCase(), n); n.items.forEach(walk); })(root);
  const sized = (to, from) => { if (from.sized) Object.assign(to, { size: from.size, min: 0, max: 0, sized: true }); if (from.min) to.min = from.min; if (from.max) to.max = from.max; };
  if (more.root.line < 0) {
    for (const it of more.root.items) {
      const own = named.get(it.name.toLowerCase());
      if (!own || it.items.length) wrong.push(`"${it.name || it.kind}": in the tall arrangement a line by itself changes a block there is. For another division start with "row" or "column", and put the blocks in it`);
      else sized(own, it);
    }
    return { root, wrong };
  }
  if (!more.root.items.length) return { root: { ...root, kind: more.root.kind, n: more.root.n }, wrong };
  const got = new Set(blocksOf(more.root).map((x) => x.toLowerCase()));
  (function walk(n) { n.items.forEach((it) => { const own = it.name && named.get(it.name.toLowerCase()); if (own && !it.sized) { const { min, max } = it; Object.assign(it, { size: own.size, min: min || own.min, max: max || own.max }); } walk(it); }); })(more.root);
  for (const [k, n] of named) if (!n.items.length && !n.kind && !got.has(k)) more.root.items.push(n);
  return { root: more.root, wrong };
}
// The blocks of a Layout in a fixed order: those of the first arrangement, then what only the tall one has. This is the
// order of its points, and the place of every block in its numbers.
export const blockList = (rows, tall) => { const seen = new Map(); for (const r of [readLayout(rows).root, tallOf(rows, tall)?.root]) if (r) for (const n of blocksOf(r)) if (!seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n); return [...seen.values()].slice(0, MOST_BLOCKS); };
// A division as text again (the borders of a tall arrangement that says only a part are dragged: then all of it is written down).
export function writeLayout(root) {
  const lines = [], num = (v) => String(+(+v).toFixed(2)), size = (i) => (i.size.unit === 'hug' ? 'hug' : i.size.unit === 'part' ? num(i.size.v) : num(i.size.v) + i.size.unit);
  (function walk(n, far, cell) {
    lines.push(' '.repeat(far) + [n.kind && (n.kind === 'grid' ? 'grid ' + n.n : n.kind), n.name, far && !cell && size(n), n.min > 0 && 'min ' + num(n.min), n.max > 0 && 'max ' + num(n.max)].filter(Boolean).join(' '));
    n.items.forEach((i) => walk(i, far + 2, n.kind === 'grid'));
  })(root, 0, true);
  return lines.join('\n');
}
export const blocksOf = (root) => { const out = []; (function walk(n) { if (n.name) out.push(n.name); n.items.forEach(walk); })(root); return out; };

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
// Gives { blocks: Map(name in small letters -> [x, y, w, h] in pixels), grown: Map(name -> 'x' or 'y') of those that hug, edges: [{ a, b, axis, at, from, to, room }] }: the borders that can be dragged.
export function solveLayout(root, view, gap = 0, pad = 0, hug = () => null) {
  const short = Math.min(view[0], view[1]) / 100, g = Math.max(0, gap) * short, m = Math.min(Math.max(0, pad) * short, Math.min(view[0], view[1]) / 2 - 1);
  const blocks = new Map(), edges = [], grown = new Map();
  (function lay(n, x, y, w, h) {
    // On whole pixels, so a border is sharp, and two blocks beside each other keep the same gap.
    if (n.name) { const l = Math.round(x), t = Math.round(y); blocks.set(n.name.toLowerCase(), [l, t, Math.max(1, Math.round(x + w) - l), Math.max(1, Math.round(y + h) - t)]); }
    if (!n.items.length) return;
    if (n.kind === 'grid') {
      const rows = Math.ceil(n.items.length / n.n), gx = Math.min(g, w / n.n / 2), gy = Math.min(g, h / rows / 2), cw = (w - gx * (n.n - 1)) / n.n, ch = (h - gy * (rows - 1)) / rows;
      n.items.forEach((q, i) => lay(q, x + (i % n.n) * (cw + gx), y + Math.floor(i / n.n) * (ch + gy), cw, ch));
      return;
    }
    const wide = n.kind === 'row', all = wide ? w : h, gg = Math.min(g, all / n.items.length / 2), room = all - gg * (n.items.length - 1);
    const own = n.items.map((q) => { const s = q.size.unit === 'hug' ? hug(q.name.toLowerCase(), wide ? 'x' : 'y', wide ? h : w, view) : null; if (s !== null) grown.set(q.name.toLowerCase(), wide ? 'x' : 'y'); return s; }), len = lengths(n.items, room, own);
    let at = wide ? x : y;
    n.items.forEach((q, i) => {
      if (wide) lay(q, at, y, len[i], h); else lay(q, x, at, w, len[i]);
      at += len[i];
      if (i < n.items.length - 1 && q.size.unit !== 'hug' && n.items[i + 1].size.unit !== 'hug') edges.push({ a: q, b: n.items[i + 1], axis: wide ? 'x' : 'y', at: at + gg / 2, from: wide ? y : x, to: wide ? y + h : x + w, room, len: [len[i], len[i + 1]] });
      at += gg;
    });
  })(root, m, m, view[0] - 2 * m, view[1] - 2 * m);
  return { blocks, edges, grown };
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
const listOf = (get) => blockList(get('rows'), get('tall'));
// Which of its blocks "block" says: a number, or -1 for all of them.
export const pickedOf = (get) => { const n = String(get('block') || '').toLowerCase(); return n ? listOf(get).findIndex((x) => x.toLowerCase() === n) : -1; };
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
  const r = [A[2] / w, A[3] / h], k0 = (fit === 'contain' ? Math.min(...r) : Math.max(...r)) * Math.max(scale, 0.001), k = k0 * Math.max(Math.min(h * k0, max > 0 ? max : 1e6), min) / Math.max(h * k0, 0.001);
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
// l: { rows, tall, choose, ratio, narrow, arrange } of one Layout. 0 is the first arrangement, 1 the tall one, between them is between them.
export const BY_SHAPE = 'by shape', BY_SLIDER = 'by slider';
export const wantedOf = (l, view) => (l.choose === BY_SLIDER ? Math.min(1, Math.max(0, +l.arrange || 0)) : view[0] / view[1] < l.ratio || view[0] < l.narrow ? 1 : 0);

// The blocks of several Layouts together. list: [{ id, rows, tall, gap, pad, at }], at: how far it is towards the tall
// arrangement, 0 to 1. Gives { all: Map(name -> { at: where it is, a, b: where it is in both, k, grow: the way it hugs its text in both }), wrong, own }. The first Layout with a name has it;
// own: the blocks of every Layout by itself (id -> such a Map).
export function blocksFor(list, view, hug) {
  const all = new Map(), wrong = [], own = new Map();
  for (const l of list) {
    const mine = new Map(); own.set(l.id, mine);
    const first = readLayout(l.rows), tall = tallOf(l.rows, l.tall), k = tall ? l.at || 0 : 0;
    for (const m of [...first.wrong, ...(tall?.wrong || [])]) wrong.push([l.id, `A line is not understood: ${m}.`]);
    const asked = (name, ...a) => { const s = hug ? hug(name, ...a) : null; const m = `"${name}" hugs its text, but no Text stands in it: it takes one part.`; if (s === null && !wrong.some((x) => x[1] === m)) wrong.push([l.id, m]); return s; };
    const A = solveLayout(first.root, view, l.gap, l.pad, asked), B = tall ? solveLayout(tall.root, view, l.gap, l.pad, asked) : A, one = A.blocks, two = B.blocks;
    for (const name of new Set([...one.keys(), ...two.keys()])) {
      const a = one.get(name) || two.get(name), b = two.get(name) || a;
      const got = { a, b, k, grow: [(one.has(name) ? A : B).grown.get(name), (two.has(name) ? B : A).grown.get(name)], at: k <= 0 ? a : k >= 1 ? b : a.map((v, i) => v + (b[i] - v) * k) };
      mine.set(name, got);
      if (all.has(name)) wrong.push([l.id, `Another Layout has a block "${name}" already: that one counts.`]); else all.set(name, got);
    }
  }
  return { all, wrong, own };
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
  const texts = new Map(what.layouts.flatMap((l) => [[l.id + '_rows', l.rows], [l.id + '_tall', l.tall]]));
  // Where every Layout is between its arrangements: on its way since step "since", from "from" to "to". What it is at a
  // step follows from these three, so the steps of one picture may be asked for in any order.
  const ways = new Map();
  let last = '', wrong = [];
  const along = (w, f, glide) => { const n = glide * STEPS, far = n > 0 ? Math.max(0, f - w.since) / n : 1; return w.to > w.from ? Math.min(w.to, w.from + far) : Math.max(w.to, w.from - far); };
  return {
    has: (k) => texts.has(k),
    set(k, v) { texts.set(k, String(v)); last = ''; },
    get problems() { return wrong; },
    // How far every Layout is towards its tall arrangement now, for the studio.
    get now() { return Object.fromEntries([...ways].map(([id, w]) => [id, w.now])); },
    // frame: the step. still: the clock stands, so another arrangement is there at once. num(key): a number now. keyed(key):
    // it has keys. put(key, v): into the numbers of the kernels (and the curves). design: the Texts on the page, to be put in
    // their places. letters: the same Texts, only to measure what a block that hugs them needs.
    apply({ frame = 0, still = false, view, num, keyed = () => false, put, design, letters = design }) {
      const list = what.layouts.map((l) => {
        const of = (k) => +num(`${l.id}_${k}`) || 0, one = { id: l.id, rows: texts.get(l.id + '_rows'), tall: texts.get(l.id + '_tall'), gap: of('gap'), pad: of('pad'), choose: l.choose, ratio: of('ratio'), narrow: of('narrow'), arrange: l.flip ? num(l.flip) : of('arrange') };
        const to = wantedOf(one, view), glide = of('glide'), w = ways.get(l.id);
        // At the start, after a jump back, when it changes while the clock stands and with keys on the slider there is
        // nothing to glide: it is there. (Paused halfway it stays halfway.)
        if (!w || still && w.to !== to || frame < w.since - 12 || l.choose === BY_SLIDER && !l.flip && keyed(l.id + '_arrange')) ways.set(l.id, { from: to, to, since: frame, now: to, straight: true });
        else if (w.to !== to) ways.set(l.id, { from: along(w, frame, glide), to, since: frame });
        const v = ways.get(l.id), k = along(v, frame, glide);
        v.now = k; one.at = v.straight ? k : ease(k);
        return one;
      });
      const hugs = letters && list.some((l) => /\bhug\b/i.test(l.rows + '\n' + l.tall)), textsIn = (name) => what.placed.filter((p) => p.text && p.in.toLowerCase() === name).map((p) => p.id);
      const sig = `${view} ${list.map((l) => `${l.gap} ${l.pad} ${l.at}`)}${hugs ? ' ' + letters.said() : ''}`;
      if (sig === last && !design) return;
      if (sig !== last || !this.got) { this.got = blocksFor(list, view, hugs ? (name, ...a) => letters.hug(textsIn(name), ...a) : null); wrong = this.got.wrong; }
      const fresh = sig !== last; last = sig;
      // What the kernels of the Layout itself read. A block that is gone is nothing: no size.
      if (fresh) for (const l of what.layouts) l.blocks?.forEach((name, i) => { const r = this.got.own.get(l.id).get(name.toLowerCase())?.at || [0, 0, 0, 0]; ['x', 'y', 'w', 'h'].forEach((k, j) => put(`${l.id}_b${i}${k}`, r[j])); });
      for (const p of what.placed) {
        const A = this.got.all.get(p.in.toLowerCase());
        if (!A && fresh) wrong.push([p.say, `There is no block "${p.in}" in a Layout: it takes the whole canvas.`]);
        const r = A?.at || [0, 0, view[0], view[1]];
        if (p.text) design?.place(p.id, r, A && A.k > 0 && A.k < 1 ? A : null, A?.grow[A.k < 1 ? 0 : 1]); else if (fresh) ['ax', 'ay', 'aw', 'ah'].forEach((k, i) => put(p.key + k, r[i]));
      }
    },
  };
}
