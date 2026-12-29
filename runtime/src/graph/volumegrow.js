// bbops live — Volume Grow: a solid that grows, drips, melts or wears away as time runs.
//
// The node keeps a box of cells (an atlas, as a Volume Cache does) with, in every cell, the distance to the surface as
// it is now. Each step the surface moves a little along its own normal, at a speed "f" that the mode chooses per place
// (a level set: d' = d - f |grad d| dt), and the cell is pulled back towards a true distance (|grad d| = 1), so a ray
// can keep marching it. One pass, seven looks at the box, one look at the shape that went in.
//
//   x  the distance now, kept within "band" cells of the surface (further away it only has to be a safe step)
//   y  the distance to the shape that went in: how far a place is from where the growth began
//   z  how crowded it is here: 1 inside the solid, and it spreads and fades into the room around it ("avoid")
//   w  1 once the cell has been filled
//
// What grows is a pattern that stands still in space, and the surface walks into it:
//   coral     tubes where two noises both pass zero: branches that fork
//   mushroom  spots on the shape: a thin stem out of each, and a wider cap at the end of "reach"
//   drip      spots under the shape that run straight down, each its own length
//   branches  no pattern: it grows everywhere, but slower where it is crowded, so bumps run ahead and become
//             branches that keep away from each other ("avoid" does the same for coral, mushrooms and drips)
//   melt      the shape becomes a thick liquid (see MELT below)
//   erode     a noise eats into the shape, up to "reach" deep
// The time starts when the project starts: back at the start, the shape is as it went in.

import { UNIT, boxOf } from './box.js';
import { BOX, atlasOf, cellPlace, inBox } from './volume.js';

const BAND = 6; // cells
const AXES = [['x', 'vec3i(1, 0, 0)'], ['y', 'vec3i(0, 1, 0)'], ['z', 'vec3i(0, 0, 1)']];
const cellAt = (g, q) => `${g}Cell((${q}).xy, (${q}).z)`;
const grows = (c) => !['melt', 'erode'].includes(c.choice('mode'));
const avoids = (c) => grows(c) && (c.choice('mode') === 'branches' || c.has('avoid'));

// How fast the surface moves outwards at a place, in cells a second, as "f". It has: at (the place), far (y: how far
// from the shape), away (the direction away from the shape), nrm (the normal now), reach, wide (the size of the pattern).
const SPEEDS = {
  coral: (c) => `  let n1: f32 = spone(at / wide + off, 0.0, 21u, false);
  let n2: f32 = spone(at / wide - off.zxy, 0.0, 22u, false);
  let tube: f32 = 1.0 - smoothstep(thick * 0.1, thick * 0.5, max(abs(n1), abs(n2)));
  var f: f32 = tube * (1.0 + ${c.u('up')} * max(-nrm.y, 0.0)) * (1.0 - smoothstep(reach * 0.55, reach, far)); // (it slows down long before the end, so it comes to rest and does not stop dead)
`,
  mushroom: (c) => `  let foot: vec3f = at - away * far; // where on the shape this place stands
  let n1: f32 = spone(foot / wide + off, 0.0, 21u, false) * 0.5 + 0.5;
  let top: f32 = smoothstep(0.55, 0.75, far / reach);
  let spot: f32 = smoothstep(1.0 - thick * mix(0.45, 1.3, top), 1.0 - thick * mix(0.3, 1.1, top), n1);
  var f: f32 = spot * mix(1.0, 0.6, top) * (1.0 - smoothstep(reach * 0.85, reach, far)) * mix(1.0, max(-away.y, 0.0), clamp(${c.u('up')}, 0.0, 1.0));
`,
  drip: () => `  let n1: f32 = spone(vec3f(at.x, 0.0, at.z) / wide + off, 0.0, 21u, false) * 0.5 + 0.5;
  let spot: f32 = smoothstep(1.0 - thick * 0.6, 1.0 - thick * 0.4, n1);
  let run: f32 = reach * (0.3 + 0.7 * fract(n1 * 37.0));
  var f: f32 = spot * step(0.0, away.y - 0.2) * (1.0 - smoothstep(run * 0.85, run, far));
`,
  erode: () => `  let n1: f32 = spone(at / wide + off, 0.0, 21u, false) * 0.5 + 0.5;
  var f: f32 = -smoothstep(1.0 - thick * 1.2, 1.0 - thick * 0.4, n1) * (1.0 - smoothstep(reach * 0.8, reach, -far));
`,
  branches: (c) => `  let n1: f32 = spone(at / wide + off, 0.0, 21u, false) * 0.5 + 0.5;
  var f: f32 = (0.35 + 0.65 * n1) * (1.0 + ${c.u('up')} * max(-nrm.y, 0.0)) * (1.0 - smoothstep(reach * 0.8, reach, far));
`,
};

// MELT. A level set that is pushed down loses its volume, so melting keeps something else: how full every cell is
// (z, 0 to 1). Each step a cell gives part of what it holds to the cell below, as far as that has room, and, where it
// rests on something (a full cell, the floor, the bottom of the box), part of what it has more than a neighbour beside
// it to that neighbour. Every gift is taken from one cell and given to another by the same rule, so the amount never
// changes: the shape slumps, runs out and ends as a puddle with the same volume. A cell inside "floor" is closed
// (w = 2). The distance (x) is made from the fill: at the surface from how full the cell is, further away one cell more
// than the nearest neighbour. ("from how full": that of the cell and the six around it, or the surface shows steps.)
const K = ['U', 'D', 'L', 'R', 'F', 'B'];
const meltStep = (c, a) => {
  const g = c.grid, n = a.n, shut = c.wired('floor') ? `${c.vol('floor')}(at).x < 0.0` : 'false';
  const cell = (name, e) => `  let q${name}: vec3i = q + ${e};
  let in${name}: bool = min(q${name}.x, min(q${name}.y, q${name}.z)) >= 0 && max(q${name}.x, max(q${name}.y, q${name}.z)) < ${n}; // (written out: GLSL compares no vectors)
  let c${name}: vec4f = ${cellAt(g, `q${name}`)};
  let open${name}: bool = in${name} && c${name}.w < 1.5;
  let m${name}: f32 = select(0.0, c${name}.z, open${name});
`;
  const SIDES = [['L', 'vec3i(-1, 0, 0)'], ['R', 'vec3i(1, 0, 0)'], ['F', 'vec3i(0, 0, -1)'], ['B', 'vec3i(0, 0, 1)']];
  return `${cellPlace(c, a)}  if (layer >= ${n}) { return vec4f(0.0); }
  let q: vec3i = vec3i(c - tile * ${n}, layer);
  let h: vec3f = size / ${n}.0;
  let hm: f32 = min(h.x, min(h.y, h.z));
  let band: f32 = hm * ${BAND}.0;
  let shape: f32 = clamp(${c.vol('volume')}(at).x, -60000.0, 60000.0);
  let closed: bool = ${shut};
  let o: vec4f = ${g}Raw(c);
  if (o.w < 0.5 || U.time <= U.dt * 1.5) { return vec4f(clamp(shape, -band, band), shape, select(clamp(0.5 - shape / hm, 0.0, 1.0), 0.0, closed), select(1.0, 2.0, closed)); }
  if (closed) { return vec4f(band, shape, 0.0, 2.0); }
  let pace: f32 = min(U.dt * max(${c.u('speed')}, 0.0) * 0.01 * U.grid.y / hm, 1.0);
  let m: f32 = o.z;
${cell('U', 'vec3i(0, -1, 0)')}${cell('D', 'vec3i(0, 1, 0)')}  let rest: f32 = select(1.0, smoothstep(0.6, 0.95, mD), openD); // how much this cell rests on something
  var now: f32 = m;
  if (openD) { now -= min(m, 1.0 - mD) * 0.5 * pace; }
  if (openU) { now += min(mU, 1.0 - m) * 0.5 * pace; }
${SIDES.map(([s, e]) => `${cell(s, e)}${cell(s + 'D', `${e} + vec3i(0, 1, 0)`)}  if (open${s}) {
    let rest${s}: f32 = select(1.0, smoothstep(0.6, 0.95, m${s}D), open${s}D);
    now += (max(m${s} - m, 0.0) * rest${s} - max(m - m${s}, 0.0) * rest) * 0.125 * pace * ${c.u('runny')};
  }
`).join('')}  now = clamp(now, 0.0, 1.0);
  // The distance. In a cell that is partly full the surface lies as high as it is full; an empty cell is one cell
  // further out than its nearest neighbour, a full one one cell further in. So a slope is smooth: the fill of the top
  // cell of every column says where the surface is, to a fraction of a cell. (Closed cells and the wall do not count.)
  // (Up and down count for a whole cell, sideways for more: along a column the fill says exactly where the surface is,
  // and a neighbour beside it that counted as much would put a ridge wherever the surface passes into the next layer.)
  var lowest: f32 = band;
  var highest: f32 = -band;
${K.map((k) => `  if (open${k}) { lowest = min(lowest, c${k}.x + hm * ${'UD'.includes(k) ? '1.0' : '1.6'}); highest = max(highest, c${k}.x - hm * ${'UD'.includes(k) ? '1.0' : '1.6'}); }
`).join('')}  var d: f32 = (0.5 - now) * hm;
  if (now <= 0.002) { d = max(lowest, 0.5 * hm); }
  if (now >= 0.998) { d = min(highest, -0.5 * hm); }
  return vec4f(clamp(d, -band, band), shape, now, 1.0);`;
};

const step = (c, a) => {
  if (c.choice('mode') === 'melt') return meltStep(c, a);
  const g = c.grid, mode = c.choice('mode'), n = a.n, shy = avoids(c); c.lib('space'); c.lib('spaceone');
  return `${cellPlace(c, a)}  if (layer >= ${n}) { return vec4f(0.0); }
  let q: vec3i = vec3i(c - tile * ${n}, layer);
  let h: vec3f = size / ${n}.0;
  let hm: f32 = min(h.x, min(h.y, h.z));
  let band: f32 = hm * ${BAND}.0;
  let shape: f32 = clamp(${c.vol('volume')}(at).x, -60000.0, 60000.0);
  let o: vec4f = ${g}Raw(c);
  if (o.w < 0.5 || U.time <= U.dt * 1.5) { return vec4f(max(shape, -band), shape, 0.0, 1.0); }
  let dt: f32 = U.dt * max(${c.u('speed')}, 0.0) * 0.01 * U.grid.y / hm; // (speed: % of the canvas height a second; here in cells of the box)
  if (dt <= 0.0) { return vec4f(o.x, shape, o.z, 1.0); }
${AXES.map(([x, e]) => `  let a${x}: vec4f = ${cellAt(g, `q - ${e}`)};
  let b${x}: vec4f = ${cellAt(g, `q + ${e}`)};
`).join('')}  let grad: vec3f = vec3f(bx.x - ax.x, by.x - ay.x, bz.x - az.x) / (2.0 * h);
  let len: f32 = length(grad);
  let nrm: vec3f = grad / max(len, 0.0001);
  let og: vec3f = vec3f(bx.y - ax.y, by.y - ay.y, bz.y - az.y) / (2.0 * h);
  let away: vec3f = og / max(length(og), 0.0001);
  let far: f32 = o.y;
  let reach: f32 = max(${c.u('reach')} * ${UNIT}, hm);
  let wide: f32 = max(${c.u('scale')} * ${UNIT}, hm);
${mode === 'branches' ? '' : `  let thick: f32 = clamp(${c.u('amount')}, 0.01, 1.0);
`}  let off: vec3f = vec3f(${c.u('seed')} * 13.7 + 3.1, ${c.u('seed')} * 7.3 + 9.2, ${c.u('seed')} * 3.9 + 1.7);
${SPEEDS[mode](c)}${shy ? `  // How crowded it is a little ahead of the surface: in a hollow or near another branch more than at a tip.
  let ahead: f32 = ${g}Vol(at + nrm * hm * 3.0).z;
  f = f * (1.0 - clamp(${mode === 'branches' ? (c.has('avoid') ? `max(${c.u('avoid')}, 0.5)` : '0.5') : c.u('avoid')}, 0.0, 1.0) * smoothstep(0.12, 0.3, ahead));
` : ''}  var d: f32 = o.x;
  f = f * (1.0 - smoothstep(hm * 2.0, hm * 4.0, o.x)); // (only at the surface: further out the pattern would dent the distance, and a soft shadow shows that as wisps)
${`  d = d - clamp(f * dt, -0.45, 0.45) * hm * min(len, 1.5);
`}  // Back towards a true distance, and a little smoother (a level set left alone grows steps and cliffs).
  d = d + sign(d) * (1.0 - min(len, 2.0)) * hm * 0.25;
  let mean: f32 = (ax.x + bx.x + ay.x + by.x + az.x + bz.x) / 6.0;
  d = mix(d, mean, clamp(${c.u('smooth')}, 0.0, 1.0) * 0.25);
${grows(c) ? '  d = min(d, shape); // the shape itself stays\n' : '  d = max(d, shape); // nothing is added\n'}${shy ? `  // Crowded: 1 inside, and outside the mean of the cells around it, fading over about half a "scale".
  let fade: f32 = 1.0 - 1.0 / (6.0 * pow(max(wide / hm * 0.35, 1.5), 2.0));
  let crowd: f32 = select((ax.z + bx.z + ay.z + by.z + az.z + bz.z) / 6.0 * fade, 1.0, d < 0.0);
` : '  let crowd: f32 = 0.0;\n'}  // Further out than the band: a little more than the nearest neighbour, so the distance keeps growing (see volumeblock.js).
  if (o.x >= band) { d = min(min(ax.x, bx.x), min(min(ay.x, by.x), min(az.x, bz.x))) + hm * 0.57; }
  return vec4f(max(d, -band), shape, crowd, 1.0);`;
};

export const volumeGrow = {
  hidden: true, // the library offers the recipe Volume Grow (growrecipe.js), which has every kind from blocks: this node is its motor for "melt", and what older graphs hold
  moves: true,
  rests: 'rest', // (after "rest" seconds its steps are left out: compile.js)
  group: 'Volume', title: 'Volume Grow', also: ['Growth', 'Coral', 'Mushroom', 'Drip', 'Melt', 'Erode', 'Level set', 'Sculpt over time', 'Organic', 'Accretion', 'Stalactite', 'Fungus', 'Moss'],
  help: 'A solid that changes as time runs: coral or mushrooms grow out of it, it drips, it melts, or it is eaten away. It keeps the shape in a box of cells and moves its surface a little every step, so it has a memory: at the start of the time it is the shape that went in. ' +
    'Wire a Shape 3D, an Extrude of a Text or a Mesh In into "volume", and a Volume Surface with a Shade, or a Studio Look, behind it. It is as sharp as its cells: make the box (tab Box) no larger than what grows needs.',
  in: [{ name: 'volume', type: 'volume', help: 'the solid that it starts from' },
    { name: 'floor', type: 'volume', help: 'for "melt": what the melt cannot run into and comes to rest on, a floor or a bowl. Join it to the result with a Volume Combine to see it' }],
  types: { out: 'volume' },
  params: {
    mode: { v: 'coral', fixed: true, choice: ['coral', 'branches', 'mushroom', 'drip', 'melt', 'erode'], help: '"coral": tubes that fork, along a pattern. "branches": no pattern, it grows where there is room, so branches form by themselves and keep away from each other. "mushroom": stems with a cap. "drip": strands that run down from under the shape. "melt": the shape becomes a thick liquid that runs out into a puddle, and keeps its volume. "erode": a noise eats into it' },
    speed: { v: 6, min: 0, max: 100, soft: [0, 30], help: 'how fast it goes, in % of the canvas height a second. At 0 it stands still as it is' },
    reach: { v: 18, min: 0.5, max: 200, soft: [2, 60], when: { mode: ['coral', 'branches', 'mushroom', 'drip', 'erode'] }, help: 'how far it grows from the shape, or eats into it, in % of the canvas height' },
    scale: { v: 9, min: 0.5, max: 200, soft: [2, 40], when: { mode: ['coral', 'branches', 'mushroom', 'drip', 'erode'] }, help: 'how large the pattern is that it grows along, in % of the canvas height: the distance between branches, stems or drips' },
    amount: { v: 0.35, min: 0.01, max: 1, when: { mode: ['coral', 'mushroom', 'drip', 'erode'] }, help: 'how thick and how many: thin branches or few spots at a low number' },
    up: { v: 0.5, min: 0, max: 1, when: { mode: ['coral', 'branches', 'mushroom'] }, help: 'how much it prefers to grow upwards. Mushrooms at 1 only stand on top of the shape' },
    avoid: { v: 0, wakes: true, min: 0, max: 1, when: { mode: ['coral', 'branches', 'mushroom', 'drip'] }, help: 'how much what grows keeps away from itself: it slows down where it is crowded (in a hollow, near another branch), so branches stay apart. "branches" always has at least half of it' },
    runny: { v: 1, min: 0, max: 1, when: { mode: ['melt'] }, help: 'how easily the melt runs out sideways: at 1 it ends as a flat puddle, at a low number it stays a heap for long' },
    smooth: { v: 0.5, min: 0, max: 1, when: { mode: ['coral', 'branches', 'mushroom', 'drip', 'erode'] }, help: 'how much the surface is evened out every step: round and soft at a high number, finer and rougher at a low one' },
    seed: { v: 0, min: 0, max: 1000, step: 1, when: { mode: ['coral', 'branches', 'mushroom', 'drip', 'erode'] }, help: 'another number is another pattern' },
    rest: { v: 0, wakes: true, min: 0, max: 600, soft: [0, 60], help: 'after so many seconds it stops and holds what it has: once it has grown, the picture after it no longer has to be worked out again every step, which makes a still scene almost free. 0: it never stops, and keeps evening out its surface' },
    tint: { tab: 'Colour', v: [1, 0.361, 0.2], when: { mode: ['coral', 'branches', 'mushroom', 'drip'] }, help: 'the colour of what has grown' },
    tintAmount: { tab: 'Colour', label: 'tint amount', v: 0, wakes: true, min: 0, max: 1, when: { mode: ['coral', 'branches', 'mushroom', 'drip'] }, help: 'how much of that colour what has grown gets, more the further from the shape. At 0 it has the colour of the shape' },
    resolution: { v: '96', choice: ['32', '48', '64', '96', '128', '192', '256', '384'], live: '192', help: 'how many cells the box has each way: more is sharper, and eight times the work for twice the number. Past 192 it is render only: the studio plays 192 on target Render, and a render works it out in full (another size grows another coral, so the proxy differs)' }, ...BOX,
  },
  state: {
    prec: 'f32',
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')); return [{ to: '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }), body: (c) => step(c, a) }]; },
  },
  out: { out: () => '' },
  tinted: (node) => grows({ choice: () => node.params?.mode ?? 'coral' }) && (node.params?.tintAmount ?? 0) > 0,
  volume: {
    through: 'volume',
    sdf: (c) => `${inBox(c)}  return vec4f(${c.grid}Vol(b).x + length(p - b));`,
    color: (c) => (grows(c) && c.has('tintAmount') ? `  let base: vec4f = ${c.vol('volume', 'color')}(p);
  let far: f32 = ${c.vol('volume')}(p).x;
  let t: f32 = smoothstep(0.0, max(${c.u('reach')} * ${UNIT}, 0.001) * 0.6, far) * ${c.u('tintAmount')};
  return vec4f(mix(base.rgb, ${c.u('tint')}, t), max(base.a, t));` : `  return ${c.vol('volume', 'color')}(p);`),
  },
};
