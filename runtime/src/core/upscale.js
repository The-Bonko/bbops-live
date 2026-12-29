// bbops live — the picture made at a lower size inside, and brought to the size of the canvas (a choice, off by default).
//
// Two ways: "fsr", an edge-adaptive upscale followed by a sharpen, after AMD FidelityFX Super Resolution 1 (EASU and
// RCAS, the 32-bit paths of ffx_fsr1.h, MIT: see THIRD_PARTY_NOTICES.md at the root of the repository), and "bilinear",
// a plain stretch at the same positions, to compare against. Written once in the kernel dialect: WebGPU takes it as it
// is, WebGL2 through toGLSL(). Each backend supplies fromRaw(c: vec2i) -> vec4f, the texel c of what it reads, clamped
// to its edge.
//
// Where it sits: after the last pass of a picture, the one that writes the canvas. What that pass writes is already
// what the screen shows: tone mapped, in display values from 0 to 1 (the canvas is 8 bits a channel), with the colour
// times its coverage (premultiplied alpha). That is what FSR 1 asks for; there is no HDR left at that point. The
// alpha is upscaled with the same weights as the colour and kept within its four nearest texels, as the colour is;
// RCAS passes it through. Both keep the colour at or below the alpha, so the result stays premultiplied.
//
// Not as in ffx_fsr1.h: texel loads instead of gathers (the same twelve texels), and exact reciprocals instead of the
// bit-trick approximations (APrxLoRcpF1 and the like), with a floor where those would divide by zero. So the numbers
// are not those of AMD's shader to the last bit, but they are the same on every frame for a setting.
//
// EASU and RCAS come from FidelityFX Super Resolution 1, under this notice (also in THIRD_PARTY_NOTICES.md):
//
//   Copyright (c) 2021 Advanced Micro Devices, Inc. All rights reserved.
//   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
//   documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
//   rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
//   persons to whom the Software is furnished to do so, subject to the following conditions:
//   The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
//   Software.
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
//   WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
//   COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
//   OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

export const UPSCALE_COMMON = /* wgsl */ `
fn upLuma(c: vec3f) -> f32 {
  return c.b * 0.5 + (c.r * 0.5 + c.g);
}
fn upRcp(x: f32) -> f32 {
  return 1.0 / max(x, 1.0 / 32768.0);
}
`;

// EASU. ip: the pixel of the output (its corner, as integers); inSize and outSize in pixels.
export const EASU = /* wgsl */ `
fn easuSet(w: f32, lA: f32, lB: f32, lC: f32, lD: f32, lE: f32) -> vec3f {
  let dc: f32 = lD - lC;
  let cb: f32 = lC - lB;
  let dirX: f32 = lD - lB;
  var lenX: f32 = clamp(abs(dirX) * upRcp(max(abs(dc), abs(cb))), 0.0, 1.0);
  lenX = lenX * lenX;
  let ec: f32 = lE - lC;
  let ca: f32 = lC - lA;
  let dirY: f32 = lE - lA;
  var lenY: f32 = clamp(abs(dirY) * upRcp(max(abs(ec), abs(ca))), 0.0, 1.0);
  lenY = lenY * lenY;
  return vec3f(dirX * w, dirY * w, (lenX + lenY) * w);
}
fn easuTap(off: vec2f, dir: vec2f, len2: vec2f, lob: f32, clp: f32) -> f32 {
  var v: vec2f = vec2f(off.x * dir.x + off.y * dir.y, off.x * (-dir.y) + off.y * dir.x);
  v = v * len2;
  let d2: f32 = min(v.x * v.x + v.y * v.y, clp);
  var wB: f32 = 2.0 / 5.0 * d2 - 1.0;
  var wA: f32 = lob * d2 - 1.0;
  wB = wB * wB;
  wA = wA * wA;
  wB = 25.0 / 16.0 * wB - (25.0 / 16.0 - 1.0);
  return wB * wA;
}
fn easuAt(ip: vec2f, inSize: vec2f, outSize: vec2f) -> vec4f {
  let k: vec2f = inSize / outSize;
  let pq: vec2f = ip * k + (0.5 * k - 0.5);
  let fp: vec2f = floor(pq);
  let pp: vec2f = pq - fp;
  let f0: vec2i = vec2i(fp);
  // the twelve texels:   b c
  //                    e f g h
  //                    i j k l
  //                      n o
  let b: vec4f = fromRaw(f0 + vec2i(0, -1));
  let c: vec4f = fromRaw(f0 + vec2i(1, -1));
  let e: vec4f = fromRaw(f0 + vec2i(-1, 0));
  let f: vec4f = fromRaw(f0);
  let g: vec4f = fromRaw(f0 + vec2i(1, 0));
  let h: vec4f = fromRaw(f0 + vec2i(2, 0));
  let i: vec4f = fromRaw(f0 + vec2i(-1, 1));
  let j: vec4f = fromRaw(f0 + vec2i(0, 1));
  let kk: vec4f = fromRaw(f0 + vec2i(1, 1));
  let l: vec4f = fromRaw(f0 + vec2i(2, 1));
  let n: vec4f = fromRaw(f0 + vec2i(0, 2));
  let o: vec4f = fromRaw(f0 + vec2i(1, 2));
  let bL: f32 = upLuma(b.rgb);
  let cL: f32 = upLuma(c.rgb);
  let eL: f32 = upLuma(e.rgb);
  let fL: f32 = upLuma(f.rgb);
  let gL: f32 = upLuma(g.rgb);
  let hL: f32 = upLuma(h.rgb);
  let iL: f32 = upLuma(i.rgb);
  let jL: f32 = upLuma(j.rgb);
  let kL: f32 = upLuma(kk.rgb);
  let lL: f32 = upLuma(l.rgb);
  let nL: f32 = upLuma(n.rgb);
  let oL: f32 = upLuma(o.rgb);
  // the direction and the length of the edge, from the four texels around the place, bilinearly
  let s: vec3f = easuSet((1.0 - pp.x) * (1.0 - pp.y), bL, eL, fL, gL, jL)
    + easuSet(pp.x * (1.0 - pp.y), cL, fL, gL, hL, kL)
    + easuSet((1.0 - pp.x) * pp.y, fL, iL, jL, kL, nL)
    + easuSet(pp.x * pp.y, gL, jL, kL, lL, oL);
  var dir: vec2f = s.xy;
  let dirR0: f32 = dir.x * dir.x + dir.y * dir.y;
  let zro: bool = dirR0 < 1.0 / 32768.0;
  let dirR: f32 = select(1.0 / sqrt(max(dirR0, 1.0 / 32768.0)), 1.0, zro);
  dir = vec2f(select(dir.x, 1.0, zro), dir.y) * dirR;
  var len: f32 = s.z * 0.5;
  len = len * len;
  let stretch: f32 = (dir.x * dir.x + dir.y * dir.y) * upRcp(max(abs(dir.x), abs(dir.y)));
  let len2: vec2f = vec2f(1.0 + (stretch - 1.0) * len, 1.0 - 0.5 * len);
  let lob: f32 = 0.5 + ((1.0 / 4.0 - 0.04) - 0.5) * len;
  let clp: f32 = 1.0 / lob;
  // the weighted sum, with the negative lobe, kept between the four nearest (no rings)
  let lo: vec4f = min(min(f, g), min(j, kk));
  let hi: vec4f = max(max(f, g), max(j, kk));
  let wb: f32 = easuTap(vec2f(0.0, -1.0) - pp, dir, len2, lob, clp);
  let wc: f32 = easuTap(vec2f(1.0, -1.0) - pp, dir, len2, lob, clp);
  let wi: f32 = easuTap(vec2f(-1.0, 1.0) - pp, dir, len2, lob, clp);
  let wj: f32 = easuTap(vec2f(0.0, 1.0) - pp, dir, len2, lob, clp);
  let wf: f32 = easuTap(vec2f(0.0, 0.0) - pp, dir, len2, lob, clp);
  let we: f32 = easuTap(vec2f(-1.0, 0.0) - pp, dir, len2, lob, clp);
  let wk: f32 = easuTap(vec2f(1.0, 1.0) - pp, dir, len2, lob, clp);
  let wl: f32 = easuTap(vec2f(2.0, 1.0) - pp, dir, len2, lob, clp);
  let wh: f32 = easuTap(vec2f(2.0, 0.0) - pp, dir, len2, lob, clp);
  let wg: f32 = easuTap(vec2f(1.0, 0.0) - pp, dir, len2, lob, clp);
  let wo: f32 = easuTap(vec2f(1.0, 2.0) - pp, dir, len2, lob, clp);
  let wn: f32 = easuTap(vec2f(0.0, 2.0) - pp, dir, len2, lob, clp);
  let sum: vec4f = b * wb + c * wc + i * wi + j * wj + f * wf + e * we + kk * wk + l * wl + h * wh + g * wg + o * wo + n * wn;
  let wsum: f32 = wb + wc + wi + wj + wf + we + wk + wl + wh + wg + wo + wn;
  let px: vec4f = min(hi, max(lo, sum * upRcp(wsum)));
  return vec4f(min(px.rgb, vec3f(px.a)), px.a);
}
`;

// RCAS on the upscaled picture, at the size of the output. sharp: exp2(-stops), 1 the most. With the noise guard of
// FSR_RCAS_DENOISE: the pictures of a ray-traced Shade carry grain, which a plain sharpen would make louder.
export const RCAS = /* wgsl */ `
fn rcasAt(ip: vec2i, sharp: f32) -> vec4f {
  let b: vec3f = fromRaw(ip + vec2i(0, -1)).rgb;
  let d: vec3f = fromRaw(ip + vec2i(-1, 0)).rgb;
  let ee: vec4f = fromRaw(ip);
  let e: vec3f = ee.rgb;
  let f: vec3f = fromRaw(ip + vec2i(1, 0)).rgb;
  let h: vec3f = fromRaw(ip + vec2i(0, 1)).rgb;
  let bL: f32 = upLuma(b);
  let dL: f32 = upLuma(d);
  let eL: f32 = upLuma(e);
  let fL: f32 = upLuma(f);
  let hL: f32 = upLuma(h);
  var nz: f32 = 0.25 * bL + 0.25 * dL + 0.25 * fL + 0.25 * hL - eL;
  let range: f32 = max(max(max(bL, dL), max(eL, fL)), hL) - min(min(min(bL, dL), min(eL, fL)), hL);
  nz = clamp(abs(nz) * upRcp(range), 0.0, 1.0);
  nz = -0.5 * nz + 1.0;
  let mn4: vec3f = min(min(b, d), min(f, h));
  let mx4: vec3f = max(max(b, d), max(f, h));
  let hitMin: vec3f = min(mn4, e) / max(4.0 * mx4, vec3f(1.0 / 32768.0));
  let hitMax: vec3f = (vec3f(1.0) - max(mx4, e)) / min(4.0 * mn4 - vec3f(4.0), vec3f(-1.0 / 32768.0));
  let lobe3: vec3f = max(-hitMin, hitMax);
  let lobe: f32 = max(-(0.25 - 1.0 / 16.0), min(max(max(lobe3.x, lobe3.y), lobe3.z), 0.0)) * sharp * nz;
  let rcpL: f32 = 1.0 / (4.0 * lobe + 1.0);
  let px: vec3f = (lobe * b + lobe * d + lobe * h + lobe * f + e) * rcpL;
  return vec4f(min(max(px, vec3f(0.0)), vec3f(ee.a)), ee.a);
}
`;

// The plain stretch, at the same positions as EASU.
export const STRETCH = /* wgsl */ `
fn stretchAt(ip: vec2f, inSize: vec2f, outSize: vec2f) -> vec4f {
  let k: vec2f = inSize / outSize;
  let pq: vec2f = ip * k + (0.5 * k - 0.5);
  let fp: vec2f = floor(pq);
  let t: vec2f = pq - fp;
  let c: vec2i = vec2i(fp);
  let a: vec4f = mix(fromRaw(c), fromRaw(c + vec2i(1, 0)), t.x);
  let q: vec4f = mix(fromRaw(c + vec2i(0, 1)), fromRaw(c + vec2i(1, 1)), t.x);
  return mix(a, q, t.y);
}
`;

// The body of each pass; the backend calls main(ip, inSize, outSize, sharp).
export const UPSCALE_PASSES = {
  easu: UPSCALE_COMMON + EASU + 'fn upMain(ip: vec2f, inSize: vec2f, outSize: vec2f, sharp: f32) -> vec4f {\n  return easuAt(ip, inSize, outSize);\n}\n',
  rcas: UPSCALE_COMMON + RCAS + 'fn upMain(ip: vec2f, inSize: vec2f, outSize: vec2f, sharp: f32) -> vec4f {\n  return rcasAt(vec2i(ip), sharp);\n}\n',
  stretch: UPSCALE_COMMON + STRETCH + 'fn upMain(ip: vec2f, inSize: vec2f, outSize: vec2f, sharp: f32) -> vec4f {\n  return stretchAt(ip, inSize, outSize);\n}\n',
};

// What a mount asks: null when off. scale: the share of the output's pixels along each side, from 0.25 to 1 (1: off).
// by: 'fsr' or 'bilinear'. sharp: RCAS in stops, 0 the sharpest (FSR's sample uses 0.2).
export function upscaleOf(asked) {
  if (asked == null || asked === false || asked === 'off') return null;
  const o = typeof asked === 'object' ? asked : { scale: asked };
  const scale = +o.scale;
  if (!(scale > 0) || scale >= 0.999) return null;
  const by = o.by === 'bilinear' ? 'bilinear' : 'fsr';
  const sharp = Number.isFinite(+o.sharp) && o.sharp !== '' && o.sharp !== null && o.sharp !== undefined ? Math.max(0, +o.sharp) : 0.2;
  return { scale: Math.max(0.25, scale), by, sharp: Math.pow(2, -sharp) };
}
// The size inside, for an output of w by h.
export const insideOf = (up, w, h) => [Math.max(1, Math.round(w * up.scale)), Math.max(1, Math.round(h * up.scale))];

// The governor of a phone may try the upscale by itself (index.js, govern): never for a graph that draws its own letters,
// curves or thin lines, whose edges are what an upscale makes soft (plan/upscale-fsr1-28-dec-2026.md). HTML letters
// stay sharp on top and do not count. These nodes draw lines or letters in a kernel; a Shape only as a ring or a line.
export const LINE_NODES = new Set(['rendertype', 'renderlines', 'linklines', 'links', 'stripes', 'hatch', 'contourlines',
  'textoncurve', 'curveduplicate', 'curvestyle', 'curvetransform', 'curvedeform', 'svgin', 'lottiein', 'draw', 'rasterize',
  'rendersheet', 'barchart', 'swatchgraph', 'trackedlabels', 'cracks', 'ascii', 'halftone', 'dither', 'tiles', 'letterswap']);
export function drawsLines(feature) {
  if (feature.type?.length || feature.sheets?.length || feature.curves?.length || feature.comps?.length) return true;
  const walk = (g) => Object.values(g?.nodes || {}).some((n) => LINE_NODES.has(n.type)
    || (n.type === 'shape' && ['ring', 'line'].includes(n.params?.shape)) || (n.graph && walk(n.graph)));
  return walk(feature.graph);
}
// What the governor tries: FSR 1 with 67 % inside, kept when a picture costs a fifth less with it.
export const GOVERNOR_UPSCALE = { scale: 0.67, by: 'fsr', keep: 0.8, over: 25 };
