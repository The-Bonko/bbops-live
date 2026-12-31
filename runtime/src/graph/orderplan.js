// bbops live — the rows of Point Sort and Point Match (order.js), worked out in plain code.
//
// A list of rows says for every new row which row it came from, or -1 for nobody. The same input gives the same list
// on every computer: whole numbers, and places rounded to 1/64 pixel before they are compared.

import { pane } from '../core/pane.js';
import { ORDER_MOST, ORDER_W } from './order.js';

const pcg = (v) => { const s = (Math.imul(v, 747796405) + 2891336453) >>> 0, w = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; };
const rnd = (a, b, c) => (pcg((a ^ pcg((b ^ pcg(c)) >>> 0)) >>> 0) >>> 8) / 16777216;
// The turn of row "at" in an order by chance: the same one as in a Stagger (shuffled() in stagger.js).
export function shuffled(at, n, seed) {
  if (n < 2) return 0;
  let h = 1;
  while (2 ** (h * 2) < n) h++;
  const low = 2 ** h - 1;
  let x = at;
  for (let k = 0; k < 128; k++) {
    let l = x >>> h, r = x & low;
    for (let j = 0; j < 4; j++) { const was = r; r = (l ^ (pcg((r ^ pcg((Math.imul(seed, 4) + j) >>> 0)) >>> 0) & low)) >>> 0; l = was; }
    x = ((l << h) | r) >>> 0;
    if (x < n) return x;
  }
  return x % n;
}

const fine = (x) => Math.round(x * 64) / 64;

// points: what is known of them ({ x, y, … } or null for nobody), only asked for when the order needs it.
export function sortRows(n, { order, seed = 1, px = 50, py = 50, name = '', flip = false }, points = [], view = [1, 1]) {
  const mid = (n - 1) / 2, cx = px * 0.01 * view[0], cy = py * 0.01 * view[1], s = Math.max(0, Math.floor(seed + 0.5));
  const at = {
    forward: (i) => i, backward: (i) => -i, centre: (i) => Math.abs(i - mid), edges: (i) => -Math.abs(i - mid), random: (i) => shuffled(i, n, s),
    'left to right': (i) => fine(points[i].x), 'top to bottom': (i) => fine(points[i].y), 'from a place': (i) => fine(Math.hypot(points[i].x - cx, points[i].y - cy)), 'by name': (i) => points[i][name],
  }[order];
  const known = points.length || order === 'by name' || order === 'from a place' || order === 'left to right' || order === 'top to bottom';
  const key = Array.from({ length: n }, (_, i) => { const v = known && !points[i] ? Infinity : at(i); return Number.isFinite(v) ? (flip ? -v : v) : Infinity; }); // (who is not known comes last)
  return Array.from({ length: n }, (_, i) => i).sort((a, b) => (key[a] === key[b] ? a - b : key[a] < key[b] ? -1 : 1));
}

// A place along a Hilbert curve: points that are close on it are close on the canvas.
function along(x, y) {
  let d = 0;
  for (let s = 32768; s > 0; s = Math.floor(s / 2)) {
    const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (!ry) { if (rx) { x = 65535 - x; y = 65535 - y; } [x, y] = [y, x]; }
  }
  return d;
}

const CAREFUL = 2000; // up to so many points every pair is looked at
// The nearest free place for each: first everyone takes what is nearest, and then two change places (or one takes a free
// one) as long as that makes the ways shorter. The squares count, so no way becomes very long and few of them cross.
function nearest(who, places) {
  const n = who.length, m = places.length, goes = new Int32Array(n).fill(-1);
  if (n > CAREFUL || m > CAREFUL) { // many: both along the same curve, and then one by one
    const all = [...who, ...places], lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
    for (const q of all) { lo[0] = Math.min(lo[0], q.x); lo[1] = Math.min(lo[1], q.y); hi[0] = Math.max(hi[0], q.x); hi[1] = Math.max(hi[1], q.y); }
    const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], 1e-6), on = (l) => { const d = l.map((q) => along(Math.round((q.x - lo[0]) / size * 65535), Math.round((q.y - lo[1]) / size * 65535))); return l.map((_, i) => i).sort((a, b) => d[a] - d[b] || a - b); };
    const a = on(who), b = on(places), many = Math.min(n, m);
    for (let k = 0; k < many; k++) goes[a[Math.floor(k * n / many)]] = b[Math.floor(k * m / many)];
    return goes;
  }
  const far = (i, j) => (j < 0 ? 0 : (who[i].x - places[j].x) ** 2 + (who[i].y - places[j].y) ** 2 + ((who[i].z || 0) - (places[j].z || 0)) ** 2);
  const taken = new Uint8Array(m);
  for (let i = 0; i < Math.min(n, m); i++) {
    let best = -1, d = Infinity;
    for (let j = 0; j < m; j++) if (!taken[j]) { const e = far(i, j); if (e < d) { d = e; best = j; } }
    goes[i] = best; taken[best] = 1;
  }
  for (let round = 0, better = true; better && round < 24; round++) {
    better = false;
    for (let i = 0; i < n; i++) {
      for (let k = i + 1; k < n; k++) {
        const a = goes[i], b = goes[k];
        if (a !== b && far(i, b) + far(k, a) < far(i, a) + far(k, b) - 1e-6) { goes[i] = b; goes[k] = a; better = true; }
      }
      if (m > n) for (let j = 0; j < m; j++) if (!taken[j] && far(i, j) < far(i, goes[i]) - 1e-6) { taken[goes[i]] = 0; goes[i] = j; taken[j] = 1; better = true; }
    }
  }
  return goes;
}

// who, places: the points as they are known, or only as many empty places in a list when that is enough ("row").
export function matchRows(who, places, { by, name = '', more = 'stay away' }) {
  const goes = new Array(who.length).fill(-1), share = more === 'share a place', every = more === 'use every place';
  if (!places.length) return goes;
  if (by === 'row') { const l = goes.map((_, i) => (i < places.length ? i : share ? i % places.length : -1)); for (let j = l.length; every && j < places.length; j++) l.push(j); return l; }
  let left = [...who.keys()].filter((i) => who[i]);
  const all = [...places.keys()].filter((j) => places[j]);
  for (let round = 0; left.length && (!round || share); round++) {
    const was = left.length;
    if (by === 'nearest') { const got = nearest(left.map((i) => who[i]), all.map((j) => places[j])); left.forEach((i, k) => { if (got[k] >= 0) goes[i] = all[got[k]]; }); }
    else {
      const sign = by === 'same letter' ? (q) => q.text : (q) => (Number.isFinite(q[name]) ? Math.round(q[name] * 1000) : undefined), open = new Map();
      for (const j of all) { const s = sign(places[j]); if (s !== undefined) (open.get(s) || open.set(s, []).get(s)).push(j); }
      const next = new Map();
      for (const i of left) { const s = sign(who[i]), l = open.get(s), k = next.get(s) || 0; if (l && k < l.length) { goes[i] = l[k]; next.set(s, k + 1); } }
    }
    left = left.filter((i) => goes[i] < 0);
    if (left.length === was) break;
  }
  if (every) {
    const taken = new Set(goes), open = places.map((_, j) => j).filter((j) => !taken.has(j));
    goes.forEach((j, i) => { if (j < 0 && open.length) goes[i] = open.shift(); });
    goes.push(...open);
  }
  return goes;
}

// The places of a Point Pattern or a Point Pattern 3D in CSS pixels: the same sums as in its kernel (nodes.js).
export function patternPlaces(kind, pattern, get, n, view) {
  const [w, h] = view, mx = get('x') * 0.01 * w, my = get('y') * 0.01 * h, bx = get('width') * 0.01 * h, by = get('height') * 0.01 * h, bz = kind === 'pattern3d' ? get('depth') * 0.01 * h : 0;
  const whole = (k) => Math.max(Math.floor(get(k) + 0.5), 1), part = (a, m) => (m > 1.5 ? a / (m - 1) : 0.5), s = Math.max(0, Math.floor((get('seed') ?? 0) + 0.5)), TAU = 6.2831853, GOLD = 2.3999632;
  const at = {
    pattern: {
      grid: (k) => { const c = whole('columns'); return [(part(k % c, c) - 0.5) * bx, (part(Math.floor(k / c), whole('rows')) - 0.5) * by]; },
      hex: (k) => { const c = whole('columns'), cy = Math.floor(k / c); return [((k % c + (cy % 2) * 0.5 + 0.25) / c - 0.5) * bx, (part(cy, whole('rows')) - 0.5) * by]; },
      line: (k) => [(part(k, n) - 0.5) * bx, 0],
      circle: (k) => [Math.sin(k / n * TAU) * bx / 2, -Math.cos(k / n * TAU) * by / 2],
      rings: (k) => { if (!k) return [0, 0]; const e = whole('each'); let r = 1; while (e * r * (r + 1) / 2 <= k - 1) r++; const a = (k - 1 - e * r * (r - 1) / 2) / (e * r) * TAU, f = r / whole('rings') / 2; return [Math.sin(a) * bx * f, -Math.cos(a) * by * f]; },
      spiral: (k) => { const u = (k + 0.5) / n, a = u * get('turns') * TAU; return [Math.sin(a) * bx / 2 * u, -Math.cos(a) * by / 2 * u]; },
      disc: (k) => { const r = Math.sqrt((k + 0.5) / n) / 2; return [Math.cos(k * GOLD) * bx * r, Math.sin(k * GOLD) * by * r]; },
      random: (k) => [(rnd(k, s, 21) - 0.5) * bx, (rnd(k, s, 22) - 0.5) * by],
    },
    pattern3d: {
      sphere: (k) => { const up = 1 - 2 * (k + 0.5) / n, r = Math.sqrt(Math.max(1 - up * up, 0)) / 2; return [Math.cos(k * GOLD) * r * bx, up * by / 2, Math.sin(k * GOLD) * r * bx]; },
      grid: (k) => { const c = whole('columns'), r = whole('rows'), l = whole('layers'), cz = Math.floor(k / (c * r)), rest = k - cz * c * r; return [(part(rest % c, c) - 0.5) * bx, (part(Math.floor(rest / c), r) - 0.5) * by, (part(cz, l) - 0.5) * bz]; },
      helix: (k) => { const u = (k + 0.5) / n, a = u * get('turns') * TAU; return [Math.cos(a) * bx / 2, (u - 0.5) * by, Math.sin(a) * bx / 2]; },
      random: (k) => [(rnd(k, s, 21) - 0.5) * bx, (rnd(k, s, 22) - 0.5) * by, (rnd(k, s, 23) - 0.5) * bz],
      // (as the kernel of pattern3d "cylinder" in nodes/points.js: a grid rolled up, wound "wind" times)
      cylinder: (k) => {
        const c = whole('columns'), r = whole('rows'), w = Math.max(get('wind') ?? 1, 1), cy = Math.floor(k / c), along = part(k - cy * c, c), across = part(cy, r);
        const a = along * w * TAU, rise = w * Math.min(w - 1, 1), band = by / (1 + rise);
        return [Math.sin(a) * bx / 2, (across - 0.5) * band - (along - 0.5) * band * rise, Math.cos(a) * bx / 2];
      },
      ball: (k) => { const up = 1 - 2 * rnd(k, s, 21), r = Math.sqrt(Math.max(1 - up * up, 0)), a = rnd(k, s, 22) * TAU, d = Math.cbrt(rnd(k, s, 23)) / 2; return [Math.cos(a) * r * bx * d, up * by * d, Math.sin(a) * r * bz * d]; },
    },
  }[kind][pattern];
  return Array.from({ length: n }, (_, k) => { const [x, y, z = 0] = at(k); return { x: mx + x, y: my + y, z }; });
}

// As texels: { rows, data }. back: how many rows came in.
export function orderTable(goes, back) {
  const rows = Math.ceil(Math.max(goes.length, back, 1) / ORDER_W), data = new Float32Array(rows * ORDER_W * 4);
  goes.forEach((from, i) => { if (from >= 0) { data[i * 4] = from + 1; if (!data[from * 4 + 1]) data[from * 4 + 1] = i + 1; } });
  return { rows, data };
}

// list: "orders" of a graph (compile.js), routes: its Grid Routes, which only ask where their points are.
// view: the size of the canvas, when it is another than that of the page (instances.js).
// measured: Text -> its letters, turn(): a number that changes with them.
// Every table is worked out again only when its points or its sliders changed.
export function createOrders(list, { backend, opt, measured, turn, curves, routes = [], view = () => [pane.w, pane.h], tracked = () => null }) {
  const done = new Map(), wrong = new Map(), by = new Map(list.map((o) => [o.id, o]));
  // What is known of some points: { v, list }, v another text whenever they changed.
  function points(from, n) {
    if (!from) return { v: '', list: [] };
    if (from.text) return { v: `t${turn()}`, list: measured.get(from.text)?.list || [], size: measured.get(from.text)?.size };
    if (from.table) return curves?.table(from.table, from.foot) || { v: '', list: [] };
    if (from.track) return tracked(from.track) || { v: '', list: [] }; // what a Blob Tracker or a Point Tracker holds (core/pixeltrackers.js)
    if (from.layout) { // the middle of every block, or of the one it is about (layout.js)
      const at = from.pick < 0 ? Array.from({ length: n }, (_, i) => i) : [from.pick], b = at.map((i) => ['x', 'y', 'w', 'h'].map((k) => opt[`${from.layout}_b${i}${k}`] || 0));
      return { v: `l${b}`, list: b.map(([x, y, w, h]) => ({ x: x + w / 2, y: y + h / 2, z: 0, width: w, height: h })) };
    }
    if (from.curves) return curves?.stillPoints(from.curves) || { v: '', list: [] };
    if (from.order) { const o = by.get(from.order), r = work(o), src = points(o.from, o.count(opt)); return { v: `${r.at}|${src.v}`, size: src.size, get list() { return r.goes.map((i) => (i < 0 ? null : src.list[i])); } }; }
    const get = (k) => opt[`${from.pattern}_${k}`], v = `${n} ${view()} ${from.sliders.map(get)}`;
    return { v, get list() { return patternPlaces(from.kind, from.shape, get, n, view()); } };
  }
  function work(o) {
    const n = o.count(opt), m = o.match ? o.many(opt) : n, a = o.knows ? points(o.from, n) : { v: '', list: [] }, b = o.knows && o.match ? points(o.who, m) : { v: '', list: [] };
    const rules = { ...o.rules, ...Object.fromEntries(o.sliders.map((k) => [k, opt[`${o.id}_${k}`]])) }, at = `${n} ${m} ${o.knows ? view() : ''} ${o.sliders.map((k) => rules[k])} ${a.v} ${b.v}`;
    const was = done.get(o.id);
    if (was?.at === at) return was;
    let goes;
    if (Math.max(n, m) > ORDER_MOST) { wrong.set(o.id, `works on ${ORDER_MOST} points at most, and these are ${Math.max(n, m)}`); goes = Array.from({ length: Math.min(m, ORDER_MOST) }, (_, i) => (i < n ? i : -1)); }
    else {
      wrong.delete(o.id);
      const full = (l, many) => (o.knows ? Array.from({ length: many }, (_, i) => l[i] || null) : Array.from({ length: many }, () => ({})));
      goes = o.match ? matchRows(full(b.list, m), full(a.list, n), rules) : sortRows(n, { ...rules, flip: rules.flip === 'on' }, o.knows ? full(a.list, n) : [], view());
      const none = o.match && o.rules.by !== 'row' ? goes.filter((j) => j < 0).length : 0;
      if (none && none === goes.length && n && m) wrong.set(o.id, 'nobody found a place: there is nothing the same on both sides');
    }
    const got = { at, goes, back: Math.min(n, ORDER_MOST), sent: '' };
    done.set(o.id, got);
    return got;
  }
  return {
    wrong,
    // The points wired into an input of a Grid Route.
    known(id, name) { const end = routes.find((r) => r.id === id)?.ends[name]; return end ? points(end.from, end.count(opt)) : null; },
    send() {
      const on = `${backend.allocW} ${backend.allocH}`; // (a grid that was made again is empty)
      for (const o of list) {
        const r = work(o);
        if (r.sent === on) continue;
        const { rows, data } = orderTable(r.goes, r.back);
        backend.writeRows(o.grid, rows, data);
        r.sent = on;
      }
    },
    forget() { for (const r of done.values()) r.sent = ''; },
  };
}
