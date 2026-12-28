// bbops live — Fuse: points that touch become one.
//
// Two points touch when they are closer than "touch" times the sum of their sizes. The larger one takes the other in: it
// gets its volume (drops: the cube of the radius adds up) or its area, and a speed of both; the smaller one is gone (in a
// Points block it is free again, and its Points Begin lets it be born anew). Of two of the same size the one with the
// lower row number stays. Every point decides from what all points were at the start of the step, so the order in which
// the video card works does not count.
//
// The neighbours come from the neighbour grid (near.js), in the plane: cells "reach" wide, so two points further apart
// than that are never seen as touching.
//
//   p        where every point is: xy, and its size in w (-1 for no point)
//   v        how fast it goes
//   n0 … n7  the neighbour grid
//   ''       x what it takes in (volume or area), yzw a speed (the sum of speed times what it took, or the fastest)
//            and below 0 in x: it is taken in itself

import { nearGrid, sideFor } from './near.js';

const ACROSS = 1024;
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const reach = (c) => `max(${c.u('reach')}, 0.01)`;
const near = nearGrid({ key: 'n', count: 'points', slots: 8, flat: () => true, side: (c) => sideFor(c.room('points')), size: reach, place: (c, i) => { c.read(c.grid + '_p'); return `vec4f(${at(c.grid + '_p', i)}.xy, 0.0, ${at(c.grid + '_p', i)}.w)`; } });
const row = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(0.0); }
`;
const much = (c, r) => (c.choice('as') === 'area' ? `(${r} * ${r})` : `(${r} * ${r} * ${r})`);

export const fuseNode = {
  topics: ['Particles'], after: ['pointcode', 'pointsend', 'renderpoints'],
  added: '2026-12-28', rule: 'verb',
  icon: '<circle cx="8" cy="12" r="4"/><circle cx="16" cy="12" r="3"/><path d="M11 9.5c1-.6 2-.6 3 0M11 14.5c1 .6 2 .6 3 0"/>',
  group: 'Points', title: 'Fuse', mask: false,
  also: ['Merge drops', 'Coalesce', 'Combine points', 'Join points', 'Absorb points', 'Blobs merge', 'Droplets merge', 'Accrete', 'Agglomerate', 'Cluster'],
  help: 'Points that touch become one: the larger takes the smaller in, and grows by its volume ("as": the cube of the size adds up, as drops of water do) or by its area (as spots of ink do). Of two of the same size the first row stays. The one that is taken in is gone; in a Points block it is free again to be born anew at the source. ' +
    'Between Points Begin and Points End it works every step: drops on a window that run into each other, cells that merge, a crowd of bubbles that pop into larger ones. It looks only "reach" around a point: no two points larger together than that should be able to touch.',
  uses: ['drops on a window that run into each other and run on as one', 'bubbles or blobs that merge into larger ones'],
  in: [{ name: 'points', type: 'points', help: 'the points that may fuse' }],
  types: { out: 'points' },
  params: {
    touch: { v: 0.8, min: 0, max: 2, help: 'how close two points have to be to fuse, as a part of the sum of their sizes: 1 is when their edges meet, less lets them overlap first' },
    reach: { v: 60, min: 2, max: 1000, soft: [10, 200], px: true, help: 'how far a point looks for others, in pixels: at least twice the size of the largest point' },
    as: { v: 'volume', choice: ['volume', 'area'], help: 'what adds up: "volume" (the cube of the size, as for drops and balls) or "area" (the square, as for flat spots)' },
    speed: { v: 'mean', choice: ['mean', 'fastest'], help: 'the speed of the point that comes of it: "mean" of both by how much each had, "fastest" the speed of the fastest of them (a running drop goes on at its speed when it takes up one that stood still)' },
  },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => {
      const size = sizeOf(c);
      return [
        { to: 'p', also: ['v'], size, body: (c) => `  more1 = vec4f(0.0);
${row(c).replace('return vec4f(0.0);', 'return vec4f(0.0, 0.0, 0.0, -1.0);')}  let q: Point = ${c.pts('points')}(u32(i));
  more1 = vec4f(q.vel, 0.0);
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(q.pos.xy, 0.0, q.size);` },
        ...near.steps(c),
        { to: '', size, body: (c) => { const p = c.grid + '_p', v = c.grid + '_v'; c.read(p); c.read(v); const fast = c.choice('speed') === 'fastest'; return `${row(c)}  let here: vec4f = ${at(p, 'i')};
  if (here.w <= 0.0) { return vec4f(0.0); }
  let me: vec3f = vec3f(here.xy, 0.0);
  let touch: f32 = max(${c.u('touch')}, 0.0);
  var took: f32 = 0.0;
  var way: vec3f = vec3f(0.0);
  var listed: bool = false;
  var lost: bool = false;
${fast ? `  way = ${at(v, 'i')}.xyz;
` : ''}${near.each(c, 'me', (j) => `      if (${j} == i) { listed = true; continue; }
      let b: vec4f = ${at(p, j)};
      if (b.w <= 0.0) { continue; }
      let d: vec2f = b.xy - here.xy;
      let t: f32 = (b.w + here.w) * touch;
      if (dot(d, d) >= t * t) { continue; }
      // the larger one stays; of two of the same size, the first row
      if (b.w > here.w || (b.w == here.w && ${j} < i)) { lost = true; continue; }
      let m: f32 = ${much(c, 'b.w')};
      took = took + m;
${fast ? `      let o: vec3f = ${at(v, j)}.xyz;
      if (dot(o, o) > dot(way, way)) { way = o; }` : `      way = way + ${at(v, j)}.xyz * m;`}
`)}  // Only a point that its cell lists can be seen by the others: one that is left out (a crowded cell) neither takes
  // in nor is taken in, so no water is counted twice or lost.
  if (!listed) { return vec4f(0.0); }
  if (lost) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  return vec4f(took, way);`; } },
      ];
    },
  },
  out: { out: (c) => {
    c.read(c.grid);
    const pow = c.choice('as') === 'area' ? '0.5' : '1.0 / 3.0';
    return `  var q: Point = ${c.pts('points')}(i);
  if (q.size <= 0.0 || q.life < 0.0) { return q; }
  let m: vec4f = ${at(c.grid, 'i32(i)')};
  if (m.x < 0.0) {
    // taken in: ${c.inBlock ? 'free again, to be born anew' : 'gone'}
${c.inBlock ? '    q.life = -1.0;\n    q.age = 0.0;\n' : ''}    q.size = 0.0;
    return q;
  }
  if (m.x <= 0.0) { return q; }
  let mine: f32 = ${much(c, 'q.size')};
  q.vel = ${c.choice('speed') === 'fastest' ? 'm.yzw' : '(q.vel * mine + m.yzw) / (mine + m.x)'};
  q.size = pow(mine + m.x, ${pow});
  return q;`;
  } },
};
