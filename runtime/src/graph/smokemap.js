// bbops live — the smoke as each lamp sees it: one map per lamp in place of a walk per pixel.
//
// A Shade with something in "smoke" (a fluid through a Points to Density, a Smoke 3D) and "caustics" bends the light of
// a lamp by how the thickness of the smoke in its way curves: it looks at that thickness at four places around the way
// to the lamp. With "smoke light" on rays every pixel walks to the lamp five times for that. With "smoke light" on map
// the lamp walks once: a hidden node, put in by resolveSmokeMap() before compiling,
//
//   smokemap   a grid of SMOKE_MAP x SMOKE_MAP rays per lamp (SMOKE_LAMPS lamps side by side), each from the lamp through
//              the box of the smoke (the Shade's part "smokeRays", below). A ray keeps how much smoke it met in all, and
//              where, counted from the lamp, it had met none of it, a sixth, two sixths ... and all of it: seven
//              distances and the sum in two cells, the upper half of the map (first four) and the lower half (the rest).
//              First a ray in every FIND by FIND cells looks where the lamp sees smoke at all; the map holds only that
//              part of what the lamp sees, so its cells are as fine as they can be.
//
// The Shade still walks once, for the shadow itself (that stays as it was, to the bit). The four places around are read
// from the map: how much smoke lies between such a place and the lamp is the part of its ray up to the place, in a
// straight line between those distances (smokeDeepMap, four rays around the place, each read at its own distance). The
// rays of a lamp with a place spread from it, where those of the walk lie side by side: so the four places lie as much
// further apart as the place is further from the lamp than the smoke, and the light bends as much as it did.
// A lamp with a place sees all around it (an octahedron), so it may stand anywhere, in the smoke too; a sun looks along
// its light at the whole box. Lamps after the fourth keep the walk. Nothing is left to chance: the same step gives the
// same picture.

import { boxOf } from './box.js';

export const SMOKE_MAP = 512;
export const SMOKE_LAMPS = 4;
const FIND = 8; // the rays that look where the smoke is: one in FIND by FIND cells of the map

// The box of the smoke (lo, size), as the walk of rays.js has it.
export const smokeBox = (c, vol = 'smoke') => { const box = c.volBox(vol); return box ? boxOf({ id: box }) : `  let size: vec3f = U.grid.xyy;
  let lo: vec3f = vec3f(0.0, 0.0, U.grid.y * -0.5);
`; };

// How lamp la, lc looks at the box lo, size: eye, w (the way its light goes, to the middle of the box), a and b
// (across), fit: x half the width of what a sun sees, y 1 for a sun. A lamp with a place sees all around it: its map is
// an octahedron, turned so that the middle of the box lies in the middle of the map, where its cells are finest.
export const FRAME = `  let mid: vec3f = lo + size * 0.5;
  let sun: bool = la.w > 0.5;
  var w: vec3f = mid - vec3f(la.xyz);
  if (sun) { w = -vec3f(cos(lc.z) * cos(lc.w), sin(lc.z) * cos(lc.w), sin(lc.w)); }
  w = w / max(length(w), 0.0001);
  let a: vec3f = normalize(cross(w, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(w.y) > 0.7)));
  let b: vec3f = cross(w, a);
  let big: f32 = length(size);
  var eye: vec3f = vec3f(la.xyz);
  if (sun) { eye = mid - w * big; }
  var fit: vec3f = vec3f(1.0, select(0.0, 1.0, sun), 1.0);
  if (sun) {
    fit.x = 0.0;
    for (var i: i32 = 0; i < 8; i++) {
      let q: vec3f = lo + size * vec3f(f32(i % 2), f32((i / 2) % 2), f32(i / 4)) - mid;
      fit.x = max(fit.x, max(abs(dot(q, a)), abs(dot(q, b))));
    }
    fit.x = fit.x * 1.02 + 0.0001;
  }
`;

// The part "smokeRays" of the Shade: the ray of the map at p (in its cells, SMOKE_LAMPS maps side by side).
// lamps: [a, b, c] of every lamp of the Shade, kernel text. rho: the density at a place of the world.
export function smokeRays(c, lamps, rho) {
  const list = lamps.slice(0, SMOKE_LAMPS);
  return `  let tile: i32 = i32(floor(p.x / ${SMOKE_MAP}.0));
  let lower: bool = p.y >= ${SMOKE_MAP}.0;
  var la: vec4f = vec4f(0.0);
  var lc: vec4f = vec4f(0.0);
${list.map(([a, , cc], k) => `  if (tile == ${k}) { la = ${a}; lc = ${cc}; }
`).join('')}  if (tile >= ${list.length} || lc.y < 0.5) { return vec4f(0.0); }
${smokeBox(c)}${FRAME}  let u: vec2f = (vec2f(p.x - f32(tile) * ${SMOKE_MAP}.0, p.y - select(0.0, ${SMOKE_MAP}.0, lower)) / ${SMOKE_MAP}.0) * 2.0 - 1.0;
  var o: vec3f = eye;
  var d: vec3f = w;
  if (sun) { o = eye + (a * u.x + b * u.y) * fit.x; }
  else {
    // (back from the octahedron: the way this cell looks)
    var l: vec3f = vec3f(u, 1.0 - abs(u.x) - abs(u.y));
    if (l.z < 0.0) { l = vec3f((1.0 - abs(u.yx)) * vec2f(select(-1.0, 1.0, u.x >= 0.0), select(-1.0, 1.0, u.y >= 0.0)), l.z); }
    l = normalize(l);
    d = a * l.x + b * l.y + w * l.z;
  }
  let way: vec3f = d + vec3f(0.00000137);
  let ta: vec3f = (lo - o) / way;
  let tb: vec3f = (lo + size - o) / way;
  let start: f32 = max(max(min(ta.x, tb.x), max(min(ta.y, tb.y), min(ta.z, tb.z))), 0.0);
  let end: f32 = min(max(ta.x, tb.x), min(max(ta.y, tb.y), max(ta.z, tb.z)));
  if (end <= start) { return vec4f(0.0); }
  let many: i32 = max(i32(U.shadow) * 2, 32);
  let stride: f32 = (end - start) / f32(many);
  var sum: f32 = 0.0;
  for (var k: i32 = 0; k < many; k++) { sum = sum + max(${rho}(o + way * (start + stride * (f32(k) + 0.5))).x, 0.0); }
  if (sum <= 0.0) { return vec4f(0.0); }
  // (a second walk over the same places: where the smoke met so far passes each of the four parts this cell keeps,
  // the smoke taken as even within each step)
  let goal: vec4f = select(vec4f(0.0, 1.0, 2.0, 3.0), vec4f(4.0, 5.0, 5.99999, 0.0), lower) / 6.0 * sum;
  var at: vec4f = vec4f(end);
  var got: f32 = 0.0;
  for (var k: i32 = 0; k < many; k++) {
    let v: f32 = max(${rho}(o + way * (start + stride * (f32(k) + 0.5))).x, 0.0);
    if (v > 0.0) {
      let t: vec4f = vec4f(start + stride * f32(k)) + stride * clamp((goal - got) / v, vec4f(0.0), vec4f(1.0));
      if (at.x >= end && got + v >= goal.x) { at.x = t.x; }
      if (at.y >= end && got + v >= goal.y) { at.y = t.y; }
      if (at.z >= end && got + v >= goal.z) { at.z = t.z; }
      if (at.w >= end && got + v >= goal.w) { at.w = t.w; }
    }
    got = got + v;
  }
  if (lower) { at.w = sum * stride / (0.1 * U.grid.y); }
  return at;`;
}

// Kernel text for rays.js: what is left of the light of lamp k past the smoke, and how much its thickness draws it
// together (smokeLens of rays.js, read from the map). walk: the walk of rays.js, for the shadow itself.
export function smokeMapLens(c, walk) {
  const read = c.fn('smokeMapRead', 'f32', () => `  // (one ray of the map: the part of its smoke up to t, from 0 before the first to all of it after the last)
  let r: vec4f = ${c.in('smokeMap', 'cell + 0.5')};
  let s: vec4f = ${c.in('smokeMap', `cell + vec2f(0.5, ${SMOKE_MAP}.5)`)};
  if (s.w <= 0.0 || t <= r.x) { return 0.0; }
  if (t >= s.z) { return s.w; }
  var near: f32 = r.x;
  var away: f32 = r.y;
  var done: f32 = 0.0;
  if (t > r.y) { near = r.y; away = r.z; done = 1.0; }
  if (t > r.z) { near = r.z; away = r.w; done = 2.0; }
  if (t > r.w) { near = r.w; away = s.x; done = 3.0; }
  if (t > s.x) { near = s.x; away = s.y; done = 4.0; }
  if (t > s.y) { near = s.y; away = s.z; done = 5.0; }
  return s.w * (done + clamp((t - near) / max(away - near, 0.0001), 0.0, 1.0)) / 6.0;`, ', cell: vec2f, t: f32');
  const square = c.fn('smokeMapSquare', 'vec3f', () => `  var t: f32 = length(x - eye);
  var m: vec2f = vec2f(0.0);
  if (fit.y > 0.5) {
    t = dot(x - eye, w);
    m = vec2f(dot(x - eye, a), dot(x - eye, b)) / fit.x;
  } else {
    // (the octahedron: the way from the lamp, folded onto a square)
    let v: vec3f = vec3f(dot(x - eye, a), dot(x - eye, b), dot(x - eye, w));
    let n: vec3f = v / max(abs(v.x) + abs(v.y) + abs(v.z), 0.000001);
    m = n.xy;
    if (n.z < 0.0) { m = (1.0 - abs(n.yx)) * vec2f(select(-1.0, 1.0, n.x >= 0.0), select(-1.0, 1.0, n.y >= 0.0)); }
  }
  return vec3f(m, t);`, ', x: vec3f, eye: vec3f, w: vec3f, a: vec3f, b: vec3f, fit: vec3f');
  // (x as a place in the map, in its cells, and how far along its ray: z below 0 where the map has no ray)
  const at = c.fn('smokeMapAt', 'vec3f', () => `  let mt: vec3f = ${square}(p, x, eye, w, a, b, fit);
  let m: vec2f = mt.xy;
  let t: f32 = mt.z;
  // (the map holds only the part of the square where the lamp sees smoke: box, in cells of the whole square)
  let box: vec4f = ${c.in('smokeMapBox', 'vec2f(f32(tile) + 0.5, 0.5)')};
  if (box.x >= box.z) { return vec3f(-1.0); }
  let q: vec2f = ((m * 0.5 + 0.5) * ${SMOKE_MAP}.0 - box.xy) / (box.zw - box.xy) * ${SMOKE_MAP}.0 - 0.5;
  if (min(q.x, q.y) < -0.5 || max(q.x, q.y) > ${SMOKE_MAP}.0 - 0.5) { return vec3f(-1.0); }
  return vec3f(q, t);`, ', x: vec3f, eye: vec3f, w: vec3f, a: vec3f, b: vec3f, fit: vec3f, tile: i32');
  // (the four rays of the map around x, each as much as it lies near it. Rays on both sides of a seam of the octahedron
  // do not lie side by side: a ray that looks away from x by more than a few cells counts for nothing)
  const near = c.fn('smokeMapNear', 'vec4f', () => `  let cell: vec2f = clamp(floor(q), vec2f(0.0), vec2f(${SMOKE_MAP - 2}.0));
  let f: vec2f = clamp(q - cell, vec2f(0.0), vec2f(1.0));
  var wt: vec4f = vec4f((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  if (fit.y > 0.5) { return wt; }
  let box: vec4f = ${c.in('smokeMapBox', 'vec2f(f32(tile) + 0.5, 0.5)')};
  let way: vec3f = normalize(x - eye);
  let wide: f32 = 12.0 * (box.z - box.x) / (${SMOKE_MAP}.0 * ${SMOKE_MAP}.0);
  let most: f32 = 1.0 - 0.5 * wide * wide;
    {
      let u: vec2f = (box.xy + (cell + vec2f(0.5, 0.5)) / ${SMOKE_MAP}.0 * (box.zw - box.xy)) / ${SMOKE_MAP}.0 * 2.0 - 1.0;
      var l: vec3f = vec3f(u, 1.0 - abs(u.x) - abs(u.y));
      if (l.z < 0.0) { l = vec3f((1.0 - abs(u.yx)) * vec2f(select(-1.0, 1.0, u.x >= 0.0), select(-1.0, 1.0, u.y >= 0.0)), l.z); }
      if (dot(normalize(a * l.x + b * l.y + w * l.z), way) < most) { wt.x = 0.0; }
    }
    {
      let u: vec2f = (box.xy + (cell + vec2f(1.5, 0.5)) / ${SMOKE_MAP}.0 * (box.zw - box.xy)) / ${SMOKE_MAP}.0 * 2.0 - 1.0;
      var l: vec3f = vec3f(u, 1.0 - abs(u.x) - abs(u.y));
      if (l.z < 0.0) { l = vec3f((1.0 - abs(u.yx)) * vec2f(select(-1.0, 1.0, u.x >= 0.0), select(-1.0, 1.0, u.y >= 0.0)), l.z); }
      if (dot(normalize(a * l.x + b * l.y + w * l.z), way) < most) { wt.y = 0.0; }
    }
    {
      let u: vec2f = (box.xy + (cell + vec2f(0.5, 1.5)) / ${SMOKE_MAP}.0 * (box.zw - box.xy)) / ${SMOKE_MAP}.0 * 2.0 - 1.0;
      var l: vec3f = vec3f(u, 1.0 - abs(u.x) - abs(u.y));
      if (l.z < 0.0) { l = vec3f((1.0 - abs(u.yx)) * vec2f(select(-1.0, 1.0, u.x >= 0.0), select(-1.0, 1.0, u.y >= 0.0)), l.z); }
      if (dot(normalize(a * l.x + b * l.y + w * l.z), way) < most) { wt.z = 0.0; }
    }
    {
      let u: vec2f = (box.xy + (cell + vec2f(1.5, 1.5)) / ${SMOKE_MAP}.0 * (box.zw - box.xy)) / ${SMOKE_MAP}.0 * 2.0 - 1.0;
      var l: vec3f = vec3f(u, 1.0 - abs(u.x) - abs(u.y));
      if (l.z < 0.0) { l = vec3f((1.0 - abs(u.yx)) * vec2f(select(-1.0, 1.0, u.x >= 0.0), select(-1.0, 1.0, u.y >= 0.0)), l.z); }
      if (dot(normalize(a * l.x + b * l.y + w * l.z), way) < most) { wt.w = 0.0; }
    }
  let all: f32 = wt.x + wt.y + wt.z + wt.w;
  if (all > 0.0) { return wt / all; }
  return vec4f(select(0.0, 1.0, f.x < 0.5 && f.y < 0.5), select(0.0, 1.0, f.x >= 0.5 && f.y < 0.5), select(0.0, 1.0, f.x < 0.5 && f.y >= 0.5), select(0.0, 1.0, f.x >= 0.5 && f.y >= 0.5));`, ', q: vec2f, x: vec3f, eye: vec3f, w: vec3f, a: vec3f, b: vec3f, fit: vec3f, tile: i32');
  // (how far the middle of the smoke is from the lamp around the way to x: the rays that looked where it is, smoothed)
  const middle = c.fn('smokeMapMiddle', 'f32', () => `  let m: vec2f = ${square}(p, x, eye, w, a, b, fit).xy;
  return ${c.in('smokeMapMid', `(m * 0.5 + 0.5) * ${SMOKE_MAP / FIND}.0 + vec2f(f32(tile) * ${SMOKE_MAP / FIND}.0, 0.0)`)}.x;`, ', x: vec3f, eye: vec3f, w: vec3f, a: vec3f, b: vec3f, fit: vec3f, tile: i32');
  // (the four rays around the place, each read at its own distance)
  const deep = c.fn('smokeDeepMap', 'f32', () => `  let here: vec3f = ${at}(p, x, eye, w, a, b, fit, tile);
  if (here.z < 0.0) { return 0.0; }
  let wt: vec4f = ${near}(p, here.xy, x, eye, w, a, b, fit, tile);
  let base: vec2f = clamp(floor(here.xy), vec2f(0.0), vec2f(${SMOKE_MAP - 2}.0)) + vec2f(f32(tile) * ${SMOKE_MAP}.0, 0.0);
  return ${[0, 1, 2, 3].map((k) => `${read}(p, base + vec2f(${k & 1}.0, ${k >> 1}.0), here.z) * wt.${'xyzw'[k]}`).join(' + ')};`, ', x: vec3f, eye: vec3f, w: vec3f, a: vec3f, b: vec3f, fit: vec3f, tile: i32');
  return c.fn('smokeMapLens', 'f32', () => `${smokeBox(c)}${FRAME}  let dark: f32 = exp(-${walk}(p, o, d, far) * max(${c.u('smokeDensity')}, 0.0));
  let much: f32 = ${c.u('caustics')};
  if (much <= 0.0) { return dark; }
  var h: f32 = 0.02 * U.grid.y;
  let e: vec3f = normalize(cross(d, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(d.y) > 0.7)));
  let g: vec3f = cross(d, e);
  // (h apart where the light meets the smoke: how far that is, the rays that looked where it is found it)
  let halfway: f32 = ${middle}(p, o, eye, w, a, b, fit, tile);
  if (fit.y < 0.5 && halfway > 1.0) { h = h * clamp(length(o - eye) / halfway, 1.0, 8.0); }
  let curve: f32 = ${deep}(p, o + e * h, eye, w, a, b, fit, tile) + ${deep}(p, o - e * h, eye, w, a, b, fit, tile)
    + ${deep}(p, o + g * h, eye, w, a, b, fit, tile) + ${deep}(p, o - g * h, eye, w, a, b, fit, tile) - 4.0 * ${deep}(p, o, eye, w, a, b, fit, tile);
  return dark * clamp(1.0 - much * curve, 0.0, 6.0);`, ', o: vec3f, d: vec3f, la: vec4f, lc: vec4f, tile: i32, far: f32');
}

export const smokeMap = {
  hidden: true, group: 'Utility', title: 'Smoke Map', help: 'The smoke as each lamp of a Shade sees it: how much of it a ray from the lamp meets, and where, for its caustics.',
  in: [{ name: 'rays' }], types: { out: 'value', box: 'value', mid: 'value' },
  hold: {
    prec: 'f32',
    scale: () => 1,
    steps: [
      // Where each lamp sees smoke: one ray in every FIND by FIND cells of the whole square (its lower half has the sum).
      { to: 'c', size: [SMOKE_MAP / FIND * SMOKE_LAMPS, SMOKE_MAP / FIND], body: (c) => `  let at: vec2f = vec2f(c) * ${FIND}.0 + ${FIND / 2}.0;
  return vec4f(${c.in('rays', `at + vec2f(0.0, ${SMOKE_MAP}.0)`)}.w, ${c.in('rays', 'at')}.w, 0.0, 0.0);` },
      // The box around those rays per lamp, a ray wider on every side, in cells of the whole square; below it how far the
      // middle of the smoke is from the lamp, the mean of those rays (each as much as it met).
      { to: 'r', size: [SMOKE_LAMPS, 2], body: (c) => { c.read(c.grid + '_c'); return `  var lo: vec2f = vec2f(${SMOKE_MAP}.0);
  var hi: vec2f = vec2f(-1.0);
  var far: vec2f = vec2f(0.0);
  let many: i32 = min(${SMOKE_MAP / FIND}, max(i32(U.shadow), 16) * 8); // (a number of rounds the compiler does not know)
  for (var j: i32 = 0; j < many; j++) {
    for (var i: i32 = 0; i < many; i++) {
      let got: vec4f = ${c.grid}_cRaw(vec2i(c.x * ${SMOKE_MAP / FIND} + i, j));
      if (got.x > 0.0) { lo = min(lo, vec2f(f32(i), f32(j))); hi = max(hi, vec2f(f32(i), f32(j))); far = far + vec2f(got.y, 1.0) * got.x; }
    }
  }
  if (hi.x < 0.0) { return vec4f(1.0, 1.0, 0.0, 0.0); } // (no smoke)
  if (c.y > 0) { return vec4f(far.x / far.y, 0.0, 0.0, 0.0); }
  return vec4f(max(lo - 0.5, vec2f(0.0)), min(hi + 1.5, vec2f(${SMOKE_MAP / FIND}.0))) * ${FIND}.0;`; } },
      // How far the middle of the smoke is from the lamp, smoothed over the rays that looked where it is (each as much as
      // it met; where none of them met any, the mean of the lamp): so it goes on where the smoke stops.
      { to: 'm', size: [SMOKE_MAP / FIND * SMOKE_LAMPS, SMOKE_MAP / FIND], body: (c) => { c.read(c.grid + '_c'); c.read(c.grid + '_r'); return `  let tile: i32 = c.x / ${SMOKE_MAP / FIND};
  let all: f32 = ${c.grid}_rRaw(vec2i(tile, 1)).x;
  var sum: vec2f = vec2f(0.0);
  let many: i32 = min(25, max(i32(U.shadow), 16) * 8); // (a number of rounds the compiler does not know)
  for (var k: i32 = 0; k < many; k++) {
    let o: vec2i = vec2i(k % 5, k / 5) - vec2i(2);
    let q: vec2i = c + o;
    if (q.x < tile * ${SMOKE_MAP / FIND} || q.x >= (tile + 1) * ${SMOKE_MAP / FIND} || q.y < 0 || q.y >= ${SMOKE_MAP / FIND}) { continue; }
    let got: vec4f = ${c.grid}_cRaw(q);
    let much: f32 = got.x * f32((3 - abs(o.x)) * (3 - abs(o.y)));
    sum = sum + vec2f(got.y, 1.0) * much;
  }
  return vec4f(select(all, sum.x / max(sum.y, 0.000001), sum.y > 0.0));`; } },
      // The rays of the map, all within that box.
      { to: '', size: [SMOKE_MAP * SMOKE_LAMPS, SMOKE_MAP * 2], body: (c) => { c.read(c.grid + '_r'); return `  let tile: i32 = c.x / ${SMOKE_MAP};
  let box: vec4f = ${c.grid}_rRaw(vec2i(tile, 0));
  if (box.x >= box.z) { return vec4f(0.0); }
  let lower: f32 = select(0.0, ${SMOKE_MAP}.0, c.y >= ${SMOKE_MAP});
  let u: vec2f = (vec2f(f32(c.x - tile * ${SMOKE_MAP}), f32(c.y) - lower) + 0.5) / ${SMOKE_MAP}.0;
  return ${c.in('rays', `mix(box.xy, box.zw, u) + vec2f(f32(tile) * ${SMOKE_MAP}.0, lower)`)};`; } },
    ],
  },
  // p: a place in the map, in its cells (the middle of a cell is .5).
  out: { mid: (c) => { c.read(c.grid + '_m'); return `  let n: f32 = ${SMOKE_MAP / FIND}.0;
  let tile: i32 = clamp(i32(floor(p.x / n)), 0, ${SMOKE_LAMPS - 1});
  let q: vec2f = clamp(p - vec2f(f32(tile) * n, 0.0) - 0.5, vec2f(0.0), vec2f(n - 1.0));
  let i: vec2i = vec2i(min(floor(q), vec2f(n - 2.0)));
  let t: vec2f = q - vec2f(i);
  let o: vec2i = i + vec2i(tile * ${SMOKE_MAP / FIND}, 0);
  return mix(mix(${c.grid}_mRaw(o), ${c.grid}_mRaw(o + vec2i(1, 0)), t.x), mix(${c.grid}_mRaw(o + vec2i(0, 1)), ${c.grid}_mRaw(o + vec2i(1, 1)), t.x), t.y);`; },
    box: (c) => { c.read(c.grid + '_r'); return `  return ${c.grid}_rRaw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${SMOKE_LAMPS - 1}, 1)));`; }, out: (c) => `  return ${c.grid}Raw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${SMOKE_MAP * SMOKE_LAMPS - 1}, ${SMOKE_MAP * 2 - 1})));` },
};

// Every Shade with "smoke light" on map, something in "smoke", "caustics" and a Light gets its map. Before the lamps become wires.
export function resolveSmokeMap(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, input) => wires.some((w) => w.to[0] === id && w.to[1] === input);
  const bends = (id) => nodes[id].params?.caustics !== undefined || !!nodes[id].keys?.caustics?.length || into(id, 'p:caustics');
  const ids = Object.keys(nodes).filter((id) => nodes[id].type === 'shade' && !nodes[id].bypass && nodes[id].params?.smokeLight === 'map' && bends(id) && into(id, 'smoke') && into(id, 'light'));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of ids) {
    const map = `${id}_smap`;
    out.nodes[map] = { type: 'smokemap', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    out.wires.push({ from: [id, 'smokeRays'], to: [map, 'rays'] }, { from: [map, 'out'], to: [id, 'smokeMap'] }, { from: [map, 'box'], to: [id, 'smokeMapBox'] }, { from: [map, 'mid'], to: [id, 'smokeMapMid'] });
  }
  return out;
}
