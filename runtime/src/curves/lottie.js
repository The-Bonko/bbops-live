// bbops live — a Lottie file as curves.
//
// Lottie is what After Effects, Figma and LottieFiles write: layers of shapes with keyframes, as JSON (or packed in a
// .lottie file). It is read here by ourselves, by the open specification (lottie.github.io/lottie-spec), and comes out as
// the same shapes as every other Curves node: sharp at any size, and good for everything else in the graph.
//
//   readLottie(src)       { w, h, from, to, fps, left: [what is left out], file }
//   frameOf(read, frame)  the shapes at a frame (a part of a frame is fine), in the units of the file
//
// What is not read is said once, in "left": pictures, letters, masks, mattes, effects, expressions. A gradient becomes
// its first colour, as in an SVG In. Every shape knows the number of its layer ("of"), for a Curve Hit.

import { along, cut, measure, move } from './geometry.js';

const K = 0.5519150244935106, RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- the file
// The first animation in a .lottie file, which is a zip.
async function unpack(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), text = new TextDecoder();
  let end = bytes.length - 22;
  while (end >= 0 && d.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('this is not a Lottie file');
  let at = d.getUint32(end + 16, true);
  for (let i = 0, n = d.getUint16(end + 10, true); i < n; i++) {
    if (d.getUint32(at, true) !== 0x02014b50) break;
    const how = d.getUint16(at + 10, true), size = d.getUint32(at + 20, true), long = d.getUint16(at + 28, true), more = d.getUint16(at + 30, true) + d.getUint16(at + 32, true), head = d.getUint32(at + 42, true);
    const name = text.decode(bytes.subarray(at + 46, at + 46 + long));
    if (/^(a|animations)\/.*\.json$/.test(name)) {
      const from = head + 30 + d.getUint16(head + 26, true) + d.getUint16(head + 28, true), data = bytes.subarray(from, from + size);
      return how === 0 ? text.decode(data) : new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    at += 46 + long + more;
  }
  throw new Error('there is no animation in this .lottie file');
}

export async function readLottie(src) {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let file;
  try { file = JSON.parse(bytes[0] === 0x50 && bytes[1] === 0x4b ? await unpack(bytes) : new TextDecoder().decode(bytes)); }
  catch (e) { throw new Error(e instanceof SyntaxError ? 'this is not a Lottie file' : e.message); }
  if (!Array.isArray(file?.layers) || !(file.w > 0) || !(file.h > 0) || !(file.fr > 0)) throw new Error('this is not a Lottie file');
  return { w: file.w, h: file.h, from: file.ip || 0, to: Math.max(file.op || 0, (file.ip || 0) + 1), fps: file.fr, left: leftOut(file), file, assets: new Map((file.assets || []).map((a) => [a.id, a])) };
}

const KNOWN = ['gr', 'sh', 'el', 'rc', 'sr', 'fl', 'st', 'gf', 'gs', 'tr', 'tm', 'rp', 'rd', 'mm'];
function leftOut(file) {
  const n = new Map(), add = (what) => n.set(what, (n.get(what) || 0) + 1);
  const items = (list) => { for (const s of list || []) if (!s.hd) { if (s.ty === 'gr') items(s.it); else if (!KNOWN.includes(s.ty)) add('shape effect'); else if (s.ty === 'mm' && s.mm > 1 && s.mm !== 5) add('merge of paths'); else if (s.ty === 'gf' || s.ty === 'gs') add('gradient (its first colour is used)'); } };
  const layers = (list) => { for (const l of list || []) if (!l.hd) {
    if (![0, 1, 3, 4].includes(l.ty)) add(l.ty === 2 ? 'picture' : l.ty === 5 ? 'text' : 'layer of another kind');
    if (l.masksProperties?.some((m) => m.mode !== 'n')) add('mask');
    if (l.tt) add('matte');
    if (l.ef?.length) add('effect');
    if (l.ddd) add('layer in 3D');
    if (l.ao) add('layer turned along its path');
    items(l.shapes);
  } };
  layers(file.layers);
  for (const a of file.assets || []) layers(a.layers);
  // (an expression is a text in "x" beside the keys of a property)
  (function look(o) { if (!o || typeof o !== 'object') return; if (!Array.isArray(o) && 'k' in o && typeof o.x === 'string') add('expression'); for (const v of Object.values(o)) if (v && typeof v === 'object') look(v); })([file.layers, file.assets]);
  return [...n].map(([what, many]) => (many > 1 ? `${many} × ${what}` : what));
}

// ---------------------------------------------------------------- a property at a frame
// The easing of a keyframe: how far along at a part of the time. A bend from (0, 0) to (1, 1).
function ease(o, i, d, u) {
  const at = (h, k, none) => { const v = h?.[k]; return Array.isArray(v) ? v[Math.min(d, v.length - 1)] ?? none : v ?? none; };
  const x1 = clamp(at(o, 'x', 0), 0, 1), y1 = at(o, 'y', 0), x2 = clamp(at(i, 'x', 1), 0, 1), y2 = at(i, 'y', 1);
  if (x1 === y1 && x2 === y2) return u;
  const bend = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0, hi = 1;
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (bend(x1, x2, m) < u) lo = m; else hi = m; }
  return bend(y1, y2, (lo + hi) / 2);
}
const tracks = new WeakMap(); // the bend a place moves along between two keyframes
const one = (v) => (Array.isArray(v) && v[0] && typeof v[0] === 'object' ? v[0] : v); // (a path stands in a list of one)
function value(p, f, none) {
  if (p === undefined || p === null) return none;
  if (typeof p !== 'object') return p;
  if (p.s === true || (p.x && p.y && p.k === undefined)) return [first(value(p.x, f, 0)), first(value(p.y, f, 0))];
  const k = p.k;
  if (!Array.isArray(k) || !k.length || typeof k[0] !== 'object' || k[0].t === undefined) return k ?? none;
  const start = (i) => k[i].s ?? k[i - 1]?.e ?? k[i - 1]?.s;
  if (f <= k[0].t) return one(start(0)) ?? none;
  const last = k.length - 1;
  if (f >= k[last].t) return one(start(last)) ?? none;
  let n = 0;
  while (n < last - 1 && k[n + 1].t <= f) n++;
  const a = k[n], s = one(start(n)), e = one(a.e ?? start(n + 1));
  if (a.h === 1 || !e) return s;
  const u = clamp((f - a.t) / Math.max(k[n + 1].t - a.t, 1e-6), 0, 1);
  if (s.v) { // a path: every point goes to the one with its number
    if (s.v.length !== e.v.length) return s;
    const t = ease(a.o, a.i, 0, u), go = (q) => s[q].map((v, j) => [mix(v[0], e[q][j][0], t), mix(v[1], e[q][j][1], t)]);
    return { c: s.c, v: go('v'), i: go('i'), o: go('o') };
  }
  if (!Array.isArray(s)) return mix(s, e, ease(a.o, a.i, 0, u));
  if (a.to && a.ti && [...a.to, ...a.ti].some((v) => Math.abs(v) > 1e-6)) { // a place that moves along a bend
    if (!tracks.has(a)) tracks.set(a, { closed: false, p: [s[0], s[1], s[0] + a.to[0], s[1] + a.to[1], e[0] + a.ti[0], e[1] + a.ti[1], e[0], e[1]] });
    const q = along(tracks.get(a), ease(a.o, a.i, 0, u)); // (never past the ends of the bend, as other players do)
    return [q[0], q[1]];
  }
  return s.map((v, d) => mix(v, e[d] ?? v, ease(a.o, a.i, d, u)));
}
const first = (v) => (Array.isArray(v) ? v[0] : v);
const num = (p, f, none = 0) => +(first(value(p, f, none)) ?? none);

// ---------------------------------------------------------------- places
// a b c d e f as on the canvas. times(m, n): first n, then m.
const times = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const turn = (deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, s, -s, c, 0, 0]; };
const ONE = [1, 0, 0, 1, 0, 0];
// n: how many times over (the copies of a Repeater); rep: the place of a Repeater copy, also its first (n 1), as a
// Repeater places them: p * n, about its anchor.
function placeOf(t, f, n = 1, rep = false) {
  if (!t) return ONE;
  const a = value(t.a, f, [0, 0]), p = value(t.p, f, [0, 0]), s = value(t.s, f, [100, 100]), sk = num(t.sk, f) * n, sa = num(t.sa, f), size = (v) => (n === 1 ? v / 100 : Math.sign(v) * Math.abs(v / 100) ** n);
  let m = times(turn(num(t.r, f) * n), sk ? times(turn(-sa), times([1, 0, Math.tan(-sk * RAD), 1, 0, 0], turn(sa))) : ONE);
  m = times(m, [size(s[0]), 0, 0, size(s[1] ?? s[0]), 0, 0]);
  return !rep ? times([1, 0, 0, 1, p[0], p[1]], times(m, [1, 0, 0, 1, -a[0], -a[1]])) : times([1, 0, 0, 1, p[0] * n + a[0], p[1] * n + a[1]], times(m, [1, 0, 0, 1, -a[0], -a[1]]));
}
const grows = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), moved = (q, m) => move(q, (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);

// ---------------------------------------------------------------- shapes
const backwards = ({ p, closed }) => { const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); return { p: r, closed }; };
// From points with a way in and a way out, both counted from the point.
function pathOf({ v, i, o, c }) {
  if (!v?.length) return null;
  const p = [v[0][0], v[0][1]], n = v.length;
  for (let k = 1; k < n + (c ? 1 : 0); k++) { const a = v[k - 1], b = v[k % n], out = o?.[k - 1] || [0, 0], into = i?.[k % n] || [0, 0]; p.push(a[0] + out[0], a[1] + out[1], b[0] + into[0], b[1] + into[1], b[0], b[1]); }
  return p.length > 2 ? { p, closed: !!c } : null;
}
function drawn(s, f) {
  if (s.ty === 'sh') return pathOf(value(s.ks, f, {}));
  const [x, y] = value(s.p, f, [0, 0]), v = [], i = [], o = [], add = (a, b, ia = 0, ib = 0, oa = 0, ob = 0) => { v.push([a, b]); i.push([ia, ib]); o.push([oa, ob]); };
  if (s.ty === 'sr') {
    const n = Math.max(1, Math.round(num(s.pt, f, 5))), star = s.sy !== 2, R = num(s.or, f), r = num(s.ir, f), start = num(s.r, f) * RAD - Math.PI / 2, step = Math.PI / n;
    const at = (angle, far, round) => { const c = Math.cos(angle), q = Math.sin(angle), t = Math.PI * 2 * far / (4 * n) * round / 100; add(x + far * c, y + far * q, t * q, -t * c, -t * q, t * c); };
    for (let k = 0; k < n; k++) { at(start + k * step * 2, R, num(s.os, f)); if (star) at(start + k * step * 2 + step, r, num(s.is, f)); }
    return pathOf({ v, i, o, c: true });
  }
  const [w, h] = value(s.s, f, [0, 0]);
  if (s.ty === 'el') {
    const a = w / 2, b = h / 2, p = a * K, q = b * K;
    add(x, y - b, -p, 0, p, 0); add(x + a, y, 0, -q, 0, q); add(x, y + b, p, 0, -p, 0); add(x - a, y, 0, q, 0, -q);
    return pathOf({ v, i, o, c: true });
  }
  const l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2, c = Math.min(w / 2, h / 2, Math.max(num(s.r, f), 0)), g = c * K;
  if (!(c > 0)) { add(r, t); add(r, b); add(l, b); add(l, t); } else {
    add(r, t + c, 0, -g); add(r, b - c, 0, 0, 0, g); add(r - c, b, g, 0); add(l + c, b, 0, 0, -g, 0);
    add(l, b - c, 0, g); add(l, t + c, 0, 0, 0, -g); add(l + c, t, -g, 0); add(r - c, t, 0, 0, g, 0);
  }
  return pathOf({ v, i, o, c: true });
}
// The corners between two straight lines made round.
function rounded({ p, closed }, r) {
  const n = (p.length - 2) / 6, line = (k) => { const q = p.slice(k * 6, k * 6 + 8); return Math.hypot(q[2] - q[0], q[3] - q[1]) + Math.hypot(q[6] - q[4], q[7] - q[5]) < 1e-6; };
  const out = [], put = (...q) => out.push(...q), long = (k) => Math.hypot(p[k * 6 + 6] - p[k * 6], p[k * 6 + 7] - p[k * 6 + 1]);
  const corner = (k) => { // before piece k: how much of both lines goes
    const a = (k + n - 1) % n;
    return (k === 0 || k === n) && !closed ? 0 : line(a) && line(k % n) ? Math.min(r, long(a) / 2, long(k % n) / 2) : 0;
  };
  const on = (k, far) => { const l = long(k) || 1, o = k * 6; return [p[o] + (p[o + 6] - p[o]) * far / l, p[o + 1] + (p[o + 7] - p[o + 1]) * far / l]; };
  for (let k = 0; k < n; k++) {
    const a = corner(k), b = corner(k + 1), s = a ? on(k, a) : [p[k * 6], p[k * 6 + 1]], e = b ? on(k, long(k) - b) : [p[k * 6 + 6], p[k * 6 + 7]];
    if (!out.length) put(...s);
    if (line(k)) put(...s, ...e, ...e); else put(...p.slice(k * 6 + 2, k * 6 + 8));
    if (b) { const c = [p[k * 6 + 6], p[k * 6 + 7]], t = on((k + 1) % n, b); put(mix(e[0], c[0], K), mix(e[1], c[1], K), mix(t[0], c[0], K), mix(t[1], c[1], K), ...t); }
  }
  return { p: out, closed };
}
// A line as dashes. d: [{ n, v }].
function dashed(paths, d, f) {
  const runs = d.filter((q) => q.n !== 'o').map((q) => Math.max(0, num(q.v, f))), shift = num(d.find((q) => q.n === 'o')?.v, f);
  if (runs.length % 2) runs.push(...runs);
  const round = runs.reduce((a, b) => a + b, 0), out = [];
  if (!(round > 0.01)) return paths;
  for (const q of paths) {
    const { total } = measure(q);
    if (total / round * runs.length > 4000) { out.push(q); continue; }
    let at = -(((shift % round) + round) % round);
    for (let k = 0; at < total; k++) { const to = at + runs[k % runs.length]; if (k % 2 === 0 && to > 0) { const piece = cut(q, Math.max(0, at) / total, Math.min(1, to / total)); if (piece) out.push(piece); } at = to; }
  }
  return out;
}
const pieces = (q, from, to) => { // of 0 to 1, and on through the start when it goes past the end
  if (to - from >= 1 - 1e-9) return [q];
  const a = from - Math.floor(from), b = a + to - from;
  return (b <= 1 + 1e-9 ? [cut(q, a, Math.min(b, 1))] : [cut(q, a, 1), cut(q, 0, b - 1)]).filter(Boolean);
};
const colourOf = (s, f) => {
  const alpha = clamp(num(s.o, f, 100) / 100, 0, 1), c = s.g ? value(s.g.k, f, [0, 0, 0, 0]).slice(1, 4) : value(s.c, f, [0, 0, 0]);
  return [c[0], c[1], c[2], alpha];
};

// A list of shapes at a frame: { paths, inks }. A path is an object of its own, so a trim further on in the list also
// changes it for a fill that has it already. inks: from top to bottom.
function group(list, f) {
  const paths = [], inks = [];
  for (const s of list || []) {
    if (s.hd) continue;
    if (s.ty === 'gr') {
      const t = s.it?.find((q) => q.ty === 'tr'), g = group(s.it, f), m = placeOf(t, f), o = clamp(num(t?.o, f, 100) / 100, 0, 1), k = grows(m);
      for (const q of g.paths) q.list = q.list.map((x) => moved(x, m));
      for (const q of g.inks) { q.alpha *= o; q.k *= k; }
      paths.push(...g.paths); inks.push(...g.inks);
    } else if (['sh', 'el', 'rc', 'sr'].includes(s.ty)) {
      const q = drawn(s, f);
      if (q) paths.push({ list: [s.d === 3 ? backwards(q) : q] });
    } else if (['fl', 'gf', 'st', 'gs'].includes(s.ty)) inks.push({ s, on: [...paths], alpha: 1, k: 1 });
    else if (s.ty === 'rd') { const r = num(s.r, f); if (r > 0) for (const q of paths) q.list = q.list.map((x) => rounded(x, r)); }
    else if (s.ty === 'mm' && s.mm === 5) for (const q of inks) q.odd = true;
    else if (s.ty === 'tm') {
      const a = clamp(num(s.s, f) / 100, 0, 1), b = clamp(num(s.e, f, 100) / 100, 0, 1), shift = num(s.o, f) / 360, from = Math.min(a, b) + shift, to = Math.max(a, b) + shift;
      if (to - from >= 1 - 1e-9) continue;
      if (s.m !== 2) { for (const q of paths) q.list = to - from < 1e-6 ? [] : q.list.flatMap((x) => pieces(x, from, to)); continue; }
      const total = paths.reduce((t, q) => t + q.list.reduce((l, x) => l + measure(x).total, 0), 0), start = from - Math.floor(from), end = start + to - from;
      let at = 0;
      for (const q of paths) q.list = q.list.flatMap((x) => {
        const long = measure(x).total, mine = at; at += long;
        return long > 0 && to > from ? [[start, end], [start - 1, end - 1]].flatMap(([p, r]) => { const u = clamp((p * total - mine) / long, 0, 1), v = clamp((r * total - mine) / long, 0, 1); return v > u ? [u <= 0 && v >= 1 ? x : cut(x, u, v)].filter(Boolean) : []; }) : [];
      });
    } else if (s.ty === 'rp') {
      const many = clamp(Math.ceil(num(s.c, f)), 0, 500), shift = num(s.o, f), was = paths.splice(0), ink = inks.splice(0), so = num(s.tr?.so, f, 100) / 100, eo = num(s.tr?.eo, f, 100) / 100, copies = [];
      for (let k = 0; k < many; k++) {
        const m = k + shift === 0 ? ONE : placeOf(s.tr, f, k + shift, true), fresh = new Map(was.map((q) => [q, { list: q.list.map((x) => moved(x, m)) }]));
        paths.push(...fresh.values());
        copies.push(ink.map((q) => ({ ...q, on: q.on.map((x) => fresh.get(x)), alpha: q.alpha * mix(so, eo, many > 1 ? k / (many - 1) : 0), k: q.k * grows(m) })));
      }
      inks.push(...(s.m === 2 ? copies.reverse() : copies).flat());
    }
  }
  return { paths, inks };
}
const CAP = ['butt', 'butt', 'round', 'square'], JOIN = ['miter', 'miter', 'round', 'bevel'];
function shapesOf(list, f) {
  const { inks } = group(list, f);
  return inks.reverse().flatMap(({ s, on, alpha, k, odd }) => {
    const paths = on.flatMap((q) => q.list), colour = colourOf(s, f);
    colour[3] *= alpha;
    if (!paths.length || !(colour[3] > 0)) return [];
    if (s.ty === 'fl' || s.ty === 'gf') return [{ paths, rule: s.r === 2 || odd ? 'evenodd' : 'nonzero', fill: colour, line: null }];
    const width = num(s.w, f) * k;
    return width > 0 ? [{ paths: s.d?.length ? dashed(paths, k === 1 ? s.d : s.d.map((q) => ({ n: q.n, v: num(q.v, f) * k })), f) : paths, rule: 'nonzero', fill: null, line: { colour, width, cap: CAP[s.lc] || 'butt', join: JOIN[s.lj] || 'miter' } }] : [];
  });
}

// ---------------------------------------------------------------- layers
const hex = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16) / 255 || 0);
function layersOf(read, list, f, deep) {
  const byNumber = new Map(list.map((l) => [l.ind, l])), own = new Map();
  const placed = (l, seen = 0) => { if (!own.has(l)) { const m = placeOf(l.ks, f), up = l.parent !== undefined && seen < 100 && byNumber.get(l.parent); own.set(l, up ? times(placed(up, seen + 1), m) : m); } return own.get(l); };
  // (the first layer is on top)
  return list.flatMap((l, n) => {
    if (l.hd || l.td || f < l.ip || f >= l.op) return [];
    const alpha = clamp(num(l.ks?.o, f, 100) / 100, 0, 1), m = placed(l), k = grows(m), g = (f - (l.st || 0)) / (l.sr || 1);
    if (!(alpha > 0)) return [];
    let s = [];
    // (the keys of a layer count on the time of what it is in; only what is in a precomp has a time of its own)
    if (l.ty === 4) s = shapesOf(l.shapes, f);
    else if (l.ty === 1) s = [{ paths: [pathOf({ v: [[0, 0], [l.sw, 0], [l.sw, l.sh], [0, l.sh]], c: true })], rule: 'nonzero', fill: [...hex(l.sc), 1], line: null }];
    else if (l.ty === 0 && deep < 12) { const a = read.assets.get(l.refId); if (a?.layers) s = layersOf(read, a.layers, l.tm ? num(l.tm, f) * read.fps : g, deep + 1); }
    const paint = (c) => c && [c[0], c[1], c[2], c[3] * alpha];
    return [s.map((q) => ({ ...q, of: deep ? undefined : n, paths: q.paths.map((x) => moved(x, m)), fill: paint(q.fill), line: q.line && { ...q.line, width: q.line.width * k, colour: paint(q.line.colour) } }))];
  }).reverse().flat();
}
export const frameOf = (read, frame) => layersOf(read, read.file.layers, clamp(frame, read.from, read.to - 1e-3), 0);
