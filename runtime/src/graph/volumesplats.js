// bbops live — Volume to Splats: the skin of a volume as small opaque discs, made once when the shape changes.
//
// A Volume Surface marches a ray through the volume for every pixel of every picture. This node asks the volume a fixed
// number of times instead, only when it changes, and leaves a disc (a surfel) on its skin wherever the skin passes a cell
// of a box: its place, the way it faces, its colour, a radius a little larger than a cell. A Render Points with the
// shape "splat" and the blend "nearest" draws them every picture, and lights them in a Shade. (The lesson of mote,
// github.com/3merillon/mote, MIT: the algorithm, not its code. plan/splat-surface-29-dec-2026.md.)
//
// How, in six passes of the held result (still.js leaves them all out while the volume and the sliders stand still):
//   f  the distance at every point of a lattice of N x N x N in the box (a cube along its longest side), z slices laid
//      out as tiles side by side, S across
//   g  for every column (x, y) of the lattice, 24 points of z in one cell: a bit per point where the skin passes its cube
//      (the cube of a point is crossed by a plane at distance d with normal n when |d| <= h/2 (|nx| + |ny| + |nz|);
//      the normal from the six neighbours, the distance divided by the length of the gradient, so a distance that is only
//      nearly one counts too)
//   k  how many bits each column has
//   r  the sum of k along each row, up to and with this column
//   o  the sum of all columns before and with this one, in the order y * N + x
//   '' the pool: splat i finds its column (a binary search in o), its point (counted along the bits of that column), and
//      then goes onto the skin with two Newton steps, takes the gradient as its normal and the volume's colour there.
//      More cells than room: they are thinned evenly (every so many). ''  place and radius, c colour, n normal.
// Every sum is of whole numbers, and nothing depends on the order in which the video card works: the splats are the same
// every time, on both backends.

import { UNIT } from './box.js';

export const SPLAT_POOL_ACROSS = 1024;
const BITS = 24; // a cell of f32 holds 24 bits exactly
// How fine the lattice is, and how many splats there is room for, by the target of the project: Web, Desktop, Render.
const DETAIL = { low: 128, high: 192, ultra: 256 };
const POOL = { low: 65536, high: 262144, ultra: 1048576 };
export const latticeOf = (choice, level) => (choice === 'target' ? DETAIL[level] || 192 : +choice || 128);
export const poolOf = (choice, level) => (choice === 'target' ? POOL[level] || 262144 : +choice || 65536);

const dims = (c) => {
  const n = latticeOf(c.choice('detail'), c.level), s = Math.ceil(Math.sqrt(n)), w = Math.ceil(n / BITS), m = poolOf(c.choice('points'), c.level);
  return { n, s, w, m, rows: Math.ceil(m / SPLAT_POOL_ACROSS) };
};
// The lattice: its first corner (xyz) and the side of a cell (w), in cells of the canvas.
const lattice = (c) => `  let unit: f32 = ${UNIT};
  let mid: vec3f = vec3f(U.grid.x * ${c.u('x')} * 0.01, U.grid.y * ${c.u('y')} * 0.01, ${c.u('z')} * unit);
  let boxHalf: vec3f = vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * unit * 0.5;
  let side: f32 = max(max(boxHalf.x, boxHalf.y), max(boxHalf.z, 0.0001)) * 2.0;
  let h: f32 = side / ${dims(c).n}.0;
  let corner: vec3f = mid - vec3f(side * 0.5);
`;
const fAt = (c, x, y, z) => { const { n, s } = dims(c); return `${c.grid}_fRaw(vec2i(${x} + ${n} * ((${z}) % ${s}), ${y} + ${n} * ((${z}) / ${s}))).x`; };
const at = (g, x, y) => `${g}Raw(vec2i(${x}, ${y})).x`;

// 1. the distance at every point of the lattice (far outside the box: nothing there)
const field = (c) => {
  const { n, s } = dims(c), sdf = c.vol('volume');
  return `  let z: i32 = (c.y / ${n}) * ${s} + c.x / ${n};
  if (z >= ${n}) { return vec4f(1.0e9); }
  let x: i32 = c.x % ${n};
  let y: i32 = c.y % ${n};
${lattice(c)}  let pos: vec3f = corner + (vec3f(f32(x), f32(y), f32(z)) + vec3f(0.5)) * h;
  let off: vec3f = abs(pos - mid) - boxHalf;
  if (max(off.x, max(off.y, off.z)) > 0.0) { return vec4f(1.0e9); }
  return vec4f(${sdf}(pos).x);`;
};
// 2. the bits of 24 points of a column whose cube the skin passes
const bits = (c) => {
  const { n, w } = dims(c);
  c.read(c.grid + '_f');
  return `  let x: i32 = c.x / ${w};
  let k: i32 = c.x - x * ${w};
  let y: i32 = c.y;
${lattice(c)}  var got: u32 = 0u;
  for (var b: i32 = 0; b < ${BITS}; b++) {
    let z: i32 = k * ${BITS} + b;
    if (z >= ${n}) { break; }
    let d: f32 = ${fAt(c, 'x', 'y', 'z')};
    if (abs(d) > 4.0 * h) { continue; }
    let x0: i32 = max(x - 1, 0);
    let x1: i32 = min(x + 1, ${n - 1});
    let y0: i32 = max(y - 1, 0);
    let y1: i32 = min(y + 1, ${n - 1});
    let z0: i32 = max(z - 1, 0);
    let z1: i32 = min(z + 1, ${n - 1});
    let ax: f32 = ${fAt(c, 'x1', 'y', 'z')};
    let bx: f32 = ${fAt(c, 'x0', 'y', 'z')};
    let ay: f32 = ${fAt(c, 'x', 'y1', 'z')};
    let by: f32 = ${fAt(c, 'x', 'y0', 'z')};
    let az: f32 = ${fAt(c, 'x', 'y', 'z1')};
    let bz: f32 = ${fAt(c, 'x', 'y', 'z0')};
    if (max(max(max(ax, bx), max(ay, by)), max(az, bz)) > 1.0e8) { continue; } // (beside the edge of the box)
    let g: vec3f = vec3f((ax - bx) / max(f32(x1 - x0), 1.0), (ay - by) / max(f32(y1 - y0), 1.0), (az - bz) / max(f32(z1 - z0), 1.0)) / h;
    let len: f32 = length(g);
    if (len < 0.000001) { continue; }
    let e: f32 = abs(d) / len;
    if (e <= 0.5 * h * (abs(g.x) + abs(g.y) + abs(g.z)) / len) { got = got | (1u << u32(b)); }
  }
  return vec4f(f32(got));`;
};
// How many bits are set in a cell of "g"
const ones = (v) => `  var ${v}n: u32 = 0u;
  for (var b: i32 = 0; b < ${BITS}; b++) { ${v}n = ${v}n + ((${v} >> u32(b)) & 1u); }
`;
// 3. how many in each column
const counts = (c) => {
  const { w } = dims(c);
  c.read(c.grid + '_g');
  return `  var all: u32 = 0u;
  for (var k: i32 = 0; k < ${w}; k++) {
    let v: u32 = u32(${at(c.grid + '_g', `c.x * ${w} + k`, 'c.y')} + 0.5);
${ones('v')}    all = all + vn;
  }
  return vec4f(f32(all));`;
};
// 4. along the row
const alongRows = (c) => { c.read(c.grid + '_k'); return `  var sum: f32 = 0.0;
  for (var x: i32 = 0; x <= c.x; x++) { sum = sum + ${at(c.grid + '_k', 'x', 'c.y')}; }
  return vec4f(sum);`; };
// 5. all before and with this column
const before = (c) => { const { n } = dims(c); c.read(c.grid + '_r'); return `  var sum: f32 = ${at(c.grid + '_r', 'c.x', 'c.y')};
  for (var y: i32 = 0; y < c.y; y++) { sum = sum + ${at(c.grid + '_r', String(n - 1), 'y')}; }
  return vec4f(sum);`; };
// 6. the splats
const pool = (c) => {
  const { n, w, m } = dims(c), sdf = c.vol('volume'), col = c.tinted('volume') ? c.vol('volume', 'color') : null;
  for (const g of ['_g', '_k', '_o']) c.read(c.grid + g);
  const o = (x, y) => `u32(${at(c.grid + '_o', x, y)} + 0.5)`;
  // the way the distance grows, at a place, six asks h * e apart
  const grad = c.fn('grad', 'vec3f', () => `  let a: vec3f = vec3f(${sdf}(at + vec3f(e, 0.0, 0.0)).x - ${sdf}(at - vec3f(e, 0.0, 0.0)).x, ${sdf}(at + vec3f(0.0, e, 0.0)).x - ${sdf}(at - vec3f(0.0, e, 0.0)).x, ${sdf}(at + vec3f(0.0, 0.0, e)).x - ${sdf}(at - vec3f(0.0, 0.0, e)).x);
  return a / max(length(a), 0.0000001);`, ', at: vec3f, e: f32');
  return `  more1 = vec4f(0.0);
  more2 = vec4f(0.0);
  let i: u32 = u32(c.y * ${SPLAT_POOL_ACROSS} + c.x);
  let total: u32 = ${o(String(n - 1), String(n - 1))};
  if (i >= ${m}u || total == 0u) { return vec4f(0.0); }
  // more cells than room: every so many of them, evenly
  var j: u32 = i;
  if (total > ${m}u) { j = min(u32(floor((f32(i) + 0.5) * f32(total) / ${m}.0)), total - 1u); }
  if (j >= total) { return vec4f(0.0); }
  // the column: the first whose sum so far is above j
  var lo: i32 = 0;
  var hi: i32 = ${n * n - 1};
  for (var s: i32 = 0; s < 18; s++) {
    if (lo >= hi) { break; }
    let half2: i32 = (lo + hi) / 2;
    if (${o(`(half2 % ${n})`, `(half2 / ${n})`)} > j) { hi = half2; } else { lo = half2 + 1; }
  }
  let x: i32 = lo % ${n};
  let y: i32 = lo / ${n};
  var left: u32 = j - (${o('x', 'y')} - u32(${at(c.grid + '_k', 'x', 'y')} + 0.5));
  // and its point along the column
  var z: i32 = -1;
  for (var k: i32 = 0; k < ${w}; k++) {
    if (z >= 0) { break; }
    let v: u32 = u32(${at(c.grid + '_g', `x * ${w} + k`, 'y')} + 0.5);
${ones('v')}    if (left >= vn) { left = left - vn; continue; }
    for (var b: i32 = 0; b < ${BITS}; b++) {
      if (((v >> u32(b)) & 1u) == 1u) {
        if (left == 0u) { z = k * ${BITS} + b; break; }
        left = left - 1u;
      }
    }
  }
  if (z < 0) { return vec4f(0.0); }
${lattice(c)}  var pos: vec3f = corner + (vec3f(f32(x), f32(y), f32(z)) + vec3f(0.5)) * h;
  // onto the skin: two Newton steps along the gradient, each at most a cell
  var nrm: vec3f = ${grad}(vec2f(0.0), pos, 0.35 * h);
  for (var t: i32 = 0; t < 2; t++) {
    let d: f32 = ${sdf}(pos).x;
    pos = pos - nrm * clamp(d, -h, h);
  }
  nrm = ${grad}(vec2f(0.0), pos, 0.35 * h);
  let tint: vec3f = ${col ? `${col}(pos).rgb` : 'vec3f(1.0)'};
  more1 = vec4f(${c.choice('colours') === 'own' ? c.u('colour') : `tint * ${c.u('colour')}`}, 1.0);
  more2 = vec4f(nrm, 0.0);
  return vec4f(pos, max(${c.u('size')}, 0.0) * h);`;
};

export const volumeToSplats = {
  group: 'Points', title: 'Volume to Splats', rule: 'verb', added: '2026-12-29', topics: ['3D>volumetopoints', 'Particles'],
  also: ['Surfels', 'Splats from volume', 'SDF to splats', 'Volume to surfels', 'Discs on the skin', 'Point cloud from SDF', 'Bake to points', 'Model to splats', 'Sculpt to splats'],
  help: 'The skin of a volume as small opaque discs (splats): wherever the skin passes a cell of a box, one disc lies on it, facing the way the skin faces, with the colour of the volume there. ' +
    'They are made only when the volume or a slider here changes, not in every picture, so a Model, a Sculpt or a Shape 3D that stands still costs only its drawing: a Render Points with the shape "splat" and the blend "nearest", through a Camera, into a Shade. ' +
    'Glass, smoke and edges as sharp as a pixel stay with the Volume Surface. "detail" is how many cells across the box: more is finer and costs more when the shape changes.',
  uses: ['a modelled figure that turns in front of the camera and is drawn every picture without a ray', 'a sculpted head on a phone, where a ray through every pixel is too slow'],
  in: [{ name: 'volume', type: 'volume', help: 'the volume: a Model, a Sculpt, a Shape 3D, a Volume Combine, any volume' }],
  types: { out: 'points' },
  params: {
    detail: { v: 'target', choice: ['target', '64', '96', '128', '160', '192', '256'], help: 'how many cells across the longest side of the box. "target" follows the target of the project: Web 128, Desktop 192, Render 256. Twice as fine is four times as many splats and eight times the asks when the shape changes' },
    points: { v: 'target', choice: ['target', '16384', '65536', '262144', '1048576'], help: 'room for how many splats at most; a skin with more cells is thinned evenly (it gets holes). "target": Web 65536, Desktop 262144, Render 1048576' },
    size: { v: 1.1, min: 0.3, max: 4, soft: [0.6, 2], help: 'the radius of a disc, in cells of the box: a little more than 1 closes the skin' },
    colours: { v: 'volume', choice: ['volume', 'own'], help: '"volume": the colour of the volume there (white without one), "own": "colour" for all' },
    colour: { v: [1.0, 1.0, 1.0], help: 'for "own": the colour of every splat; for "volume": times this' },
    x: { tab: 'Box', v: 50, min: -100, max: 200, soft: [0, 100], help: 'the middle of the box the skin is looked for in, in % of the width of the canvas' },
    y: { tab: 'Box', v: 50, min: -100, max: 200, soft: [0, 100], help: 'its middle, in % of the height' },
    z: { tab: 'Box', v: 0, min: -200, max: 200, soft: [-50, 50], help: 'how far towards you, in % of the height' },
    width: { tab: 'Box', v: 100, min: 1, max: 400, soft: [10, 200], help: 'how wide the box is, in % of the canvas height. The cells are as large as the longest side divided by "detail": a box as small as the shape gives the finest skin' },
    height: { tab: 'Box', v: 100, min: 1, max: 400, soft: [10, 200], help: 'how tall' },
    depth: { tab: 'Box', v: 100, min: 1, max: 400, soft: [10, 200], help: 'how deep' },
  },
  after: ['renderpoints', 'pointsbegin', 'pointstyle'],
  icon: '<path d="M5 15c0-5 3-10 7-10s7 5 7 10"/><ellipse cx="7" cy="14" rx="2.2" ry="1.2"/><ellipse cx="12" cy="7.5" rx="2.2" ry="1.2"/><ellipse cx="17" cy="14" rx="2.2" ry="1.2"/><ellipse cx="12" cy="17" rx="2.2" ry="1.2"/>',
  count: (get, into, level) => poolOf(String(get('points')), level),
  splats: true, // its points are splats: the Camera turns them (compile.js, fromSplats)
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => {
      const { n, s, w, rows } = dims(c);
      return [
        { to: 'f', prec: 'r32', size: [n * s, n * s], body: field },
        { to: 'g', prec: 'r32', size: [n * w, n], body: bits },
        { to: 'k', prec: 'r32', size: [n, n], body: counts },
        { to: 'r', prec: 'r32', size: [n, n], body: alongRows },
        { to: 'o', prec: 'r32', size: [n, n], body: before },
        { to: '', size: [SPLAT_POOL_ACROSS, rows], points: true, also: ['c', 'n'], body: pool },
      ];
    },
  },
  out: { out: (c) => {
    c.lib('quat');
    for (const g of ['', '_c', '_n']) c.read(c.grid + g);
    const cell = (g) => `${c.grid}${g}Raw(vec2i(i32(i % ${SPLAT_POOL_ACROSS}u), i32(i / ${SPLAT_POOL_ACROSS}u)))`;
    return `  let a: vec4f = ${cell('')};
  let col: vec4f = ${cell('_c')};
  let nrm: vec3f = ${cell('_n')}.xyz;
  var q: Point = mkPoint(a.xyz, 0.0, vec3f(0.0), 0.0, col, max(a.w, 0.0), 0.0, f32(i), 0.0);
  q.nrm = nrm;
  // a flat disc: its own z is the normal (the turn that takes z there, the short way round)
  let zz: f32 = nrm.z;
  if (zz < -0.9999) { q.spin = vec4f(1.0, 0.0, 0.0, 0.0); } else { q.spin = normalize(vec4f(-nrm.y, nrm.x, 0.0, 1.0 + zz)); }
  q.axes = vec3f(1.0, 1.0, 0.0);
  return q;`;
  } },
};
