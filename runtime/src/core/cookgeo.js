// bbops live — the cooked tier of the SOP layer in plain code (plan/sop-layer-28-dec-2026.md): what a cook does with
// triangles, beside Manifold. Pure: it runs in the worker of the cooks (cookworker.js) and in Node for the tests.
//
// A mesh here is indexed: { pos: [x, y, z, …] (in % of the height of the canvas from its middle, x to the right, y
// downwards, z towards the viewer, as the cook grid has them), tri: [a, b, c, …] (corners into pos), and per triangle
// face (the face it is part of, from 0), group (32 bits), col (r g b a, linear light), look (rough, metal), uv (three
// corners, u v each), kc (the colour of its three corners, r g b each, linear) and hard (bits 1, 2, 4: its edges a-b,
// b-c, c-a are hard as made) }.
//
// On the wire it is a "soup" (soupOf, meshOf): COOK_CELLS texels of four numbers per triangle, as the GPU reads it
// (graph/cook.js). Slot 0 is the head (how many triangles), triangle i is in slot i + 1:
//
//   0 a.xyz, face     1 b.xyz, edge bits (as the wire has them: 1 2 4 outer, 8 16 32 hard)     2 c.xyz, group
//   3 normal of a and b as made (octahedral)     4 normal of c as made, smooth normal of a     5 smooth normals of b and c
//   6 uv of a and b     7 uv of c, rough, metal     8 colour r g b a     9 colour of the corners (each r g b of 0 to 255
//   in one number: exact in a float), 0, its object (0: no triangle)
import { toLight } from './colour.js';

export const COOK_CELLS = 10, COOK_ACROSS = 512, F = COOK_CELLS * 4;
export const cookRows = (most) => Math.ceil((most + 1) / COOK_ACROSS);
// A smart bake that is only drawn (graph/smartbake.js, "keeps") holds less of a triangle than that, in fewer texels: its
// corners, its colour, rough and metal, and whether it is there, in four; and only what its takers read beside that.
// keeps: a letter for each (n: the normals as made, s: the smooth ones, u: its uv, k: the colours of its corners, e: its
// edge bits, g: its group, f: its face, p: its pictures, its object and the light it gives of itself). The numbers are
// the numbers of the ten texels, as they are: only their place is another. Gives how many texels a triangle takes
// (cells), where the number "there" stands among its floats, and for every name [texel, first number, how many].
export function slimOf(keeps) {
  const has = (k) => keeps.includes(k), at = {};
  const one = [...(has('k') ? ['ka', 'kb', 'kc'] : []), 'rough', 'metal', 'there', ...(has('e') ? ['edge'] : []), ...(has('g') ? ['group'] : []), ...(has('f') ? ['face'] : []), ...(has('p') ? ['picture', 'lookz', 'lookw', 'obj'] : [])];
  let cell = 0, k = 0;
  for (const p of ['a', 'b', 'c']) { at[p] = [cell, 0, 3]; at[one.shift()] = [cell, 3, 1]; cell++; } // (a corner, and one number beside it)
  at.col = [cell++, 0, 4];
  if (has('p')) at.glow = [cell++, 0, 4];
  const rest = [...(has('n') ? ['na', 'nb', 'nc'] : []), ...(has('s') ? ['sa', 'sb', 'sc'] : []), ...(has('u') ? ['ta', 'tb', 'tc'] : [])].map((name) => [name, 2]).concat(one.map((name) => [name, 1]));
  for (const [name, size] of rest) { if (k + size > 4) { cell++; k = 0; } at[name] = [cell, k, size]; k += size; }
  const cells = cell + (k ? 1 : 0);
  return { cells, F: cells * 4, there: at.there[0] * 4 + at.there[1], at };
}
// Everything of a triangle, in twelve texels: a frozen mesh with pictures or a glow (graph/freeze.js).
export const FULL = 'dnsukegfp';
// The slots of the pictures in a copy of whole triangles (FULL) counted on from where its pictures start among all
// pictures of the graph (core/meshes.js): the picture of its colour, of its glow, and of its normal map (the low five
// bits of a code). What has no room there any more has no picture.
export function rebase(data, n, base) {
  const lay = slimOf(FULL), at = (name, plus = 0) => lay.at[name][0] * 4 + lay.at[name][1] + plus, P = at('picture'), G = at('glow', 3), Z = at('lookz');
  if (!base) return data;
  for (let i = 1; i <= n; i++) {
    const o = i * lay.F;
    for (const k of [P, G]) if (data[o + k] > -0.5) data[o + k] = data[o + k] + base < 16 ? data[o + k] + base : -1;
    if (data[o + Z] > -0.5) { const code = Math.round(data[o + Z]); data[o + Z] = (code % 32) + base < 16 ? code + base : -1; }
  }
  return data;
}

// The texels of a triangle in a bake, by the parameters of its node: a table of real triangles is one number, "all"
// the ten texels of every cooked node.
export const bakeLayout = (mode, keeps) => (mode === 'slots' ? { cells: 1, F: 4, there: 3, at: null } : !keeps || keeps === 'all' ? { cells: COOK_CELLS, F, there: F - 1, at: null } : slimOf(keeps));

// A still copy of a volume: one texel (distance, r, g, b) a place, FIELD_ACROSS a row.
export const FIELD_ACROSS = 2048;

// ------------------------------------------------------------------ small sums
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; };
const P = (pos, i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]];
// The way a triangle faces as the wire has it: cross(c - a, b - a) (y downwards turns the order round).
const faceOf = (a, b, c) => cross(sub(c, a), sub(b, a));

function oct(v) {
  const l = Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]);
  if (!(l > 0)) return [0, 0];
  let u = v[0] / l, w = v[1] / l;
  if (v[2] < 0) { const pu = u; u = (1 - Math.abs(w)) * (pu >= 0 ? 1 : -1); w = (1 - Math.abs(pu)) * (w >= 0 ? 1 : -1); }
  return [u, w];
}
const packRGB = (c) => Math.round(Math.min(Math.max(c[0], 0), 1) * 255) * 65536 + Math.round(Math.min(Math.max(c[1], 0), 1) * 255) * 256 + Math.round(Math.min(Math.max(c[2], 0), 1) * 255);
const unpackRGB = (n) => [Math.floor(n / 65536) / 255, (Math.floor(n / 256) % 256) / 255, (n % 256) / 255];

// An empty mesh, and one triangle more on it.
export const emptyMesh = () => ({ pos: [], tri: [], face: [], group: [], col: [], look: [], uv: [], kc: [], hard: [] });
export function addTri(m, a, b, c, at) {
  if (a === b || b === c || a === c) return; // (a triangle with two corners the same is none)
  m.tri.push(a, b, c);
  m.face.push(at.face); m.group.push(at.group || 0); m.col.push(...(at.col || [0.8, 0.8, 0.8, 1])); m.look.push(...(at.look || [0.5, 0]));
  m.uv.push(...(at.uv || [0, 0, 0, 0, 0, 0])); m.kc.push(...(at.kc || [1, 1, 1, 1, 1, 1, 1, 1, 1])); m.hard.push(at.hard || 0);
}
const triCount = (m) => m.tri.length / 3;

// ------------------------------------------------------------------ welding
// Corners that lie within `q` of each other become one: a grid of cells q wide, and a look in the 27 around.
export function weld(pos, q = 1e-4) {
  const n = pos.length / 3, map = new Map(), out = [], of = new Int32Array(n);
  const key = (x, y, z) => `${x},${y},${z}`;
  for (let i = 0; i < n; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2], cx = Math.floor(x / q), cy = Math.floor(y / q), cz = Math.floor(z / q);
    let found = -1;
    for (let dx = -1; dx <= 1 && found < 0; dx++) for (let dy = -1; dy <= 1 && found < 0; dy++) for (let dz = -1; dz <= 1 && found < 0; dz++) {
      const list = map.get(key(cx + dx, cy + dy, cz + dz));
      if (list) for (const j of list) if (Math.abs(out[3 * j] - x) <= q && Math.abs(out[3 * j + 1] - y) <= q && Math.abs(out[3 * j + 2] - z) <= q) { found = j; break; }
    }
    if (found < 0) {
      found = out.length / 3; out.push(x, y, z);
      const k = key(cx, cy, cz);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(found);
    }
    of[i] = found;
  }
  return { pos: out, of };
}

// ------------------------------------------------------------------ from and to the wire
// A soup (n triangles from slot 1, or as many as its head says) as a welded mesh. Faces are numbered anew from 0 (a face
// of -1 is a face of its own), so that the faces of two meshes can be told apart by an offset.
// q: how near two corners are to be one (a mesh worked out on the video card needs more than one cooked here, whose
// shared corners are the same numbers)
export function meshOf(soup, n = soup[0], q = 1e-5, corners = null) {
  const raw = [], keep = [];
  for (let i = 0; i < n; i++) {
    const o = (i + 1) * F;
    if (!(soup[o + 39] > 0.5)) continue; // (no triangle: deleted, or past the end of a count)
    keep.push(o);
    raw.push(soup[o], soup[o + 1], soup[o + 2], soup[o + 4], soup[o + 5], soup[o + 6], soup[o + 8], soup[o + 9], soup[o + 10]);
  }
  let pos, of;
  if (corners && keep.length === n) { // (cooked here: the corners are known, no welding)
    of = corners; let most = -1; for (const v of corners) most = Math.max(most, v);
    pos = new Array(3 * (most + 1)).fill(0);
    for (let k = 0; k < corners.length; k++) for (let d = 0; d < 3; d++) pos[3 * corners[k] + d] = raw[3 * k + d];
  } else ({ pos, of } = weld(raw, q));
  const m = emptyMesh(), faces = new Map();
  m.pos = pos;
  keep.forEach((o, t) => {
    const a = of[3 * t], b = of[3 * t + 1], c = of[3 * t + 2];
    if (a === b || b === c || a === c) return;
    const f = soup[o + 3] >= 0 ? Math.round(soup[o + 3]) : -1 - t, e = Math.round(soup[o + 7]) || 0;
    if (!faces.has(f)) faces.set(f, faces.size);
    addTri(m, a, b, c, { face: faces.get(f), group: Math.round(soup[o + 11]) >>> 0, col: [soup[o + 32], soup[o + 33], soup[o + 34], soup[o + 35]], look: [soup[o + 30], soup[o + 31]],
      uv: [soup[o + 24], soup[o + 25], soup[o + 26], soup[o + 27], soup[o + 28], soup[o + 29]], kc: [...unpackRGB(soup[o + 36]), ...unpackRGB(soup[o + 37]), ...unpackRGB(soup[o + 38])], hard: (e >> 3) & 7 });
  });
  return m;
}

// The edges of a mesh: "a b" (a < b) -> [[triangle, side], …], side 0 for a-b, 1 for b-c, 2 for c-a.
function edgesOf(m) {
  const map = new Map(), V = m.pos.length / 3 + 1;
  for (let t = 0; t < triCount(m); t++) for (let s = 0; s < 3; s++) {
    const a = m.tri[3 * t + s], b = m.tri[3 * t + (s + 1) % 3], k = Math.min(a, b) * V + Math.max(a, b);
    let l = map.get(k);
    if (!l) map.set(k, l = []);
    l.push([t, s]);
  }
  return map;
}

// A mesh as a soup for the GPU: its edge bits from its faces and the angle between them (above `hardDeg` an edge is
// hard), the normal of every corner as made (over the faces around it that no hard edge parts from it) and smooth (over
// all faces around it). most: how many triangles there is room for; more are left out and counted in "left".
// A still copy with only the triangles that are there, packed tight and otherwise as they are (a smart bake,
// graph/smartbake.js): no corner is joined and no normal made anew, so it draws as the live chain does. left: how many
// did not fit in "most"; from: the room it came in.
// (F: how many numbers a triangle has in this copy, and there: which of them says it is there; slimOf)
export function packSoup(s, most = Infinity, F = COOK_CELLS * 4, there = F - 1) {
  const room = Math.max(0, Math.min(Math.floor(s[0] || 0), Math.floor(s.length / F) - 1));
  let real = 0;
  for (let i = 1; i <= room; i++) if (s[i * F + there] >= 0.5) real++;
  const n = Math.min(real, most), soup = new Float32Array((n + 1) * F);
  for (let i = 1, k = 0; i <= room && k < n; i++) if (s[i * F + there] >= 0.5) soup.set(s.subarray(i * F, i * F + F), ++k * F);
  soup[0] = n;
  return { soup, n, left: real - n, corners: new Float32Array(0), from: room };
}
// A table of the triangles that are there in a still copy (a smart bake in "slots", graph/smartbake.js): place k of the
// grid holds the number of the k-th real triangle of the live chain.
export function packSlots(s, most = Infinity, F = COOK_CELLS * 4, there = F - 1) {
  const room = Math.max(0, Math.min(Math.floor(s[0] || 0), Math.floor(s.length / F) - 1));
  let real = 0;
  for (let i = 1; i <= room; i++) if (s[i * F + there] >= 0.5) real++;
  const n = Math.min(real, most), soup = new Float32Array((n + 1) * F);
  for (let i = 1, k = 0; i <= room && k < n; i++) if (s[i * F + there] >= 0.5) soup[++k * F] = i - 1;
  soup[0] = n;
  return { soup, n, left: real - n, corners: new Float32Array(0), from: room };
}
export function soupOf(m, { hardDeg = 30, most = Infinity } = {}) {
  // (in flat arrays and plain sums: the same numbers in the same order as with small vectors, a third of the time)
  const N = triCount(m), T = Math.min(N, most), out = new Float32Array((T + 1) * F), cosHard = Math.cos(hardDeg * Math.PI / 180);
  const pos = m.pos, tri = m.tri, fn = new Float64Array(3 * N), area = new Float64Array(N);
  for (let t = 0; t < N; t++) {
    const a = 3 * tri[3 * t], b = 3 * tri[3 * t + 1], c = 3 * tri[3 * t + 2];
    const u0 = pos[c] - pos[a], u1 = pos[c + 1] - pos[a + 1], u2 = pos[c + 2] - pos[a + 2], v0 = pos[b] - pos[a], v1 = pos[b + 1] - pos[a + 1], v2 = pos[b + 2] - pos[a + 2];
    const f0 = u1 * v2 - u2 * v1, f1 = u2 * v0 - u0 * v2, f2 = u0 * v1 - u1 * v0, l = Math.hypot(f0, f1, f2);
    area[t] = l;
    if (l > 1e-12) { fn[3 * t] = f0 / l; fn[3 * t + 1] = f1 / l; fn[3 * t + 2] = f2 / l; } else fn[3 * t + 2] = 1;
  }
  // Corners joined across every edge that is not hard: one set per wedge of a corner (a union-find over corners 3t + s).
  const up = new Int32Array(3 * N); for (let i = 0; i < up.length; i++) up[i] = i;
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const join = (i, j) => { i = root(i); j = root(j); if (i !== j) up[Math.max(i, j)] = Math.min(i, j); };
  const bits = new Uint8Array(N), cosOf = (t1, t2) => fn[3 * t1] * fn[3 * t2] + fn[3 * t1 + 1] * fn[3 * t2 + 1] + fn[3 * t1 + 2] * fn[3 * t2 + 2];
  // the edges: the corners 3t + s of each side, the first two in "one" and "two", a third and more in "more"
  const V = pos.length / 3 + 1, at = new Map(), one = [], two = [], more = [];
  for (let h = 0; h < 3 * N; h++) {
    const t = (h / 3) | 0, s = h % 3, a = tri[h], b = tri[3 * t + (s + 1) % 3], k = Math.min(a, b) * V + Math.max(a, b), e = at.get(k);
    if (e === undefined) { at.set(k, one.length); one.push(h); two.push(-1); } else if (two[e] < 0) two[e] = h; else more.push(e, h);
  }
  const many = new Uint8Array(one.length), hardAt = (h) => { bits[(h / 3) | 0] |= (1 << h % 3) | (8 << h % 3); };
  for (let q = 0; q < more.length; q += 2) { many[more[q]] = 1; hardAt(more[q + 1]); }
  for (let e = 0; e < one.length; e++) {
    if (two[e] < 0 || many[e]) { hardAt(one[e]); if (two[e] >= 0) hardAt(two[e]); continue; } // an open edge, or one of three faces: hard
    const t1 = (one[e] / 3) | 0, s1 = one[e] % 3, t2 = (two[e] / 3) | 0, s2 = two[e] % 3, hard = (m.hard[t1] >> s1 & 1) || (m.hard[t2] >> s2 & 1) || cosOf(t1, t2) < cosHard;
    if (m.face[t1] !== m.face[t2]) { bits[t1] |= 1 << s1; bits[t2] |= 1 << s2; }
    if (hard) { bits[t1] |= 8 << s1; bits[t2] |= 8 << s2; continue; }
    // the same edge goes the other way round in the other triangle: a of one is b of the other
    const a1 = tri[3 * t1 + s1];
    if (tri[3 * t2 + s2] === a1) { join(3 * t1 + s1, 3 * t2 + s2); join(3 * t1 + (s1 + 1) % 3, 3 * t2 + (s2 + 1) % 3); }
    else { join(3 * t1 + s1, 3 * t2 + (s2 + 1) % 3); join(3 * t1 + (s1 + 1) % 3, 3 * t2 + s2); }
  }
  const made = new Float64Array(9 * N), smooth = new Float64Array(pos.length);
  for (let t = 0; t < N; t++) for (let s = 0; s < 3; s++) {
    const w0 = fn[3 * t] * area[t], w1 = fn[3 * t + 1] * area[t], w2 = fn[3 * t + 2] * area[t], r = 3 * root(3 * t + s), v = 3 * tri[3 * t + s];
    made[r] += w0; made[r + 1] += w1; made[r + 2] += w2; smooth[v] += w0; smooth[v + 1] += w1; smooth[v + 2] += w2;
  }
  const octAt = (arr, k, o) => { const q = oct(norm([arr[k], arr[k + 1], arr[k + 2]])); out[o] = q[0]; out[o + 1] = q[1]; };
  const rgb = (kc, k) => Math.round(Math.min(Math.max(kc[k], 0), 1) * 255) * 65536 + Math.round(Math.min(Math.max(kc[k + 1], 0), 1) * 255) * 256 + Math.round(Math.min(Math.max(kc[k + 2], 0), 1) * 255);
  out[0] = T;
  for (let t = 0; t < T; t++) {
    const o = (t + 1) * F;
    for (let s = 0; s < 3; s++) { const c = 3 * tri[3 * t + s]; out[o + 4 * s] = pos[c]; out[o + 4 * s + 1] = pos[c + 1]; out[o + 4 * s + 2] = pos[c + 2]; }
    out[o + 3] = m.face[t]; out[o + 7] = bits[t]; out[o + 11] = m.group[t];
    for (let s = 0; s < 3; s++) octAt(made, 3 * root(3 * t + s), o + 12 + 2 * s);
    for (let s = 0; s < 3; s++) octAt(smooth, 3 * tri[3 * t + s], o + 18 + 2 * s);
    for (let k = 0; k < 6; k++) out[o + 24 + k] = m.uv[6 * t + k];
    out[o + 30] = m.look[2 * t]; out[o + 31] = m.look[2 * t + 1];
    for (let k = 0; k < 4; k++) out[o + 32 + k] = m.col[4 * t + k];
    out[o + 36] = rgb(m.kc, 9 * t); out[o + 37] = rgb(m.kc, 9 * t + 3); out[o + 38] = rgb(m.kc, 9 * t + 6);
    out[o + 39] = m.hide?.[t] ? 0 : 1; // (a row that is no triangle: the leaves of a Branches, read as points)
  }
  // corners: which corner of the mesh every corner of the soup is, so a cook after this one has the mesh as it was, also
  // where two corners lie on the same place without being one (two letters that touch)
  return { soup: out, n: T, left: N - T, corners: Int32Array.from(tri.slice(0, 3 * T)) };
}

// Several meshes as one, the faces of each after those of the one before.
export function joinMeshes(list) {
  const m = emptyMesh();
  let faces = 0;
  for (const x of list) {
    const base = m.pos.length / 3;
    m.pos.push(...x.pos);
    for (let t = 0; t < triCount(x); t++) addTri(m, base + x.tri[3 * t], base + x.tri[3 * t + 1], base + x.tri[3 * t + 2], { face: faces + x.face[t], group: x.group[t], col: x.col.slice(4 * t, 4 * t + 4), look: x.look.slice(2 * t, 2 * t + 2), uv: x.uv.slice(6 * t, 6 * t + 6), kc: x.kc.slice(9 * t, 9 * t + 9), hard: x.hard[t] });
    faces += x.face.length ? Math.max(...x.face) + 1 : 0;
  }
  return m;
}

// Every triangle turned round (its front the other way).
function flip(m) { for (let t = 0; t < triCount(m); t++) { const b = m.tri[3 * t + 1]; m.tri[3 * t + 1] = m.tri[3 * t + 2]; m.tri[3 * t + 2] = b; const u = m.uv.slice(6 * t + 2, 6 * t + 4); m.uv.splice(6 * t + 2, 2, ...m.uv.slice(6 * t + 4, 6 * t + 6)); m.uv.splice(6 * t + 4, 2, ...u); const k = m.kc.slice(9 * t + 3, 9 * t + 6); m.kc.splice(9 * t + 3, 3, ...m.kc.slice(9 * t + 6, 9 * t + 9)); m.kc.splice(9 * t + 6, 3, ...k); const h = m.hard[t]; m.hard[t] = (h & 2) | ((h & 1) << 2) | ((h & 4) >> 2); } return m; }
// The volume it holds, by the way its triangles face (outwards is plus).
export function volumeOf(m) {
  let v = 0;
  for (let t = 0; t < triCount(m); t++) { const a = P(m.pos, m.tri[3 * t]), b = P(m.pos, m.tri[3 * t + 1]), c = P(m.pos, m.tri[3 * t + 2]); v += dot(a, cross(c, b)); }
  return v / 6;
}
const outwards = (m) => (volumeOf(m) < 0 ? flip(m) : m);

// ------------------------------------------------------------------ curves into outlines
// The paths of a list of shapes (curves/geometry.js: cubic Béziers in CSS pixels) as polygons, each bend in as few
// straight pieces as keep it within `tol` pixels (a straight line stays one piece).
export function outlinesOf(shapes, tol = 0.2, closedOnly = true) {
  const polys = [];
  for (const s of shapes || []) for (const path of s.paths || []) {
    if (closedOnly && !path.closed) continue;
    const p = path.p, pts = [p[0], p[1]];
    for (let i = 2; i + 5 < p.length + 0; i += 6) {
      const x0 = pts[pts.length - 2], y0 = pts[pts.length - 1], [x1, y1, x2, y2, x3, y3] = p.slice(i, i + 6);
      const off = (x, y) => { const dx = x3 - x0, dy = y3 - y0, l = Math.hypot(dx, dy); return l > 1e-9 ? Math.abs((x - x0) * dy - (y - y0) * dx) / l : Math.hypot(x - x0, y - y0); };
      const d = Math.max(off(x1, y1), off(x2, y2)), k = d < tol * 0.25 ? 1 : Math.min(64, Math.ceil(Math.sqrt(d / tol) * 1.5));
      for (let j = 1; j <= k; j++) {
        const u = j / k, v = 1 - u;
        pts.push(v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3, v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3);
      }
    }
    // (the end of a closed path is its start: once)
    if (path.closed && pts.length > 4 && Math.hypot(pts[pts.length - 2] - pts[0], pts[pts.length - 1] - pts[1]) < 1e-6) pts.length -= 2;
    const loop = [];
    for (let i = 0; i < pts.length; i += 2) if (!loop.length || Math.hypot(pts[i] - loop[loop.length - 1][0], pts[i + 1] - loop[loop.length - 1][1]) > 1e-6) loop.push([pts[i], pts[i + 1]]);
    if (loop.length >= (closedOnly ? 3 : 2)) polys.push({ pts: loop, closed: !!path.closed, rule: s.rule || 'nonzero' });
  }
  return polys;
}
// Twice the area of a polygon (plus: anticlockwise with y upwards, which is clockwise on the canvas).
export const areaOf = (loop) => { let a = 0; for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };

// From CSS pixels of the canvas to the units of a mesh: % of the height, from the middle.
export const toUnits = (view) => (p) => [(p[0] - view[0] / 2) / view[1] * 100, (p[1] - view[1] / 2) / view[1] * 100];

// ------------------------------------------------------------------ Extrude with a bevel
// Outlines (polygons in units, the solid on the left of every one: outer ones with plus area, holes with minus, as a
// CrossSection of Manifold gives them) made a solid `depth` deep around z = 0, with a round bevel of `radius` in `rows`
// rows on both faces, as C4D makes the caps of a title: every outline moved inwards along its corners. tri(loops): the
// triangles of a face with holes (Manifold's triangulate), as [i, j, k] into the points of all loops one after another.
// The closest point on a set of closed loops, for many points (a grid of the pieces, searched outwards from the point).
function nearestOn(loops, cell) {
  const grid = new Map(), segs = [], key = (i, j) => i * 73856093 ^ j * 19349663;
  for (const L of loops) for (let i = 0; i < L.length; i++) {
    const a = L[i], b = L[(i + 1) % L.length], k = segs.length; segs.push([a, b]);
    for (let x = Math.floor(Math.min(a[0], b[0]) / cell); x <= Math.floor(Math.max(a[0], b[0]) / cell); x++)
      for (let y = Math.floor(Math.min(a[1], b[1]) / cell); y <= Math.floor(Math.max(a[1], b[1]) / cell); y++) { const g = key(x, y); if (!grid.has(g)) grid.set(g, []); grid.get(g).push(k); }
  }
  return (p) => {
    const cx = Math.floor(p[0] / cell), cy = Math.floor(p[1] / cell);
    let best = null, bd = Infinity;
    for (let r = 0; r < 64; r++) {
      for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        for (const k of grid.get(key(x, y)) || []) {
          const [a, b] = segs[k], e = [b[0] - a[0], b[1] - a[1]], ll = e[0] * e[0] + e[1] * e[1];
          const t = ll > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / ll)) : 0;
          const q = [a[0] + e[0] * t, a[1] + e[1] * t], d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
          if (d < bd) { bd = d; best = q; }
        }
      }
      if (best && Math.sqrt(bd) <= r * cell) break; // (nothing further out can be nearer)
    }
    return best || p;
  };
}

// `offset(d)`, where it is given (the cook has it from Manifold), gives the outlines moved in by d exactly: every ring of the
// bevel is then the points of the outline taken to the nearest place on it, so a round corner narrower than the bevel
// closes up into a point instead of folding over itself. The bevel is made smaller where it would cut a part off.
export function bevelExtrude(loops, { depth, radius, rows, at, tri, offset, groups = {} }) {
  const m = emptyMesh();
  if (!loops.length) return m;
  radius = Math.max(0, Math.min(radius, depth / 2 - 1e-4));
  if (offset && radius > 0) { // (as large as it can be without losing a part of the shape)
    const parts = (d) => offset(d).length, n = parts(0);
    if (parts(radius) !== n) { let lo = 0, hi = radius; for (let k = 0; k < 10; k++) { const mid = (lo + hi) / 2; if (parts(mid) === n) lo = mid; else hi = mid; } radius = lo * 0.9; }
  }
  rows = radius > 0 ? Math.max(1, Math.round(rows)) : 0;
  const rings = []; // [inset, z, which face it belongs to (-1 bottom, 1 top, 0 the wall)]
  if (rows) { for (let r = rows; r >= 0; r--) { const a = (r / rows) * Math.PI / 2; rings.push([radius * (1 - Math.cos(a)), -depth / 2 + radius - radius * Math.sin(a)]); } for (let r = 0; r <= rows; r++) { const a = (r / rows) * Math.PI / 2; rings.push([radius * (1 - Math.cos(a)), depth / 2 - radius + radius * Math.sin(a)]); } }
  else rings.push([0, -depth / 2], [0, depth / 2]);
  // The way inwards of every point: the mean of the left sides of its two edges, longer at a sharp corner (a miter, at most 2).
  const ins = loops.map((L) => L.map((p, i) => {
    const q = L[(i + L.length - 1) % L.length], n = L[(i + 1) % L.length];
    const e1 = [p[0] - q[0], p[1] - q[1]], e2 = [n[0] - p[0], n[1] - p[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const k = [-e1[1] / l1 - e2[1] / l2, e1[0] / l1 + e2[0] / l2], lk = Math.hypot(...k) || 1, c = Math.max((k[0] * -e2[1] / l2 + k[1] * e2[0] / l2) / lk, 0.5);
    return [k[0] / lk / c, k[1] / lk / c];
  }));
  const counts = loops.map((L) => L.length), start = counts.map((_, k) => counts.slice(0, k).reduce((s, x) => s + x, 0)), pts = start[start.length - 1] + counts[counts.length - 1];
  const moved = new Map(); // inset → the points of every loop moved in by it
  const movedBy = (inset) => {
    if (!moved.has(inset)) {
      if (offset && inset > 0) { const near = nearestOn(offset(inset), Math.max(inset, 0.25)); moved.set(inset, loops.map((L) => L.map(near))); }
      else moved.set(inset, loops.map((L, k) => L.map((p, i) => [p[0] + ins[k][i][0] * inset, p[1] + ins[k][i][1] * inset])));
    }
    return moved.get(inset);
  };
  // (points of a ring that closed up into the one before are that one: so the walls and the faces share their corners)
  const index = new Int32Array(rings.length * pts);
  rings.forEach(([inset, z], r) => movedBy(inset).forEach((L, k) => {
    let first = -1;
    L.forEach((p, i) => {
      const at = r * pts + start[k] + i, before = i ? index[at - 1] : -1, last = i === L.length - 1 && first >= 0 ? first : -1;
      const same = (j) => j >= 0 && Math.hypot(m.pos[3 * j] - p[0], m.pos[3 * j + 1] - p[1]) <= 1e-3;
      if (same(before)) index[at] = before; else if (same(last)) index[at] = last; else { index[at] = m.pos.length / 3; m.pos.push(p[0], p[1], z); }
      if (!i) first = index[at];
    });
  }));
  const id = (r, k, i) => index[r * pts + start[k] + (i % counts[k])];
  // Along an outline: u by its length; up a wall: v from 0 to 1.
  const lengths = loops.map((L) => { const d = [0]; for (let i = 1; i <= L.length; i++) d.push(d[i - 1] + Math.hypot(L[i % L.length][0] - L[i - 1][0], L[i % L.length][1] - L[i - 1][1])); return d; });
  let face = 2;
  // Which way round the walls of a loop go is the same for the whole loop: it is looked at once, on its longest edge
  // halfway up (where the wall is straight up; a bevel that closes up into a point would make the test there unsure).
  const mid = rows, flip = loops.map((L, k) => {
    let i = 0, best = -1;
    L.forEach((p, j) => { const q = L[(j + 1) % L.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > best) { best = d; i = j; } });
    const j = (i + 1) % L.length, e = [L[j][0] - L[i][0], L[j][1] - L[i][1]], out = [e[1], -e[0]];
    const f = faceOf(P(m.pos, id(mid, k, i)), P(m.pos, id(mid, k, j)), P(m.pos, id(mid + 1, k, j)));
    return f[0] * out[0] + f[1] * out[1] < 0;
  });
  const wall = (a, b, c, k, attrs) => { // a triangle of a wall, its front outwards (away from the solid, on the right of the outline)
    if (flip[k]) addTri(m, a, c, b, { ...attrs, uv: [attrs.uv[0], attrs.uv[1], attrs.uv[4], attrs.uv[5], attrs.uv[2], attrs.uv[3]] }); else addTri(m, a, b, c, attrs);
  };
  for (let r = 0; r + 1 < rings.length; r++) loops.forEach((L, k) => L.forEach((p, i) => {
    const j = (i + 1) % L.length, e = [L[j][0] - p[0], L[j][1] - p[1]], out = [e[1], -e[0]]; // (the right side of the edge)
    const u0 = lengths[k][i] / 20, u1 = lengths[k][i + 1] / 20, v0 = r / (rings.length - 1), v1 = (r + 1) / (rings.length - 1);
    const a = id(r, k, i), b = id(r, k, i + 1), c = id(r + 1, k, i + 1), d = id(r + 1, k, i), f = face++;
    const group = (rows && r !== rows ? groups.bevel : groups.side) || 0; // (between the two middle rings the straight wall: "side"; the rest is bevel)
    wall(a, b, c, k, { ...at, face: f, group, uv: [u0, v0, u1, v0, u1, v1] });
    wall(a, c, d, k, { ...at, face: f, group, uv: [u0, v0, u1, v1, u0, v1] });
  }));
  // The two faces, filled between the outlines moved in by the whole bevel.
  for (const [r, z, f] of [[0, -1, 0], [rings.length - 1, 1, 1]]) {
    // (points that closed up into one are one corner here: a triangle with two the same would be none)
    const inner = [], back = [];
    movedBy(radius).forEach((L, k) => {
      const keep = [], ids = [];
      L.forEach((p, i) => { const j = id(r, k, i); if (j !== ids[ids.length - 1]) { keep.push(p); ids.push(j); } });
      while (keep.length > 1 && ids[0] === ids[ids.length - 1]) { keep.pop(); ids.pop(); }
      if (keep.length >= 3) { inner.push(keep); back.push(...ids); }
    });
    // (every triangle of a fill goes the same way round: which way is looked at for all of them together, as a triangle
    // with almost no area could say either)
    const tris = tri(inner).map(([ti, tj, tq]) => [back[ti], back[tj], back[tq]]), uv = (X) => [X[0] / 20, X[1] / 20];
    const turn = tris.reduce((sum, [a, b, c]) => sum + faceOf(P(m.pos, a), P(m.pos, b), P(m.pos, c))[2], 0) * z < 0;
    const group = (z > 0 ? groups.front : groups.back) || 0;
    for (const [a, b, c] of tris) {
      const A = P(m.pos, a), B = P(m.pos, b), C = P(m.pos, c);
      if (turn) addTri(m, a, c, b, { ...at, face: f, group, uv: [...uv(A), ...uv(C), ...uv(B)] }); else addTri(m, a, b, c, { ...at, face: f, group, uv: [...uv(A), ...uv(B), ...uv(C)] });
    }
  }
  return m;
}

// ------------------------------------------------------------------ Revolve
// Paths of a profile (in units: x across from the axis, y down) turned around an upright axis at x = 0 by `angle` degrees
// in `steps` steps; a closed profile that is not turned all the way round gets its two ends filled (tri as above).
export function revolve(paths, { angle, steps, at, tri, groups = {} }) {
  const m = emptyMesh(), full = Math.abs(angle) >= 359.999, n = Math.max(3, Math.round(steps)), a0 = 0, da = (angle * Math.PI / 180) / n;
  let face = 0;
  for (const path of paths) {
    const L = path.pts.map((p) => [Math.abs(p[0]), p[1]]), closed = path.closed, rings = full ? n : n + 1, base = m.pos.length / 3;
    for (let s = 0; s < rings; s++) { const a = a0 + s * da; for (const p of L) m.pos.push(p[0] * Math.cos(a), p[1], p[0] * Math.sin(a)); }
    const along = [0]; for (let i = 1; i < L.length + (closed ? 1 : 0); i++) along.push(along[i - 1] + Math.hypot(L[i % L.length][0] - L[i - 1][0], L[i % L.length][1] - L[i - 1][1]));
    const total = along[along.length - 1] || 1, id = (s, i) => base + (s % rings) * L.length + (i % L.length);
    for (let s = 0; s < n; s++) for (let i = 0; i < L.length - (closed ? 0 : 1); i++) {
      const u0 = s / n, u1 = (s + 1) / n, v0 = along[i] / total, v1 = along[i + 1] / total, a = id(s, i), b = id(s + 1, i), c = id(s + 1, i + 1), d = id(s, i + 1), f = face++;
      const ok = (x, y, z) => len(faceOf(P(m.pos, x), P(m.pos, y), P(m.pos, z))) > 1e-9; // (a corner on the axis: half the quad is no triangle)
      if (ok(a, b, c)) addTri(m, a, b, c, { ...at, face: f, uv: [u0, v0, u1, v0, u1, v1] });
      if (ok(a, c, d)) addTri(m, a, c, d, { ...at, face: f, uv: [u0, v0, u1, v1, u0, v1] });
    }
    if (closed && !full) for (const s of [0, n]) {
      const f = face++, from = triCount(m);
      for (const [i, j, k] of tri([L])) addTri(m, id(s, i), id(s, j), id(s, k), { ...at, face: f, group: groups.caps || 0 });
      agree(m, range(from, triCount(m)));
    }
  }
  weldInPlace(m);
  return outwards(m);
}

// ------------------------------------------------------------------ Sweep
// The outlines of a profile (in units, around its own middle) carried along a path (points in units, in the plane of the
// canvas, z = 0) on frames that turn as little as they can, twisted by `twist` degrees and scaled to `end` at its end.
// A closed path makes a ring; an open one gets its two ends filled.
export function sweep(loops, path, { closed, twist, end, at, tri, groups = {} }) {
  const m = emptyMesh();
  if (path.length < 2 || !loops.length) return m;
  const pts = path.map((p) => [p[0], p[1], p[2] || 0]), N = pts.length;
  const T = pts.map((p, i) => norm(closed ? sub(pts[(i + 1) % N], pts[(i + N - 1) % N]) : sub(pts[Math.min(i + 1, N - 1)], pts[Math.max(i - 1, 0)])));
  // frames by double reflection (Wang et al. 2008), starting with "up" towards the viewer
  let up = Math.abs(T[0][2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  up = norm(sub(up, T[0].map((x) => x * dot(up, T[0]))));
  const ups = [up];
  for (let i = 0; i + 1 < N; i++) {
    const v1 = sub(pts[i + 1], pts[i]), c1 = dot(v1, v1) || 1e-12, rL = sub(ups[i], v1.map((x) => (2 / c1) * dot(v1, ups[i]) * x)), tL = sub(T[i], v1.map((x) => (2 / c1) * dot(v1, T[i]) * x));
    const v2 = sub(T[i + 1], tL), c2 = dot(v2, v2) || 1e-12;
    ups.push(norm(sub(rL, v2.map((x) => (2 / c2) * dot(v2, rL) * x))));
  }
  const along = [0]; for (let i = 1; i < N; i++) along.push(along[i - 1] + len(sub(pts[i], pts[i - 1])));
  const total = along[N - 1] || 1;
  const counts = loops.map((L) => L.length), start = counts.map((_, k) => counts.slice(0, k).reduce((s, x) => s + x, 0)), per = start[start.length - 1] + counts[counts.length - 1];
  for (let i = 0; i < N; i++) {
    const side = cross(T[i], ups[i]), f = along[i] / total, turn = twist * Math.PI / 180 * f, k = 1 + (end - 1) * f, c = Math.cos(turn), s = Math.sin(turn);
    for (const L of loops) for (const [x, y] of L) { const u = (x * c - y * s) * k, v = (x * s + y * c) * k; m.pos.push(pts[i][0] + side[0] * u + ups[i][0] * v, pts[i][1] + side[1] * u + ups[i][1] * v, pts[i][2] + side[2] * u + ups[i][2] * v); }
  }
  const id = (r, k, j) => (r % N) * per + start[k] + (j % counts[k]);
  let face = 2;
  for (let r = 0; r < N - (closed ? 0 : 1); r++) loops.forEach((L, k) => L.forEach((_, j) => {
    const a = id(r, k, j), b = id(r + 1, k, j), c = id(r + 1, k, j + 1), d = id(r, k, j + 1), f = face++, u0 = along[r] / total, u1 = (r + 1 < N ? along[r + 1] : total) / total, v0 = j / L.length, v1 = (j + 1) / L.length;
    addTri(m, a, b, c, { ...at, face: f, uv: [u0, v0, u1, v0, u1, v1] });
    addTri(m, a, c, d, { ...at, face: f, uv: [u0, v0, u1, v1, u0, v1] });
  }));
  if (!closed) for (const [r, f] of [[0, 0], [N - 1, 1]]) { const from = triCount(m); for (const [i, j, q] of tri(loops)) addTri(m, r * per + i, r * per + j, r * per + q, { ...at, face: f, group: groups.caps || 0 }); agree(m, range(from, triCount(m))); }
  weldInPlace(m);
  return outwards(m); // (the ends go round as the walls do: then the whole solid outwards)
}
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k);
// The triangles `caps` (a list of numbers) turned so that they go round as the rest does: an edge they share with
// another triangle goes the other way in that one.
function agree(m, caps) {
  const mine = new Set(caps), V = m.pos.length / 3 + 1, ways = new Set();
  for (let t = 0; t < triCount(m); t++) if (!mine.has(t)) for (let s = 0; s < 3; s++) ways.add(m.tri[3 * t + s] * V + m.tri[3 * t + (s + 1) % 3]);
  for (const t of caps) for (let s = 0; s < 3; s++) {
    const a = m.tri[3 * t + s], b = m.tri[3 * t + (s + 1) % 3];
    if (ways.has(b * V + a)) return m; // (the right way round already)
    if (ways.has(a * V + b)) {
      for (const q of caps) { const x = m.tri[3 * q + 1]; m.tri[3 * q + 1] = m.tri[3 * q + 2]; m.tri[3 * q + 2] = x; const u = m.uv.slice(6 * q + 2, 6 * q + 4); m.uv.splice(6 * q + 2, 2, ...m.uv.slice(6 * q + 4, 6 * q + 6)); m.uv.splice(6 * q + 4, 2, ...u); }
      return m;
    }
  }
  return m;
}
// Corners that lie on each other (the seam of a ring, the poles of a revolve) become one.
function weldInPlace(m) {
  const { pos, of } = weld(m.pos, 1e-5);
  m.pos = pos;
  for (let i = 0; i < m.tri.length; i++) m.tri[i] = of[m.tri[i]];
  // triangles that fell together are dropped
  const keep = [];
  for (let t = 0; t < triCount(m); t++) { const a = m.tri[3 * t], b = m.tri[3 * t + 1], c = m.tri[3 * t + 2]; if (a !== b && b !== c && a !== c) keep.push(t); }
  if (keep.length === triCount(m)) return m;
  const o = emptyMesh(); o.pos = m.pos;
  for (const t of keep) addTri(o, m.tri[3 * t], m.tri[3 * t + 1], m.tri[3 * t + 2], { face: m.face[t], group: m.group[t], col: m.col.slice(4 * t, 4 * t + 4), look: m.look.slice(2 * t, 2 * t + 2), uv: m.uv.slice(6 * t, 6 * t + 6), kc: m.kc.slice(9 * t, 9 * t + 9), hard: m.hard[t] });
  Object.assign(m, o);
  return m;
}

// ------------------------------------------------------------------ Smooth (Catmull-Clark, keeping hard edges)
// The faces of a mesh as polygons: the triangles of one face joined along their inner edges into one loop of corners
// (a quad of two triangles is four corners). A face that is not one simple loop stays as its triangles.
function polygonsOf(m) {
  const byFace = new Map();
  for (let t = 0; t < triCount(m); t++) { if (!byFace.has(m.face[t])) byFace.set(m.face[t], []); byFace.get(m.face[t]).push(t); }
  const polys = [];
  const attrsOf = (t) => ({ group: m.group[t], col: m.col.slice(4 * t, 4 * t + 4), look: m.look.slice(2 * t, 2 * t + 2) });
  for (const list of byFace.values()) {
    const single = () => { for (const t of list) polys.push({ v: [0, 1, 2].map((s) => m.tri[3 * t + s]), uv: [0, 1, 2].map((s) => m.uv.slice(6 * t + 2 * s, 6 * t + 2 * s + 2)), kc: [0, 1, 2].map((s) => m.kc.slice(9 * t + 3 * s, 9 * t + 3 * s + 3)), ...attrsOf(t) }); };
    if (list.length === 1) { single(); continue; }
    // the edges of the face that only one of its triangles has, from corner to corner as that triangle goes
    const count = new Map(), next = new Map(), cornerOf = new Map();
    for (const t of list) for (let s = 0; s < 3; s++) { const a = m.tri[3 * t + s], b = m.tri[3 * t + (s + 1) % 3], k = a < b ? `${a} ${b}` : `${b} ${a}`; count.set(k, (count.get(k) || 0) + 1); }
    let fine = true;
    for (const t of list) for (let s = 0; s < 3; s++) {
      const a = m.tri[3 * t + s], b = m.tri[3 * t + (s + 1) % 3], k = a < b ? `${a} ${b}` : `${b} ${a}`;
      if (count.get(k) !== 1) continue;
      if (next.has(a)) fine = false;
      next.set(a, b); cornerOf.set(a, [t, s]);
    }
    if (!fine || next.size < 3) { single(); continue; }
    const first = next.keys().next().value, loop = [first];
    while (loop.length <= next.size) { const n = next.get(loop[loop.length - 1]); if (n === undefined || n === first) break; loop.push(n); }
    if (loop.length !== next.size) { single(); continue; }
    polys.push({ v: loop, uv: loop.map((v) => { const [t, s] = cornerOf.get(v); return m.uv.slice(6 * t + 2 * s, 6 * t + 2 * s + 2); }), kc: loop.map((v) => { const [t, s] = cornerOf.get(v); return m.kc.slice(9 * t + 3 * s, 9 * t + 3 * s + 3); }), ...attrsOf(list[0]) });
  }
  return polys;
}
// One step of Catmull-Clark on polygons, every edge in `creases` ("a b", a < b) kept hard: a sharp edge stays where it
// is (its new point the middle), a corner on two creases slides along them, one on three or more stays. Gives quads.
function catmullClark(pos, polys, creases) {
  const V = pos.length / 3, key = (a, b) => (a < b ? `${a} ${b}` : `${b} ${a}`);
  const edges = new Map(); // key -> { a, b, faces: [f], at: index of its new point }
  polys.forEach((p, f) => p.v.forEach((a, i) => { const b = p.v[(i + 1) % p.v.length], k = key(a, b); let e = edges.get(k); if (!e) edges.set(k, e = { a: Math.min(a, b), b: Math.max(a, b), faces: [] }); e.faces.push(f); }));
  const out = pos.slice();
  const fp = polys.map((p) => { const c = [0, 0, 0]; for (const v of p.v) for (let k = 0; k < 3; k++) c[k] += pos[3 * v + k] / p.v.length; return c; });
  const facePt = fp.map((c) => { out.push(...c); return out.length / 3 - 1; });
  const sharp = (e) => e.faces.length !== 2 || creases.has(key(e.a, e.b));
  for (const e of edges.values()) {
    const A = P(pos, e.a), B = P(pos, e.b);
    let c;
    if (sharp(e)) c = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
    else { const F0 = fp[e.faces[0]], F1 = fp[e.faces[1]]; c = [0, 1, 2].map((k) => (A[k] + B[k] + F0[k] + F1[k]) / 4); }
    out.push(...c); e.at = out.length / 3 - 1;
  }
  // the old corners
  const around = Array.from({ length: V }, () => ({ faces: [], edges: [] }));
  polys.forEach((p, f) => { for (const v of p.v) around[v].faces.push(f); });
  for (const e of edges.values()) { around[e.a].edges.push(e); around[e.b].edges.push(e); }
  for (let v = 0; v < V; v++) {
    const r = around[v]; if (!r.faces.length) continue;
    const S = P(pos, v), hard = r.edges.filter(sharp);
    let c;
    if (hard.length >= 3 || (hard.length && hard.length === r.edges.length && hard.length < 2)) c = S;
    else if (hard.length === 2) { const o = hard.map((e) => P(pos, e.a === v ? e.b : e.a)); c = [0, 1, 2].map((k) => (o[0][k] + 6 * S[k] + o[1][k]) / 8); }
    else {
      const n = r.edges.length, Fm = [0, 0, 0], Rm = [0, 0, 0];
      for (const f of r.faces) for (let k = 0; k < 3; k++) Fm[k] += fp[f][k] / r.faces.length;
      for (const e of r.edges) { const A = P(pos, e.a), B = P(pos, e.b); for (let k = 0; k < 3; k++) Rm[k] += (A[k] + B[k]) / 2 / n; }
      c = [0, 1, 2].map((k) => (Fm[k] + 2 * Rm[k] + (n - 3) * S[k]) / n);
    }
    out.splice(3 * v, 3, ...c);
  }
  // the quads, and the creases among their edges
  const quads = [], next = new Set();
  for (const e of edges.values()) if (creases.has(key(e.a, e.b)) || e.faces.length !== 2) { next.add(key(e.a, e.at)); next.add(key(e.b, e.at)); }
  polys.forEach((p, f) => {
    const n = p.v.length, mid = (x, y) => x.map((q, k) => (q + y[k]) / 2), avg = (list) => list[0].map((_, k) => list.reduce((s, x) => s + x[k], 0) / list.length);
    const fuv = avg(p.uv), fkc = avg(p.kc);
    for (let i = 0; i < n; i++) {
      const prev = (i + n - 1) % n, nx = (i + 1) % n;
      const eN = edges.get(key(p.v[i], p.v[nx])).at, eP = edges.get(key(p.v[prev], p.v[i])).at;
      quads.push({ v: [p.v[i], eN, facePt[f], eP], uv: [p.uv[i], mid(p.uv[i], p.uv[nx]), fuv, mid(p.uv[prev], p.uv[i])], kc: [p.kc[i], mid(p.kc[i], p.kc[nx]), fkc, mid(p.kc[prev], p.kc[i])], group: p.group, col: p.col, look: p.look });
    }
  });
  return { pos: out, polys: quads, creases: next };
}
// levels steps of Catmull-Clark. An edge is kept hard where it is open, or where its two faces meet at more than hardDeg
// degrees (not where it was only marked hard: so a box can become a pebble). Every quad becomes a face of two triangles.
export function smooth(m, { levels = 2, hardDeg = 40 } = {}) {
  let polys = polygonsOf(m), pos = m.pos.slice(), creases = new Set();
  const cosHard = Math.cos(hardDeg * Math.PI / 180), fn = [];
  for (let t = 0; t < triCount(m); t++) fn.push(norm(faceOf(P(m.pos, m.tri[3 * t]), P(m.pos, m.tri[3 * t + 1]), P(m.pos, m.tri[3 * t + 2]))));
  for (const l of edgesOf(m).values()) {
    const [a, b] = (() => { const [t, s] = l[0]; return [m.tri[3 * t + s], m.tri[3 * t + (s + 1) % 3]]; })(), k = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (l.length !== 2) { creases.add(k); continue; }
    const [[t1, s1], [t2, s2]] = l;
    if (m.face[t1] !== m.face[t2] && dot(fn[t1], fn[t2]) < cosHard) creases.add(k);
  }
  for (let i = 0; i < Math.max(0, Math.round(levels)); i++) ({ pos, polys, creases } = catmullClark(pos, polys, creases));
  const o = emptyMesh(); o.pos = pos;
  polys.forEach((p, f) => {
    const at = (idx) => ({ face: f, group: p.group, col: p.col, look: p.look, uv: idx.flatMap((i) => p.uv[i]), kc: idx.flatMap((i) => p.kc[i]) });
    const hardOf = (i, j) => creases.has(p.v[i] < p.v[j] ? `${p.v[i]} ${p.v[j]}` : `${p.v[j]} ${p.v[i]}`);
    if (p.v.length === 3) { addTri(o, ...p.v, { ...at([0, 1, 2]), hard: (hardOf(0, 1) ? 1 : 0) | (hardOf(1, 2) ? 2 : 0) | (hardOf(2, 0) ? 4 : 0) }); return; }
    for (let k = 1; k + 1 < p.v.length; k++) addTri(o, p.v[0], p.v[k], p.v[k + 1], { ...at([0, k, k + 1]), hard: (k === 1 && hardOf(0, 1) ? 1 : 0) | (hardOf(k, k + 1) ? 2 : 0) | (k + 2 === p.v.length && hardOf(k + 1, 0) ? 4 : 0) });
  });
  return o;
}

// ------------------------------------------------------------------ after a boolean
// The triangles Manifold gives back, with what their triangles of before had: faceID says which triangle (from 1, the
// second mesh after the first). The uv and the colours of the corners are found again on the plane of that triangle.
export function fromManifold(out, sources) {
  const m = emptyMesh(), np = out.numProp, V = out.vertProperties.length / np;
  for (let i = 0; i < V; i++) m.pos.push(out.vertProperties[np * i], out.vertProperties[np * i + 1], out.vertProperties[np * i + 2]);
  const T = out.triVerts.length / 3;
  for (let t = 0; t < T; t++) {
    const id = out.faceID?.[t] || 0;
    let src = null, at = 0, faceBase = 0;
    let more = 0;
    for (const s of sources) { if (id >= s.from && id < s.from + triCount(s.mesh)) { src = s.mesh; at = id - s.from; more = s.group || 0; break; } faceBase += s.faces; }
    const [a, b, c] = [0, 1, 2].map((k) => out.triVerts[3 * t + k]);
    if (!src) { addTri(m, a, b, c, { face: -1 }); continue; }
    // corners of the triangle of before, and where each corner of this one lies on it (barycentric)
    const S = [0, 1, 2].map((k) => P(src.pos, src.tri[3 * at + k])), n = faceOf(S[0], S[1], S[2]), nn = dot(n, n) || 1e-20;
    // (where each corner lies on it: dot(faceOf(p, S[k + 1], S[k + 2]), n) / nn, written out)
    const bary = (v) => { const p0 = m.pos[3 * v], p1 = m.pos[3 * v + 1], p2 = m.pos[3 * v + 2], w = [0, 0, 0];
      for (let k = 0; k < 3; k++) { const B = S[(k + 1) % 3], C = S[(k + 2) % 3], u0 = C[0] - p0, u1 = C[1] - p1, u2 = C[2] - p2, v0 = B[0] - p0, v1 = B[1] - p1, v2 = B[2] - p2;
        w[k] = ((u1 * v2 - u2 * v1) * n[0] + (u2 * v0 - u0 * v2) * n[1] + (u0 * v1 - u1 * v0) * n[2]) / nn; }
      return w; };
    const W = [bary(a), bary(b), bary(c)];
    // (what the corners of before had, mixed by where each corner of this one lies: in plain loops, the same sums)
    const mix = (arr, size) => { const out = new Array(3 * size), o = size * 3 * at; for (let k = 0; k < 3; k++) { const w = W[k]; for (let q = 0; q < size; q++) out[size * k + q] = w[0] * arr[o + q] + w[1] * arr[o + size + q] + w[2] * arr[o + 2 * size + q]; } return out; };
    addTri(m, a, b, c, { face: faceBase + src.face[at], group: (src.group[at] | more) >>> 0, col: src.col.slice(4 * at, 4 * at + 4), look: src.look.slice(2 * at, 2 * at + 2), uv: mix(src.uv, 2), kc: mix(src.kc, 3) });
  }
  // (faces of "its own" ones, -1, become faces of their own)
  let next = Math.max(-1, ...m.face) + 1;
  for (let t = 0; t < T; t++) if (m.face[t] < 0) m.face[t] = next++;
  return m;
}

// ------------------------------------------------------------------ Volume to Mesh
// Dual contouring of N by N by N distances (field: 4 floats a place, x fastest; distance, then a colour) in a box of
// `size` units around `mid`. Every cell the surface goes through gets one corner, where the planes of its crossings
// meet best (so a sharp edge of the volume stays sharp), kept inside the cell; every edge of the grid that the surface
// crosses gives a quad of the four cells around it. Each quad is a face of its own.
export function dualContour(field, N, size, mid, { at = {}, colours = true } = {}) {
  const m = emptyMesh(), h = size.map((x) => x / (N - 1)), S = (x, y, z) => x + N * (y + N * z), D = (x, y, z) => field[4 * S(x, y, z)];
  const P = (x, y, z) => [-size[0] / 2 + x * h[0], -size[1] / 2 + y * h[1], -size[2] / 2 + z * h[2]];
  const grad = (x, y, z) => {
    const g = (a, b, k) => (b - a) / (k * 2);
    const cl = (v) => Math.max(0, Math.min(N - 1, v));
    return [g(D(cl(x - 1), y, z), D(cl(x + 1), y, z), h[0] * ((x > 0 && x < N - 1) ? 1 : 0.5)), g(D(x, cl(y - 1), z), D(x, cl(y + 1), z), h[1] * ((y > 0 && y < N - 1) ? 1 : 0.5)), g(D(x, y, cl(z - 1)), D(x, y, cl(z + 1)), h[2] * ((z > 0 && z < N - 1) ? 1 : 0.5))];
  };
  const C = N - 1, cell = new Int32Array(C * C * C).fill(-1), colourAt = [];
  const EDGES = [[0, 0, 0], [0, 1, 0], [0, 0, 1], [0, 1, 1], [1, 0, 0], [1, 1, 0], [1, 0, 1], [1, 1, 1], [2, 0, 0], [2, 1, 0], [2, 0, 1], [2, 1, 1]];
  // (an edge: axis, then where it starts in the cell along the other two axes)
  for (let z = 0; z < C; z++) for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    let inside = 0;
    for (let k = 0; k < 8; k++) if (D(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2)) < 0) inside++;
    if (!inside || inside === 8) continue;
    const ps = [], ns = [];
    for (const [ax, u, v] of EDGES) {
      const o = [x, y, z], others = [0, 1, 2].filter((k) => k !== ax);
      o[others[0]] += u; o[others[1]] += v;
      const e = [...o]; e[ax] += 1;
      const d0 = D(...o), d1 = D(...e);
      if ((d0 < 0) === (d1 < 0)) continue;
      const t = d0 / (d0 - d1), a = P(...o), b = P(...e), g0 = grad(...o), g1 = grad(...e);
      ps.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
      ns.push(norm([g0[0] + (g1[0] - g0[0]) * t, g0[1] + (g1[1] - g0[1]) * t, g0[2] + (g1[2] - g0[2]) * t]));
    }
    // the place nearest to all the planes, drawn a little towards the middle of the crossings (so a flat part stays put)
    const mass = [0, 1, 2].map((k) => ps.reduce((sum, q) => sum + q[k], 0) / ps.length);
    const A = [0, 0, 0, 0, 0, 0, 0, 0, 0], B = [0, 0, 0], lam = 0.01;
    ps.forEach((q, j) => { const n = ns[j], r = n[0] * (q[0] - mass[0]) + n[1] * (q[1] - mass[1]) + n[2] * (q[2] - mass[2]); for (let i = 0; i < 3; i++) { B[i] += n[i] * r; for (let k = 0; k < 3; k++) A[3 * i + k] += n[i] * n[k]; } });
    for (let i = 0; i < 3; i++) A[4 * i] += lam;
    const det = (M) => M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]);
    const dA = det(A); let q = mass;
    if (Math.abs(dA) > 1e-12) {
      const sol = [0, 1, 2].map((c) => { const M = [...A]; for (let r = 0; r < 3; r++) M[3 * r + c] = B[r]; return det(M) / dA; });
      q = [mass[0] + sol[0], mass[1] + sol[1], mass[2] + sol[2]];
    }
    const lo = P(x, y, z), hi = P(x + 1, y + 1, z + 1);
    if ([0, 1, 2].some((k) => q[k] < lo[k] - 0.5 * h[k] || q[k] > hi[k] + 0.5 * h[k])) q = mass; // (outside the cell: the planes did not agree)
    cell[x + C * (y + C * z)] = m.pos.length / 3;
    m.pos.push(q[0] + mid[0], q[1] + mid[1], q[2] + mid[2]);
    if (colours) { // (the colour of the nearest corner of the cell that lies inside: outside a volume it may have none)
      let best = -1, bd = Infinity;
      for (let k = 0; k < 8; k++) { const X = x + (k & 1), Y = y + ((k >> 1) & 1), Z = z + (k >> 2), c = P(X, Y, Z), dd = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2; if (D(X, Y, Z) < 0 && dd < bd) { bd = dd; best = 4 * S(X, Y, Z); } }
      colourAt.push([1, 2, 3].map((k) => toLight(field[best + k]))); // (the volume gives it as it is shown; a mesh holds it in linear light, as glTF and lookOf do)
    }
  }
  // the quads: an edge from inside to outside along an axis, the four cells around it, the way round that faces outwards
  let face = 0;
  const V = (x, y, z) => cell[x + C * (y + C * z)];
  const quad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    const f = face++, kc = (j) => colours ? colourAt[j] : null, A = P3(a), Bq = P3(b), Cq = P3(c), Dq = P3(d);
    const tri = (i, j, k) => addTri(m, i, j, k, { ...at, face: f, uv: [0, 0, 1, 0, 1, 1], kc: colours ? [...kc(i), ...kc(j), ...kc(k)] : undefined });
    if (dist(A, Cq) <= dist(Bq, Dq)) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); }
  };
  const P3 = (j) => [m.pos[3 * j], m.pos[3 * j + 1], m.pos[3 * j + 2]], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let z = 1; z < C; z++) for (let y = 1; y < C; y++) for (let x = 0; x < C; x++) { const i0 = D(x, y, z) < 0, i1 = D(x + 1, y, z) < 0; if (i0 === i1) continue; const q = [V(x, y - 1, z - 1), V(x, y, z - 1), V(x, y, z), V(x, y - 1, z)]; i0 ? quad(q[3], q[2], q[1], q[0]) : quad(...q); }
  for (let z = 1; z < C; z++) for (let y = 0; y < C; y++) for (let x = 1; x < C; x++) { const i0 = D(x, y, z) < 0, i1 = D(x, y + 1, z) < 0; if (i0 === i1) continue; const q = [V(x - 1, y, z - 1), V(x - 1, y, z), V(x, y, z), V(x, y, z - 1)]; i0 ? quad(q[3], q[2], q[1], q[0]) : quad(...q); }
  for (let z = 0; z < C; z++) for (let y = 1; y < C; y++) for (let x = 1; x < C; x++) { const i0 = D(x, y, z) < 0, i1 = D(x, y, z + 1) < 0; if (i0 === i1) continue; const q = [V(x - 1, y - 1, z), V(x, y - 1, z), V(x, y, z), V(x - 1, y, z)]; i0 ? quad(q[3], q[2], q[1], q[0]) : quad(...q); }
  return m;
}
