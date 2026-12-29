// bbops live — a flat outline that is blown up into a soft solid (Shape 3D, shape "outline"), as in Teddy and Monster
// Mash: a thin part stays thin, a wide one gets fat. Worked out on the processor (core/outlines.js puts it in a grid).
//
// The outline is SVG path data, as Draw keeps it (M, C, L, Z; draw.js and the pen edit it), with places in % of the box
// of the shape: x from its left side to its right, y from its top to its bottom. Inside it, every place on the middle
// line of the outline holds the largest ball that fits there (as far from the edge as it is); the solid is about those
// balls together, so it is round across and as thick as the outline is wide there. The grid holds, over the box, how
// high that stands, squared, and its slope (bakeOutline); "depth" is how far it reaches towards you.

import { parsePath } from '../curves/geometry.js';

export const OUTLINE_N = 128;
const SPAN = 1.1; // the grid reaches a little past the box
const FINE = 128; // where the balls may stand
const SOFTEN = 3; // passes that soften the creases between balls

// A bean, for a new outline: the shape a hand draws first.
export const BEAN = 'M 30 28 C 45 14 76 18 82 44 C 86 64 70 84 50 80 C 40 78 42 64 30 68 C 16 72 12 44 30 28 Z';

// The closed paths of the text as rings of places, each -1 to 1 across the box.
export function ringsOf(d) {
  const out = [];
  for (const { p } of parsePath(d || '')) {
    const ring = [[p[0] / 50 - 1, p[1] / 50 - 1]];
    for (let i = 2; i + 5 < p.length; i += 6) {
      const [x0, y0] = [p[i - 2], p[i - 1]];
      for (let k = 1; k <= 8; k++) {
        const t = k / 8, s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, e = t * t * t;
        const x = a * x0 + b * p[i] + c * p[i + 2] + e * p[i + 4], y = a * y0 + b * p[i + 1] + c * p[i + 3] + e * p[i + 5];
        ring.push([x / 50 - 1, y / 50 - 1]);
      }
    }
    if (ring.length >= 3) out.push(ring);
  }
  return out;
}

const segDist = (x, y, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};
// How far a place is inside the rings (negative outside), even-odd.
export function insideOf(rings, x, y) {
  let d = Infinity, inside = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    d = Math.min(d, segDist(x, y, r[j], r[i]));
    if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside;
  }
  return inside ? d : -d;
}

// The balls along the middle of the outline: places of a fine grid that lie no nearer the edge than their neighbours
// on some side (the ridge of the distance), each as large as it is far from the edge.
export function ballsOf(rings) {
  const n = FINE, step = (2 * SPAN) / n, e = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) e[j * n + i] = insideOf(rings, -SPAN + (i + 0.5) * step, -SPAN + (j + 0.5) * step);
  const balls = [];
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const v = e[j * n + i];
    if (v <= step * 0.5) continue;
    const pairs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    if (pairs.some(([a, b]) => v >= e[(j + b) * n + i + a] && v >= e[(j - b) * n + i - a])) balls.push([-SPAN + (i + 0.5) * step, -SPAN + (j + 0.5) * step, v]);
  }
  return balls;
}

// The grid: for each place, how high the solid stands there, squared (a ball of radius r around c stands
// r² - |p - c|² high, the solid as high as its highest ball), softened a little so no crease is left where one ball
// takes over from the next; and the slope of that. Negative where nothing stands. (S, dS/dx, dS/dy, 0).
export function bakeOutline(d) {
  const rings = ringsOf(d), balls = rings.length ? ballsOf(rings) : [], n = OUTLINE_N, data = new Float32Array(n * n * 4);
  const step = (2 * SPAN) / n;
  if (!balls.length) { for (let k = 0; k < n * n; k++) data[k * 4] = -1; return { data, balls: 0, rings: rings.length }; }
  let S = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -SPAN + (i + 0.5) * step, y = -SPAN + (j + 0.5) * step;
    let best = -Infinity;
    for (const q of balls) { const v = q[2] * q[2] - (x - q[0]) ** 2 - (y - q[1]) ** 2; if (v > best) best = v; }
    S[j * n + i] = best;
  }
  const at = (A, i, j) => A[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  for (let pass = 0; pass < SOFTEN; pass++) {
    const T = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) sum += at(S, i + a, j + b) * (a ? 1 : 2) * (b ? 1 : 2);
      T[j * n + i] = sum / 16;
    }
    S = T;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4;
    data[k] = S[j * n + i];
    data[k + 1] = (at(S, i + 1, j) - at(S, i - 1, j)) / (2 * step);
    data[k + 2] = (at(S, i, j + 1) - at(S, i, j - 1)) / (2 * step);
  }
  return { data, balls: balls.length, rings: rings.length };
}

// The distance of the solid, for SHAPES3D (volume.js): q the place in the space of the shape, h half its size. The
// solid is where z² < S: its distance is about (z² - S) / |slope| (a little less, so a ray never steps through it).
// S is read with a smooth curve through 4 x 4 places (Catmull-Rom), so the surface is smooth, not in facets.
export const outlineSdf = (g) => `  let u: vec2f = q.xy / max(h.xy, vec2f(0.0001));
  let zn: f32 = q.z / max(h.z, 0.0001);
  let scale: f32 = min(h.x, min(h.y, h.z));
  let uc: vec2f = clamp(u, vec2f(-${SPAN}), vec2f(${SPAN}));
  // (all of it lies in the box of the grid: never nearer than that box)
  let e: vec3f = abs(vec3f(u, zn)) - vec3f(${SPAN}, ${SPAN}, ${SPAN});
  let around: f32 = length(max(e, vec3f(0.0))) + min(max(e.x, max(e.y, e.z)), 0.0);
  let f: vec2f = (uc + ${SPAN}) / ${2 * SPAN} * ${OUTLINE_N}.0 - 0.5;
  let gi: vec2i = vec2i(floor(f));
  let t: vec2f = f - floor(f);
  let t2: vec2f = t * t;
  let t3: vec2f = t2 * t;
  let w0: vec2f = -0.5 * t3 + t2 - 0.5 * t;
  let w1: vec2f = 1.5 * t3 - 2.5 * t2 + vec2f(1.0);
  let w2: vec2f = -1.5 * t3 + 2.0 * t2 + 0.5 * t;
  let w3: vec2f = 0.5 * t3 - 0.5 * t2;
  var s: f32 = 0.0;
  var slope: vec2f = vec2f(0.0);
  for (var b: i32 = 0; b < 4; b++) {
    let wy: f32 = select(select(select(w3.y, w2.y, b == 2), w1.y, b == 1), w0.y, b == 0);
    for (var a: i32 = 0; a < 4; a++) {
      let wx: f32 = select(select(select(w3.x, w2.x, a == 2), w1.x, a == 1), w0.x, a == 0);
      let v: vec4f = ${g}Raw(clamp(gi + vec2i(a - 1, b - 1), vec2i(0), vec2i(${OUTLINE_N - 1})));
      s = s + v.x * wx * wy;
      slope = slope + v.yz * wx * wy;
    }
  }
  let lift: f32 = zn * zn - s;
  let near: f32 = 0.9 * lift / max(sqrt(4.0 * zn * zn + dot(slope, slope)), 0.05);
  // (past the side of the grid: as far as from the side, less the way there; never less than the box, but a ray along
  // the box is not drawn to it, as it would be by the box alone)
  return vec4f(max(near - length(u - uc), around) * scale);`;
