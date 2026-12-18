// bbops live — the kernel dialect, the shared parameters and the shared library.
//
// Kernels are written once, in WGSL. WebGPU uses them as they are. For WebGL2,
// toGLSL() turns the same text into GLSL ES 3.00. That works because kernels
// keep to a small dialect:
//
//   - every let/var/const has an explicit type         let x: f32 = 1.0;
//   - floats always have a point                         2.0, not 2
//   - no comparisons on vectors
//   - parameters are never overwritten (copy to a var first)
//   - functions are defined before they are used
//   - no names that GLSL or WGSL reserve (out, step, target, filter, sample,
//     mod, self, input, active, from, of, new, set, get, type, use …)
//
// A kernel never touches a buffer or a texture itself. For every grid it
// reads, the backend supplies <name>Raw(c: vec2i) -> vec4f. Everything above
// that is shared.
//
// Parameters are read by name: U.speed, U.lampPos. Before compiling, each
// U.<name> is replaced by its place in one array of vec4s, P. The first 20
// vec4s are the same for every feature (COMMON below); a feature's own
// numbers follow from P[20].
//
// Grid space: one cell = `cell` CSS pixels of the viewport, (0, 0) top left.
// Lengths and speeds reach a kernel in cells, times in seconds.

export const DT = 1 / 60;
export const P_COUNT = 32;       // vec4s in P
export const FEATURE_BASE = 20;  // first vec4 of the feature's own numbers
export const MAX_SOURCES = 4;
export const MAX_PULSES = 2;

export const COMMON = {
  grid: 'P[0].xy',        // grid size in cells
  cell: 'P[0].z',         // CSS px per cell
  dt: 'P[0].w',           // seconds per step; 0 = only shift (scrolling)
  frame: 'P[1].x',        // step number
  time: 'P[1].y',         // seconds of simulation
  count: 'P[1].z',        // particles in use
  total: 'P[1].w',        // particles allocated
  view: 'P[2].xy',        // viewport in CSS px
  render: 'P[2].zw',      // image in device pixels
  shift: 'P[3].xy',       // how far the page moved since the last step (scrolling)
  pxScale: 'P[3].z',      // image pixels per CSS px
  showMask: 'P[3].w',
  lampPos: 'P[4].xy',
  lampRadius: 'P[4].z',
  lampOn: 'P[4].w',
  lampRect: 'P[5]',
  pointer: 'P[6].xy',     // the cursor
  pointerVel: 'P[6].zw',  // cells per second
  pointerOn: 'P[7].x',    // 1 while the cursor is over the page
  pointerDown: 'P[7].y',
  scrollVel: 'P[7].z',    // cells per second
  sourceCount: 'P[7].w',
  level: 'P[8].x',        // sound, all 0..1 and 0 without sound
  bass: 'P[8].y',
  mid: 'P[8].z',
  high: 'P[8].w',
  // P[9..12]   source rects (x0, y0, x1, y1)
  // P[13..14]  pulse rects
  // P[15..16]  pulses: (time it fired, on, 0, 0)
  scroll: 'P[17].xy',     // scroll position: anchors noise to the document
  ink: 'P[17].z',         // 0 = draw as light (dark page), 1 = as ink (light page)
};

// Numbers in `px` are given in CSS px (or px per second) and reach the kernel
// in cells. Quality keys that only the script needs are left out of P.
const NOT_UNIFORM = new Set(['particles', 'cell', 'iters', 'scale', 'maxDpr']);

export function layout(opt, px = []) {
  const names = { ...COMMON };
  const scalars = [], vectors = [];
  for (const [k, v] of Object.entries(opt)) {
    if (NOT_UNIFORM.has(k)) continue;
    if (typeof v === 'number') scalars.push(k);
    else if (Array.isArray(v)) vectors.push(k);
  }
  let slot = FEATURE_BASE * 4;
  const at = {};
  for (const k of scalars) { at[k] = slot; names[k] = `P[${slot >> 2}].${'xyzw'[slot & 3]}`; slot++; }
  slot = Math.ceil(slot / 4) * 4;
  for (const k of vectors) { at[k] = slot; names[k] = `P[${slot >> 2}].xyz`; slot += 4; }
  if (slot > P_COUNT * 4) throw new Error('bbops live: too many feature parameters');
  const inCells = new Set(px);
  return {
    names,
    pack(U, o, cell) {
      for (const k of scalars) U[at[k]] = inCells.has(k) ? o[k] / cell : o[k];
      for (const k of vectors) U.set(o[k], at[k]);
    },
  };
}

export function resolve(src, names) {
  return src.replace(/\bU\.(\w+)\b/g, (_, n) => {
    if (!names[n]) throw new Error('bbops live: unknown parameter U.' + n);
    return names[n];
  });
}

// s: everything the script knows this step (see mount() in index.js).
export function packCommon(U, s) {
  U.fill(0);
  const c = s.cell;
  U.set([s.gridW, s.gridH, c, s.dt], 0);
  U.set([s.frame, s.frame * DT, s.activeN, s.totalN], 4);
  U.set([s.viewW, s.viewH, s.rw, s.rh], 8);
  U.set([s.shiftX / c, s.shiftY / c, s.rw / s.viewW, s.debugMask ? 1 : 0], 12);
  if (s.lamp) { U.set([s.lamp.x, s.lamp.y, s.lamp.r, 1], 16); U.set(s.lamp.rect, 20); }
  const p = s.pointer;
  U.set([p.x / c, p.y / c, p.vx / c, p.vy / c], 24);
  const src = s.sources.slice(0, MAX_SOURCES);
  U.set([p.on ? 1 : 0, p.down ? 1 : 0, s.scrollVel / c, src.length], 28);
  U.set(s.audio, 32);
  src.forEach((r, k) => U.set(r, 36 + k * 4));
  s.pulses.forEach((q, k) => {
    if (!q.rect) return;
    U.set(q.rect, 52 + k * 4);
    U.set([q.frame * DT, 1, 0, 0], 60 + k * 4);
  });
  U.set([s.scrollX / c, s.scrollY / c, s.ink, 0], 68);
  return U;
}

// ------------------------------------------------------------ shared library
export const K_COMMON = /* wgsl */ `
const INF: f32 = 1e9;
const PULSES: i32 = ${MAX_PULSES};
struct Particle { pos: vec2f, vel: vec2f, age: f32, gen: f32, light: f32, vis: f32 };

fn pcg(v: u32) -> u32 {
  let s: u32 = v * 747796405u + 2891336453u;
  let w: u32 = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rnd(a: u32, b: u32, c: u32) -> f32 {
  return f32(pcg(a ^ pcg(b ^ pcg(c))) >> 8u) / 16777216.0;
}
fn grid() -> vec2i { return vec2i(U.grid); }
fn inGrid(c: vec2i) -> bool {
  let g: vec2i = grid();
  return c.x >= 0 && c.y >= 0 && c.x < g.x && c.y < g.y;
}
fn inRect(p: vec2f, r: vec4f) -> bool {
  return p.x >= r.x && p.y >= r.y && p.x <= r.z && p.y <= r.w;
}
fn sourceRect(k: i32) -> vec4f { return P[9 + k]; }
fn pulseRect(k: i32) -> vec4f { return P[13 + k]; }
// Seconds since pulse k fired. Negative: that pulse has not fired.
fn pulseAge(k: i32) -> f32 {
  if (P[15 + k].y < 0.5) { return -1.0; }
  return max(U.time - P[15 + k].x, 0.0);
}

fn vnoise(p: vec3f) -> f32 {
  let i: vec3i = vec3i(floor(p));
  let f: vec3f = fract(p);
  let u: vec3f = f * f * (3.0 - 2.0 * f);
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
fn curl(p: vec2f, t: f32) -> vec2f {
  let e: f32 = 0.1;
  let nx1: f32 = vnoise(vec3f(p + vec2f(e, 0.0), t));
  let nx0: f32 = vnoise(vec3f(p - vec2f(e, 0.0), t));
  let ny1: f32 = vnoise(vec3f(p + vec2f(0.0, e), t));
  let ny0: f32 = vnoise(vec3f(p - vec2f(0.0, e), t));
  return vec2f(ny1 - ny0, -(nx1 - nx0)) / (2.0 * e);
}
`;

// Needs the mask among the reads of the pass.
export const K_MASK = /* wgsl */ `
fn maskAt(c: vec2i) -> vec4f {
  if (!inGrid(c)) { return vec4f(0.0); }
  return maskRaw(c);
}
`;

// Light from the lamp at grid position p: falls off with distance, and
// obstacles between p and the lamp cast a shadow. Needs K_MASK.
// The walk to the lamp takes a sample every two cells, up to n samples; a
// longer way is walked in n larger steps. What counts is how many cells of
// obstacle lie on the way, so the shadow does not depend on the step.
export const K_LAMP = /* wgsl */ `
fn lampLight(p: vec2f, n: i32) -> f32 {
  if (U.lampOn < 0.5) { return 0.0; }
  let d: vec2f = U.lampPos - p;
  let len: f32 = length(d);
  let steps: i32 = clamp(i32(len * 0.5) + 1, 4, max(n, 4));
  let ds: f32 = len / f32(steps);
  var depth: f32 = 0.0;
  for (var k: i32 = 1; k < steps; k++) {
    let s: vec2f = p + d * (f32(k) / f32(steps));
    if (inRect(s, U.lampRect)) { break; }
    depth = depth + maskAt(vec2i(floor(s))).r * ds;
  }
  let x: f32 = len / max(U.lampRadius, 1.0);
  // Depth is counted in cells; times the cell size it is the same shadow at every quality.
  return exp(-depth * 0.027 * U.cell) / (1.0 + x * x);
}
`;

// <name>At(p): the grid read between cells. Outside the grid it is `outside`.
export const bilinear = (name, outside = 'vec4f(0.0)') => /* wgsl */ `
fn ${name}Cell(c: vec2i) -> vec4f {
  if (!inGrid(c)) { return ${outside}; }
  return ${name}Raw(c);
}
fn ${name}At(p: vec2f) -> vec4f {
  let q: vec2f = p - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(${name}Cell(c), ${name}Cell(c + vec2i(1, 0)), t.x);
  let b: vec4f = mix(${name}Cell(c + vec2i(0, 1)), ${name}Cell(c + vec2i(1, 1)), t.x);
  return mix(a, b, t.y);
}
`;

// ---------------------------------------------------- WGSL dialect → GLSL
const TYPES = {
  f32: 'float', i32: 'int', u32: 'uint',
  vec2f: 'vec2', vec3f: 'vec3', vec4f: 'vec4',
  vec2i: 'ivec2', vec3i: 'ivec3', vec4i: 'ivec4',
  vec2u: 'uvec2', vec3u: 'uvec3', vec4u: 'uvec4',
};
const ty = (t) => TYPES[t] || t;
const field = (s) => { const [n, t] = s.split(':').map((x) => x.trim()); return ty(t) + ' ' + n; };
const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export function toGLSL(src) {
  const out = src
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\bfn\s+(\w+)\s*\(([^)]*)\)\s*(?:->\s*(\w+)\s*)?\{/g,
      (_, name, params, ret) => `${ret ? ty(ret) : 'void'} ${name}(${list(params).map(field).join(', ')}) {`)
    .replace(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g,
      (_, name, body) => `struct ${name} { ${list(body).map((f) => field(f) + ';').join(' ')} }`)
    .replace(/\bconst\s+(\w+)\s*:\s*(\w+)\s*=/g, (_, n, t) => `const ${ty(t)} ${n} =`)
    .replace(/\b(?:let|var)\s+(\w+)\s*:\s*(\w+)\s*(=|;)/g, (_, n, t, e) => `${ty(t)} ${n}${e === '=' ? ' =' : ';'}`)
    .replace(/\b(?:f32|i32|u32|vec[234][fiu])\b/g, ty);
  const left = out.match(/\b(let|var|fn)\b[^\n]*/);
  if (left) throw new Error('bbops live: kernel outside the dialect: ' + left[0]);
  return out;
}

// GLSL has no select(); WGSL's is select(ifFalse, ifTrue, condition).
export const GLSL_SELECT = `
float select(float a, float b, bool c) { return c ? b : a; }
vec2 select(vec2 a, vec2 b, bool c) { return c ? b : a; }
vec3 select(vec3 a, vec3 b, bool c) { return c ? b : a; }
vec4 select(vec4 a, vec4 b, bool c) { return c ? b : a; }
`;

// ------------------------------------------------------------------ program
// Turns a feature into what a backend runs: every kernel with its parameters
// resolved, plus the list of grids.
//
//   pass kinds
//   cells      fn(c: vec2i) -> vec4f               one value per cell of `to`
//   particles  fn(i: u32, q: Particle) -> Particle one step of every particle
//   splat      vert(i, q, corner) -> vec4f         each particle as a small
//              color(i, q) -> vec4f                square, summed into grid `to`
//              frag(uv, color) -> vec4f            or into the image ('image')
//   image      fn(px: vec2f, sum: vec4f) -> vec4f  one pixel on screen,
//                                                  premultiplied alpha
export function compile(feature, opt) {
  const lay = layout(opt, feature.px);
  const passes = {};
  const twin = new Set();   // grids that a pass both reads and writes
  let hasSum = false;
  for (const [name, p] of Object.entries(feature.passes)) {
    const reads = p.reads || [];
    passes[name] = { ...p, reads, code: resolve(p.code, lay.names) };
    if (p.kind === 'cells' && reads.includes(p.to)) twin.add(p.to);
    if (p.kind === 'splat' && p.to === 'image') hasSum = true;
  }
  const grids = {};
  for (const [name, g] of Object.entries(feature.grids)) {
    const spec = typeof g === 'string' ? { prec: g } : g;
    grids[name] = { prec: spec.prec, twin: twin.has(name), init: spec.init ? spec.init(opt) : null };
  }
  return {
    N: feature.particles ? Math.round(opt.particles) : 0,
    common: resolve(K_COMMON, lay.names),
    passes, grids, hasSum, lay,
  };
}
