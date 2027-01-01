// bbops live — what a cook does with a job (graph/cook.js, core/cooks.js), as cookworker.js runs it. Apart from the
// worker so that the tests in Node run the very same code (tools/cook.mjs).

import { branchesMesh } from './cookbranches.js';
import { dualContour, bevelExtrude, fromManifold, joinMeshes, meshOf, outlinesOf, revolve, smooth, sweep, toUnits, areaOf } from './cookgeo.js';

let M = null;
// The closed outlines of curves as Manifold makes them clean (overlaps joined, holes as holes, the solid on the left of each),
// in the units of a mesh.
function loopsOf(shapes, view, tol, at = toUnits(view)) {
  const polys = outlinesOf(shapes, tol);
  if (!polys.length) return [];
  const evenodd = polys.every((p) => p.rule === 'evenodd');
  // (the constructor would take every loop as filled where it winds positive: a hole that winds as its outline would not be one)
  const cs = M.CrossSection[evenodd ? 'evenOdd' : 'nonZero'](polys.map((p) => p.pts.map(at)));
  // (where outlines touch or a smooth line loops at a sharp corner, the union leaves slivers and specks and corners a hair
  // apart: they are let go, so the solid stays closed once its corners are welded; 0.02 is a tenth of a pixel or less)
  const clean = cs.simplify(0.02);
  const out = clean.toPolygons().map((L) => L.map((p) => [p[0], p[1]]));
  cs.delete(); clean.delete();
  return out.filter((L) => L.length >= 3 && Math.abs(areaOf(L)) > 1); // (twice the area: half a unit square, a speck)
}
// A path with no piece longer than its length / n (for rings close enough to twist and change size between).
function finer(pts, closed, n) {
  if (!n) return pts;
  const all = closed ? [...pts, pts[0]] : pts, len = all.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - all[i][0], q[1] - all[i][1]), 0), most = len / n, out = [all[0]];
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / most));
    for (let s = 1; s <= k; s++) out.push([a[0] + (b[0] - a[0]) * s / k, a[1] + (b[1] - a[1]) * s / k]);
  }
  if (closed) out.pop();
  return out;
}
// The outlines moved inwards by d, exactly (corners where they turn inwards stay sharp, to a miter of 2).
function offsetOf(loops) {
  const cs = new M.CrossSection(loops), seen = new Map();
  const f = (d) => {
    if (!seen.has(d)) { if (d <= 0) seen.set(d, loops); else { const o = cs.offset(-d, 'Miter', 2), L = o.toPolygons().map((x) => x.map((q) => [q[0], q[1]])); o.delete(); seen.set(d, L); } }
    return seen.get(d);
  };
  f.done = () => cs.delete();
  return f;
}
const triangulate = (loops) => M.triangulate(loops).map((t) => [t[0], t[1], t[2]]);

// (Manifold's front is cross(b - a, c - a), that of the wire cross(c - a, b - a), as y goes downwards: the corners go to it
// the other way round, and come back so: turned)
const turned = (tri) => { const o = Uint32Array.from(tri); for (let i = 0; i < o.length; i += 3) { const b = o[i + 1]; o[i + 1] = o[i + 2]; o[i + 2] = b; } return o; };
const solid = (soup, name, q, corners) => {
  const m = meshOf(soup, soup[0], q, corners);
  const mesh = new M.Mesh({ numProp: 3, vertProperties: Float32Array.from(m.pos), triVerts: turned(m.tri), faceID: Uint32Array.from({ length: m.tri.length / 3 }, (_, i) => i) });
  mesh.merge();
  const s = new M.Manifold(mesh);
  if (s.status() !== 'NoError') { s.delete(); throw new Error(`"${name}" is no closed solid (${s.status()}): a Shape 3D, an Extrude or a Bevel Extrude is`); }
  return { s, m };
};

// A field of N by N by N (4 numbers a place, x fastest) on a coarser grid of the same box: n = about N / s places each
// way, each read between the eight places around it, so the spacing stays even. { field, n }. The outer layer is outside,
// as the field had it.
export function everyNth(f, N, s) {
  if (s <= 1) return { field: f, n: N };
  const n = Math.max(2, Math.round((N - 1) / s) + 1), r = (N - 1) / (n - 1), out = new Float32Array(n * n * n * 4);
  const F = (x, y, z, k) => f[4 * (x + N * (y + N * z)) + k];
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const g = [x * r, y * r, z * r], i = g.map((v) => Math.min(N - 2, Math.floor(v))), t = g.map((v, a) => v - i[a]), to = 4 * (x + n * (y + n * z));
    for (let k = 0; k < 4; k++) {
      let v = 0;
      for (let c = 0; c < 8; c++) { const o = [c & 1, (c >> 1) & 1, c >> 2], w = o.reduce((m, on, a) => m * (on ? t[a] : 1 - t[a]), 1); if (w) v += w * F(i[0] + o[0], i[1] + o[1], i[2] + o[2], k); }
      out[to + k] = v;
    }
    if (x === 0 || y === 0 || z === 0 || x === n - 1 || y === n - 1 || z === n - 1) out[to] = Math.max(out[to], 0.001);
  }
  return { field: out, n };
}

// A job as cookworker.js has it, M: the module of Manifold (or a function that gives it, for the jobs that need it).
export async function cookJob(j, manifold) {
  const p = j.params, at = { face: 0, col: j.look?.col, look: j.look?.look }, tol = j.tol || 0.2, g = j.groups || {};
  const near = j.view[1] / 100; // (CSS pixels in a unit)
  switch (j.kind) {
    case 'volumetomesh': {
      const whole = j.fields?.volume, N0 = +p.detail;
      if (!whole) return meshOf(new Float32Array(40));
      // (a level of detail: every second or fourth place of the still copy, the outer layer still outside; modelbake.js)
      const { field: f, n: N } = everyNth(whole, N0, { half: 2, quarter: 4 }[p.lod] || 1);
      const mid = [(p.x - 50) * j.view[0] / j.view[1], p.y - 50, p.z], one = p.colours === 'one' || f[1] < 0; // (-1: the volume has no colours)
      return dualContour(f, N, [p.width, p.height, p.depth], mid, { at: { ...at, col: one ? at.col : [1, 1, 1, 1] }, colours: !one });
    }
    // (only the triangles there are: meshOf leaves out what has no object, and soupOf packs the rest; from: the room it came in)
    case 'branches': return branchesMesh(p, { at, groups: g, view: j.view }); // (no Manifold: plain sums, cookbranches.js)
    case 'meshcompact': { const s = j.meshes.mesh; if (!s) return meshOf(new Float32Array(40)); const m = meshOf(s, s[0], j.welds?.mesh, j.corners?.mesh); m.from = s[0]; return m; }
    case 'smooth': return smooth(j.meshes.mesh ? meshOf(j.meshes.mesh, j.meshes.mesh[0], j.welds?.mesh, j.corners?.mesh) : meshOf(new Float32Array(40)), { levels: p.levels, hardDeg: p.hard });
    case 'boolean': {
      M = await manifold(j.manifold);
      if (!j.meshes.a || !j.meshes.b) return joinMeshes(['a', 'b'].filter((k) => j.meshes[k]).map((k) => meshOf(j.meshes[k], j.meshes[k][0], j.welds?.[k], j.corners?.[k])));
      const A = solid(j.meshes.a, 'a', j.welds?.a, j.corners?.a), B = solid(j.meshes.b, 'b', j.welds?.b, j.corners?.b);
      // (the faceIDs of b come after those of a, so every triangle of the result knows where it came from)
      const bm = B.m, nb = new M.Mesh({ numProp: 3, vertProperties: Float32Array.from(bm.pos), triVerts: turned(bm.tri), faceID: Uint32Array.from({ length: bm.tri.length / 3 }, (_, i) => A.m.tri.length / 3 + i) });
      nb.merge(); B.s.delete();
      const b = new M.Manifold(nb);
      const r = p.op === 'union' ? A.s.add(b) : p.op === 'intersect' ? A.s.intersect(b) : A.s.subtract(b);
      const out = r.getMesh();
      out.triVerts = turned(out.triVerts);
      [A.s, b, r].forEach((x) => x.delete());
      const faces = (m) => (m.face.length ? Math.max(...m.face) + 1 : 0);
      return fromManifold(out, [{ mesh: A.m, from: 0, faces: faces(A.m) }, { mesh: bm, from: A.m.tri.length / 3, faces: faces(bm), group: g.cut || 0 }]); // (the faces the cutter made are "cut")
    }
    case 'bevelextrude': {
      M = await manifold(j.manifold);
      // (a speck smaller than the bevel would only make it smaller everywhere: it is let go)
      const loops = loopsOf(j.curves.curves, j.view, tol).filter((L) => Math.abs(areaOf(L)) / 2 >= Math.min(p.bevel, p.depth / 2) ** 2);
      const offset = offsetOf(loops);
      try { return bevelExtrude(loops, { depth: p.depth, radius: p.bevel, rows: p.rows, at, tri: triangulate, offset, groups: g }); } finally { offset.done(); }
    }
    case 'revolve': {
      M = await manifold(j.manifold);
      const ax = p.axis * 0.01 * j.view[0], unit = (q) => [(q[0] - ax) / near, (q[1] - j.view[1] / 2) / near];
      const paths = outlinesOf(j.curves.curves, tol, false).map((x) => ({ closed: x.closed, pts: x.pts.map(unit) }));
      // (a cap is filled the way round triangulate wants it: anticlockwise)
      const tri = ([L]) => { const back = areaOf(L) < 0, n = L.length, t = triangulate([back ? [...L].reverse() : L]); return back ? t.map((x) => x.map((i) => n - 1 - i)) : t; };
      const m = revolve(paths, { angle: p.angle, steps: p.steps, at, tri, groups: g });
      const dx = (ax - j.view[0] / 2) / near;
      for (let i = 0; i < m.pos.length; i += 3) m.pos[i] += dx;
      return m;
    }
    case 'sweep': {
      M = await manifold(j.manifold);
      const path = outlinesOf(j.curves.path, tol, false)[0];
      if (!path) return joinMeshes([]);
      const raw = loopsOf(j.curves.profile, j.view, tol, (q) => [q[0] / near, q[1] / near]);
      let cx = 0, cy = 0, n = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const L of raw) for (const q of L) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); n++; }
      if (n) { cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; }
      const loops = raw.map((L) => L.map((q) => [(q[0] - cx) * p.size, (q[1] - cy) * p.size]));
      return sweep(loops, finer(path.pts.map(toUnits(j.view)), path.closed, p.twist || p.end !== 1 ? 96 : 0), { closed: path.closed, twist: p.twist, end: p.end, at, tri: triangulate, groups: g });
    }
  }
  throw new Error(`no cook for "${j.kind}"`);
}

