// bbops live — the cook of Branches (graph/branches.js): a branching structure grown from a seed as real tubes in 3D, and
// the places of its leaves, in plain code in the worker (cookjob.js). The same seed gives the same result, in Node and in
// every browser: nothing here but sums on numbers (no Manifold).
//
// How it grows. A branch is a path of segments from a start in a direction; each segment turns a little at random
// ("wander") and towards or away from below ("gravity"). Its radius runs from where it starts to (1 - taper) of that at
// its end. Along it, from "start" to its end, "count" branches grow out at "angle" to it, turned around it by the golden
// angle one after the other; the last one grows from its end and turns only a third as far, so a branch goes on. Each
// level is "scale" times as long as the one before and starts as thick as its parent is where it leaves it (times 0.8).
// "flat" keeps everything in the plane of the canvas (veins, lightning seen from the front).
//
// What comes out: the tubes (rings of "sides" corners, a cone at each tip, a flat cap under the first), each ring quad a
// face of its own; uv u around (0 to 1), v along its branch (0 at its start, 1 at its tip); the colour going from "colour"
// at the first level to "tip colour" at the last; groups stem (level 1), tips (the last level) and limbs (the levels
// between). Then the leaves: every branch of the last level gets "leaves" of them along its outer part. A leaf is kept as a
// triangle that is no triangle (hidden: its row is no object, so no mesh node draws it), its corners the place, the place
// plus its direction and the place plus a side; its size in pixels in its first uv and its colour as a screen colour. The
// output "points" of the node reads those rows as points (branches.js). The leaves are the first rows: a Copy to Points of them has its copies at the front, where a cap keeps them.
//
// A later mode (space colonization: branches grow towards points) fits here as another way to make the same branches.

import { emptyMesh, addTri } from './cookgeo.js';
import { toLight } from './colour.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, -1, 0]; };
// v turned around the axis k (length 1) by the angle a
const spin = (v, k, a) => add(add(mul(v, Math.cos(a)), mul(cross(k, v), Math.sin(a))), mul(k, dot(k, v) * (1 - Math.cos(a))));
const anyPerp = (d) => norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));

// A small generator of numbers that repeats to the bit for a seed (mulberry32).
function random(seed) {
  let s = (Math.imul(Math.round(seed) + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const WAYS = { up: [0, -1, 0], down: [0, 1, 0], left: [-1, 0, 0], right: [1, 0, 0], 'towards you': [0, 0, 1], away: [0, 0, -1] };
export const MOST_BRANCHES = 20000; // (a guard: levels × count can grow fast; what is past it is not grown)

// The branches as paths: [{ level, pts, rad, f (where it leaves its parent, 0 to 1) }], and the leaves.
export function growBranches(p) {
  const rnd = random(p.seed ?? 1), levels = Math.max(1, Math.min(8, Math.round(p.levels ?? 4))), count = Math.max(1, Math.min(8, Math.round(p.count ?? 3)));
  const flat = p.plane === 'flat', down = [0, 1, 0], out = [], leaves = [];
  const rand3 = () => { const v = [rnd() * 2 - 1, rnd() * 2 - 1, flat ? 0 : rnd() * 2 - 1]; return v; };
  const flatten = (d) => (flat ? norm([d[0], d[1], 0]) : d);
  const start = Math.min(Math.max(p.start ?? 0.35, 0), 0.95), angle = (p.angle ?? 40) * Math.PI / 180, scale = Math.max(p.scale ?? 0.62, 0.05);
  const taper = Math.min(Math.max(p.taper ?? 0.5, 0), 0.98), wander = Math.max(p.wander ?? 0.25, 0), gravity = p.gravity ?? 0;
  const leafCount = Math.max(0, Math.round(p.leaves ?? 0)), leafSize = Math.max(p.leafsize ?? 6, 0);
  const grow = (level, from, dir, length, r0, azimuth) => {
    if (out.length >= MOST_BRANCHES) return;
    const segs = Math.max(2, Math.round((p.segments ?? 8) * Math.pow(0.8, level))), step = length / segs, pts = [from], rad = [r0];
    let d = flatten(dir);
    for (let k = 1; k <= segs; k++) {
      // each segment turns a little at random, and towards below by "gravity" (more on the thin and far ones)
      d = flatten(norm(add(add(d, mul(rand3(), wander * 0.5)), mul(down, gravity * 0.35 * (level + 1) / levels))));
      pts.push(add(pts[k - 1], mul(d, step)));
      rad.push(r0 * (1 - taper * k / segs));
    }
    const me = { level, pts, rad };
    out.push(me);
    const at = (f) => { const x = f * segs, k = Math.min(segs - 1, Math.floor(x)), u = x - k; return { p: add(pts[k], mul(sub(pts[k + 1], pts[k]), u)), r: rad[k] + (rad[k + 1] - rad[k]) * u, d: norm(sub(pts[k + 1], pts[k])) }; };
    if (level + 1 < levels) {
      for (let j = 0; j < count; j++) {
        const f = count === 1 ? 1 : start + (1 - start) * (j + 1) / count, last = j === count - 1, here = at(f);
        const az = azimuth + j * 2.39996323 + (rnd() - 0.5) * 0.7, a = angle * (last && count > 1 ? 0.33 : 1) * (0.8 + 0.4 * rnd());
        let axis;
        if (flat) axis = [0, 0, (j + level) % 2 ? 1 : -1];
        else { const base = anyPerp(here.d); axis = norm(spin(base, here.d, az)); }
        const nd = spin(here.d, axis, a);
        grow(level + 1, here.p, nd, length * scale * (0.85 + 0.3 * rnd()), Math.max(here.r * 0.8, 0.02), az);
      }
    } else if (leafCount) {
      // leaves along the outer part of a branch of the last level, the last one at its tip
      for (let j = 0; j < leafCount; j++) {
        const f = 0.3 + 0.7 * (j + 1) / leafCount, here = at(Math.min(f, 1)), az = azimuth + j * 2.39996323 + rnd();
        const axis = flat ? [0, 0, j % 2 ? 1 : -1] : norm(spin(anyPerp(here.d), here.d, az));
        const way = norm(spin(here.d, axis, (35 + 30 * rnd()) * Math.PI / 180)), side = norm(cross(way, axis));
        leaves.push({ p: here.p, way, side, size: leafSize * (0.75 + 0.5 * rnd()), v: rnd() });
      }
    }
  };
  const way = WAYS[p.direction] || WAYS.up, unitsX = (p.x ?? 50) - 50; // (x as a part of the width is made units by the caller)
  grow(0, [unitsX, (p.y ?? 50) - 50, p.z ?? 0], way, Math.max(p.length ?? 40, 0.1), Math.max(p.radius ?? 2, 0.01), rnd() * 6.2832);
  return { branches: out, leaves, levels };
}

// The mesh of a growth: the leaves as hidden rows, then the tubes with groups and colour. at: the look ({ col, look } in
// linear light), groups: bits of stem, limbs and tips, tip: the colour of the last level (a screen colour), leaf: that of
// the leaves (a screen colour).
export function branchesMesh(p, { at = {}, groups = {}, view = [1600, 900] } = {}) {
  const q = { ...p, x: ((p.x ?? 50) - 50) * view[0] / view[1] + 50 };
  const { branches: list, leaves, levels } = growBranches(q);
  const m = emptyMesh(), sides = Math.max(3, Math.min(32, Math.round(p.sides ?? 7))), hide = [];
  const base = at.col || [0.8, 0.8, 0.8, 1], tipScreen = Array.isArray(p.tipcolour) ? p.tipcolour : null, tip = tipScreen ? [...tipScreen.map(toLight), 1] : base;
  let face = 0;
  const tri = (a, b, c, out, o) => {
    // (turned so that cross(c - a, b - a), the front of the wire, points outwards)
    const A = m.pos.slice(3 * a, 3 * a + 3), B = m.pos.slice(3 * b, 3 * b + 3), C = m.pos.slice(3 * c, 3 * c + 3);
    if (dot(cross(sub(C, A), sub(B, A)), out) < 0) { addTri(m, a, c, b, { ...o, uv: [o.uv[0], o.uv[1], o.uv[4], o.uv[5], o.uv[2], o.uv[3]] }); } else addTri(m, a, b, c, o);
    hide.push(0);
  };
  // the leaves first: rows that are no triangle, read as points (first, so a Copy to Points of them has its copies at the
  // front, where a cap or a Mesh Compact keeps them)
  const leaf = Array.isArray(p.leafcolour) ? p.leafcolour : [0.5, 0.8, 0.3];
  for (const L of leaves) {
    const a = m.pos.length / 3;
    m.pos.push(...L.p, ...add(L.p, L.way), ...add(L.p, L.side));
    addTri(m, a, a + 1, a + 2, { face: face++, col: [...leaf.map((x) => Math.min(Math.max(x * (0.85 + 0.3 * L.v), 0), 1)), 1], look: at.look, uv: [L.size, L.v, 0, 0, 0, 0] });
    hide.push(1);
  }
  for (const br of list) {
    const { pts, rad, level } = br, N = pts.length, f = levels > 1 ? level / (levels - 1) : 0;
    const col = [0, 1, 2].map((k) => base[k] + (tip[k] - base[k]) * f).concat(1);
    const group = level === 0 ? groups.stem || 0 : level === levels - 1 ? groups.tips || 0 : groups.limbs || 0;
    // frames that turn as little as they can along the path
    const T = pts.map((_, i) => norm(sub(pts[Math.min(i + 1, N - 1)], pts[Math.max(i - 1, 0)])));
    let n1 = anyPerp(T[0]);
    const frames = [];
    for (let i = 0; i < N; i++) {
      if (i) { const r = cross(T[i - 1], T[i]), s = Math.hypot(...r); if (s > 1e-9) n1 = norm(spin(n1, norm(r), Math.atan2(s, dot(T[i - 1], T[i])))); n1 = norm(sub(n1, mul(T[i], dot(n1, T[i])))); }
      frames.push([n1, cross(T[i], n1)]);
    }
    const first = m.pos.length / 3;
    for (let i = 0; i < N; i++) for (let k = 0; k < sides; k++) { const a = k / sides * 2 * Math.PI, [u, v] = frames[i]; m.pos.push(...add(pts[i], mul(add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), rad[i]))); }
    const id = (i, k) => first + i * sides + (k % sides);
    for (let i = 0; i + 1 < N; i++) for (let k = 0; k < sides; k++) {
      const u0 = k / sides, u1 = (k + 1) / sides, v0 = i / (N - 1), v1 = (i + 1) / (N - 1);
      const outw = sub(m.pos.slice(3 * id(i, k), 3 * id(i, k) + 3), pts[i]), fc = face++;
      tri(id(i, k), id(i + 1, k), id(i + 1, k + 1), outw, { ...at, col, face: fc, group, uv: [u0, v0, u0, v1, u1, v1] });
      tri(id(i, k), id(i + 1, k + 1), id(i, k + 1), outw, { ...at, col, face: fc, group, uv: [u0, v0, u1, v1, u1, v0] });
    }
    // a cone at the tip; a flat cap under the first branch
    const end = m.pos.length / 3, d = T[N - 1];
    m.pos.push(...add(pts[N - 1], mul(d, Math.max(rad[N - 1] * 1.5, 0.02))));
    const fc = face++;
    for (let k = 0; k < sides; k++) tri(id(N - 1, k), end, id(N - 1, k + 1), add(d, sub(m.pos.slice(3 * id(N - 1, k), 3 * id(N - 1, k) + 3), pts[N - 1])), { ...at, col, face: fc, group, uv: [k / sides, 1, (k + 0.5) / sides, 1, (k + 1) / sides, 1] });
    if (level === 0) {
      const cap = m.pos.length / 3, fb = face++;
      m.pos.push(...pts[0]);
      for (let k = 0; k < sides; k++) tri(id(0, k), id(0, k + 1), cap, mul(T[0], -1), { ...at, col, face: fb, group, uv: [k / sides, 0, (k + 1) / sides, 0, 0.5, 0] });
    }
  }
  m.hide = hide;
  m.leaves = leaves.length;
  return m;
}
