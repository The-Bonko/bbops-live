// bbops live — volume nodes that look at the places around a place: Volume Blur and Volume Measure.
//
// A volume is a function of a place (volume.js). These two ask it more than once: at the place itself and a little
// further on each side. Right after a Block Begin or a Cache that is a few reads from a grid, and cheap. Behind a long
// chain of volume nodes the whole chain is worked out again for every one of those places: advice.js says so.
//
//   Volume Blur      one row becomes the mean of what lies around it: a shape gets rounder, a density softer. In a
//                    block (Block End with a volume) it spreads a little more every step: diffusion.
//   Volume Measure   what the shape is like at a place, as a number from 0 to 1 in the row "density": does it face
//                    up, is it an edge or a fold, a hollow, how thick it is, how high it lies, how far from another
//                    shape. A Math, a Remap or a Ramp on that row goes on with it.
//   Volume Advect    the volume a little further along a speed: every row is asked where it came from, 1/60 s back.
//                    In a block that is one step, so there it flows: it sinks, drifts, or follows a field.
//   Volume Lookup    a volume asked at another place than where you are: at the nearest place on the surface of a
//                    shape (a pattern that lies on the shape and reaches straight out from it), or at one height
//                    (columns that run up and down).

import { UNIT } from './box.js';
// (The rows are written out here: importing volume.js would close a circle of imports, and the studio then fails to load.)
const MOVED = ['sdf', 'color', 'velocity', 'density', 'id', 'heat', 'layer', 'look', 'age', 'born'];
import { ROWS } from './pervolume.js';

const num = (v) => (Number.isInteger(v) ? v + '.0' : String(v));
// How many times the volume before it is asked for one place.
export const ASKS = {
  volumeblur: (get) => (get('neighbours') === '26' ? 27 : 7),
  volumemeasure: (get) => ({ 'from above': 6, curvature: 7, hollow: 7, thickness: 7, height: 0, distance: 1, edges: 7 }[get('measure')] ?? 7),
};

const AROUND6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const AROUND26 = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).filter((v) => v.some(Boolean));

export const volumeBlur = {
  group: 'Volume', title: 'Volume Blur', also: ['Smooth', 'Soften', 'Diffuse', 'Diffusion', 'Round', 'Average', 'Neighbours', 'VDB Smooth', 'Reaction diffusion'],
  help: 'One row of a volume becomes the mean of what lies around each place. On the distance a shape gets rounder: corners go, dents fill. On the density smoke gets softer. In a block that keeps a volume it spreads a little further every step, as ink in water. It asks the volume before it 7 times (or 27): put it right behind a Block Begin or a Cache, not behind a long chain.',
  in: [{ name: 'volume', type: 'volume', help: 'the volume' }, { name: 'mask', type: 'mono', label: 'mask', takes: 'volume', help: 'where it works: a picture on the canvas, or a shape (inside it)' }],
  types: { out: 'volume' }, mask: false,
  params: {
    on: { v: 'distance', choice: Object.keys(ROWS), help: 'which row is blurred: "distance" rounds the shape, "density" softens smoke or the answer of a Volume Measure, "heat" and "colour" spread those' },
    radius: { port: true, v: 2, min: 0, max: 50, soft: [0, 10], help: 'how far around a place it looks, in % of the canvas height. In a block: no more than a few cells of its grid, or it skips what lies between' },
    neighbours: { v: '6', choice: ['6', '26'], help: 'how many places around it are asked: 6 is cheap, 26 is rounder and costs four times as much' },
    amount: { port: true, v: 1, min: 0, max: 1, help: 'how much of the blurred row comes through: 0 is the volume as it was' },
  },
  out: { out: () => '' },
  tinted: (node) => node.params?.on === 'colour',
  volume: {
    through: 'volume',
    ...Object.fromEntries(Object.entries(ROWS).map(([name, row]) => [row, (c) => {
      const src = (at) => `${c.vol('volume', row)}(${at})`;
      if (c.choice('on') !== name || !c.wired('volume')) return `  return ${src('p')};`;
      const all = c.choice('neighbours') === '26', list = all ? AROUND26 : AROUND6;
      // (a tent: the middle counts double per axis, so 26 neighbours are 4, 2 and 1 against 8, and 6 are 1 against 2)
      const w = (v) => (all ? 2 ** (3 - v.filter(Boolean).length) : 1), total = (all ? 8 : 2) + list.reduce((s, v) => s + w(v), 0);
      const mask = !c.wired('mask') ? '' : c.typeOf('mask') === 'volume' ? `${c.vol('mask', 'density')}(p).x` : `${c.in('mask', 'p.xy', 'p')}.x`;
      return `  let r: f32 = ${c.u('radius')} * ${UNIT};
  let here: vec4f = ${src('p')};
  var s: vec4f = here * ${num(all ? 8 : 2)};
${list.map((v) => `  s = s + ${src(`p + vec3f(${v.map(num).join(', ')}) * r`)}${w(v) === 1 ? '' : ` * ${num(w(v))}`};`).join('\n')}
  let soft: vec4f = s / ${num(total)};
  return mix(here, ${row === 'sdf' ? 'vec4f(soft.x)' : 'soft'}, clamp(${c.u('amount')}${mask ? ` * ${mask}` : ''}, 0.0, 1.0));`;
    }])),
  },
  uses: ['a letter with its corners melted round', 'ink that spreads through a block, a little every step'],
};

const MEASURES = ['from above', 'curvature', 'hollow', 'thickness', 'height', 'distance', 'edges'];
export const volumeMeasure = {
  group: 'Volume', title: 'Volume Measure', also: ['Normal', 'Curvature', 'Cavity', 'Occlusion', 'Thickness', 'Height', 'Slope', 'Facing', 'Edges', 'Snow', 'Rust', 'Analyze'],
  help: 'What a shape is like at each place, as a number from 0 to 1 in its row "density": whether it faces up (snow), is an edge or a fold, lies in a hollow (rust, dirt), how thick it is, how high it lies, how far it is from another shape. The shape itself goes through. Put a Remap or a Ramp behind it with "on: density": to "colour" it paints the shape, in the "b" of a Math in a block it says where the shape grows.',
  in: [{ name: 'volume', type: 'volume', help: 'the shape that is measured' }, { name: 'from', type: 'volume', help: 'for "distance": the shape the distance is counted from (the shape before it grew). Without one: the shape itself' }],
  types: { out: 'volume' },
  params: {
    measure: { v: 'from above', choice: MEASURES, help: '"from above": 1 where the surface faces up, 0.5 on a wall, 0 underneath. "curvature": 0.5 where it is flat, towards 1 on edges and points, towards 0 in folds. "hollow": 1 deep in a hole or a corner, 0 in the open. "thickness": 1 where the shape is thick, less where it is a thin sheet or a tip. "height": 0 at the bottom of the canvas, 1 at the top. "distance": 0 on the shape in "from", 1 at "radius" away from it. "edges": 0 on a flat side and in a fold, 1 on the edge of a right angle and more on a sharper one (clamped at 1): into "mask" of a Volume Combine on subtract it cuts only the edges (Edge Damage)' },
    radius: { port: true, v: 3, min: 0.1, max: 100, soft: [0.1, 20], show: { measure: MEASURES.filter((m) => m !== 'from above' && m !== 'height') }, help: 'how far around a place it looks, in % of the canvas height: the size of the edges, holes and sheets it finds, and for "distance" how far away gives 1' },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    density: (c) => {
      if (!c.wired('volume')) return '  return vec4f(0.0);';
      // ("hollow" and "thickness" look a radius away, and ask the rough distance: a box of cells answers that with one look)
      const how = c.choice('measure'), row = how === 'hollow' || how === 'thickness' ? 'rough' : 'sdf';
      const d = (at) => `${c.vol('volume', row)}(${at}).x`;
      if (how === 'height') return '  return vec4f(clamp(1.0 - p.y / U.grid.y, 0.0, 1.0));';
      const r = `  let r: f32 = max(${c.u('radius')}, 0.1) * ${UNIT};\n`;
      if (how === 'distance') return `${r}  return vec4f(clamp(${c.wired('from') ? `${c.vol('from')}(p).x` : d('p')} / r, 0.0, 1.0));`;
      // Which way the surface faces: the slope of the distance, over one cell (or the radius, where that is asked).
      const slope = (e) => `  let e: f32 = ${e};
  let g: vec3f = vec3f(${d('p + vec3f(e, 0.0, 0.0)')} - ${d('p - vec3f(e, 0.0, 0.0)')}, ${d('p + vec3f(0.0, e, 0.0)')} - ${d('p - vec3f(0.0, e, 0.0)')}, ${d('p + vec3f(0.0, 0.0, e)')} - ${d('p - vec3f(0.0, 0.0, e)')});
  let n: vec3f = g / max(length(g), 0.000001);\n`;
      if (how === 'from above') return `${slope(`0.5 * ${UNIT}`)}  return vec4f(clamp(0.5 - 0.5 * n.y, 0.0, 1.0));`;
      // The six around it lie further out than the place itself on an edge, and further in inside a fold.
      if (how === 'curvature') return `${r}  let mean: f32 = (${AROUND6.map((v) => d(`p + vec3f(${v.map(num).join(', ')}) * r`)).join(' + ')}) / 6.0;
  return vec4f(clamp(0.5 + (mean - ${d('p')}) / r * 1.5, 0.0, 1.0));`;
      // The same mean on an edge: a third of the radius further out than the place itself at a right angle, so three
      // times that is 1 there. (Volume Damage reads its edges so.)
      if (how === 'edges') return `${r}  let mean: f32 = (${AROUND6.map((v) => d(`p + vec3f(${v.map(num).join(', ')}) * r`)).join(' + ')}) / 6.0;
  return vec4f(clamp(3.0 * (mean - ${d('p')}) / r, 0.0, 1.0));`;
      // One step out along the normal: in the open that place is a whole step from the shape, in a hole it is not.
      if (how === 'hollow') return `${r}${slope('r * 0.25')}  return vec4f(clamp(1.0 - (${d('p + n * r')} - ${d('p')}) / r, 0.0, 1.0));`;
      // One step in: in a thick shape that place lies a whole step deep.
      return `${r}${slope('r * 0.25')}  return vec4f(clamp((${d('p')} - ${d('p - n * r')}) / r, 0.0, 1.0));`;
    },
  },
  uses: ['snow on what faces up', 'rust in the hollows of a shape, and growth only on its edges'],
};

// Where what is at p now was 1/60 s ago, in cells.
const cameFrom = (c) => c.fn('from', 'vec3f', () => {
  const field = !c.wired('velocity') ? '' : c.typeOf('velocity') === 'volume'
    ? `  v = v + ${c.vol('velocity', 'velocity')}(at).xyz / U.cell * ${c.u('strength')};\n`
    : `  v = v + vec3f(${c.in('velocity', 'p')}.xy, 0.0) * ${c.u('strength')} * ${UNIT};\n`;
  return `  var v: vec3f = vec3f(${c.u('x')}, ${c.u('y')}, ${c.u('z')}) * ${UNIT};
${field}  return at - v / 60.0;`;
}, ', at: vec3f');
export const volumeAdvect = {
  group: 'Volume', title: 'Volume Advect', also: ['Flow', 'Move', 'Drift', 'Wind', 'Sink', 'Drip', 'Carry', 'Transport', 'VDB Advect', 'Push'],
  help: 'Moves a volume along a speed: a little at a time, 1/60 s of it. Made for a block that keeps a volume (Block Begin and Block End): there it moves on at every step, so a shape sinks, drifts off or follows a field, and smoke is carried along. "x", "y" and "z" are one speed everywhere; "velocity" is a speed that differs per place: a Vector picture (a Noise "flow") pushes sideways on the canvas, a volume gives its own speed (the smoke of a Smoke 3D). Outside a block it only shifts the volume a hair. Put a Cache before a picture in "velocity": the block asks it at every cell.',
  in: [{ name: 'volume', type: 'volume', help: 'the volume that is moved' }, { name: 'velocity', type: 'vector', takes: 'volume', help: 'a speed that differs per place: a Vector picture (x and y on the canvas), or a volume with a speed of its own' }],
  types: { out: 'volume' },
  params: {
    x: { port: true, v: 0, min: -400, max: 400, soft: [-50, 50], help: 'how fast it goes to the right, in % of the canvas height a second' },
    y: { port: true, v: 0, min: -400, max: 400, soft: [-50, 50], help: 'how fast it goes down, in % of the canvas height a second (below 0: up)' },
    z: { port: true, v: 0, min: -400, max: 400, soft: [-50, 50], help: 'how fast it comes towards you, in % of the canvas height a second' },
    strength: { port: true, v: 10, min: -1000, max: 1000, soft: [0, 50], help: 'how much of "velocity" counts: for a Vector picture 1 in the picture is this many % of the canvas height a second; for a volume 1 is its own speed' },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    ...Object.fromEntries(MOVED.map((row) => [row, (c) => `  return ${c.vol('volume', row)}(${c.wired('volume') ? `${cameFrom(c)}(p.xy, p)` : 'p'});`])),
  },
  uses: ['a letter that sags and drips off its own feet', 'a trail that drifts away on a wind'],
};

// Where a Volume Lookup asks its volume for the place "at", in cells.
const lookedAt = (c) => c.fn('where', 'vec3f', () => {
  const how = c.choice('at');
  if (how === 'one height') return `  return vec3f(at.x, U.grid.y * ${c.u('level')} * 0.01, at.z);`;
  if (!c.wired('shape')) return '  return at;';
  const d = (q) => `${c.vol('shape')}(${q}).x`;
  return `  let e: f32 = 0.5 * ${UNIT};
  let g: vec3f = vec3f(${d('at + vec3f(e, 0.0, 0.0)')} - ${d('at - vec3f(e, 0.0, 0.0)')}, ${d('at + vec3f(0.0, e, 0.0)')} - ${d('at - vec3f(0.0, e, 0.0)')}, ${d('at + vec3f(0.0, 0.0, e)')} - ${d('at - vec3f(0.0, 0.0, e)')});
  let n: vec3f = g / max(length(g), 0.000001);
  return at - n * ${d('at')};`;
}, ', at: vec3f');
export const volumeLookup = {
  group: 'Volume', title: 'Volume Lookup', also: ['Project', 'Nearest point', 'Closest point', 'Extend', 'Sample', 'Along the normal', 'Columns', 'Foot'],
  help: 'Asks a volume at another place than where you are. "on the shape": at the nearest place on the surface of "shape", so a pattern lies on that shape and reaches straight out of it and into it (spots that become stems, a colour that stays with where something stands). "one height": at the same height everywhere, so the volume becomes columns that run up and down. It asks "shape" seven times: use a Cache or a Block Begin for it.',
  in: [{ name: 'volume', type: 'volume', help: 'the volume that is asked: a Noise in space, the smoke or the shape of another block' }, { name: 'shape', type: 'volume', help: 'the shape whose surface says where: not needed for "one height"' }],
  types: { out: 'volume' },
  params: {
    at: { v: 'on the shape', choice: ['on the shape', 'one height'], help: '"on the shape": the nearest place on the surface of "shape". "one height": the place at "level", straight above or below you' },
    level: { port: true, show: { at: ['one height'] }, v: 50, min: -100, max: 200, soft: [0, 100], help: 'for "one height": the height that is asked, in % of the canvas height from the top' },
  },
  out: { out: () => '' },
  volume: {
    ...Object.fromEntries(MOVED.map((row) => [row, (c) => `  return ${c.vol('volume', row)}(${c.wired('volume') ? `${lookedAt(c)}(p.xy, p)` : 'p'});`])),
  },
  uses: ['spots of a noise on a letter that grow out into stems', 'drips that each run straight down from a spot of a noise'],
};
