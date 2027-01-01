// bbops live — Fluid 3D: water that moves in space, out of points (the material point method, MLS-MPM).
//
// The points carry the fluid: where it is, how fast it goes and how it turns. In every small step they give all that to
// the cells of a box, the cells work out how the fluid pushes and where a wall is, and the points take their new speed
// from the cells. Nobody looks for neighbours, so the work grows with the points and not with how close they are.
//
// One step, as passes over grids of the node (a row of a grid of points is a point, the rest is an atlas of slices):
//   g   scatter   in every cell: x how many points, yzw their speed, with how it turns around them
//   r   points    x: how many points there are per cell, where this point is
//   m   1 x 1     x: the same for the fluid at rest, measured once, from the points as the source gave them
//   f   scatter   xyz: what pressure and viscosity do to the speed of every cell
//   u   cells     xyz: the speed, with gravity and walls; w: how far the wall is, in cells and 100 added
//   cx cy cz      points: how the speed along each axis changes around the point, per second
//   v   points    xyz: the speed; w: how much the point is pushed together, 1 at rest
//   ''  points    xyz: the place, w: 1 for a point that takes part
// With "colors" on "mix" two more, written after v: ink (scatter; rgb: the colours of the points around a cell, added,
// a: one number of theirs, added) and hue (points; rgb: the colour of the point, a: that number; it takes a little of
// what its cells hold each step). With "paint" in six bands the same once more, ink2 and hue2, for the last three.
// With "body" on "jelly" three more grids of points, ea eb ec, written after cz: how the bit of jelly around a point is
// turned and stretched since the start (the three columns of its deformation; each column changes by itself, so three
// passes that follow each other read nothing half new). The push then also pulls it back to the shape it had.
// The pressure comes from how much every point was pushed together since the start, put right with how many points there
// are (STEPS.speed). Places are in cells of the canvas, speeds in CSS pixels per second.

import { UNIT, boxOf } from './box.js';
import { bandsText, colourText } from './pigments.js';

// The rows of its points, in a square of grids: 256 across as a pool of points (compile.js), or wider for more points.
// Point i is at texel (i mod w, i div w).
export const FLUID_POINTS = { 65536: 256, 262144: 512, 1048576: 1024 };
// A Points Begin may also take a small room (a few hundred points, as on a home page): its grids, its neighbour sheets
// and every pass over its rows are then that much smaller.
export const BLOCK_POINTS = { 1024: 32, 4096: 64, ...FLUID_POINTS };
const rowsOf = (c) => { const w = FLUID_POINTS[c.choice('points')] || 256; return { w, rows: w * w }; };
const SLOW = 100;                 // pixels per second: water that is slower than this comes to rest
const FIRMEST = '1.85';           // of the height of the canvas, how far a push travels in a second in the firmest jelly
const FAST = '0.8';               // of a cell, how far a push may travel in one small step
// pressure "solve": the cells work out together how hard to push, so that no water piles up and none runs dry (a
// projection, as in FLIP). A push then is no wave that travels at most a cell a step, so it holds with one small step a
// frame where "squeeze" needs about four. The speeds of the cells are taken as they are (in the middle of a cell), the
// pressure is found with Jacobi rounds that carry on from the last step, and the parts of a speed that a side of the box
// holds are left out of the sum, always and not by the way they go: a part that was held one step and free the next,
// by a speed that is 0 give or take a little, stirred still water for ever (13 px/s against 0.2). Near a wall a cell is
// as open as it is far from it, and the part that is not open moves as the wall lets it (out of it, never along it).
const ROUNDS = 16;                // Jacobi rounds a small step (even: the last one writes p, where the next step starts)
const FILLED = '0.1';             // of the points a cell holds at rest: a cell with fewer is air, with a pressure of 0
const SPREAD = '0.1';             // of what a cell holds more or less than at rest, how much is undone in one small step
const STILL = '1.0';              // of the rest: how much more or less still water may hold and be left as it is
const solve = (c) => c.choice('pressure') === 'solve' && !jelly(c);
const row = (i, r) => `vec2i(i32(${i} % ${r.w}u), i32(${i} / ${r.w}u))`;

// Which 27 cells a point adds to and how much each gets (a quadratic B-spline): together always exactly its whole, and
// smooth while it moves. Number k of the 27 gives "near" (0 to 2 each way), the cell "at" and its share "w".
export const shareOf = (a) => `  let u: vec3f = (q.pos - lo) / size * ${a.n}.0 - 0.5;
  let first: vec3f = floor(u - 0.5);
  let near: vec3i = vec3i(i32(k % 3u), i32((k / 3u) % 3u), i32(k / 9u));
  let at: vec3i = vec3i(first) + near;
  let off: vec3f = abs(u - vec3f(at));
  let wide: vec3f = max(1.5 - off, vec3f(0.0));
  let tight: vec3f = max(0.5 - off, vec3f(0.0));
  let share: vec3f = 0.5 * wide * wide - 1.5 * tight * tight;
  let w: f32 = share.x * share.y * share.z;
  let inside: bool = min(at.x, min(at.y, at.z)) >= 0 && max(at.x, max(at.y, at.z)) < ${a.n};
`;
export const tileAt = (a) => `vec2i(at.z % ${a.cols} * ${a.n} + at.x, at.z / ${a.cols} * ${a.n} + at.y)`;

const dtOf = (c) => `  let dt: f32 = U.dt * ${c.u('speed')} / max(floor(${c.u('substeps')} + 0.5), 1.0);\n`;
// h: a cell in pixels, along each axis.
const boxLines = (c, a) => `${boxOf(c)}  let h: vec3f = size * U.cell / ${a.n}.0;\n`;

// The point of a row with all it carries: nrm, home and col.xyz hold how the speed along x, y and z changes around it.
const jelly = (c) => c.choice('body') === 'jelly';
const pointRow = (c, more = '') => {
  const g = c.grid, r = rowsOf(c);
  for (const k of ['', '_v', '_cx', '_cy', '_cz']) c.read(g + k);
  if (more.includes('_ea')) for (const k of ['_ea', '_eb', '_ec']) c.read(g + k);
  return `  let t: vec2i = ${row('i', r)};
  let p0: vec4f = ${g}Raw(t);
  var q: Point = mkPoint(p0.xyz, 0.0, ${g}_vRaw(t).xyz, 0.0, vec4f(${g}_czRaw(t).xyz, 0.0), select(0.0, 1.0, p0.w > 0.5 && i < ${r.rows}u), 0.0, 0.0, 0.0);
  q.nrm = ${g}_cxRaw(t).xyz;
  q.home = ${g}_cyRaw(t).xyz;
${more}  return q;`;
};
const put = (a, value) => `  var s: Splat;
  s.pos = vec4f(vec2f(${tileAt(a)}), select(0.0, 1.0, inside && q.size > 0.5), 0.0);
  s.col = ${value};
  s.fw = 0.0;
  return s;`;

// The speeds the points take from the cells: with "solve" those after the push of the pressure.
const speedGrid = (c) => (solve(c) ? '_uq' : '_u');
const gatherHead = (c, a) => {
  const g = c.grid, u = speedGrid(c); c.read(g); c.read(g + u);
  return `${boxLines(c, a)}  let mine: vec4f = ${g}Raw(c);
  if (mine.w < 0.5) { return vec4f(0.0); }
  var q: Point = mkPoint(mine.xyz, 0.0, vec3f(0.0), 0.0, vec4f(0.0), 1.0, 0.0, 0.0, 0.0);
  var sum: vec3f = vec3f(0.0);
  for (var j: i32 = 0; j < 27; j++) {
    let k: u32 = u32(j);
${shareOf(a).replace(/^ {2}/gm, '    ')}    if (inside) {
      let v: vec3f = ${g}${u}Raw(${tileAt(a)}).xyz;
`;
};
// How the speed along one axis changes around a point.
const turnOf = (axis) => (c, a) => `${gatherHead(c, a)}      sum = sum + w * v.${axis} * (vec3f(at) - u) * 4.0 / h;
    }
  }
  return vec4f(sum, 0.0);`;

const STEPS = {
  many: (c, a) => {
    const g = c.grid; c.read(g); c.read(g + '_g');
    return `${boxLines(c, a)}  let mine: vec4f = ${g}Raw(c);
  if (mine.w < 0.5) { return vec4f(0.0); }
  var q: Point = mkPoint(mine.xyz, 0.0, vec3f(0.0), 0.0, vec4f(0.0), 1.0, 0.0, 0.0, 0.0);
  var sum: f32 = 0.0;
  for (var j: i32 = 0; j < 27; j++) {
    let k: u32 = u32(j);
${shareOf(a).replace(/^ {2}/gm, '    ')}    if (inside) { sum = sum + w * ${g}_gRaw(${tileAt(a)}).x; }
  }
  return vec4f(sum, 0.0, 0.0, 0.0);`;
  },
  rest: (c) => {
    const g = c.grid, r = rowsOf(c); c.read(g + '_r'); c.read(g + '_m');
    return `  let last: vec4f = ${g}_mRaw(c);
  if (last.x > 0.0) { return last; }
  // Of 4096 points spread over the rows. One deep in the fluid counts more than one at its edge, where part of the
  // cells around it is empty.
  var sum: f32 = 0.0;
  var all: f32 = 0.0;
  let many: u32 = min(${c.many('source')}, ${r.rows}u);
  let take: u32 = min(many, 4096u);
  for (var j: i32 = 0; j < i32(take); j++) {
    let i: u32 = u32(j) * many / take;
    let x: f32 = ${g}_rRaw(${row('i', r)}).x;
    sum = sum + x * x;
    all = all + x;
  }
  return vec4f(select(0.0, sum / max(all, 0.000001), all > 0.0), 0.0, 0.0, 0.0);`;
  },
  cells: (c, a) => {
    const g = c.grid, walls = c.wired('world'), sdf = walls && c.vol('world'); for (const k of solve(c) ? ['_g', '_u'] : ['_g', '_f', '_u']) c.read(g + k);
    return `  let tile: vec2i = c / ${a.n};
  let cell: vec3i = vec3i(c - tile * ${a.n}, tile.y * ${a.cols} + tile.x);
${boxLines(c, a)}${dtOf(c)}  let last: vec4f = ${g}_uRaw(c);
  if (dt <= 0.0 || cell.z >= ${a.n}) { return last; }
  let m: vec4f = ${g}_gRaw(c);
${walls ? `  let at: vec3f = lo + (vec3f(cell) + 0.5) / ${a.n}.0 * size;
  let wide: f32 = length(size) * 0.57735 / ${a.n}.0;
  let wall: f32 = clamp(${sdf}(at).x / wide, -90.0, 90.0);
` : '  let wall: f32 = 0.0;\n'}  if (m.x < 0.00001) { return vec4f(0.0, 0.0, 0.0, wall + 100.0); }
  var v: vec3f = (m.yzw${solve(c) ? '' : ` + ${g}_fRaw(c).xyz`}) / m.x + vec3f(0.0, ${c.u('gravity')} * U.cell * dt, 0.0);
  // Slow water comes to rest; fast water does not notice.
  v = v * exp(-dt * ${c.u('calm')} * max(1.0 - length(v) / ${SLOW}.0, 0.0));
  v = clamp(v, -0.9 * h / dt, 0.9 * h / dt); // never further than a cell in one step
${walls ? `  if (wall < 0.5) {
    let e: vec2f = vec2f(0.5, -0.5);
    var n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(at + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(at + vec3f(e.y, e.y, e.x)).x
      + vec3f(e.y, e.x, e.y) * ${sdf}(at + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(at + vec3f(e.x, e.x, e.x)).x;
    n = n / max(length(n), 0.000001);
    // How fast the wall comes this way: from how far it was a small step ago.
    let came: f32 = (last.w - 100.0 - wall) * wide * U.cell;
    let way: f32 = select(clamp(came / dt, -0.9 * h.y / dt, 0.9 * h.y / dt), 0.0, last.w < 1.0 || abs(last.w - 100.0) > 89.0 || abs(wall) > 89.0);
${c.moving('world') ? `    // (a wall that moves by itself says how fast: a Pose, a Transform with keys; elsewhere how far it came)
    let told: vec3f = clamp(${c.vol('world', 'velocity')}(at).xyz, -0.9 * h / dt, 0.9 * h / dt);
    v = v + n * max(select(way, dot(told, n), dot(told, told) > 0.0) - dot(v, n), 0.0);
    v = v + ((told - n * dot(told, n)) - (v - n * dot(v, n))) * select(0.0, 0.5, dot(told, told) > 0.0); // (and along it: water at a hand that sweeps goes with it)
` : `    v = v + n * max(way - dot(v, n), 0.0);
`}  }
${jelly(c) ? `  if (wall < 1.5) { // jelly holds on to it: a cell and a half from it nothing slides along it
    let e: vec2f = vec2f(0.5, -0.5);
    var n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(at + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(at + vec3f(e.y, e.y, e.x)).x
      + vec3f(e.y, e.x, e.y) * ${sdf}(at + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(at + vec3f(e.x, e.x, e.x)).x;
    n = n / max(length(n), 0.000001);
    v = v - (v - n * dot(v, n)) * clamp(${c.u('grip')}, 0.0, 1.0);
  }
` : ''}` : ''}  // The sides of the box.
  let low: vec3f = vec3f(min(cell, vec3i(2)));
  let high: vec3f = vec3f(min(vec3i(${a.n - 1}) - cell, vec3i(2)));
  if (low.x < 1.5) { v.x = max(v.x, 0.0); }
  if (low.y < 1.5) { v.y = max(v.y, 0.0); }
  if (low.z < 1.5) { v.z = max(v.z, 0.0); }
  if (high.x < 1.5) { v.x = min(v.x, 0.0); }
  if (high.y < 1.5) { v.y = min(v.y, 0.0); }
  if (high.z < 1.5) { v.z = min(v.z, 0.0); }
${jelly(c) ? `  // Jelly holds on to the sides of the box: there it does not slide along them.
  let held: f32 = 1.0 - clamp(${c.u('grip')}, 0.0, 1.0);
  if (min(low.x, high.x) < 1.5) { v = vec3f(v.x, v.yz * held); }
  if (min(low.y, high.y) < 1.5) { v = vec3f(v.x * held, v.y, v.z * held); }
  if (min(low.z, high.z) < 1.5) { v = vec3f(v.xy * held, v.z); }
` : ''}  return vec4f(v, wall + 100.0);`;
  },
  speed: (c, a) => { const g = c.grid, src = c.pts('source'); for (const k of ['_v', '_r', '_m']) c.read(g + k); return `  let i: u32 = u32(c.y * ${rowsOf(c).w} + c.x);
  if (${g}Raw(c).w < 0.5) {
    if (i >= ${c.many('source')}) { return vec4f(0.0, 0.0, 0.0, 1.0); }
    return vec4f(${src}(i).vel, 1.0); // it starts with the speed its source gave it
  }
  var apart: f32 = 0.0;
${dtOf(c)}${gatherHead(c, a)}      sum = sum + w * v;
      apart = apart + w * dot(v, (vec3f(at) - u) * 4.0 / h);
    }
  }
  if (dt <= 0.0) { return ${g}_vRaw(c); }
  // Squeezed by the way the speed changes around it, and then a little towards how many points there really are: fast
  // while it moves, so it keeps its volume, and hardly while it is still, because the count is uneven and that would
  // stir still water for ever.
  let x: f32 = ${g}_vRaw(c).w * exp(-clamp(apart * dt, -0.2, 0.2));
  let real: f32 = ${g}_rRaw(c).x / max(${g}_mRaw(vec2i(0)).x, 0.000001) * ${c.u('room')};
  return vec4f(sum, clamp(mix(x, real, 1.0 - exp(-dt * max(8.0 * min(dot(sum, sum) / ${SLOW * SLOW}.0, 1.0), 0.1 * smoothstep(0.1, 0.5, abs(real - x))))), 1.0 - 0.5 * clamp(${c.u('cohesion')}, 0.0, 1.0), 1.6));`; },
  place: (c, a) => {
    const g = c.grid, src = c.pts('source'), walls = c.wired('world'), sdf = walls && c.vol('world'); c.read(g); c.read(g + '_v');
    return `  let i: u32 = u32(c.y * ${rowsOf(c).w} + c.x);
${boxOf(c)}${dtOf(c)}  let edge: vec3f = size * 1.01 / ${a.n}.0;
  let last: vec4f = ${g}Raw(c);
  if (i >= ${c.many('source')}) { return vec4f(0.0); }
  if (last.w < 0.5) {
    let s: Point = ${src}(i);
    if (s.size <= 0.0 || s.age < 0.0) { return vec4f(0.0); }
    return vec4f(clamp(s.pos, lo + edge, lo + size - edge), 1.0);
  }
  var at: vec3f = last.xyz + ${g}_vRaw(c).xyz / U.cell * dt;
${walls ? `  let deep: f32 = ${sdf}(at).x;
  if (deep < 0.0) {
    let e: vec2f = vec2f(0.5, -0.5);
    var n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(at + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(at + vec3f(e.y, e.y, e.x)).x
      + vec3f(e.y, e.x, e.y) * ${sdf}(at + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(at + vec3f(e.x, e.x, e.x)).x;
    at = at - n / max(length(n), 0.000001) * deep;
  }
` : ''}  return vec4f(clamp(at, lo + edge, lo + size - edge), 1.0);`;
  },
};

// pressure "solve". The speed v of a cell is pushed by how the pressure p changes around it, as far as from one cell to
// the next but one (v -= (p(+1) - p(-1)) / 2h, along each axis); the pressure is what makes v spread as much as the cells
// should, worked out per cell from the cells two away, the cells in between saying how far they can be pushed at all.
// What a side of the box holds is left out of the sum, so the sum knows that water on the floor of the box cannot go
// down, and it gets exactly the push that holds it up.
const AXES = [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]];
const SOLVE = {
  head: (c, a) => `  let tile: vec2i = c / ${a.n};
  let cell: vec3i = vec3i(c - tile * ${a.n}, tile.y * ${a.cols} + tile.x);
${boxLines(c, a)}${dtOf(c)}`,
  // The texel of a cell.
  at: (a, e) => `vec2i((${e}).z % ${a.cols} * ${a.n} + (${e}).x, (${e}).z / ${a.cols} * ${a.n} + (${e}).y)`,
  inGrid: (a, e) => `(min(${e}.x, min(${e}.y, ${e}.z)) >= 0 && max(${e}.x, max(${e}.y, ${e}.z)) < ${a.n})`,
  // Whether the part of the speed along axis k of the cell e is held by a side of the box: there it is what u says (0
  // where it would go into the side).
  held: (a, k, e) => `(${e}.${k} < 2 || ${e}.${k} > ${a.n - 3})`,
  // With walls: how open a cell is (w, 1 a cell away from a wall, 0 in it), and what speed the wall gives the part that
  // is not open (xyz: the part of the speed of u out of the wall; nothing along it, so water does not slide on for ever
  // in the cells against a slope). Worked out once a step, so the rounds read it and need not ask the wall.
  walls: (c, a) => {
    const g = c.grid, sdf = c.vol('world'); c.read(g + '_u'); c.read(g + '_uq');
    return `${SOLVE.head(c, a)}  if (cell.z >= ${a.n}) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let own: vec4f = ${g}_uRaw(c);
  let open: f32 = clamp((own.w - 100.0) * 1.5 + 0.25, 0.0, 1.0);
  if (open >= 1.0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let at: vec3f = lo + (vec3f(cell) + 0.5) / ${a.n}.0 * size;
  let e: vec2f = vec2f(0.5, -0.5);
  var n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(at + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(at + vec3f(e.y, e.y, e.x)).x
    + vec3f(e.y, e.x, e.y) * ${sdf}(at + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(at + vec3f(e.x, e.x, e.x)).x;
  n = n / max(length(n), 0.000001);
  // Along it as it went the step before (gravity comes in only by the open part), held back by as much as the cell is
  // shut: kept whole, the water in the cells against a curved wall slid along it for ever (a bowl at 5 px/s, 31 Dec 2026).
  let was: vec3f = ${g}_uqRaw(c).xyz;
  return vec4f((was - n * dot(was, n)) * open + n * max(dot(own.xyz, n), 0.0), open);`;
  },
  // How full a cell is, against the fluid at rest: 1 is as full as at rest.
  full: (c) => `${c.grid}_gRaw(c).x / max(${c.grid}_mRaw(vec2i(0)).x, 0.000001) * ${c.u('room')}`,
  // One Jacobi round, from the pressure in grid "from".
  round: (from) => (c, a) => {
    const g = c.grid, walls = c.wired('world'); for (const k of ['_g', '_m', '_u', from, ...(walls ? ['_k'] : [])]) c.read(g + k);
    const lines = AXES.map(([k, d]) => [-1, 1].map((s) => {
      const one = `vec3i(${d.map((x) => x * s).join(', ')})`, two = `vec3i(${d.map((x) => x * s * 2).join(', ')})`;
      return `  {
    let e: vec3i = cell + ${one};
    if (${SOLVE.inGrid(a, 'e')}) {
      let u: vec4f = ${g}_uRaw(${SOLVE.at(a, 'e')});
      if (${SOLVE.held(a, k, 'e')}) { spread = spread + ${s < 0 ? '-' : ''}u.${k} / (2.0 * h.${k}); } else {
${walls ? `        let o: vec4f = ${g}_kRaw(${SOLVE.at(a, 'e')});
        spread = spread + ${s < 0 ? '-' : ''}(o.w * u.${k} + (1.0 - o.w) * o.${k}) / (2.0 * h.${k});
` : `        spread = spread + ${s < 0 ? '-' : ''}u.${k} / (2.0 * h.${k});
`}        let f: vec3i = cell + ${two};
        let p: f32 = select(${g}${from}Raw(${SOLVE.at(a, 'e')}).x, ${g}${from}Raw(${SOLVE.at(a, 'f')}).x, ${SOLVE.inGrid(a, 'f')});
        let wt: f32 = ${walls ? 'o.w / ' : '1.0 / '}(4.0 * h.${k} * h.${k});
        sum = sum + wt * p;
        all = all + wt;
      }
    }
  }
`;
    }).join('')).join('');
    return `${SOLVE.head(c, a)}  if (dt <= 0.0 || cell.z >= ${a.n}) { return ${g}${from}Raw(c); }
  // (against how much of the cell is open: a cell half in a wall holds half as many points and is full)
  let full: f32 = ${SOLVE.full(c)}${walls ? ` / max(${g}_kRaw(c).w, 0.25)` : ''};
  if (full < ${FILLED}) { return vec4f(0.0); } // air
  var spread: f32 = 0.0;
  var sum: f32 = 0.0;
  var all: f32 = 0.0;
${lines}  // Where it holds more points than at rest, it should spread a little: so water keeps its volume.
  // (Fast while it moves; while it lies still only past STILL of the rest: the count of points is uneven, and following
  // every bit of it would stir still water for ever.)
  let m: vec4f = ${c.grid}_gRaw(c);
  let was: vec3f = m.yzw / max(m.x, 0.000001);
  let off: f32 = full - 1.0;
  let room: f32 = mix(${STILL}, 0.0, min(dot(was, was) / ${SLOW * SLOW}.0, 1.0));
  let more: f32 = ${SPREAD} * sign(off) * max(abs(off) - room, 0.0) / dt;
  if (all <= 0.0) { return vec4f(0.0); }

  // (Towards the air the pressure goes to 0 by how full a cell is: a cell that is all but empty one step and a little
  // fuller the next makes no jump in the push.)
  return vec4f((sum - (spread - more)) / all * smoothstep(${FILLED}, 0.8, full), 0.0, 0.0, 0.0);`;
  },
  // The speed of every cell, pushed by the pressure.
  push: (c, a) => {
    const g = c.grid, sdf = c.wired('world'); for (const k of ['_g', '_u', '_p', ...(sdf ? ['_k'] : [])]) c.read(g + k);
    const lines = AXES.map(([k, d]) => {
      const one = `vec3i(${d.join(', ')})`;
      return `  if (!${SOLVE.held(a, k, 'cell')}) {
    let e: vec3i = cell + ${one};
    let f: vec3i = cell - ${one};
    let pe: f32 = select(here, ${g}_pRaw(${SOLVE.at(a, 'e')}).x, ${SOLVE.inGrid(a, 'e')});
    let pf: f32 = select(here, ${g}_pRaw(${SOLVE.at(a, 'f')}).x, ${SOLVE.inGrid(a, 'f')});
    v.${k} = ${sdf ? `wall.w * (v.${k} - (pe - pf) / (2.0 * h.${k})) + (1.0 - wall.w) * wall.${k}` : `v.${k} - (pe - pf) / (2.0 * h.${k})`};
  }
`;
    }).join('');
    return `${SOLVE.head(c, a)}  let own: vec4f = ${g}_uRaw(c);
  if (dt <= 0.0 || cell.z >= ${a.n} || ${g}_gRaw(c).x < 0.00001) { return own; }
  let here: f32 = ${g}_pRaw(c).x;
${sdf ? `  let wall: vec4f = ${g}_kRaw(c);
` : ''}  var v: vec3f = own.xyz;
${lines}  // Slow water comes to rest, also from what the push leaves (the count of points is uneven).
  v = v * exp(-dt * ${c.u('calm')} * max(1.0 - length(v) / ${SLOW}.0, 0.0));
  v = clamp(v, -0.9 * h / dt, 0.9 * h / dt);
  let low: vec3f = vec3f(min(cell, vec3i(2)));
  let high: vec3f = vec3f(min(vec3i(${a.n - 1}) - cell, vec3i(2)));
  if (low.x < 1.5) { v.x = max(v.x, 0.0); }
  if (low.y < 1.5) { v.y = max(v.y, 0.0); }
  if (low.z < 1.5) { v.z = max(v.z, 0.0); }
  if (high.x < 1.5) { v.x = min(v.x, 0.0); }
  if (high.y < 1.5) { v.y = min(v.y, 0.0); }
  if (high.z < 1.5) { v.z = min(v.z, 0.0); }
  return vec4f(v, own.w);`;
  },
  // The passes, after the speeds of the cells (u): the rounds from p to pq and back, then the push into uq.
  passes: (cells, a, walls) => [...(walls ? [cells('k', { body: (c) => SOLVE.walls(c, a) })] : []), ...Array.from({ length: ROUNDS }, (_, k) => cells(k % 2 ? 'p' : 'pq', { body: (c) => SOLVE.round(k % 2 ? '_pq' : '_p')(c, a) })),
    cells('uq', { body: (c) => SOLVE.push(c, a) })],
};

// "colors" on "mix": the colour a point carries. It starts as its source gave it, and in every small step it takes a
// little of the colour of the cells around it, which is what its neighbours put there. Fast water takes all "mix" says,
// still water as much of that as "rest" says, so two paints marble while they are stirred and stay as they came to rest.
const mixes = (c) => c.choice('colors') !== 'keep';
// "paint": colours mix as pigments do (Kubelka and Munk): what a paint swallows of the light and what it scatters back
// add up, not the light it gives. So the points carry, per channel, how much is swallowed for what is scattered, and
// that is what mixes; the colour is worked back from it. Yellow and blue then make green, and a little dark paint
// goes a long way. A channel never is darker than 0.03: the blackest paint still gives some light back.
const paints = (c) => c.choice('colors') === 'paint';
// (Carried PAINT_GAIN times as large: what the points add to the cells is rounded to 1 / 65536, and of a light paint,
// which swallows next to nothing, the small shares at the rim of a point would round to nothing and it would bleach.)
export const PAINT_GAIN = 64;
const toPaint = (rgb) => `(pow(vec3f(1.0) - clamp(${rgb}, vec3f(0.03), vec3f(1.0)), vec3f(2.0)) / (2.0 * clamp(${rgb}, vec3f(0.03), vec3f(1.0))) * ${PAINT_GAIN}.0)`;
const fromPaint = (k) => `(vec3f(1.0) + ${k} - sqrt(${k} * ${k} + 2.0 * ${k}))`;
// "bands" on 6: the paint is a spectrum of six bands (pigments.js), in two grids of three: hue and hue2, ink and ink2.
const spectral = (c) => paints(c) && c.choice('bands') === '6';
// "cover": how strongly the paint of a point covers, a number of the points. A paint both swallows light and scatters
// it, and in a mix the two add up apart: a white that scatters four times as much counts four times. So the bands are
// carried times that strength, the strength itself rides in the fourth place of hue2 and mixes along, and the colour
// is worked back from the one over the other.
const coverOf = (c) => (paints(c) ? String(c.choice('cover') ?? '').trim() : '');
const second = (c) => spectral(c) || !!coverOf(c);
// One number of the points mixes along with their colour ("number"): which material a point is, for a Fluid Surface.
const alongOf = (c) => (mixes(c) ? String(c.choice('number') ?? '').trim() : '');
const inkRow = (part) => (c) => {
  const g = c.grid, r = rowsOf(c), hue = part ? '_hue2' : '_hue'; c.read(g); c.read(g + hue);
  return `  let t: vec2i = ${row('i', r)};
  let p0: vec4f = ${g}Raw(t);
  return mkPoint(p0.xyz, 0.0, vec3f(0.0), 0.0, ${g}${hue}Raw(t), select(0.0, 1.0, p0.w > 0.5 && i < ${r.rows}u), 0.0, 0.0, 0.0);`;
};
const hueOf = (part) => (c, a) => {
  const cover = coverOf(c), strong = cover ? ' * strong' : '';
  const g = c.grid, src = c.pts('source'), also = part ? '' : alongOf(c), hue = part ? '_hue2' : '_hue', ink = part ? '_ink2' : '_ink'; for (const k of ['', '_g', ink, hue, '_v']) c.read(g + k);
  return `  let i: u32 = u32(c.y * ${rowsOf(c).w} + c.x);
${boxLines(c, a)}${dtOf(c)}  let mine: vec4f = ${g}Raw(c);
  if (mine.w < 0.5) {
    if (i >= ${c.many('source')}) { return vec4f(0.0); }
    let s: Point = ${src}(i);
${cover ? `    let strong: f32 = clamp(s.${c.slotFrom('source', cover)}, 0.05, 20.0);\n` : ''}${spectral(c) ? bandsText('s.col.xyz / max(s.col.w, 0.0001)', part) : ''}${part && !spectral(c) ? '    return vec4f(0.0, 0.0, 0.0, strong);' : `    return vec4f(${spectral(c) ? toPaint('band') + strong : paints(c) ? toPaint('(s.col.xyz / max(s.col.w, 0.0001))') + strong : 's.col.xyz'}, ${also ? `s.${c.slotFrom('source', also)}` : part && cover ? 'strong' : '0.0'}); // it starts with the colour its source gave it`}
  }
  let last: vec4f = ${g}${hue}Raw(c);
  if (dt <= 0.0) { return last; }
  var q: Point = mkPoint(mine.xyz, 0.0, vec3f(0.0), 0.0, vec4f(0.0), 1.0, 0.0, 0.0, 0.0);
  // (how many points a cell holds is what the first pass of this step counted: the points have not moved since)
  var sum: vec4f = vec4f(0.0);
  var all: f32 = 0.0;
  for (var j: i32 = 0; j < 27; j++) {
    let k: u32 = u32(j);
${shareOf(a).replace(/^ {2}/gm, '    ')}    if (inside) { sum = sum + w * ${g}${ink}Raw(${tileAt(a)}); all = all + w * ${g}_gRaw(${tileAt(a)}).x; }
  }
  if (all < 0.000001) { return last; }
  let pace: f32 = clamp(length(${g}_vRaw(c).xyz) / ${SLOW}.0, 0.0, 1.0);
  let much: f32 = clamp(${c.u('mix')}, 0.0, 1.0);
  let rate: f32 = 240.0 * much * much * mix(clamp(${c.u('rest')}, 0.0, 1.0), 1.0, pace);
  return mix(last, sum / all, 1.0 - exp(-dt * rate));`;
};

// Jelly: one column of how the bit around a point is turned and stretched. It follows the way the speed changes around
// the point. Where it has not started yet it is the column of "as it was".
const shapeOf = (k) => (c) => {
  const g = c.grid; for (const n of ['', '_cx', '_cy', '_cz', '_e' + k]) c.read(g + n);
  return `  let start: vec3f = vec3f(${[0, 1, 2].map((j) => (j === 'abc'.indexOf(k) ? '1.0' : '0.0')).join(', ')});
  if (${g}Raw(c).w < 0.5) { return vec4f(start, 0.0); }
${dtOf(c)}  let f: vec3f = ${g}_e${k}Raw(c).xyz;
  if (dt <= 0.0) { return vec4f(f, 0.0); }
  var to: vec3f = f + dt * vec3f(dot(${g}_cxRaw(c).xyz, f), dot(${g}_cyRaw(c).xyz, f), dot(${g}_czRaw(c).xyz, f));
  // "melt": it forgets its shape, slowly, and then flows as a thick liquid does.
  to = mix(to, start, 1.0 - exp(-dt * max(${c.u('melt')}, 0.0)));
  return vec4f(clamp(to, vec3f(-4.0), vec3f(4.0)), 0.0);`;
};
// Jelly: the stiffness of the fluid is shared out between its volume and its shape, so that a push never runs further
// than it does in water (FAST of a cell in one small step): of 1 + 2 f parts, f go to the shape. f is "firm" squared,
// so that the soft half of the slider is where a pudding sags.
const shared = (c) => `pow(clamp(${c.u('firm')}, 0.0, 1.0), 2.0)`;

// What a point does to the speed of the cells around it. Pressure: 0 at rest, more than in proportion when it is pushed
// together, and where the fluid is pulled apart only as much as "cohesion" says. Viscosity: neighbours share their speed.
// Viscosity alone, for "solve": what it does to the speed goes with the speed the point gives its cells.
const thickOf = (c) => `${dtOf(c)}  let g: vec3f = (vec3f(at) - u) * 4.0 / h;
  let least: f32 = min(h.x, min(h.y, h.z));
  let thick: f32 = min(max(${c.u('viscosity')}, 0.0) * 100.0, 0.1 * least * least / max(dt, 0.00001));
  let vx: vec3f = q.nrm + vec3f(q.nrm.x, q.home.x, q.col.x);
  let vy: vec3f = q.home + vec3f(q.nrm.y, q.home.y, q.col.y);
  let vz: vec3f = q.col.xyz + vec3f(q.nrm.z, q.home.z, q.col.z);
`;
const pushOf = (c, a) => `${boxLines(c, a)}${dtOf(c)}${shareOf(a)}  let g: vec3f = (vec3f(at) - u) * 4.0 / h;
  let least: f32 = min(h.x, min(h.y, h.z));
  let pace: f32 = ${FAST} * least / max(dt, 0.00001) * clamp(${c.u('stiff')}, 0.0, 1.0); // how fast a push travels
  let x: f32 = q.a;
  var press: f32 = (x * x * x - 1.0) / (3.0 * x);
  press = select(press * clamp(${c.u('cohesion')}, 0.0, 1.0) * 0.2, press, press > 0.0);
  let thick: f32 = min(max(${c.u('viscosity')}, 0.0) * 100.0, 0.1 * least * least / max(dt, 0.00001));
  let vx: vec3f = q.nrm + vec3f(q.nrm.x, q.home.x, q.col.x);
  let vy: vec3f = q.home + vec3f(q.nrm.y, q.home.y, q.col.y);
  let vz: vec3f = q.col.xyz + vec3f(q.nrm.z, q.home.z, q.col.z);
${jelly(c) ? `  // Jelly: stretched one way it pulls the cells that way back, and the other way round. (Its three columns ride in
  // axes, frame and cap of the point, which a fluid has no other use for.)
  let back: vec3f = q.axes * dot(q.axes, g) + q.frame.xyz * dot(q.frame.xyz, g) + q.cap.xyz * dot(q.cap.xyz, g) - g;
  // How firm is a matter of the jelly and not of the cells: "firm" at 1 is a push that travels ${FIRMEST} heights of the
  // canvas in a second, whatever the resolution and the substeps. It can be no firmer than a third of what the cells
  // can carry in one small step (the rest keeps its volume), so a firm jelly in fine cells asks for more substeps.
  let part: f32 = ${shared(c)};
  let far: f32 = ${FIRMEST} * U.grid.y * U.cell;
  let holds: f32 = min(far * far * 3.0 * part / (1.0 + 2.0 * part), pace * pace / 3.0);
  let push: vec3f = ((pace * pace - 2.0 * holds) * press * g - holds * back - thick * vec3f(dot(vx, g), dot(vy, g), dot(vz, g))) * dt * w;
` : `  let push: vec3f = (pace * pace * press * g - thick * vec3f(dot(vx, g), dot(vy, g), dot(vz, g))) * dt * w;
`}${put(a, 'vec4f(push, 0.0)')}`;

export const fluid3dNode = ({ atlasOf, RES, BOX }) => ({
  moves: true,
  group: 'Points', title: 'Fluid 3D', also: ['3D Fluid', 'Water', 'Liquid', 'MPM', 'FLIP', 'Fluid solver', 'Simulation', 'Splash', 'Simulate', 'Jelly', 'Pudding', 'Soft body', 'Wobble', 'Gel'],
  help: 'Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest. The points of "source" (a Point Pattern on "ball" or "random 3d") are the water as it starts. ' +
    'Wire a Fluid Surface behind it to see it as one liquid, or Render Points to see the points. With "body" on "jelly" it keeps the shape of its source and wobbles, as pudding. It stays inside a box (the tab Box), and solid shapes go into "world". It wants about four points or more for every cell the water fills: with fewer points choose a lower "resolution".',
  in: [{ name: 'source', type: 'points', help: 'the water as it starts, filled with points (at most 65536, or more with "points" on the tab Solver). Points that only lie on a surface make a thin sheet' },
    { name: 'world', type: 'volume', help: 'solid shapes the water flows around. One that moves pushes the water. Make them at least two cells thick (see "resolution"), or water leaks through' }],
  types: { out: 'points' },
  params: {
    gravity: { v: 1800, min: -10000, max: 10000, soft: [-3000, 5000], px: true, help: 'how hard the water is pulled down, in pixels per second, per second; below 0 it falls up' },
    viscosity: { v: 2, min: 0, max: 1000, soft: [0, 100], help: 'how thick it is: 0 is water, 20 is oil, 100 is honey. What it can be at most grows with "substeps"' },
    cohesion: { v: 0.2, min: 0, max: 1, help: 'how much it holds together where it is pulled apart: more makes strings and drops, 0 makes loose spray' },
    room: { v: 1, min: 0.2, max: 4, soft: [0.5, 2], help: 'how much room the water takes at rest: 1 is as much as its source had, 2 is twice as much' },
    speed: { v: 1, min: 0, max: 2, help: 'how fast time goes for the water: 0 freezes it' },
    body: { v: 'liquid', choice: ['liquid', 'jelly'], fixed: true, help: '"liquid" flows and forgets its shape. "jelly" remembers the shape of its source: it wobbles, gives where it is pushed and springs back, as pudding does' },
    firm: { when: { body: ['jelly'] }, late: true, v: 0.5, min: 0, max: 1, help: 'how well the jelly keeps its shape: 0.2 is a pudding that sags and shakes for a long time, 1 is firm rubber. It is the same in coarse and in fine cells, as long as the cells can carry it: a firm jelly in fine cells or in a small box asks for more "substeps"' },
    grip: { when: { body: ['jelly'] }, late: true, v: 0, min: 0, max: 1, help: 'how well the jelly holds on to what it touches, the sides of its box and the shapes in "world": 0 slides, 1 sticks. A pudding that sticks to its plate wobbles and stays where it is' },
    melt: { when: { body: ['jelly'] }, late: true, v: 0, min: 0, max: 20, soft: [0, 4], help: 'how fast the jelly forgets its shape: 0 never, 1 slowly, 10 within a second, and then it flows as a thick liquid. Wire a Button into it and it melts when you say so' },
    colors: { v: 'keep', choice: ['keep', 'mix', 'paint'], fixed: true, help: '"keep": every point keeps the colour its source gave it, so two colours stay two colours however long they are stirred. "mix": points that meet share their colour, as two paints do: orange poured into lavender marbles and then blends. "paint": the same, but the colours mix as pigments do and not as light: yellow and blue make green where "mix" makes grey, and a little dark paint goes a long way. With either the solver costs about half as much again' },
    bands: { when: { colors: ['paint'] }, v: '3', choice: ['3', '6'], fixed: true, help: 'for "paint": how much the paint knows of its colour. "3" mixes red, green and blue each by itself. "6" makes a spectrum of six bands of every colour, from violet to deep red, and mixes those, as a paint box does: cyan and magenta make blue, magenta and yellow red, yellow and blue a brighter green. It costs one more round of the points, about as much again as mixing itself' },
    cover: { when: { colors: ['paint'] }, v: '', code: true, line: true, late: true, port: false, help: 'for "paint": the name of a number on the points that says how strongly their paint covers, as a Point Attribute writes it. 1 is as any paint; a white with 4 (20 at most) lightens a strong colour the way white paint does, and a glaze with 0.2 hardly shows in a mix. Empty: every paint covers as much, so a dark one wins. With "bands" on 3 it costs one more round of the points' },
    mix: { when: { colors: ['mix', 'paint'] }, late: true, v: 0.3, min: 0, max: 1, help: 'how fast colours blend where the fluid moves: 0.1 keeps marbled streaks for a long time, 0.3 blends in a few seconds, 1 blends at once' },
    number: { when: { colors: ['mix', 'paint'] }, v: '', code: true, line: true, late: true, port: false, help: 'the name of one number on the points that mixes along with their colour, such as the "material" a Point Attribute wrote (0 on one paint, 1 on the other). A Fluid Surface with the same name in its "material" then knows which material is where, also where the two have mixed. Empty: only the colours mix' },
    rest: { when: { colors: ['mix', 'paint'] }, late: true, v: 0.1, min: 0, max: 1, help: 'how much of "mix" is left in fluid that lies still: 0 keeps the streaks as they came to rest, 1 goes on blending until all of it is one colour' },
    substeps: { tab: 'Solver', v: 4, min: 1, max: 16, step: 1, port: false, help: 'how many small steps are taken per frame of 1/60 s: more makes the water less springy and costs as much more' },
    calm: { tab: 'Solver', v: 5, min: 0, max: 50, soft: [0, 20], help: 'how quickly slow water comes to rest; fast water does not notice. 0 lets it slosh on for a long time' },
    stiff: { tab: 'Solver', when: { pressure: ['squeeze'] }, v: 1, min: 0.1, max: 1, help: 'how hard it is to squeeze the water: lower makes it springy, like jelly' },
    resolution: { ...RES, v: '48', choice: ['24', '32', '48', '64', '96', '128'], tab: 'Solver', help: 'how many cells the box has each way: more shows finer splashes, and needs more points and more substeps' },
    pressure: { v: 'squeeze', choice: ['squeeze', 'solve'], tab: 'Solver', fixed: true, when: { body: ['liquid'] }, help: 'how the water pushes back. "squeeze" remembers how much every point was pushed together, as a push that travels from cell to cell, and needs about four "substeps" to hold. "solve" works out the push in all cells together, so that no water piles up: it holds with one substep, so set "substeps" to 1 and it costs about a quarter. It comes to rest as still as "squeeze", sloshes a little longer, does not take "stiff" and pulls drops together less ("cohesion")' },
    points: { v: '65536', choice: Object.keys(FLUID_POINTS), tab: 'Solver', help: 'the most points it holds: what comes in past that is left out. More points show finer drops and thinner sheets, and cost as much more; give them more cells too ("resolution"), about one for every four points of water' },
    ...BOX,
  },
  follows: () => true, // row for row the points of the source
  reads: (get) => [...(['mix', 'paint'].includes(get('colors')) && String(get('number') ?? '').trim() ? [String(get('number')).trim()] : []), ...(get('colors') === 'paint' && String(get('cover') ?? '').trim() ? [String(get('cover')).trim()] : [])],
  state: {
    prec: 'f32', turns: 'substeps', blends: true,
    steps: (c0) => {
      const a = atlasOf(+c0.choice('resolution')), r = rowsOf(c0), cells = (to, more) => ({ to, size: a.size, ...more }), points = (to, body) => ({ to, size: [r.w, r.w], points: true, body: (c) => body(c, a) });
      const scatter = (to, point, put) => cells(to, { count: 'source', most: r.rows, per: 27, point, scatter: (c) => put(c, a) });
      return [
        scatter('g', (c) => pointRow(c), (c) => `${boxLines(c, a)}${shareOf(a)}  let d: vec3f = (vec3f(at) - u) * h;
${solve(c) ? thickOf(c) + put(a, 'vec4f(1.0, q.vel + vec3f(dot(q.nrm, d), dot(q.home, d), dot(q.col.xyz, d)) - thick * vec3f(dot(vx, g), dot(vy, g), dot(vz, g)) * dt) * w') : put(a, 'vec4f(1.0, q.vel + vec3f(dot(q.nrm, d), dot(q.home, d), dot(q.col.xyz, d))) * w')}`),
        points('r', STEPS.many),
        { to: 'm', size: [1, 1], body: STEPS.rest },
        ...(solve(c0) ? [] : [scatter('f', (c) => { return pointRow(c, `  q.a = ${c.grid}_vRaw(t).w;\n` + (jelly(c) ? `  q.axes = ${c.grid}_eaRaw(t).xyz;\n  q.frame = ${c.grid}_ebRaw(t);\n  q.cap = ${c.grid}_ecRaw(t);\n` : '')); }, pushOf)]),
        cells('u', { body: (c) => STEPS.cells(c, a) }),
        ...(solve(c0) ? SOLVE.passes(cells, a, c0.wired('world')) : []),
        points('cx', turnOf('x')), points('cy', turnOf('y')), points('cz', turnOf('z')),
        ...(jelly(c0) ? [points('ea', shapeOf('a')), points('eb', shapeOf('b')), points('ec', shapeOf('c'))] : []),
        points('v', STEPS.speed),
        ...(mixes(c0) ? [scatter('ink', inkRow(0), (c) => `${boxLines(c, a)}${shareOf(a)}${put(a, 'q.col * w')}`), points('hue', hueOf(0))] : []),
        ...(second(c0) ? [scatter('ink2', inkRow(1), (c) => `${boxLines(c, a)}${shareOf(a)}${put(a, 'q.col * w')}`), points('hue2', hueOf(1))] : []),
        points('', STEPS.place),
      ];
    },
  },
  out: { out: (c) => { const g = c.grid, r = rowsOf(c); c.read(g + '_v'); c.read(g + '_m'); if (mixes(c)) c.read(g + '_hue'); if (second(c)) c.read(g + '_hue2'); return `  var q: Point = ${c.pts('source')}(i);
  if (i >= ${r.rows}u) { q.size = 0.0; return q; }
  let t: vec2i = ${row('i', r)};
  let at: vec4f = ${g}Raw(t);
  if (at.w > 0.99) { // (below 1 in the picture between its first step and the one before)
    q.pos = at.xyz;
    q.vel = ${g}_vRaw(t).xyz;
${mixes(c) ? `    let hue: vec4f = ${g}_hueRaw(t);
${coverOf(c) ? `    let strong: f32 = max(${g}_hue2Raw(t).w, 0.0001); // (the bands are carried times how strongly the paint covers)\n` : ''}    q.col = vec4f(${((over) => (spectral(c) ? `${colourText(fromPaint(`max(hue.xyz${over}, vec3f(0.0))`), fromPaint(`max(${g}_hue2Raw(t).xyz${over}, vec3f(0.0))`))} * q.col.w` : paints(c) ? `${fromPaint(`max(hue.xyz${over}, vec3f(0.0))`)} * q.col.w` : 'hue.xyz'))(coverOf(c) ? ` / (${PAINT_GAIN}.0 * strong)` : ` / ${PAINT_GAIN}.0`)}, q.col.w);
${alongOf(c) ? `    q.${c.slot(alongOf(c))} = hue.w;\n` : ''}` : ''}  }
  // Once it runs, only the points it holds: the edge of a letter is sharper in the picture than it was for the solver, so
  // a Scatter may have a point here that never became water.
  if (at.w <= 0.0 && ${g}_mRaw(vec2i(0)).x > 0.0) { q.size = 0.0; }
  return q;`; } },
  uses: ['water that fills a glass', 'letters that melt and run off', 'a pudding that wobbles'],
});
