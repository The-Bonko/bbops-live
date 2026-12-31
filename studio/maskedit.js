// bbops live studio: what a hand does to the masks of a Layout, as another text (runtime/src/graph/layout.js).
//
// Plain code without a page. p is { rows, tall, tablet } of a Layout; inTall says which arrangement is in the picture:
// false the first, true or 'tall' the tall one, 'tablet' the one for a tablet. Every change gives { p, key, map }, or null
// when it cannot be done:
//
//   p      the new { rows, tall, tablet }
//   key    the mask that is chosen after it
//   map    every mask there was -> what it is called now (a repeat has a number, and that is its place in the text)
//
// What is moved or sized while the tall (or tablet) arrangement shows is written into that text alone. What is taken away
// or gets another name does so in all three, so they always have the same masks. A new mask is split off in the first
// text, in the one that shows, and in every other one that has a division of its own with that mask in it, so it lies
// beside its neighbour there too.

import { baseOf, blockList, blocksOf, keyOf, parseLayout, readLayout, solveLayout, tallOf, writeLayout } from '../runtime/src/graph/layout.js';

const part = (v = 1) => ({ v, unit: 'part' }), fresh = (name, size = part()) => ({ kind: null, name, said: name, n: 1, size, min: 0, max: 0, at: null, line: -1, items: [] });
const group = (kind, size, items) => ({ kind, name: '', n: 1, size, min: 0, max: 0, at: null, line: -1, items });
const each = (n, f, up = null) => { f(n, up); for (const q of [...n.items]) each(q, f, n); };
const flowOf = (root) => { const out = []; each(root, (n) => { if (n.name) out.push(n); }); return out; };
const own = (root) => (root.details || []).filter((d) => !d.first); // (a detail in a repeat is there once in the text)
// The text of the second arrangement that inTall names.
export const secondOf = (inTall) => (inTall === 'tablet' ? 'tablet' : 'tall');
const SECONDS = ['tall', 'tablet'];
export const treeOf = (p, inTall) => (inTall && tallOf(p.rows, p[secondOf(inTall)] ?? '')?.root) || readLayout(p.rows).root;
const namesIn = (p) => blockList(p.rows, p.tall ?? '', p.tablet ?? '');
export const goodMask = (s) => /^[a-z_][\w-]*$/i.test(s) && !/^(min|max|hug|at|in|row|column|grid|detail|left|right|top|bottom|middle)$/i.test(s);
// A name that is not there yet: "mask", "mask2", or "logo", "logo2" when one is asked for.
export function freeName(p, wish = 'mask', more = []) {
  // (p.others: the names of the other Layouts, as renaming by hand checks: two Layouts with one name let only one count)
  const taken = new Set([...namesIn(p), ...(p.others || []), ...more].map(baseOf)), stem = goodMask(wish) ? wish : 'mask';
  for (let i = 1; ; i++) { const n = i > 1 ? stem + i : stem; if (!taken.has(n.toLowerCase())) return n; }
}

// ---------------------------------------------------------------- one text
// work(find, root) changes the tree and gives the part that is chosen; false: it cannot be done.
function change(p, inTall, work) {
  const root = treeOf(p, inTall), all = flowOf(root);
  const find = (key) => all.find((n) => keyOf(n.name) === keyOf(key)) || (root.details || []).filter((d) => keyOf(d.name) === keyOf(key)).map((d) => d.first || d)[0];
  for (const n of all) n.was = keyOf(n.name);
  // What a detail lies in: one copy by itself (its part of the tree), or a name.
  for (const d of own(root)) { d.was = keyOf(d.name); const w = d.within ?? d.inside; d.on = w && (/ \d+$/.test(w) ? find(w) : keyOf(w)); }
  const got = work(find, root);
  if (got === false) return null;
  tidy(root);
  // Their numbers, from their places in the text.
  const count = new Map(), now = flowOf(root), key = (n) => keyOf(n.said || n.name);
  for (const n of now) { const nth = (count.get(key(n)) || 0) + 1; count.set(key(n), nth); n.said ||= n.name; n.name = nth > 1 ? `${n.said} ${nth}` : n.said; }
  for (const d of own(root)) {
    if (typeof d.on === 'string') d.within = now.find((n) => key(n) === (count.has(d.on) ? d.on : d.alias))?.said || '';
    else d.within = !d.on || !now.includes(d.on) ? '' : count.get(key(d.on)) > 1 ? `${d.on.said} ${/ (\d+)$/.exec(d.on.name)?.[1] || 1}` : d.on.said;
  }
  const which = inTall ? secondOf(inTall) : 'rows', text = writeLayout(root, inTall ? { than: own(readLayout(p.rows).root) } : {}), bad = (t) => parseLayout(t).wrong.length;
  if (bad(text) > bad(p[which] ?? '')) return null;
  const next = { ...p, [which]: text }, map = new Map(now.filter((n) => n.was).map((n) => [n.was, keyOf(n.name)]));
  const details = own(treeOf(next, inTall)), called = (d) => details.find((x) => keyOf(x.said) === keyOf(d.said))?.name || '';
  for (const d of own(root)) if (d.was) map.set(d.was, keyOf(called(d)));
  return { p: next, map, key: !got ? '' : keyOf(got.detail ? called(got) : got.name) };
}
// One change after another.
const then = (a, b) => { const r = a && b(a.p, a.key); return r ? { ...r, map: new Map([...a.map].filter(([, to]) => r.map.has(to)).map(([k, to]) => [k, r.map.get(to)])) } : null; };
// The same mask in a text that may say only a few of them: work(item, its list) for every line about it.
function inText(text, key, work) {
  const t = parseLayout(text), lists = [t.details], found = [];
  if (!t.root.items.length && t.root.line < 0 && !t.details.length) return text;
  each(t.root, (n) => lists.push(n.items));
  for (const l of lists) for (const it of l) if (it.name && keyOf(it.name) === keyOf(key)) found.push([it, l]);
  if (!found.length) return text;
  for (const [it, l] of found) work(it, l);
  (function empty(n) { n.items = n.items.filter((q) => { empty(q); return !q.kind || q.items.length; }); })(t.root);
  return asGiven(t);
}
const asGiven = (t) => { t.root.details = t.details; return t.root.line < 0 && !t.root.items.length && !t.details.length ? '' : writeLayout(t.root, { bare: true }); };
// Rows and columns that hold nothing go; one that holds a single thing is that thing; a row in a row is one row.
function tidy(root) {
  (function walk(n) {
    n.items.forEach(walk);
    n.items = n.items.filter((q) => !q.kind || q.items.length || q.name).flatMap((q) => {
      if (!q.kind || q.name) return [q];
      if (q.items.length === 1) return [Object.assign(q.items[0], { size: q.size, min: q.min, max: q.max })];
      if (n.kind === 'grid' || q.kind !== n.kind || q.min || q.max || q.size.unit !== 'part' || q.items.some((x) => x.size.unit !== 'part')) return [q];
      const sum = q.items.reduce((s, x) => s + x.size.v, 0);
      for (const x of q.items) x.size = part(x.size.v / sum * q.size.v);
      return q.items;
    });
  })(root);
  const one = root.items.length === 1 && root.items[0];
  if (one && one.kind && !root.name && !one.name) Object.assign(root, { kind: one.kind, n: one.n, items: one.items });
  if (!root.items.length) root.items.push(fresh('mask'));
}
const upOf = (root, it) => { let up = null; each(root, (n, u) => { if (n === it) up = u; }); return up; };
const take = (root, it) => { const l = upOf(root, it)?.items || root.details, i = l.indexOf(it); if (i >= 0) l.splice(i, 1); };
// "one" beside "at": side is left, right, top or bottom.
function put(root, at, one, side) {
  const up = upOf(root, at), kind = side === 'left' || side === 'right' ? 'row' : 'column', after = side === 'right' || side === 'bottom', hug = at.size.unit === 'hug';
  if (!up) return false;
  one.min = one.max = 0;
  if (up === root && up.items.length === 1 && up.kind !== 'grid') up.kind = kind;
  if (up.kind === kind || up.kind === 'grid' && kind === 'row') {
    one.size = hug ? part() : { ...at.size, v: at.size.v / (up.kind === 'grid' ? 1 : 2) };
    if (!hug) at.size = { ...one.size };
    up.items.splice(up.items.indexOf(at) + (after ? 1 : 0), 0, one);
    return one;
  }
  const box = group(kind, hug ? part() : at.size, after ? [at, one] : [one, at]);
  if (!hug) { Object.assign(box, { min: at.min, max: at.max }); at.size = part(); at.min = at.max = 0; }
  one.size = part();
  up.items[up.items.indexOf(at)] = box;
  return one;
}

// ---------------------------------------------------------------- what a hand can do
const same = (p) => new Map(namesIn(p).map((n) => [keyOf(n), keyOf(n)]));
// A second text that is a division of its own (not only a few lines) and has this mask in it.
const divides = (text, key) => { const t = parseLayout(text || ''); let has = false; if (t.root.items.length) each(t.root, (n) => { if (n.name && keyOf(n.name) === keyOf(key)) has = true; }); return has; };
// An empty mask beside this one.
export function splitMask(p, inTall, key, side) {
  const name = freeName(p), one = (q, tall) => change(q, tall, (find, root) => { const at = find(key); return at && !at.detail ? put(root, at, fresh(name), side) : false; });
  let r = one(p, false);
  for (const sec of SECONDS) if (p[sec] && (inTall && secondOf(inTall) === sec || divides(p[sec], key))) r = then(r || { p, key, map: same(p) }, (q) => one(q, sec)) || r;
  return r;
}
// To the side of another mask, or (side "swap") in its place, and that one in its own.
export const moveMask = (p, inTall, key, to, side) => change(p, inTall, (find, root) => {
  const a = find(key), b = find(to);
  if (!a || !b || a === b || a.detail || b.detail) return false;
  if (side !== 'swap') { take(root, a); return put(root, b, a, side); }
  const ua = upOf(root, a), ub = upOf(root, b), i = ua.items.indexOf(a), j = ub.items.indexOf(b), size = ({ size, min, max }) => ({ size, min, max }), sa = size(a), sb = size(b);
  ua.items[i] = b; ub.items[j] = a; Object.assign(a, sb); Object.assign(b, sa);
  return a;
});
// How much of its place it takes: { w, h: %, pin }, or null for all of it.
export const shapeMask = (p, inTall, key, at) => change(p, inTall, (find) => {
  const it = find(key); if (!it || it.detail || it.kind || it.size.unit === 'hug') return false;
  const smaller = inTall && flowOf(readLayout(p.rows).root).find((n) => keyOf(n.name) === keyOf(key))?.at; // (then the tall one has to say that it fills its place there)
  if (at && !(at.w >= 97 && at.h >= 97)) it.at = { w: Math.max(5, Math.round(at.w)), h: Math.max(5, Math.round(at.h)), pin: at.pin || 'middle' };
  else it.at = smaller ? { w: 100, h: 100, pin: 'middle' } : null;
  return it;
});
// Away with it. Its details go to the canvas, so nothing in them is lost.
export function dropMask(p, key) {
  const r = change(p, false, (find, root) => { const it = find(key); if (!it) return false; take(root, it); return null; });
  return r && { ...r, p: { ...r.p, ...Object.fromEntries(SECONDS.filter((sec) => p[sec] !== undefined).map((sec) => [sec, inText(p[sec], key, (it, l) => l.splice(l.indexOf(it), 1))])) } };
}
// Another name. One that is there already makes it a repeat of that mask.
export function nameMask(p, key, name) {
  if (!goodMask(name)) return null;
  const r = change(p, false, (find, root) => {
    const it = find(key); if (!it) return false;
    for (const d of own(root)) if (d.on === keyOf(it.said) && it.name === it.said) d.alias = name.toLowerCase();
    it.said = it.name = name; return it;
  });
  if (!r) return null;
  const named = (text) => {
    if (!text?.trim()) return text;
    const t = parseLayout(inText(text, key, (it) => { it.said = it.name = name; }));
    for (const d of t.details) if (keyOf(d.inside) === keyOf(key)) d.inside = name;
    return asGiven(t);
  };
  return { ...r, p: { ...r.p, ...Object.fromEntries(SECONDS.filter((sec) => p[sec] !== undefined).map((sec) => [sec, named(p[sec])])) } };
}

// ---- details
const roundLength = (l) => (l.unit === 'hug' ? { ...l } : { v: Math.max(1, Math.round(l.v)), unit: l.unit });
export const px = (v) => ({ v, unit: 'px' }), HUG = { v: 1, unit: 'hug' };
export const addDetail = (p, name, { w, h = null, inside = '', pin = 'right bottom', off = null }) => change(p, false, (find, root) => {
  const d = { ...fresh(name), detail: true, w: roundLength(w), h: roundLength(h || w), inside, within: inside, on: keyOf(inside), pin, off };
  root.details.push(d); return d;
});
// What is given of { w, h, inside, pin, off } changes.
export const setDetail = (p, inTall, key, { inside, ...more }) => change(p, inTall, (find) => {
  const d = find(key); if (!d?.detail) return false;
  Object.assign(d, more);
  if (more.w) d.w = roundLength(d.w); if (more.h) d.h = roundLength(d.h); if (d.off) d.off = d.off.map(Math.round);
  if (inside !== undefined) d.on = keyOf(inside).replace(/ \d+$/, ''); // (in a mask that repeats it lies in every copy)
  return d;
});
// A detail becomes a mask of the division.
export function toPlace(p, key) {
  const d = treeOf(p, false).details.find((q) => keyOf(q.name) === keyOf(key)); if (!d) return null;
  const r = then(dropMask(p, key), (q) => change(q, false, (find, root) => {
    const parts = root.items.filter((i) => i.size.unit === 'part'), n = fresh(d.said, part(parts.length ? parts.reduce((s, i) => s + i.size.v, 0) / parts.length : 1));
    root.items.push(n); return n;
  }));
  if (r) r.map.set(keyOf(key), r.key);
  return r;
}

// ---------------------------------------------------------------- where something in the hand would land
// l: { rows, tall, gap, pad, inset, move, at }. solved: every mask in pixels of the canvas (solveLayout), with the canvas itself
// (view). With "move" the masks are where they are at this moment (flowing.js), and with "at" between 0 and 1 they are on
// their way from one arrangement to the other: then there are no borders to take.
// (l.toward: on the first arrangement, which second one it is on its way to; 'tall' when it is not said)
export function solved(l, inTall, view, hug) {
  const of = (tall) => solveLayout(treeOf(l, tall), view, l.gap, l.pad, hug, l.inset, l.move), got = { ...of(inTall), view }, k = inTall ? 1 - l.at : l.at;
  const other = inTall ? false : l.toward || 'tall';
  if (!(k > 0 && k < 1) || !tallOf(l.rows, l[secondOf(inTall || other)] ?? '')) return got;
  const from = of(other).blocks, mix = (m) => new Map([...m].map(([name, r]) => [name, from.has(name) ? r.map((v, i) => v + (from.get(name)[i] - v) * k) : r]));
  return { ...got, blocks: mix(got.blocks), cells: new Map(), edges: [] };
}
const inside = (r, x, y) => !!r && x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
// The mask at a point of the canvas, the details first; whole: a smaller one also counts for the rest of its place.
export function maskAt(got, x, y, { details = true, whole = false } = {}) {
  const list = [...got.items].reverse().filter(([, it]) => !it.kind && (details || !it.detail)).map(([k]) => k);
  return list.find((k) => inside(got.blocks.get(k), x, y)) || (whole && list.find((k) => inside(got.cells.get(k), x, y))) || '';
}
// A mask that is dragged: { key, side, r (where it comes to lie), done: the change }, or null.
export function landMask(l, inTall, view, hug, key, x, y) {
  const got = solved(l, inTall, view, hug), to = maskAt(got, x, y, { details: false, whole: true });
  if (!to || to === keyOf(key)) return null;
  const place = got.cells.get(to) || got.blocks.get(to), [rx, ry, w, h] = place, u = (x - rx) / w, v = (y - ry) / h, near = Math.min(u, 1 - u, v, 1 - v);
  const side = near > 0.27 ? 'swap' : near === u ? 'left' : near === 1 - u ? 'right' : near === v ? 'top' : 'bottom', done = moveMask(l, inTall, key, to, side);
  return done && { key: to, side, done, r: side === 'swap' ? place : solved({ ...l, ...done.p }, inTall, view, hug).blocks.get(done.key) };
}
// Something that comes in from outside: in the middle of a mask it fills it, near a corner it becomes a detail there.
export function landContent(got, x, y) {
  const key = maskAt(got, x, y); if (!key) return null;
  const r = got.blocks.get(key), u = (x - r[0]) / r[2], v = (y - r[1]) / r[3];
  if (!got.items.get(key).detail && (u < 0.3 || u > 0.7) && (v < 0.3 || v > 0.7)) return { key, r, pin: `${u < 0.5 ? 'left' : 'right'} ${v < 0.5 ? 'top' : 'bottom'}` };
  return { key, r };
}
// A detail that was dragged so that its left top corner is at x, y: which mask it is in (the one at the point "at"), which
// corner is nearest and how far that is. near its own distance (inset, in pixels) and near the middle it snaps.
export function restDetail(got, key, x, y, inset, at, SNAP = 7) {
  const [, , w, h] = got.blocks.get(key), home = maskAt(got, ...at, { details: false }), A = home ? got.blocks.get(home) : [0, 0, ...got.view];
  const one = (p, size, from, len, a, b) => {
    const room = Math.max(0, len - size), lo = Math.min(Math.max(0, p - from), room), hi = room - lo;
    if (len > size * 2 && Math.abs(lo - hi) / 2 < SNAP) return ['', 0];
    const [side, d] = lo <= hi ? [a, lo] : [b, hi];
    return [side, Math.abs(d - inset) < SNAP ? null : d];
  };
  const X = one(x, w, A[0], A[2], 'left', 'right'), Y = one(y, h, A[1], A[3], 'top', 'bottom');
  return { inside: home, pin: [X[0], Y[0]].filter(Boolean).join(' ') || 'middle', off: [X, Y].every(([side, d]) => d === null || !side) ? null : [X, Y].map(([, d]) => Math.round(d ?? inset)) };
}

// ---------------------------------------------------------------- arrangements to begin with
export const STACKS = {
  'Head and picture': ['column\n  menu 1\n  picture 5\n  title 2', ''],
  Sidebar: ['row\n  menu 1\n  column 3\n    title 1\n    picture 3', 'column'],
  'Half and half': ['row\n  title 1\n  picture 1', 'column'],
  'Three cards': ['column\n  title 1\n  row 2\n    card 1\n    card 1\n    card 1', 'column\n  title 1\n  card 1\n  card 1\n  card 1'],
  Bento: ['row\n  picture 2\n  column 1\n    title 1\n    row 1\n      image 1\n      menu 1', 'column'],
  'Full with details': ['column\n  picture 1\ndetail logo 14% 7% left top\ndetail menu 26% 7% right top\ndetail title 46% 16% left bottom', ''],
};
// Such an arrangement with the masks of this one in it. used: the masks something stands in: those stay, under their own
// name; the others make place for the new ones. What does not fit in comes after it. For the tall arrangement only the
// masks there are take part.
export function stackMasks(p, inTall, name, used) {
  const [rows, tall] = STACKS[name], T = readLayout(rows).root, now = readLayout(p.rows).root, list = namesIn(p), saidOf = (key) => list.find((n) => baseOf(n) === key).replace(/ \d+$/, '');
  const slots = [...new Set(blocksOf(T).map(baseOf))], all = [...new Set(flowOf(now).map((n) => baseOf(n.name)))].filter((n) => inTall || used.includes(n)), keep = new Map(slots.filter((s) => all.includes(s)).map((s) => [s, s])), left = all.filter((n) => !keep.has(n));
  for (const s of slots) if (!keep.has(s) && left.length) keep.set(s, left.shift());
  if (inTall) {
    T.details = [];
    (function walk(n) { n.items.forEach(walk); n.items = n.items.filter((q) => (q.kind ? q.items.length : keep.has(baseOf(q.name)))); })(T);
    if (!T.items.length) return null;
    for (const n of flowOf(T)) n.said = saidOf(keep.get(baseOf(n.name)));
    tidy(T); return { p: { ...p, [secondOf(inTall)]: writeLayout(T) }, key: '', map: same(p) };
  }
  const old = own(now).filter((d) => used.includes(baseOf(d.name))), taken = [...[...keep.values()].map(saidOf), ...old.map((d) => d.said), ...left.map(saidOf), ...(p.others || [])];
  const called = new Map(); for (const s of slots) { const n = keep.has(s) ? saidOf(keep.get(s)) : freeName({ rows: '', tall: '' }, s, taken); called.set(s, n); if (!keep.has(s)) taken.push(n); }
  for (const n of [...flowOf(T), ...T.details]) n.said = called.get(baseOf(n.name));
  for (const n of left) T.items.push(fresh(saidOf(n)));
  const flow = new Set(flowOf(T).map((n) => keyOf(n.said)));
  for (const d of old) { d.within = flow.has(baseOf(d.within)) ? d.within.replace(/ \d+$/, '') : ''; T.details.push(d); }
  // (a tablet arrangement stays as it is: it names the masks of the work, and those keep their names)
  const next = { ...p, rows: writeLayout(T), tall: tall.replace(/^( +)([a-z]+)/gm, (_, far, s) => far + (called.get(s) || s)) }, names = namesIn(next).map(keyOf);
  return { p: next, key: '', map: new Map(list.map(keyOf).filter((k) => names.includes(baseOf(k))).map((k) => [k, names.includes(k) ? k : baseOf(k)])) };
}

// ---------------------------------------------------------------- what stands in them
// The name of a node in "in" after a change, and the values of its copies: before and after are lists of masks (blockList).
export function followMasks(map, before, after) {
  const many = (list, base) => list.filter((n) => baseOf(n) === base).length;
  return {
    name(now) {
      const k = keyOf(now), base = baseOf(now), numbered = / \d+$/.test(String(now).trim());
      if (!now || !before.some((n) => keyOf(n) === k)) return now;
      if (!numbered && many(before, base) > 1 && many(after, base)) return now; // it is in all of them
      if (!map.has(k)) return '';
      const to = map.get(k), said = after.find((n) => keyOf(n) === to) || to;
      return numbered && many(after, baseOf(to)) > 1 && !/ \d+$/.test(said) ? said + ' 1' : said;
    },
    copies(now, copies) {
      const base = baseOf(now); if (!copies || / \d+$/.test(String(now).trim()) || many(before, base) < 2) return copies;
      const out = {}; for (const [i, v] of Object.entries(copies)) { const to = map.get(+i > 1 ? `${base} ${i}` : base); if (to && baseOf(to) === base) out[+(/ (\d+)$/.exec(to)?.[1] || 1)] = v; }
      return Object.keys(out).length ? out : undefined;
    },
  };
}
