// bbops live — where a ray meets a shape, worked out instead of walked.
//
// A volume is a distance at every place, and a ray finds its surface by walking that distance, step after step
// (rays.js). For a sphere, a box or a cylinder the place a ray meets it can be worked out in one go. That is what a
// volume says here, beside its rows: two more functions, each only where a node makes it.
//
//   hit    fn(o: vec3f, d: vec3f) -> vec4f     the ray from o along d (of length 1): x how far it goes before it crosses
//                                              the surface, below 0 when it never does; yzw the way the surface faces
//                                              there, outwards. A ray that starts inside meets the surface on its way out.
//   lamp   fn(o: vec3f, r: vec3f) -> vec4f     a place on a shape that glows, picked by the three numbers r (0 to 1):
//                                              xyz that place, w the area it stands for (the area of the shape, times
//                                              how many such shapes there are). w 0: nothing glows. So light can be
//                                              asked at the lamp itself in place of waiting for a ray to find it.
//
// A Shape 3D makes both, and a Volume Combine on "union" hands on the nearest of its two. Any other node breaks the row:
// c.exact(input) says whether the whole volume has it, and who asks walks the distance when it has not.
//
// A sphere, box, rounded box, capsule, cylinder and cone are worked out (after the intersectors of Inigo Quilez, MIT,
// as gathered in the "Raytracing Primitives" shader of Reinder Nijhoff, MIT). The other shapes, and a ray that starts
// inside one, walk the distance of that one shape between the two places the ray crosses a ball around it, down to a
// five hundredth of a cell: a walk that knows where to begin and where to stop.

import { UNIT } from './box.js';

const MISS = 'vec4f(-1.0, 0.0, 0.0, 0.0)';

// q, w: the ray in the space of the shape, its middle at 0. Each gives x how far (below 0: not met) and yzw the normal there.
// Only for a ray that starts outside the shape.
export const EXACT_LIBS = {
  exacthits: /* wgsl */ `
fn hitSphere(q: vec3f, w: vec3f, r: f32) -> vec4f {
  let b: f32 = dot(q, w);
  let across: vec3f = q - w * b;
  let h: f32 = r * r - dot(across, across);
  if (h < 0.0) { return ${MISS}; }
  let t: f32 = -b - sqrt(h);
  if (t < 0.0) { return ${MISS}; }
  return vec4f(t, (q + w * t) / max(r, 0.000001));
}
fn hitBox(q: vec3f, w: vec3f, h: vec3f) -> vec4f {
  let way: vec3f = w + (step(vec3f(0.0), w) * 2.0 - 1.0) * 0.0000001;
  let m: vec3f = 1.0 / way;
  let n: vec3f = m * q;
  let k: vec3f = abs(m) * h;
  let t1: vec3f = -n - k;
  let t2: vec3f = -n + k;
  let near: f32 = max(max(t1.x, t1.y), t1.z);
  let far: f32 = min(min(t2.x, t2.y), t2.z);
  if (near > far || near < 0.0) { return ${MISS}; }
  let face: vec3f = step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz);
  return vec4f(near, normalize(-(step(vec3f(0.0), way) * 2.0 - 1.0) * face + vec3f(0.0, 0.0, 0.0000001)));
}
// h: half its size, with the rounding; r: how far its edges are rounded.
fn hitRoundBox(q0: vec3f, w0: vec3f, h: vec3f, r: f32) -> vec4f {
  let outer: vec4f = hitBox(q0, w0, h);
  if (r < 0.001 || outer.x < 0.0) { return outer; }
  let size: vec3f = h - vec3f(r);
  // to the corner the ray comes in at
  let first: vec3f = q0 + w0 * outer.x;
  let s: vec3f = step(vec3f(0.0), first) * 2.0 - 1.0;
  let q: vec3f = q0 * s;
  let w: vec3f = w0 * s;
  var pos: vec3f = first * s - size;
  pos = max(pos.xyz, pos.yzx);
  if (min(min(pos.x, pos.y), pos.z) < 0.0) { return outer; } // a flat side
  let oc: vec3f = q - size;
  let dd: vec3f = w * w;
  let oo: vec3f = oc * oc;
  let od: vec3f = oc * w;
  let r2: f32 = r * r;
  var t: f32 = 100000000.0;
  {
    let b: f32 = od.x + od.y + od.z;
    let c: f32 = oo.x + oo.y + oo.z - r2;
    let k: f32 = b * b - c;
    if (k > 0.0) { t = -b - sqrt(k); }
  }
  // (the three edges that meet in that corner, one after the other)
  for (var e: i32 = 0; e < 3; e++) {
    var pick: vec3f = vec3f(0.0, 1.0, 1.0);
    if (e == 1) { pick = vec3f(1.0, 0.0, 1.0); }
    if (e == 2) { pick = vec3f(1.0, 1.0, 0.0); }
    let a: f32 = max(dot(dd, pick), 0.000000001);
    let b: f32 = dot(od, pick);
    let c: f32 = dot(oo, pick) - r2;
    let k: f32 = b * b - a * c;
    if (k > 0.0) {
      let u: f32 = (-b - sqrt(k)) / a;
      let along: vec3f = abs(q + w * u) * (vec3f(1.0) - pick);
      let room: vec3f = size * (vec3f(1.0) - pick);
      if (u > 0.0 && u < t && along.x + along.y + along.z < room.x + room.y + room.z) { t = u; }
    }
  }
  if (t > 10000000.0) { return ${MISS}; }
  let at: vec3f = q0 + w0 * t;
  let out2: vec3f = max(abs(at) - size, vec3f(0.0));
  return vec4f(t, (step(vec3f(0.0), at) * 2.0 - 1.0) * normalize(out2 + vec3f(0.0000001)));
}
// Upright: r its radius, halfy: half its height, the round ends included.
fn hitCapsule(q: vec3f, w: vec3f, r: f32, halfy: f32) -> vec4f {
  let reach: f32 = max(halfy - r, 0.0);
  let a: f32 = max(1.0 - w.y * w.y, 0.000000001);
  let b: f32 = dot(q.xz, w.xz);
  let c: f32 = dot(q.xz, q.xz) - r * r;
  let k: f32 = b * b - a * c;
  if (k < 0.0) { return ${MISS}; }
  let t: f32 = (-b - sqrt(k)) / a;
  let y: f32 = q.y + t * w.y;
  if (abs(y) < reach) {
    if (t < 0.0) { return ${MISS}; }
    let at: vec3f = q + w * t;
    return vec4f(t, vec3f(at.x, 0.0, at.z) / max(r, 0.000001));
  }
  let end: vec3f = vec3f(0.0, select(reach, -reach, y < 0.0), 0.0);
  let got: vec4f = hitSphere(q - end, w, r);
  return got;
}
// Upright: r its radius, halfy: half its height.
fn hitCylinder(q: vec3f, w: vec3f, r: f32, halfy: f32) -> vec4f {
  let a: f32 = max(1.0 - w.y * w.y, 0.000000001);
  let b: f32 = dot(q.xz, w.xz);
  let c: f32 = dot(q.xz, q.xz) - r * r;
  let k0: f32 = b * b - a * c;
  if (k0 < 0.0) { return ${MISS}; }
  let k: f32 = sqrt(k0);
  let t: f32 = (-b - k) / a;
  let y: f32 = q.y + t * w.y;
  if (abs(y) < halfy) {
    if (t < 0.0) { return ${MISS}; }
    let at: vec3f = q + w * t;
    return vec4f(t, vec3f(at.x, 0.0, at.z) / max(r, 0.000001));
  }
  let side: f32 = select(1.0, -1.0, y < 0.0);
  let wy: f32 = w.y + select(0.0000001, -0.0000001, w.y < 0.0);
  let u: f32 = (side * halfy - q.y) / wy;
  if (u >= 0.0 && abs(b + a * u) < k) { return vec4f(u, 0.0, side, 0.0); }
  return ${MISS};
}
// Upright, on its base: r1 its radius below (at y = halfy, which is down on the canvas), r2 above.
fn hitCone(q0: vec3f, w: vec3f, r1: f32, r2: f32, halfy: f32) -> vec4f {
  // (in a size where it is 1 high: the numbers of a cone many cells high do not fit in a float otherwise)
  let tall: f32 = max(2.0 * halfy, 0.000001);
  let ra: f32 = r1 / tall;
  let rb: f32 = r2 / tall;
  let ba: vec3f = vec3f(0.0, -1.0, 0.0);
  let oa: vec3f = (q0 - vec3f(0.0, halfy, 0.0)) / tall;
  let ob: vec3f = oa - ba;
  let m1: f32 = dot(oa, ba);
  let m2: f32 = dot(w, ba);
  let m3: f32 = dot(w, oa);
  let m5: f32 = dot(oa, oa);
  let m9: f32 = dot(ob, ba);
  if (m1 < 0.0) {
    let v: vec3f = oa * m2 - w * m1;
    if (m2 > 0.0 && dot(v, v) < ra * ra * m2 * m2) { return vec4f(-m1 / m2 * tall, -ba); }
  } else if (m9 > 0.0) {
    if (m2 < 0.0) {
      let u: f32 = -m9 / m2;
      let v: vec3f = ob + w * u;
      if (dot(v, v) < rb * rb) { return vec4f(u * tall, ba); }
    }
  }
  let rr: f32 = ra - rb;
  let hy: f32 = 1.0 + rr * rr;
  let k2: f32 = 1.0 - m2 * m2 * hy;
  let k1: f32 = m3 - m1 * m2 * hy + ra * rr * m2;
  let k0: f32 = m5 - m1 * m1 * hy + ra * (rr * m1 * 2.0 - ra);
  let k: f32 = k1 * k1 - k2 * k0;
  if (k < 0.0 || abs(k2) < 0.000000001) { return ${MISS}; }
  let t: f32 = (-k1 - sqrt(k)) / k2;
  let y: f32 = m1 + t * m2;
  if (t < 0.0 || y < 0.0 || y > 1.0) { return ${MISS}; }
  return vec4f(t * tall, normalize(oa + w * t + ba * (rr * ra) - ba * (hy * y)));
}
`,
};

// The ray o, d in the space of a Shape 3D: q (from its middle) and w. turnedTo of volume.js, for a place and a way.
const turn = (v, axis) => ({
  z: `vec3f(${v}.x * cz + ${v}.y * sz, ${v}.y * cz - ${v}.x * sz, ${v}.z)`,
  x: `vec3f(${v}.x, ${v}.y * cx + ${v}.z * sx, ${v}.z * cx - ${v}.y * sx)`,
  y: `vec3f(${v}.x * cy - ${v}.z * sy, ${v}.y, ${v}.z * cy + ${v}.x * sy)`,
})[axis];
const rayTo = (c) => `  let cy: f32 = cos(radians(${c.u('turn')}));
  let sy: f32 = sin(radians(${c.u('turn')}));
  let cx: f32 = cos(radians(${c.u('tilt')}));
  let sx: f32 = sin(radians(${c.u('tilt')}));
  let cz: f32 = cos(radians(${c.u('roll')}));
  let sz: f32 = sin(radians(${c.u('roll')}));
  let mid: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  var q: vec3f = o - mid;
  var w: vec3f = d;
  q = ${turn('q', 'z')};
  q = ${turn('q', 'x')};
  q = ${turn('q', 'y')};
  w = ${turn('w', 'z')};
  w = ${turn('w', 'x')};
  w = ${turn('w', 'y')};
  let h: vec3f = vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * 0.5 * ${UNIT};
`;
// A way m in the space of the shape, back in the world (as "var m").
const BACK = `    m = vec3f(m.x * cy + m.z * sy, m.y, m.z * cy - m.x * sy);
    m = vec3f(m.x, m.y * cx - m.z * sx, m.z * cx + m.y * sx);
    m = vec3f(m.x * cz - m.y * sz, m.y * cz + m.x * sz, m.z);
`;
// The shapes that are worked out: kernel text for the lib function, with q, w and h there.
const WORKED = {
  sphere: () => 'hitSphere(q, w, h.x)',
  box: (c) => `hitRoundBox(q, w, h, clamp(${c.u('round')}, 0.0, 1.0) * min(h.x, min(h.y, h.z)))`,
  capsule: () => 'hitCapsule(q, w, min(h.x, h.y), h.y)',
  cylinder: () => 'hitCylinder(q, w, h.x, h.y)',
  cone: (c) => `hitCone(q, w, h.x, h.x * clamp(${c.u('top')}, 0.0, 1.0), h.y)`,
};
export const worked = (shape) => !!WORKED[shape];

// The function "hit" of a Shape 3D.
export const shapeHit = (c) => {
  const made = WORKED[c.choice('shape')], own = c.solid();
  c.lib('exacthits');
  return `${rayTo(c)}  let start: f32 = ${own}(o).x;
${made ? `  if (start > 0.0) {
    let got: vec4f = ${made(c)};
    if (got.x < 0.0) { return ${MISS}; }
    var m: vec3f = got.yzw;
${BACK}    return vec4f(got.x, m);
  }
` : ''}  // The walk: between where the ray goes into a ball around the shape and where it leaves it.
  let ball: f32 = length(vec3f(h.x, h.y, max(h.z, h.x))) + 1.0;
  let b: f32 = dot(q, w);
  let across: vec3f = q - w * b;
  let k: f32 = ball * ball - dot(across, across);
  if (k < 0.0) { return ${MISS}; }
  let end: f32 = -b + sqrt(k);
  if (end < 0.0) { return ${MISS}; }
  let side: f32 = select(1.0, -1.0, start < 0.0);
  var t: f32 = max(-b - sqrt(k), 0.0);
  var met: bool = false;
  let many: i32 = 4 * max(i32(U.shadow), 16);
  for (var j: i32 = 0; j < many; j++) {
    let gap: f32 = side * ${own}(o + d * t).x;
    if (gap < 0.002) { met = true; break; }
    t = t + gap;
    if (t > end) { break; }
  }
  if (!met) { return ${MISS}; }
  let at: vec3f = o + d * t;
  var n: vec3f = vec3f(0.0);
  let taps: i32 = min(4, many);
  for (var j: i32 = 0; j < taps; j++) {
    var v: vec3f = vec3f(0.1, -0.1, -0.1);
    if (j == 1) { v = vec3f(-0.1, -0.1, 0.1); }
    if (j == 2) { v = vec3f(-0.1, 0.1, -0.1); }
    if (j == 3) { v = vec3f(0.1, 0.1, 0.1); }
    n = n + v * ${own}(at + v).x;
  }
  return vec4f(t, n / max(length(n), 0.000001));`;
};

// The shapes whose surface a place can be picked on evenly: a lamp of that shape is asked for its light directly.
export const lampable = (shape) => shape === 'sphere' || shape === 'box';
// The function "lamp" of a Shape 3D that glows.
export const shapeLamp = (c) => {
  if (!c.has('glow') || !lampable(c.choice('shape'))) return '  return vec4f(0.0);';
  const head = `${rayTo(c).replace('  var q: vec3f = o - mid;\n', '  var q: vec3f = vec3f(0.0);\n').replace('  var w: vec3f = d;\n', '  var w: vec3f = vec3f(0.0);\n')}`;
  if (c.choice('shape') === 'sphere') return `${head}  let up: f32 = 1.0 - 2.0 * r.x;
  let wide: f32 = sqrt(max(1.0 - up * up, 0.0));
  var m: vec3f = vec3f(cos(6.2831853 * r.y) * wide, sin(6.2831853 * r.y) * wide, up) * h.x;
  {
${BACK}  }
  return vec4f(mid + m, 12.566371 * h.x * h.x);`;
  return `${head}  // One of its three pairs of sides, each as often as it is large; then a place on it.
  let areas: vec3f = vec3f(h.y * h.z, h.x * h.z, h.x * h.y);
  let all: f32 = areas.x + areas.y + areas.z;
  var pick: f32 = r.z * all;
  var m: vec3f = vec3f(0.0);
  let a: vec2f = r.xy * 2.0 - 1.0;
  if (pick < areas.x) {
    let s: f32 = select(-1.0, 1.0, pick < 0.5 * areas.x);
    m = vec3f(s * h.x, a.x * h.y, a.y * h.z);
  } else if (pick < areas.x + areas.y) {
    let s: f32 = select(-1.0, 1.0, pick - areas.x < 0.5 * areas.y);
    m = vec3f(a.x * h.x, s * h.y, a.y * h.z);
  } else {
    let s: f32 = select(-1.0, 1.0, pick - areas.x - areas.y < 0.5 * areas.z);
    m = vec3f(a.x * h.x, a.y * h.y, s * h.z);
  }
  {
${BACK}  }
  return vec4f(mid + m, 8.0 * all);`;
};

// A Volume Combine on "union": the nearest of its two, and a lamp of the one or the other by how many each holds.
export const joinHit = (c) => {
  if (!c.wired('a') || !c.wired('b')) return `  return ${c.volRay(c.wired('b') ? 'b' : 'a', 'hit')}(o, d);`;
  return `  let a: vec4f = ${c.volRay('a', 'hit')}(o, d);
  let b: vec4f = ${c.volRay('b', 'hit')}(o, d);
  if (a.x < 0.0) { return b; }
  if (b.x < 0.0 || a.x <= b.x) { return a; }
  return b;`;
};
// What a ray gets into at the first surface it meets: the colour (rgb) and the index (w, 0: that of the Shade) of that
// shape, and w below 0 for a shape that is not clear. A place alone cannot say it where two shapes overlap, as water that reaches into the wall of its glass.
export const joinMedium = (c) => {
  if (!c.wired('a') || !c.wired('b')) return `  return ${c.volRay(c.wired('b') ? 'b' : 'a', 'medium')}(o, r);`;
  return `  let a: vec4f = ${c.volRay('a', 'hit')}(o, r);
  let b: vec4f = ${c.volRay('b', 'hit')}(o, r);
  if (a.x >= 0.0 && (b.x < 0.0 || a.x <= b.x)) { return ${c.volRay('a', 'medium')}(o, r); }
  return ${c.volRay('b', 'medium')}(o, r);`;
};
export const joinLamp = (c) => {
  const na = c.wired('a') ? c.lampCount('a') : 0, nb = c.wired('b') ? c.lampCount('b') : 0;
  if (!na && !nb) return '  return vec4f(0.0);';
  if (!na || !nb) return `  return ${c.volRay(na ? 'a' : 'b', 'lamp')}(o, r);`;
  const share = (na / (na + nb)).toFixed(7);
  return `  if (r.z < ${share}) {
    let s: vec4f = ${c.volRay('a', 'lamp')}(o, vec3f(r.xy, r.z / ${share}));
    return vec4f(s.xyz, s.w / ${share});
  }
  let s: vec4f = ${c.volRay('b', 'lamp')}(o, vec3f(r.xy, (r.z - ${share}) / (1.0 - ${share})));
  return vec4f(s.xyz, s.w / (1.0 - ${share}));`;
};
