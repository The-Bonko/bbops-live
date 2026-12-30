// bbops live studio — turning a thing in space by a ring around one of the axes of the world (gizmo.js, key J).
//
// A Shape 3D keeps how it is turned as three numbers: turn (around the upright axis), tilt and roll, applied in that
// order (turned() in view3d.js). A ring turns it around an axis of the world, by an angle; afterTurn() gives the three
// numbers of the result, the ones nearest to those it had, so a drag goes on smoothly and never flips.

import { turned } from './view3d.js';

const RAD = Math.PI / 180;
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

// Two directions across the axis k, so that u × w = k: a point of the ring at angle a is u cos a + w sin a, and a turn
// by a positive angle around k moves it to a larger a.
export function ringBasis(k) {
  k = unit(k);
  const u = unit(cross(Math.abs(k[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], k)), w = cross(k, u);
  return { k, u, w };
}
// v turned around the unit axis k by a (radians).
export function spinAround(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a), kv = cross(k, v), d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  return v.map((x, i) => x * c + kv[i] * s + k[i] * d * (1 - c));
}
// What turn, tilt and roll make of the axes x, y and z: three directions.
const axesOf = (t) => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => turned(e, t));
// The three numbers of three directions (the images of x, y and z), as near as can be to "near".
export function turnOf(cols, near = { turn: 0, tilt: 0, roll: 0 }) {
  const m = (r, c) => cols[c][r], sb = Math.max(-1, Math.min(1, m(2, 1)));
  let list;
  if (Math.abs(sb) < 1 - 1e-9) {
    const a = Math.atan2(-m(2, 0), m(2, 2)) / RAD, b = Math.asin(sb) / RAD, c = Math.atan2(-m(0, 1), m(1, 1)) / RAD;
    list = [[a, b, c], [a + 180, 180 - b, c + 180]];
  } else { // straight up or down: turn and roll do the same, so turn stays where it was
    const a = near.turn * RAD, v = cols[0].map((x, i) => x * Math.cos(a) + cols[2][i] * Math.sin(a));
    list = [[near.turn, Math.sign(sb) * 90, Math.atan2(v[1], v[0]) / RAD]];
  }
  const far = ([a, b, c]) => Math.abs(wrap(a - near.turn)) + Math.abs(wrap(b - near.tilt)) + Math.abs(wrap(c - near.roll));
  const [a, b, c] = list.reduce((x, y) => (far(y) < far(x) - 1e-9 ? y : x));
  const round = (v) => Math.round(wrap(v) * 1000) / 1000;
  return { turn: round(a), tilt: round(b), roll: round(c) };
}
// turn, tilt and roll t0, turned around the axis k of the world by deg degrees; near: the numbers of a moment ago.
export function afterTurn(t0, k, deg, near = t0) {
  const { k: axis } = ringBasis(k);
  return turnOf(axesOf(t0).map((v) => spinAround(v, axis, deg * RAD)), near);
}
