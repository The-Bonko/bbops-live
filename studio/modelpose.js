// bbops live — the skeleton of a figure made in a Model, for the mode Move (modelspace.js, runtime/src/graph/posesolve.js).
//
// Nobody sees it. Every part that adds (not a cutter) gets places along its middle: three along its longest side (its
// two ends at 0.6 of its half length and its middle), one for a part about as large every way (a ball, a head). Places
// of one part are joined in a row; two parts whose boxes reach each other are joined at their nearest two places; and
// pieces that still stand apart are joined where they are nearest, so the whole figure is one.

import { turned } from './view3d.js';
import { POSE_N, posesOf } from '../runtime/src/graph/pose.js';
import { restOf, bentOf } from '../runtime/src/graph/posesolve.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function skeletonOf(parts) {
  const body = parts.filter((p) => !p.cuts && !p.model);
  const rest = [], edges = [], of = [], mine = new Map();
  const per = body.length * 3 > POSE_N ? 1 : 3;
  for (const p of body) {
    const big = p.h.indexOf(Math.max(...p.h)), others = p.h.filter((_, i) => i !== big), long = per > 1 && p.h[big] > 1.25 * Math.max(...others);
    const axis = turned([0, 1, 2].map((i) => (i === big ? 1 : 0)), p.turn);
    const at = long ? [-0.6, 0, 0.6].map((s) => p.P.map((v, i) => v + axis[i] * s * p.h[big])) : [p.P.slice()];
    const ks = [];
    for (const a of at) { if (rest.length >= POSE_N) break; ks.push(rest.length); rest.push(a.map((v) => Math.round(v * 1000) / 1000)); of.push(p.id); }
    for (let i = 1; i < ks.length; i++) edges.push([ks[i - 1], ks[i]]);
    mine.set(p.id, ks);
  }
  const nearest = (A, B) => { let best = null; for (const i of A) for (const j of B) { const d = dist(rest[i], rest[j]); if (!best || d < best[2]) best = [i, j, d]; } return best; };
  const reach = (p) => Math.max(...p.h);
  for (let a = 0; a < body.length; a++) for (let b = a + 1; b < body.length; b++) {
    const A = mine.get(body[a].id), B = mine.get(body[b].id);
    if (!A.length || !B.length || dist(body[a].P, body[b].P) > (reach(body[a]) + reach(body[b])) * 1.05) continue;
    const n = nearest(A, B); edges.push([n[0], n[1]]);
  }
  // (one figure: pieces that do not touch are joined where they are nearest)
  const group = rest.map((_, i) => i), top = (i) => (group[i] === i ? i : (group[i] = top(group[i])));
  for (const [i, j] of edges) group[top(i)] = top(j);
  for (;;) {
    const tops = [...new Set(rest.map((_, i) => top(i)))];
    if (tops.length < 2) break;
    const first = rest.map((_, i) => i).filter((i) => top(i) === tops[0]), other = rest.map((_, i) => i).filter((i) => top(i) !== tops[0]);
    const n = nearest(first, other); edges.push([n[0], n[1]]); group[top(n[0])] = top(n[1]);
  }
  // what stays when nothing holds: the places of the largest part (the body)
  const largest = body.slice().sort((p, q) => q.h[0] * q.h[1] * q.h[2] - p.h[0] * p.h[1] * p.h[2])[0];
  return { rest, edges, of, hold: largest ? mine.get(largest.id) : [] };
}

export { bonesText, bonesOf, pinsText, pinsOf, poseFor, tracksOf, tracksText, pinsAt, movedBy, PIN_PORTS } from '../runtime/src/graph/pose.js';
export const stillPose = (sk) => ({ at: sk.rest.map((r) => r.slice()), turn: sk.rest.map(() => [0, 0, 0, 1]) });
// The pose as the Pose has it written.
export function poseRead(text, sk) {
  const list = posesOf(text);
  if (!sk || list.length !== sk.rest.length) return null;
  return { at: list.map((p) => p.at), turn: list.map((p) => p.turn) };
}
export { restOf, bentOf };
