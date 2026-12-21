// bbops live — feature "smoke": a fluid on the grid, lit by the lamp.
//
//   source    blows smoke
//   obstacle  a wall: the smoke flows around it
//   target    draws the smoke in and swallows it
//   light     lights the smoke; obstacles and the smoke itself cast a shadow
//   trigger   a puff
//   cursor    stirs
//   sound     more smoke with the bass
//
// Grids
//   fluid   x = velocity through the left face of the cell, y = through the
//           top face (cells per second); z = density, w = heat, both in the
//           middle. Velocities on the faces instead of in the middle (a
//           staggered grid) keep neighbouring cells from drifting apart
//           into a checkerboard.
//   pres    x = pressure, y = divergence of the velocity
//   lit     x = light from the lamp that reaches this cell
//
// One step: move everything along the velocity and add what is new (advect),
// measure how much the velocity piles up (diverge), solve the pressure that
// undoes it (pressure, a few Jacobi iterations that carry on from the last
// step), subtract it (project). Sources and targets ask for a pile-up on
// purpose: that is what makes a source blow and a target draw, around
// obstacles, without a separate field.

import { K_MASK, bilinear } from '../core/dialect.js';

const quality = {
  low:   { cell: 6, iters: 16, scale: 0.5,  maxDpr: 2, shadow: 32 },
  high:  { cell: 4, iters: 30, scale: 0.75, maxDpr: 2, shadow: 64 },
  ultra: { cell: 2, iters: 60, scale: 1,    maxDpr: 2, shadow: 128 },
};
const look = {
  emit: 2.2, life: 7, cool: 2.5, drag: 0.15,
  rise: 150, turb: 260, blow: 1.2, pull: 2.5, absorb: 5,
  opacity: 1.1, shade: 0.9, ambient: 0.32, lightGain: 2.4,
  cursorPx: 70, cursorDrag: 0.6,
  puff: 14, puffPush: 500,
  audioEmit: 3.0,
  color: [0.62, 0.68, 0.82],    // smoke in the ambient light
  colorHot: [1.0, 0.72, 0.45],  // fresh smoke
  glow: [1.0, 0.62, 0.3],       // the light of the lamp
};
const lookOnLight = {
  ambient: 1.0, lightGain: 0.25, opacity: 0.8,
  color: [0.16, 0.17, 0.2], colorHot: [0.32, 0.2, 0.14],
};
const px = ['rise', 'turb', 'cursorPx', 'puffPush'];

// For the studio: the parameters you reach for, in groups, each with a range
// for its slider and a line of help. Anything not listed lands under "More".
const ui = {
  Motion: {
    emit: [0, 8, 'how much smoke a source gives'],
    life: [1, 30, 'seconds before smoke has faded'],
    rise: [-400, 600, 'how hard hot smoke rises; negative makes it sink like fog'],
    turb: [0, 800, 'how much it curls'],
    blow: [0, 5, 'how hard a source blows'],
    pull: [0, 8, 'how hard a target draws'],
  },
  Look: {
    opacity: [0, 3, 'how thick it looks'],
    color: 'smoke in the ambient light',
    colorHot: 'fresh smoke',
    glow: 'the light of the lamp',
  },
  Visitor: {
    cursorPx: [0, 300, 'reach of the cursor'],
    cursorDrag: [0, 2, 'how much the cursor stirs'],
    puff: [0, 40, 'how much smoke a trigger gives'],
  },
};

const K_WALLS = /* wgsl */ `
fn wall(c: vec2i) -> bool { return inGrid(c) && maskRaw(c).r > 0.5; }
`;

// The velocity at any place: x and y live on different faces of a cell, so
// each is read half a cell to the side.
const K_VEL = bilinear('fluid') + /* wgsl */ `
fn velAt(p: vec2f) -> vec2f {
  return vec2f(fluidAt(p + vec2f(0.5, 0.0)).x, fluidAt(p + vec2f(0.0, 0.5)).y);
}
`;

const K_ADVECT = K_WALLS + K_VEL + /* wgsl */ `
fn advect(c: vec2i) -> vec4f {
  let m: vec4f = maskRaw(c);
  let p: vec2f = vec2f(c) + 0.5;
  let dt: f32 = U.dt;
  // Each value is carried along from where it came from: the smoke from the
  // middle of the cell, the two velocities each from their own face.
  let f: vec4f = fluidAt(p - U.shift - velAt(p) * dt);
  let px: vec2f = p - vec2f(0.5, 0.0);
  let py: vec2f = p - vec2f(0.0, 0.5);
  var v: vec2f = vec2f(velAt(px - U.shift - velAt(px) * dt).x,
                       velAt(py - U.shift - velAt(py) * dt).y) * exp(-dt * U.drag);
  var d: f32 = max(f.z, 0.0) * exp(-dt / U.life);
  var heat: f32 = f.w * exp(-dt / U.cool);

  // Sources: uneven in place and time, so the smoke comes in wisps.
  if (m.b > 0.5) {
    let n: f32 = vnoise(vec3f((p + U.scroll) * 0.11, U.time * 0.9));
    d = d + U.emit * (0.25 + 1.5 * n * n) * (1.0 + U.audioEmit * U.bass) * dt;
    heat = mix(heat, 1.0, min(1.0, 8.0 * dt));
  }
  // Triggers: a puff that bursts outward.
  for (var k: i32 = 0; k < PULSES; k++) {
    let a: f32 = pulseAge(k);
    if (a < 0.0 || a > 0.3) { continue; }
    let R: vec4f = pulseRect(k);
    if (!inRect(p, R + vec4f(-2.0, -2.0, 2.0, 2.0))) { continue; }
    let away: vec2f = p - (R.xy + R.zw) * 0.5;
    d = d + U.puff * dt;
    heat = 1.0;
    v = v + away / max(length(away), 0.5) * U.puffPush * dt;
  }

  let thick: f32 = clamp(d * 2.0, 0.0, 1.0);
  // Hot smoke rises (y points down the page), and curls as it goes.
  v.y = v.y - U.rise * heat * thick * dt;
  v = v + curl((p + U.scroll) * 0.06, U.time * 0.25) * U.turb * thick * dt;
  // The cursor drags the smoke along.
  if (U.pointerOn > 0.5) {
    let away: vec2f = p - U.pointer;
    let r: f32 = max(U.cursorPx, 1.0);
    v = v + U.pointerVel * U.cursorDrag * exp(-dot(away, away) / (r * r)) * min(1.0, 10.0 * dt);
  }

  v = clamp(v, vec2f(-150.0), vec2f(150.0));
  // Nothing flows through the face of a wall.
  if (m.r > 0.5) { v = vec2f(0.0); d = d * exp(-dt * 6.0); }
  if (wall(c - vec2i(1, 0))) { v.x = 0.0; }
  if (wall(c - vec2i(0, 1))) { v.y = 0.0; }
  if (m.g > 0.5) { d = d * exp(-dt * U.absorb); }
  return vec4f(v, d, heat);
}
`;

// What flows out of a cell minus what flows in, over its four faces. Past
// the edge of the viewport the velocity simply continues (the smoke can leave).
const K_DIVERGE = K_WALLS + /* wgsl */ `
fn diverge(c: vec2i) -> vec4f {
  if (wall(c)) { return vec4f(0.0); }
  let m: vec4f = maskRaw(c);
  let own: vec4f = fluidRaw(c);
  var r: f32 = own.x;
  var d: f32 = own.y;
  if (inGrid(c + vec2i(1, 0))) { r = fluidRaw(c + vec2i(1, 0)).x; }
  if (inGrid(c + vec2i(0, 1))) { d = fluidRaw(c + vec2i(0, 1)).y; }
  // A source asks for outflow, a target for inflow.
  let div: f32 = r - own.x + d - own.y - U.blow * m.b + U.pull * m.g;
  return vec4f(presRaw(c).x, div, 0.0, 0.0);
}
`;

// Pressure of a neighbour: a wall has the pressure of this cell (nothing
// flows through), outside the viewport it is 0 (open).
const K_PRES_AT = /* wgsl */ `
fn presAt(c: vec2i, own: f32) -> f32 {
  if (!inGrid(c)) { return 0.0; }
  if (maskRaw(c).r > 0.5) { return own; }
  return presRaw(c).x;
}
`;
const K_PRESSURE = K_WALLS + K_PRES_AT + /* wgsl */ `
fn pressure(c: vec2i) -> vec4f {
  let o: vec4f = presRaw(c);
  if (wall(c)) { return vec4f(0.0, o.y, 0.0, 0.0); }
  let s: f32 = presAt(c - vec2i(1, 0), o.x) + presAt(c + vec2i(1, 0), o.x) +
               presAt(c - vec2i(0, 1), o.x) + presAt(c + vec2i(0, 1), o.x);
  return vec4f((s - o.y) * 0.25, o.y, 0.0, 0.0);
}
`;

// Each face loses the pressure difference across it. After this, exactly as
// much flows into every cell as out of it.
const K_PROJECT = K_WALLS + K_PRES_AT + /* wgsl */ `
fn project(c: vec2i) -> vec4f {
  let f: vec4f = fluidRaw(c);
  if (wall(c)) { return vec4f(0.0, 0.0, f.z, f.w); }
  let o: f32 = presRaw(c).x;
  var v: vec2f = f.xy - vec2f(o - presAt(c - vec2i(1, 0), o), o - presAt(c - vec2i(0, 1), o));
  if (wall(c - vec2i(1, 0))) { v.x = 0.0; }
  if (wall(c - vec2i(0, 1))) { v.y = 0.0; }
  return vec4f(v, f.z, f.w);
}
`;

// Light per cell: walk towards the lamp. Obstacles block the light, smoke on
// the way dims it. That second shadow is what makes the smoke look thick.
const K_LIGHT = K_MASK + bilinear('fluid') + /* wgsl */ `
fn lightCell(c: vec2i) -> vec4f {
  if (U.lampOn < 0.5) { return vec4f(0.0); }
  let p: vec2f = vec2f(c) + 0.5;
  let d: vec2f = U.lampPos - p;
  let len: f32 = length(d);
  let steps: i32 = clamp(i32(len * 0.5) + 1, 4, max(i32(U.shadow), 4));
  let ds: f32 = len / f32(steps);
  var depth: f32 = 0.0;
  for (var k: i32 = 1; k < steps; k++) {
    let s: vec2f = p + d * (f32(k) / f32(steps));
    if (inRect(s, U.lampRect)) { break; }
    depth = depth + (maskAt(vec2i(floor(s))).r + max(fluidAt(s).z, 0.0) * U.shade) * ds;
  }
  let x: f32 = len / max(U.lampRadius, 1.0);
  // Depth is counted in cells; times the cell size it is the same shadow at every quality.
  return vec4f(exp(-depth * 0.027 * U.cell) / (1.0 + x * x), 0.0, 0.0, 0.0);
}
`;

const K_IMAGE = K_MASK + bilinear('fluid') + bilinear('lit') + /* wgsl */ `
fn compose(px: vec2f, sum: vec4f) -> vec4f {
  let gpos: vec2f = px / U.render * U.view / U.cell;
  let f: vec4f = fluidAt(gpos);
  let a: f32 = 1.0 - exp(-max(f.z, 0.0) * U.opacity);
  let body: vec3f = mix(U.color, U.colorHot, clamp(f.w, 0.0, 1.0) * 0.6);
  var col: vec3f = (body * U.ambient + U.glow * litAt(gpos).x * U.lightGain) * a;
  var alpha: f32 = a;
  if (U.showMask > 0.5) {
    let m: vec4f = maskAt(vec2i(floor(gpos)));
    col = col + vec3f(m.r, m.g, m.b) * 0.5;
    alpha = max(alpha, max(m.r, max(m.g, m.b)) * 0.5);
  }
  let dither: f32 = rnd(u32(px.x), u32(px.y), 3u) - 0.5;
  col = max(col + dither / 255.0, vec3f(0.0));
  // Smoke covers what is behind it; where it glows brighter than it is
  // thick, the rest is added as light.
  return vec4f(col, alpha);
}
`;

export const smoke = {
  name: 'smoke',
  quality, look, lookOnLight, px, ui,
  particles: false,
  settle: 420,
  state: 'fluid', // the grid that the determinism check reads
  grids: { fluid: 'f32', pres: 'f32', lit: 'f16' },
  passes: {
    advect: { kind: 'cells', to: 'fluid', fn: 'advect', reads: ['mask', 'fluid'], code: K_ADVECT },
    diverge: { kind: 'cells', to: 'pres', fn: 'diverge', reads: ['mask', 'fluid', 'pres'], code: K_DIVERGE },
    pressure: { kind: 'cells', to: 'pres', fn: 'pressure', reads: ['mask', 'pres'], code: K_PRESSURE },
    project: { kind: 'cells', to: 'fluid', fn: 'project', reads: ['mask', 'fluid', 'pres'], code: K_PROJECT },
    light: { kind: 'cells', to: 'lit', fn: 'lightCell', reads: ['mask', 'fluid'], code: K_LIGHT },
    image: { kind: 'image', fn: 'compose', reads: ['mask', 'fluid', 'lit'], code: K_IMAGE },
  },
  plan({ steps, present, o }) {
    const run = [];
    for (let s = 0; s < steps; s++) {
      run.push({ pass: 'advect', slot: s }, { pass: 'diverge', slot: s },
        { pass: 'pressure', slot: s, repeat: o.iters }, { pass: 'project', slot: s });
    }
    if (present) run.push({ pass: 'light' }, { pass: 'image' });
    return run;
  },
};
