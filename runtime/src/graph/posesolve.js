// bbops live — how a figure bends when it is pulled by pins (the mode Move of a Model, studio/modelspace.js).
//
// A figure has a skeleton nobody sees: places along the middle of each part, joined where parts meet (studio/modelpose.js
// makes it). Pins hold some of those places (red: where they are) and pull others (lime: where the hand is). The places
// then settle as rubber does: every join keeps its length, and every second neighbour nearly so, so a pull bends the
// chain between a pin and a hold a little everywhere rather than in one joint (positions, as position-based dynamics
// does it, from rest every time, so the same pins give the same pose). Each place then gets the turn that fits its
// neighbours best (the rotation of the moved neighbourhood against the rest one, Müller's iteration on a quaternion).
//
// Plain numbers in and out, no library: the studio solves while a pin is dragged, and the page can solve a pose that
// plays (a recording) on its own.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// q: [x, y, z, w]
export function rotate(q, v) {
  const u = [q[0], q[1], q[2]], t = cross(u, v).map((x) => 2 * x);
  const c = cross(u, t);
  return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]];
}
const mulq = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const axisAngle = (w) => { const a = len(w); if (a < 1e-9) return [0, 0, 0, 1]; const s = Math.sin(a / 2) / a; return [w[0] * s, w[1] * s, w[2] * s, Math.cos(a / 2)]; };
const unit = (q) => { const n = Math.hypot(...q) || 1; return q.map((x) => x / n); };

// The rotation in A (columns: sum of moved times rest), from q (Müller, Bender, Chentanez, Macklin 2016).
function rotationOf(A, q = [0, 0, 0, 1]) {
  for (let it = 0; it < 24; it++) {
    const X = rotate(q, [1, 0, 0]), Y = rotate(q, [0, 1, 0]), Z = rotate(q, [0, 0, 1]);
    const c0 = [A[0][0], A[1][0], A[2][0]], c1 = [A[0][1], A[1][1], A[2][1]], c2 = [A[0][2], A[1][2], A[2][2]];
    const n = cross(X, c0).map((v, i) => v + cross(Y, c1)[i] + cross(Z, c2)[i]);
    const d = Math.abs(dot(X, c0) + dot(Y, c1) + dot(Z, c2)) + 1e-9;
    const w = n.map((v) => v / d);
    if (len(w) < 1e-9) break;
    q = unit(mulq(axisAngle(w), q));
  }
  return q;
}

// sk: { rest: [[x, y, z]], edges: [[i, j]] }; pins: [{ k, at: [x, y, z] }] (k the place it holds, at where it is to be);
// hold: places that stay where they are when nothing is red (the first part). Gives { at: [[x, y, z]], turn: [q] }.
export function solve(sk, pins, { hold = [], rounds = 80 } = {}) {
  const n = sk.rest.length, at = sk.rest.map((r) => r.slice()), fixed = new Array(n).fill(false), still = new Array(n).fill(false);
  const goal = new Map();
  for (const p of pins) if (p.k >= 0 && p.k < n) { goal.set(p.k, p.at); fixed[p.k] = true; }
  for (const p of pins) if (p.red && p.k >= 0 && p.k < n) still[p.k] = true;
  if (!pins.some((p) => p.red)) for (const k of hold) if (!goal.has(k)) { goal.set(k, sk.rest[k]); fixed[k] = true; still[k] = true; }
  // the joins, and every second neighbour a little stiff (rubber that does not fold)
  const near = Array.from({ length: n }, () => new Set());
  for (const [i, j] of sk.edges) { near[i].add(j); near[j].add(i); }
  const links = sk.edges.map(([i, j]) => [i, j, len(sub(sk.rest[i], sk.rest[j])), 1]);
  for (let k = 0; k < n; k++) for (const i of near[k]) for (const j of near[k]) if (i < j && !near[i].has(j)) links.push([i, j, len(sub(sk.rest[i], sk.rest[j])), 0.3]);
  for (let r = 0; r < rounds; r++) {
    for (const [k, g] of goal) at[k] = g.slice();
    for (const [i, j, rest, stiff] of links) {
      const wi = fixed[i] ? 0 : 1, wj = fixed[j] ? 0 : 1;
      if (!wi && !wj) continue;
      const d = sub(at[j], at[i]), l = len(d) || 1e-9, c = ((l - rest) / l) * stiff / (wi + wj);
      for (let a = 0; a < 3; a++) { at[i][a] += wi * c * d[a]; at[j][a] -= wj * c * d[a]; }
    }
  }
  for (const [k, g] of goal) at[k] = g.slice();
  const turn = at.map((_, k) => {
    // (a place that holds does not turn either: so a held body stays as it is, also where nothing pulls)
    if (!near[k].size || still[k]) return [0, 0, 0, 1];
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const j of near[k]) { const m = sub(at[j], at[k]), r0 = sub(sk.rest[j], sk.rest[k]); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) A[a][b] += m[a] * r0[b]; }
    return rotationOf(A);
  });
  return { at, turn };
}

// Where a place of the bent figure was before it bent (as the kernel of Pose works it out: pose.js). By the joins of
// the skeleton: on each the nearest place, with where it was and its turn in between those of its two ends, weighed by
// 1 / (d² + SOFT)²; so two parts that turn apart share the place between them softly. A skeleton without joins: by its places.
export const SOFT = 9;
const nlerp = (a, b, t) => { const s = dot4(a, b) < 0 ? -1 : 1; return unit(a.map((v, i) => v + (s * b[i] - v) * t)); };
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
function by(sk, from, to, turnOf, P, way) {
  let w = 0; const s = [0, 0, 0];
  for (const [i, j] of sk.edges) {
    const a = from[i], ab = sub(from[j], a), t = Math.min(1, Math.max(0, dot(sub(P, a), ab) / Math.max(dot(ab, ab), 1e-12)));
    const q = nlerp(turnOf[i], turnOf[j], t), c = a.map((v, k) => v + ab[k] * t), there = to[i].map((v, k) => v + (to[j][k] - v) * t);
    const e = sub(P, c), f = 1 / (dot(e, e) + SOFT) ** 2, moved = rotate(way < 0 ? [-q[0], -q[1], -q[2], q[3]] : q, e);
    w += f; for (let k = 0; k < 3; k++) s[k] += f * (there[k] + moved[k]);
  }
  if (!(w > 0)) from.forEach((d, k) => {
    const e = sub(P, d), q = turnOf[k], f = 1 / (dot(e, e) + SOFT) ** 2, moved = rotate(way < 0 ? [-q[0], -q[1], -q[2], q[3]] : q, e);
    w += f; for (let a = 0; a < 3; a++) s[a] += f * (to[k][a] + moved[a]);
  });
  return w > 0 ? s.map((v) => v / w) : P.slice();
}
export const restOf = (sk, pose, P) => by(sk, pose.at, sk.rest, pose.turn, P, -1);
// And the other way: where a place of the straight figure is now.
export const bentOf = (sk, pose, R) => by(sk, sk.rest, pose.at, pose.turn, R, 1);
// How much the way back stretches space at most, around the places of the bent skeleton: a ray through the bent figure
// walks the distance of the straight one over this, so it never steps past the surface (1: nothing bent).
export function stretchOf(sk, pose) {
  let most = 1;
  const h = 0.5, rings = [0, 3, 7];
  for (const d of pose.at) for (const r of rings) for (const o of r ? [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]] : [[0, 0, 0]]) {
    const P = d.map((v, i) => v + o[i]), a = restOf(sk, pose, P);
    for (const e of [[h, 0, 0], [0, h, 0], [0, 0, h]]) { const b = restOf(sk, pose, P.map((v, i) => v + e[i])); most = Math.max(most, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / h); }
  }
  return Math.min(most, 12);
}
