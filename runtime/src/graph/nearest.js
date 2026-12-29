// bbops live — Render Points on the blend "nearest": opaque splats without sorting, smoothed by their neighbours.
//
// For splats that cover (those of a Volume to Splats, or a dense cloud of opaque points), the lesson of mote
// (github.com/3merillon/mote, MIT: the algorithm, not its code; plan/splat-surface-29-dec-2026.md):
//   n  which splat is nearest in every cell of the picture: its row + 1 (x) and its depth there (y). A flat splat is a
//      disc in space, so its depth goes with the place on its disc (the plane through it, as the camera sees it).
//      On WebGPU every splat writes its nearness into a whole number per cell with atomicMax, and then, where it is the
//      one that won, its row (atomicMax again: of two as near the larger row wins). A maximum does not depend on the
//      order in which the video card works, so the picture is the same every time. On WebGL2 the same quads are drawn
//      with a depth test (the hardware does the same; of two as near the first row wins, and the depth has 24 bits).
//   a  what that splat is at the cell: its colour (a), its middle on the screen, radius and depth (w), and the way it
//      faces as the camera sees it (v)
//   '' the colour of every cell: a small plane fitted through the colours of the splats around it at their true middles
//      (3 x 3 cells, 5 x 5 spread over the radius when the splats are larger than about a pixel), leaving out a splat at
//      another depth or facing another way, so an edge stays sharp. The same plane through their normals gives the
//      normal the Shade lights (s), so the skin is round and not a scale of discs.
// Thickness is drawn as before; motion is 0 here, and id the row of the nearest splat + 1.

import { cellOf, extOf, sheetOf, lastOf, LENS } from './shade.js';

const COVER = '0.4444444'; // (2/3)^2: the disc covers two sigma of the quad's three
const flat = (q) => `${q}.axes.x + ${q}.axes.y + ${q}.axes.z > 0.0 && ${q}.axes.z < 0.5 * min(${q}.axes.x, ${q}.axes.y)`;

// The quad of a splat, as splatQuad (nodes.js) lays it, with its row in fw and the depth of the disc at each corner in col.x.
const nearQuad = (c) => { c.lib('quat'); return `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${cellOf(c)};
  let ext: vec2f = ${extOf(c)};
  let want: f32 = q.size * ${c.u('scale')};
  var ax: vec3f = q.axes;
  if (ax.x + ax.y + ax.z <= 0.0) { ax = vec3f(1.0); } // a point that is no splat: round
  let sg: vec3f = ax * (0.5 * want);
  let c0: vec3f = qRot(q.spin, vec3f(sg.x, 0.0, 0.0));
  let c1: vec3f = qRot(q.spin, vec3f(0.0, sg.y, 0.0));
  let c2: vec3f = qRot(q.spin, vec3f(0.0, 0.0, sg.z));
  // never thinner than a part of a cell, so a splat seen from its side still covers a cell
  let blur: f32 = 0.3 * cellsz * cellsz;
  let sa: f32 = c0.x * c0.x + c1.x * c1.x + c2.x * c2.x + blur;
  let sb: f32 = c0.x * c0.y + c1.x * c1.y + c2.x * c2.y;
  let sd: f32 = c0.y * c0.y + c1.y * c1.y + c2.y * c2.y + blur;
  let mid: f32 = 0.5 * (sa + sd);
  let rad: f32 = sqrt(max(mid * mid - (sa * sd - sb * sb), 0.0));
  let l1: f32 = mid + rad;
  let l2: f32 = max(mid - rad, 0.000001);
  var e1: vec2f = select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), sa >= sd);
  if (abs(sb) > 0.0000001) { e1 = normalize(vec2f(sb, l1 - sa)); }
  let r1: f32 = min(3.0 * sqrt(l1), 4096.0);
  let r2: f32 = min(3.0 * sqrt(l2), 4096.0);
  let off: vec2f = e1 * (corner.x * r1) + vec2f(-e1.y, e1.x) * (corner.y * r2);
  // a flat disc: the plane through it, as the camera sees it (steeper than 4 counts as 4)
  var dz: f32 = 0.0;
  if (${flat('q')}) {
    let nv: vec3f = qRot(q.spin, vec3f(0.0, 0.0, 1.0));
    let nz: f32 = select(-1.0, 1.0, nv.z >= 0.0) * max(abs(nv.z), 0.25);
    dz = -(nv.x * off.x + nv.y * off.y) / nz;
  }
  var s: Splat;
  s.pos = vec4f((q.pos.xy + off) / ext, select(0.0, 1.0, want > 0.0 && q.col.a > 0.0), 0.5);
  s.col = vec4f(q.pos.z + dz, 0.0, 0.0, 1.0);
  s.fw = f32(i) + 1.0;
  return s;`; };

const nearFrag = `  if (dot(uv, uv) > ${COVER}) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(floor(fw + 0.5), col.x, 0.0, 1.0);`;
const nearZ = '  return clamp(0.5 - atan(col.x / U.grid.y) * 0.3183099, 0.0, 1.0);';

// What the nearest splat is at a cell.
const look = (c) => { c.lib('quat'); c.read(c.grid + '_n'); return `  more1 = vec4f(0.0);
  more2 = vec4f(0.0);
  let e: vec4f = ${c.grid}_nRaw(c);
  if (e.w < 0.5 || e.x < 0.5) { return vec4f(0.0); }
  let q: Point = ${c.pts('points')}(u32(e.x + 0.5) - 1u);
  var nv: vec3f = vec3f(0.0, 0.0, 1.0);
  if (${flat('q')}) { nv = qRot(q.spin, vec3f(0.0, 0.0, 1.0)); }
  if (nv.z < 0.0) { nv = -nv; } // (seen from behind: it faces the camera all the same)
  more1 = vec4f(q.pos.xy, q.size * ${c.u('scale')}, e.y);
  more2 = vec4f(nv, 1.0);
  return vec4f(q.col.rgb * ${c.u('gain')}, q.col.a);`; };

// The plane through the neighbours: the value at the middle of this cell.
const filter = (c, tracked) => {
  const g = c.grid;
  for (const k of ['_n', '_a', '_w', '_v']) c.read(g + k);
  return `  more1 = vec4f(0.0);
${tracked ? '  more2 = vec4f(0.0);\n' : ''}  let e: vec4f = ${g}_nRaw(c);
  if (e.w < 0.5 || e.x < 0.5) { return vec4f(0.0); }
  let last: vec2i = ${lastOf(c)};
  let cellsz: f32 = ${cellOf(c)};
  let a0: vec4f = ${g}_aRaw(c);
  let w0: vec4f = ${g}_wRaw(c);
  let v0: vec3f = ${g}_vRaw(c).xyz;
  let pc: vec2f = (vec2f(c) + vec2f(0.5)) * cellsz;
  let r0: f32 = max(w0.z, cellsz);
  let rs: f32 = r0 / cellsz;
  var reach: i32 = 1;
  var stride: f32 = 1.0;
  if (rs > 2.3) { reach = 2; stride = min(rs * 0.5, 16.0); }
  var m00: f32 = 0.0;
  var m01: f32 = 0.0;
  var m02: f32 = 0.0;
  var m11: f32 = 0.0;
  var m12: f32 = 0.0;
  var m22: f32 = 0.0;
  var b0: vec4f = vec4f(0.0);
  var b1: vec4f = vec4f(0.0);
  var b2: vec4f = vec4f(0.0);
  var n0: vec3f = vec3f(0.0);
  var n1: vec3f = vec3f(0.0);
  var n2: vec3f = vec3f(0.0);
  var lo: vec4f = a0;
  var hi: vec4f = a0;
  for (var j: i32 = -2; j <= 2; j++) {
    for (var ii: i32 = -2; ii <= 2; ii++) {
      if (abs(j) > reach || abs(ii) > reach) { continue; }
      let t: vec2i = clamp(c + vec2i(round(vec2f(f32(ii), f32(j)) * stride)), vec2i(0), last);
      let et: vec4f = ${g}_nRaw(t);
      if (et.w < 0.5 || et.x < 0.5) { continue; }
      let wt: vec4f = ${g}_wRaw(t);
      let vt: vec3f = ${g}_vRaw(t).xyz;
      if (abs(wt.w - w0.w) > 1.5 * r0 + cellsz) { continue; } // at another depth: across an edge
      if (dot(vt, v0) < 0.6) { continue; } // facing another way
      let at: vec4f = ${g}_aRaw(t);
      let d: vec2f = (wt.xy - pc) / r0;
      let k: f32 = exp(-dot(d, d));
      m00 = m00 + k;
      m01 = m01 + k * d.x;
      m02 = m02 + k * d.y;
      m11 = m11 + k * d.x * d.x;
      m12 = m12 + k * d.x * d.y;
      m22 = m22 + k * d.y * d.y;
      b0 = b0 + at * k;
      b1 = b1 + at * (k * d.x);
      b2 = b2 + at * (k * d.y);
      n0 = n0 + vt * k;
      n1 = n1 + vt * (k * d.x);
      n2 = n2 + vt * (k * d.y);
      lo = min(lo, at);
      hi = max(hi, at);
    }
  }
  // (a little held back on the slope, so a few neighbours in a row give a flat value and not a wild one)
  let lam: f32 = 0.1 * m00;
  let p11: f32 = m11 + lam;
  let p22: f32 = m22 + lam;
  let f0: f32 = p11 * p22 - m12 * m12;
  let f1: f32 = m02 * m12 - m01 * p22;
  let f2: f32 = m01 * m12 - m02 * p11;
  let det: f32 = m00 * f0 + m01 * f1 + m02 * f2;
  var col: vec4f = a0;
  var nn: vec3f = v0;
  if (det > 0.000001 * m00 * m00 * m00) {
    col = clamp((b0 * f0 + b1 * f1 + b2 * f2) / det, lo, hi);
    let nf: vec3f = (n0 * f0 + n1 * f1 + n2 * f2) / det;
    if (length(nf) > 0.0001) { nn = normalize(nf); }
  }
  if (nn.z < 0.0) { nn = v0; }
  let lens: vec4f = ${LENS(c)};
  more1 = vec4f(nn.xy, (lens.x - w0.w) * U.cell, 1.0);
${tracked ? '  more2 = vec4f(0.0, 0.0, floor(e.x + 0.5), 1.0);\n' : ''}  return col;`;
};

// The steps of a Render Points on "nearest"; then what else its surface asks for (thickness: surfaceSteps in shade.js).
export const nearestSteps = (c, tracked) => [
  { to: 'n', ...sheetOf(c), prec: 'f32', count: 'points', blend: () => 'nearest', atomic: true, splat: nearQuad, frag: () => nearFrag, z: () => nearZ },
  { to: 'a', ...sheetOf(c), finer: true, prec: 'f32', also: ['w', 'v'], body: look },
  { to: '', ...sheetOf(c), finer: true, prec: 'f32', also: ['s', ...(tracked ? ['m'] : [])], body: (k) => filter(k, tracked) },
];
