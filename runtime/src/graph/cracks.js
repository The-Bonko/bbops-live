// bbops live — Cracks: a surface that breaks, with a number for every piece.
//
// Three ways to break. All of them are cells whose borders are pushed aside by a noise, so the pieces are known: every
// piece has a number, a middle and a distance to its border, on the same outputs as the other patterns (cells.js).
//
//   craquelure   old paint, dried mud: cells of a cellular noise, with finer cracks inside them
//   fracture     rock, ice: the same, drawn out along one direction
//   impact       glass that was hit: rays from a place, and rings between them
//
// "progress" lets the cracks grow outwards from a place. It only draws less of them: the pieces are there from the start,
// so nothing jumps and what hangs on a piece keeps its number. The fine cracks do not cut a piece in two; "distance" and
// "id" know the main ones only.
//
// Everything is worked out in the unit of the pattern, w = place / scale from the origin of the pattern. main(p) gives the
// distance to the nearest main crack (x), the number of the piece (y) and its middle in the pushed pattern (z, w).

export const KINDS = ['craquelure', 'fracture', 'impact'];

const seed = (c, n) => `${n}u + u32(max(${c.u('seed')}, 0.0) + 0.5) * 101u`;
const spot = (c, at) => `${at} / max(${c.u('scale')}, 1.0)`;
const hit = (c) => (c.wired('place') ? `${c.in('place', 'U.grid * 0.5')}.xy * U.grid` : `vec2f(${c.u('px')}, ${c.u('py')}) * 0.01 * U.grid`);
// Where the pattern begins: an impact at its place, the others at the middle of the canvas.
const origin = (c) => (c.choice('type') === 'impact' ? hit(c) : 'U.grid * 0.5');

// A soft noise from -0.5 to 0.5, one bump per unit.
const bump = (c) => c.fn('bump', 'f32', () => `  let i: vec2f = floor(p);
  var f: vec2f = p - i;
  f = f * f * (vec2f(3.0) - 2.0 * f);
  let a: u32 = u32(i32(i.x));
  let b: u32 = u32(i32(i.y));
  return mix(mix(rnd(a, b, k), rnd(a + 1u, b, k), f.x), mix(rnd(a, b + 1u, k), rnd(a + 1u, b + 1u, k), f.x), f.y) - 0.5;`, ', k: u32');
// Two of them: a push.
const push = (c) => c.fn('push', 'vec2f', () => `  return vec2f(${bump(c)}(p, ${seed(c, 61)}), ${bump(c)}(p, ${seed(c, 67)}));`);
// How the cells are pushed out of shape: a long wave, a short one, and a rough edge.
const PUSH = { craquelure: [[1.7, 0.42], [9, 0.07], [31, 0.02]], fracture: [[1.1, 0.7], [8, 0.1], [34, 0.025]] };
const pushed = (c) => c.fn('pushed', 'vec2f', () => `  return p + (${PUSH[c.choice('type')].map(([f, a]) => `${push(c)}(p * ${f.toFixed(1)}) * ${a.toFixed(3)}`).join(' + ')}) * ${c.u('rough')};`);

// The nearest cell and its border: the distance to it, the number, the middle.
const cellsOf = (c) => c.fn('shards', 'vec4f', () => {
  const at = `      let g: vec2f = n + vec2f(f32(i), f32(j));
      let a: u32 = u32(i32(g.x));
      let b: u32 = u32(i32(g.y));
      let q: vec2f = g + vec2f(rnd(a, b, k), rnd(a, b, k + 1u)) * 0.86 + vec2f(0.07);
`;
  return `  var n: vec2f = floor(p);
  var near: f32 = 9.0;
  var mine: vec2f = p;
  var own: vec2f = n;
  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) {
${at}      let d: f32 = dot(q - p, q - p);
      if (d < near) { near = d; mine = q; own = g; }
    }
  }
  n = own;
  var line: f32 = 9.0;
  for (var j: i32 = -2; j <= 2; j++) {
    for (var i: i32 = -2; i <= 2; i++) {
${at}      let way: vec2f = q - mine;
      if (dot(way, way) > 0.00001) { line = min(line, dot((mine + q) * 0.5 - p, normalize(way))); }
    }
  }
  return vec4f(max(line, 0.0), rnd(u32(i32(own.x)), u32(i32(own.y)), k + 2u), mine);`;
}, ', k: u32');

// A fracture is drawn out: turned by "direction", and 3.5 times as long as wide.
const TURNED = 'vec2f(p.x * cs.x + p.y * cs.y, p.y * cs.x - p.x * cs.y)', BACK = 'vec2f(q.x * cs.x - q.y * cs.y, q.y * cs.x + q.x * cs.y)', LONG = 'vec2f(0.42, 1.5)';
const side = (c) => `  let ang: f32 = ${c.u('direction')} * 0.01745329;
  let cs: vec2f = vec2f(cos(ang), sin(ang));
`;

// The impact: ray i begins at ray(i), ring k of the slice s at ring(s, k); both a chance away from their place.
const rays = (c) => `max(floor(${c.u('rays')} + 0.5), 3.0)`;
const wrap = '(i - many * floor(i / many))';
const ray = (c) => c.fn('ray', 'f32', () => `  let i: f32 = p.x;
  let many: f32 = ${rays(c)};
  return i + (rnd(u32(i32(${wrap} + 0.5)), 0u, ${seed(c, 71)}) - 0.5) * 0.7;`);
const ring = (c) => c.fn('ring', 'f32', () => `  return p.y + (rnd(u32(i32(p.x)), u32(i32(p.y)), ${seed(c, 73)}) - 0.5) * 0.75;`);
// Where a place is, counted in rays (x) and rings (y), with the noise that bends both. Rings lie further apart outwards.
// Where the first ring lies, nothing is cut: the place that was hit is one piece, or its slices would be too thin.
const RINGS = '1.7', FIRST = '0.3', HIT = '0.6';
const bendX = (c) => `(${bump(c)}(p * 3.0, ${seed(c, 79)}) * 0.3 * smoothstep(0.0, 1.0, r) + ${bump(c)}(p * 14.0, ${seed(c, 83)}) * 0.05) * ${c.u('rough')}`;
const bendY = (c) => `${bump(c)}(p * 7.0, ${seed(c, 89)}) * 0.16 * ${c.u('rough')}`;

const main = (c) => c.fn('main', 'vec4f', () => {
  const kind = c.choice('type');
  if (kind === 'craquelure') return `  return ${cellsOf(c)}(${pushed(c)}(p), ${seed(c, 11)});`;
  if (kind === 'fracture') return `${side(c)}  let q: vec2f = ${TURNED};
  let v: vec4f = ${cellsOf(c)}(${pushed(c)}(q) * ${LONG}, ${seed(c, 11)});
  return vec4f(v.x * 0.75, v.yzw);`;
  return `  let r: f32 = length(p);
  let many: f32 = ${rays(c)};
  let x: f32 = atan2(p.y, p.x) / 6.2831853 * many + ${bendX(c)};
  var i: f32 = floor(x);
  if (x < ${ray(c)}(vec2f(i, 0.0))) { i = i - 1.0; }
  if (x >= ${ray(c)}(vec2f(i + 1.0, 0.0))) { i = i + 1.0; }
  let s: f32 = floor(${wrap} + 0.5);
  let y: f32 = log2(r / ${FIRST} + 1.0) * ${RINGS} + ${bendY(c)};
  if (y < ${HIT}) { return vec4f((${HIT} - y) * 0.6931 * (r + ${FIRST}) / ${RINGS} * 0.85, rnd(0u, 0u, ${seed(c, 97)}), 0.0, -2.0); }
  var k: f32 = floor(y);
  if (y < ${ring(c)}(vec2f(s, k))) { k = k - 1.0; }
  if (y >= ${ring(c)}(vec2f(s, k + 1.0))) { k = k + 1.0; }
  let across: f32 = min(x - ${ray(c)}(vec2f(i, 0.0)), ${ray(c)}(vec2f(i + 1.0, 0.0)) - x) * 6.2831853 / many * r;
  let along: f32 = min(y - max(${ring(c)}(vec2f(s, k)), ${HIT}), ${ring(c)}(vec2f(s, k + 1.0)) - y) * 0.6931 * (r + ${FIRST}) / ${RINGS};
  return vec4f(max(min(across, along), 0.0) * 0.85, rnd(u32(i32(s)), u32(i32(k + 1.0)), ${seed(c, 97)}), i, k);`;
});

// The middle of a piece, in the unit of the pattern: the place that the noise pushes onto the middle of its cell. A few
// rounds of guessing are enough, because the noise pushes less than it runs.
const middle = (c) => c.fn('middle', 'vec2f', () => {
  const kind = c.choice('type'), again = (n, body) => `  for (var t: i32 = 0; t < ${n}; t++) { ${body} }\n`;
  if (kind === 'craquelure') return `  let v: vec2f = ${main(c)}(p).zw;
  var q: vec2f = v;
${again(6, `q = mix(q, v - (${pushed(c)}(q) - q), 0.8);`)}  return q;`;
  if (kind === 'fracture') return `${side(c)}  let v: vec2f = ${main(c)}(p).zw / ${LONG};
  var q: vec2f = v;
${again(8, `q = mix(q, v - (${pushed(c)}(q) - q), 0.7);`)}  return ${BACK};`;
  return `  let v: vec4f = ${main(c)}(p);
  if (v.w < -1.5) { return vec2f(0.0); }
  let many: f32 = ${rays(c)};
  let i: f32 = v.z;
  let s: f32 = floor(${wrap} + 0.5);
  let x: f32 = (${ray(c)}(vec2f(i, 0.0)) + ${ray(c)}(vec2f(i + 1.0, 0.0))) * 0.5;
  let y: f32 = (max(${ring(c)}(vec2f(s, v.w)), ${HIT}) + ${ring(c)}(vec2f(s, v.w + 1.0))) * 0.5;
  return ${c.fn('spot', 'vec2f', () => `  // p: how many rays and rings
  let want: vec2f = p;
  let many: f32 = ${rays(c)};
  var q: vec2f = vec2f(0.0);
  var bend: vec2f = vec2f(0.0);
  for (var t: i32 = 0; t < 6; t++) {
    let ang: f32 = (want.x - bend.x) / many * 6.2831853;
    q = vec2f(cos(ang), sin(ang)) * max((exp2((want.y - bend.y) / ${RINGS}) - 1.0) * ${FIRST}, 0.0);
    bend = mix(bend, ${c.fn('bend', 'vec2f', () => `  let r: f32 = length(p);
  return vec2f(${bendX(c)}, ${bendY(c)});`)}(q), 0.8);
  }
  return q;`)}(vec2f(x, y));`;
});

// The cracks: how far a place is outside the nearest one, in grid cells, negative inside it.
const crack = (c) => c.fn('crack', 'f32', () => {
  const kind = c.choice('type');
  return `  let scale: f32 = max(${c.u('scale')}, 1.0);
  let w: vec2f = (p - ${origin(c)}) / scale;
  let wide: f32 = max(${c.u('width')}, 0.0) * 0.5;
  // how far the cracks have come, with a front that is not a clean circle
  let r: f32 = length(p - ${hit(c)}) / max(${c.u('reach')} * 0.01 * U.grid.y, 0.0001);
  let grown: f32 = smoothstep(0.0, 0.18, ${c.u('progress')} * 1.35 - r - ${bump(c)}(w * 1.6, ${seed(c, 101)}) * 0.24 - 0.05);
  if (grown <= 0.0) { return 9.0; }
  let v: vec4f = ${main(c)}(w);
  let thin: f32 = ${kind === 'impact' ? '1.0 / (1.0 + length(w) * 0.6)' : `0.8 + ${bump(c)}(w * 3.0, ${seed(c, 103)}) * 1.2`};
  // (below a third of a cell a line only gets fainter)
  var d: f32 = v.x * scale - wide * thin * grown + (1.0 - smoothstep(0.0, 0.25, grown));
  let fine: f32 = clamp(${c.u('detail')}, 0.0, 1.0);
  if (fine > 0.0) {
${{
    craquelure: () => `    let u: vec2f = ${pushed(c)}(w);
    let k2: f32 = grown * smoothstep(0.44 - fine, 0.66 - fine, ${bump(c)}(w * 1.3, ${seed(c, 107)}) + 0.5);
    let k3: f32 = grown * smoothstep(0.52 - fine * 0.9, 0.72 - fine * 0.9, ${bump(c)}(w * 1.9, ${seed(c, 109)}) + 0.35);
    d = min(d, ${cellsOf(c)}(u * 2.6 + vec2f(3.0), ${seed(c, 21)}).x / 2.6 * scale - wide * 0.46 * k2 + 1.0 - smoothstep(0.0, 0.3, k2));
    d = min(d, ${cellsOf(c)}(u * 6.3 + vec2f(7.0), ${seed(c, 31)}).x / 6.3 * scale - wide * 0.25 * k3 + 1.0 - smoothstep(0.0, 0.3, k3));`,
    fracture: () => `${side(c).replace(/^/gm, '  ').trimEnd()}
    let q: vec2f = ${TURNED.replaceAll('p.', 'w.')};
    let k2: f32 = grown * smoothstep(0.1 + 0.6 * fine, 0.02, v.x) * smoothstep(0.62 - fine, 0.9 - fine, ${bump(c)}(w * 2.0, ${seed(c, 107)}) + 0.5);
    d = min(d, ${cellsOf(c)}(${pushed(c)}(q) * 2.4 + vec2f(3.0), ${seed(c, 21)}).x / 2.4 * scale - wide * 0.4 * k2 + 1.0 - smoothstep(0.0, 0.3, k2));`,
    impact: () => `    let far: f32 = length(w);
    let k2: f32 = grown * smoothstep(1.1 - fine, 1.3 - fine, ${bump(c)}(w * 2.0, ${seed(c, 107)}) + 0.5 + 0.7 * exp(-far * 1.2));
    d = min(d, ${cellsOf(c)}(w * 4.5 + vec2f(3.0), ${seed(c, 21)}).x / 4.5 * scale - wide * 0.35 * k2 + 1.0 - smoothstep(0.0, 0.3, k2));`,
  }[kind]()}
  }
  return d;`;
});

const at = (c) => `(p - ${origin(c)}) / max(${c.u('scale')}, 1.0)`;

export const cracks = {
  group: 'Generate', title: 'Cracks', also: ['Fracture', 'Craquelure', 'Shatter', 'Broken glass', 'Impact', 'Dried mud', 'Veins', 'Break'],
  help: 'Cracks that grow, and the pieces between them. "craquelure" is old paint or dried mud, "fracture" is rock and ice, "impact" is glass that was hit at a place. "progress" lets them run outwards from that place. ' +
    'Every piece has a number, a middle and a distance to its border: wire "cells" into a Cell Transform, or into a Cells to Points to let the pieces fall. ' +
    '"out" is 1 in a crack. The pieces are always whole, also where the cracks have not come yet.',
  uses: ['old paint that starts to crack where you press', 'a pane of glass that breaks and falls out of its frame'],
  in: [{ name: 'place', type: 'vector', help: 'where the cracks begin, 0 to 1 over the canvas, as the "pos" of a Pointer gives it. It takes the place of px and py' }],
  types: { out: { type: 'mono', label: 'mask' }, distance: 'mono', id: 'mono', centre: 'vector', cells: 'cells' },
  tabs: { Growth: true },
  params: {
    type: { v: 'craquelure', choice: KINDS, help: 'how it breaks: "craquelure" in rounded pieces with finer cracks inside, "fracture" in long pieces along one direction, "impact" in rays and rings around the place' },
    scale: { v: 260, min: 20, max: 4000, soft: [40, 800], px: true, help: 'how large the pieces are, in pixels' },
    width: { v: 5, min: 0, max: 200, soft: [0, 30], px: true, help: 'how wide the main cracks are, in pixels' },
    detail: { v: 0.5, min: 0, max: 1, help: 'how many fine cracks there are inside the pieces. 0 has none and is the fastest' },
    rough: { v: 1, min: 0, max: 2, help: 'how much the cracks wander: 0 is straight' },
    direction: { show: { type: ['fracture'] }, v: 30, min: -180, max: 180, help: 'for "fracture": which way the pieces lie, in degrees: at 0 their long side is level' },
    rays: { show: { type: ['impact'] }, v: 13, min: 3, max: 64, soft: [5, 32], step: 1, help: 'for "impact": how many cracks run outwards' },
    seed: { v: 0, min: 0, max: 99, step: 1, help: 'another seed breaks it another way' },
    progress: { tab: 'Growth', v: 1, min: 0, max: 1, help: 'how far the cracks have come: 0 is whole, 1 is all of them. For keys, or the end of an Envelope' },
    px: { tab: 'Growth', v: 50, min: 0, max: 100, help: 'where they begin, in % of the canvas width' },
    py: { tab: 'Growth', v: 50, min: 0, max: 100, help: 'where they begin, in % of the canvas height' },
    reach: { tab: 'Growth', v: 120, min: 1, max: 400, soft: [10, 200], help: 'how far from that place they have come at the end, in % of the canvas height' },
  },
  out: {
    out: (c) => `  return vec4f(1.0 - smoothstep(-0.5, 0.5, ${crack(c)}(p)));`,
    distance: (c) => `  return vec4f(-${main(c)}(${at(c)}).x * max(${c.u('scale')}, 1.0) * U.cell);`,
    id: (c) => `  return vec4f(${main(c)}(${at(c)}).y);`,
    centre: (c) => `  return vec4f((${middle(c)}(${at(c)}) * max(${c.u('scale')}, 1.0) + ${origin(c)}) / U.grid, 0.0, 0.0);`,
    cells: (c) => `  return vec4f(${main(c)}(${at(c)}).y);`, // all of it on one wire (cells.js); seen by itself it is the id
  },
};
