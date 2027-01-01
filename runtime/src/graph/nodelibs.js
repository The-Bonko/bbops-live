// bbops live — the shared kernel text of the library: pieces of WGSL that nodes ask for with c.lib(name). A kernel gets
// each piece it asks for once, in the order of this object, before its own text. Pieces that belong to one family of
// nodes live with those nodes (volume.js, shade.js, stagger.js, …) and are spread in here; nodes.js adds a few more
// after the nodes they belong to (LIBS.rayhit, LIBS.mapstep, LIBS.cube). (Until 30 Dec 2026 this object was in nodes.js.)

import { LUMA } from '../core/colour.js';
import { VOLUME_LIBS } from './volume.js';
import { STAGGER_LIBS } from './stagger.js';
import { PHASE_LIBS } from './phases.js';
import { STYLIZER_LIBS } from './stylizers.js';
import { LINEAR, LIT, SEE, SEE_ID, SHADING, SURF, SURF_METAL, SURF_FILM, SURF_GLOWS } from './shade.js';
import { SDFKIT } from './volumecode.js';
import { FLOOR_LIB } from './floor.js';
import { SEEN_BY_LAMP } from './pointshadow.js';

// Shared kernel text that nodes can ask for with c.lib(name), in this order.
export const LIBS = {
  ...VOLUME_LIBS,   // of the volumes (volume.js)
  ...STAGGER_LIBS,  // of Stagger (stagger.js)
  ...PHASE_LIBS,    // of Phases (phases.js)
  ...STYLIZER_LIBS, // of ASCII (stylizers.js)
  linear: LINEAR,   // light and the screen, of Shade and Tone Map
  shading: SHADING, // of Shade
  litparts: 'var<private> litSeen: f32 = 0.0;\nvar<private> litUnder: f32 = 0.0;\n', // (shade.js, the layers of the light of a full Shade)
  surf: SURF, surfmetal: SURF_METAL, surffilm: SURF_FILM, ...SURF_GLOWS, sdfkit: SDFKIT,
  lit: LIT,
  floor: FLOOR_LIB, // of the floor grid of the studio
  // How much of a pixel a line covers, as a box filter: d is how far the place is outside the edge of the line (negative
  // inside), h half the width of the line, e how wide the soft edge is; all three in the same unit. A line thinner than
  // e gets fainter instead of thinner (2h / e at its middle), so it never falls between the pixels and flickers.
  // pixelCells is one pixel of the picture, in cells: the least an edge may be, also when the canvas is shown smaller.
  cover: `
fn lineCover(d: f32, h: f32, e: f32) -> f32 {
  let r: f32 = d + h;
  return clamp((min(r + 0.5 * e, h) - max(r - 0.5 * e, -h)) / max(e, 0.000001), 0.0, 1.0);
}
fn pixelCells() -> f32 {
  return 1.0 / max(U.cell * select(U.pxScale, 1.0, U.pxScale <= 0.0), 0.0001);
}
`,
  seeid: SEE_ID,
  see: SEE,         // how a depth, a normal or a thickness shows when it is displayed
  // Lamps (see the Light node for the three vec4s of a lamp). lampAt: the direction from q to the
  // lamp (length 1) and how much of its light arrives there: all of it at the lamp, half at its radius.
  lights: `
fn lampAt(a: vec4f, b: vec4f, c: vec4f, q: vec3f) -> vec4f {
  if (a.w > 0.5) {
    let ce: f32 = cos(c.w);
    return vec4f(cos(c.z) * ce, sin(c.z) * ce, sin(c.w), 1.0);
  }
  let d: vec3f = a.xyz - q;
  let d2: f32 = dot(d, d);
  let r2: f32 = b.w * b.w;
  return vec4f(d / max(sqrt(d2), 0.0001), r2 / (r2 + d2));
}
// What shines of a picture: its colour where it is brighter than thr, fading in from there.
fn bright(v: vec4f, thr: f32) -> vec3f {
  let peak: f32 = max(v.r, max(v.g, v.b));
  return max(v.rgb, vec3f(0.0)) * (max(peak - thr, 0.0) / max(peak, 0.0001));
}
// The gloss of a lamp on a surface seen from straight above (GGX), times how much the surface faces the lamp.
fn ggx(n: vec3f, l: vec3f, rough: f32) -> f32 {
  let h: vec3f = normalize(l + vec3f(0.0, 0.0, 1.0));
  let al: f32 = max(rough * rough, 0.002);
  let nh: f32 = max(dot(n, h), 0.0);
  let k: f32 = nh * nh * (al * al - 1.0) + 1.0;
  return al * al / (3.14159265 * k * k) * max(dot(n, l), 0.0) * 0.25;
}
`,
  seenbylamp: SEEN_BY_LAMP, // (calls lampAt, so it stands behind it)
  // Other kinds of noise for the Noise node, each between 0 and 1 like vnoise.
  noises: `
fn ngrad(c: vec3i) -> vec3f {
  return vec3f(rnd(u32(c.x), u32(c.y), u32(c.z) + 131u), rnd(u32(c.x), u32(c.y), u32(c.z) + 232u), rnd(u32(c.x), u32(c.y), u32(c.z) + 333u)) * 2.0 - 1.0;
}
// Value noise with a quintic fade (6t^5 - 15t^4 + 10t^3): its first and second slope are zero on the lattice
// lines, so the square raster that the cubic fade of vnoise leaves in soft noise is gone.
fn qturn(q: vec2f, k: i32) -> vec2f {
  let a: f32 = f32(k) * 0.9 + 0.35;
  return vec2f(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
}
fn qnoise(p: vec3f) -> f32 {
  let i: vec3i = vec3i(floor(p));
  let f: vec3f = fract(p);
  let u: vec3f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var acc: f32 = 0.0;
  for (var k: u32 = 0u; k < 8u; k++) {
    let o: vec3i = vec3i(i32(k & 1u), i32((k >> 1u) & 1u), i32(k >> 2u));
    let c: vec3i = i + o;
    let h: f32 = rnd(u32(c.x), u32(c.y), u32(c.z) + 77u);
    let w: vec3f = mix(1.0 - u, u, vec3f(o));
    acc = acc + h * w.x * w.y * w.z;
  }
  return acc;
}
fn pnoise(p: vec3f) -> f32 {
  let i: vec3i = vec3i(floor(p));
  let f: vec3f = fract(p);
  let u: vec3f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var acc: f32 = 0.0;
  for (var k: u32 = 0u; k < 8u; k++) {
    let o: vec3i = vec3i(i32(k & 1u), i32((k >> 1u) & 1u), i32(k >> 2u));
    let w: vec3f = mix(1.0 - u, u, vec3f(o));
    acc = acc + dot(ngrad(i + o), f - vec3f(o)) * w.x * w.y * w.z;
  }
  return clamp(0.5 + acc * 1.3, 0.0, 1.0);
}
fn scorner(s: vec3f, x: vec3f) -> f32 {
  let t: f32 = max(0.6 - dot(x, x), 0.0);
  return t * t * t * t * dot(normalize(ngrad(vec3i(s)) + vec3f(0.0001)), x);
}
fn snoise(p: vec3f) -> f32 {
  let s: vec3f = floor(p + vec3f(dot(p, vec3f(0.3333333))));
  let x0: vec3f = p - s + vec3f(dot(s, vec3f(0.1666667)));
  let g: vec3f = step(x0.yzx, x0.xyz);
  let l: vec3f = 1.0 - g;
  let i1: vec3f = min(g, l.zxy);
  let i2: vec3f = max(g, l.zxy);
  let n: f32 = scorner(s, x0) + scorner(s + i1, x0 - i1 + vec3f(0.1666667))
    + scorner(s + i2, x0 - i2 + vec3f(0.3333333)) + scorner(s + vec3f(1.0), x0 - vec3f(0.5));
  return clamp(0.5 + n * 20.0, 0.0, 1.0);
}
fn wnoise(p: vec3f) -> f32 {
  let i: vec3i = vec3i(floor(p));
  let f: vec3f = fract(p);
  var best: f32 = 4.0;
  for (var k: i32 = 0; k < 27; k++) {
    let o: vec3i = vec3i(k % 3, (k / 3) % 3, k / 9) - vec3i(1);
    let c: vec3i = i + o;
    let at: vec3f = vec3f(o) + vec3f(rnd(u32(c.x), u32(c.y), u32(c.z) + 41u), rnd(u32(c.x), u32(c.y), u32(c.z) + 42u), rnd(u32(c.x), u32(c.y), u32(c.z) + 43u)) - f;
    best = min(best, dot(at, at));
  }
  return clamp(sqrt(best), 0.0, 1.0);
}
`,
  // A gyroid, the sum of sines that makes the surfaces of a sponge or a membrane: smooth, without cells or a lattice,
  // and it never ends. Shifted off the middle so that it has no mirror there; about one wave per unit, like the others.
  // A library of its own, so that the kernels of every other noise keep their text.
  gyroid: `
fn gnoise(p: vec3f) -> f32 {
  let q: vec3f = p * 3.14159265 + vec3f(0.37, 1.21, 2.03);
  return clamp(0.5 + dot(sin(q), cos(q.yzx)) / 3.0, 0.0, 1.0);
}
`,
  // A place in a Noise, turned by a around mid and drawn out s times along that way.
  noisebend: `
fn noisebend(q: vec2f, mid: vec2f, a: f32, s: f32) -> vec2f {
  let d: vec2f = q - mid;
  return mid + vec2f((d.x * cos(a) + d.y * sin(a)) / max(s, 0.01), d.y * cos(a) - d.x * sin(a));
}
`,
  // Force fields in space for points (Point Noise, Point Force), after bb_curl.h of bbops: simplex noise on a
  // lattice of hashes with exact slopes, three noises in one walk. Every field is made of those slopes, so a stretch
  // and a warp go in by the chain rule and a curl stays free of sources and sinks: points do not pile up.
  // Jac holds the slope of each of the three noises.
  space: `
struct Jac { x: vec3f, y: vec3f, z: vec3f, val: vec3f };
fn sph(v: u32) -> u32 {
  let a: u32 = (v ^ (v >> 16u)) * 2141541199u;
  let b: u32 = (a ^ (a >> 15u)) * 2221713035u;
  return b ^ (b >> 16u);
}
fn sph3(c: vec3i, s: u32) -> u32 {
  return sph((u32(c.x) * 2376512323u) ^ sph((u32(c.y) * 3625334849u) ^ sph((u32(c.z) * 3407524639u) ^ s)));
}
fn spbyte(h: u32, k: u32) -> f32 { return f32((h >> (8u * k)) & 255u) * 0.00784313725 - 1.0; }
fn spdir(h: u32) -> vec3f {
  let g: vec3f = vec3f(spbyte(h, 0u), spbyte(h, 1u), spbyte(h, 2u));
  return g / sqrt(max(dot(g, g), 0.0001));
}
// v turned by the angle a around the axis k
fn spturn(v: vec3f, k: vec3f, a: f32) -> vec3f {
  return v * cos(a) + cross(k, v) * sin(a) + k * (dot(k, v) * (1.0 - cos(a)));
}
// The slopes after a straight map of the place, given by its rows (the chain rule).
fn spmap(g: vec3f, m0: vec3f, m1: vec3f, m2: vec3f) -> vec3f { return m0 * g.x + m1 * g.y + m2 * g.z; }
fn spcurl(x: vec3f, y: vec3f, z: vec3f) -> vec3f { return vec3f(z.y - y.z, x.z - z.x, y.x - x.y); }
`,
  // "morph": time is a fourth axis of the noise, the pattern changes where it is.
  spacemorph: `
fn spdir4(h: u32) -> vec4f {
  let g: vec4f = vec4f(spbyte(h, 0u), spbyte(h, 1u), spbyte(h, 2u), spbyte(h, 3u));
  return g / sqrt(max(dot(g, g), 0.0001));
}
fn spnoise(q: vec3f, t: f32, s: u32) -> Jac {
  let p: vec4f = vec4f(q, t * 0.27);
  let i: vec4f = floor(p + vec4f((p.x + p.y + p.z + p.w) * 0.309016994));
  let x0: vec4f = p - i + vec4f((i.x + i.y + i.z + i.w) * 0.138196601);
  // The order of the four parts says through which corners the simplex runs.
  let xy: f32 = select(0.0, 1.0, x0.x > x0.y);
  let xz: f32 = select(0.0, 1.0, x0.x > x0.z);
  let xw: f32 = select(0.0, 1.0, x0.x > x0.w);
  let yz: f32 = select(0.0, 1.0, x0.y > x0.z);
  let yw: f32 = select(0.0, 1.0, x0.y > x0.w);
  let zw: f32 = select(0.0, 1.0, x0.z > x0.w);
  let rank: vec4f = vec4f(xy + xz + xw, 1.0 - xy + yz + yw, 2.0 - xz - yz + zw, 3.0 - xw - yw - zw);
  var j: Jac = Jac(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0));
  for (var k: i32 = 0; k < 5; k++) {
    let o: vec4f = step(vec4f(3.5 - f32(k)), rank);
    let d: vec4f = x0 - o + vec4f(f32(k) * 0.138196601);
    let r: f32 = max(0.5 - dot(d, d), 0.0);
    let c: vec4i = vec4i(i + o);
    let h: u32 = sph3(c.xyz, sph((u32(c.w) * 2654435769u) ^ s));
    let g0: vec4f = spdir4(h);
    let g1: vec4f = spdir4(sph(h ^ 1759714724u));
    let g2: vec4f = spdir4(sph(h ^ 461845907u));
    let a: vec3f = vec3f(dot(g0, d), dot(g1, d), dot(g2, d));
    let r3: f32 = r * r * r;
    j.val = j.val + a * (r3 * r * 111.0);
    j.x = j.x + (g0.xyz * r - d.xyz * (8.0 * a.x)) * (r3 * 111.0);
    j.y = j.y + (g1.xyz * r - d.xyz * (8.0 * a.y)) * (r3 * 111.0);
    j.z = j.z + (g2.xyz * r - d.xyz * (8.0 * a.z)) * (r3 * 111.0);
  }
  return j;
}
`,
  // "flow": the slopes on the lattice turn, each around its own axis at its own pace: the field swirls where it is.
  spaceflow: `
fn spspin(h: u32, t: f32) -> vec3f {
  let ha: u32 = sph(h ^ 461845907u);
  let pace: f32 = (0.5 + f32(ha >> 24u) * 0.00392156863) * select(1.0, -1.0, (h & 2147483648u) != 0u);
  return spturn(spdir(h), spdir(ha), t * pace);
}
fn spflow(p: vec3f, t: f32, s: u32) -> Jac {
  let i: vec3f = floor(p + vec3f((p.x + p.y + p.z) * 0.333333333));
  let x0: vec3f = p - i + vec3f((i.x + i.y + i.z) * 0.166666667);
  let g: vec3f = step(x0.yzx, x0.xyz);
  let l: vec3f = 1.0 - g;
  let i1: vec3f = min(g, l.zxy);
  let i2: vec3f = max(g, l.zxy);
  var j: Jac = Jac(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0));
  for (var k: i32 = 0; k < 4; k++) {
    var o: vec3f = vec3f(0.0);
    if (k == 1) { o = i1; }
    if (k == 2) { o = i2; }
    if (k == 3) { o = vec3f(1.0); }
    let d: vec3f = x0 - o + vec3f(f32(k) * 0.166666667);
    let r: f32 = max(0.5 - dot(d, d), 0.0);
    let h: u32 = sph3(vec3i(i + o), s);
    let g0: vec3f = spspin(sph(h ^ 1759714724u), t);
    let g1: vec3f = spspin(sph(h ^ 3519429448u), t);
    let g2: vec3f = spspin(sph(h ^ 984176876u), t);
    let a: vec3f = vec3f(dot(g0, d), dot(g1, d), dot(g2, d));
    let r3: f32 = r * r * r;
    j.val = j.val + a * (r3 * r * 69.3);
    j.x = j.x + (g0 * r - d * (8.0 * a.x)) * (r3 * 69.3);
    j.y = j.y + (g1 * r - d * (8.0 * a.y)) * (r3 * 69.3);
    j.z = j.z + (g2 * r - d * (8.0 * a.z)) * (r3 * 69.3);
  }
  return j;
}
`,
  // One of those noises, for the shape of a solid (Volume Displace): between -1 and 1, and it never rises faster than
  // 7.1 in one step of the lattice, so a ray knows how far it may walk. With a pace the slopes turn, as in "flow".
  spaceone: `
fn spone(p: vec3f, t: f32, s: u32, turning: bool) -> f32 {
  let i: vec3f = floor(p + vec3f((p.x + p.y + p.z) * 0.333333333));
  let x0: vec3f = p - i + vec3f((i.x + i.y + i.z) * 0.166666667);
  let g: vec3f = step(x0.yzx, x0.xyz);
  let l: vec3f = 1.0 - g;
  let i1: vec3f = min(g, l.zxy);
  let i2: vec3f = max(g, l.zxy);
  var sum: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    var o: vec3f = vec3f(0.0);
    if (k == 1) { o = i1; }
    if (k == 2) { o = i2; }
    if (k == 3) { o = vec3f(1.0); }
    let d: vec3f = x0 - o + vec3f(f32(k) * 0.166666667);
    let r: f32 = max(0.5 - dot(d, d), 0.0);
    if (r <= 0.0) { continue; }
    let h: u32 = sph3(vec3i(i + o), s);
    var way: vec3f = spdir(h);
    if (turning) {
      let ha: u32 = sph(h ^ 461845907u);
      way = spturn(way, spdir(ha), t * (0.5 + f32(ha >> 24u) * 0.00392156863) * select(1.0, -1.0, (h & 2147483648u) != 0u));
    }
    sum = sum + dot(way, d) * r * r * r * r;
  }
  return sum * 100.0;
}
`,
  // Eddies: one in every cell of the lattice, each around its own axis, with calm water between them.
  // They wander around the middle of their cell; turning 1 also turns their axes ("flow").
  spacevortex: `
fn spvortex(p: vec3f, t: f32, s: u32, turning: f32) -> Jac {
  let ic: vec3i = vec3i(floor(p));
  var j: Jac = Jac(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0));
  for (var k: i32 = 0; k < 27; k++) {
    let cc: vec3i = ic + vec3i(k % 3, (k / 3) % 3, k / 9) - vec3i(1);
    let h: u32 = sph3(cc, s);
    let h1: u32 = sph(h ^ 1759714724u);
    let h2: u32 = sph(h ^ 461845907u);
    let pace: f32 = 0.5 + f32(h >> 24u) * 0.00392156863;
    let mid: vec3f = vec3f(cc) + 0.5 + 0.25 * spturn(spdir(h), spdir(h1), t * pace);
    let wide: f32 = 0.4 + 0.3 * f32(h1 >> 24u) * 0.00392156863;
    let d: vec3f = p - mid;
    let m: f32 = max(1.0 - dot(d, d) / (wide * wide), 0.0);
    let axis: vec3f = spturn(spdir(h2), spdir(h1 ^ h2), 0.5 * t * pace * turning);
    let spin: f32 = (0.5 + 0.5 * f32(h2 >> 24u) * 0.00392156863) * select(1.0, -1.0, (h & 8388608u) != 0u);
    let g: vec3f = d * (-6.0 * spin * m * m / wide);
    j.x = j.x + g * axis.x;
    j.y = j.y + g * axis.y;
    j.z = j.z + g * axis.z;
  }
  return j;
}
`,
  zero: 'fn zero4(q: vec2f) -> vec4f { return vec4f(0.0); }\n',
  nopoint: 'fn noPoint(i: u32) -> Point { return mkPoint(vec3f(0.0), 0.0, vec3f(0.0), 0.0, vec4f(0.0), 0.0, 0.0, 0.0, 0.0); }\n',
  // What the three bands of a capture add to its colour seen along d (from the eye, in the space it was captured in):
  // 45 numbers in twelve cells, of each part red, green, blue (core/splats.js).
  sh: `fn shColour(d: vec3f, t0: vec4f, t1: vec4f, t2: vec4f, t3: vec4f, t4: vec4f, t5: vec4f, t6: vec4f, t7: vec4f, t8: vec4f, t9: vec4f, t10: vec4f, t11: vec4f) -> vec3f {
  let xx: f32 = d.x * d.x;
  let yy: f32 = d.y * d.y;
  let zz: f32 = d.z * d.z;
  let b0: f32 = -0.4886025119029199 * d.y;
  let b1: f32 = 0.4886025119029199 * d.z;
  let b2: f32 = -0.4886025119029199 * d.x;
  let b3: f32 = 1.0925484305920792 * d.x * d.y;
  let b4: f32 = -1.0925484305920792 * d.y * d.z;
  let b5: f32 = 0.31539156525252005 * (2.0 * zz - xx - yy);
  let b6: f32 = -1.0925484305920792 * d.x * d.z;
  let b7: f32 = 0.5462742152960396 * (xx - yy);
  let b8: f32 = -0.5900435899266435 * d.y * (3.0 * xx - yy);
  let b9: f32 = 2.890611442640554 * d.x * d.y * d.z;
  let b10: f32 = -0.4570457994644658 * d.y * (4.0 * zz - xx - yy);
  let b11: f32 = 0.3731763325901154 * d.z * (2.0 * zz - 3.0 * xx - 3.0 * yy);
  let b12: f32 = -0.4570457994644658 * d.x * (4.0 * zz - xx - yy);
  let b13: f32 = 1.445305721320277 * d.z * (xx - yy);
  let b14: f32 = -0.5900435899266435 * d.x * (xx - 3.0 * yy);
  var v: vec3f = vec3f(0.0);
  v = v + b0 * vec3f(t0.x, t0.y, t0.z);
  v = v + b1 * vec3f(t0.w, t1.x, t1.y);
  v = v + b2 * vec3f(t1.z, t1.w, t2.x);
  v = v + b3 * vec3f(t2.y, t2.z, t2.w);
  v = v + b4 * vec3f(t3.x, t3.y, t3.z);
  v = v + b5 * vec3f(t3.w, t4.x, t4.y);
  v = v + b6 * vec3f(t4.z, t4.w, t5.x);
  v = v + b7 * vec3f(t5.y, t5.z, t5.w);
  v = v + b8 * vec3f(t6.x, t6.y, t6.z);
  v = v + b9 * vec3f(t6.w, t7.x, t7.y);
  v = v + b10 * vec3f(t7.z, t7.w, t8.x);
  v = v + b11 * vec3f(t8.y, t8.z, t8.w);
  v = v + b12 * vec3f(t9.x, t9.y, t9.z);
  v = v + b13 * vec3f(t9.w, t10.x, t10.y);
  v = v + b14 * vec3f(t10.z, t10.w, t11.x);
  return v;
}
`,
  // Turns as quaternions (x, y, z, w), for the splats: one after the other, the turn of the Camera and of a Splat In
  // (around y, then x, then the axis of the canvas), and a direction turned by one.
  quat: `fn qMul(a: vec4f, b: vec4f) -> vec4f { return vec4f(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
fn qTurn(ay: f32, ax: f32, az: f32) -> vec4f {
  let y: vec4f = vec4f(0.0, sin(ay * 0.5), 0.0, cos(ay * 0.5));
  let x: vec4f = vec4f(sin(ax * 0.5), 0.0, 0.0, cos(ax * 0.5));
  let z: vec4f = vec4f(0.0, 0.0, sin(az * 0.5), cos(az * 0.5));
  return qMul(z, qMul(x, y));
}
fn qRot(q: vec4f, v: vec3f) -> vec3f { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`,
  // Noise along one line: a random number at every whole x, eased in between.
  wander: `
fn wander1(x: f32, s: u32) -> f32 {
  let i: f32 = floor(x);
  let f: f32 = x - i;
  let k: u32 = u32(i32(i) + 1000000);
  return mix(rnd(k, s, 11u), rnd(k + 1u, s, 11u), f * f * (3.0 - 2.0 * f));
}
`,
  // What an expression can do besides the functions of the language itself (expr.js has the same in plain code).
  expr: `
fn exprMod(x: vec4f, y: vec4f) -> vec4f {
  let q: vec4f = mix(y, vec4f(0.0001), step(abs(y), vec4f(0.0001)));
  return x - q * floor(x / q);
}
fn exprSmooth(lo: vec4f, hi: vec4f, x: vec4f) -> vec4f {
  let t: vec4f = clamp((x - lo) / max(hi - lo, vec4f(0.0001)), vec4f(0.0), vec4f(1.0));
  return t * t * (3.0 - 2.0 * t);
}
fn exprNoise(x: vec4f, seed: vec4f) -> vec4f {
  let s: u32 = u32(max(seed.x, 0.0) + 0.5);
  return vec4f(wander1(x.x, s), wander1(x.y, s), wander1(x.z, s), wander1(x.w, s));
}
fn exprRandom(x: vec4f, seed: vec4f) -> vec4f { return exprNoise(floor(x + vec4f(0.0001)), seed); }
`,
  // The same, over n places that come round again.
  wanderloop: `
fn wanderLoop(x: f32, s: u32, n: f32) -> f32 {
  let i: f32 = floor(x);
  let f: f32 = x - i;
  let a: f32 = i - floor(i / n) * n;
  let b: f32 = i + 1.0 - floor((i + 1.0) / n) * n;
  return mix(rnd(u32(a + 0.5), s, 11u), rnd(u32(b + 0.5), s, 11u), f * f * (3.0 - 2.0 * f));
}
`,
  // From one type to another (see types.js). A mono already is white with its coverage.
  convert: `
fn colorToMono(v: vec4f) -> vec4f { return vec4f(dot(v.rgb, ${LUMA})); }
fn vectorToMono(v: vec4f) -> vec4f { return vec4f(v.x); }
fn monoToVector(v: vec4f) -> vec4f { return vec4f(v.x, v.x, 0.0, 0.0); }
fn vectorToColor(v: vec4f) -> vec4f { return vec4f(v.x, v.y, 0.0, 1.0); }
fn colorToVector(v: vec4f) -> vec4f { return vec4f(v.r, v.g, 0.0, 0.0); }
`,
  hsv: `
// Colour as hue (0..1), saturation and value, and back. Brighter than 1 is fine.
fn rgb2hsv(col: vec3f) -> vec3f {
  let hi: f32 = max(col.r, max(col.g, col.b));
  let lo: f32 = min(col.r, min(col.g, col.b));
  let d: f32 = hi - lo;
  var h: f32 = 0.0;
  if (d > 0.00001) {
    if (hi == col.r) { h = (col.g - col.b) / d; }
    else if (hi == col.g) { h = 2.0 + (col.b - col.r) / d; }
    else { h = 4.0 + (col.r - col.g) / d; }
    h = fract(h / 6.0);
  }
  return vec3f(h, select(0.0, d / max(hi, 0.00001), hi > 0.00001), hi);
}
fn hsv2rgb(h: f32, s: f32, v: f32) -> vec3f {
  let k: vec3f = clamp(abs(fract(vec3f(h) + vec3f(1.0, 0.6666667, 0.3333333)) * 6.0 - vec3f(3.0)) - vec3f(1.0), vec3f(0.0), vec3f(1.0));
  return v * mix(vec3f(1.0), k, s);
}
`,
  // How a small picture on a node shows each type. uv runs over the tile.
  tile: `
fn tileChecker(uv: vec2f) -> f32 {
  let q: vec2f = floor(uv * vec2f(16.0, 9.0));
  return 0.16 + 0.1 * (q.x + q.y - 2.0 * floor((q.x + q.y) * 0.5));
}
// A picture over a checkerboard, so what is see-through shows.
fn tileColor(v: vec4f, uv: vec2f) -> vec3f {
  let a: f32 = clamp(v.a, 0.0, 1.0);
  return clamp(v.rgb, vec3f(0.0), vec3f(1.0)) + vec3f(tileChecker(uv)) * (1.0 - a);
}
// A distance as contour lines, one every 40 pixels; inside is lighter.
fn tileDistance(v: vec4f) -> vec3f {
  let d: f32 = v.x;
  if (d >= 100000.0) { return vec3f(0.0); }
  let line: f32 = 1.0 - smoothstep(0.0, 0.12, abs(fract(d / 40.0 + 0.5) - 0.5));
  let base: f32 = select(0.5 * exp(-d / 400.0), 0.75, d < 0.0);
  return vec3f(base * 0.6) + vec3f(0.35, 0.3, 0.1) * line;
}
// A direction as a colour wheel: the hue is where it points, the brightness
// how long it is against "unit".
fn tileVector(v: vec4f, unit: f32) -> vec3f {
  let len: f32 = length(v.xy);
  let ang: f32 = atan2(v.y, v.x);
  let hue: vec3f = 0.5 + 0.5 * cos(vec3f(ang) - vec3f(0.0, 2.0944, 4.1888));
  return hue * (len / (len + unit));
}
`,
  image: `
// The picture of the Image node between its pixels; nothing outside it.
fn imagePixel(c: vec2i, size: vec2f) -> vec4f {
  return imageRaw(clamp(c, vec2i(0), vec2i(size) - vec2i(1)));
}
fn imageAt(uv: vec2f, size: vec2f) -> vec4f {
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { return vec4f(0.0); }
  let q: vec2f = uv * size - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(imagePixel(c, size), imagePixel(c + vec2i(1, 0), size), t.x);
  let b: vec4f = mix(imagePixel(c + vec2i(0, 1), size), imagePixel(c + vec2i(1, 1), size), t.x);
  return mix(a, b, t.y);
}
`,
  wave: `
// One wave, seen at a place it reached "age" seconds ago: x = the bright
// front, y = the trail behind it, with bands that travel along.
fn waveShape(age: f32, dist: f32, front: f32, trail: f32, bands: f32, bandMix: f32, reach: f32) -> vec2f {
  if (age < 0.0 || dist >= 100000.0) { return vec2f(0.0); }
  let fade: f32 = exp(-dist / max(reach, 1.0)) * smoothstep(0.0, 0.03, age);
  let band: f32 = pow(0.5 + 0.5 * cos(6.2831853 * age * bands), 2.5);
  return vec2f(exp(-age / max(front, 0.001)), exp(-age / max(trail, 0.001)) * mix(1.0, band, bandMix)) * fade;
}
`,
};
