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
//   - atan2(y, x) for an angle (GLSL calls it atan)
//   - no names that GLSL or WGSL reserve (out, step, target, filter, sample,
//     mod, self, input, active, from, of, new, set, get, type, use …)
//
// A kernel never touches a buffer or a texture itself. For every grid it
// reads, the backend supplies <name>Raw(c: vec2i) -> vec4f. Everything above
// that is shared.
//
// Parameters are read by name: U.speed, U.lampPos. Before compiling, each
// U.<name> is replaced by its place in one array of vec4s, P. The first 24
// vec4s are the same for every feature (COMMON below); a feature's own
// numbers follow from P[20].
//
// Grid space: one cell = `cell` CSS pixels of the viewport, (0, 0) top left.
// Lengths and speeds reach a kernel in cells, times in seconds.

// How many cells a grid "twice" as fine as the image has along a pixel: two, or one when a card may not draw that many. In a kernel FINER.
export const finer = (w, h) => (Math.max(w, h) > 4096 ? 1 : 2);
// The cells of a grid at a scale of the page's grid of w by h cells. pairs s: twice as fine as a grid at scale s, and exactly
// twice as wide and high as that one (its input at the corners of every cell of it: paired in graph/compile.js).
export const cellsOf = (g, w, h) => (g.pairs ? [2 * Math.ceil(w / g.pairs), 2 * Math.ceil(h / g.pairs)] : [Math.ceil(w / g.scale), Math.ceil(h / g.scale)]);
export const FINER = 'select(2.0, 1.0, max(U.render.x, U.render.y) > 4096.0)';

export const DT = 1 / 60;
export const P_COUNT = 512;      // vec4s in P (a multiple of 16: WebGPU steps through them in blocks of 256 bytes), so a graph has 1952 places for its sliders. WebGL2 holds them in a uniform block: every device has room for 1024 vec4s in one (16384 bytes), where plain uniforms stop at 224
export const FEATURE_BASE = 24;  // first vec4 of the feature's own numbers
export const MAX_SOURCES = 4;
export const MAX_PULSES = 2;

export const COMMON = {
  grid: 'P[0].xy',        // the canvas in cells, as large as it is: 426.67 when the last cell is cut off
  cells: 'ceil(P[0].xy)', // the whole cells that cover it: the size of the grids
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
  inspect: 'P[17].w',     // which wire the probe pass shows (graphs; see compile.js)
  // Events of the visitor, as the sim time they happened (-1e6: never), so a
  // node can say "seconds since" as U.time - U.pressAt. Keys: see KEYS in input.js.
  pressAt: 'P[18].x',     // the pointer went down
  releaseAt: 'P[18].y',   // ... and up
  wheel: 'P[18].z',       // how far the wheel turned in all, in screens
  page: 'P[18].w',        // how far the page is scrolled, 0..1
  keyAt0: 'P[19].x', keyAt1: 'P[19].y', keyAt2: 'P[19].z', keyAt3: 'P[19].w',
  keyAt4: 'P[20].x', keyAt5: 'P[20].y', keyAt6: 'P[20].z', keyAt7: 'P[20].w',
  keyAt8: 'P[21].x', keyAt9: 'P[21].y', keyAt10: 'P[21].z', keyAt11: 'P[21].w',
  keysHeld: 'P[22].x',    // a bit per key that is down
  keyCode: 'P[22].y',     // the last key pressed, as its character code
  fine: 'P[22].z',        // texels of the fine letters per CSS px (1, more in an offline render)
  penPressure: 'P[23].x', // how hard a pen presses, 0..1 (0.5 for a mouse)
  penTilt: 'P[23].yz',     // how far a pen leans, in degrees (x to the right, y towards the viewer)
  pressX: 'P[22].w',      // where the pointer went down last, in cells (-1e6 before the first press)
  pressY: 'P[23].w',
};

// Numbers in `px` are given in CSS px (or px per second) and reach the kernel
// in cells. Quality keys that only the script needs are left out of P.
const NOT_UNIFORM = new Set(['particles', 'cell', 'iters', 'scale', 'maxDpr']);

// Names in `late` (numbers a graph marks as added later) come after everything
// else, so the others stand where they stood without them. Names in `aside` are for the runtime alone (what a Comp node
// gives its instance): no kernel reads them, so they take no place.
export function layout(opt, px = [], late = [], aside = []) {
  const names = { ...COMMON };
  const scalars = [], vectors = [], after = new Set(late), out = new Set([...NOT_UNIFORM, ...aside]);
  let slot = FEATURE_BASE * 4;
  const at = {};
  for (const last of [false, true]) {
    const s0 = scalars.length, v0 = vectors.length;
    for (const [k, v] of Object.entries(opt)) {
      if (out.has(k) || after.has(k) !== last) continue;
      if (typeof v === 'number') scalars.push(k);
      else if (Array.isArray(v)) vectors.push(k);
    }
    for (const k of scalars.slice(s0)) { at[k] = slot; names[k] = `P[${slot >> 2}].${'xyzw'[slot & 3]}`; slot++; }
    slot = Math.ceil(slot / 4) * 4;
    for (const k of vectors.slice(v0)) { at[k] = slot; names[k] = `P[${slot >> 2}].xyz`; slot += 4; }
  }
  if (slot > P_COUNT * 4) { // (say whose they are: the nodes with the most sliders first, by the start of their names)
    const by = {};
    for (const k of [...scalars, ...vectors]) { const id = k.split('_')[0]; by[id] = (by[id] || 0) + (vectors.includes(k) ? 4 : 1); }
    const most = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => `${id} ${n}`).join(', ');
    throw new Error(`bbops live: too many feature parameters: ${slot} places of ${P_COUNT * 4} (the most: ${most})`);
  }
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
  U.set([s.viewW / c, s.viewH / c, c, s.dt], 0); // not rounded: a middle that jumps from cell to cell shakes the picture while the canvas changes size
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
  U.set([s.scrollX / c, s.scrollY / c, s.ink, s.inspect ?? 0], 68);
  const m = s.marks;
  if (m) {
    U.set([m.press, m.release, m.wheel, m.page], 72);
    U.set(m.keys, 76);
    U.set([m.held, m.code, 0, 0], 88);
  }
  U[90] = s.fine || 1;
  U.set([p.pressure ?? 0.5, p.tiltX || 0, p.tiltY || 0], 92);
  const pressed = m && Number.isFinite(m.pressX) && m.press > -1e5;
  U[91] = pressed ? m.pressX / c : -1e6; U[95] = pressed ? m.pressY / c : -1e6;
  return U;
}

// ------------------------------------------------------------ shared library
export const K_COMMON = /* wgsl */ `
const INF: f32 = 1e9;
const PULSES: i32 = ${MAX_PULSES};
struct Particle { pos: vec2f, vel: vec2f, age: f32, gen: f32, light: f32, vis: f32 };
// A point of a graph: four rows of four numbers, and two more rows that only cost
// something where a node reads them (see the pool in compile.js). Places and sizes in
// grid cells, z towards the viewer, colour times coverage. Its id is its row number.
// nrm is the way a point faces "outwards", home is where it was made or born;
// a, b, c and d are four numbers of its own, which a node can give a name.
// A splat (Splat In) is a point that is not round: spin turns it in space (a quaternion, x y z w) and axes are its
// three sizes, in parts of "size". axes 0 is a round point, as every point that is not a splat is.
// The colour of a splat also changes with the side it is seen from (Desktop and Render): cap says where that is kept
// (x: which Splat In, from 1, and 0 for every other point; y: its row there; z: how much of it counts) and frame how
// the splat has been turned since it was captured, so a Camera can look it up from the right side (nodes.js, splatTurn).
struct Point { pos: vec3f, age: f32, vel: vec3f, life: f32, col: vec4f, size: f32, turn: f32, a: f32, b: f32, nrm: vec3f, c: f32, home: vec3f, d: f32, spin: vec4f, axes: vec3f, frame: vec4f, cap: vec4f };
// What a point becomes on its way to the picture: pos.xy in parts of the
// target, pos.z 1 when it is drawn at all; and its colour.
struct Splat { pos: vec4f, col: vec4f, fw: f32 };
// A point from its first four rows: it faces the viewer and is at home where it stands.
fn mkPoint(pos: vec3f, age: f32, vel: vec3f, life: f32, col: vec4f, size: f32, turn: f32, a: f32, b: f32) -> Point {
  return Point(pos, age, vel, life, col, size, turn, a, b, vec3f(0.0, 0.0, 1.0), 0.0, pos, 0.0, vec4f(0.0, 0.0, 0.0, 1.0), vec3f(0.0), vec4f(0.0, 0.0, 0.0, 1.0), vec4f(0.0));
}

fn pcg(v: u32) -> u32 {
  let s: u32 = v * 747796405u + 2891336453u;
  let w: u32 = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rnd(a: u32, b: u32, c: u32) -> f32 {
  return f32(pcg(a ^ pcg(b ^ pcg(c))) >> 8u) / 16777216.0;
}
fn grid() -> vec2i { return vec2i(U.cells); }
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
  mat2x2f: 'mat2', mat3x3f: 'mat3', mat4x4f: 'mat4', // (matrices: what Shadertoy code and plain code bring, shadertoy.js)
  vec2u: 'uvec2', vec3u: 'uvec3', vec4u: 'uvec4',
};
const ty = (t) => TYPES[t] || t;
const field = (s) => { const [n, t] = s.split(':').map((x) => x.trim()); return ty(t) + ' ' + n; };
const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

// From how many rounds on a loop gets a count the compiler cannot know (see toGLSL).
const UNROLLED = +(globalThis.location && new URLSearchParams(globalThis.location.search).get('unrolled')) || 16;

export function toGLSL(src) {
  const ints = selectOfInts(src);
  if (ints.length) throw Object.assign(new Error('bbops live: kernel outside the dialect: ' + ints[0].message), { wrong: ints });
  const out = src
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\bvar<private>/g, 'var') // (one of its own for every pixel: a global of GLSL)
    .replace(/\bfn\s+(\w+)\s*\(([^)]*)\)\s*(?:->\s*(\w+)\s*)?\{/g,
      (_, name, params, ret) => `${ret ? ty(ret) : 'void'} ${name}(${list(params).map(field).join(', ')}) {`)
    .replace(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g,
      (_, name, body) => `struct ${name} { ${list(body).map((f) => field(f) + ';').join(' ')} }`)
    .replace(/\bconst\s+(\w+)\s*:\s*(\w+)\s*=/g, (_, n, t) => `const ${ty(t)} ${n} =`)
    .replace(/\b(?:let|var)\s+(\w+)\s*:\s*(\w+)\s*(=|;)/g, (_, n, t, e) => `${ty(t)} ${n}${e === '=' ? ' =' : ';'}`)
    .replace(/\b(?:f32|i32|u32|vec[234][fiu]|mat[234]x[234]f)\b/g, ty)
    .replace(/\batan2\(/g, 'atan(')
    .replace(/\bdpdx\(/g, 'dFdx(').replace(/\bdpdy\(/g, 'dFdy(')
    // A loop with its count as a number: the compiler under WebGL2 on Windows writes such a loop out, once for every
    // round, with all that is called in it, and a kernel of ten lines then builds for seconds (tools/buildeach.mjs).
    // So the count becomes one it cannot know, with the same value: the width of the page is never below 0.
    .replace(/\bfor \((int|uint) (\w+) = ([^;]+); \2 (<=?) (\d+)(u?); /g, (all, t, k, from, op, n, u) => (+n < UNROLLED ? all
      : `for (${t} ${k} = ${from}; ${k} ${op} ${u ? `min(${n}u, uint(max(P[2].x, 0.0)) + ${n}u)` : `min(${n}, int(P[2].x) + ${n})`}; `));
  const left = out.match(/\b(let|var|fn)\b[^\n]*/);
  if (left) {
    const line = out.slice(0, left.index).split('\n').length;
    throw Object.assign(new Error('bbops live: kernel outside the dialect: ' + left[0]), { wrong: [mistake(out, line, 'WebGL2 asks for a type here, as in let x: f32 = …')] });
  }
  return out;
}

// The select() calls of a WGSL kernel on whole numbers or bools (u32, i32, bool, or vectors of those): GLSL_SELECT has
// them only for f32 and its vectors, so WebGL2 would fail on them, and only in the browser. As mistake() gives them, one per
// call: what it reads is the first value of the call, a number like 1u, true, a cast (u32(…)), a sum of bits (& | ^ << >>, outside a call),
// or a name declared u32, i32 or bool and never as anything else in the kernel. Write an if instead.
const closing = (a) => { let d = 0; for (let k = 0; k < a.length; k++) { if (a[k] === '(') d++; else if (a[k] === ')' && !--d) return k; } return -1; };
export function selectOfInts(src) {
  const code = src.replace(/\/\/[^\n]*/g, (c) => ' '.repeat(c.length)), INT = '(?:u32|i32|bool|vec[234][iu]|vec[234]<(?:u32|i32|bool)>)';
  const typed = new Map(), whole = new RegExp('^' + INT + '$'), cast = new RegExp('^' + INT + '\\s*\\(');
  for (const m of code.matchAll(/\b(\w+)\s*:\s*([\w<>]+)/g)) { const int = whole.test(m[2]); typed.set(m[1], typed.has(m[1]) && typed.get(m[1]) !== int ? null : int); }
  const out = [];
  for (const m of code.matchAll(/\bselect\s*\(/g)) {
    let depth = 0, k = m.index + m[0].length, arg = '';
    for (; k < code.length; k++) { const ch = code[k]; if (ch === '(') depth++; else if (ch === ')') { if (!depth) break; depth--; } else if (ch === ',' && !depth) break; arg += ch; }
    const a = arg.trim();
    // (bits count outside brackets only, as those may go into a cast; brackets around the whole value are taken off first)
    let top = (/^\(/.test(a) && closing(a) === a.length - 1 ? a.slice(1, -1) : a).replace(/&&|\|\|/g, ' ');
    while (/\([^()]*\)/.test(top)) top = top.replace(/\([^()]*\)/g, ' ');
    const int = /^\d+[ui]$/.test(a) || /^(?:true|false)$/.test(a) || cast.test(a) || /<<|>>|[&|^]/.test(top) || (/^\w+$/.test(a) && typed.get(a) === true);
    if (int) out.push(mistake(code, code.slice(0, m.index).split('\n').length, `WebGL2 has select() only for f32 and its vectors, not for "${a.slice(0, 60)}": write an if`));
  }
  return out;
}

// GLSL has no select(); WGSL's is select(ifFalse, ifTrue, condition).
export const GLSL_SELECT = `
float select(float a, float b, bool c) { return c ? b : a; }
vec2 select(vec2 a, vec2 b, bool c) { return c ? b : a; }
vec3 select(vec3 a, vec3 b, bool c) { return c ? b : a; }
vec4 select(vec4 a, vec4 b, bool c) { return c ? b : a; }
`;

// What is wrong in a kernel, and in which function of it: { fn, message }. A backend puts a list of these on the
// error it throws ("wrong"), so whoever made the feature can say where that function came from (nodeOf in compile.js).
export function mistake(code, line, message) {
  const lines = code.split('\n');
  const head = (i) => { const name = /^(?:fn|[A-Za-z]\w*)\s+(\w+)\s*\([^;]*\{\s*$/.exec(lines[i] || '')?.[1]; return name && !/^(if|for|while|switch)$/.test(name) ? name : ''; };
  let i = line - 1;
  if (head(i)) i--; // a fault in the head of a function is a bracket left open in the one before it
  const text = (lines[i] || '').trim();
  while (i >= 0 && !head(i)) i--;
  return { fn: head(i), message: message.trim() + (/\w/.test(text) ? `\nin: ${text.slice(0, 160)}` : '') };
}

// ------------------------------------------------------------------ program
// Turns a feature into what a backend runs: every kernel with its parameters
// resolved, plus the list of grids.
//
//   pass kinds
//   cells      fn(c: vec2i) -> vec4f               one value per cell of `to`
//                                                  (its own cells, when that grid has a scale)
//   particles  fn(i: u32, q: Particle) -> Particle one step of every particle
//   splat      vert(i, q, corner) -> vec4f         each particle as a small
//              color(i, q) -> vec4f                square, summed into grid `to`
//              frag(uv, color) -> vec4f            or into the image ('image')
//              … with free: true there is no pool: fn(i, corner) -> Splat
//              works every point out from its row number (points without
//              memory), the run entry says how many (count), and blend is
//              'add', 'over', 'depth' (the nearest point covers) or 'nearest' (the same, kept without
//              blending, for a 32-bit grid). With z: the name of fn(uv, col, fw) -> f32 every pixel has a
//              depth of its own, 0 near and 1 far. With more: true the Splat has a fourth
//              part, more: vec2f, which frag gets as its last argument. With cols: [n, m] the square is
//              n by m squares, for a kernel that bends it
//              A cells pass may say keep: true (write the other half of a
//              twin grid but do not swap yet) and flips: [grids] (swap these
//              after this pass): so several passes can read one state and
//              write the next one together. With also: [grids] it writes
//              those as well, at most three more: fn sets more1, more2,
//              more3 (vec4f) for them beside what it returns for `to`.
//   scatter    point(i) -> Point                   every point adds to the cells around it, in a grid of a
//              fn(q: Point, k: u32) -> Splat       size of its own: addition k (of `per`) of point q puts
//                                                  s.col into the cell s.pos.xy, when s.pos.z is 1. The run
//                                                  entry says how many points (count). Every addition is
//                                                  rounded to 1 / SCATTER_UNIT and stays within
//                                                  SCATTER_MOST, so the order of the points does not matter
//   image      fn(px: vec2f, sum: vec4f) -> vec4f  one pixel on screen,
//                                                  premultiplied alpha
export function compile(feature, opt) {
  const lay = layout(opt, feature.px, feature.late, feature.aside);
  const passes = {};
  const twin = new Set();   // grids that a pass both reads and writes
  let hasSum = false;
  for (const [name, p] of Object.entries(feature.passes)) {
    const reads = p.reads || [];
    passes[name] = { ...p, reads, code: resolve(p.code, lay.names) };
    if (p.kind === 'cells') for (const g of [p.to, ...(p.also || [])]) if (reads.includes(g)) twin.add(g);
    if (p.kind === 'splat' && p.to === 'image') hasSum = true;
  }
  const grids = {};
  for (const [name, g] of Object.entries(feature.grids)) {
    const spec = typeof g === 'string' ? { prec: g } : g;
    // scale 2: a grid at half the resolution (one cell of it covers 2 × 2 cells of the page)
    // full: as large as the image, one cell for a pixel; with twice two cells along each side of a pixel (see finer)
    // size [w, h]: a grid of a fixed size, whatever the canvas (the rows of a pool of points)
    grids[name] = { prec: spec.prec, twin: twin.has(name), init: spec.init ? spec.init(opt) : null, scale: spec.scale || 1, size: spec.size || null, ...(spec.full ? { full: true } : null), ...(spec.twice ? { twice: true } : null), ...(spec.half ? { half: true } : null), ...(spec.points ? { points: true } : null), ...(spec.pairs ? { pairs: spec.pairs } : null) };
  }
  return {
    N: feature.particles ? Math.round(opt.particles) : 0,
    common: resolve(K_COMMON, lay.names),
    passes, grids, hasSum, lay,
    sheets: feature.sheets || [], // pictures the size of the image that the script draws and uploads (curves)
  };
}

// The steps in which a scatter pass counts, and the most one addition may be: together they fit in 32 bits.
export const SCATTER_UNIT = 65536, SCATTER_MOST = 32000;

// The Splat of a pass with more: true, in WGSL or GLSL: two numbers of its own for the kernel of its pixels.
// more: 4 makes them four.
export const withMore = (code, more) => code.replace(/(struct Splat \{[^}]*?)(,?)(\s*\})/, (all, body, comma, end) => (/;\s*$/.test(body) ? `${body} vec${more === 4 ? 4 : 2} more;${end}` : `${body}, more: vec${more === 4 ? 4 : 2}f${end}`));
