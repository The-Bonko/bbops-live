// bbops live — Point Relax: points keep their distance from each other.
//
// Every point looks up the points near it in the neighbour grid (near.js) and moves away from those that are too close,
// each of the two half of the way. A few rounds of that spread a heap of points out evenly. Between Points Begin and
// Points End it is what makes them a heap of balls: every step they are put where they do not overlap, and the speed that
// is left is how far they really went (position based dynamics), so they lie on each other and roll off.
//
//   ''  where every point is; w: its radius, -1 no point
//   b   the same after a round (and the other way round in the next one). An odd number of rounds starts in b, so
//       the last round always ends in ''
//   n0 … n7  the neighbour grid: eight points a cell

import { nearGrid, sideFor } from './near.js';
import { sized, unitPct } from './box.js';

const ACROSS = 1024;
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const flat = (c) => c.choice('within') === 'plane';
// With "pieces" on "apart": the slot of the number "piece" (a Hold Shape keeps those together), else null.
const pieces = (c) => (c.choice('pieces') === 'apart' ? c.named('piece') : null);
const balanced = (c) => c.choice('balance') === 'on' || (c.choice('balance') === 'auto' && c.choice('pieces') === 'apart');
const pc = (c) => { if (c.choice('pieces') !== 'apart') return null; c.read(c.grid + '_pc'); return c.grid + '_pc'; };
// The number of the piece of every point (-1 for none).
const pieceRows = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(-1.0); }
  return vec4f(${pieces(c) ? `floor(${c.pts('points')}(u32(i)).${pieces(c)} + 0.5)` : '-1.0'});`;
const roundsOf = (c) => +c.choice('rounds');
const first = (c) => (roundsOf(c) % 2 ? '_b' : ''), other = (c) => (roundsOf(c) % 2 ? '' : '_b'); // the grid a pair of rounds starts in, and the one in between
const reach = (c) => `max(${sized(c, 'distance')}, 0.01)`;
// Where points may lie closer together than "distance" (pieces that overlap themselves, small balls among large ones) a
// cell as wide as the distance is soon full: it keeps 8 points and leaves out the rest. The cells are half as wide
// then, so the same ground keeps four times as many, and a point reads two cells further. More layers would cost a
// texture each, and a phone has 16 for a kernel.
const fine = (c) => flat(c) && (c.choice('pieces') === 'apart' || c.choice('apart') === 'size');
const near = nearGrid({ key: 'n', count: 'points', slots: 8, flat, side: (c) => sideFor(c.room('points')), size: (c) => (fine(c) ? `(${reach(c)} * 0.5)` : reach(c)), place: (c, i) => { c.read(c.grid + first(c)); return at(c.grid + first(c), i); } });

export const pointRelaxNode = {
  group: 'Points', title: 'Point Relax', also: ['Relax', 'Separate', 'Spread', 'Push apart', 'Collide', 'Collision', 'Self collision', 'Neighbours', 'Neighbors', 'Balls', 'Ball pit', 'Heap', 'Pile', 'Pack', 'Circle packing', 'Crowd', 'Blue noise', 'Even', 'Distribute', 'Repel', 'Keep apart', 'Avoid each other'],
  help: 'Keeps points apart: every point moves away from the points that are closer to it than "distance". On its own it spreads a heap of points out evenly, in a few rounds. ' +
    'Between Points Begin and Points End the points bump into each other, as balls: with a Point Force that pulls them down and a Point Collide as the floor they lie in a heap. Put it behind the forces, and set "substeps" on the Points End to 4 or more for a heap that does not sink in. ' +
    'With "apart" on "size" every point keeps its own size free, so large and small points pack together.',
  uses: ['a heap of balls that fall on each other', 'letters filled with dots that do not overlap', 'a crowd that makes room'],
  in: [{ name: 'points', type: 'points', help: 'the points that keep their distance' },
    { name: 'distance', type: 'mono', label: 'distance', help: 'a shape they stay out of, or inside of: the "distance" of a Shape or of a Mono to SDF behind a Text, in pixels, negative inside. They are kept there in every round, so a heap can lean on it' },
    { name: 'volume', type: 'volume', help: 'a shape in space they stay out of: a Shape 3D, an Extrude' }],
  types: { out: 'points' }, mask: false,
  reads: (get) => (get('pieces') === 'apart' ? ['piece'] : []),
  params: {
    apart: { v: 'distance', choice: ['distance', 'size'], help: '"distance": every two points stay "distance" apart. "size": every point keeps its own size free, as a ball of that radius; "distance" is then the largest ball it counts' },
    distance: { v: 24, min: 1, max: 1000, soft: [2, 120], px: true, help: 'how far apart two points stay, in pixels. With "apart" on "size": the width of the largest ball' },
    unit: unitPct('"distance" and "margin"'),
    strength: { v: 1, min: 0, max: 1, help: 'how much of an overlap is undone in a round: 1 is hard balls, less is soft' },
    bounce: { v: 0.3, min: 0, max: 1, help: 'between Points Begin and Points End: how much of the speed away from each other they keep: 0 is balls of clay, 1 is rubber, and makes a heap restless' },
    keep: { needs: 'distance', v: 'outside', choice: ['outside', 'inside'], help: 'for "distance": "outside" makes the shape something they lie on or around, "inside" makes it a box or a letter they fill' },
    margin: { v: 0, min: -50, max: 200, soft: [0, 20], px: true, late: true, help: 'for "distance" and "volume": how far they stay from the edge, on top of their own radius, in pixels' },
    rounds: { v: '2', choice: ['1', '2', '4', '8'], help: 'how many times it is worked out. More spreads further in one go and makes a heap firmer, and costs that many times as much' },
    pieces: { v: 'all', choice: ['all', 'apart'], help: '"apart": points with the same number "piece" do not push each other, only the points of other pieces. For a Hold Shape, whose pieces (boxes, letters) can then have points that overlap, so nothing slips in between' },
    balance: { v: 'auto', choice: ['auto', 'off', 'on'], help: 'between Points Begin and Points End: "auto" is "on" when "pieces" is "apart", else "off". "on" gives every two balls that push each other away the same speed back, so a heap does not slowly wander off to one side. "off" is how it was' },
    roll: { v: 'off', choice: ['off', 'on'], help: 'between Points Begin and Points End: "on" lets every point turn as it rolls over what it lies on, so a mark or a letter on it rolls along. In the air it keeps its turn' },
    within: { v: 'plane', choice: ['plane', 'space'], help: '"plane": points move apart over the canvas and keep their depth. "space": in depth as well' },
  },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => {
      // (With "pieces" on "apart" the number of the piece of every point goes first in a grid of its own, "pc": read from
      // the points in a round it would bring all that made them into that kernel.)
      const size = sizeOf(c), layers = near.steps(c), pc = c.choice('pieces') === 'apart' ? 1 : 0;
      const list = [...(pc ? [{ to: 'pc', size, body: pieceRows }] : []), { to: first(c).slice(1), size, body: places }, ...layers, { to: other(c).slice(1), size, body: (k) => round(k, first(k)) }];
      if (roundsOf(c) > 1) list.push({ to: first(c).slice(1), size, body: (k) => round(k, other(k)) });
      for (let k = 1; k < roundsOf(c) / 2; k++) list.push(...layers.map((_, n) => ({ again: pc + 1 + n })), { again: pc + 1 + layers.length }, { again: pc + 2 + layers.length });
      return list;
    },
  },
  out: { out: (c) => {
    const g = c.grid;
    c.read(g);
    return `  var q: Point = ${c.pts('points')}(i);
  let to: vec4f = ${at(g, 'i32(i)')};
  if (to.w < -0.5) { return q; }
${c.inBlock ? `  let dt: f32 = ${c.dt};
  if (dt <= 0.0) { return q; }
  // Where it would be without the others, and how far they moved it. It ends where they put it, and of the speed that
  // gives it away from them it keeps a part ("bounce"): all of it would make a heap boil, as each round overshoots a little.
  let free: vec3f = q.vel / U.cell * exp(-${c.ofEnd('drag')} * dt);
  var push: vec3f = to.xyz - (q.pos + free * dt);
${flat(c) ? '  push.z = 0.0;\n' : ''}  let l: f32 = length(push);
  var go: vec3f = free;
${balanced(c) ? `  // Balanced: the speed it gets is a fixed part of how far it was put, so what one ball gets the other gets back and a
  // heap does not wander off (with a speed cut per ball, as below, it slowly does).
  go = free + push / dt * (0.5 + 0.5 * clamp(${c.u('bounce')}, 0.0, 1.0));` : `  if (l > 0.000001) {
    let n: vec3f = push / l;
    let had: f32 = dot(free, n);
    go = free + n * (min(had + l / dt, max(had, 0.0)) + clamp(${c.u('bounce')}, 0.0, 1.0) * max(had + l / dt - max(had, 0.0), 0.0) - had);
  }`}
  // The Points End takes its drag off this speed and moves the point along it: it then lands where it was put.
  q.pos = q.pos + (free + push / dt - go) * dt;
  q.vel = go * U.cell * exp(${c.ofEnd('drag')} * dt);${c.choice('roll') === 'on' ? `
  // Rolling: of the way it goes in this step, the part along what it lies on (across the push it gets) turns it.
  if (l > 0.000001) {
    let along: vec2f = vec2f(-push.y, push.x) / l;
    q.turn = q.turn + dot(go.xy * dt, along) / max(to.w, 0.0001);
  }` : ''}` : `  q.pos = ${flat(c) ? 'vec3f(to.xy, q.pos.z)' : 'to.xyz'};`}
  return q;`;
  } },
};

// How far a place is from the edge of the shape in "distance", in cells; below 0 where a point may not be.
const field = (c, at2) => `(${c.choice('keep') === 'inside' ? '-' : ''}${c.in('distance', at2)}.x / U.cell)`;
const row = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(0.0, 0.0, 0.0, -1.0); }
`;
// Where every point would be without the others, and how much room it asks for.
function places(c) {
  const most = `${reach(c)} * 0.5`;
  return `${row(c)}  let q: Point = ${c.pts('points')}(u32(i));
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
${c.choice('pieces') === 'apart' ? '  if (q.size < 0.01) { return vec4f(0.0, 0.0, 0.0, -1.0); } // (a speck of a piece that only holds its place in the rows: Letter Points)\n' : ''}${c.inBlock ? `  let dt: f32 = ${c.dt};
  var at: vec3f = q.pos + q.vel / U.cell * dt * exp(-${c.ofEnd('drag')} * dt);` : '  var at: vec3f = q.pos;'}
${flat(c) ? '  at.z = 0.0;\n' : ''}  return vec4f(at, ${c.choice('apart') === 'size' ? `min(q.size, ${most})` : most});`;
}
// One round: away from every point that is too close, half of the way each.
function round(c, now) {
  const g = c.grid + now, sdf = c.wired('volume') ? c.vol('volume') : null;
  c.read(g);
  return `${row(c)}  let here: vec4f = ${at(g, 'i')};
  if (here.w < -0.5) { return here; }
  let me: vec3f = here.xyz;
  var away: vec3f = vec3f(0.0);
${pc(c) ? `  let mine: f32 = ${at(pc(c), 'i')}.x;
` : ''}${(fine(c) ? (body) => near.within(c, 'me', '2', reach(c), body) : (body) => near.each(c, 'me', body))((j) => `      if (${j} == i) { continue; }${pc(c) ? `\n      if (${at(pc(c), j)}.x == mine) { continue; }` : ''}
      let b: vec4f = ${at(g, j)};
      if (b.w < -0.5) { continue; }
      let want: f32 = here.w + b.w;
      let v: vec3f = me - b.xyz;
      let l: f32 = length(v);
      if (l >= want) { continue; }
      var dir: vec3f = v / max(l, 0.0000001);
      if (l < 0.0001 * want) { // in the same place: each its own way, and the two of them opposite ways
        let lo: u32 = u32(min(i, ${j}));
        let hi: u32 = u32(max(i, ${j}));
        let turn: f32 = rnd(lo, hi, 7u) * 6.2831853;
        let up: f32 = ${flat(c) ? '0.0' : 'rnd(lo, hi, 11u) * 2.0 - 1.0'};
        dir = vec3f(vec2f(cos(turn), sin(turn)) * sqrt(1.0 - up * up), up);
        if (i > ${j}) { dir = dir * -1.0; }
      }
      away = away + dir * ((want - l) * 0.5);
`)}  // (All of them added up: a ball under a heap is pushed up by the two below it as hard as it is pushed down. No further than its own radius in a round.)
  let far: f32 = length(away);
  var to: vec3f = me + away * (min(far, here.w) / max(far, 0.0000001) * clamp(${c.u('strength')}, 0.0, 1.0));
${c.wired('distance') ? `  { let gap: f32 = ${field(c, 'to.xy')} - here.w - ${sized(c, 'margin')};
    if (gap < 0.0) {
      let n: vec2f = vec2f(${field(c, 'to.xy + vec2f(1.0, 0.0)')} - ${field(c, 'to.xy - vec2f(1.0, 0.0)')}, ${field(c, 'to.xy + vec2f(0.0, 1.0)')} - ${field(c, 'to.xy - vec2f(0.0, 1.0)')});
      to = vec3f(to.xy - n / max(length(n), 0.0001) * gap, to.z);
    } }
` : ''}${sdf ? `  { let gap: f32 = ${sdf}(to).x - here.w - ${sized(c, 'margin')};
    if (gap < 0.0) {
      let e: vec2f = vec2f(0.5, -0.5);
      ${flat(c) ? 'var' : 'let'} n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(to + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(to + vec3f(e.y, e.y, e.x)).x
        + vec3f(e.y, e.x, e.y) * ${sdf}(to + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(to + vec3f(e.x, e.x, e.x)).x;
${flat(c) ? '      n.z = 0.0;\n' : ''}      to = to - n / max(length(n), 0.000001) * gap;
    } }
` : ''}  return vec4f(to, here.w);`;
}
