// bbops live — a tree of boxes over the triangles of a Mesh In (a BVH), so a ray of a Shade meets the triangles
// themselves in place of walking the baked volume ("rays" on triangles, meshin.js; rays.js asks it).
//
// Built with the surface area heuristic over 16 bins of the middles of the triangles, at most 4 triangles a leaf, and
// laid out depth first with a "skip" per node: the node to go on with when a ray misses this one (or is done with its
// leaf). So a ray walks the tree without a stack, which keeps the kernel free of arrays (WebGL2, the D3D compiler).
// Measured first in tools/measure/bvhproto.mjs (plan/geometry-27-dec-2026.md). Pure: no browser in it.

import { TRI_CELLS, TRI_ACROSS, OBJ_CELLS, OBJ_ACROSS } from './meshtris.js';

const BINS = 16, LEAF = 4;

// pos: Float32Array of corners (x, y, z), idx: Uint32Array, three a triangle. Gives
//   nodes: Float32Array, 8 numbers a node: min xyz, skip; max xyz, leaf (0: inside, else 1 + first * 4 + count - 1)
//   tris:  Float32Array, 12 numbers a triangle in the order of the leaves: a xyz, 0; b xyz, 0; c xyz, 0
export function buildBVH(pos, idx) {
  const n = idx.length / 3;
  const lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), mid = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const a = pos[idx[t * 3] * 3 + k], b = pos[idx[t * 3 + 1] * 3 + k], c = pos[idx[t * 3 + 2] * 3 + k];
    lo[t * 3 + k] = Math.min(a, b, c); hi[t * 3 + k] = Math.max(a, b, c); mid[t * 3 + k] = (a + b + c) / 3;
  }
  const order = new Uint32Array(n); for (let t = 0; t < n; t++) order[t] = t;
  const out = [];
  const area = (x0, y0, z0, x1, y1, z1) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; return dx < 0 ? 0 : 2 * (dx * dy + dy * dz + dz * dx); };
  const binLo = new Float64Array(BINS * 3), binHi = new Float64Array(BINS * 3), binN = new Int32Array(BINS);
  const accA = new Float64Array(BINS), accN = new Int32Array(BINS);
  let depth = 0;
  function node(first, count, level) {
    depth = Math.max(depth, level);
    const me = out.length; out.push(null);
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], m = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = first; i < first + count; i++) {
      const t = order[i];
      for (let k = 0; k < 3; k++) {
        b[k] = Math.min(b[k], lo[t * 3 + k]); b[k + 3] = Math.max(b[k + 3], hi[t * 3 + k]);
        m[k] = Math.min(m[k], mid[t * 3 + k]); m[k + 3] = Math.max(m[k + 3], mid[t * 3 + k]);
      }
    }
    const leaf = () => { out[me] = { b, leaf: 1 + first * 4 + count - 1 }; };
    if (count <= LEAF) { leaf(); out[me].skip = out.length; return; }
    // the best of 16 cuts along each axis
    let best = Infinity, bestK = -1, bestCut = 0;
    for (let k = 0; k < 3; k++) {
      const span = m[k + 3] - m[k];
      if (!(span > 1e-12)) continue;
      binN.fill(0); binLo.fill(Infinity); binHi.fill(-Infinity);
      for (let i = first; i < first + count; i++) {
        const t = order[i], j = Math.min(BINS - 1, ((mid[t * 3 + k] - m[k]) / span * BINS) | 0);
        binN[j]++;
        for (let e = 0; e < 3; e++) { binLo[j * 3 + e] = Math.min(binLo[j * 3 + e], lo[t * 3 + e]); binHi[j * 3 + e] = Math.max(binHi[j * 3 + e], hi[t * 3 + e]); }
      }
      // from the left: area and count of bins 0..j
      let L = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], c = 0;
      for (let j = 0; j < BINS - 1; j++) {
        c += binN[j]; for (let e = 0; e < 3; e++) { L[e] = Math.min(L[e], binLo[j * 3 + e]); L[e + 3] = Math.max(L[e + 3], binHi[j * 3 + e]); }
        accN[j] = c; accA[j] = c ? area(...L) : 0;
      }
      let R = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; c = 0;
      for (let j = BINS - 1; j > 0; j--) {
        c += binN[j]; for (let e = 0; e < 3; e++) { R[e] = Math.min(R[e], binLo[j * 3 + e]); R[e + 3] = Math.max(R[e + 3], binHi[j * 3 + e]); }
        const cost = accA[j - 1] * accN[j - 1] + (c ? area(...R) * c : 0);
        if (accN[j - 1] && c && cost < best) { best = cost; bestK = k; bestCut = j; }
      }
    }
    if (bestK < 0) { // (all middles in one place: cut in half by count)
      const half = count >> 1;
      node(first, half, level + 1); node(first + half, count - half, level + 1);
      out[me] = { b, leaf: 0, skip: out.length }; return;
    }
    const span = m[bestK + 3] - m[bestK];
    let i = first, j = first + count - 1;
    while (i <= j) {
      const t = order[i], bin = Math.min(BINS - 1, ((mid[t * 3 + bestK] - m[bestK]) / span * BINS) | 0);
      if (bin < bestCut) i++; else { order[i] = order[j]; order[j] = t; j--; }
    }
    const left = i - first;
    if (left === 0 || left === count) { const half = count >> 1; node(first, half, level + 1); node(first + half, count - half, level + 1); }
    else { node(first, left, level + 1); node(i, count - left, level + 1); }
    out[me] = { b, leaf: 0, skip: out.length };
  }
  node(0, n, 0);
  const nodes = new Float32Array(out.length * 8);
  out.forEach((o, i) => {
    nodes.set([o.b[0], o.b[1], o.b[2], o.skip >= out.length ? -1 : o.skip, o.b[3], o.b[4], o.b[5], o.leaf], i * 8);
  });
  const tris = new Float32Array(n * 12);
  for (let i = 0; i < n; i++) {
    const t = order[i];
    for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) tris[i * 12 + v * 4 + k] = pos[idx[t * 3 + v] * 3 + k];
  }
  return { nodes, tris, order, count: out.length, depth, triangles: n };
}


// The grid "meshbvh_<id>": BVH_ACROSS texels a row, read as one long row (texel i at i % BVH_ACROSS, i / BVH_ACROSS).
//   0                      the number of nodes, the texel the triangles start at, the number of triangles, 1
//   1 + 2 * node + 0, 1    min xyz, skip (-1: the end); max xyz, leaf (0: inside, else 1 + first * 4 + count - 1)
//   start + 3 * tri + k    corner k of that triangle (xyz, in the box of the model: its longest side 1 around 0), and in
//                          w: of corner 0 the number of the triangle on the wire "mesh" (the count of its objects, as
//                          meshInMesh has it), of corner 1 where it is in the grid "tri", of corner 2 its object (from 0)
// A tree of n triangles has fewer than 2n nodes: so the grid holds most triangles at most.
export const BVH_ACROSS = 2048;
export const bvhGrid = (most) => [BVH_ACROSS, Math.ceil((1 + 4 * most + 3 * most) / BVH_ACROSS)];

// From what meshTris gives (tri, obj): every triangle an object draws, in the box of the model, as the kernel places it
// before "size", the turn and the place of the node. Gives { bvh: Float32Array of whole rows, bvhRows, nodes, depth }.
export function meshBVH({ tri, obj, drawn }, most) {
  const shown = obj[30] | 0, n = Math.min(drawn, most), pos = new Float32Array(n * 9), triOf = new Float32Array(n), objOf = new Float32Array(n);
  const TW = TRI_CELLS * TRI_ACROSS, OW = OBJ_CELLS * OBJ_ACROSS;
  let at = 0;
  for (let k = 0; k < shown && at < n; k++) {
    const o = ((k / OBJ_ACROSS | 0) * OW + (k % OBJ_ACROSS) * OBJ_CELLS) * 4;
    const first = obj[o + 12], count = obj[o + 13];
    for (let t = 0; t < count && at < n; t++, at++) {
      const j = first + t, b = ((j / TRI_ACROSS | 0) * TW + (j % TRI_ACROSS) * TRI_CELLS) * 4;
      triOf[at] = j; objOf[at] = k;
      for (let v = 0; v < 3; v++) {
        const x = tri[b + v * 4], y = tri[b + v * 4 + 1], z = tri[b + v * 4 + 2];
        for (let r = 0; r < 3; r++) pos[at * 9 + v * 3 + r] = obj[o + r * 4] * x + obj[o + r * 4 + 1] * y + obj[o + r * 4 + 2] * z + obj[o + r * 4 + 3];
      }
    }
  }
  const m = at, idx = new Uint32Array(m * 3);
  for (let i = 0; i < m * 3; i++) idx[i] = i;
  const rows = bvhGrid(most)[1], out = new Float32Array(BVH_ACROSS * rows * 4);
  if (!m) return { bvh: out, bvhRows: rows, nodes: 0, depth: 0 };
  const t = buildBVH(pos.subarray(0, m * 9), idx);
  const start = 1 + 2 * t.count;
  out.set([t.count, start, m, 1], 0);
  out.set(t.nodes, 4);
  for (let i = 0; i < m; i++) {
    const d = t.order[i], w = [d, triOf[d], objOf[d]];
    for (let v = 0; v < 3; v++) out.set([t.tris[i * 12 + v * 4], t.tris[i * 12 + v * 4 + 1], t.tris[i * 12 + v * 4 + 2], w[v]], (start + i * 3 + v) * 4);
  }
  return { bvh: out, bvhRows: rows, nodes: t.count, depth: t.depth };
}
