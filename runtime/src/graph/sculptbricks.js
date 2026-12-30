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

// Everything the kernels read for these strokes. played: how much of the dabs count (0 to 1).
export function planBricks(text, { layout: L, played = 1, aspect = 1, box = [100, 100, 100] }) {
  const g = boxIn(aspect, box, L.n), B = L.B;
  let left = L.most;
  const list = [];
  for (const s of strokesOf(text)) {
    if (left <= 0 || list.length >= MAX_STROKES) break;
    const dabs = dabsOf(s).slice(0, left);
    if (!dabs.length) continue;
    list.push({ s, dabs }); left -= dabs.length;
  }
  // "played": the first part of the dabs, in order
  let keep = Math.floor((L.most - left) * Math.min(1, Math.max(0, played)) + 0.5);
  for (const t of list) { t.dabs = t.dabs.slice(0, Math.max(0, keep)); keep -= t.dabs.length; }
  while (list.length && !list[list.length - 1].dabs.length) list.pop();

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
    const fresh = [];
    for (const [x, y, z, r] of ds) {
      const p = [x * aspect, y, z], R = reachOf(r), a = [0, 1, 2].map((i) => Math.max(0, Math.floor((p[i] - R - g.lo[i]) / g.brick[i]))), b = [0, 1, 2].map((i) => Math.min(B - 1, Math.floor((p[i] + R - g.lo[i]) / g.brick[i])));
      for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let q = a[2]; q <= b[2]; q++) {
        const at = (q * B + j) * B + i;
        if (owner[at] || fresh.includes(at)) continue;
        const far = Math.hypot(...[i, j, q].map((c, ax) => Math.max(g.lo[ax] + c * g.brick[ax] - p[ax], 0, p[ax] - (g.lo[ax] + (c + 1) * g.brick[ax]))));
        if (far <= R) fresh.push(at);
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
  // how far, in bricks each way (the larger of the three), the nearest stored brick is: a ray outside them is held to that
  const gap = new Uint8Array(B * B * B).fill(FAR), wave = [];
  for (let at = 0; at < owner.length; at++) if (owner[at]) { gap[at] = 0; wave.push(at); }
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
    wave.length = 0; wave.push(...next);
  }
  // and how far it is as the crow flies, in bricks from box to box (0 beside it), for a brick that is not stored and has
  // one within reach: the distance it reads is held to that, not to the faces of a ring of bricks around it (those were
  // a hair above 0, and Volume to Splats laid splats on them: B on bbops.live, 29 Dec)
  const kept = []; for (let at = 0; at < owner.length; at++) if (owner[at]) kept.push([at % B, Math.floor(at / B) % B, Math.floor(at / (B * B))]);
  const far = new Float32Array(B * B * B);
  for (let at = 0; at < owner.length; at++) {
    if (owner[at] || gap[at] >= FAR) continue;
    const i = at % B, j = Math.floor(at / B) % B, q = Math.floor(at / (B * B)), reach = Math.ceil(1.75 * gap[at]) + 1; // (a brick further each way can be nearer as the crow flies, but not past this)
    let best = Infinity;
    for (const [x, y, z] of kept) {
      const a = Math.abs(x - i), b = Math.abs(y - j), c = Math.abs(z - q);
      if (a > reach || b > reach || c > reach) continue;
      const d = Math.hypot(Math.max(0, a - 1), Math.max(0, b - 1), Math.max(0, c - 1));
      if (d < best) best = d;
    }
    far[at] = best === Infinity ? gap[at] - 1 : best;
  }
  const index = new Float32Array(rowsOf(B * B * B) * ROW * 4);
  for (let at = 0; at < owner.length; at++) index.set([owner[at], gap[at], owner[at] ? born[at] : -1, far[at]], at * 4);
  return { strokes: out, dabs, strokeTable: strokes, pieces, slots, index, count: n, used, full, geometry: `${aspect} ${box.join(' ')} ${L.n} ${L.slots}` };
}

// The first stroke that differs between two plans (their length when none does): what the card holds for the strokes
// before it still holds.
export function firstChange(a, b) {
  if (!a || !b || a.geometry !== b.geometry) return 0;
  const n = Math.min(a.strokes.length, b.strokes.length);
  for (let k = 0; k < n; k++) if (a.strokes[k].sig !== b.strokes[k].sig) return k;
  return n;
}
