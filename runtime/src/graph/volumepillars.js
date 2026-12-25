// bbops live — Volume Pillars: a field of pillars that stand on the floor, one per cell of a grid, as high as a picture
// is bright at that cell. A photo becomes a city, a Noise a landscape of columns, a Spectrum a wall of bars.
//
// It is a solid as any other: a distance at every place, so a Volume Surface finds it, a Shade lights it and casts its
// shadows and its occlusion. A place asks the pillar of its own cell and the eight around it (nine reads of "height");
// (each a read of a grid: what it reads is kept once per cell, pillarsKept below) a pillar further away is at least a cell away, so the distance is held at a cell, unless the place is higher than any
// pillar can be: then it may step down to the tallest there can be at once.
// (After a city of Inigo Quilez that walks a grid cell by cell: the idea of one solid per cell that reads a picture, not
// the code. Here a ray marches; the cells give it the room to.)

import { UNIT } from './box.js';
import { PLACE, MATERIAL, ownLook, shapeId, GLOW, glowRow } from './volume.js';

const FAR = '1000000000.0';
// (the cell a place is in, and where in the picture that cell reads)
const head = (c) => `  let n: f32 = max(floor(${c.u('count')} + 0.5), 1.0);
  let span: f32 = max(${c.u('size')}, 0.1) * ${UNIT};
  let cs: f32 = span / n;
  let q: vec3f = w3 - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  let tall: f32 = max(${c.u('height')}, 0.0) * ${UNIT};
  let low: f32 = clamp(${c.u('low')}, 0.0, 1.0);
  let home: vec2f = floor(vec2f(q.x, -q.z) / cs + vec2f(n * 0.5));
`;
// the picture at the middle of cell (i, j): left to right is x, top to bottom is far to near
const read = (c, input, cell) => c.in(input, `U.grid * (${cell} + vec2f(0.5)) / n`);

const pillars = (c) => c.fn('pillars', 'vec4f', () => {
  const round = c.choice('form') !== 'square';
  return `${head(c)}  var best: f32 = ${FAR};
  var won: vec2f = clamp(home, vec2f(0.0), vec2f(n - 1.0));
  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) {
      let cell: vec2f = clamp(home + vec2f(f32(i), f32(j)), vec2f(0.0), vec2f(n - 1.0));
      let v: f32 = clamp(${read(c, 'height', 'cell')}.x, 0.0, 1.0);
      let hgt: f32 = max(mix(low, 1.0, v) * tall, 0.001);
      let mid: vec2f = (cell + vec2f(0.5) - vec2f(n * 0.5)) * cs;
      let r: f32 = cs * 0.5 * clamp(${c.u('fill')}, 0.05, 1.0);
      let edge: f32 = min(clamp(${c.u('round')}, 0.0, 1.0) * r, hgt * 0.5);
      let o: vec3f = vec3f(q.x - mid.x, q.y + hgt * 0.5, -q.z - mid.y);
${round ? `      let e: vec2f = vec2f(length(o.xz) - r + edge, abs(o.y) - hgt * 0.5 + edge);
      let d: f32 = length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - edge;` : `      let e: vec3f = abs(o) - vec3f(r, hgt * 0.5, r) + vec3f(edge);
      let d: f32 = length(max(e, vec3f(0.0))) + min(max(e.x, max(e.y, e.z)), 0.0) - edge;`}
      if (d < best) { best = d; won = cell; }
    }
  }
  let inside: bool = min(home.x, home.y) >= 0.0 && max(home.x, home.y) <= n - 1.0;
  // A pillar outside the nine is outside the block of three by three cells, and stands back from the edge of its own cell:
  // so it is at least a cell plus the way to the nearest side of this cell plus that gap away (a ray goes from cell to cell
  // in fewer steps, and needs nine reads less often).
  let inCell: vec2f = vec2f(q.x, -q.z) / cs + vec2f(n * 0.5) - home;
  let side: f32 = min(min(inCell.x, 1.0 - inCell.x), min(inCell.y, 1.0 - inCell.y));
  let held: f32 = cs * (1.0 + side + 0.5 * (1.0 - clamp(${c.u('fill')}, 0.05, 1.0)));
  // (above the tallest a pillar can be, or below the floor they stand on, a ray may go straight to that plane)
  let cap: f32 = select(${FAR}, max(held, max(-q.y - tall, q.y)), inside);
  return vec4f(min(best, cap), won, 0.0);`;
}, ', w3: vec3f');

export const volumePillars = {
  group: 'Volume', title: 'Volume Pillars', gizmo: { kind: 'space' },
  also: ['Pillars', 'Columns', 'City', 'Skyline', 'Bars 3D', 'Height field', 'Heightfield', 'Pin art', 'Pin screen', 'Blocks', 'Voxels', 'Lego', '3D bar chart', 'Equalizer 3D'],
  help: 'A field of pillars standing on the floor, one per cell of a grid, each as high as "height" is bright at its cell: a photo becomes a city of columns, a moving Noise a landscape that rises and falls, a Spectrum a wall of bars. ' +
    '"color" gives every pillar the colour of a picture at its cell. It is a solid as any other: behind it a Volume Surface and a Shade, with shadows and occlusion. What it reads is kept once per cell, so a heavy Noise costs no more than a picture. With many pillars, set the Volume Surface to grid "picture": a coarser grid blurs their many edges into each other.',
  topics: ['3D>volumenoise'], after: ['volumesurface', 'shade', 'volumecombine', 'volumedisplace'],
  icon: '<path d="M3 21h18"/><path d="M5 21v-6h3v6M10 21V8h3v13M15 21v-9h3v9"/>',
  uses: ['a photo or a logo as a city of pillars that rise one by one', 'a landscape of columns driven by a Noise or the music'],
  in: [
    { name: 'height', type: 'mono', default: 'vec4f(0.5)', help: 'how high each pillar stands: white is "height", black is "low". It is read at the middle of each cell' },
    { name: 'color', type: 'color', help: 'the colour of each pillar, read at the middle of its cell: wire the same picture in and the city has its colours' },
  ],
  types: { out: 'volume' }, tinted: true, // (its row "color" is always read: a picture wired into "color" is no shape the compiler can see)
  params: {
    count: { v: 32, min: 1, max: 256, soft: [4, 96], step: 1, help: 'how many pillars across, and as many deep' },
    size: { v: 100, min: 1, max: 1000, soft: [10, 300], help: 'how wide and deep the whole field is, in % of the canvas height' },
    height: { v: 40, min: 0, max: 400, soft: [0, 100], help: 'how high a pillar stands where "height" is white, in % of the canvas height' },
    low: { v: 0.02, min: 0, max: 1, help: 'how high a pillar stands where "height" is black, as a part of "height"' },
    fill: { v: 0.8, min: 0.05, max: 1, help: 'how much of its cell a pillar fills: 1 touches its neighbours' },
    form: { v: 'round', choice: ['round', 'square'], help: '"round": columns. "square": blocks' },
    round: { v: 0.15, min: 0, max: 1, help: 'rounds the edges, as a part of the width of a pillar' },
    ...PLACE,
    colour: { tab: 'Look', wakes: true, late: true, label: 'color', v: [0.8, 0.8, 0.8], help: 'the colour of the pillars when nothing is wired into "color"' },
    ...MATERIAL,
    glow: GLOW,
  },
  out: { out: () => '' },
  volume: {
    sdf: (c) => `  return vec4f(${pillars(c)}(p.xy, p).x);`,
    heat: glowRow((c) => `  return vec4f(${pillars(c)}(p.xy, p).x);`),
    color: (c) => (c.wired('color') ? `  let n: f32 = max(floor(${c.u('count')} + 0.5), 1.0);
  let cell: vec2f = ${pillars(c)}(p.xy, p).yz;
  let s: vec4f = ${read(c, 'color', 'cell')};
  return vec4f(s.rgb / max(s.a, 0.0001), 1.0);` : c.has('colour') ? `  return vec4f(${c.u('colour')}, 1.0);` : '  return vec4f(0.0);'),
    look: ownLook,
    id: shapeId,
    own: (c) => `  return vec4f(p - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT}), 1.0);`,
    frame: (c) => `  return vec4f(p - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT}), 1.0);`,
  },
};

// What a pillar reads, kept: every cell of the grid of "count" holds the picture at its own middle, worked out once per
// step instead of nine times for every step of every ray. Put in before compiling (resolvePillars, compile.js).
export const pillarsKept = {
  hidden: true, group: 'Volume', title: 'Kept Pillars', help: 'The height or the colour of a Volume Pillars, read once per cell.',
  in: [{ name: 'source', help: 'what the pillars read' }], types: { out: { from: 'source' } },
  params: { count: { v: 32, min: 1, max: 256, step: 1, help: 'how many cells across, as on the Volume Pillars' } },
  hold: { prec: 'f16', scale: () => 1, steps: [
    { to: '', body: (c) => `  let n: f32 = max(floor(${c.u('count')} + 0.5), 1.0);
  let cell: vec2f = clamp(floor(p / U.grid * n), vec2f(0.0), vec2f(n - 1.0));
  return ${c.in('source', 'U.grid * (cell + vec2f(0.5)) / n')};` },
  ] },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};
export function resolvePillars(graph) {
  const nodes = graph?.nodes || {}, list = (graph?.wires || []).filter((w) => (w.to[1] === 'height' || w.to[1] === 'color') && nodes[w.to[0]]?.type === 'volumepillars' && !nodes[w.to[0]].bypass);
  if (!list.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: graph.wires.filter((w) => !list.includes(w)) };
  for (const w of list) {
    const of = w.to[0], id = `${of}_${w.to[1]}_kept`, { count } = nodes[of].params || {};
    out.nodes[id] = { type: 'pillarskept', twin: of, x: nodes[of].x, y: nodes[of].y, params: count === undefined ? {} : { count } };
    out.wires.push({ from: w.from, to: [id, 'source'] }, { from: [id, 'out'], to: w.to }, ...graph.wires.filter((x) => x.to[0] === of && x.to[1] === 'p:count').map((x) => ({ from: x.from, to: [id, x.to[1]] })));
  }
  return out;
}
