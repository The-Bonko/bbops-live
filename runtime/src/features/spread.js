// bbops live — feature "spread": waves of light that spread over the page,
// around the obstacles. The arrival solve from bbops.
//
//   source    a wave leaves from here every `period` seconds
//   obstacle  slow ground: the wave flows around it and seeps in from the edge
//   target    gets the event "bbops-live:arrive" when a wave reaches it
//   light     waves are brighter in its light; obstacles cast a shadow
//   trigger   a wave leaves from here
//   cursor    a glow that flows around obstacles
//   sound     brighter with the level
//
// Grid
//   dist   the distance from each seed, around obstacles, in cells:
//          x = from the sources, y and z = from the two pulses, w = from the cursor
//   lit    x = light from the lamp that reaches this cell
//
// The grid holds distances, not times. A wave is then only a moment: it has
// reached a cell when (now - start) * speed > distance. So any number of
// waves cost nothing extra, and after a layout change the distances relax to
// the new page while the waves simply carry on.

import { K_MASK, K_LAMP, bilinear } from '../core/dialect.js';

const quality = {
  low:   { cell: 4, iters: 32,  scale: 0.5,  maxDpr: 2, shadow: 32 },
  high:  { cell: 3, iters: 64,  scale: 0.75, maxDpr: 2, shadow: 64 },
  ultra: { cell: 2, iters: 128, scale: 1,    maxDpr: 2, shadow: 128 },
};
const look = {
  speed: 190, period: 4.5, reach: 1100,
  front: 0.16, trail: 1.6, trailGain: 0.9, bands: 3.0, bandMix: 0.85,
  rough: 0.55, grainPx: 90, slow: 6, bandSharp: 2.5,
  gain: 0.75, lightGain: 2.0, cursorPx: 90, cursorGain: 0.5, audioGain: 2.0,
  color: [0.10, 0.22, 0.6],   // the trail behind a wave
  glow: [1.0, 0.62, 0.3],     // the front of a wave
};
const lookOnLight = {
  gain: 1.0, color: [0.1, 0.25, 0.75], glow: [0.95, 0.35, 0.1],
};
const px = ['speed', 'reach', 'grainPx', 'cursorPx'];

// For the studio: the parameters you reach for, in groups, each with a range
// for its slider and a line of help. Anything not listed lands under "More".
const ui = {
  Motion: {
    speed: [20, 800, 'how fast a wave travels'],
    period: [0, 15, 'seconds between waves from a source; 0 = only triggers'],
    reach: [100, 4000, 'distance over which a wave fades'],
    slow: [1, 20, 'how much slower a wave is inside an obstacle'],
  },
  Shape: {
    rough: [0, 0.95, 'how uneven the front is (0 = smooth)'],
    grainPx: [10, 400, 'the size of that unevenness'],
    bands: [0, 10, 'bands per second behind the front'],
    bandMix: [0, 1, 'how strong the bands are'],
  },
  Look: {
    gain: [0, 3, 'brightness'],
    color: 'the trail behind a wave',
    glow: 'the front of a wave',
  },
};

// Jacobi relaxation without "min with yourself": a distance that is too
// small (the seed moved away, the layout jumped) grows back by itself.
// A step costs more or less from place to place, which gives a wave its
// uneven, organic front. That pattern is anchored to the document, so it
// does not slide when the page scrolls.
const K_RELAX = /* wgsl */ `
fn relaxDist(c: vec2i) -> vec4f {
  let m: vec4f = maskRaw(c);
  let p: vec2f = vec2f(c) + 0.5;
  let n: f32 = vnoise(vec3f((p + U.scroll) / max(U.grainPx, 1.0), 3.0));
  // An obstacle is not a wall here but slow ground. The fastest way is then
  // around it, and no part of the page is left without a distance.
  let cost: f32 = (1.0 + U.rough * (n * 2.0 - 1.0)) * mix(1.0, U.slow, m.r);
  var best: vec4f = vec4f(INF);
  for (var dy: i32 = -1; dy <= 1; dy++) {
    for (var dx: i32 = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) { continue; }
      let nc: vec2i = c + vec2i(dx, dy);
      if (!inGrid(nc)) { continue; }
      let w: f32 = select(1.0, 1.41421356, dx != 0 && dy != 0);
      best = min(best, distRaw(nc) + w * cost);
    }
  }
  best = min(best, vec4f(INF));
  if (m.b > 0.5) { best.x = 0.0; }
  if (pulseAge(0) >= 0.0 && inRect(p, pulseRect(0))) { best.y = 0.0; }
  if (pulseAge(1) >= 0.0 && inRect(p, pulseRect(1))) { best.z = 0.0; }
  if (U.pointerOn > 0.5 && length(p - U.pointer) < 1.5) { best.w = 0.0; }
  return best;
}
`;

const K_LIGHT = K_MASK + K_LAMP + /* wgsl */ `
fn lightCell(c: vec2i) -> vec4f {
  return vec4f(lampLight(vec2f(c) + 0.5, i32(U.shadow)), 0.0, 0.0, 0.0);
}
`;

const K_IMAGE = K_MASK + bilinear('lit') + /* wgsl */ `
fn distCell(c: vec2i) -> vec4f {
  if (!inGrid(c)) { return vec4f(INF); }
  return distRaw(c);
}
// Never blend a distance with INF, not even with weight 0: next to 1e9 a
// 32-bit float has steps of 64, and the distance comes out in blocks.
fn part(acc: f32, w: f32) -> f32 {
  if (w > 0.00001) { return acc / w; }
  return INF;
}
// The distance between cells. A cell inside an obstacle has no distance and
// does not count, otherwise the edge of every letter would be a hole.
fn distAt(p: vec2f) -> vec4f {
  let q: vec2f = p - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  var acc: vec4f = vec4f(0.0);
  var wsum: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < 4; k++) {
    let o: vec2i = vec2i(k & 1, k >> 1u);
    let v: vec4f = distCell(c + o);
    let w: f32 = mix(1.0 - t.x, t.x, f32(o.x)) * mix(1.0 - t.y, t.y, f32(o.y));
    let ok: vec4f = 1.0 - step(vec4f(INF * 0.5), v);
    acc = acc + v * ok * w;
    wsum = wsum + ok * w;
  }
  return vec4f(part(acc.x, wsum.x), part(acc.y, wsum.y), part(acc.z, wsum.z), part(acc.w, wsum.w));
}

// One wave, seen at a place it reached "age" seconds ago: x = the bright
// front, y = the trail behind it, with bands that travel along.
fn wave(age: f32, dist: f32) -> vec2f {
  if (age < 0.0 || dist >= INF * 0.5) { return vec2f(0.0); }
  let fade: f32 = exp(-dist / max(U.reach, 1.0)) * smoothstep(0.0, 0.03, age);
  let band: f32 = pow(0.5 + 0.5 * cos(6.2831853 * age * U.bands), U.bandSharp);
  return vec2f(exp(-age / U.front), exp(-age / U.trail) * mix(1.0, band, U.bandMix)) * fade;
}

fn compose(px: vec2f, sum: vec4f) -> vec4f {
  let gpos: vec2f = px / U.render * U.view / U.cell;
  let d: vec4f = distAt(gpos);
  var e: vec2f = vec2f(0.0);
  // From the sources: the last three waves of a steady series.
  if (U.period > 0.0) {
    let last: f32 = floor(U.time / U.period);
    for (var k: i32 = 0; k < 3; k++) {
      let j: f32 = last - f32(k);
      if (j < 0.0) { continue; }
      e = e + wave(U.time - j * U.period - d.x / U.speed, d.x);
    }
  }
  // From the triggers.
  e = e + wave(pulseAge(0) - d.y / U.speed, d.y);
  e = e + wave(pulseAge(1) - d.z / U.speed, d.z);

  let lit: f32 = 1.0 + litAt(gpos).x * U.lightGain;
  var col: vec3f = (U.glow * e.x + U.color * e.y * U.trailGain) * U.gain * lit * (1.0 + U.audioGain * U.level);
  // The cursor: a glow that finds its way around the letters.
  col = col + U.glow * exp(-d.w / max(U.cursorPx, 1.0)) * U.cursorGain * U.pointerOn;
  // As light every channel saturates by itself; as ink the colour keeps its
  // hue and only gets more opaque.
  let peak: f32 = max(col.r, max(col.g, col.b));
  var a: f32 = (1.0 - exp(-peak * 1.4)) * U.ink;
  col = mix(1.0 - exp(-col * 1.4), col / max(peak, 0.0001) * a, U.ink);
  if (U.showMask > 0.5) {
    let m: vec4f = maskAt(vec2i(floor(gpos)));
    col = col + vec3f(m.r, m.g, m.b) * 0.5;
    a = max(a, max(m.r, max(m.g, m.b)) * 0.5);
  }
  let dither: f32 = rnd(u32(px.x), u32(px.y), 3u) - 0.5;
  return vec4f(max(col + dither / 255.0, vec3f(0.0)), a);
}
`;

// Tell a target when a wave reaches it. The distance at the target is read
// back from the grid now and then; from that the moment of arrival follows.
const seenBy = new WeakMap();
function observe({ backend, items, pulses, st, opt, DT }) {
  const targets = items.filter((it) => it.roles.has('target')).slice(0, 4);
  const time = st.frame * DT, speed = opt.speed / opt.cell;
  for (const { el, r } of targets) {
    let s = seenBy.get(el);
    if (!s) seenBy.set(el, (s = { d: null, busy: false, at: -1e9, seen: new Set() }));
    if (st.frame < s.at) { s.seen.clear(); s.at = -1e9; s.d = null; } // (back in time, or a new start: it may arrive again)
    const x = Math.floor((r.left + r.width / 2) / opt.cell), y = Math.floor((r.top + r.height / 2) / opt.cell);
    const inside = x >= 0 && y >= 0 && x < st.gridW && y < st.gridH;
    if (!inside) s.d = null; // (out of the picture: no distance, so no arrival from the last one there was)
    if (!s.busy && st.frame - s.at >= 15 && inside) {
      s.busy = true; s.at = st.frame;
      backend.readCell('dist', x, y).then((d) => { s.d = d; s.busy = false; }, () => { s.busy = false; });
    }
    if (!s.d) continue;
    const starts = [];
    if (opt.period > 0) {
      const last = Math.floor(time / opt.period) * opt.period;
      starts.push(['source', last, s.d[0]]);
      if (last >= opt.period) starts.push(['source', last - opt.period, s.d[0]]);
    }
    pulses.forEach((q, k) => { if (q.rect) starts.push(['trigger', q.frame * DT, s.d[1 + k]]); });
    for (const [from, start, d] of starts) {
      if (!(d < 1e8)) continue;
      const key = from + start.toFixed(3);
      if (s.seen.has(key) || time < start + d / speed) continue;
      s.seen.add(key);
      if (s.seen.size > 32) s.seen = new Set([key]);
      el.classList.add('live-arrived');
      clearTimeout(s.timer);
      s.timer = setTimeout(() => el.classList.remove('live-arrived'), 700);
      el.dispatchEvent(new CustomEvent('bbops-live:arrive', { bubbles: true, detail: { from } }));
    }
  }
}

export const spread = {
  name: 'spread',
  quality, look, lookOnLight, px, ui,
  particles: false,
  settle: 90,
  state: 'dist',
  observe,
  grids: { dist: { prec: 'f32', init: () => [1e9, 1e9, 1e9, 1e9] }, lit: 'f16' },
  passes: {
    relax: { kind: 'cells', to: 'dist', fn: 'relaxDist', reads: ['mask', 'dist'], code: K_RELAX },
    light: { kind: 'cells', to: 'lit', fn: 'lightCell', reads: ['mask'], code: K_LIGHT },
    image: { kind: 'image', fn: 'compose', reads: ['mask', 'dist', 'lit'], code: K_IMAGE },
  },
  plan({ present, o }) {
    const run = [{ pass: 'relax', repeat: o.iters }];
    if (present) run.push({ pass: 'light' }, { pass: 'image' });
    return run;
  },
};
