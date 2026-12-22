// bbops live — triangles become a volume: the distance to their surface in a box of n x n x n cells, with the colour of
// the surface beside it (Mesh In, meshes.js). Worked out once per model and size, in a worker.
//
// The box is a cube around the model, its middle at 0 and its sides from -0.5 to 0.5; the longest side of the model
// fills it but for a margin of three cells. Every cell holds, as four numbers in half precision:
//
//   x    the distance to the surface, in sides of the box (1 is the width of the box), below 0 inside
//   yzw  the colour of the nearest place of the surface (as a colour of the graph: not linear), near the surface only
//
// laid out as an atlas of slices, as volume.js keeps a volume (every layer of z a tile, rows of "cols" tiles).
//
// How:
//   1. near the surface (two cells) the distance to the nearest triangle, exact, and its colour there
//   2. which cells are inside: along every line of cells through the box, x, y and z, every crossing of a triangle turns
//      inside into outside; two of the three directions decide, so a small hole in the model does not leak far
//   3. further away the distance to the nearest cell right at the surface, plus how far that one is (a distance
//      transform, three passes): never longer than the true one, as a ray needs it, and at most half a cell shorter
//
// Pure: no browser in it, so the tests run it in Node.

export const atlasOf = (n) => { const cols = Math.ceil(Math.sqrt(n)); return { n, cols, size: [cols * n, Math.ceil(n / cols) * n] }; };
const BAND = 2; // cells around the surface where the distance and the colour are exact
const FAR = 1e20;
const SEED = 0.8; // cells this near the surface are where the distance further away starts from

// model: what readGltf gives; pictures[i]: { w, h, data } (RGBA bytes) or null. Gives { data: Uint16Array, n, cols, size, extent }.
// extent: the size of the model along x, y and z, in sides of the box.
export function meshVolume(model, n, pictures = []) {
  const { positions, looks } = model;
  let { indices, colors, uvs, materials } = model;
  const corners = positions.length / 3;
  // Into cells: the middle of cell i lies at i.
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < corners; v++) for (let k = 0; k < 3; k++) { const x = positions[v * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  const long = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
  const fill = (n - 6) / n, s = fill / long, mid = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
  let P = new Float32Array(corners * 3);
  for (let v = 0; v < corners; v++) for (let k = 0; k < 3; k++) P[v * 3 + k] = ((positions[v * 3 + k] - mid[k]) * s + 0.5) * n - 0.5;
  // Where the model says how its surface faces at the corners, the triangles are curved along (smooth over large ones).
  if (model.normals?.some((x) => x !== 0)) ({ P, indices, colors, uvs, materials } = curved(P, model));
  const tris = indices.length / 3;

  const N2 = n * n, N3 = N2 * n, at = (x, y, z) => x + y * n + z * N2;
  const d2 = new Float32Array(N3).fill(FAR);
  const { cols, size } = atlasOf(n), W = size[0];
  const out = new Uint16Array(size[0] * size[1] * 4);
  const texel = (x, y, z) => (((z / cols | 0) * n + y) * W + (z % cols) * n + x) * 4;

  // ---- 1. near the surface
  const hit = { u: 0, v: 0, w: 0 };
  const rgb = [0, 0, 0];
  for (let t = 0; t < tris; t++) {
    const ia = indices[t * 3], ib = indices[t * 3 + 1], ic = indices[t * 3 + 2];
    const ax = P[ia * 3], ay = P[ia * 3 + 1], az = P[ia * 3 + 2], bx = P[ib * 3], by = P[ib * 3 + 1], bz = P[ib * 3 + 2], cx = P[ic * 3], cy = P[ic * 3 + 1], cz = P[ic * 3 + 2];
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const area = Math.hypot(nx, ny, nz);
    if (!(area > 1e-12)) continue;
    nx /= area; ny /= area; nz /= area;
    const b0 = [Math.min(ax, bx, cx), Math.min(ay, by, cy), Math.min(az, bz, cz)].map((v) => Math.max(0, Math.ceil(v - BAND)));
    const b1 = [Math.max(ax, bx, cx), Math.max(ay, by, cy), Math.max(az, bz, cz)].map((v) => Math.min(n - 1, Math.floor(v + BAND)));
    // Along the axis the triangle faces most, only the cells near its plane.
    const nv = [nx, ny, nz], k = Math.abs(nx) >= Math.abs(ny) && Math.abs(nx) >= Math.abs(nz) ? 0 : Math.abs(ny) >= Math.abs(nz) ? 1 : 2;
    const i = (k + 1) % 3, j = (k + 2) % 3, a = [ax, ay, az], reach = BAND / Math.abs(nv[k]);
    const look = looks[materials[t]] || looks[looks.length - 1], pic = look.texture >= 0 ? pictures[look.texture] : null;
    const q = [0, 0, 0];
    for (let qi = b0[i]; qi <= b1[i]; qi++) for (let qj = b0[j]; qj <= b1[j]; qj++) {
      const c = a[k] - (nv[i] * (qi - a[i]) + nv[j] * (qj - a[j])) / nv[k];
      const k0 = Math.max(b0[k], Math.ceil(c - reach)), k1 = Math.min(b1[k], Math.floor(c + reach));
      q[i] = qi; q[j] = qj;
      for (let qk = k0; qk <= k1; qk++) {
        q[k] = qk;
        const e = nearest(q[0], q[1], q[2], ax, ay, az, bx, by, bz, cx, cy, cz, hit);
        if (e > BAND * BAND) continue;
        const v = at(q[0], q[1], q[2]);
        if (e >= d2[v]) continue;
        d2[v] = e;
        colourAt(rgb, hit, ia, ib, ic, colors, uvs, look, pic);
        const o = texel(q[0], q[1], q[2]);
        out[o + 1] = half(rgb[0]); out[o + 2] = half(rgb[1]); out[o + 3] = half(rgb[2]);
      }
    }
  }

  // ---- 2. inside or outside
  const votes = new Uint8Array(N3), flip = new Uint8Array(N3);
  const step = [1, n, N2];
  for (let k = 0; k < 3; k++) {
    flip.fill(0);
    const i = (k + 1) % 3, j = (k + 2) % 3;
    // (the lines go a little beside the middles of the cells: so a line never runs exactly through a corner or an edge)
    const ei = 0.0001234, ej = 0.0000771;
    for (let t = 0; t < tris; t++) {
      const v3 = [indices[t * 3], indices[t * 3 + 1], indices[t * 3 + 2]];
      const pi = v3.map((v) => P[v * 3 + i]), pj = v3.map((v) => P[v * 3 + j]), pk = v3.map((v) => P[v * 3 + k]);
      const den = (pj[1] - pj[2]) * (pi[0] - pi[2]) + (pi[2] - pi[1]) * (pj[0] - pj[2]);
      if (Math.abs(den) < 1e-12) continue;
      const i0 = Math.max(0, Math.ceil(Math.min(...pi) - ei)), i1 = Math.min(n - 1, Math.floor(Math.max(...pi) - ei));
      const j0 = Math.max(0, Math.ceil(Math.min(...pj) - ej)), j1 = Math.min(n - 1, Math.floor(Math.max(...pj) - ej));
      for (let qi = i0; qi <= i1; qi++) for (let qj = j0; qj <= j1; qj++) {
        const x = qi + ei, y = qj + ej;
        const w0 = ((pj[1] - pj[2]) * (x - pi[2]) + (pi[2] - pi[1]) * (y - pj[2])) / den;
        const w1 = ((pj[2] - pj[0]) * (x - pi[2]) + (pi[0] - pi[2]) * (y - pj[2])) / den;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const cross = w0 * pk[0] + w1 * pk[1] + w2 * pk[2], first = Math.max(0, Math.ceil(cross));
        if (first >= n) continue;
        const q = [0, 0, 0]; q[i] = qi; q[j] = qj; q[k] = first;
        flip[at(q[0], q[1], q[2])] ^= 1;
      }
    }
    // Along every line: inside after an odd number of crossings.
    const s = step[k], si = step[i], sj = step[j];
    for (let qi = 0; qi < n; qi++) for (let qj = 0; qj < n; qj++) {
      let inside = 0, v = qi * si + qj * sj;
      for (let qk = 0; qk < n; qk++, v += s) { inside ^= flip[v]; votes[v] += inside; }
    }
  }

  // ---- 3. further away
  // (from the cells nearest the surface only: the squares of a distance and of the way to it add up to less than the
  // two together, so the further from the surface a cell is that it starts from, the shorter what comes out)
  const D = new Float32Array(N3);
  for (let v = 0; v < N3; v++) D[v] = d2[v] <= SEED * SEED ? d2[v] : FAR;
  const f = new Float64Array(n), g = new Float64Array(n), z = new Float64Array(n + 1), vv = new Int32Array(n);
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3, j = (k + 2) % 3, s = step[k];
    for (let qi = 0; qi < n; qi++) for (let qj = 0; qj < n; qj++) {
      const base = qi * step[i] + qj * step[j];
      for (let q = 0; q < n; q++) f[q] = D[base + q * s];
      transform(f, g, n, z, vv);
      for (let q = 0; q < n; q++) D[base + q * s] = g[q];
    }
  }
  for (let zz = 0; zz < n; zz++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = at(x, y, zz), e = d2[v] < FAR ? d2[v] : D[v];
    out[texel(x, y, zz)] = half((votes[v] >= 2 ? -1 : 1) * Math.sqrt(e) / n);
  }
  return { data: out, n, cols, size, extent: [0, 1, 2].map((k) => (hi[k] - lo[k]) * s), triangles: tris };
}

// Triangles that are curved as the way they face at their corners says (PN triangles, Vlachos and others 2001), cut into
// pieces of about two cells. A corner without a way it faces keeps its triangle flat; one that is flat at all three stays
// one piece. P: the corners in cells. Colours and places in the picture go along straight.
function curved(P, { indices, colors, uvs, materials, normals: N }) {
  const pos = [], col = [], uv = [], idx = [], mat = [];
  const get = (a, i, k) => [a[i * k], a[i * k + 1], a[i * k + 2]];
  for (let t = 0; t < indices.length / 3; t++) {
    const c = [indices[t * 3], indices[t * 3 + 1], indices[t * 3 + 2]], p = c.map((i) => get(P, i, 3));
    const face = cross(sub(p[1], p[0]), sub(p[2], p[0])), fl = Math.hypot(...face) || 1;
    const nr = c.map((i) => { const v = get(N, i, 3); return v[0] || v[1] || v[2] ? v : face.map((x) => x / fl); });
    const flat = nr.every((v) => Math.abs(dot(v, face) / fl) > 0.9999);
    const long = Math.max(len(sub(p[1], p[0])), len(sub(p[2], p[1])), len(sub(p[0], p[2])));
    const L = flat ? 1 : Math.max(1, Math.min(16, Math.ceil(long / 2)));
    // The control points of the patch.
    const w = (i, j) => dot(sub(p[j], p[i]), nr[i]);
    const edge = (i, j) => p[i].map((x, k) => (2 * x + p[j][k] - w(i, j) * nr[i][k]) / 3);
    const b210 = edge(0, 1), b120 = edge(1, 0), b021 = edge(1, 2), b012 = edge(2, 1), b102 = edge(2, 0), b201 = edge(0, 2);
    const E = [0, 1, 2].map((k) => (b210[k] + b120[k] + b021[k] + b012[k] + b102[k] + b201[k]) / 6), V = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3);
    const b111 = E.map((x, k) => x + (x - V[k]) / 2);
    const base = pos.length / 3, at = (i, j) => base + (i * (2 * L + 3 - i)) / 2 + j; // row i has L + 1 - i corners
    for (let i = 0; i <= L; i++) for (let j = 0; j <= L - i; j++) {
      const u = j / L, v = i / L, a = 1 - u - v; // a: of corner 0, u: of 1, v: of 2
      for (let k = 0; k < 3; k++) pos.push(flat ? a * p[0][k] + u * p[1][k] + v * p[2][k] : p[0][k] * a * a * a + p[1][k] * u * u * u + p[2][k] * v * v * v + 3 * (b210[k] * a * a * u + b120[k] * a * u * u + b201[k] * a * a * v + b021[k] * u * u * v + b102[k] * a * v * v + b012[k] * u * v * v) + 6 * b111[k] * a * u * v);
      for (let k = 0; k < 3; k++) col.push(a * colors[c[0] * 3 + k] + u * colors[c[1] * 3 + k] + v * colors[c[2] * 3 + k]);
      for (let k = 0; k < 2; k++) uv.push(a * uvs[c[0] * 2 + k] + u * uvs[c[1] * 2 + k] + v * uvs[c[2] * 2 + k]);
    }
    for (let i = 0; i < L; i++) for (let j = 0; j < L - i; j++) {
      idx.push(at(i, j), at(i, j + 1), at(i + 1, j)); mat.push(materials[t]);
      if (j < L - i - 1) { idx.push(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); mat.push(materials[t]); }
    }
  }
  return { P: new Float32Array(pos), indices: new Uint32Array(idx), colors: new Float32Array(col), uvs: new Float32Array(uv), materials: new Uint16Array(mat) };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The squared distance from a place to a triangle, and in hit where on it (Ericson, Real-Time Collision Detection 5.1.5).
function nearest(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz, hit) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let u, v, w;
  if (d1 <= 0 && d2 <= 0) { u = 1; v = 0; w = 0; } else {
    const bpx = px - bx, bpy = py - by, bpz = pz - bz;
    const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { u = 0; v = 1; w = 0; } else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { const t = d1 / (d1 - d3); u = 1 - t; v = t; w = 0; } else {
        const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
        const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { u = 0; v = 0; w = 1; } else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { const t = d2 / (d2 - d6); u = 1 - t; v = 0; w = t; } else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const t = (d4 - d3) / ((d4 - d3) + (d5 - d6)); u = 0; v = 1 - t; w = t; } else {
              const k = 1 / (va + vb + vc); v = vb * k; w = vc * k; u = 1 - v - w;
            }
          }
        }
      }
    }
  }
  hit.u = u; hit.v = v; hit.w = w;
  const qx = u * ax + v * bx + w * cx - px, qy = u * ay + v * by + w * cy - py, qz = u * az + v * bz + w * cz - pz;
  return qx * qx + qy * qy + qz * qz;
}

const toLight = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLight = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const LIGHT = Float32Array.from({ length: 256 }, (_, i) => toLight(i / 255));
// The colour of the surface at hit: the colours of the corners times its picture, in linear light, given as a colour of the graph.
function colourAt(rgb, hit, ia, ib, ic, colors, uvs, look, pic) {
  let tex = null;
  if (pic) {
    const u = hit.u * uvs[ia * 2] + hit.v * uvs[ib * 2] + hit.w * uvs[ic * 2], v = hit.u * uvs[ia * 2 + 1] + hit.v * uvs[ib * 2 + 1] + hit.w * uvs[ic * 2 + 1];
    tex = sample(pic, u, v);
  }
  for (let k = 0; k < 3; k++) {
    const c = hit.u * colors[ia * 3 + k] + hit.v * colors[ib * 3 + k] + hit.w * colors[ic * 3 + k];
    rgb[k] = Math.min(1, Math.max(0, fromLight(Math.max(0, c) * (tex ? tex[k] : 1))));
  }
}
// A picture between its pixels, repeated beyond its sides, in linear light.
const texelRgb = [0, 0, 0];
function sample({ w, h, data }, u, v) {
  const x = (u - Math.floor(u)) * w - 0.5, y = (v - Math.floor(v)) * h - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
  const px = (a, b) => (((b % h) + h) % h * w + ((a % w) + w) % w) * 4;
  const p00 = px(x0, y0), p10 = px(x0 + 1, y0), p01 = px(x0, y0 + 1), p11 = px(x0 + 1, y0 + 1);
  for (let k = 0; k < 3; k++) {
    texelRgb[k] = (LIGHT[data[p00 + k]] * (1 - tx) + LIGHT[data[p10 + k]] * tx) * (1 - ty) + (LIGHT[data[p01 + k]] * (1 - tx) + LIGHT[data[p11 + k]] * tx) * ty;
  }
  return texelRgb;
}

// The distance transform of one line (Felzenszwalb and Huttenlocher): g[q] = min over p of (q - p)^2 + f[p].
function transform(f, g, n, z, v) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    if (f[q] >= FAR) continue;
    if (f[v[0]] >= FAR) { v[0] = q; continue; }
    let s;
    for (;;) {
      const p = v[k];
      s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p);
      if (s <= z[k] && k > 0) k--; else break;
    }
    if (s <= z[k]) { v[k] = q; z[k + 1] = Infinity; continue; } // (k is 0 here: q lies under the first one everywhere)
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  if (f[v[0]] >= FAR) { for (let q = 0; q < n; q++) g[q] = FAR; return; }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const d = q - v[k];
    g[q] = d * d + f[v[k]];
  }
}

// A number as the bits of a half float (rounded to nearest).
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function half(x) {
  f32[0] = x;
  const b = u32[0], sign = (b >>> 16) & 0x8000, e = ((b >>> 23) & 0xff) - 127 + 15, m = b & 0x7fffff;
  if (e >= 31) return sign | 0x7bff; // (the largest there is, never infinity)
  if (e <= 0) {
    if (e < -10) return sign;
    const mm = (m | 0x800000) >> (1 - e);
    return sign | ((mm + 0x1000) >> 13);
  }
  return sign | ((e << 10) + ((m + 0x1000) >> 13));
}
export function unhalf(h) {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  if (e === 0) return s * m * 2 ** -24;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}
