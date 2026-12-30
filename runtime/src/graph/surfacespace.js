// bbops live — the surface space: a mask that lives on the surface of a volume, filtered, run down and walked over in
// space (plan/surface-space-21-dec-2026.md).
//
// A volume knows its neighbours in 3D: the neighbour of a place on the surface is a small step in space, put back on
// the surface with the distance and the way it points. So there is no seam to cross, and nothing needs UVs.
//
// The mask travels on the volume wire as the row "layer" (x, from 0 to 1). A surface node keeps it in a box of cells
// (an atlas, as a Volume Cache does). A cell holds the value of the place on the surface nearest to it, so the layer is
// the same along the normal, and a Volume Surface reads it at the place it sees (its output "layer").

import { NOTHING } from './shade.js';
import { atlasOf, BOX } from './volume.js';
import { boxOf } from './box.js';

// How many cells each way, by the target the graph is made for: Web, Desktop, Render.
const BY_TARGET = { low: 128, high: 192, ultra: 256 };
const cellsOf = (c) => { const v = c.choice('resolution'); return v === 'target' ? BY_TARGET[c.level] || 192 : +v || 128; };
// The box the cells lie in: around the shape by itself ("fit"), or set by hand as for a Smoke 3D.
const FIT = 32; // samples each way over the space it looks in for the shape
const BOXED = {
  box: { tab: 'Box', v: 'fit', choice: ['fit', 'by hand'], help: '"fit" puts the box around the shape that comes in, every picture: what lies a canvas-width and a half around the middle of the canvas. "by hand": the box below. A shape that goes on and on (a floor) makes the box as big as that space: weather the object, not the floor' },
  ...Object.fromEntries(Object.entries(BOX).map(([k, p]) => [k, { ...p, show: { box: ['by hand'] } }])),
};
const fits = (c) => c.choice('box') !== 'by hand';
// Where the box is, in cells: "lo" and "size".
const boxed = (c) => (fits(c) ? `  let lo: vec3f = ${c.grid}_fbRaw(vec2i(0)).xyz;
  let size: vec3f = ${c.grid}_fbRaw(vec2i(1, 0)).xyz;
` : boxOf(c));
// The two steps that find the box: every column of samples says where along z it meets the shape (fz), and one
// cell gathers all columns into the box around them, half a sample more on each side (fb).
const fitSteps = (c0) => (fits(c0) ? [
  { to: 'fz', prec: 'f32', size: [FIT, FIT], body: (c) => `${SPAN}  let at: vec3f = lo + (vec3f(f32(c.x), f32(c.y), 0.0) + 0.5) * step;
  let near: f32 = 0.5 * length(step);
  var zlo: f32 = 1e9;
  var zhi: f32 = -1e9;
  for (var k: i32 = 0; k < ${FIT}; k++) {
    let q: vec3f = at + vec3f(0.0, 0.0, f32(k) * step.z);
    if (${c.vol('volume')}(q).x < near) { zlo = min(zlo, q.z); zhi = max(zhi, q.z); }
  }
  return vec4f(select(0.0, 1.0, zhi >= zlo), zlo, zhi, 0.0);` },
  { to: 'fb', prec: 'f32', size: [2, 1], body: (c) => { c.read(c.grid + '_fz'); return `${SPAN}  var a: vec3f = vec3f(1e9);
  var b: vec3f = vec3f(-1e9);
  for (var j: i32 = 0; j < ${FIT}; j++) {
    for (var i: i32 = 0; i < ${FIT}; i++) {
      let z: vec4f = ${c.grid}_fzRaw(vec2i(i, j));
      if (z.x > 0.5) {
        let xy: vec2f = lo.xy + (vec2f(f32(i), f32(j)) + 0.5) * step.xy;
        a = min(a, vec3f(xy, z.y));
        b = max(b, vec3f(xy, z.z));
      }
    }
  }
  if (b.x < a.x) { a = vec3f(U.grid * 0.0, -0.5 * U.grid.y); b = vec3f(U.grid, 0.5 * U.grid.y); } // nothing found: the canvas
  else { a = a - step; b = b + step; }
  if (c.x == 0) { return vec4f(a, 0.0); }
  return vec4f(max(b - a, step), 0.0);`; } },
] : []);
const SPAN = `  let span: vec3f = vec3f(U.grid.x, U.grid.y, U.grid.y) * 1.5;
  let lo: vec3f = vec3f(U.grid * 0.5, 0.0) - span * 0.5;
  let step: vec3f = span / ${FIT}.0;
`;
const place = (c, a) => `  let tile: vec2i = c / ${a.n};
  let layer: i32 = tile.y * ${a.cols} + tile.x;
${boxed(c)}  let at: vec3f = lo + (vec3f(vec2f(c - tile * ${a.n}), f32(layer)) + 0.5) / ${a.n}.0 * size;
`;
const atlasFor = (a) => (c) => ({ ...a, box: boxed(c), ...(fits(c) ? { reads: [c.grid + '_fb'] } : null) });

const RESOLUTION = { tab: 'Box', v: 'target', choice: ['target', '64', '96', '128', '192', '256'], help: 'how many cells the box has each way. "target" follows the target of the project: Web 128, Desktop 192, Render 256. A cell is the finest a streak can be; twice as many is eight times the work' };

// Where a layer starts.
const FROM = ['layer', 'top', 'edges', 'hollows', 'spots', 'source', 'everywhere'];
const SEED = {
  from: { v: 'top', choice: FROM, help: 'where it starts: "layer" is what comes in (behind another surface node), "top" what faces up, "edges" the ridges, "hollows" the corners and cracks, "spots" a noise in space, "source" inside the volume wired into "source", "everywhere" all of the surface' },
  slope: { tab: 'From', show: { from: ['top'] }, v: 50, min: 0, max: 180, help: 'for "top": how steep the surface may be, in degrees: at 0 only what lies flat, at 90 up to upright walls' },
  rim: { tab: 'From', show: { from: ['edges'] }, v: 6, min: 0.5, max: 200, soft: [1, 40], px: true, help: 'for "edges": how far an edge reaches onto the sides next to it, in pixels' },
  reach: { tab: 'From', show: { from: ['hollows'] }, v: 40, min: 1, max: 600, soft: [5, 200], px: true, help: 'for "hollows": how far around it looks for something in the way, in pixels' },
  breakup: { tab: 'Spots', v: 0, min: 0, max: 1, help: 'breaks the start up into spots (the tab Spots): at 1 it only starts where a spot is' },
  cover: { tab: 'Spots', v: 0.35, min: 0, max: 1, help: 'how much of the surface the spots cover' },
  scale: { tab: 'Spots', v: 40, min: 1, max: 2000, soft: [5, 300], px: true, help: 'how large the spots are, in pixels' },
  seed: { tab: 'Spots', v: 0, min: 0, max: 1000, step: 1, help: 'another throw of the spots' },
};
const DOWN = 'vec3f(0.0, 1.0, 0.0)'; // (the canvas: y goes down)

// The distance to the surface at a place and which way it points: fn(p, at) -> vec4f(normal, distance), in cells.
const facing = (c) => { const d = c.vol('volume'); return c.fn('facing', 'vec4f', () => `  let here: f32 = ${d}(at).x;
  let e: f32 = 0.5;
  var n: vec3f = vec3f(${d}(at + vec3f(e, 0.0, 0.0)).x - ${d}(at - vec3f(e, 0.0, 0.0)).x, ${d}(at + vec3f(0.0, e, 0.0)).x - ${d}(at - vec3f(0.0, e, 0.0)).x, ${d}(at + vec3f(0.0, 0.0, e)).x - ${d}(at - vec3f(0.0, 0.0, e)).x);
  n = n / max(length(n), 0.000001);
  return vec4f(n, here);`, ', at: vec3f'); };

// The seed at a place on the surface s that faces n: fn(p, s, n) -> f32.
const seedOf = (c) => c.fn('seed', 'f32', () => {
  const d = c.vol('volume'), from = c.choice('from');
  const spots = `  let k: f32 = qnoise(s / max(${c.u('scale')}, 0.05) + vec3f(f32(u32(max(${c.u('seed')}, 0.0))) * 17.31));
  let spot: f32 = smoothstep(1.0 - ${c.u('cover')} - 0.08, 1.0 - ${c.u('cover')} + 0.08, k);
`;
  c.lib('noises');
  const body = {
    layer: `  var v: f32 = clamp(${c.vol('volume', 'layer')}(s).x, 0.0, 1.0);\n`,
    top: `  let tilt: f32 = acos(clamp(-n.y, -1.0, 1.0)) * 57.2957795;
  var v: f32 = 1.0 - smoothstep(${c.u('slope')} - 10.0, ${c.u('slope')} + 10.0, tilt);
`,
    edges: `  let side: f32 = max(${c.u('rim')}, 0.05);
  var sum: f32 = 0.0;
  for (var k: i32 = 0; k < 6; k++) {
    var e: vec3f = vec3f(0.0, 0.0, side);
    if (k < 4) { e = vec3f(0.0, side, 0.0); }
    if (k < 2) { e = vec3f(side, 0.0, 0.0); }
    sum = sum + ${d}(s + e * select(1.0, -1.0, (k & 1) == 1)).x;
  }
  var v: f32 = clamp(3.0 * (sum / 6.0 - ${d}(s).x) / side, 0.0, 1.0);
`,
    hollows: `  var shut: f32 = 0.0;
  for (var k: i32 = 1; k <= 5; k++) {
    let far: f32 = max(${c.u('reach')}, 0.05) * f32(k) * 0.2;
    shut = shut + clamp((far - ${d}(s + n * far).x) / far, 0.0, 1.0) * 0.2;
  }
  var v: f32 = clamp(shut * 1.5, 0.0, 1.0);
`,
    spots: '  var v: f32 = 1.0;\n',
    source: `  var v: f32 = 1.0 - smoothstep(-0.5, 0.5, ${c.vol('source')}(s).x);\n`,
    everywhere: '  var v: f32 = 1.0;\n',
  }[from] || '  var v: f32 = 0.0;\n';
  return `${spots}${body}  if (${from === 'spots' ? 'true' : `${c.u('breakup')} > 0.0`}) { v = v * mix(1.0, spot, ${from === 'spots' ? '1.0' : `clamp(${c.u('breakup')}, 0.0, 1.0)`}); }
  return v;`;
}, ', s: vec3f, n: vec3f');

// The first lines of a step: the place "at" of the cell in space, and the place "s" on the surface nearest to it, which
// way it faces there ("n"). A cell further than "band" from the surface holds nothing: no one reads it.
const onSurface = (c, a) => `${fits(c) ? (c.read(c.grid + '_fb'), '') : ''}${place(c, a)}  if (layer >= ${a.n}) { return vec4f(0.0); }
  let h: f32 = length(size / ${a.n}.0);
  let f: vec4f = ${facing(c)}(vec2f(0.0), at);
  if (abs(f.w) > 2.0 * h || f.w >= ${NOTHING} * 0.5) { return vec4f(0.0); }
  let n: vec3f = f.xyz;
  let s: vec3f = at - n * f.w;
`;
// A place q near the surface, put back on it along the way it faces (one step: it is near).
const putBack = (c, q) => `${q} - ${facing(c)}(vec2f(0.0), ${q}).xyz * ${c.vol('volume')}(${q}).x`;

// What comes in, kept: the layer of the node before (if there is one) under the one this node makes.
const under = (c, v) => (c.layered('volume') && c.choice('from') !== 'layer' ? `max(${v}, clamp(${c.vol('volume', 'layer')}(s).x, 0.0, 1.0))` : v);

// The row "layer" of the volume of a surface node, out of its grid; the other rows are those of the volume that comes in.
const layerRow = (c) => `${fits(c) ? (c.read(c.grid + '_fb'), '') : ''}${boxed(c)}  let b: vec3f = clamp(p, lo, lo + size);
  if (distance(p, b) > 0.001) { return vec4f(0.0); }
  return vec4f(${c.grid}Vol(b).x);`;

const IN = [{ name: 'volume', type: 'volume', help: 'the shape it lies on: a Mesh In, a Shape 3D, an Extrude, a Volume Combine' },
  { name: 'source', type: 'volume', help: 'for "from: source": where it starts, inside this volume (a Shape 3D, Points to Volume of points that walk)' }];

export const surfaceFilter = {
  group: 'Volume', title: 'Surface Filter', layered: true,
  also: ['Blur', 'Dilate', 'Erode', 'Grow', 'Shrink', 'Spread', 'Soften', 'Texture blur', 'Surface blur', 'Weathering'],
  help: 'Blurs, grows or shrinks a mask over the surface of a shape, in space: it follows the shape round its edges and never bleeds through a thin wall. ' +
    'By itself it starts from "from" (the top, the edges, spots); behind another surface node it takes what that one made ("from: layer"). ' +
    'Put a Volume Surface behind it and wire its "layer" into a Blend or into "roughMap" of a Surface. The tab Box: its cells lie in a box around the shape.',
  in: IN,
  types: { out: 'volume' },
  params: {
    mode: { v: 'blur', choice: ['blur', 'grow', 'shrink'], help: '"blur" softens, "grow" spreads what is white, "shrink" eats it back' },
    radius: { v: 8, min: 0, max: 200, soft: [0, 40], px: true, help: 'how far it reaches over the surface, in pixels' },
    ...SEED, from: { ...SEED.from, v: 'layer' },
    resolution: RESOLUTION, ...BOXED,
  },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: (c0) => { const a = atlasOf(cellsOf(c0)); return [...fitSteps(c0), { to: '', size: a.size, atlas: atlasFor(a),
      body: (c) => { const seed = seedOf(c), mode = c.choice('mode'); return `${onSurface(c, a)}  let r: f32 = max(${c.u('radius')}, 0.0);
  let up: vec3f = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n.y) > 0.9);
  let t1: vec3f = normalize(cross(n, up));
  let t2: vec3f = cross(n, t1);
  var v: f32 = ${seed}(vec2f(0.0), s, n);
  var sum: f32 = v;
  var w: f32 = 1.0;
  for (var k: i32 = 0; k < 12; k++) {
    let ring: f32 = select(1.0, 0.5, (k & 1) == 1);
    let a: f32 = f32(k) * 0.5235988;
    let q0: vec3f = s + (t1 * cos(a) + t2 * sin(a)) * r * ring;
    let q: vec3f = ${putBack(c, 'q0')};
    if (distance(q, q0) > r * ring + h) { continue; } // (off the shape)
    let x: f32 = ${seed}(vec2f(0.0), q, ${facing(c)}(vec2f(0.0), q).xyz);
${mode === 'grow' ? '    v = max(v, x);' : mode === 'shrink' ? '    v = min(v, x);' : `    let g: f32 = exp(-2.0 * ring * ring);
    sum = sum + x * g;
    w = w + g;`}
  }
  return vec4f(${under(c, mode === 'blur' ? 'sum / w' : 'v')});`; } }]; },
  },
  out: { out: () => '' },
  volume: { through: 'volume', layer: layerRow },
  uses: ['rust that is soft at its edges, also round a corner', 'a worn edge made wider over the shape'],
};

export const surfaceFlow = {
  group: 'Volume', title: 'Surface Flow', layered: true,
  also: ['Drips', 'Streaks', 'Rust streaks', 'Run down', 'Wet', 'Rain', 'Weathering', 'Flow', 'Leak', 'Paint drips', 'Grime'],
  help: 'What "from" makes wet runs down over the surface of a shape, in streaks, and dries: rust streaks under edges, rain down a statue, paint that drips. ' +
    'It runs on with the time; on a flat top nothing runs. With "speed" 0 it only remembers what was put there, so points that walk (Surface Walk, through Points to Volume into "source") leave a trail. ' +
    'Put a Volume Surface behind it and wire its "layer" into a Blend or into "roughMap" of a Surface. The tab Box: its cells lie in a box around the shape.',
  in: IN,
  types: { out: 'volume' },
  params: {
    speed: { v: 120, min: 0, max: 2000, soft: [0, 400], help: 'how fast it runs down a wall, in pixels a second; slower on a gentle slope' },
    length: { v: 250, min: 1, max: 4000, soft: [10, 800], px: true, help: 'how far a streak reaches below where it starts, in pixels' },
    vary: { v: 0.6, min: 0, max: 1, help: 'how much the streaks differ in length from each other' },
    lanes: { v: 10, min: 1, max: 400, soft: [2, 60], px: true, help: 'how wide the streaks that differ are, in pixels' },
    dry: { v: 0, min: 0, max: 120, soft: [0, 20], help: 'in how many seconds what is wet dries up; 0 never' },
    ...SEED,
    resolution: RESOLUTION, ...BOXED,
  },
  state: {
    prec: 'f16',
    steps: (c0) => { const a = atlasOf(cellsOf(c0)); return [...fitSteps(c0), { to: '', size: a.size, atlas: atlasFor(a),
      body: (c) => { const seed = seedOf(c); c.read(c.grid); c.lib('noises'); return `${onSurface(c, a)}  let dt: f32 = U.dt;
  let fall: vec3f = ${DOWN} - n * dot(n, ${DOWN});
  let slope: f32 = length(fall);
  let way: vec3f = fall / max(slope, 0.000001);
  let run: f32 = max(${c.u('speed')}, 0.0) / U.cell * dt * slope;
  // Each streak its own length: a noise across the way it runs, the same all along it.
  let across: vec3f = s - way * dot(s, way);
  let own: f32 = mix(1.0, 0.15 + 1.7 * qnoise(across / max(${c.u('lanes')}, 0.05) + vec3f(31.7)), clamp(${c.u('vary')}, 0.0, 1.0));
  let keep: f32 = exp(-run / max(${c.u('length')} * own, 0.05)) * select(exp(-dt / ${c.u('dry')}), 1.0, ${c.u('dry')} <= 0.0);
  var was: f32 = ${c.grid}Raw(c).x;
  if (run > 0.0) {
    let q0: vec3f = s - way * run;
    was = ${c.grid}Vol(${putBack(c, 'q0')}).x;
  }
  let v: f32 = max(was * keep, ${seed}(vec2f(0.0), s, n));
  return vec4f(${under(c, 'clamp(v, 0.0, 1.0)')});`; } }]; },
  },
  out: { out: () => '' },
  volume: { through: 'volume', layer: layerRow },
  uses: ['rust streaks under the edges of a machine part', 'rain that runs down a statue', 'paint that drips from letters'],
};

// Points that crawl over a volume, between Points Begin and Points End: the crawlers of bbops' Surface Stamp, without a
// mesh. Each step a point is put on the surface, its speed is laid in the plane of the surface, pulled downhill and
// turned by a noise, and given its own speed again. The Points End moves it on.
export const surfaceWalk = {
  group: 'Points', title: 'Surface Walk',
  also: ['Crawl', 'Crawlers', 'Ants', 'Walk on surface', 'Stick to surface', 'Creep', 'Drips', 'Snails', 'Bugs', 'Surface stamp'],
  help: 'Lets points crawl over the surface of a volume, between Points Begin and Points End: ants over a model, drops that run down, paint that creeps. ' +
    'A point lands on the surface nearest to it, keeps to it and turns where it goes by a noise ("wander"); "fall" pulls it downhill. ' +
    'For the trail it leaves: Points to Volume behind the Points End, into "source" of a Surface Flow with "speed" 0 and "from: source".',
  in: [{ name: 'points', type: 'points', help: 'the points that walk' }, { name: 'volume', type: 'volume', help: 'the shape they walk over: a Mesh In, a Shape 3D, an Extrude' }],
  types: { out: 'points' },
  params: {
    speed: { v: 60, min: 0, max: 2000, soft: [0, 300], px: true, help: 'how fast they walk, in pixels a second' },
    wander: { v: 2, min: 0, max: 40, soft: [0, 10], help: 'how much they turn on their way: 0 goes straight on' },
    turns: { v: 60, min: 1, max: 2000, soft: [5, 300], px: true, help: 'how far apart the turns are, in pixels' },
    fall: { v: 0, min: 0, max: 1, help: 'how much they are pulled downhill: at 1 they run straight down as drops, slow down where it turns flat and stop at the bottom' },
    lift: { v: 0, min: -50, max: 200, soft: [0, 20], px: true, help: 'how far above the surface they walk, in pixels' },
    seed: { v: 0, min: 0, max: 1000, step: 1, help: 'another noise for the turns' },
  },
  out: { out: (c) => { if (!c.wired('volume')) return `  return ${c.pts('points')}(i);`; const sdf = c.vol('volume'); c.lib('noises'); return `  var q: Point = ${c.pts('points')}(i);
  if (q.age < 0.0) { return q; }
  let e: vec2f = vec2f(0.5, -0.5);
  var n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(q.pos + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(q.pos + vec3f(e.y, e.y, e.x)).x
    + vec3f(e.y, e.x, e.y) * ${sdf}(q.pos + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(q.pos + vec3f(e.x, e.x, e.x)).x;
  n = n / max(length(n), 0.000001);
  let d: f32 = ${sdf}(q.pos).x;
  if (d >= ${NOTHING} * 0.5) { return q; } // (no shape)
  q.pos = q.pos - n * (d - ${c.u('lift')});
  // Where it goes: the way it went, in the plane of the surface (a point that stands still takes one of its own).
  var go: vec3f = q.vel - n * dot(q.vel, n);
  if (length(go) < 0.0001) {
    let up: vec3f = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n.y) > 0.9);
    let t1: vec3f = normalize(cross(n, up));
    let a: f32 = rnd(i, 7u, 3u) * 6.2831853;
    go = t1 * cos(a) + cross(n, t1) * sin(a);
  }
  go = normalize(go);
  let fall: vec3f = ${DOWN} - n * dot(n, ${DOWN});
  go = normalize(go + fall * clamp(${c.u('fall')}, 0.0, 1.0) * 4.0 * ${c.dt} * max(${c.u('speed')}, 1.0) / max(${c.u('turns')}, 0.05));
  // A turn around the normal, by a noise along the way.
  let k: f32 = qnoise(q.pos / max(${c.u('turns')}, 0.05) + vec3f(f32(u32(max(${c.u('seed')}, 0.0))) * 13.7 + f32(i % 64u) * 0.37)) - 0.5;
  let turn: f32 = k * max(${c.u('wander')}, 0.0) * ${c.dt} * max(${c.u('speed')}, 0.0) / max(${c.u('turns')}, 0.05) * 6.0 * (1.0 - clamp(${c.u('fall')}, 0.0, 1.0)); // (a drop that only falls does not wander)
  go = go * cos(turn) + cross(n, go) * sin(turn);
  // Downhill a drop slows where the surface turns flat, and stops at the bottom.
  q.vel = (go - n * dot(go, n)) * max(${c.u('speed')}, 0.0) * mix(1.0, length(fall), clamp(${c.u('fall')}, 0.0, 1.0));
  return q;`; } },
  uses: ['ants that crawl over a model', 'drops that run down a bottle', 'paint that creeps over letters'],
};

export const SURFACE_NODES = { surfacefilter: surfaceFilter, surfaceflow: surfaceFlow, surfacewalk: surfaceWalk };
