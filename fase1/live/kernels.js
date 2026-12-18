// bbops live — de kernels. Eén bron voor elke backend.
//
// De kernels staan hier één keer, in WGSL. WebGPU gebruikt ze letterlijk.
// Voor WebGL2 zet toGLSL() dezelfde tekst om naar GLSL ES 3.00. Dat kan
// omdat de kernels zich aan een klein dialect houden:
//
//   - elke let/var/const heeft een expliciet type      let x: f32 = 1.0;
//   - floats altijd met een punt                         2.0, niet 2
//   - geen vergelijkingen op vectoren, geen swizzle-toewijzing in één keer
//   - parameters worden niet overschreven (kopieer eerst naar een var)
//   - functies staan vóór hun gebruik
//   - geen namen die in GLSL of WGSL gereserveerd zijn (out, step, target,
//     filter, sample, mod, self …)
//
// Een kernel praat nooit zelf met buffers of textures. De backend levert
// maskRaw(c), fieldRaw(c), densRaw(c) en pressRaw(c); alles daarboven is
// gedeeld.
//
// Rasterruimte: één cel = `cell` CSS-pixels van het venster.
//   masker  R = hindernis, G = doel
//   veld    x = kosten tot het doel (om hindernissen heen)
//           y = diepte in een hindernis (afstand tot vrije ruimte)
//           z = afstand tot de dichtstbijzijnde hindernis (max. nearR)
//   dichtheid = deeltjes per cel, vorige frame
//   druk    xy = duwrichting weg van drukke plekken
//
// Parameters, voor elke kernel dezelfde 16 vec4's:
//   P0  (gridW, gridH, cell, dt)
//   P1  (frame, actieveDeeltjes, snelheid, sturing)
//   P2  (turbulentie, shiftX, shiftY, tijd)
//   P3  (lampX, lampY, lampStraal, lampAan)
//   P4  lampRechthoek (x0, y0, x1, y1)
//   P5  (renderW, renderH, puntgrootte, toonMasker)
//   P6  (aantalBronnen, levensduur, intensiteit, veldStride)
//   P7  (viewW, viewH, druk, randkosten)
//   P8..P11  bronrechthoeken (x0, y0, x1, y1)
//   P12 (ontsnapsnelheid, nearR, randTurbulentie, schaduwstappen)
//   P13 (gemiddeldeDichtheid, 0, 0, 0)
// Lengtes en snelheden in cellen, tenzij er CSS bij staat.

export const DT = 1 / 60;
export const MAX_SOURCES = 4;

export const PRESETS = {
  low:  { particles: 40000,  cell: 4, iters: 32, scale: 0.5,  maxDpr: 2, pointSize: 1.6, shadow: 12 },
  high: { particles: 160000, cell: 3, iters: 64, scale: 0.75, maxDpr: 2, pointSize: 1.3, shadow: 24 },
};
export const LOOK = {
  speed: 150, steer: 3.0, turb: 90, life: 9, intensity: 0.55,
  press: 160, edgeCost: 0.8, edgeTurb: 0.6, nearPx: 20, escape: 700,
};

export function packParams(U, s) {
  U.fill(0);
  U.set([s.gridW, s.gridH, s.cell, s.dt], 0);
  U.set([s.frame, s.activeN, s.speed / s.cell, s.steer], 4);
  U.set([s.turb / s.cell, 0, s.shiftY, s.frame * DT], 8);
  if (s.lamp) { U.set([s.lamp.x, s.lamp.y, s.lamp.r, 1], 12); U.set(s.lamp.rect, 16); }
  U.set([s.rw, s.rh, s.pointSize, s.debugMask ? 1 : 0], 20);
  const src = s.sources.slice(0, MAX_SOURCES);
  U.set([src.length, s.life, s.intensity, s.stride], 24);
  U.set([s.viewW, s.viewH, s.press / s.cell, s.edgeCost], 28);
  src.forEach((r, k) => U.set(r, 32 + k * 4));
  U.set([s.escape / s.cell, Math.max(2, s.nearPx / s.cell), s.edgeTurb, s.shadow], 48);
  U.set([Math.max(s.activeN / (s.gridW * s.gridH), 1e-3), 0, 0, 0], 52);
  return U;
}

// ---------------------------------------------------------------- gedeeld
export const K_COMMON = /* wgsl */ `
const INF: f32 = 1e9;
struct Particle { pos: vec2f, vel: vec2f, age: f32, gen: f32, light: f32, vis: f32 };

fn pcg(v: u32) -> u32 {
  let s: u32 = v * 747796405u + 2891336453u;
  let w: u32 = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rnd(a: u32, b: u32, c: u32) -> f32 {
  return f32(pcg(a ^ pcg(b ^ pcg(c))) >> 8u) / 16777216.0;
}
fn lifeOf(i: u32, gen: f32) -> f32 {
  return P[6].y * (0.65 + 0.35 * rnd(i, u32(gen), 9u));
}
fn grid() -> vec2i { return vec2i(i32(P[0].x), i32(P[0].y)); }
fn inGrid(c: vec2i) -> bool {
  let g: vec2i = grid();
  return c.x >= 0 && c.y >= 0 && c.x < g.x && c.y < g.y;
}
`;

// ------------------------------------------------------------------- veld
// Jacobi-relaxatie op een 8-buurraster, zonder "min met jezelf": het veld
// herstelt dus ook als een hindernis verdwijnt of het doel verspringt.
// Dicht bij een hindernis kost een stap meer (randkosten). De kortste route
// houdt daardoor afstand en waaiert uit rond een hoek, in plaats van er als
// één lijn langs te schuren.
export const K_RELAX = /* wgsl */ `
fn relaxCell(c: vec2i) -> vec4f {
  let m: vec4f = maskRaw(c);
  let old: vec4f = fieldRaw(c);
  let nearR: f32 = P[12].y;
  let prox: f32 = 1.0 - clamp(old.z / nearR, 0.0, 1.0);
  let cost: f32 = 1.0 + P[7].w * prox * prox;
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

// ------------------------------------------------------------------- druk
// Deeltjes duwen elkaar uit drukke plekken weg: dat houdt een stroom breed.
// Per cel: min de gradiënt van de dichtheid, gedeeld door de dichtheid ter
// plaatse (plus het gemiddelde). Een even groot relatief verschil duwt dus
// overal even hard; anders gaat het in een drukke stroom trillen. Gemeten
// over 5×5 cellen met een Gauss-gewicht. Zonder dat gewicht
// ziet de druk patronen van precies een paar cellen breed niet en klonteren
// de deeltjes tot een rooster. Een hindernis of de rand telt als "even vol
// als hier", anders zou de druk deeltjes juist de muur in duwen.
export const K_PRESS = /* wgsl */ `
fn pressCell(c: vec2i) -> vec4f {
  if (maskRaw(c).r > 0.5) { return vec4f(0.0); }
  let d0: f32 = densRaw(c);
  var g: vec2f = vec2f(0.0);
  for (var dy: i32 = -2; dy <= 2; dy++) {
    for (var dx: i32 = -2; dx <= 2; dx++) {
      let n: vec2i = c + vec2i(dx, dy);
      if (!inGrid(n)) { continue; }
      if (maskRaw(n).r > 0.5) { continue; }
      let w: f32 = exp(-f32(dx * dx + dy * dy) / 2.88);
      g = g + (densRaw(n) - d0) * w * vec2f(f32(dx), f32(dy));
    }
  }
  return vec4f(-g / ((d0 + P[13].x) * 9.93), d0, 0.0);
}
`;

// --------------------------------------------------------------- deeltjes
export const K_STEP = /* wgsl */ `
fn maskAt(c: vec2i) -> vec4f {
  if (!inGrid(c)) { return vec4f(0.0); }
  return maskRaw(c);
}
fn fieldAt(c: vec2i) -> vec4f {
  if (!inGrid(c)) { return vec4f(INF, 0.0, P[12].y, 0.0); }
  return fieldRaw(c);
}
// Dicht voor een deeltje: een hindernis, of buiten het venster. De rand van
// het venster is een muur, anders lekt de stroom langs de zijkant weg.
fn solid(p: vec2f) -> bool {
  let c: vec2i = vec2i(floor(p));
  if (!inGrid(c)) { return true; }
  return maskRaw(c).r > 0.5;
}

// Gradiënt van de kosten tot het doel.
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

// Gradiënt van de diepte in een hindernis: wijst naar binnen.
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

// Druk, tussen de cellen in vloeiend gemaakt.
fn pressAtCell(c: vec2i) -> vec2f {
  if (!inGrid(c)) { return vec2f(0.0); }
  return pressRaw(c).xy;
}
fn pressAt(p: vec2f) -> vec2f {
  let q: vec2f = p - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec2f = mix(pressAtCell(c), pressAtCell(c + vec2i(1, 0)), t.x);
  let b: vec2f = mix(pressAtCell(c + vec2i(0, 1)), pressAtCell(c + vec2i(1, 1)), t.x);
  return mix(a, b, t.y);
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

// Geboorte bij een bron. Met delay > 0 slaapt het deeltje eerst een
// willekeurige tijd: zo komt een groep die tegelijk verdween niet als één
// plop terug.
fn spawn(i: u32, gen: f32, delay: f32) -> Particle {
  var q: Particle;
  let s: u32 = u32(gen);
  let ns: i32 = i32(P[6].x);
  let r1: f32 = rnd(i, s, 1u);
  let r2: f32 = rnd(i, s, 2u);
  let r3: f32 = rnd(i, s, 3u);
  if (ns > 0) {
    let k: i32 = min(i32(r1 * f32(ns)), ns - 1);
    let R: vec4f = P[8 + k];
    q.pos = mix(R.xy, R.zw, vec2f(r2, r3));
  } else {
    let g: vec2f = vec2f(grid());
    q.pos = vec2f(r2 * g.x, select(0.5, g.y - 0.5, r3 > 0.5));
  }
  q.vel = (vec2f(rnd(i, s, 4u), rnd(i, s, 5u)) - 0.5) * 8.0 + vec2f(0.0, 6.0);
  q.age = -delay * (0.05 + rnd(i, s, 6u)) * 2.5;
  q.gen = gen;
  q.light = 0.0;
  q.vis = 1.0;
  return q;
}

fn lampLight(p: vec2f) -> f32 {
  if (P[3].w < 0.5) { return 0.0; }
  let L: vec2f = P[3].xy;
  let rect: vec4f = P[4];
  let d: vec2f = L - p;
  let n: i32 = i32(P[12].w);
  var trans: f32 = 1.0;
  for (var k: i32 = 1; k < n; k++) {
    let s: vec2f = p + d * (f32(k) / f32(n));
    if (s.x >= rect.x && s.y >= rect.y && s.x <= rect.z && s.y <= rect.w) { break; }
    trans = trans * (1.0 - (10.8 / f32(n)) * maskAt(vec2i(floor(s))).r);
  }
  let x: f32 = length(d) / max(P[3].z, 1.0);
  return max(trans, 0.0) / (1.0 + x * x);
}

fn stepParticle(i: u32, q0: Particle) -> Particle {
  var q: Particle = q0;
  let dt: f32 = P[0].w;
  q.pos = q.pos + P[2].yz;
  let asleep: bool = q.age < 0.0;
  q.age = q.age + dt;
  if (q.age < 0.0) { return q; }
  if (asleep || q.gen < 0.5) { q = spawn(i, max(q.gen, 1.0), 0.0); }

  let cellI: vec2i = vec2i(floor(q.pos));
  let here: vec4f = maskAt(cellI);
  if (q.age >= lifeOf(i, q.gen) || here.g > 0.5) { return spawn(i, q.gen + 1.0, 0.0); }
  // Buiten beeld geraakt (scrollen, kleiner venster): later opnieuw geboren.
  if (!inGrid(cellI)) { return spawn(i, q.gen + 1.0, 1.0); }

  var visWant: f32 = 1.0;
  if (here.r > 0.5) {
    // In een hindernis beland (de layout sprong): naar buiten, niet opnieuw geboren.
    visWant = 0.0;
    let e: vec2f = depthGrad(q.pos);
    let el: f32 = length(e);
    let vl: f32 = length(q.vel);
    var dir: vec2f = vec2f(0.0, 1.0);
    if (el > 0.02) { dir = -e / el; }
    else if (vl > 0.001) { dir = q.vel / vl; }
    // Snel naar buiten, maar zonder die vaart mee te nemen: buiten gaat het
    // deeltje op gewone snelheid verder.
    q.vel = dir * P[1].z;
    q.pos = q.pos + dir * P[12].x * dt;
  } else {
    let f: vec4f = fieldAt(cellI);
    let prox: f32 = 1.0 - clamp(f.z / P[12].y, 0.0, 1.0);
    let gr: vec2f = geoGrad(q.pos);
    let gl: f32 = length(gr);
    var dir: vec2f = vec2f(0.0);
    if (gl > 0.0001) { dir = -gr / gl; }
    let cn: vec2f = curl(q.pos * 0.045, P[2].w * 0.12);
    var push: vec2f = pressAt(q.pos) * P[7].z;
    let pl: f32 = length(push);
    let pmax: f32 = P[1].z * 0.9;
    if (pl > pmax) { push = push * (pmax / pl); }
    let want: vec2f = dir * P[1].z + cn * P[2].x * (1.0 + P[12].z * prox) + push;
    q.vel = q.vel + (want - q.vel) * min(1.0, P[1].w * dt);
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
  q.light = lampLight(q.pos);
  return q;
}
`;

// ---------------------------------------------------------------- tekenen
export const K_DRAW = /* wgsl */ `
fn particleFade(i: u32, q: Particle) -> f32 {
  if (q.gen < 0.5 || q.age < 0.0) { return 0.0; }
  let life: f32 = lifeOf(i, q.gen);
  return smoothstep(0.0, 0.35, q.age) * (1.0 - smoothstep(life * 0.75, life, q.age)) * q.vis;
}
fn particleColor(q: Particle, fade: f32) -> vec3f {
  let sp: f32 = clamp(length(q.vel) / max(P[1].z, 0.001), 0.0, 1.6);
  let base: vec3f = vec3f(0.07, 0.11, 0.24) + vec3f(0.03, 0.10, 0.22) * sp;
  let warm: vec3f = vec3f(1.0, 0.58, 0.24);
  return (base + warm * q.light * 2.6) * fade * P[6].z;
}
// Schermpositie in NDC, y omhoog.
fn particleNdc(q: Particle) -> vec2f {
  let css: vec2f = q.pos * P[0].z;
  return vec2f(css.x / P[7].x * 2.0 - 1.0, 1.0 - css.y / P[7].y * 2.0);
}
fn spriteOffset(corner: vec2f) -> vec2f { return corner * P[5].z / P[5].xy * 2.0; }
fn spriteShape(uv: vec2f) -> f32 {
  let f: f32 = max(1.0 - dot(uv, uv), 0.0);
  return f * f;
}
// Dichtheidspas: elk deeltje telt mee in de vier cellen eromheen, verdeeld
// naar afstand. Met hele cellen (elk deeltje in precies één cel) springt de
// dichtheid zodra een deeltje een celrand passeert, en dat geeft een rooster.
fn densityUv(q: Particle, corner: vec2f) -> vec2f { return (q.pos + corner) / vec2f(grid()); }
fn densityWeight(uv: vec2f) -> f32 { return max(1.0 - abs(uv.x), 0.0) * max(1.0 - abs(uv.y), 0.0); }
fn countsForDensity(q: Particle) -> bool { return q.gen > 0.5 && q.age >= 0.0; }
`;

// ----------------------------------------------------------------- beeld
// c = opgetelde deeltjes (HDR), px = pixel van boven-links, m = masker.
export const K_COMP = /* wgsl */ `
fn compose(c: vec3f, px: vec2f, m: vec4f) -> vec3f {
  let gpos: vec2f = px / P[5].xy * P[7].xy / P[0].z;
  let x: f32 = length(gpos - P[3].xy) / max(P[3].z * 1.3, 1.0);
  let bg: vec3f = vec3f(0.019, 0.022, 0.038) + vec3f(0.55, 0.32, 0.14) * 0.09 * P[3].w / (1.0 + x * x);
  var col: vec3f = bg + (1.0 - exp(-c * 1.4));
  if (P[5].w > 0.5) {
    col = mix(col, vec3f(1.0, 0.15, 0.15), m.r * 0.55);
    col = mix(col, vec3f(0.15, 1.0, 0.3), m.g * 0.55);
  }
  // Ruis van één stap tegen banding in het donkere verloop.
  let dither: f32 = rnd(u32(px.x), u32(px.y), 3u) - 0.5;
  return col + dither / 255.0;
}
`;

// ---------------------------------------------------- WGSL-dialect → GLSL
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
  if (left) throw new Error('kernel buiten het dialect: ' + left[0]);
  return out;
}
