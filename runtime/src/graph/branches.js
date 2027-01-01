// bbops live — Branches (plan/build-nodes-1-jan-2027.md): a branching structure grown from a seed, cooked in the worker
// (core/cookbranches.js) as every cooked mesh node is (cook.js, core/cooks.js): trees, coral, roots, lightning, veins.
//
// Two outputs from one cook. "mesh": the tubes, real paths in 3D, with groups per level (stem, limbs, tips), uv around and
// along, a colour from the first level to the last. "points": the leaves, a point where each sits, its normal the way it
// points and its size in pixels, for a Copy to Points with "align" normal and "by size": a leaf (any small mesh) on each.
// Both read the one grid of the cook: the leaves are rows that are no triangle (no object), so a mesh reader passes over
// them and the points reader passes over the tubes. The leaves are the first rows.
//
// How many. What grows is known from the numbers alone (every level has "count" branches on each branch, each of
// "segments" times 0.8 per level, every branch of the last level "leaves" leaves), so each output counts what it really
// gives, before the cook as after it (rowsOf): "points" only the leaves, "mesh" the leaves and the tubes. A Copy to Points
// of the leaves, the still copy after it and a Mesh Compact are as large as the leaves, not as the room of the cook.

import { UNIT } from './box.js';
import { COOK_CELLS, COOK_ACROSS } from '../core/cookgeo.js';
import { triCount } from './mesh.js';
import { madeParams } from './groups.js';
import { COOK, LOOK, MOST, HARD, cookCount, cookedMesh, cookMany } from './cook.js';
import { WAYS, MOST_BRANCHES } from '../core/cookbranches.js';

// The leaves: row i of the grid of the cook as a point (no point where the row is a tube, or past the end).
// The rows a growth gives, from its numbers alone (as cookbranches.js grows it): { leaves, rows } (rows: the leaves and
// the tubes, with the cone at every tip and the cap under the stem), or null past the guard of MOST_BRANCHES (the count is
// then what the cook makes).
export const rowsOf = (get) => {
  const levels = Math.max(1, Math.min(8, Math.round(+get('levels') || 4))), count = Math.max(1, Math.min(8, Math.round(+get('count') || 3)));
  const sides = Math.max(3, Math.min(32, Math.round(+get('sides') || 7))), segments = +get('segments') || 8, leaves = Math.max(0, Math.round(+get('leaves') || 0));
  let branches = 0, rows = sides, last = 0; // (the cap under the stem)
  for (let l = 0; l < levels; l++) {
    const here = count ** l, segs = Math.max(2, Math.round(segments * 0.8 ** l));
    branches += here; last = here;
    rows += here * (2 * sides * segs + sides);
  }
  if (branches > MOST_BRANCHES) return null;
  return { leaves: last * leaves, rows: rows + last * leaves };
};
// per output: "points" the leaves, "mesh" (and any other) every row; after a cook no more than it made (its _held)
const counted = (get, input, level, out) => {
  const room = cookCount(get, input, level), r = rowsOf(get);
  return r ? Math.min(room, out === 'points' ? r.leaves : r.rows) : room;
};

const leafPoints = (c) => {
  const g = c.cooked(triCount(c.choice('triangles'), c.level)), T = (k) => `${g}Raw(at + vec2i(${k}, 0))`;
  return `  let head: vec4f = ${g}Raw(vec2i(0, 0));
  let none: Point = mkPoint(vec3f(0.0), 0.0, vec3f(0.0), 0.0, vec4f(0.0), 0.0, 0.0, f32(i), 0.0);
  if (f32(i) >= head.x) { return none; }
  let j: u32 = i + 1u;
  let at: vec2i = vec2i(i32(j % ${COOK_ACROSS}u) * ${COOK_CELLS}, i32(j / ${COOK_ACROSS}u));
  let t9: vec4f = ${T(9)};
  if (t9.w > 0.5) { return none; } // (a tube)
  let t0: vec4f = ${T(0)};
  let t1: vec4f = ${T(1)};
  let t6: vec4f = ${T(6)};
  let t8: vec4f = ${T(8)};
  if (t6.x <= 0.0) { return none; }
  let unit: f32 = ${UNIT};
  let pos: vec3f = vec3f(U.grid * 0.5, 0.0) + t0.xyz * unit;
  var q: Point = mkPoint(pos, 0.0, vec3f(0.0), 0.0, vec4f(t8.rgb, 1.0), t6.x, 0.0, f32(i), 0.0);
  q.nrm = normalize(t1.xyz - t0.xyz + vec3f(0.0, 0.0000001, 0.0));
  return q;`;
};

export const branches = {
  ...COOK, title: 'Branches', added: '2027-01-01',
  topics: ['3D', 'Particles'],
  also: ['Tree', 'Trees', 'L-system', 'Grow', 'Coral', 'Roots', 'Lightning', 'Veins', 'Branching', 'Fractal tree', 'Plant', 'Forks', 'Rivers', 'Cracks 3D', 'Nerves'],
  help: 'Grows a branching structure from a seed, as tubes in 3D: a first branch, branches on it, branches on those, "levels" deep. ' +
    'Each level has "count" branches that leave at "angle", turned around their parent one after the other; the last grows on from its end. "wander" bends every branch a little at random, "gravity" pulls it down (below 0: up), "taper" makes it thinner towards its end, "scale" makes each level shorter than the one before. ' +
    'Out of "mesh" the tubes, in groups by level: stem (the first), limbs, tips (the last); uv goes around (u) and along each branch (v). Out of "points" a leaf on the outer part of every branch of the last level: wire it into a Copy to Points with "align" normal and "by size" yes, and a small mesh (a flat Shape 3D) grows on each. ' +
    'One node for trees, coral, roots, lightning and veins: its presets in the library show how. The same seed grows the same, everywhere. It is cooked: a number moved grows it again in the background, and the one before stays drawn until the new one is there.',
  uses: ['a tree whose leaves (a small flat shape through Copy to Points) sway in the wind of a Mesh Deform', 'a bolt of lightning or the veins of a leaf, flat in the plane of the canvas, glowing'],
  in: [],
  types: { mesh: 'mesh', points: 'points' },
  outs: {
    mesh: { help: 'the tubes, in groups stem, limbs and tips' },
    points: { help: 'the leaves: a point for each, its normal the way the leaf points, its size in pixels; for a Copy to Points (align normal, by size yes)' },
  },
  params: {
    levels: { v: 4, min: 1, max: 8, step: 1, help: 'how many times it branches: 1 is one branch, 4 a branch with branches with branches with branches' },
    count: { v: 3, min: 1, max: 8, step: 1, help: 'how many branches grow on each branch; the last of them grows on from its end' },
    angle: { v: 38, min: 0, max: 180, soft: [0, 90], help: 'how far a branch turns away from the one it grows on, in degrees' },
    gravity: { v: 0.1, min: -2, max: 2, soft: [-1, 1], help: 'how much every branch bends down as it grows; below 0 it bends up' },
    taper: { v: 0.55, min: 0, max: 0.98, help: 'how much thinner a branch gets towards its end: 0 as thick all along, near 1 to a point' },
    seed: { v: 1, min: 0, max: 999, step: 1, help: 'another seed, another growth: every number of the growth follows from it, the same everywhere' },
    length: { tab: 'Size', v: 36, min: 0.5, max: 400, soft: [5, 100], help: 'how long the first branch is, in % of the canvas height' },
    scale: { tab: 'Size', v: 0.62, min: 0.05, max: 1.5, help: 'how long each level is, times the one before it' },
    radius: { tab: 'Size', v: 2.2, min: 0.02, max: 40, soft: [0.1, 10], help: 'how thick the first branch is where it starts, in % of the canvas height; a branch starts as thick as its parent where it leaves it (times 0.8)' },
    sides: { tab: 'Size', v: 7, min: 3, max: 32, step: 1, help: 'how many corners a tube has around: few is low-poly, more is round' },
    segments: { tab: 'Size', v: 8, min: 2, max: 32, step: 1, help: 'how many pieces the first branch is made of (each level a fifth fewer): more follows "wander" and "gravity" more smoothly' },
    wander: { tab: 'Shape', v: 0.25, min: 0, max: 3, soft: [0, 1.5], help: 'how much every piece of a branch turns at random: 0 straight, 1 crooked, more jagged (lightning)' },
    start: { tab: 'Shape', v: 0.35, min: 0, max: 0.95, help: 'where along a branch its branches begin, from its start (0) to its end (1)' },
    direction: { tab: 'Shape', v: 'up', choice: Object.keys(WAYS), help: 'which way the first branch grows: up (a tree, coral), down (roots, lightning), or another way' },
    plane: { tab: 'Shape', v: 'space', choice: ['space', 'flat'], help: '"space": the branches go every way around. "flat": all of it in the plane of the canvas (veins, lightning seen from the front)' },
    x: { tab: 'Shape', v: 50, min: -100, max: 200, soft: [0, 100], help: 'where the first branch starts, in % of the canvas width' },
    y: { tab: 'Shape', v: 80, min: -100, max: 200, soft: [0, 100], help: 'in % of the canvas height (0 the top)' },
    z: { tab: 'Shape', v: 0, min: -400, max: 400, soft: [-100, 100], help: 'in % of the canvas height, above 0 towards you' },
    leaves: { tab: 'Leaves', v: 6, min: 0, max: 64, step: 1, help: 'how many leaves (points out of "points") sit on every branch of the last level, along its outer part' },
    leafsize: { label: 'leaf size', tab: 'Leaves', v: 6, min: 0.1, max: 100, px: true, help: 'how large a leaf is, in pixels (the size of its point, for a Copy to Points with "by size")' },
    leafcolour: { label: 'leaf colour', tab: 'Leaves', v: [0.45, 0.72, 0.28], help: 'the colour of the leaf points, a little lighter or darker each (for "tint" of a Copy to Points)' },
    ...LOOK,
    tipcolour: { label: 'tip colour', tab: 'Material', v: [0.85, 0.85, 0.85], help: 'the colour of the last level: the tubes go from "colour" at the first level to this at the last' },
    ...madeParams('branches'),
    hard: HARD(80),
    triangles: MOST,
  },
  after: ['copytopoints', 'rendermesh', 'meshdeform'],
  rule: 'verb',
  icon: '<path d="M12 21v-8"/><path d="M12 13 7 8"/><path d="M12 13l5-6"/><path d="M7 8 5 4M7 8l3-4"/><path d="M17 7l-1-4M17 7l3-2"/>',
  count: counted,
  // what does not fit the room, said before it is cooked (compile.js "halves"): the leaves come first, so the tubes go
  over: (get, level) => {
    const r = rowsOf(get), room = triCount(get('triangles'), level);
    if (!r || r.rows <= room) return '';
    return r.leaves > room ? `This Branches grows ${r.leaves} leaves and has room for ${room} rows: ${r.leaves - room} leaves and every tube are left out. Fewer "leaves" or "levels", or more "triangles" (Advanced).`
      : `This Branches grows ${r.rows} rows (${r.leaves} leaves and the tubes) and has room for ${room}: the last ${r.rows - room} rows of its tubes are left out. Fewer "levels" or "segments", or more "triangles" (Advanced).`;
  },
  out: { mesh: cookedMesh, points: leafPoints },
  many: cookMany,
};
