// bbops live — smooth edges: the finished picture of a moment, averaged with the pictures before it, each made shifted by a
// part of a pixel (U.renderJitter in the picture's kernel, compile.js). Written once in the kernel dialect: WebGPU takes it
// as it is, WebGL2 through toGLSL(). Each backend supplies curRaw(c) and histRaw(c): the texel c of the picture of this
// moment and of the history, clamped to the edge.
//
// Two uses, one pass:
//   - a still picture (index.js, "rest"): a running mean of the same moment, shifted each time: Q.x is 1/k for the k-th,
//     nothing else. After 16 the picture is what 16 samples a pixel give, and it rests.
//   - temporal (the Output's anti-alias: temporal): the history is clipped to the colours around the pixel in this
//     picture (3 x 3, in YCoCg: within one deviation of their mean), and mixed in at a weight that drops where this picture and the history differ strongly
//     (after the TAA of Playdead's INSIDE, there 0.88 to 0.97 of the history, here 0.8 to 0.95: fast lines
//     trailed less, flowlines 15.7 against 14.3 at the edges, settle 1.34 against 1.74). No motion vectors: what moves
//     fast leaves a short trail. Q.z = 1.
// What it reads and writes is what the screen shows: display values 0..1, colour times coverage (premultiplied). The
// history keeps 16 bits a channel; the canvas gets it clamped, colour at or below its alpha.
//
// Q: (blend: the weight of this picture, reset: 1 = this picture alone, clip: 1 = temporal, 0)

const tap = (x, y) => `  s = curRaw(c + vec2i(${x}, ${y}));
  t = vec4f(smoothYcocg(s.rgb), s.a);
  lo = min(lo, t); hi = max(hi, t); m1 = m1 + t; m2 = m2 + t * t;
`;

export const SMOOTH = /* wgsl */ `
fn smoothYcocg(c: vec3f) -> vec3f {
  return vec3f(dot(c, vec3f(0.25, 0.5, 0.25)), dot(c, vec3f(0.5, 0.0, -0.5)), dot(c, vec3f(-0.25, 0.5, -0.25)));
}
fn smoothRgb(y: vec3f) -> vec3f {
  return vec3f(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z);
}
fn smoothAt(c: vec2i, q: vec4f) -> vec4f {
  let cur: vec4f = curRaw(c);
  if (q.y > 0.5) { return cur; }
  let was: vec4f = histRaw(c);
  if (q.z < 0.5) { return mix(was, cur, q.x); }
  var s: vec4f = cur;
  var t: vec4f = vec4f(smoothYcocg(cur.rgb), cur.a);
  var lo: vec4f = t;
  var hi: vec4f = t;
  var m1: vec4f = t;
  var m2: vec4f = t * t;
${[[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([x, y]) => tap(x, y)).join('')}  let h: vec4f = vec4f(smoothYcocg(was.rgb), was.a);
  // The box of what may be kept: the mean of the 9 and one deviation around it (variance clipping, Salvi 2016), within
  // the smallest and largest of them. Where many lines cross, the smallest and largest alone let a trail through.
  let mean: vec4f = m1 / 9.0;
  let dev: vec4f = sqrt(max(m2 / 9.0 - mean * mean, vec4f(0.0)));
  let kept: vec4f = clamp(h, max(lo, mean - dev), min(hi, mean + dev));
  let a: f32 = vec4f(smoothYcocg(cur.rgb), cur.a).x;
  let b: f32 = kept.x;
  let differ: f32 = abs(a - b) / max(a, max(b, 0.2));
  let same: f32 = 1.0 - differ;
  let keep: f32 = mix(0.8, 0.95, same * same);
  return mix(vec4f(smoothRgb(kept.xyz), kept.w), cur, max(1.0 - keep, q.x));
}
fn smoothShown(v: vec4f) -> vec4f {
  let a: f32 = clamp(v.a, 0.0, 1.0);
  return vec4f(min(max(v.rgb, vec3f(0.0)), vec3f(a)), a);
}
`;

// The k-th place inside a pixel (k from 1), as x and y from -0.5 to 0.5: Halton in bases 2 and 3, 16 places and again.
export function smoothPlace(k) {
  const h = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const i = ((k - 1) % 16) + 1;
  return [h(i, 2) - 0.5, h(i, 3) - 0.5];
}
// How many shifted pictures a still picture is the mean of.
export const STILL_SAMPLES = 16;
