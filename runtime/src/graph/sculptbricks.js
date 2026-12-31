// bbops live — the bricks of a Sculpt on "cook: bricks" (plan/modelling-step-3-28-dec-2026.md, part 3), worked out on
// the processor: which bricks the strokes reach, in their order, and the tables the kernels read (sculpt.js).
//
// Only the bricks a stroke reaches are stored: 8 x 8 x 8 cells of the box, kept as 9 x 9 x 9 points (a face is kept by
// both bricks beside it, so a look inside a brick never needs another). Elsewhere the Sculpt is the volume that goes in.
// A brick gets a slot the first time a stroke reaches it, in stroke order, so the slots of the strokes before a change
// stay where they were: what the card worked out for them still holds.
//
// The tables go into the dab grid of the node (core/sculpts.js), ROW texels a row, in this order:
//   dabs      two texels a dab, as packDabs writes them: (x, y, z, radius) and (strength, brush, stroke, invert)
//   strokes   a texel a stroke: (first dab, dab after the last, first piece, piece after the last)
//   pieces    four texels a piece of PIECE dabs: (first dab, dab after the last, largest radius, 0), the lowest place
//             of its dabs, the highest; a cell looks only at the pieces whose box (and reach) it is in
//   slots     a texel a slot: (brick x, y, z, the stroke that reached it first); slot 0 holds no brick (the atlas keeps
//             its counter there)
//   work      a texel a brick of the box: (slot or 0, how many bricks away the nearest stored one is, born, 0), for the
//             passes that work strokes out
//   shown     the same, for the clay the volume shows (it is written when that clay is)
// Places are as the dabs have them: x in % of the canvas width, y, z and radii in % of its height.

import { strokesOf, dabsOf, BRUSHES, DAB_ACROSS } from './sculptstrokes.js';

export const BRICK = 8, SPAN = 9, TILE = 27, PIECE = 64, ROW = 1024;
export const MAX_STROKES = 2048, MAX_PIECES = 4096, FAR = 255;
// How far a dab reaches, in its radius: add and carve blend over half a radius past their ball.
export const REACH = 1.5;
export const BRICK_CELLS = ['64', '128', '256', '512'];
export const BRICK_SLOTS = ['1024', '4096', '16384'];

const rowsOf = (k) => Math.max(1, Math.ceil(k / ROW));
// Where each table starts (in rows of the dab grid), and the size of the atlas of slots.
export function brickLayout(most, slots, n) {
  const B = Math.max(1, Math.round(n / BRICK)), all = B * B * B, dabRows = rowsOf(most * 2);
  const strokes = dabRows, pieces = strokes + rowsOf(MAX_STROKES), slot = pieces + rowsOf(MAX_PIECES * 4), work = slot + rowsOf(slots + 1);
  const shown = work + rowsOf(all), rows = shown + rowsOf(all), cols = Math.ceil(Math.sqrt(slots + 1));
  return { most, slots, n: B * BRICK, B, dabRows, strokes, pieces, slot, work, shown, rows, cols, atlas: [cols * TILE, Math.ceil((slots + 1) / cols) * TILE] };
}

// The box in % of the canvas height: its corner, its size, a brick and a cell along each axis. aspect: the canvas width
// over its height; box: the sliders width, height and depth of the Sculpt.
export function boxIn(aspect, [w, h, d], n) {
  const size = [aspect * Math.max(w, 1), Math.max(h, 1), Math.max(d, 1)], lo = [aspect * 50 - size[0] / 2, 50 - size[1] / 2, -size[2] / 2];
  return { lo, size, brick: size.map((v) => (v * BRICK) / n), cell: size.map((v) => v / n) };
}

// The strokes and their dabs as far as the room for dabs goes (L.most) and as far as "played" (0 to 1) lets them: the
// first part of the dabs, in order. A stroke left without dabs at the end goes.
function strokeList(text, L, played) {
  let left = L.most;
  const list = [];
  for (const s of strokesOf(text)) {
    if (left <= 0 || list.length >= MAX_STROKES) break;
    const dabs = dabsOf(s).slice(0, left);
    if (!dabs.length) continue;
    list.push({ s, dabs }); left -= dabs.length;
  }
  let keep = Math.floor((L.most - left) * Math.min(1, Math.max(0, played)) + 0.5);
  for (const t of list) { t.dabs = t.dabs.slice(0, Math.max(0, keep)); keep -= t.dabs.length; }
  while (list.length && !list[list.length - 1].dabs.length) list.pop();
  return list;
}

// Everything the kernels read for these strokes, from nothing. played: how much of the dabs count (0 to 1). The page
// works the plan out from the one before (planBricksOn); this is what that has to come to (tools/sculptplan.mjs).
export function planBricks(text, { layout: L, played = 1, aspect = 1, box = [100, 100, 100] }) {
  const g = boxIn(aspect, box, L.n), B = L.B, list = strokeList(text, L, played);

  const dabs = new Float32Array(L.dabRows * ROW * 4), strokes = new Float32Array(rowsOf(MAX_STROKES) * ROW * 4);
  const pieces = new Float32Array(rowsOf(MAX_PIECES * 4) * ROW * 4), slots = new Float32Array(rowsOf(L.slots + 1) * ROW * 4);
  const owner = new Int32Array(B * B * B), born = new Int32Array(B * B * B);
  const out = [];
  let n = 0, np = 0, used = 1, full = false;
  const reachOf = (r) => REACH * r + 2 * Math.max(...g.cell);
  for (let k = 0; k < list.length; k++) {
    const { s, dabs: ds } = list[k], brush = BRUSHES.indexOf(s.brush);
    if (np + Math.ceil(ds.length / PIECE) > MAX_PIECES) break;
    // the bricks this stroke reaches that are not stored yet
    const fresh = [], seen = new Set();
    for (const [x, y, z, r] of ds) {
      const p = [x * aspect, y, z], R = reachOf(r), a = [0, 1, 2].map((i) => Math.max(0, Math.floor((p[i] - R - g.lo[i]) / g.brick[i]))), b = [0, 1, 2].map((i) => Math.min(B - 1, Math.floor((p[i] + R - g.lo[i]) / g.brick[i])));
      for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let q = a[2]; q <= b[2]; q++) {
        const at = (q * B + j) * B + i;
        if (owner[at] || seen.has(at)) continue;
        const far = Math.hypot(...[i, j, q].map((c, ax) => Math.max(g.lo[ax] + c * g.brick[ax] - p[ax], 0, p[ax] - (g.lo[ax] + (c + 1) * g.brick[ax]))));
        if (far <= R) { fresh.push(at); seen.add(at); }
      }
    }
    if (used + fresh.length > L.slots + 1) { full = true; break; }
    for (const at of fresh) { owner[at] = used; born[at] = k; slots.set([at % B, Math.floor(at / B) % B, Math.floor(at / (B * B)), k], used * 4); used++; }
    const lo = n, plo = np;
    for (let i = 0; i < ds.length; i += PIECE) {
      const part = ds.slice(i, i + PIECE), min = [0, 1, 2].map((ax) => Math.min(...part.map((d) => d[ax]))), max = [0, 1, 2].map((ax) => Math.max(...part.map((d) => d[ax])));
      pieces.set([n + i, n + i + part.length, Math.max(...part.map((d) => d[3])), 0, ...min, 0, ...max, 0], np * 16); np++;
    }
    for (const [x, y, z, r, f] of ds) { dabs.set([x, y, z, r, f, brush, k, s.invert ? 1 : 0], n * 8); n++; }
    strokes.set([lo, n, plo, np], k * 4);
    out.push({ sig: JSON.stringify([s.brush, !!s.invert, ds]), lo, hi: n, plo, phi: np, fresh: fresh.length });
  }
  for (let i = used; i <= L.slots; i++) slots[i * 4 + 3] = 1e6; // (a slot nobody has: born never)
  slots[3] = 1e6;
  // how far the nearest stored brick is: in bricks each way (the larger of the three; a ray outside them is held to that)
  // and as the crow flies, from box to box (distancesOf)
  const { gap, far } = distancesOf(owner, B);
  const index = new Float32Array(rowsOf(B * B * B) * ROW * 4);
  for (let at = 0, i = 0; at < owner.length; at++, i += 4) { const o = owner[at]; index[i] = o; index[i + 1] = gap[at]; index[i + 2] = o ? born[at] : -1; index[i + 3] = o || gap[at] >= FAR ? 0 : far[at]; }
  return { strokes: out, dabs, strokeTable: strokes, pieces, slots, index, count: n, used, full, geometry: `${aspect} ${box.join(' ')} ${L.n} ${L.slots}` };
}

// For every brick of the box: how many bricks away the nearest stored one is, each way (gap: the larger of the three, at
// most FAR), and how far it is as the crow flies, in bricks from box to box (far: 0 beside it; Infinity with none). The
// distance it reads is held to "far", not to the faces of a ring of bricks around it (those were a hair above 0, and
// Volume to Splats laid splats on them: B on bbops.live, 29 Dec).
//
// far is the root of the least sum over the three axes of max(0, |d| - 1)², over all stored bricks, worked out one axis
// after the other (a distance transform; that the least sum of a sum is found that way holds for any distance per axis).
// Along one axis max(0, |d| - 1)² is the square of the distance to the nearest of three places, so each pass is the
// least of three neighbours and then the parabolas of Felzenszwalb and Huttenlocher, in B steps a line. Each root is the
// root of a whole number, and in the 32 bits the kernels read the same as Math.hypot of the three apart, which the plan
// took before when it looked at the stored bricks one by one (1.7 s at 256 cells, 20 to 40 s at 512; now 0.1 s at 512).
export function distancesOf(owner, B) {
  const all = B * B * B, gap = new Uint8Array(all).fill(FAR), wave = [];
  for (let at = 0; at < all; at++) if (owner[at]) { gap[at] = 0; wave.push(at); }
  spread(gap, wave, B);
  const D = new Float64Array(all).fill(Infinity);
  for (let at = 0; at < all; at++) if (owner[at]) D[at] = 0;
  const line = new Float64Array(B), min3 = new Float64Array(B), out = new Float64Array(B), v = new Int32Array(B), z = new Float64Array(B + 1);
  for (const [stride, across] of [[1, [B, B * B]], [B, [1, B * B]], [B * B, [1, B]]]) {
    for (let a = 0; a < B; a++) for (let b = 0; b < B; b++) {
      const o = a * across[0] + b * across[1];
      let any = false;
      for (let t = 0; t < B; t++) { line[t] = D[o + t * stride]; if (line[t] !== Infinity) any = true; }
      if (!any) continue;
      for (let t = 0; t < B; t++) min3[t] = Math.min(line[t], t > 0 ? line[t - 1] : Infinity, t < B - 1 ? line[t + 1] : Infinity);
      parabolas(min3, out, v, z, B);
      for (let t = 0; t < B; t++) D[o + t * stride] = out[t];
    }
  }
  const far = new Float64Array(all);
  for (let at = 0; at < all; at++) far[at] = Math.sqrt(D[at]);
  return { gap, far };
}
// gap from the bricks of "wave" outwards: one brick further each way a round, where that is less than it holds
function spread(gap, wave, B) {
  for (let d = 1; wave.length && d < FAR; d++) {
    const next = [];
    for (const at of wave) {
      const i = at % B, j = Math.floor(at / B) % B, q = Math.floor(at / (B * B));
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const x = i + a, y = j + b, z = q + c;
        if (x < 0 || y < 0 || z < 0 || x >= B || y >= B || z >= B) continue;
        const to = (z * B + y) * B + x;
        if (gap[to] > d) { gap[to] = d; next.push(to); }
      }
    }
    wave = next;
  }
}
// out[t] = the least f[u] + (t - u)² over u (the lower envelope of the parabolas; f holds whole numbers or Infinity)
function parabolas(f, out, v, z, n) {
  let k = -1;
  for (let q = 0; q < n; q++) {
    if (f[q] === Infinity) continue;
    if (k < 0) { k = 0; v[0] = q; z[0] = -Infinity; z[1] = Infinity; continue; }
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } // (z[0] is -Infinity: k stays 0 or more)
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  if (k < 0) { out.fill(Infinity, 0, n); return; }
  for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const d = q - v[j]; out[q] = d * d + f[v[j]]; }
}

// The first stroke that differs between two plans (their length when none does): what the card holds for the strokes
// before it still holds.
export function firstChange(a, b) {
  if (!a || !b || a.geometry !== b.geometry) return 0;
  const n = Math.min(a.strokes.length, b.strokes.length);
  for (let k = 0; k < n; k++) if (a.strokes[k].sig !== b.strokes[k].sig) return k;
  return n;
}

// The same plan, worked out from the one before (core/sculpts.js: every update of a stroke while a hand draws it). What
// stands after all strokes but the last is kept beside a plan ("base"): a new update of the last stroke starts from a copy
// of it, a new stroke first puts the one before it on it. Only a change before that works all of it out again. Every
// table is the one planBricks gives, to the bit (tools/sculptplan.mjs): bricks only ever come, so how far the nearest one
// is only gets less, and what a new stroke brings is the nearer of what was there and what its own bricks give. With
// 512 cells a clay stroke on a laptop spent most of its time working out all strokes again (B, 30 Dec).
export function planBricksOn(prev, text, { layout: L, played = 1, aspect = 1, box = [100, 100, 100] }) {
  const g = boxIn(aspect, box, L.n), B = L.B, geometry = `${aspect} ${box.join(' ')} ${L.n} ${L.slots}`, list = strokeList(text, L, played);
  for (const t of list) t.sig = JSON.stringify([t.s.brush, !!t.s.invert, t.dabs]);

  // the state after the strokes that are the same as before, or nothing
  let base = prev?.base && prev.base.layout === L && prev.geometry === geometry ? prev.base : null;
  if (base) { for (let k = 0; k < base.k; k++) if (base.out[k].sig !== list[k]?.sig) { base = null; break; } }
  if (base) prev.base = null; // (it goes on from here: the plan before cannot start from it again)
  const total = list.length;
  // (from nothing, or many strokes on: the bricks first, then the distances once, as planBricks does)
  const many = !base || (!base.stop && total - 1 - base.k > 4);
  base ||= emptyBase(L);
  while (!base.stop && base.k < total - 1) addStroke(base, list[base.k], g, B, L, aspect, !many);
  if (many) Object.assign(base, distancesOf(base.owner, B));
  const last = cloneBase(base);
  if (!last.stop && last.k < total) addStroke(last, list[last.k], g, B, L, aspect, true);

  const slots = last.slots.slice();
  for (let i = last.used; i <= L.slots; i++) slots[i * 4 + 3] = 1e6; // (a slot nobody has: born never)
  slots[3] = 1e6;
  const index = new Float32Array(rowsOf(B * B * B) * ROW * 4), { owner, born, gap, far } = last;
  for (let at = 0, i = 0; at < owner.length; at++, i += 4) { const o = owner[at]; index[i] = o; index[i + 1] = gap[at]; index[i + 2] = o ? born[at] : -1; index[i + 3] = o || gap[at] >= FAR ? 0 : far[at]; }
  return { strokes: last.out, dabs: last.dabs, strokeTable: last.strokeTable, pieces: last.pieces, slots, index, count: last.n, used: last.used, full: last.full, geometry, base };
}

function emptyBase(L) {
  const all = L.B ** 3;
  return { layout: L, k: 0, stop: false, full: false, n: 0, np: 0, used: 1, out: [],
    owner: new Int32Array(all), born: new Int32Array(all), gap: new Uint8Array(all).fill(FAR), far: new Float64Array(all).fill(Infinity),
    dabs: new Float32Array(L.dabRows * ROW * 4), strokeTable: new Float32Array(rowsOf(MAX_STROKES) * ROW * 4),
    pieces: new Float32Array(rowsOf(MAX_PIECES * 4) * ROW * 4), slots: new Float32Array(rowsOf(L.slots + 1) * ROW * 4) };
}
const cloneBase = (b) => ({ ...b, out: b.out.slice(), owner: b.owner.slice(), born: b.born.slice(), gap: b.gap.slice(), far: b.far.slice(), dabs: b.dabs.slice(), strokeTable: b.strokeTable.slice(), pieces: b.pieces.slice(), slots: b.slots.slice() });

// (from box to box, in bricks, as distancesOf has it: the root of a whole number)
const rootOf = (a, b, c) => { const x = Math.max(0, Math.abs(a) - 1), y = Math.max(0, Math.abs(b) - 1), z = Math.max(0, Math.abs(c) - 1); return Math.sqrt(x * x + y * y + z * z); };

// One stroke more on a state (planBricks does the same in its loop, and then works the distances out for all bricks).
// near: the distances as well, from what they were (else distancesOf works them out after).
function addStroke(S, { s, dabs: ds, sig }, g, B, L, aspect, near) {
  const k = S.k, brush = BRUSHES.indexOf(s.brush), { owner, born, gap, far } = S;
  if (S.np + Math.ceil(ds.length / PIECE) > MAX_PIECES) { S.stop = true; return; }
  const reachOf = (r) => REACH * r + 2 * Math.max(...g.cell);
  const fresh = [], seen = new Set();
  for (const [x, y, z, r] of ds) {
    const p = [x * aspect, y, z], R = reachOf(r), a = [0, 1, 2].map((i) => Math.max(0, Math.floor((p[i] - R - g.lo[i]) / g.brick[i]))), b = [0, 1, 2].map((i) => Math.min(B - 1, Math.floor((p[i] + R - g.lo[i]) / g.brick[i])));
    for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let q = a[2]; q <= b[2]; q++) {
      const at = (q * B + j) * B + i;
      if (owner[at] || seen.has(at)) continue;
      const d = Math.hypot(...[i, j, q].map((c, ax) => Math.max(g.lo[ax] + c * g.brick[ax] - p[ax], 0, p[ax] - (g.lo[ax] + (c + 1) * g.brick[ax]))));
      if (d <= R) { fresh.push(at); seen.add(at); }
    }
  }
  if (S.used + fresh.length > L.slots + 1) { S.full = true; S.stop = true; return; }
  for (const at of fresh) { owner[at] = S.used; born[at] = k; S.slots.set([at % B, Math.floor(at / B) % B, Math.floor(at / (B * B)), k], S.used * 4); S.used++; }
  const lo = S.n, plo = S.np;
  for (let i = 0; i < ds.length; i += PIECE) {
    const part = ds.slice(i, i + PIECE), min = [0, 1, 2].map((ax) => Math.min(...part.map((d) => d[ax]))), max = [0, 1, 2].map((ax) => Math.max(...part.map((d) => d[ax])));
    S.pieces.set([S.n + i, S.n + i + part.length, Math.max(...part.map((d) => d[3])), 0, ...min, 0, ...max, 0], S.np * 16); S.np++;
  }
  for (const [x, y, z, r, f] of ds) { S.dabs.set([x, y, z, r, f, brush, k, s.invert ? 1 : 0], S.n * 8); S.n++; }
  S.strokeTable.set([lo, S.n, plo, S.np], k * 4);
  S.out.push({ sig, lo, hi: S.n, plo, phi: S.np, fresh: fresh.length });
  S.k = k + 1;
  if (!fresh.length || !near) return;
  // how far the nearest stored brick is, in bricks each way: from the new ones outwards, where that is nearer than before
  for (const at of fresh) { gap[at] = 0; far[at] = 0; }
  spread(gap, fresh.slice(), B);
  // and as the crow flies: the nearer of what it was and the nearest new brick. A brick further than the box around the
  // new ones (less one each way) is never nearer, so most bricks are passed at a glance.
  const mine = new Uint8Array(owner.length), list = [];
  let x0 = B, y0 = B, z0 = B, x1 = -1, y1 = -1, z1 = -1;
  for (const at of fresh) { mine[at] = 1; const i = at % B, j = Math.floor(at / B) % B, q = Math.floor(at / (B * B)); list.push([i, j, q]); x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); z0 = Math.min(z0, q); z1 = Math.max(z1, q); }
  const look = (x, y, z, i, j, q, best) => {
    if (x < 0 || y < 0 || z < 0 || x >= B || y >= B || z >= B || !mine[(z * B + y) * B + x]) return best;
    const d = rootOf(x - i, y - j, z - q);
    return d < best ? d : best;
  };
  for (let q = 0; q < B; q++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
    const at = (q * B + j) * B + i;
    if (owner[at] || gap[at] >= FAR) continue;
    const ex = Math.max(0, x0 - i, i - x1), ey = Math.max(0, y0 - j, j - y1), ez = Math.max(0, z0 - q, q - z1);
    let best = far[at];
    if (rootOf(ex, ey, ez) >= best) continue;
    const m0 = Math.max(1, ex, ey, ez), reach = Math.max(x1 - i, i - x0, y1 - j, j - y0, z1 - q, q - z0);
    const side = 2 * reach + 1;
    if (side * side * side > list.length * 4) {
      for (const [x, y, z] of list) {
        const d = rootOf(x - i, y - j, z - q);
        if (d < best) best = d;
      }
    } else for (let m = m0; m <= reach && best > m - 1; m++) {
      for (let c = -m; c <= m; c++) for (let b2 = -m; b2 <= m; b2++) {
        if (Math.abs(c) === m || Math.abs(b2) === m) for (let a2 = -m; a2 <= m; a2++) best = look(i + a2, j + b2, q + c, i, j, q, best);
        else { best = look(i - m, j + b2, q + c, i, j, q, best); best = look(i + m, j + b2, q + c, i, j, q, best); }
      }
    }
    far[at] = best;
  }
}
