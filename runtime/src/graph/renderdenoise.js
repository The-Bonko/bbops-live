// bbops live — the denoiser of a Render: the mean over the light passes, filtered as a whole, along the surfaces.
//
// At the Render target the picture that leaves the graph is the mean over its light passes (lightWhole in
// lightmemory.js). With "denoise" on the Output, resolveRenderDenoise() puts one hidden node after that mean. It takes the
// colour of the nearest surface out of the picture (what is left is the light), smooths that light in five rounds of an
// a-trous filter, each twice as wide, that stop where the surface turns, where it is further away, and where the light
// differs by more than its grain, and puts the colour back. The grain of a pixel is measured: how much the passes of that
// pixel differ from each other, over the square root of how many there were. So a clean pixel is hardly touched, and
// after many passes the filter does less by itself.
//
// Nothing is left to chance: the same passes give the same picture, on both backends.

import { LENS } from './shade.js';
import { LUMA } from '../core/colour.js';

const hidden = { hidden: true, group: 'Utility' };
const LUM = LUMA;
const ROUNDS = 5;
const near = (q) => `clamp(${q}, vec2i(0), vec2i(U.render) - vec2i(1))`;

// One round of the filter: from grid "from" into the next, the taps "gap" pixels apart.
const round = (c, from, gap) => {
  const spot = c.fn('spot', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(far, 0.01 * lens.x), lens.z), 0.0001), lens.x - far);`, ', far: f32');
  const tap = c.fn('denoiseTap', 'f32', () => '  return select(select(0.0625, 0.25, abs(i) == 1), 0.375, i == 0);', ', i: i32');
  c.read(`${c.grid}_${from}`); c.read(`${c.grid}_g`); c.read(`${c.grid}_k`);
  return `  let mid: vec4f = ${c.grid}_${from}Raw(c);
  let g: vec4f = ${c.grid}_gRaw(c);
  let alb: vec3f = ${c.grid}_kRaw(c).rgb;
  if (g.w < 0.0) { return mid; }
  let at: vec3f = ${spot}(p, g.w);
  let l: f32 = dot(mid.rgb, ${LUM});
  // (the grain of the light here, over the pixels around, as what one pixel says of its own grain is itself grainy: what
  // the light around may differ from it and still count. Once the grain, as wider let the light of a shadow's edge run.)
  var vs: f32 = 0.0;
  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) { vs = vs + ${c.grid}_${from}Raw(${near('c + vec2i(i, j)')}).w * ${tap}(p, i) * ${tap}(p, j) / 0.765625; }
  }
  let grain: f32 = ${c.u('strength')} * sqrt(max(vs, 0.0)) + 0.0001;
  var sum: vec3f = vec3f(0.0);
  var vsum: f32 = 0.0;
  var wsum: f32 = 0.0;
  for (var j: i32 = -2; j <= 2; j++) {
    for (var i: i32 = -2; i <= 2; i++) {
      let q: vec2i = ${near(`c + vec2i(i, j) * ${gap}`)};
      let o: vec4f = ${c.grid}_${from}Raw(q);
      let go: vec4f = ${c.grid}_gRaw(q);
      if (go.w < 0.0) { continue; }
      let wn: f32 = pow(max(dot(g.xyz, go.xyz), 0.0), 64.0);
      // (how far the place there lies off the plane of this one)
      let off: f32 = dot(g.xyz, ${spot}((vec2f(q) + 0.5) / U.render * U.view / U.cell, go.w) - at) / (1.0 + 0.002 * g.w);
      let wz: f32 = exp(-off * off);
      let wl: f32 = exp(-abs(dot(o.rgb, ${LUM}) - l) / grain);
      // (another colour of the surface: another paint, where the light may also differ)
      let wa: f32 = exp(-8.0 * dot(abs(${c.grid}_kRaw(q).rgb - alb), vec3f(1.0)));
      let wt: f32 = ${tap}(p, i) * ${tap}(p, j) * wn * wz * wl * wa;
      sum = sum + o.rgb * wt;
      vsum = vsum + o.w * wt * wt;
      wsum = wsum + wt;
    }
  }
  return vec4f(sum / wsum, vsum / (wsum * wsum));`;
};

export const renderDenoise = {
  ...hidden, title: 'Render Denoise', help: 'Takes the grain out of the mean over the light passes of a Render, along the surfaces.',
  in: [{ name: 'source', type: 'color' }, { name: 'guideN' }, { name: 'guideA' }, { name: 'lens' }, { name: 'rays' }, { name: 'eye' }], types: { out: 'color' },
  params: { strength: { v: 1, min: 0, max: 4 } },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c0) => [
      // With the light of each pass apart (the bounced light of the Shade, before its memory keeps it): its mean and the mean
      // of its square over the passes, so how much one pass differs from the next.
      ...(c0.wired('rays') ? [{ to: 'n', full: 'one', body: (c) => { c.read(`${c.grid}_m`); return `  let l: f32 = dot(${c.in('rays')}.rgb, ${LUM});
  let times: f32 = ${c.in('eye', 'vec2f(4.5, 0.5)')}.w;
  let old: vec4f = ${c.grid}_mRaw(c);
  if (times < -0.5) { return old; }
  if (times < 0.5) { return vec4f(l, l * l, 1.0, 0.0); }
  return vec4f(mix(old.xy, vec2f(l, l * l), 1.0 / (times + 1.0)), times + 1.0, 0.0);`; } },
      { to: 'm', full: 'one', body: (c) => { c.read(`${c.grid}_n`); return `  return ${c.grid}_nRaw(c);`; } }] : []),
      // How the nearest surface faces and how far it is (w below 0: none).
      { to: 'h', full: 'one', body: (c) => `  return ${c.in('guideN')};` },
      { to: 'k', full: 'one', body: (c) => `  return ${c.in('guideA')};` },
      // A pixel at the outline of a surface holds some of what lies beside it (another surface, another paint, the sky): it
      // keeps the mean as it is (w below 0), as do glowing surfaces.
      { to: 'g', full: 'one', body: (c) => { c.read(`${c.grid}_h`); c.read(`${c.grid}_k`); return `  let g: vec4f = ${c.grid}_hRaw(c);
  if (g.w < 0.0) { return g; }
  let alb: vec3f = ${c.grid}_kRaw(c).rgb;
  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) {
      let q: vec2i = ${near('c + vec2i(i, j)')};
      let o: vec4f = ${c.grid}_hRaw(q);
      if (o.w < 0.0 || dot(o.xyz, g.xyz) < 0.9 || abs(o.w - g.w) > 0.05 * max(g.w, 1.0) || dot(abs(${c.grid}_kRaw(q).rgb - alb), vec3f(1.0)) > 0.15) { return vec4f(0.0, 0.0, 0.0, -1.0); }
    }
  }
  return g;`; } },
      // The light: the picture without the colour of the surface.
      { to: 'a', full: 'one', body: (c) => `  return vec4f(${c.in('source')}.rgb / max(${c.in('guideA')}.rgb, vec3f(0.02)), 0.0);` },
      // Its grain: what the passes say (how much they differ, as a share of their mean, over how many there were), or else how
      // much the light differs over the pixels around on the same surface (where it is smooth, that is the grain).
      { to: 'c', full: 'one', body: (c) => { c.read(`${c.grid}_a`); if (c.wired('rays')) { c.read(`${c.grid}_m`); c.read(`${c.grid}_g`); return `  let mid: vec4f = ${c.grid}_aRaw(c);
  let m: vec4f = ${c.grid}_mRaw(c);
  let g: vec4f = ${c.grid}_gRaw(c);
  // (as a share of the light of the pixels around on the same surface: a pixel at an edge that holds some of a brighter
  // surface too would otherwise count its own light as grain, and be smoothed into the surface it lies on)
  var around: vec3f = vec3f(0.0);
  for (var j: i32 = -2; j <= 2; j++) {
    for (var i: i32 = -2; i <= 2; i++) {
      let q: vec2i = ${near('c + vec2i(i, j)')};
      let go: vec4f = ${c.grid}_gRaw(q);
      if ((i != 0 || j != 0) && go.w >= 0.0 && dot(go.xyz, g.xyz) > 0.95 && abs(go.w - g.w) < 0.05 * max(g.w, 1.0)) { let lq: f32 = dot(${c.grid}_aRaw(q).rgb, ${LUM}); around = around + vec3f(lq, lq * lq, 1.0); }
    }
  }
  let l: f32 = select(dot(mid.rgb, ${LUM}), around.x / around.z, around.z > 0.5);
  // (and never more than the light differs over those pixels: where the picture is already quiet, it stays as it is)
  let spread: f32 = select(0.0, max(around.y / around.z - l * l, 0.0), around.z > 1.5);
  let grain: f32 = min(max(m.y - m.x * m.x, 0.0) / max(m.x * m.x, 0.000001) / max(m.z, 1.0) * l * l, spread);
  return vec4f(mid.rgb, grain);`; } c.read(`${c.grid}_g`); return `  let mid: vec4f = ${c.grid}_aRaw(c);
  let g: vec4f = ${c.grid}_gRaw(c);
  if (g.w < 0.0) { return mid; }
  var m: vec3f = vec3f(0.0);
  for (var j: i32 = -2; j <= 2; j++) {
    for (var i: i32 = -2; i <= 2; i++) {
      let q: vec2i = ${near('c + vec2i(i, j)')};
      let go: vec4f = ${c.grid}_gRaw(q);
      if (go.w < 0.0 || dot(g.xyz, go.xyz) < 0.9 || abs(go.w - g.w) > 0.05 * max(g.w, 1.0)) { continue; }
      let l: f32 = dot(${c.grid}_aRaw(q).rgb, ${LUM});
      m = m + vec3f(l, l * l, 1.0);
    }
  }
  return vec4f(mid.rgb, max(m.y / m.z - (m.x / m.z) * (m.x / m.z), 0.0) * m.z / max(m.z - 1.0, 1.0));`; } },
      ...Array.from({ length: ROUNDS }, (_, k) => ({ to: k % 2 ? 'a' : 'b', full: 'one', body: (c) => round(c, k === 0 ? 'c' : k % 2 ? 'b' : 'a', 1 << k) })),
      // The colour back on the light.
      { to: '', full: 'one', body: (c) => { c.read(`${c.grid}_${ROUNDS % 2 ? 'b' : 'a'}`); c.read(`${c.grid}_g`); return `  let w: vec4f = ${c.in('source')};
  if (${c.grid}_gRaw(c).w < 0.0) { return w; }
  let alb: vec3f = max(${c.in('guideA')}.rgb, vec3f(0.02));
  return vec4f(${c.grid}_${ROUNDS % 2 ? 'b' : 'a'}Raw(c).rgb * alb, w.a);`; } },
    ],
  },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};

// After resolveLampSum: an Output with "denoise" on whose picture is the mean of a Render gets the filter after that mean,
// guided by the Shade that counts the passes. Only at the Render target.
export function resolveRenderDenoise(graph, level = 'high') {
  if (level !== 'ultra') return graph;
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, input) => wires.find((w) => w.to[0] === id && w.to[1] === input);
  let out = null;
  for (const id of Object.keys(nodes)) {
    const o = nodes[id], p = o.params || {};
    if (o.type !== 'output' || o.bypass || (p.denoise ?? 'off') === 'off') continue;
    const whole = into(id, 'source')?.from[0];
    if (nodes[whole]?.type !== 'lightwhole') continue;
    const eye = into(whole, 'eye')?.from[0], shade = wires.find((w) => w.from[0] === eye && w.to[1] === 'lampEye')?.to[0];
    if (!shade) continue;
    out ??= { ...graph, nodes: { ...nodes }, wires: [...wires] };
    const dn = `${id}_denoise`;
    out.nodes[dn] = { type: 'renderdenoise', x: o.x || 0, y: o.y || 0, owner: id, params: { strength: p.denoiseStrength ?? 1 } };
    out.wires = out.wires.map((w) => (w.to[0] === id && w.to[1] === 'source' ? { ...w, from: [dn, 'out'] } : w));
    out.wires.push({ from: [whole, 'out'], to: [dn, 'source'] }, { from: [shade, 'guideN'], to: [dn, 'guideN'] }, { from: [shade, 'guideA'], to: [dn, 'guideA'] });
    // (the light of each pass apart, where the Shade has a memory of bounced light: the grid of its rays of this pass)
    if (nodes[`${shade}_raysB`]) out.wires.push({ from: [`${shade}_raysB`, 'out'], to: [dn, 'rays'] }, { from: [eye, 'out'], to: [dn, 'eye'] });
    const lens = into(shade, 'lens'); if (lens) out.wires.push({ from: [...lens.from], to: [dn, 'lens'] });
  }
  return out || graph;
}
