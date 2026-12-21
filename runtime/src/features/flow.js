// bbops live — feature "flow": particles that stream from the sources,
// around the obstacles, to the target, lit by the lamp.
//
//   source    particles are born here (none: along the top and bottom edge)
//   obstacle  they flow around it
//   target    they flow towards it and end there
//   light     lights them; obstacles cast a shadow
//   trigger   a ring that pushes them outward
//   cursor    pushes them aside and drags them along
//   sound     more turbulence with the level, brighter with the bass
//
// Grids
//   field     x = cost to the target (around obstacles)
//             y = depth inside an obstacle (distance to free space)
//             z = distance to the nearest obstacle (capped at nearPx)
//   dens      particles per cell, from the previous frame
//   press     xy = push away from crowded places

import { K_MASK, K_LAMP, bilinear } from '../core/dialect.js';

const quality = {
  low:   { particles: 40000,  cell: 4, iters: 32, scale: 0.5,  maxDpr: 2, pointSize: 1.6, shadow: 32 },
  high:  { particles: 160000, cell: 3, iters: 64, scale: 0.75, maxDpr: 2, pointSize: 1.3, shadow: 64 },
  ultra: { particles: 640000, cell: 2, iters: 96, scale: 1,    maxDpr: 2, pointSize: 1.1, shadow: 128 },
};
const look = {
  speed: 150, steer: 3.0, turb: 90, life: 9, intensity: 0.55,
  press: 160, edgeCost: 0.8, edgeTurb: 0.6, nearPx: 20, escape: 700,
  cursorPx: 110, cursorPush: 260, cursorDrag: 0.35,
  pulsePush: 520, pulseSpeed: 420, pulsePx: 60,
  audioTurb: 2.0, audioGlow: 1.5, halo: 0.05,
  color: [0.07, 0.11, 0.24],     // a slow particle
  colorFast: [0.03, 0.10, 0.22], // added at full speed
  glow: [1.0, 0.58, 0.24],       // the light of the lamp
};
const lookOnLight = {
  intensity: 0.9,
  color: [0.05, 0.16, 0.5], colorFast: [0.0, 0.1, 0.3], glow: [0.9, 0.3, 0.05],
};
const px = ['speed', 'turb', 'press', 'nearPx', 'escape', 'cursorPx', 'cursorPush', 'pulsePush', 'pulseSpeed', 'pulsePx'];

// For the studio: the parameters you reach for, in groups, each with a range
// for its slider and a line of help. Anything not listed lands under "More".
const ui = {
  Motion: {
    speed: [0, 600, 'how fast particles travel'],
    turb: [0, 400, 'how much they wander'],
    life: [1, 30, 'seconds a particle lives'],
    press: [0, 600, 'how hard particles push each other apart: higher is a wider stream'],
    edgeCost: [0, 4, 'how far the stream keeps away from obstacles'],
  },
  Look: {
    intensity: [0, 2, 'brightness'],
    color: 'a slow particle',
    colorFast: 'added at full speed',
    glow: 'the light of the lamp',
  },
  Visitor: {
    cursorPx: [0, 400, 'reach of the cursor'],
    cursorPush: [0, 1000, 'strength of the cursor'],
    pulsePush: [0, 1500, 'how hard a trigger pushes'],
  },
};

// ------------------------------------------------------------------- field
// Jacobi relaxation on an 8-neighbour grid, without "min with yourself", so
// the field also recovers when an obstacle disappears or the target jumps.
// A step costs more close to an obstacle (edge cost). The shortest route
// therefore keeps its distance and fans out around a corner, instead of
// scraping past it as a single line.
const K_RELAX = /* wgsl */ `
fn relaxCell(c: vec2i) -> vec4f {
  let m: vec4f = maskRaw(c);
  let old: vec4f = fieldRaw(c);
  let nearR: f32 = max(U.nearPx, 2.0);
  let prox: f32 = 1.0 - clamp(old.z / nearR, 0.0, 1.0);
  let cost: f32 = 1.0 + U.edgeCost * prox * prox;
  var geo: f32 = INF;
  var depth: f32 = INF;
  var nearD: f32 = nearR;
  for (var dy: i32 = -1; dy <= 1; dy++) {
    for (var dx: i32 = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) { continue; }
      let n: vec2i = c + vec2i(dx, dy);
      if (!inGrid(n)) { continue; }
      let w: f32 = select(1.0, 1.41421356, dx != 0 && dy != 0);
      let f: vec4f = fieldRaw(n);
      geo = min(geo, f.x + w * cost);
      depth = min(depth, f.y + w);
      nearD = min(nearD, f.z + w);
    }
  }
  var o: vec4f = vec4f(min(geo, INF), 0.0, nearD, 0.0);
  if (m.r > 0.5) { o = vec4f(INF, min(depth, INF), 0.0, 0.0); }
  if (m.g > 0.5) { o.x = 0.0; }
  return o;
}
`;

// ---------------------------------------------------------------- pressure
// Particles push each other out of crowded places, which keeps a stream wide.
// Per cell: minus the gradient of the density, divided by the local density
// (plus the mean). An equal relative difference then pushes equally hard
// everywhere; otherwise a dense stream starts to vibrate. Measured over 5×5
// cells with a Gaussian weight. Without that weight the pressure cannot see
// patterns that are exactly a few cells wide, and the particles clump into
// a lattice. An obstacle or the edge counts as "as full as here", otherwise
// the pressure would push particles into the wall.
const K_PRESS = /* wgsl */ `
fn pressCell(c: vec2i) -> vec4f {
  if (maskRaw(c).r > 0.5) { return vec4f(0.0); }
  let d0: f32 = densRaw(c).r;
  let mean: f32 = max(U.count / (U.grid.x * U.grid.y), 0.001);
  var g: vec2f = vec2f(0.0);
  for (var dy: i32 = -2; dy <= 2; dy++) {
    for (var dx: i32 = -2; dx <= 2; dx++) {
      let n: vec2i = c + vec2i(dx, dy);
      if (!inGrid(n)) { continue; }
      if (maskRaw(n).r > 0.5) { continue; }
      let w: f32 = exp(-f32(dx * dx + dy * dy) / 2.88);
      g = g + (densRaw(n).r - d0) * w * vec2f(f32(dx), f32(dy));
    }
  }
  return vec4f(-g / ((d0 + mean) * 9.93), d0, 0.0);
}
`;

// --------------------------------------------------------------- particles
const K_STEP = K_MASK + K_LAMP + /* wgsl */ `
fn lifeOf(i: u32, gen: f32) -> f32 {
  return U.life * (0.65 + 0.35 * rnd(i, u32(gen), 9u));
}
fn fieldAt(c: vec2i) -> vec4f {
  if (!inGrid(c)) { return vec4f(INF, 0.0, max(U.nearPx, 2.0), 0.0); }
  return fieldRaw(c);
}
// Closed to a particle: an obstacle, or outside the viewport. The viewport
// edge is a wall, otherwise the stream leaks away along the side.
fn solid(p: vec2f) -> bool {
  let c: vec2i = vec2i(floor(p));
  if (!inGrid(c)) { return true; }
  return maskRaw(c).r > 0.5;
}

// Gradient of the cost to the target.
fn geoGradAt(c: vec2i) -> vec2f {
  let f0: f32 = fieldAt(c).x;
  if (f0 >= INF * 0.5) { return vec2f(0.0); }
  var l: f32 = fieldAt(c - vec2i(1, 0)).x;
  var r: f32 = fieldAt(c + vec2i(1, 0)).x;
  var d: f32 = fieldAt(c - vec2i(0, 1)).x;
  var u: f32 = fieldAt(c + vec2i(0, 1)).x;
  if (l >= INF * 0.5) { l = f0; }
  if (r >= INF * 0.5) { r = f0; }
  if (d >= INF * 0.5) { d = f0; }
  if (u >= INF * 0.5) { u = f0; }
  return vec2f(r - l, u - d) * 0.5;
}
fn geoGrad(p: vec2f) -> vec2f {
  let q: vec2f = p - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec2f = mix(geoGradAt(c), geoGradAt(c + vec2i(1, 0)), t.x);
  let b: vec2f = mix(geoGradAt(c + vec2i(0, 1)), geoGradAt(c + vec2i(1, 1)), t.x);
  return mix(a, b, t.y);
}

// Gradient of the depth inside an obstacle: points inward.
fn depthAt(c: vec2i) -> f32 { return min(fieldAt(c).y, 64.0); }
fn depthGradAt(c: vec2i) -> vec2f {
  return vec2f(depthAt(c + vec2i(1, 0)) - depthAt(c - vec2i(1, 0)),
               depthAt(c + vec2i(0, 1)) - depthAt(c - vec2i(0, 1))) * 0.5;
}
fn depthGrad(p: vec2f) -> vec2f {
  let q: vec2f = p - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec2f = mix(depthGradAt(c), depthGradAt(c + vec2i(1, 0)), t.x);
  let b: vec2f = mix(depthGradAt(c + vec2i(0, 1)), depthGradAt(c + vec2i(1, 1)), t.x);
  return mix(a, b, t.y);
}
` + bilinear('press') + /* wgsl */ `

// Birth at a source. With delay > 0 the particle first sleeps for a random
// time, so a group that vanished together does not come back as one pop.
fn spawn(i: u32, gen: f32, delay: f32) -> Particle {
  var q: Particle;
  let s: u32 = u32(gen);
  let ns: i32 = i32(U.sourceCount);
  let r1: f32 = rnd(i, s, 1u);
  let r2: f32 = rnd(i, s, 2u);
  let r3: f32 = rnd(i, s, 3u);
  if (ns > 0) {
    let k: i32 = min(i32(r1 * f32(ns)), ns - 1);
    let R: vec4f = sourceRect(k);
    q.pos = mix(R.xy, R.zw, vec2f(r2, r3));
  } else {
    q.pos = vec2f(r2 * U.grid.x, select(0.5, U.grid.y - 0.5, r3 > 0.5));
  }
  q.vel = (vec2f(rnd(i, s, 4u), rnd(i, s, 5u)) - 0.5) * 8.0 + vec2f(0.0, 6.0);
  q.age = -delay * (0.05 + rnd(i, s, 6u)) * 2.5;
  q.gen = gen;
  q.light = 0.0;
  q.vis = 1.0;
  return q;
}

// What the visitor adds: the cursor pushes particles aside and drags them
// along, and a trigger sends out a ring that pushes them outward.
fn visitor(p: vec2f) -> vec2f {
  var v: vec2f = vec2f(0.0);
  if (U.pointerOn > 0.5) {
    let away: vec2f = p - U.pointer;
    let r: f32 = max(U.cursorPx, 1.0);
    let fall: f32 = exp(-dot(away, away) / (r * r));
    v = (away / max(length(away), 0.001) * U.cursorPush + U.pointerVel * U.cursorDrag) * fall;
  }
  for (var k: i32 = 0; k < PULSES; k++) {
    let a: f32 = pulseAge(k);
    if (a < 0.0 || a > 1.2) { continue; }
    let R: vec4f = pulseRect(k);
    let away: vec2f = p - (R.xy + R.zw) * 0.5;
    let d: f32 = length(away);
    let ring: f32 = length(R.zw - R.xy) * 0.5 + a * U.pulseSpeed;
    let x: f32 = (d - ring) / max(U.pulsePx, 1.0);
    v = v + away / max(d, 0.001) * U.pulsePush * exp(-x * x) * (1.0 - a / 1.2);
  }
  return v;
}

fn stepParticle(i: u32, q0: Particle) -> Particle {
  var q: Particle = q0;
  let dt: f32 = U.dt;
  q.pos = q.pos + U.shift;
  let asleep: bool = q.age < 0.0;
  q.age = q.age + dt;
  if (q.age < 0.0) { return q; }
  if (asleep || q.gen < 0.5) { q = spawn(i, max(q.gen, 1.0), 0.0); }

  let cellI: vec2i = vec2i(floor(q.pos));
  let here: vec4f = maskAt(cellI);
  if (q.age >= lifeOf(i, q.gen) || here.g > 0.5) { return spawn(i, q.gen + 1.0, 0.0); }
  // Left the viewport (scrolling, smaller window): reborn later.
  if (!inGrid(cellI)) { return spawn(i, q.gen + 1.0, 1.0); }

  var visWant: f32 = 1.0;
  if (here.r > 0.5) {
    // Ended up inside an obstacle (the layout jumped): move out, no rebirth.
    visWant = 0.0;
    let e: vec2f = depthGrad(q.pos);
    let el: f32 = length(e);
    let vl: f32 = length(q.vel);
    var dir: vec2f = vec2f(0.0, 1.0);
    if (el > 0.02) { dir = -e / el; }
    else if (vl > 0.001) { dir = q.vel / vl; }
    // Out quickly, but without keeping that speed: outside, the particle
    // carries on at normal speed.
    q.vel = dir * U.speed;
    q.pos = q.pos + dir * U.escape * dt;
  } else {
    let f: vec4f = fieldAt(cellI);
    let prox: f32 = 1.0 - clamp(f.z / max(U.nearPx, 2.0), 0.0, 1.0);
    let gr: vec2f = geoGrad(q.pos);
    let gl: f32 = length(gr);
    var dir: vec2f = vec2f(0.0);
    if (gl > 0.0001) { dir = -gr / gl; }
    let cn: vec2f = curl(q.pos * 0.045, U.time * 0.12);
    var push: vec2f = pressAt(q.pos).xy * U.press;
    let pl: f32 = length(push);
    let pmax: f32 = U.speed * 0.9;
    if (pl > pmax) { push = push * (pmax / pl); }
    let wild: f32 = U.turb * (1.0 + U.edgeTurb * prox) * (1.0 + U.audioTurb * U.level);
    let want: vec2f = dir * U.speed + cn * wild + push + visitor(q.pos);
    q.vel = q.vel + (want - q.vel) * min(1.0, U.steer * dt);
    var np: vec2f = q.pos + q.vel * dt;
    if (solid(np)) {
      let nx: vec2f = vec2f(np.x, q.pos.y);
      let ny: vec2f = vec2f(q.pos.x, np.y);
      if (!solid(nx)) { np = nx; q.vel.y = q.vel.y * -0.3; }
      else if (!solid(ny)) { np = ny; q.vel.x = q.vel.x * -0.3; }
      else { np = q.pos; q.vel = q.vel * -0.3; }
    }
    q.pos = np;
  }
  q.vis = q.vis + (visWant - q.vis) * min(1.0, 10.0 * dt);
  q.light = lampLight(q.pos, i32(U.shadow));
  return q;
}
`;

// -------------------------------------------------------------------- draw
// Density: each particle counts in the four cells around it, weighted by
// distance. With whole cells (each particle in exactly one cell) the density
// jumps whenever a particle crosses a cell edge, which gives a lattice.
const K_DENS = /* wgsl */ `
fn densVert(i: u32, q: Particle, corner: vec2f) -> vec4f {
  return vec4f((q.pos + corner) / U.cells, select(0.0, 1.0, q.gen > 0.5 && q.age >= 0.0), 0.0);
}
fn densColor(i: u32, q: Particle) -> vec4f { return vec4f(1.0); }
fn densFrag(uv: vec2f, col: vec4f) -> vec4f {
  return vec4f(max(1.0 - abs(uv.x), 0.0) * max(1.0 - abs(uv.y), 0.0), 0.0, 0.0, 1.0);
}
`;

const K_DRAW = /* wgsl */ `
fn lifeOf(i: u32, gen: f32) -> f32 {
  return U.life * (0.65 + 0.35 * rnd(i, u32(gen), 9u));
}
fn fadeOf(i: u32, q: Particle) -> f32 {
  if (q.gen < 0.5 || q.age < 0.0) { return 0.0; }
  let life: f32 = lifeOf(i, q.gen);
  return smoothstep(0.0, 0.35, q.age) * (1.0 - smoothstep(life * 0.75, life, q.age)) * q.vis;
}
fn drawVert(i: u32, q: Particle, corner: vec2f) -> vec4f {
  let size: vec2f = corner * U.pointSize * U.pxScale / U.render;
  return vec4f(q.pos * U.cell / U.view + size, select(0.0, 1.0, fadeOf(i, q) > 0.0), 0.0);
}
fn drawColor(i: u32, q: Particle) -> vec4f {
  let sp: f32 = clamp(length(q.vel) / max(U.speed, 0.001), 0.0, 1.6);
  let base: vec3f = U.color + U.colorFast * sp;
  let lit: vec3f = U.glow * q.light * 2.6 * (1.0 + U.audioGlow * U.bass);
  // Fewer particles in use (a slow device): each one brighter.
  return vec4f((base + lit) * fadeOf(i, q) * U.intensity * U.total / max(U.count, 1.0), 1.0);
}
fn drawFrag(uv: vec2f, col: vec4f) -> vec4f {
  let f: f32 = max(1.0 - dot(uv, uv), 0.0);
  return vec4f(col.rgb * f * f, 1.0);
}
`;

// ------------------------------------------------------------------- image
// sum = all particles at this pixel (HDR). On a dark page the result is
// added to the page as light; on a light page it covers it as ink.
const K_IMAGE = K_MASK + /* wgsl */ `
fn compose(px: vec2f, sum: vec4f) -> vec4f {
  let gpos: vec2f = px / U.render * U.view / U.cell;
  let x: f32 = length(gpos - U.lampPos) / max(U.lampRadius * 1.3, 1.0);
  let halo: vec3f = U.glow * U.halo * U.lampOn * (1.0 - U.ink) / (1.0 + x * x);
  // As light, every colour channel saturates by itself and a dense stream
  // turns white. As ink it keeps its hue and only gets more opaque.
  let peak: f32 = max(sum.r, max(sum.g, sum.b));
  var a: f32 = (1.0 - exp(-peak * 1.4)) * U.ink;
  var col: vec3f = mix(1.0 - exp(-sum.rgb * 1.4) + halo, sum.rgb / max(peak, 0.0001) * a, U.ink);
  if (U.showMask > 0.5) {
    let m: vec4f = maskAt(vec2i(floor(gpos)));
    col = col + vec3f(m.r, m.g, m.b) * 0.5;
    a = max(a, max(m.r, max(m.g, m.b)) * 0.5);
  }
  // One step of noise against banding in a dark gradient.
  let dither: f32 = rnd(u32(px.x), u32(px.y), 3u) - 0.5;
  return vec4f(max(col + dither / 255.0, vec3f(0.0)), a);
}
`;

export const flow = {
  name: 'flow',
  quality, look, lookOnLight, px, ui,
  particles: true,
  settle: 540, // steps before a still image
  grids: {
    field: { prec: 'f32', init: (o) => [1e9, 0, Math.max(2, o.nearPx / o.cell), 0] },
    dens: 'f16',
    press: 'f16',
  },
  passes: {
    relax: { kind: 'cells', to: 'field', fn: 'relaxCell', reads: ['mask', 'field'], code: K_RELAX },
    dens: { kind: 'splat', to: 'dens', vert: 'densVert', color: 'densColor', frag: 'densFrag', code: K_DENS },
    press: { kind: 'cells', to: 'press', fn: 'pressCell', reads: ['mask', 'dens'], code: K_PRESS },
    step: { kind: 'particles', fn: 'stepParticle', reads: ['mask', 'field', 'press'], code: K_STEP },
    draw: { kind: 'splat', to: 'image', vert: 'drawVert', color: 'drawColor', frag: 'drawFrag', code: K_DRAW },
    image: { kind: 'image', fn: 'compose', reads: ['mask'], code: K_IMAGE },
  },
  // What runs in one frame, in order. steps = simulation steps this frame.
  plan({ steps, present, o }) {
    const run = [];
    if (steps > 0) run.push({ pass: 'dens' }, { pass: 'press' });
    run.push({ pass: 'relax', repeat: o.iters });
    for (let s = 0; s < steps; s++) run.push({ pass: 'step', slot: s });
    if (present) run.push({ pass: 'draw' }, { pass: 'image' });
    return run;
  },
};
