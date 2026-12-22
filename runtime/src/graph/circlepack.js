// bbops live — Circle Packing: a circle at every point, as large as there is room for, so they just touch.
//
// The circles are laid one after the other, in the order of the numbers of the points: every circle as large as it can
// be between the edge of the shape and the circles laid before it, up to "largest". One that would be smaller than
// "smallest" is not laid. The first circles are large, and the later ones fill the room that is left between them.
//
// On the GPU every point works out its radius at the same time, from the radii the points with lower numbers had in the
// round before. The first point is right after one round, the points that only wait for it after two, and so on: after
// as many rounds as the longest chain of points that wait for each other (a few dozen for points at random) every
// circle is what laying them one by one gives. Nothing depends on the order the GPU works in, so WebGPU and WebGL2 give
// the same circles.
//
//   ''  where every point is; w: its radius in cells, 0 not laid (yet), -1 no point
//   b   the same after a round (and the other way round in the next one): an even number of rounds ends in ''
//   n0 … n7  the neighbour grid: eight points a cell. A cell is about as wide as the smallest circle with its gap, or a
//       sixth of how far a circle looks, so it has room for the circles that can lie in it; a circle reads the square of
//       cells as far as the circles laid before it can reach (twice "largest" and the gap), and less far once it
//       has found that it is smaller: a cell further away than its radius, the gap and "largest" cannot make it smaller. A point that is not among the
//       eight of its cell is no point, or the others would not know it was there.

import { nearGrid, sideFor } from './near.js';

const ACROSS = 1024;
const SLOTS = 8;
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const roundsOf = (c) => +c.choice('rounds');
const cellSize = (c) => `max(max(${c.u('smallest')} * 2.0 + max(${c.u('gap')}, 0.0), (${c.u('largest')} * 2.0 + max(${c.u('gap')}, 0.0)) / 6.0), 0.01)`;
const near = nearGrid({ key: 'n', count: 'points', slots: SLOTS, flat: () => true, side: (c) => sideFor(c.room('points')), size: cellSize, place: (c, i) => { c.read(c.grid); return at(c.grid, i); } });

export const circlePackNode = {
  group: 'Points', title: 'Circle Packing', also: ['Pack circles', 'Circle pack', 'Packing', 'Bubbles', 'Dots that touch', 'Apollonian', 'Fill with circles', 'Discs'],
  help: 'Lays a circle at every point, as large as it can be between the edge of a shape and the circles laid before it: a shape filled with circles of many sizes that just touch. ' +
    'Give it many points (a Scatter): the first ones become circles of "largest", the later ones fill the room between them, smaller and smaller. Points with no room for "smallest" are left out. ' +
    'The size of every point is the radius of its circle, so a Render Points draws the circles, and the points go on to anything that takes points.',
  uses: ['a letter filled with circles that touch', 'bubbles that fill a shape', 'dots of many sizes for a poster'],
  in: [{ name: 'points', type: 'points', help: 'where the circles start: a Scatter over the shape gives circles of many sizes, a Pattern circles of one size' },
    { name: 'distance', type: 'mono', label: 'distance', help: 'the shape they fill: the "distance" of a Shape, or of a Mono to SDF behind a Text, in pixels, negative inside' }],
  types: { out: 'points' }, mask: false,
  params: {
    largest: { v: 60, min: 1, max: 400, soft: [4, 200], px: true, help: 'the radius of the first circles, in pixels; the later ones fill the room between them. Larger costs more: every circle looks as far as two of the largest' },
    smallest: { v: 3, min: 0, max: 200, soft: [0, 40], px: true, help: 'a circle that would be smaller than this radius is left out: larger leaves more room open between the circles' },
    gap: { v: 2, min: 0, max: 100, soft: [0, 20], px: true, help: 'the room between two circles, and between a circle and the edge, in pixels' },
    keep: { needs: 'distance', v: 'inside', choice: ['inside', 'outside'], help: '"inside" fills the shape, "outside" fills everything around it' },
    rounds: { v: '16', choice: ['8', '16', '32', '64'], help: 'how often every circle is worked out. Each round settles the circles that only wait for circles settled before; 16 is enough for points at random, a long row of points in order may need more. Too few leaves circles that overlap. It is worked out for every picture: fewer points and rounds are cheaper' },
  },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => {
      const size = sizeOf(c), layers = near.steps(c);
      // The grid of places is filled once (the points do not move); then pairs of rounds there and back.
      const ab = 1 + layers.length, ba = ab + 1;
      const list = [{ to: '', size, body: start }, ...layers, { to: 'b', size, body: (k) => round(k, '') }, { to: '', size, body: (k) => round(k, '_b') }];
      for (let k = 1; k < roundsOf(c) / 2; k++) list.push({ again: ab }, { again: ba });
      return list;
    },
  },
  out: { out: (c) => {
    const g = c.grid;
    c.read(g);
    return `  var q: Point = ${c.pts('points')}(i);
  let to: vec4f = ${at(g, 'i32(i)')};
  q.size = max(to.w, 0.0);
  return q;`;
  } },
};

// How far a place is from the edge of the shape, in cells: below 0 where no circle may be.
const field = (c, at2) => `(${c.choice('keep') === 'inside' ? '-' : ''}${c.in('distance', at2)}.x / U.cell)`;
const row = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(0.0, 0.0, 0.0, -1.0); }
`;
// Every point where it is, not laid yet.
function start(c) {
  return `${row(c)}  let q: Point = ${c.pts('points')}(u32(i));
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(q.pos.xy, q.pos.z, 0.0);`;
}
// One round: as large as it can be between the edge and the circles before it, as they were in the round before.
function round(c, now) {
  const g = c.grid + now;
  c.read(g);
  return `${row(c)}  let here: vec4f = ${at(g, 'i')};
  if (here.w < -0.5) { return here; }
  let gap: f32 = max(${c.u('gap')}, 0.0);
  let largest: f32 = max(${c.u('largest')}, 0.0);
  var r: f32 = largest;
  let me: vec3f = vec3f(here.xy, 0.0);
  var mine: bool = false;
${near.within(c, 'me', `i32(ceil((largest * 2.0 + gap) / ${cellSize(c)}))`, 'r + gap + largest', (j) => `          if (${j} >= i) { mine = mine || ${j} == i; continue; }
          let b: vec4f = ${at(g, j)};
          if (b.w <= 0.0) { continue; }
          r = min(r, length(here.xy - b.xy) - gap - b.w);
`)}  if (!mine) { return vec4f(here.xyz, -1.0); } // (not among the points of its own cell: the others cannot see it)
${c.wired('distance') ? `  r = min(r, ${field(c, 'here.xy')} - gap);
` : ''}  if (r < max(${c.u('smallest')}, 0.000001)) { return vec4f(here.xyz, 0.0); }
  return vec4f(here.xyz, r);`;
}
