// bbops live — Point Spheres: every point a ball, exact, however many there are.
//
// A Points to Volume keeps the balls in a box of cells: soft, and as fine as its cells. This node keeps the points
// themselves, in a grid of its own: space cut into cells twice as wide as the largest ball, and every ball writes its
// number in every cell it reaches into (at most eight, as it is never wider than a cell). So whatever asks about a
// place reads the one cell of that place. (The neighbour grid of near.js keeps a point in the cell of its middle only,
// and then 27 cells are read: measured here, that made everything a Shade asks about seven times as much reading.)
//
//   distance   the balls of the cell of a place, and the nearest counts. Where none is, the answer is how far it is to
//              the wall of the cell (a quarter of a cell at least): a ball further on is found in the next cell.
//   hit        where a ray meets a ball, worked out (exact.js asks for it: a Volume Surface with "rays" on exact, and the
//              paths of a Render). The ray goes from cell to cell through the box (a grid walk, as in "A Fast Voxel
//              Traversal Algorithm" of Amanatides and Woo), and in every cell it is tried against the balls of that
//              cell. Only a meeting inside the cell it is in counts: the others come when the ray gets there, so the
//              first one found is the nearest. A ray costs the cells it passes, not the number of points.
//
// The cells have no end and are folded into a sheet (as in near.js), so a far cell can show up where it is not: that
// only ever adds a ball that is too far away to count. A cell keeps the eight lowest numbers of the balls in it, a
// layer each, filled as near.js fills its layers: the same on both backends and in whatever order points are drawn.
//
//   ''   where every point is; w: its radius, -1 for no point
//   k    its colour
//   b0 … b7  the cells

import { sideFor } from './near.js';
import { boxOf } from './box.js';
import { BOX, MATERIAL, ownLook } from './volume.js';

const ACROSS = 1024, SLOTS = 8, REACH = 8; // (REACH: the cells a ball can reach into)
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const most = (c) => `max(${c.u('largest')}, 0.05)`; // the radius of the largest ball, in cells
const cell = (c) => `(2.0 * ${most(c)})`;
const sideOf = (c) => sideFor(REACH * c.room('points'));
const cellOf = (c) => c.fn('bcell', 'vec3i', () => '  return vec3i(clamp(floor(at / max(size, 0.000001)), vec3f(-8000.0), vec3f(8000.0)));', ', at: vec3f, size: f32');
const spotOf = (c) => c.fn('bspot', 'vec2i', () => `  return vec2i(i32(u32(v.x + 73 * v.z + 1048576) % ${sideOf(c)}u), i32(u32(v.y + 151 * v.z + 2097152) % ${sideOf(c)}u));`, ', v: vec3i');
const layer = (c, k) => { c.read(`${c.grid}_b${k}`); return `${c.grid}_b${k}Raw`; };
// Layer k of the cells: every ball draws its number into the eight cells its corners lie in (the same cell more than
// once does no harm), and of the balls with a higher number than layer k - 1 holds there, the lowest stays.
const fill = (c, k) => { c.read(c.grid); return `  var s: Splat;
  let ball: u32 = i / ${REACH}u;
  let part: u32 = i % ${REACH}u;
  s.col = vec4f(f32(ball) + 1.0, 0.0, 0.0, 1.0);
  s.fw = 1.0;
  let here: vec4f = ${at(c.grid, 'i32(ball)')};
  let way: vec3f = vec3f(f32(part % 2u), f32((part / 2u) % 2u), f32(part / 4u)) * 2.0 - 1.0;
  let spot: vec2i = ${spotOf(c)}(vec2f(0.0), ${cellOf(c)}(vec2f(0.0), here.xyz + way * max(here.w, 0.0), ${cell(c)}));
  var there: bool = here.w > 0.0;
${k ? `  let before: f32 = ${layer(c, k - 1)}(spot).x;
  if (before < 0.5 || f32(ball) + 0.5 < before) { there = false; }
` : ''}  s.pos = vec4f((vec2f(spot) + 0.5 + corner * 0.4999) / ${sideOf(c)}.0, select(0.0, 1.0, there), (f32(ball) + 0.5) / f32(${c.many('points')}));
  return s;`; };
const who = (c) => c.fn('bwho', 'i32', () => `${Array.from({ length: SLOTS - 1 }, (_, k) => `  if (k == ${k}) { return i32(${layer(c, k)}(spot).x + 0.5) - 1; }\n`).join('')}  return i32(${layer(c, SLOTS - 1)}(spot).x + 0.5) - 1;`, ', spot: vec2i, k: i32');
// For every ball that reaches into the cell of "me" (a vec3f): the text that body(j) gives, j the name of an i32.
const each = (c, me, body, j = 'j') => `  { let ballSpot: vec2i = ${spotOf(c)}(vec2f(0.0), ${cellOf(c)}(vec2f(0.0), ${me}, ${cell(c)}));
    for (var ballK: i32 = 0; ballK < ${SLOTS}; ballK++) {
      let ${j}: i32 = ${who(c)}(vec2f(0.0), ballSpot, ballK);
      if (${j} < 0) { break; }
${body(j)}
    } }
`;
const cellSteps = (c) => Array.from({ length: SLOTS }, (_, k) => ({ to: 'b' + k, prec: 'f32', size: [sideOf(c), sideOf(c)], count: 'points', per: REACH, blend: () => 'nearest', splat: (c2) => fill(c2, k), frag: () => '  return col;' }));
const row = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let q: Point = ${c.pts('points')}(u32(i));
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
`;
const places = (c) => `${row(c)}  return vec4f(q.pos, clamp(q.size * ${c.u('scale')}, 0.01, ${most(c)}));`;
const colours = (c) => `${row(c)}  return vec4f(q.col.rgb, 1.0);`;

// The nearest ball to p: "best" is the distance to its skin, "who" its number (-1: none near).
const nearest = (c) => { c.read(c.grid); return `  // (no ball in this cell: as far as the wall of the cell, a quarter of a cell at least)
  let inCell: vec3f = fract(p / ${cell(c)});
  let toWall: vec3f = min(inCell, vec3f(1.0) - inCell) * ${cell(c)};
  var best: f32 = max(min(toWall.x, min(toWall.y, toWall.z)), 0.25 * ${cell(c)});
  var who: i32 = -1;
${each(c, 'p', (j) => `      let ball: vec4f = ${at(c.grid, j)};
      let gap: f32 = distance(p, ball.xyz) - ball.w;
      if (ball.w > 0.0 && gap < best) { best = gap; who = ${j}; }`)}`; };
const tinted = (c) => c.choice('tint') === 'points';

const hit = (c) => { c.read(c.grid); const steps = +c.choice('cells');
  return `${boxOf(c)}  // The part of the ray that lies in the box.
  let way: vec3f = d + vec3f(0.00000137);
  let ta: vec3f = (lo - o) / way;
  let tb: vec3f = (lo + size - o) / way;
  let nearT: vec3f = min(ta, tb);
  let awayT: vec3f = max(ta, tb);
  var t0: f32 = max(max(nearT.x, max(nearT.y, nearT.z)), 0.0);
  let end: f32 = min(awayT.x, min(awayT.y, awayT.z));
  if (end <= t0) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  let wide: f32 = ${cell(c)};
  var cellAt: vec3f = floor((o + way * (t0 + 0.0001 * wide)) / wide);
  let go: vec3f = sign(way);
  var next: vec3f = ((cellAt + max(go, vec3f(0.0))) * wide - o) / way;
  let many: i32 = min(${steps}, i32(U.view.x) + ${steps});
  var found: f32 = -1.0;
  var n: vec3f = vec3f(0.0);
  for (var s: i32 = 0; s < many; s++) {
    let t1: f32 = min(min(next.x, min(next.y, next.z)), end);
    let mid: vec3f = (cellAt + 0.5) * wide;
    var first: f32 = t1 + 0.0001 * wide;
${each(c, 'mid', (j) => `      let ball: vec4f = ${at(c.grid, j)};
      let oc: vec3f = o - ball.xyz;
      let b: f32 = dot(oc, way);
      let h: f32 = b * b - dot(way, way) * (dot(oc, oc) - ball.w * ball.w);
      if (ball.w > 0.0 && h > 0.0) {
        // (from inside a ball: the way out of it)
        var t: f32 = (-b - sqrt(h)) / dot(way, way);
        if (t < 0.0) { t = (-b + sqrt(h)) / dot(way, way); }
        if (t >= t0 - 0.0001 * wide && t < first) { first = t; found = t; n = (o + way * t - ball.xyz) / ball.w; }
      }`)}    if (found >= 0.0) { break; }
    if (t1 >= end) { break; }
    // On to the next cell: across the wall that is nearest.
    if (next.x <= next.y && next.x <= next.z) { cellAt.x = cellAt.x + go.x; next.x = next.x + wide / abs(way.x); }
    else if (next.y <= next.z) { cellAt.y = cellAt.y + go.y; next.y = next.y + wide / abs(way.y); }
    else { cellAt.z = cellAt.z + go.z; next.z = next.z + wide / abs(way.z); }
    t0 = t1;
  }
  if (found < 0.0) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  return vec4f(found, n);`; };

export const pointSpheresNode = {
  group: 'Volume', title: 'Point Spheres', also: ['Balls', 'Spheres', 'Instances', 'Many spheres', 'Particles as spheres', 'Ball pit', 'Beads', 'Marbles', 'Bubbles', 'Atoms', 'Molecule', 'Exact spheres', 'Raytraced points', 'BVH', 'Grid traversal'],
  help: 'Every point becomes a ball, as a solid: exact and sharp at any distance, and thousands cost about what a few do. Each ball is as large as its point ("scale" times its size, at most "largest") and has the colour of its point. ' +
    'Behind it a Volume Surface (its "rays" on exact works out where a ray meets a ball) and a Shade; join it in a Volume Combine on union with a Shape 3D as the floor or as a lamp, and at target Render the balls are of glass or metal for the paths of light. ' +
    'Only points inside the box (tab Box) are drawn. Keep "largest" close to the size of the balls: space is cut into cells of twice that size, and a cell holds the eight balls that reach into it first, so balls much smaller than "largest", or balls that lie through each other in heaps, can go missing. A Points to Volume melts points together instead.',
  topics: ['3D>pointstovolume', 'Particles'], after: ['volumesurface', 'volumecombine', 'shade'],
  icon: '<circle cx="7" cy="8" r="3.5"/><circle cx="16" cy="7" r="2.5"/><circle cx="14.5" cy="16" r="4"/><circle cx="6" cy="17" r="2"/>',
  uses: ['a heap of marbles of glass and chrome that fell into a box, lit by paths of light', 'thousands of beads on the points of a simulation, sharp from near by'],
  in: [{ name: 'points', type: 'points', help: 'the points: each becomes a ball of its size, in its colour' }],
  types: { out: 'volume' }, mask: false, tinted: true,
  params: {
    scale: { v: 1, min: 0.05, max: 20, soft: [0.2, 4], help: 'how large a ball is against the size of its point' },
    largest: { v: 24, min: 1, max: 400, soft: [2, 80], px: true, help: 'the radius of the largest ball, in pixels: a larger point is cut down to it. Space is cut into cells of twice this, so set it close to what the balls really are: much too large and a cell is full after eight balls, much too small and the balls stay small' },
    tint: { v: 'points', choice: ['points', 'one'], help: '"points": every ball has the colour of its point. "one": they all have "color"' },
    colour: { label: 'color', when: { tint: ['one'] }, v: [0.8, 0.8, 0.8], help: 'for "one": the colour of every ball' },
    cells: { tab: 'Box', v: '96', choice: ['48', '96', '192'], help: 'how many cells a ray may pass through the box before it gives up. More for a deep box of small balls; a ray that gives up leaves a hole far off' },
    ...BOX,
    ...MATERIAL,
  },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => [{ to: '', size: sizeOf(c), body: places }, ...(tinted(c) ? [{ to: 'k', size: sizeOf(c), body: colours }] : []), ...cellSteps(c)],
  },
  out: { out: () => '' },
  volume: {
    sdf: (c) => `${boxOf(c)}  let b: vec3f = clamp(p, lo, lo + size);
  if (distance(p, b) > ${most(c)}) { return vec4f(distance(p, b)); }
${nearest(c)}  return vec4f(best);`,
    color: (c) => { if (!tinted(c)) return `  return vec4f(${c.u('colour')}, 1.0);`; c.read(c.grid + '_k'); return `${nearest(c)}  if (who < 0) { return vec4f(0.8, 0.8, 0.8, 1.0); }
  return vec4f(${at(c.grid + '_k', 'who')}.rgb, 1.0);`; },
    look: ownLook,
    hit,
  },
};
