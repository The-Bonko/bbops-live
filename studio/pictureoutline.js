// bbops live studio — a picture becomes parts of a Model: its outline swells into a soft body (a Shape 3D on
// "outline", runtime/src/graph/outline.js), and its colour regions into parts of their own colour on the front of it.
//
// Plain sums without a page, so tools/pictureoutline.mjs tests them in Node: the studio gives the pixels of a dropped
// picture (studio/modelspace.js), the agent those of a PNG file (tools/agent.mjs "picture").
//
// 1. Cut out. A picture with see-through pixels is cut by its alpha. Otherwise the colour of its border is the
//    background: what has about that colour and reaches the border through it is taken away (so the white of an eye
//    inside a drawing on white stays). "threshold" is how far a colour may be from the background, or how see-through
//    a pixel may be, and still count as background.
// 2. The body. The largest piece that is left, its gaps closed and its holes filled, softened by "smooth", traced
//    (marching squares) and thinned to a closed path: the outline of one Shape 3D that swells as a drawn outline does.
// 3. Colour regions. The colours inside the body in at most "parts" groups (k-means over a histogram, from the most
//    common colour on); the group that covers most is the colour of the body, each other piece of one colour large
//    enough to hold a ball becomes a part of its own, flatter, sunk half into the front of the body where it lies.

import { fewer, smoothPath, facing } from './modeloutline.js';
import { turned, plus } from './view3d.js';

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
export const PICTURE_SIDE = 160; // the long side the picture is worked on at, in pixels
export const PICTURE_KNOBS = {
  threshold: { v: 0.25, min: 0.02, max: 0.9, step: 0.01, word: 'Cut', help: 'how far a colour may be from the background (or how see-through a pixel may be) and still be cut away' },
  smooth: { v: 2, min: 0, max: 8, step: 0.5, word: 'Smooth', help: 'how soft the outline is, in pixels of the picture at 160 across: higher loses the small bumps' },
  swell: { v: 1, min: 0.2, max: 2, step: 0.05, word: 'Swell', help: 'how far the body swells towards you: 1 is about as thick as it is wide where it is widest' },
  parts: { v: 6, min: 1, max: 10, step: 1, word: 'Parts', help: 'at most this many parts: the body and the largest colour regions on it (1: the body alone)' },
};
const knobs = (o) => Object.fromEntries(Object.entries(PICTURE_KNOBS).map(([k, d]) => [k, Math.min(d.max, Math.max(d.min, Number.isFinite(+o?.[k]) ? +o[k] : d.v))]));

// The picture at PICTURE_SIDE on its long side (the mean of the pixels that fall in each), colours 0 to 1 by alpha.
// img: { w, h, px } with px RGBA 0-255 (ImageData or tools/pictures.mjs readPng).
export function smallOf(img, side = PICTURE_SIDE) {
  const k = Math.max(1, Math.max(img.w, img.h) / side), w = Math.max(1, Math.round(img.w / k)), h = Math.max(1, Math.round(img.h / k));
  const rgb = new Float32Array(w * h * 3), a = new Float32Array(w * h), n = new Float32Array(w * h);
  for (let y = 0; y < img.h; y++) {
    const j = Math.min(h - 1, Math.floor((y * h) / img.h));
    for (let x = 0; x < img.w; x++) {
      const i = Math.min(w - 1, Math.floor((x * w) / img.w)), s = (y * img.w + x) * 4, t = j * w + i, al = img.px[s + 3] / 255;
      rgb[t * 3] += (img.px[s] / 255) * al; rgb[t * 3 + 1] += (img.px[s + 1] / 255) * al; rgb[t * 3 + 2] += (img.px[s + 2] / 255) * al;
      a[t] += al; n[t] += 1;
    }
  }
  for (let t = 0; t < w * h; t++) { const l = a[t] || 1; rgb[t * 3] /= l; rgb[t * 3 + 1] /= l; rgb[t * 3 + 2] /= l; a[t] /= n[t] || 1; }
  return { w, h, rgb, a };
}

const dist = (c, t, b) => Math.hypot(c[t * 3] - b[0], c[t * 3 + 1] - b[1], c[t * 3 + 2] - b[2]) / Math.sqrt(3);

// 1. What is left of the picture once the background is cut away: a mask (1 kept), and how it was cut.
export function cutOut(s, threshold = PICTURE_KNOBS.threshold.v) {
  const { w, h, rgb, a } = s, mask = new Uint8Array(w * h);
  let clear = 0;
  for (let t = 0; t < w * h; t++) if (a[t] < 0.98) clear++;
  if (clear > w * h * 0.01) {
    for (let t = 0; t < w * h; t++) mask[t] = a[t] > threshold ? 1 : 0;
    return { mask, how: 'alpha' };
  }
  // the background: the middle of the colours of the border, channel by channel
  const edge = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  const bg = [0, 1, 2].map((c) => { const v = edge.map((t) => rgb[t * 3 + c]).sort((p, q) => p - q); return v[v.length >> 1]; });
  // what has the colour of it and reaches the border through it
  const gone = new Uint8Array(w * h), stack = [];
  for (const t of edge) if (!gone[t] && dist(rgb, t, bg) <= threshold) { gone[t] = 1; stack.push(t); }
  while (stack.length) {
    const t = stack.pop(), x = t % w, y = (t / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy, u = Y * w + X;
      if (X < 0 || Y < 0 || X >= w || Y >= h || gone[u] || dist(rgb, u, bg) > threshold) continue;
      gone[u] = 1; stack.push(u);
    }
  }
  for (let t = 0; t < w * h; t++) mask[t] = gone[t] ? 0 : 1;
  return { mask, how: 'key', bg };
}

// The pieces of a mask (4 neighbours): a label per pixel (0: none) and the size of each, largest first as 1, 2, ….
export function pieces(mask, w, h) {
  const lab = new Int32Array(w * h), sizes = [];
  let n = 0;
  for (let t0 = 0; t0 < w * h; t0++) {
    if (!mask[t0] || lab[t0]) continue;
    n++; let size = 0; const stack = [t0]; lab[t0] = n;
    while (stack.length) {
      const t = stack.pop(), x = t % w, y = (t / w) | 0; size++;
      if (x > 0 && mask[t - 1] && !lab[t - 1]) { lab[t - 1] = n; stack.push(t - 1); }
      if (x < w - 1 && mask[t + 1] && !lab[t + 1]) { lab[t + 1] = n; stack.push(t + 1); }
      if (y > 0 && mask[t - w] && !lab[t - w]) { lab[t - w] = n; stack.push(t - w); }
      if (y < h - 1 && mask[t + w] && !lab[t + w]) { lab[t + w] = n; stack.push(t + w); }
    }
    sizes.push({ n, size });
  }
  sizes.sort((p, q) => q.size - p.size || p.n - q.n);
  const order = new Int32Array(n + 1);
  sizes.forEach((p, i) => { order[p.n] = i + 1; });
  for (let t = 0; t < w * h; t++) lab[t] = order[lab[t]];
  return { lab, sizes: sizes.map((p) => p.size) };
}

// Grow (or with r < 0 shrink) a mask by a square of r pixels each way.
function grow(mask, w, h, r) {
  if (!r) return mask;
  const on = r > 0 ? 1 : 0, R = Math.abs(r), tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 1 - on;
    for (let d = -R; d <= R && v !== on; d++) { const X = x + d; if (X >= 0 && X < w ? mask[y * w + X] === on : on === 0) v = on; }
    tmp[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 1 - on;
    for (let d = -R; d <= R && v !== on; d++) { const Y = y + d; if (Y >= 0 && Y < h ? tmp[Y * w + x] === on : on === 0) v = on; }
    out[y * w + x] = v;
  }
  return out;
}
// The mask with every hole filled: all that the outside cannot reach.
function filled(mask, w, h) {
  const out = new Uint8Array(w * h).fill(1), stack = [];
  const go = (t) => { if (out[t] && !mask[t]) { out[t] = 0; stack.push(t); } };
  for (let x = 0; x < w; x++) { go(x); go((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { go(y * w); go(y * w + w - 1); }
  while (stack.length) { const t = stack.pop(), x = t % w, y = (t / w) | 0; if (x > 0) go(t - 1); if (x < w - 1) go(t + 1); if (y > 0) go(t - w); if (y < h - 1) go(t + w); }
  return out;
}
// A mask as a field 0 to 1, softened by a blur of r pixels (three box blurs), with a border of 0 around it of "pad".
function fieldOf(mask, w, h, r, pad) {
  const W = w + 2 * pad, H = h + 2 * pad;
  let f = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[(y + pad) * W + x + pad] = mask[y * w + x];
  const R = Math.round(r / Math.sqrt(3) * 1.2);
  for (let pass = 0; pass < (R > 0 ? 3 : 0); pass++) {
    const t = new Float32Array(W * H), u = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let d = -R; d <= R; d++) s += f[y * W + Math.min(W - 1, Math.max(0, x + d))]; t[y * W + x] = s / (2 * R + 1); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let d = -R; d <= R; d++) s += t[Math.min(H - 1, Math.max(0, y + d)) * W + x]; u[y * W + x] = s / (2 * R + 1); }
    f = u;
  }
  return { f, W, H };
}

// The closed lines where a field crosses 0.5 (marching squares), as rings of [x, y] in pixels of the field, each with
// its area (positive: the inside on its left as y runs down, so an outer ring and a hole turn opposite ways).
export function tracedLoops(f, W, H, level = 0.5) {
  const key = (x, y, side) => `${x},${y},${side}`, next = new Map();
  const at = (x, y) => f[y * W + x];
  const cross = (x, y, side) => {
    // side 0: the top edge of the cell (x,y)-(x+1,y), side 1: its left edge (x,y)-(x,y+1)
    const a = at(x, y), b = side ? at(x, y + 1) : at(x + 1, y), t = (level - a) / (b - a || 1e-9);
    return side ? [x, y + t] : [x + t, y];
  };
  const place = new Map();
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const tl = at(x, y) > level, tr = at(x + 1, y) > level, br = at(x + 1, y + 1) > level, bl = at(x, y + 1) > level;
    const code = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
    if (code === 0 || code === 15) continue;
    const T = key(x, y, 0), B = key(x, y + 1, 0), L = key(x, y, 1), R = key(x + 1, y, 1);
    place.set(T, () => cross(x, y, 0)); place.set(B, () => cross(x, y + 1, 0)); place.set(L, () => cross(x, y, 1)); place.set(R, () => cross(x + 1, y, 1));
    // the segments with the inside on the left (y down), one or two per cell
    const segs = {
      1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[R, T]], 6: [[B, T]], 7: [[L, T]], 8: [[T, L]], 9: [[T, B]], 11: [[T, R]], 12: [[R, L]], 13: [[R, B]], 14: [[B, L]],
      5: [[L, T], [R, B]], 10: [[T, R], [B, L]],
    }[code];
    for (const [p, q] of segs) next.set(p, q);
  }
  const loops = [], seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const ring = []; let k = start;
    while (k && !seen.has(k)) { seen.add(k); ring.push(place.get(k)()); k = next.get(k); }
    if (k !== start || ring.length < 3) continue;
    let area = 0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
    loops.push({ ring, area: area / 2 });
  }
  return loops;
}

// The rings of one mask, ready to be an outline: softened by "smooth", the largest outer ring and the holes in it that
// are not tiny, thinned. In pixels of the picture (0 to w, 0 to h). Null when nothing is left.
function ringsOfMask(mask, w, h, smooth, { holes = true } = {}) {
  const pad = Math.ceil(smooth * 2) + 2, { f, W, H } = fieldOf(mask, w, h, smooth, pad), loops = tracedLoops(f, W, H);
  if (!loops.length) return null;
  const sign = Math.sign(loops.reduce((s, l) => (Math.abs(l.area) > Math.abs(s) ? l.area : s), 0)) || 1;
  const outer = loops.filter((l) => Math.sign(l.area) === sign).sort((p, q) => Math.abs(q.area) - Math.abs(p.area))[0];
  if (!outer || Math.abs(outer.area) < 4) return null;
  const inside = (r, x, y) => { let s = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) s = !s; return s; };
  const inner = holes ? loops.filter((l) => Math.sign(l.area) !== sign && Math.abs(l.area) > Math.abs(outer.area) * 0.02 && inside(outer.ring, ...l.ring[0])) : [];
  const off = (r) => r.map(([x, y]) => [x - pad, y - pad]);
  return { outer: off(outer.ring), holes: inner.map((l) => off(l.ring)), area: Math.abs(outer.area) };
}

// The params of a Shape 3D on "outline" for rings in pixels of the picture, s: units (% of the canvas height) a pixel,
// mid: the middle of the picture in pixels, wh: width / height of the canvas. Facing the view (turn 0), its middle at z.
function shapeOf(rings, s, mid, wh, { swell, z = 0 }) {
  const all = [rings.outer, ...rings.holes].flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)], side = Math.max(hi[0] - lo[0], hi[1] - lo[1]);
  if (Math.min(hi[0] - lo[0], hi[1] - lo[1]) < 1) return null;
  const box = side * 1.1, c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
  const pct = (r) => r.map(([x, y]) => [50 + ((x - c[0]) / box) * 100, 50 + ((y - c[1]) / box) * 100]);
  const paths = [rings.outer, ...rings.holes].map((r) => smoothPath(fewer(pct(r), 0.6))).filter(Boolean);
  if (!paths.length) return null;
  const size = box * s;
  return { shape: 'outline', outline: paths.join(' '), width: r2(size), height: r2(size), depth: r2(size * swell), x: r2(50 + ((c[0] - mid[0]) * s) / wh), y: r2(50 + (c[1] - mid[1]) * s), z: r2(z), turn: 0, tilt: 0, roll: 0 };
}

// How far the front of a swollen mask stands out of its middle, in pixels: the solid of an outline is about the balls
// along its middle line together (outline.js), each as large as it is far from the edge; a ball of radius r around q
// stands sqrt(r² - |p - q|²) high at p. The distances by two passes over the pixels (8 neighbours), every pixel a ball
// (one off the middle line lies inside one on it, so the highest is the same).
function heightsOf(mask, w, h) {
  const d = new Float32Array(w * h), D = 1.4142;
  for (let t = 0; t < w * h; t++) d[t] = mask[t] ? 1e9 : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = y * w + x; if (d[t]) d[t] = Math.min(d[t], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + D, at(x + 1, y - 1) + D); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const t = y * w + x; if (d[t]) d[t] = Math.min(d[t], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + D, at(x - 1, y + 1) + D); }
  const balls = [];
  let top = 0;
  for (let t = 0; t < w * h; t++) if (d[t]) { balls.push([t % w + 0.5, ((t / w) | 0) + 0.5, d[t]]); top = Math.max(top, d[t]); }
  return { top, at(x, y) { let best = 0; for (const [bx, by, r] of balls) { const v = r * r - (x - bx) ** 2 - (y - by) ** 2; if (v > best) best = v; } return Math.sqrt(best); } };
}

// 3. The colours inside the mask in at most k groups: k-means over a histogram of 16 steps a channel, begun at the
// most common colour and then each time the colour furthest from those chosen. Groups nearer than "apart" are one.
export function coloursOf(s, mask, k, apart = 0.12) {
  const { w, h, rgb } = s, bins = new Map();
  for (let t = 0; t < w * h; t++) {
    if (!mask[t]) continue;
    const q = (Math.min(15, (rgb[t * 3] * 16) | 0) << 8) | (Math.min(15, (rgb[t * 3 + 1] * 16) | 0) << 4) | Math.min(15, (rgb[t * 3 + 2] * 16) | 0);
    const b = bins.get(q) || bins.set(q, { c: [0, 0, 0], n: 0 }).get(q);
    b.c[0] += rgb[t * 3]; b.c[1] += rgb[t * 3 + 1]; b.c[2] += rgb[t * 3 + 2]; b.n++;
  }
  const list = [...bins.entries()].sort((p, q) => p[0] - q[0]).map(([, b]) => ({ c: b.c.map((v) => v / b.n), n: b.n }));
  if (!list.length) return [];
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / Math.sqrt(3);
  const centres = [list.reduce((p, q) => (q.n > p.n ? q : p)).c.slice()];
  while (centres.length < k) {
    let far = null, fd = apart;
    for (const b of list) { const m = Math.min(...centres.map((c) => d(c, b.c))); if (m > fd && b.n > 1) { fd = m; far = b; } }
    if (!far) break;
    centres.push(far.c.slice());
  }
  for (let it = 0; it < 12; it++) {
    const sum = centres.map(() => ({ c: [0, 0, 0], n: 0 }));
    for (const b of list) {
      let best = 0; for (let i = 1; i < centres.length; i++) if (d(centres[i], b.c) < d(centres[best], b.c)) best = i;
      sum[best].c[0] += b.c[0] * b.n; sum[best].c[1] += b.c[1] * b.n; sum[best].c[2] += b.c[2] * b.n; sum[best].n += b.n;
    }
    sum.forEach((x, i) => { if (x.n) centres[i] = x.c.map((v) => v / x.n); });
  }
  // (two that ended near each other are one)
  const out = [];
  for (const c of centres) if (!out.some((o) => d(o, c) < apart)) out.push(c);
  return out;
}

// A picture as the parts of a Model. img: { w, h, px } RGBA 0-255; o: the knobs (PICTURE_KNOBS), wh the width / height
// of the canvas, size how tall the picture stands, in % of the canvas height. Gives { how, body, parts: [params of a
// Shape 3D, the first the body], colours } or { how, empty: true } when nothing was left after the cut.
// on: { O, N } to stand on a surface (dropped on a part, modelspace.js): the body with its middle at the place O (in the
// space of the level: x in % of the height from the middle, as modeloutline.js), sunk a third of its thickness into it,
// every part turned with it so it swells out along N. Without: in the middle, facing the view.
export function pictureParts(img, o = {}, { wh = 16 / 9, size = 60, on = null } = {}) {
  const k = knobs(o), s0 = smallOf(img), { w, h } = s0, cut = cutOut(s0, k.threshold);
  // the body: the largest piece, its gaps closed and its holes filled
  const R = Math.max(1, Math.round(k.smooth));
  const closed = filled(grow(grow(cut.mask, w, h, R), w, h, -R), w, h), { lab, sizes } = pieces(closed, w, h);
  if (!sizes.length || sizes[0] < 12) return { how: cut.how, empty: true, parts: [] };
  const body = new Uint8Array(w * h);
  for (let t = 0; t < w * h; t++) body[t] = lab[t] === 1 ? 1 : 0;
  const rings = ringsOfMask(body, w, h, k.smooth, { holes: false });
  if (!rings) return { how: cut.how, empty: true, parts: [] };
  const scale = size / Math.max(w, h), mid = [w / 2, h / 2];
  const bodyParams = shapeOf(rings, scale, mid, wh, { swell: k.swell });
  if (!bodyParams) return { how: cut.how, empty: true, parts: [] };
  // the colours of what the cut kept of the body
  const kept = new Uint8Array(w * h);
  for (let t = 0; t < w * h; t++) kept[t] = body[t] && cut.mask[t] ? 1 : 0;
  const colours = coloursOf(s0, kept, Math.max(1, k.parts));
  const near = (t) => { let best = 0, bd = Infinity; colours.forEach((c, i) => { const v = dist(s0.rgb, t, c); if (v < bd) { bd = v; best = i; } }); return best; };
  const group = new Int8Array(w * h).fill(-1), count = colours.map(() => 0);
  for (let t = 0; t < w * h; t++) if (kept[t]) { group[t] = near(t); count[group[t]]++; }
  const main = count.indexOf(Math.max(...count));
  const parts = [{ ...bodyParams, colour: colours[main]?.map(r3) ?? [0.8, 0.8, 0.8] }];
  if (k.parts > 1 && colours.length > 1) {
    // (a swollen outline is as thick at a place as its widest ball there, over half the box: depth / 2 at 1)
    const bodyH = heightsOf(body, w, h), bodyHalf = (bodyParams.width / scale) / 2;
    const area = sizes[0], found = [];
    colours.forEach((c, g) => {
      if (g === main) return;
      const m = new Uint8Array(w * h);
      for (let t = 0; t < w * h; t++) m[t] = group[t] === g ? 1 : 0;
      const p = pieces(m, w, h);
      p.sizes.forEach((size1, i) => {
        if (size1 < Math.max(6, area * 0.01)) return;
        const one = new Uint8Array(w * h);
        for (let t = 0; t < w * h; t++) one[t] = p.lab[t] === i + 1 ? 1 : 0;
        // (a line, thinner than a ball of a pixel and a half, holds no part)
        if (!grow(one, w, h, -1).some((v) => v)) return;
        found.push({ one, size: size1, colour: c });
      });
    });
    found.sort((p, q) => q.size - p.size);
    for (const f of found.slice(0, k.parts - 1)) {
      const r = ringsOfMask(f.one, w, h, Math.min(k.smooth, 1.5));
      if (!r) continue;
      const params = shapeOf(r, scale, mid, wh, { swell: k.swell * 0.5 });
      if (!params) continue;
      // sunk half into the front of the body where it lies: there the body stands out by its ball, as a part of half
      // its box (outline.js: a ball as wide as half the box reaches half the depth), and the part by its own widest ball
      const cx = (params.x - 50) * wh / scale + mid[0], cy = (params.y - 50) / scale + mid[1];
      const out = Math.min(1, bodyH.at(cx, cy) / bodyHalf) * (bodyParams.depth / 2);
      const own = Math.min(1, heightsOf(f.one, w, h).top / ((params.width / scale) / 2)) * (params.depth / 2);
      parts.push({ ...params, z: r2(out - own * 0.5), colour: f.colour.map(r3) });
    }
  }
  if (on) placeOn(parts, on, wh, heightsOf(body, w, h).top / ((bodyParams.width / scale) / 2) * (bodyParams.depth / 2));
  return { how: cut.how, body: parts[0], parts, colours: colours.length, size: [w, h] };
}

// The parts (made facing the view around the middle) moved onto a surface: the body's middle at O less a third of
// its thickness along N, every part at its place across the body turned the same way (facing.js), so the picture lies
// on the surface and swells out of it. thick: how far the front of the body stands out of its middle.
function placeOn(parts, { O, N }, wh, thick) {
  const turn = facing(N), A = turned([1, 0, 0], turn), B = turned([0, 1, 0], turn), Z = turned([0, 0, 1], turn);
  const b = parts[0], bx = (b.x - 50) * wh, by = b.y - 50, base = plus(O, Z, -thick / 3);
  for (const p of parts) {
    const P = plus(plus(plus(base, A, (p.x - 50) * wh - bx), B, p.y - 50 - by), Z, p.z);
    Object.assign(p, { x: r2(50 + P[0] / wh), y: r2(50 + P[1]), z: r2(P[2]), turn: r2(turn.turn), tilt: r2(turn.tilt), roll: 0 });
  }
}

// Pixels of a picture file in a page (a File or Blob of an image): { w, h, px }.
export async function pixelsOf(file) {
  const bmp = await createImageBitmap(file), w = bmp.width, h = bmp.height;
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
  bmp.close?.();
  return { w, h, px: g.getImageData(0, 0, w, h).data };
}
