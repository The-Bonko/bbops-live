// bbops live studio — an outline drawn in the workspace of a Model becomes a part that swells out of it (a Shape 3D
// on "outline", runtime/src/graph/outline.js), as in Monster Mash.
//
// Plain sums without a page, so tools/modeloutline.mjs tests them in Node. The hand gives the places where the drag
// went, already on a plane (the plane that touches the surface where it began, or the plane across the view through
// the middle when it began on nothing): partOf turns them into the params of the part, its path in % of its own
// square box, and the box standing on that plane, so the solid swells towards the eye or out of the surface.

import { dot, plus, turned } from './view3d.js';

const len = (v) => Math.hypot(v[0], v[1], v[2]);
const norm = (v) => { const l = len(v) || 1; return v.map((x) => x / l); };
const r2 = (v) => Math.round(v * 100) / 100;

// The turn of a part whose own z axis is N (its x and y then lie in the plane across N), roll 0 (view3d.js turned).
export function facing(N) {
  const n = norm(N);
  return { turn: (Math.atan2(n[0], Math.hypot(n[1], n[2])) * 180) / Math.PI, tilt: (Math.atan2(-n[1], n[2]) * 180) / Math.PI, roll: 0 };
}

// Fewer points along a closed line, as long as none is further than "tol" from it (Ramer-Douglas-Peucker).
export function fewer(pts, tol) {
  if (pts.length < 4) return pts.slice();
  // (split the ring at the point furthest from the first, so both halves are open lines)
  let far = 0, fd = -1;
  pts.forEach((q, i) => { const d = Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]); if (d > fd) { fd = d; far = i; } });
  const line = (a) => {
    if (a.length < 3) return a;
    const [A, B] = [a[0], a[a.length - 1]], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1e-9;
    let k = 0, kd = -1;
    for (let i = 1; i < a.length - 1; i++) { const d = Math.abs((a[i][0] - A[0]) * dy - (a[i][1] - A[1]) * dx) / l; if (d > kd) { kd = d; k = i; } }
    if (kd <= tol) return [A, B];
    const L = line(a.slice(0, k + 1)), R = line(a.slice(k));
    return [...L.slice(0, -1), ...R];
  };
  const one = line(pts.slice(0, far + 1)), two = line([...pts.slice(far), pts[0]]);
  return [...one.slice(0, -1), ...two.slice(0, -1)];
}

// A closed smooth path through the points (Catmull-Rom as Bezier curves), SVG with M, C and Z.
export function smoothPath(pts) {
  const n = pts.length;
  if (n < 3) return '';
  const at = (i) => pts[(i + n) % n], out = [`M ${r2(pts[0][0])} ${r2(pts[0][1])}`];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], c2 = [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6];
    out.push(`C ${r2(c1[0])} ${r2(c1[1])} ${r2(c2[0])} ${r2(c2[1])} ${r2(c[0])} ${r2(c[1])}`);
  }
  return out.join(' ') + ' Z';
}

// The normal of the plane that lies best through the places (Newell), towards you (+z) where it can be.
export function planeOf(Q) {
  const n = [0, 0, 0];
  for (let i = 0; i < Q.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const l = len(n);
  if (l < 1e-9) return [0, 0, 1];
  return (n[2] < 0 ? n.map((v) => -v) : n).map((v) => v / l);
}

// The plane of an outline drawn over a surface: the one that lies best through the places where the drag met it
// (Newell, through their middle), turned to the side of N0 (out of the surface where it began), and the drag again on
// that plane: so a large outline on a curved surface sits on it all round, not on the plane that touches it where it
// began. rays: [{ o, d }] of the drag, hits: the place on the surface of each (or null). Null with fewer than 3 hits.
export function fitted(rays, hits, N0) {
  const on = hits.filter(Boolean);
  if (on.length < 3) return null;
  const n0 = norm(N0), w = [0, 0, 0];
  for (let i = 0; i < on.length; i++) { const a = on[i], c = on[(i + 1) % on.length]; w[0] += (a[1] - c[1]) * (a[2] + c[2]); w[1] += (a[2] - c[2]) * (a[0] + c[0]); w[2] += (a[0] - c[0]) * (a[1] + c[1]); }
  // (places in a line give no plane: then the one where it began)
  let N = len(w) < 1e-9 ? n0 : norm(w);
  if (dot(N, n0) < 0) N = N.map((v) => -v);
  const O = on.reduce((s, q) => plus(s, q, 1 / on.length), [0, 0, 0]), Q = [];
  for (const { o, d } of rays) {
    const dir = norm(d), at = dot(N, dir);
    if (Math.abs(at) < 1e-4) continue;
    const t = dot(N, plus(O, o, -1)) / at;
    if (t >= 0) Q.push(plus(o, dir, t));
  }
  return Q.length >= 3 ? { N, O, Q } : null;
}

// The part for a drawn outline. Q: the places of the drag on the plane (in space, % of the canvas height), N: the
// normal of the plane (towards the eye, or out of the surface), wh: width / height of the canvas, sunk: how far the
// middle lies below the plane, as a part of how thick it gets (0: the plane cuts it in half; a part on a surface is
// sunk a little, so it grows out of it). Null for a drag too small or too thin to be a shape.
export function partOf(Q, N, wh, { sunk = 0.35, swell = 1 } = {}) {
  if (Q.length < 3) return null;
  const turn = facing(N), A = turned([1, 0, 0], turn), B = turned([0, 1, 0], turn), Z = turned([0, 0, 1], turn);
  const O = Q.reduce((s, q) => plus(s, q, 1 / Q.length), [0, 0, 0]);
  const flat = Q.map((q) => { const d = plus(q, O, -1); return [dot(d, A), dot(d, B)]; });
  const xs = flat.map((q) => q[0]), ys = flat.map((q) => q[1]);
  const lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)], side = Math.max(hi[0] - lo[0], hi[1] - lo[1]);
  if (side < 1 || Math.min(hi[0] - lo[0], hi[1] - lo[1]) < 0.3) return null;
  // the square box around the drag, a little larger, so the outline does not touch its sides
  const box = side * 1.1, mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
  const pct = flat.map(([x, y]) => [50 + ((x - mid[0]) / box) * 100, 50 + ((y - mid[1]) / box) * 100]);
  const outline = smoothPath(fewer(pct, 2)); // (a point every few % of the box: few enough to take one in the hand)
  if (!outline) return null;
  // how thick it gets: about as thick as the outline is wide where it is widest (depth is the box across, so the
  // widest ball swells as far as it is wide)
  const depth = box * swell, C = plus(plus(plus(O, A, mid[0]), B, mid[1]), Z, -sunk * (Math.min(hi[0] - lo[0], hi[1] - lo[1]) * 0.5));
  const params = { shape: 'outline', outline, width: r2(box), height: r2(box), depth: r2(depth), x: r2(50 + C[0] / wh), y: r2(50 + C[1]), z: r2(C[2]), turn: r2(turn.turn), tilt: r2(turn.tilt), roll: 0 };
  return params;
}
