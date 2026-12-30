// bbops live — a mesh as a file for another program: GLB (glTF 2.0, binary) or OBJ, from a soup of the cook layout
// (core/cookgeo.js). Plain code, no page: tools and tests use it as the page does (Mesh Out, graph/meshout.js).
//
// The units of a mesh are % of the canvas height from its middle, x to the right, y downwards, z towards the viewer.
// A file has metres, y upwards, z towards the viewer: y turns over, times `metres` / 100. (The units of the canvas go
// round the other way, with y downwards: turned over, the front of a triangle is anticlockwise, as glTF wants it.)
//
// Corners that are the same in every way (place, normal, uv, colour) are one vertex of the file; a hard edge keeps two.

import { F } from './cookgeo.js';

import { fromLight } from './colour.js';
const octDir = (x, y) => {
  // (as octDir in the kernels, mesh.js)
  let a = x, b = y, c = 1 - Math.abs(a) - Math.abs(b);
  if (c < 0) { const sa = a >= 0 ? 1 : -1, sb = b >= 0 ? 1 : -1; [a, b] = [(1 - Math.abs(b)) * sa, (1 - Math.abs(a)) * sb]; }
  const l = Math.hypot(a, b, c) || 1;
  return [a / l, b / l, c / l];
};
const unpack = (v) => [Math.floor(v / 65536) / 255, (Math.floor(v / 256) % 256) / 255, (v % 256) / 255];

// The soup as indexed vertices: { pos, nrm, uv, col (rgba, linear), index, rough, metal }. smooth: the normals as made
// smooth (the sa row) instead of as made (na), as Render Mesh "facets" says.
// groups: [[name, mask]]: a triangle goes into the part of the first name whose bits it has (the rest into a last part);
// parts: [[name, indices]] of those that have triangles (one part, "mesh", without groups).
export function indexed(soup, n = soup[0], { metres = 1, smooth = false, groups = [] } = {}) {
  const k = metres / 100, pos = [], nrm = [], uv = [], col = [], index = [], seen = new Map(), into = groups.map(() => []), rest = [];
  let rough = 0, metal = 0, count = 0;
  for (let t = 0; t < n; t++) {
    const o = (t + 1) * F;
    if (!(soup[o + 39] > 0.5)) continue;
    const normals = smooth ? [[soup[o + 18], soup[o + 19]], [soup[o + 20], soup[o + 21]], [soup[o + 22], soup[o + 23]]] : [[soup[o + 12], soup[o + 13]], [soup[o + 14], soup[o + 15]], [soup[o + 16], soup[o + 17]]];
    const base = [soup[o + 32], soup[o + 33], soup[o + 34], soup[o + 35]];
    rough += soup[o + 30]; metal += soup[o + 31]; count++;
    for (let s = 0; s < 3; s++) {
      const p = [soup[o + 4 * s], -soup[o + 4 * s + 1], soup[o + 4 * s + 2]].map((v) => v * k);
      const d = octDir(...normals[s]), q = [d[0], -d[1], d[2]];
      const w = [soup[o + 24 + 2 * s], 1 - soup[o + 25 + 2 * s]];
      const kc = unpack(soup[o + 36 + s]), c = [base[0] * kc[0], base[1] * kc[1], base[2] * kc[2], base[3]];
      const key = [...p, ...q, ...w, ...c].map((v) => v.toFixed(6)).join(',');
      let at = seen.get(key);
      if (at === undefined) { at = pos.length / 3; seen.set(key, at); pos.push(...p); nrm.push(...q); uv.push(...w); col.push(...c); }
      index.push(at);
    }
    if (groups.length) { const g = Math.round(soup[o + 11]) >>> 0, j = groups.findIndex(([, m]) => (g & m) !== 0); (j < 0 ? rest : into[j]).push(...index.slice(-3)); }
  }
  const parts = groups.length ? [...groups.map(([name], j) => [name, into[j]]), ['rest', rest]].filter(([, ix]) => ix.length) : [['mesh', index]];
  return { pos, nrm, uv, col, index, parts, rough: count ? rough / count : 0.5, metal: count ? metal / count : 0 };
}

// GLB: one mesh, one material (the mean rough and metal; the colour per vertex); with groups a primitive and a material of
// that name for every group (the same vertices, indices of their own).
export function toGLB(soup, n, opts = {}) {
  const m = indexed(soup, n, opts), V = m.pos.length / 3, named = !!opts.groups?.length;
  const f32 = (a) => new Uint8Array(Float32Array.from(a).buffer), u32s = named ? m.parts.map(([, ix]) => new Uint8Array(Uint32Array.from(ix).buffer)) : [new Uint8Array(Uint32Array.from(m.index).buffer)];
  const parts = [f32(m.pos), f32(m.nrm), f32(m.uv), f32(m.col), ...u32s], views = [];
  let at = 0;
  for (const p of parts) { views.push({ buffer: 0, byteOffset: at, byteLength: p.length }); at += (p.length + 3) & ~3; }
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.pos[i]); hi[i % 3] = Math.max(hi[i % 3], m.pos[i]); }
  if (!V) { lo.fill(0); hi.fill(0); }
  const json = {
    asset: { version: '2.0', generator: 'bbops live (Mesh Out)' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: opts.name || 'mesh' }],
    meshes: [{ name: opts.name || 'mesh', primitives: u32s.map((x, j) => ({ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, COLOR_0: 3 }, indices: 4 + j, material: j })) }],
    materials: (named ? m.parts.map(([name]) => name) : ['bbops']).map((name) => ({ name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], roughnessFactor: +m.rough.toFixed(4), metallicFactor: +m.metal.toFixed(4) } })),
    buffers: [{ byteLength: at }],
    bufferViews: views.map((v, i) => ({ ...v, target: i >= 4 ? 34963 : 34962 })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: V, type: 'VEC3', min: lo, max: hi },
      { bufferView: 1, componentType: 5126, count: V, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: V, type: 'VEC2' },
      { bufferView: 3, componentType: 5126, count: V, type: 'VEC4' },
      ...u32s.map((x, j) => ({ bufferView: 4 + j, componentType: 5125, count: x.length / 4, type: 'SCALAR' })),
    ],
  };
  let text = new TextEncoder().encode(JSON.stringify(json));
  const jl = (text.length + 3) & ~3, bin = new Uint8Array(at);
  parts.forEach((p, i) => bin.set(p, views[i].byteOffset));
  const out = new Uint8Array(12 + 8 + jl + 8 + at), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + jl); out.set(text, 20);
  dv.setUint32(20 + jl, at, true); dv.setUint32(24 + jl, 0x004e4942, true);
  out.set(bin, 28 + jl);
  return out;
}

// OBJ: v (with the colour after it, as many programs read it), vt, vn and f, every vertex once.
export function toOBJ(soup, n, opts = {}) {
  const m = indexed(soup, n, opts), r = (v) => +v.toFixed(6), lines = [`# bbops live (Mesh Out): ${m.index.length / 3} triangles, metres, y up`, `o ${(opts.name || 'mesh').replace(/\s+/g, '_')}`];
  for (let i = 0; i < m.pos.length / 3; i++) lines.push(`v ${r(m.pos[3 * i])} ${r(m.pos[3 * i + 1])} ${r(m.pos[3 * i + 2])} ${r(fromLight(m.col[4 * i]))} ${r(fromLight(m.col[4 * i + 1]))} ${r(fromLight(m.col[4 * i + 2]))}`);
  for (let i = 0; i < m.uv.length / 2; i++) lines.push(`vt ${r(m.uv[2 * i])} ${r(m.uv[2 * i + 1])}`);
  for (let i = 0; i < m.nrm.length / 3; i++) lines.push(`vn ${r(m.nrm[3 * i])} ${r(m.nrm[3 * i + 1])} ${r(m.nrm[3 * i + 2])}`);
  for (const [name, ix] of opts.groups?.length ? m.parts : [['', m.index]]) {
    if (name) lines.push(`g ${name.replace(/\s+/g, '_')}`, `usemtl ${name.replace(/\s+/g, '_')}`); // (a part for every group)
    for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t] + 1, ix[t + 1] + 1, ix[t + 2] + 1]; lines.push(`f ${a}/${a}/${a} ${b}/${b}/${b} ${c}/${c}/${c}`); }
  }
  return new TextEncoder().encode(lines.join('\n') + '\n');
}
