// bbops live — Hold Together: the points of a strand stay as far apart as they were. Hair, cords, tails, seaweed.
//
// It stands in a Points block. Every point has moved by itself there (gravity, wind, its own speed); this node says where
// it may be. From the root on every point is put at its distance from the one before it, in the direction it wanted to go
// ("follow the leader"). One walk along the strand is enough, so a strand never stretches, however hard you pull at it.
//
// With "as" on sheet the points are a grid that holds together both ways: holdsheet.js.
//
// "stiff" turns every link back to how it lies in the shape the strand was made in. The speed that is left is how far the
// point really went. The node hands that to the Points End, which moves the point: so it lands exactly where it is put.
//
//   b   where every point would go by itself, and which strand it is of (-1: no point)
//   r   where it is in the shape at rest
//   ''  where it may go; w: 1 is worked out, -1 not yet
//
// A pass walks LINKS points further along every strand, as in strands.js.

import { SHEET, sheetHangs, sheetOut, sheetSteps } from './holdsheet.js';
import { LINKS as LINKED, linkOut, linkSteps } from './holdlinks.js';

// How much of the pull on the next point a point feels itself. Without it a strand gains speed out of nothing and frizzes;
// all of it would never come to rest (Müller, Kim, Chentanez 2012).
const BACK = 0.9;
const LINKS = 8, ACROSS = 1024;
const STRANDS = { as: ['strands'] };
const TWO = { as: ['sheet'], sides: ['two'] };
const strandOf = (c) => c.named('path') || c.named('id');
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;

export const holdTogetherNode = {
  // Its rest lengths and pins are those of the canvas the points were born on: on a canvas of another size it starts again.
  restarts: () => true,
  group: 'Points', title: 'Hold Together', also: ['Hair', 'Rope', 'Cord', 'Chain', 'Cloth', 'Constraint', 'Distance constraint', 'Dynamics', 'Tail', 'Pendulum', 'Swing', 'Vellum', 'Wire', 'Fabric', 'Sheet', 'Flag', 'Curtain', 'Banner', 'Net', 'Trampoline', 'Balloon', 'Inflate', 'Pressure', 'Soft body', 'Hold Shape', 'Rigid body', 'RBD', 'Shape matching', 'Boxes that fall', 'Bricks', 'Jelly'],
  help: 'Keeps the points of a strand at their distance from each other, between Points Begin and Points End, so a row of points hangs and swings as a hair or a cord. Put it last in the block, behind the Point Forces that pull at it. ' +
    'The points come from a Strands (or a Curves to Points), with "number" of the Points Begin on "as source" and "life" on 0. ' +
    '"stiff" brings a strand back to the shape it was made in: 0 is a loose cord, 1 is a wire. Wire the same Strands into "shape" as well when it moves: the roots then stay on it. Wire a volume into "volume" and the strands lie over it. ' +
    'With "as" on "sheet" the points hold together both ways, as cloth: use the points of a Point Pattern on "grid", say in "pins" where it hangs, and draw it with a Render Sheet. ' +
    'With "sides" on "two" it is a balloon: use the points of a Shape to Sheet. "pieces" on "collide" then keeps loose pieces, such as letters, out of each other. ' +
    'With "as" on "links" any two points that a Links node pairs keep their length: wire the Links into "links". "ties" makes them rods or ropes, "stretch" makes them springs, and a large point weighs more than a small one. ' +
    'With "as" on "shape" every piece keeps the shape it was born in (Hold Shape), so a box, a brick or a letter of points falls and tumbles as one thing: its points carry the same number "piece" (or "id"), and "stiff" at 1 is a rigid body, lower is jelly.',
  uses: ['hair that swings when a head turns or the wind blows', 'letters or lamps that hang on cords', 'a tail or a tentacle that drags behind', 'a flag, a curtain or a net'],
  in: [
    { name: 'points', type: 'points', help: 'the points of the strands, after everything that pulls at them' },
    { name: 'shape', type: 'points', help: 'optional: the strands at rest as they are now, point 1 to point 1. Without it that is where the points were born' },
    { name: 'volume', type: 'volume', help: 'a shape the strands stay out of: a Shape 3D, an Extrude' },
    { name: 'mask', type: 'mono', label: 'mask', aside: true, help: 'for a sheet with "pins" on "mask": where it is held, read at the place where each point was born' },
    { name: 'links', type: 'points', aside: true, help: 'for "links": the pairs that hold together, from a Links node' },
  ],
  types: { out: 'points', hangs: 'value' }, mask: false,
  onAsk: ['hangs'], // (its pass is made only when something reads it: holdsheet.js)
  names: (get, speaks) => (get('as') === 'sheet' && speaks('breaks') ? [{ name: 'loose', slot: 'c' }] : []),
  params: {
    // "shape" is the Hold Shape (holdshape.js), its engine (fronts.js).
    as: { v: 'strands', choice: ['strands', 'sheet', 'links', 'shape'], fixed: true, help: '"strands": every point holds on to the one before it, as hair or a cord. "sheet": the points are a grid and hold on to all of their neighbours, as cloth. "links": the pairs of a Links node, wired into "links", as the threads of a graph or a mobile. "shape": every piece keeps the shape it was born in, as a box or a letter that falls' },
    ties: { show: LINKED, v: 'rods', choice: ['rods', 'ropes'], help: 'for "links": "rods" keep their length both ways, "ropes" only keep them from going further apart' },
    anchor: { show: LINKED, v: 'none', choice: ['none', 'first', 'last'], help: 'for "links": a point that stays where it was born, as the hook of a mobile' },
    sides: { show: SHEET, v: 'one', choice: ['one', 'two'], fixed: true, help: 'for a sheet: "two" is a closed skin: the first half of the points is the front and the second half the back, and where both start in the same place they are sewn together. A Shape to Sheet makes such points' },
    pressure: { when: TWO, port: true, late: true, v: 1, min: -5, max: 20, soft: [0, 4], help: 'for a sheet with two sides: how hard it is blown up: 0 is empty, 1 a soft balloon, 4 a tight one. A high pressure also stretches the skin; more "rounds" stretches it less' },
    push: { show: TWO, v: 'each point', choice: ['each point', 'by area'], help: 'for a sheet with two sides: how the pressure is shared out. "each point" pushes every point as hard as the next: tight folds. "by area" pushes a piece of skin as hard as it is large, as air does: choose it for a balloon that nothing holds in its place, which else pushes itself along and turns' },
    meet: { show: TWO, v: 'in space', choice: ['in space', 'in the picture'], help: 'for "pieces" that collide: "in the picture" keeps them out of each other as you see them from the front, however far one lies behind the other. For flat pieces that all face you, such as letters in a heap, which else slide over each other' },
    brace: { show: SHEET, v: 'off', choice: ['off', 'on'], help: 'for a sheet: "on" also ties every point to the ones six and twelve further on, where the sheet between them is whole. A piece then keeps its shape under a weight, as a thick inflatable or a board, and "stiff" says how well; it costs about half as much again' },
    pins: { show: SHEET, v: 'top', choice: ['top', 'top corners', 'corners', 'left', 'mask', 'none'], help: 'for a sheet: where it is held. "top" is a curtain, "corners" a poster, "left" a flag, "none" lets it fall. Points wired into "shape" say where the pins are now' },
    breaks: { show: SHEET, wakes: true, late: true, v: 0, min: 0, max: 4, soft: [0, 0.5], help: 'for a sheet: a pin lets go when a hand (a Point Grab), the wind or the weight stretches the cloth by more than this part of its length: 0.05 lets go easily, 0.3 holds on; 0 never lets go. "hangs" says which part of the pins still holds, and is not below a half while a Point Grab has hold of the sheet' },
    stiff: { v: 0.2, min: 0, max: 1, help: 'how strongly a strand goes back to the shape it was made in: 0 not at all, as a cord; 1 at once, as a wire. Of a sheet it is how well it resists folds: 0 is silk, 1 is cardboard' },
    stretch: { when: { as: ['sheet', 'links'] }, port: true, late: true, v: 0, min: 0, max: 1, help: 'for a sheet: how far it stretches: 0 is cloth, 1 is thin rubber. On a balloon: 0 is foil that folds, 0.5 rubber that blows up round. For links: 0 is a rod or a rope, more is a spring that gives' },
    grip: { when: SHEET, port: true, late: true, v: 0.3, min: 0, max: 1, help: 'for a sheet on a "volume": how well it holds on to it: 0 slides off, 1 sticks' },
    self: { show: { as: ['sheet'], sides: ['one'] }, v: 'off', choice: ['off', 'on'], help: 'for a sheet: "on" keeps it from going through itself, for cloth that falls in a heap. It costs about three times as much' },
    pieces: { show: TWO, v: 'pass', choice: ['pass', 'collide', 'auto'], help: 'for a sheet with two sides: "collide" keeps loose pieces of the skin, such as the letters of a word, out of each other. It costs about twice as much. "auto" collides on Desktop and in a Render, and passes on Web' },
    rounds: { show: { as: ['sheet', 'links'] }, v: '20', choice: ['10', '20', '40'], help: 'for a sheet: in how many small steps a step is worked out. More is tighter: 20 for about a hundred points across, 40 for two hundred' },
    columns: { show: SHEET, v: 0, min: 0, max: 4096, step: 1, port: false, late: true, when: SHEET, help: 'for a sheet: how many points are beside each other. 0 finds it by itself: the columns of a Point Pattern, the points of a strand' },
    wide: { when: SHEET, late: true, v: 0, hidden: true }, // the same, filled in by the runtime
    root: { show: STRANDS, v: 'fixed', choice: ['fixed', 'free'], help: '"fixed" keeps the first point of every strand in its place, "free" lets it go with the forces: the rest drags behind it' },
    most: { show: { as: ['shape'] }, when: { as: ['shape'] }, v: '64', choice: ['16', '64', '256', '1024'], help: 'for "shape": how many points the largest piece has; more costs more. Behind that many a piece is cut off' },
    margin: { show: { as: ['strands', 'sheet', 'links'] }, v: 3, min: -50, max: 200, soft: [0, 20], px: true, help: 'for "volume": how far they stay from it, in pixels' },
    longest: { show: STRANDS, v: '64', choice: ['8', '16', '32', '64', '128'], help: 'how many points the longest strand has; more costs a little more. Behind the last one points are loose' },
  },
  laid: (get) => (get('as') === 'sheet' ? get('columns') : null),
  reads: (get, wired, speaks) => (get('as') === 'links' ? ['home', 'held'] : get('as') === 'sheet' ? ['home', 'held', ...(speaks('breaks') ? ['loose'] : [])] : ['home', 'path', 'id']),
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => {
      if (c.choice('as') === 'sheet') return sheetSteps(c);
      if (c.choice('as') === 'links') return linkSteps(c);
      const size = sizeOf(c);
      return [{ to: 'b', size, body: goes }, { to: 'r', size, body: rests }, { to: '', size, body: (k) => walk(k, true) },
        ...(+c.choice('longest') > LINKS ? [{ to: '', size, body: (k) => walk(k, false) }] : []), ...Array.from({ length: Math.max(0, +c.choice('longest') / LINKS - 2) }, () => ({ again: 3 }))];
    },
  },
  out: { out: (c) => {
    if (c.choice('as') === 'sheet') return sheetOut(c);
    if (c.choice('as') === 'links') return linkOut(c);
    c.read(c.grid); c.read(c.grid + '_b');
    return `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
  let to: vec4f = ${at(c.grid, 'i32(i)')};
  if (to.w < 0.5 || dt <= 0.0) { return q; }
  var go: vec3f = (to.xyz - q.pos) / dt;
  let me: vec4f = ${at(c.grid + '_b', 'i32(i)')};
  if (i + 1u < ${c.many('points')}) {
    let next: vec4f = ${at(c.grid + '_b', 'i32(i) + 1')};
    let then: vec4f = ${at(c.grid, 'i32(i) + 1')};
    if (then.w > 0.5 && abs(next.w - me.w) < 0.5) { go = go - (then.xyz - next.xyz) * (${BACK} / dt); }
  }
  // The Points End takes its drag off this speed and moves the point along it: it then lands on "to".
  q.pos = to.xyz - go * dt;
  q.vel = go * U.cell * exp(${c.ofEnd('drag')} * dt);
  return q;`;
  }, hangs: (c) => (c.choice('as') === 'sheet' ? sheetHangs(c) : '  return vec4f(1.0);') },
};

const rowOf = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(0.0, 0.0, 0.0, -1.0); }
`;
function goes(c) {
  const line = strandOf(c);
  return `${rowOf(c)}  let q: Point = ${c.pts('points')}(u32(i));
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let dt: f32 = ${c.dt};
  return vec4f(q.pos + q.vel / U.cell * dt * exp(-${c.ofEnd('drag')} * dt), ${line ? `abs(q.${line})` : '0.0'});`;
}
const rests = (c) => `${rowOf(c)}  let q: Point = ${c.wired('shape') ? c.pts('shape') : c.pts('points')}(u32(i));
  return vec4f(q.${c.wired('shape') ? 'pos' : 'home'}, 1.0);`;

// first: nothing in this grid is of now yet.
function walk(c, begin) {
  const g = c.grid, sdf = c.wired('volume') ? c.vol('volume') : null, free = c.choice('root') === 'free';
  c.read(g + '_b'); c.read(g + '_r');
  if (!begin) c.read(g);
  const link = c.fn('link', 'vec3f', () => {
    c.read(g + '_b'); c.read(g + '_r');
    return `  let rest: vec3f = ${at(g + '_r', 'j')}.xyz - ${at(g + '_r', 'j - 1')}.xyz;
  let far: f32 = length(rest);
  if (far < 0.00001) { return start; }
  let want: vec3f = ${at(g + '_b', 'j')}.xyz - start;
  let s: f32 = clamp(${c.u('stiff')}, 0.0, 1.0);
  var dir: vec3f = mix(want / max(length(want), 0.00001), rest / far, 1.0 - exp(-600.0 * s * s * s * ${c.dt}));
  if (length(dir) < 0.0001) { dir = rest / far; }
  var to: vec3f = start + dir / length(dir) * far;
${sdf ? `  for (var t: i32 = 0; t < 2; t++) {
    let gap: f32 = ${sdf}(to).x - ${c.u('margin')};
    if (gap >= 0.0) { break; }
    let e: vec2f = vec2f(0.5, -0.5);
    let n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(to + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(to + vec3f(e.y, e.y, e.x)).x
      + vec3f(e.y, e.x, e.y) * ${sdf}(to + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(to + vec3f(e.x, e.x, e.x)).x;
    let on: vec3f = to - n / max(length(n), 0.000001) * gap - start;
    if (length(on) > 0.0001) { to = start + on / length(on) * far; }
  }
` : ''}  return to;`;
  }, ', start: vec3f, j: i32');
  return `${rowOf(c)}${begin ? '' : `  let done: vec4f = ${g}Raw(c);
  if (done.w > -0.5) { return done; }
`}  let me: vec4f = ${at(g + '_b', 'i')};
  if (me.w < -0.5) { return vec4f(0.0); }
  // The nearest point before this one whose place is known: the root, or one of the pass before.
  var from0: i32 = -1;
  var spot: vec3f = vec3f(0.0);
  for (var t: i32 = 0; t <= ${LINKS}; t++) {
    let j: i32 = i - t;
    var root: bool = j == 0;
    if (j > 0) { root = abs(${at(g + '_b', 'j - 1')}.w - me.w) > 0.5; }
    if (root) { from0 = j; spot = ${free ? at(g + '_b', 'j') : at(g + '_r', 'j')}.xyz; break; }
${begin ? '' : `    let known: vec4f = ${at(g, 'j')};
    if (known.w > 0.5) { from0 = j; spot = known.xyz; break; }
`}  }
  if (from0 < 0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  for (var j: i32 = from0 + 1; j <= i; j++) { spot = ${link}(vec2f(0.0), spot, j); }
  return vec4f(spot, 1.0);`;
}
