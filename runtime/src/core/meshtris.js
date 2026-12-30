// bbops live — a model as triangles for the wire "mesh" (graph/mesh.js): what readGltfObjects gives, laid into the grids
// that the runtime writes once (core/meshes.js). Pure: it runs in the worker of the models, and in Node for the tests.
//
// The layout is the contract of the wire (CONCEPT.md, the table of wire types; plan/geometry-27-dec-2026.md):
//
//   tri  TRI_CELLS texels per triangle, TRI_ACROSS triangles in a row (rgba32float), in the space of its mesh:
//        0 a.xyz, material   1 b.xyz, 0   2 c.xyz, 0
//        3 normal of a and b, as the file has them (octahedral, two numbers each; without normals in the file: of the
//        face)   4 normal of c, smooth normal of a
//        5 smooth normals of b and c (the corners welded where they lie on each other)
//        6 uv of a and b   7 uv of c, the colour of the corners (r g b of 0 to 255 in one number), 0
//   obj  OBJ_CELLS texels per object, OBJ_ACROSS in a row:
//        0-2 the rows of its transform (from its mesh to the model, the model in a box with its longest side 1 around
//        0, y downwards)   3 its first triangle, how many, where it starts in the count of the wire, 0
//        4-6 the rows of the transform of its normals   7 its number (from 1), the number of its parent (0 for none), 0, 0
//   mat  MAT_CELLS texels per material (a slot is -1 where it has no such picture):
//        0 colour r g b a (linear light)   1 rough, metal, the slot of its picture, the slot of its normal map
//        2 the light it gives of itself (r g b, linear), the slot of that picture   3 the scale of its normal map, 0, 0, 0
//   tex  the pictures in TEX_SLOTS squares of TEX_SLOT texels, in linear light (half floats); a normal map as it is
//   cdf  CDF_ACROSS triangles in a row, one number each (r32float in .x of rgba32float): the area of the triangles of the
//        wire up to and with this one, the whole model being 1 (for Scatter on Surface: a place on the surface is a
//        triangle as likely as it is large, and then a place in it)
//   glow the parts that glow, brightest first (see GLOW_CELLS below)

import { half } from './meshvolume.js';

export const TRI_CELLS = 8, TRI_ACROSS = 512;
export const OBJ_CELLS = 8, OBJ_ACROSS = 512, OBJ_MOST = 4096;
export const MAT_CELLS = 4, MAT_MOST = 256;
export const MAT_SLOTS = [6, 7, 11]; // where in the numbers of a material its slots are (core/meshes.js counts them on)
export const TEX_SLOT = 256, TEX_SIDE = 4, TEX_SLOTS = TEX_SIDE * TEX_SIDE; // a picture of 1024 by 1024 texels in all
export const triGrid = (most) => [TRI_CELLS * TRI_ACROSS, Math.ceil(most / TRI_ACROSS)];
export const objGrid = () => [OBJ_CELLS * OBJ_ACROSS, OBJ_MOST / OBJ_ACROSS];
export const matGrid = () => [MAT_CELLS * MAT_MOST, 1];
export const texGrid = () => [TEX_SLOT * TEX_SIDE, TEX_SLOT * TEX_SIDE];
export const CDF_ACROSS = 1024;
// glow  GLOW_CELLS texels per part that glows, GLOW_MOST in one row: 0 its middle (x y z), how large (the root of its
//       area)   1 its light (r g b, linear: emission times its strength), 1
export const GLOW_CELLS = 2, GLOW_MOST = 8;
export const glowGrid = () => [GLOW_CELLS * GLOW_MOST, 1];
export const cdfGrid = (most) => [CDF_ACROSS, Math.ceil(most / CDF_ACROSS)];

const toLight = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const LIGHT = Float32Array.from({ length: 256 }, (_, i) => toLight(i / 255));

// A direction of length 1 as two numbers from -1 to 1 (octahedral).
function oct(x, y, z) {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z);
  if (!(l > 0)) return [0, 0];
  let u = x / l, v = y / l;
  if (z < 0) { const pu = u; u = (1 - Math.abs(v)) * Math.sign(pu || 1); v = (1 - Math.abs(pu)) * Math.sign(v || 1); }
  return [u, v];
}
// Column-major 4 by 4.
function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
// The transform of the normals: the inverse of the upper 3 by 3, turned over (rows of it, as the kernel reads them).
function normalRows(m) {
  const a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], i = m[10];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C || 1;
  // inverse transposed = cofactor matrix / det
  return [[A / det, B / det, C / det], [-(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det], [(b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det]];
}
// The corners of a mesh that lie on each other share one normal: the faces around them, by their area.
function welded(mesh) {
  const { corners: P, indices: I } = mesh, n = P.length / 3, out = new Float32Array(n * 3), key = new Map(), at = new Int32Array(n);
  let lo = Infinity, hi = -Infinity;
  for (let v = 0; v < P.length; v++) { lo = Math.min(lo, P[v]); hi = Math.max(hi, P[v]); }
  const q = 1e5 / ((hi - lo) || 1);
  for (let v = 0; v < n; v++) {
    const k = `${Math.round(P[v * 3] * q)} ${Math.round(P[v * 3 + 1] * q)} ${Math.round(P[v * 3 + 2] * q)}`;
    if (!key.has(k)) key.set(k, key.size);
    at[v] = key.get(k);
  }
  const sum = new Float32Array(key.size * 3);
  for (let t = 0; t < I.length; t += 3) {
    const ia = I[t] * 3, ib = I[t + 1] * 3, ic = I[t + 2] * 3;
    const ux = P[ib] - P[ia], uy = P[ib + 1] - P[ia + 1], uz = P[ib + 2] - P[ia + 2], vx = P[ic] - P[ia], vy = P[ic + 1] - P[ia + 1], vz = P[ic + 2] - P[ia + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; // (twice the area long)
    for (const v of [I[t], I[t + 1], I[t + 2]]) { sum[at[v] * 3] += nx; sum[at[v] * 3 + 1] += ny; sum[at[v] * 3 + 2] += nz; }
  }
  for (let v = 0; v < n; v++) {
    const x = sum[at[v] * 3], y = sum[at[v] * 3 + 1], z = sum[at[v] * 3 + 2], l = Math.hypot(x, y, z) || 1;
    out[v * 3] = x / l; out[v * 3 + 1] = y / l; out[v * 3 + 2] = z / l;
  }
  return out;
}

// model: what readGltfObjects gives; pictures[i]: { w, h, data } (RGBA bytes) or null; most: how many triangles the grid holds.
// Gives the four grids (only the rows that hold something), and what the runtime and the studio need to know of the model.
export function meshTris(model, most, pictures = []) {
  const { meshes, objects, materials } = model;
  const F = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; // y downwards, as the canvas has it
  const world = objects.map((o) => mul(F, o.matrix));
  // The box of the whole model, its longest side 1 around 0 (as Mesh In makes its volume: meshvolume.js).
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  objects.forEach((o, k) => {
    const P = meshes[o.mesh].corners, m = world[k];
    for (let v = 0; v < P.length; v += 3) for (let r = 0; r < 3; r++) {
      const x = m[r] * P[v] + m[4 + r] * P[v + 1] + m[8 + r] * P[v + 2] + m[12 + r];
      if (x < lo[r]) lo[r] = x; if (x > hi[r]) hi[r] = x;
    }
  });
  const long = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, mid = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
  const S = [1 / long, 0, 0, 0, 0, 1 / long, 0, 0, 0, 0, 1 / long, 0, -mid[0] / long, -mid[1] / long, -mid[2] / long, 1];

  // The triangles of every mesh once, as far as the grid holds them.
  const starts = [];
  let stored = 0;
  for (const m of meshes) { starts.push(stored); stored += m.indices.length / 3; }
  const kept = Math.min(stored, most);
  const W = TRI_CELLS * TRI_ACROSS, triRows = Math.max(1, Math.ceil(kept / TRI_ACROSS)), tri = new Float32Array(W * triRows * 4);
  meshes.forEach((m, mi) => {
    const smooth = welded(m), N = m.normals, given = N.some((x) => x !== 0);
    for (let t = 0; t < m.indices.length / 3; t++) {
      const j = starts[mi] + t;
      if (j >= kept) return;
      const o = ((j / TRI_ACROSS | 0) * W + (j % TRI_ACROSS) * TRI_CELLS) * 4, c = [m.indices[t * 3], m.indices[t * 3 + 1], m.indices[t * 3 + 2]];
      for (let k = 0; k < 3; k++) { tri[o + k * 4] = m.corners[c[k] * 3]; tri[o + k * 4 + 1] = m.corners[c[k] * 3 + 1]; tri[o + k * 4 + 2] = m.corners[c[k] * 3 + 2]; }
      tri[o + 3] = Math.min(m.materials[t], MAT_MOST - 1); // (a file with more materials than the table holds: the last one)
      // (a file without normals is flat: the glTF spec says so; the face as its corners turn, counter-clockwise in front)
      const P = m.corners, ux = P[c[1] * 3] - P[c[0] * 3], uy = P[c[1] * 3 + 1] - P[c[0] * 3 + 1], uz = P[c[1] * 3 + 2] - P[c[0] * 3 + 2];
      const vx = P[c[2] * 3] - P[c[0] * 3], vy = P[c[2] * 3 + 1] - P[c[0] * 3 + 1], vz = P[c[2] * 3 + 2] - P[c[0] * 3 + 2];
      const face = given ? null : oct(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      const fileN = c.map((v) => (given ? oct(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) : face));
      const weldN = c.map((v) => oct(smooth[v * 3], smooth[v * 3 + 1], smooth[v * 3 + 2]));
      tri.set([...fileN[0], ...fileN[1]], o + 12); tri.set([...fileN[2], ...weldN[0]], o + 16); tri.set([...weldN[1], ...weldN[2]], o + 20);
      tri.set([m.uvs[c[0] * 2], m.uvs[c[0] * 2 + 1], m.uvs[c[1] * 2], m.uvs[c[1] * 2 + 1]], o + 24);
      const avg = (k) => Math.round(Math.min(1, Math.max(0, (m.colors[c[0] * 3 + k] + m.colors[c[1] * 3 + k] + m.colors[c[2] * 3 + k]) / 3)) * 255);
      tri.set([m.uvs[c[2] * 2], m.uvs[c[2] * 2 + 1], avg(0) * 65536 + avg(1) * 256 + avg(2), 0], o + 28);
    }
  });

  // The objects: each draws the triangles of its mesh, one after the other in the count of the wire.
  const shown = Math.min(objects.length, OBJ_MOST), OW = OBJ_CELLS * OBJ_ACROSS, objRows = Math.max(1, Math.ceil(shown / OBJ_ACROSS)), obj = new Float32Array(OW * objRows * 4);
  let drawn = 0;
  for (let k = 0; k < shown; k++) {
    const o = objects[k], m = mul(S, world[k]), first = starts[o.mesh], count = Math.max(0, Math.min(meshes[o.mesh].indices.length / 3, kept - first));
    const at = ((k / OBJ_ACROSS | 0) * OW + (k % OBJ_ACROSS) * OBJ_CELLS) * 4, nr = normalRows(world[k]);
    for (let r = 0; r < 3; r++) obj.set([m[r], m[4 + r], m[8 + r], m[12 + r]], at + r * 4);
    obj.set([first, count, drawn, 0], at + 12);
    // (and in w the middle of the box of its mesh, where the model is: objectpick.js "place")
    const P = meshes[o.mesh].corners, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let v = 0; v < P.length; v += 3) for (let r = 0; r < 3; r++) { lo[r] = Math.min(lo[r], P[v + r]); hi[r] = Math.max(hi[r], P[v + r]); }
    const mc = P.length ? lo.map((x, r) => (x + hi[r]) / 2) : [0, 0, 0];
    for (let r = 0; r < 3; r++) obj.set([...nr[r], m[r] * mc[0] + m[4 + r] * mc[1] + m[8 + r] * mc[2] + m[12 + r]], at + 16 + r * 4);
    obj.set([k + 1, o.parent + 1, 0, 0], at + 28);
    drawn += count;
  }
  obj[30] = shown; obj[31] = drawn; // (the first object also says how many there are, and how many triangles they draw)

  // The area of the triangles as they are drawn (each object with its own transform), added up, the whole being 1.
  const cdfRows = Math.max(1, Math.ceil(Math.min(drawn, most) / CDF_ACROSS)), cdf = new Float32Array(CDF_ACROSS * cdfRows * 4);
  {
    let sum = 0, j = 0;
    const P = new Float64Array(9);
    for (let k = 0; k < shown && j < most; k++) {
      const o = objects[k], m = world[k], mesh = meshes[o.mesh], first = starts[o.mesh], count = Math.max(0, Math.min(mesh.indices.length / 3, kept - first));
      for (let t = 0; t < count && j < most; t++, j++) {
        for (let c = 0; c < 3; c++) {
          const v = mesh.indices[t * 3 + c] * 3, x = mesh.corners[v], y = mesh.corners[v + 1], z = mesh.corners[v + 2];
          for (let r = 0; r < 3; r++) P[c * 3 + r] = m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r];
        }
        const ux = P[3] - P[0], uy = P[4] - P[1], uz = P[5] - P[2], vx = P[6] - P[0], vy = P[7] - P[1], vz = P[8] - P[2];
        sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
        cdf[j * 4] = sum;
      }
    }
    for (let i = 0; i < j; i++) cdf[i * 4] = sum > 0 ? cdf[i * 4] / sum : (i + 1) / j;
    for (let i = j; i < cdf.length / 4; i++) cdf[i * 4] = 2; // (past the last one: never chosen)
  }

  // The parts that glow (meshglow.js): for every object the triangles whose material gives light of itself, the middle
  // of them by area, how large they are and the mean of their light; the GLOW_MOST brightest of the model (light times
  // area), brightest first. In the box of the model, as the objects are.
  const glow = new Float32Array(GLOW_CELLS * GLOW_MOST * 4), parts = [];
  {
    const P = new Float64Array(9);
    for (let k = 0; k < shown; k++) {
      const o = objects[k], m = mul(S, world[k]), mesh = meshes[o.mesh], count = Math.min(mesh.indices.length / 3, Math.max(0, kept - starts[o.mesh]));
      let area = 0; const mid = [0, 0, 0], light = [0, 0, 0];
      for (let t = 0; t < count; t++) {
        const g = materials[Math.min(mesh.materials[t], MAT_MOST - 1)]?.glow;
        if (!g || !(Math.max(g[0], g[1], g[2]) > 0)) continue;
        for (let c = 0; c < 3; c++) {
          const v = mesh.indices[t * 3 + c] * 3, x = mesh.corners[v], y = mesh.corners[v + 1], z = mesh.corners[v + 2];
          for (let r = 0; r < 3; r++) P[c * 3 + r] = m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r];
        }
        const ux = P[3] - P[0], uy = P[4] - P[1], uz = P[5] - P[2], vx = P[6] - P[0], vy = P[7] - P[1], vz = P[8] - P[2];
        const a = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 || 1e-12;
        area += a;
        for (let r = 0; r < 3; r++) { mid[r] += a * (P[r] + P[3 + r] + P[6 + r]) / 3; light[r] += a * g[r]; }
      }
      if (area > 0) parts.push({ mid: mid.map((x) => x / area), light: light.map((x) => x / area), area, power: area * (0.2126 * light[0] + 0.7152 * light[1] + 0.0722 * light[2]) / area });
    }
    parts.sort((a, b) => b.power - a.power);
    parts.slice(0, GLOW_MOST).forEach((g, j) => glow.set([...g.mid, Math.sqrt(g.area), ...g.light, 1], j * GLOW_CELLS * 4));
  }

  // The materials, and their pictures in slots of a square.
  const slots = new Map(), MW = MAT_CELLS * MAT_MOST, mat = new Float32Array(MW * 4);
  // (a slot for every picture as it is read: in light, or as it is for a normal map)
  const slotOf = (im, raw) => {
    if (!(im >= 0) || !pictures[im]) return -1;
    const key = im + (raw ? ' raw' : '');
    if (!slots.has(key) && slots.size < TEX_SLOTS) slots.set(key, slots.size);
    return slots.has(key) ? slots.get(key) : -1;
  };
  const looks = { metal: false, maps: false }; // (what a ray that meets them needs of their materials: core/meshlooks.js)
  materials.slice(0, MAT_MOST).forEach((m, k) => {
    const glow = m.glow || [0, 0, 0];
    if (m.metal > 0) looks.metal = true;
    if (slotOf(m.normals ?? -1, true) >= 0) looks.maps = true;
    mat.set([m.color[0], m.color[1], m.color[2], m.color[3] ?? 1, Math.min(1, Math.max(0.05, m.rough)), Math.min(1, Math.max(0, m.metal)), slotOf(m.texture, false), slotOf(m.normals ?? -1, true),
      glow[0], glow[1], glow[2], slotOf(m.glows ?? -1, false), m.bumps ?? 1, 0, 0, 0], k * MAT_CELLS * 4);
  });
  let tex = null;
  if (slots.size) {
    const side = TEX_SLOT * TEX_SIDE;
    tex = new Uint16Array(side * side * 4);
    for (const [key, slot] of slots) {
      const raw = key.endsWith(' raw'), { w, h, data } = pictures[parseInt(key, 10)], ox = (slot % TEX_SIDE) * TEX_SLOT, oy = (slot / TEX_SIDE | 0) * TEX_SLOT;
      const of = raw ? (v) => v / 255 : (v) => LIGHT[v];
      for (let y = 0; y < TEX_SLOT; y++) for (let x = 0; x < TEX_SLOT; x++) {
        // (the nearest texel of the picture: a palette of a low-poly model keeps its hard steps)
        const sx = Math.min(w - 1, Math.floor((x + 0.5) / TEX_SLOT * w)), sy = Math.min(h - 1, Math.floor((y + 0.5) / TEX_SLOT * h)), s = (sy * w + sx) * 4, d = ((oy + y) * side + ox + x) * 4;
        tex[d] = half(of(data[s])); tex[d + 1] = half(of(data[s + 1])); tex[d + 2] = half(of(data[s + 2])); tex[d + 3] = half(data[s + 3] / 255);
      }
    }
  }
  return {
    tri, triRows, obj, objRows, mat, tex, cdf, cdfRows, glow, looks, glows: Math.min(parts.length, GLOW_MOST), pictures: slots.size, drawn, stored, kept, objects: shown,
    names: objects.slice(0, shown).map((o) => o.name), parents: objects.slice(0, shown).map((o) => o.parent), paths: objects.slice(0, shown).map((o) => o.path || [o.name]),
    extent: [0, 1, 2].map((k) => (hi[k] - lo[k]) / long),
  };
}
