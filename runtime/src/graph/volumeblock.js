// bbops live — a block that keeps a volume.
//
// Outside a block a volume is a function of a place and nothing is stored (volume.js). A Block End with "type" on
// volume is where it becomes a box of cells: every step it asks the volume that comes in at the middle of each cell and
// keeps the answer, and its Block Begin gives that back on the next step. What is wired between the two works on its own
// result, step after step: a shape that grows, wears away or leaves a trail, built from plain nodes (a Math or a Remap on
// a row of the volume, pervolume.js; a Noise in space; a Volume Combine).
//
// The two are engines of Block Begin and Block End (fronts.js), so the library has one pair for every type.
//
// The box is an atlas of slices, as a Volume Cache has. A cell holds
//
//   x  the row that is kept: the distance to the surface ("keep: distance"), or the density
//   y  the second at which the cell filled up (came inside the surface, or got a density above a half). An empty cell
//      catches up with now, six seconds a second: a cell at the surface that is out for a step or two and in again
//      (a sum on a distance does that) keeps its age, one that was empty for long is new when it fills
//   z  that same second, and in an empty cell that of the fullest cell beside it: the surface lies between a full cell
//      and an empty one, and read between the two it has to say when the full one was born
//   w  1 once the cell has been filled
//
// A full cell takes its second from what comes in (the row "born": how long ago the stuff at a place was born, with
// 0 where there was none, or where it comes from another shape). Mostly that is the cell itself one step ago; behind a Volume Advect
// it is the cell the stuff came from, so the age travels with what flows.
//
// The row "age" is how many seconds ago that was: 0 for what is new, more for what has been there long. A Ramp on it
// paints the growth in rings, a Remap makes old layers fade.
//
// Every other row is not kept: it goes through the block as the function it is, from "init" and the nodes between.
//
// STRAIGHTEN. A sum on a distance leaves something that is no true distance any more: it rises too fast in one place
// and too slowly in another, and left alone it grows steps and cliffs. With "straighten" on, every step pulls each cell
// a little towards a distance that rises by one per cell (from how fast it rose around that cell one step ago), keeps it
// within a few cells of the surface (further away it only has to be a safe step for a ray), and "smooth" evens it out
// with the six cells around it. That is what a level set needs to keep going, and it is cheap: six more looks at the box.

import { boxOf } from './box.js';
import { BOX, atlasOf, cellPlace, inBox } from './volume.js';

const BAND = 6; // cells
const AXES = [['x', 'vec3i(1, 0, 0)'], ['y', 'vec3i(0, 1, 0)'], ['z', 'vec3i(0, 0, 1)']];
const cellAt = (g, q) => `${g}Cell((${q}).xy, (${q}).z)`;
const dense = (c) => c.choice('keep') === 'density';
const RESOLUTION = { v: '64', choice: ['32', '48', '64', '96', '128', '192'], help: 'how sharp the volume in the block is: how many cells its box has each way. This is the number to raise when it looks coarse or blocky. Twice the number is eight times the work; a smaller box (tab Box) is sharper for free' };

// What Block End shows of this while it holds a volume (nodes.js adds them to it, hidden until then).
export const VOLUME_END = {
  resolution: RESOLUTION, // (first: the one number that says how sharp it all is)
  keep: { v: 'distance', choice: ['distance', 'density'], help: 'what the block remembers of the volume: the distance to its surface (a solid: for a Volume Surface, rays and points that collide), or its density (smoke: for a Volume Render). Every other row goes through the block without being kept' },
  straighten: { show: { keep: ['distance'] }, v: 'on', choice: ['on', 'off'], help: 'for "distance": pulls what it holds back towards a true distance every step, and keeps it near the surface. A sum on a distance (a Math that subtracts a noise) leaves steps and cliffs without it. "off" keeps exactly what comes in' },
  smooth: { show: { keep: ['distance'], straighten: ['on'] }, v: 0.3, min: 0, max: 1, port: false, help: 'for "straighten": how much the surface is evened out every step: round and soft at a high number, finer and rougher at a low one' },
  ...BOX,
};

// The six cells around q, whole: a${x} before it and b${x} after it on every axis.
const around = (g) => AXES.map(([x, e]) => `  let a${x}: vec4f = ${cellAt(g, `q - ${e}`)};
  let b${x}: vec4f = ${cellAt(g, `q + ${e}`)};
`).join('');
// What a cell holds besides its row: d is the row now, o the cell one step ago. (full: the test for "filled".)
const born = (c, full) => {
  const more = dense(c) ? '>' : '<';
  return `  let filled: bool = ${full('d')};
  let young: bool = ${c.u('fresh')} > 0.5 || o.w < 0.5;
  let birth: f32 = select(U.time, select(min(U.time, o.y + 0.1), U.time - clamp(${c.vol('source', 'born')}(at).x, 0.0, U.time), filled), !young);
  var near: vec4f = o;
${AXES.flatMap(([x]) => [`a${x}`, `b${x}`]).map((k) => `  if (${k}.x ${more} near.x) { near = ${k}; }`).join('\n')}
  let shown: f32 = select(select(near.z, U.time, young || near.w < 0.5), birth, filled);
`;
};
const step = (c, a) => {
  const g = c.grid, n = a.n, full = dense(c) ? (d) => `${d} > 0.5` : (d) => `${d} < 0.0`;
  if (!c.wired('source')) return '  return vec4f(0.0);';
  const head = `${cellPlace(c, a)}  if (layer >= ${n}) { return vec4f(0.0); }
  let q: vec3i = vec3i(c - tile * ${n}, layer);
  let o: vec4f = ${g}Raw(c);
${around(g)}`;
  // The first step holds what went into the Block Begin, and every later one what the block makes of that. So the
  // Begin only ever reads the box: a node that asks it many times (a Volume Measure) does not work out "init" each time.
  const begin = c.begin(), first = `${c.u('fresh')} > 0.5 || o.w < 0.5`;
  const row = (r, lo) => (begin ? `  var d: f32 = 0.0;
  if (${first}) { d = clamp(${begin.vol(r === 'density' ? 'startd' : 'start')}(at).x, ${lo}, 60000.0); } else { d = clamp(${c.vol('source', r)}(at).x, ${lo}, 60000.0); }
` : `  var d: f32 = clamp(${c.vol('source', r)}(at).x, ${lo}, 60000.0);
`);
  if (dense(c)) return `${head}${row('density', '0.0')}
${born(c, full)}  return vec4f(d, birth, shown, 1.0);`;
  if (c.choice('straighten') !== 'on') return `${head}${row('sdf', '-60000.0')}${born(c, full)}  return vec4f(d, birth, shown, 1.0);`;
  return `${head}  let h: vec3f = size / ${n}.0;
  let hm: f32 = min(h.x, min(h.y, h.z));
  let band: f32 = hm * ${BAND}.0;
${row('sdf', '-60000.0')}  if (!(${first})) {
    let len: f32 = length(vec3f(bx.x - ax.x, by.x - ay.x, bz.x - az.x) / (2.0 * h));
    d = d + sign(d) * (1.0 - min(len, 2.0)) * hm * 0.25;
    d = mix(d, (ax.x + bx.x + ay.x + by.x + az.x + bz.x) / 6.0, clamp(${c.u('smooth')}, 0.0, 1.0) * 0.25);
  }
  // Further out than the band a cell is a little more than its nearest neighbour: a distance that keeps growing, and
  // never more than the true one (0.57: a step along the diagonal of a cell). So a soft shadow and a ray see open
  // room around the shape, not a box of cells that all say "six cells away".
  if (d >= band && !(${first})) { d = min(min(ax.x, bx.x), min(min(ay.x, by.x), min(az.x, bz.x))) + hm * 0.57; }
  d = max(d, -band);
${born(c, full)}  return vec4f(d, birth, shown, 1.0);`;
};

export const volumeBlockBegin = {
  hidden: true, begin: true, pair: 'blockend', moves: true,
  group: 'Simulate', title: 'Block Begin',
  help: 'The start of a block that keeps a volume: it gives what its Block End held one step ago, and "init" on the very first step.',
  in: [{ name: 'init', type: 'volume', help: 'the volume the block starts from' }],
  types: { out: 'volume' },
  out: { out: () => '' },
  volume: {
    through: 'init',
    sdf: (c) => { const end = c.block(); return !end || end.choice('keep') === 'density' ? `  return ${c.vol('init')}(p);` : `  return ${end.vol('sdf')}(p);`; },
    rough: (c) => { const end = c.block(); return !end || end.choice('keep') === 'density' ? `  return ${c.vol('init')}(p);` : `  return ${end.vol('rough')}(p);`; },
    start: (c) => `  return ${c.vol('init')}(p);`, startd: (c) => `  return ${c.vol('init', 'density')}(p);`,
    density: (c) => { const end = c.block(); return !end || end.choice('keep') !== 'density' ? `  return ${c.vol('init', 'density')}(p);` : `  return ${end.vol('density')}(p);`; },
    age: (c) => { const end = c.block(); return !end ? '  return vec4f(0.0);' : `  if (${end.u('fresh')} > 0.5) { return vec4f(0.0); }\n  return ${end.vol('age')}(p);`; },
    born: (c) => { const end = c.block(); return !end ? '  return vec4f(0.0);' : `  if (${end.u('fresh')} > 0.5) { return vec4f(0.0); }\n  return ${end.vol('born')}(p);`; },
  },
};

export const volumeBlockEnd = {
  hidden: true, end: true, pair: 'blockbegin',
  group: 'Simulate', title: 'Block End',
  help: 'The end of a block that keeps a volume in a box of cells: its Block Begin gives that back on the next step.',
  in: [{ name: 'source', type: 'volume', help: 'what the block holds after this step' }],
  types: { out: 'volume' },
  params: {
    type: { v: 'volume', choice: ['color', 'mono', 'vector', 'volume'] },
    iterations: { v: 1, min: 1, max: 32, step: 1, port: false, help: 'how often the block runs in one step of 1/60 s' },
    ...VOLUME_END,
    fresh: { v: 1, hidden: true }, // 1 on the first step of the block, filled in by the runtime
  },
  state: {
    prec: 'f32',
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')); return [{ to: '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }), body: (c) => step(c, a) }]; },
  },
  out: { out: () => '' },
  volume: {
    through: 'source',
    sdf: (c) => (dense(c) ? `  return ${c.vol('source')}(p);` : `${inBox(c)}  return vec4f(${c.grid}Vol(b).x + length(p - b));`),
    // (the nearest cell: one look at the box, where "sdf" mixes eight)
    rough: (c) => (dense(c) ? `  return ${c.vol('source')}(p);` : `${inBox(c)}  let q: vec3i = vec3i(floor((b - lo) / size * ${+c.choice('resolution')}.0));
  return vec4f(${cellAt(c.grid, 'q')}.x + length(p - b));`),
    // (a solid: full inside the surface it holds now. Smoke: what the box holds, and none outside it.)
    density: (c) => (!dense(c) ? `  return vec4f(clamp(0.5 - ${c.solid()}(p).x, 0.0, 1.0));` : `${inBox(c)}  if (distance(p, b) > 0.001) { return vec4f(0.0); }
  return vec4f(${c.grid}Vol(b).x);`),
    // How many seconds ago this place filled up; 0 where it is empty or new.
    age: (c) => `${inBox(c)}  return vec4f(max(U.time - ${c.grid}Vol(b).z, 0.0));`,
    // For the block itself: how long ago the stuff at this place was born, 0 where there was none. Read from z, which the empty cells beside
    // a full one share, so what is carried along a flow does not get younger at its edges.
    born: (c) => `${inBox(c)}  let v: vec4f = ${c.grid}Vol(b);
  let there: bool = ${dense(c) ? 'v.x > 0.25' : 'v.x < 0.0'};
  return vec4f(select(0.0, max(U.time - v.z, 0.0), there));`,
  },
};
