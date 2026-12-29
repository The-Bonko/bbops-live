// bbops live — Fluid 2D: a liquid in the plane of the picture, one bit of it in every cell (reintegration tracking).
//
// Every cell of the grid holds one bit of liquid: where in the cell its middle is, how fast it goes, how much there is
// (its mass) and its colour. In a step every bit moves as a small square, a little wider than a cell ("spread"), and
// every cell gathers from the 25 cells around it what of those squares now lies over it: their mass, their speed and
// their colour, each by how much of it lies there, and where the middle of what it gathered is. Nothing is lost on the
// way, because together the parts of a square are always the whole of it; and because the middle of what a cell holds
// is kept to less than a cell, a thread of liquid one cell wide stays one, which is where the fine detail comes from.
// After that every bit is pushed by its neighbours as in SPH: a cell that holds more than "rest" pushes, one that
// holds less pulls (as far as "cohesion" lets it), so the liquid keeps its volume and draws into threads and drops.
// (After the method that Mykhailo Moroz calls reintegration tracking; this is a writing of our own.)
//
// The grids of the node, in the order of one small step (with "walls" wired the first one, w):
//   w   x: how much wall there is, yz: the way out of it (derived: worked out anew from the input)
//   n   xy: where the middle of the bit is, from the middle of its cell, in cells; zw: its speed, in cells per small step
//   m   x: its mass (1 is as full as the source fills it), yzw: its colour
//   ''  as n, with the forces of this small step on its speed
// Each small step reads only the grids of the step before, so the gathering for n and for m is the same sum twice.

import { STEP } from './step.js';

const CELL = 3;      // pixels: the cell that the sliders are tuned at (full grid, desktop quality)
const REACH = 2;      // the cells on either side that a cell gathers from (5 by 5)
const NONE = '0.000001'; // less mass than this is no liquid
// How far a bit may go in a small step, in cells: its square, at most "spread" wider than a cell, must stay within the
// cells that gather it, or some of it would be lost.
// "spread" as the square has it: as much smear in pixels per second on every grid (a finer cell takes more small steps,
// each smears a little, so each smears a little more in cells).
const spreadOf = (k) => `clamp(${k.u('spread')} * sqrt(${CELL}.0 / max(U.cell * ${k.scaleOfState}, 0.01)), 0.0, 1.0)`;
const hardest = (k) => `(${REACH}.0 - 1.0 - 0.5 * ${spreadOf(k)} - 0.02)`;
const scaleOf = (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1;
// Small steps in a step: "substeps" at a cell of 3 pixels, and as many more as a cell is smaller (a finer grid, a finer
// quality), so a bit goes as far on the screen in a step on every grid, and the liquid pours as fast (turnsBy below; the
// runtime fills in "n"). A cell of 1.5 pixels takes twice as many.
const turnsBy = (get, cell) => Math.ceil(Math.max(1, Math.round(get('substeps'))) * CELL / Math.max(cell, 0.25) - 0.001);
const dtOf = (k) => `(${STEP} / max(${k.u('n')}, 1.0))`;
// What a share "x" per small step of 1/180 s (3 small steps of a step at a cell of 3 pixels) is in a small step of dt: the
// same share per second however many small steps there are.
const perTime = (x, dt) => `(1.0 - pow(max(1.0 - clamp(${x}, 0.0, 1.0), 0.0), ${dt} * 180.0))`;

// What a cell gathers from the squares around it. Sets mass, mid (the middle of what it got, from the middle of the cell),
// vel (its speed times its mass), dye (its colour times its mass), and adds what the source gives.
const gather = (k) => {
  k.read(k.grid); k.read(`${k.grid}_m`);
  const walls = k.wired('walls');
  if (walls) k.read(`${k.grid}_w`);
  const box = k.choice('edges');
  return `  let last: vec2i = vec2i(ceil(U.grid / ${k.scaleOfState})) - vec2i(1);
  let room: vec2f = vec2f(last + vec2i(1));
  let here: vec2f = vec2f(c) + 0.5;
  let side: f32 = 0.5 + 0.5 * ${spreadOf(k)};
  var mass: f32 = 0.0;
  var mid: vec2f = vec2f(0.0);
  var vel: vec2f = vec2f(0.0);
  var dye: vec3f = vec3f(0.0);
  for (var j: i32 = -${REACH}; j <= ${REACH}; j++) {
    for (var i: i32 = -${REACH}; i <= ${REACH}; i++) {
      let q: vec2i = c + vec2i(i, j);
      if (q.x < 0 || q.y < 0 || q.x > last.x || q.y > last.y) { continue; }
      let mq: vec4f = ${k.grid}_mRaw(q);
      if (mq.x <= ${NONE}) { continue; }
      let s: vec4f = ${k.grid}Raw(q);
      var to: vec2f = vec2f(q) + 0.5 + s.xy + s.zw;
${walls ? `      // A bit that would move into a wall stays where it was this small step; the force below turns it away.
      let wt: vec2i = clamp(vec2i(floor(to)), vec2i(0), last);
      if (${k.grid}_wRaw(wt).x > 0.5 && ${k.grid}_wRaw(wt).x > ${k.grid}_wRaw(q).x) { to = vec2f(q) + 0.5 + s.xy; }
` : ''}${box === 'open' ? '' : box === 'open bottom' ? `      // The edges of the canvas hold it, but for the bottom, where it runs out.
      to = vec2f(clamp(to.x, side, room.x - side), max(to.y, side));
` : `      // The edges of the canvas hold it: the whole square stays inside.
      to = clamp(to, vec2f(side), room - vec2f(side));
`}      // From here on near the middle of this cell, and over the size of the square as the numbers have it: so the parts
      // of a square add up to it to the last bit, far from the corner of the canvas as well.
      let o: vec2f = to - here;
      let a0: vec2f = o - vec2f(side);
      let a1: vec2f = o + vec2f(side);
      let lo: vec2f = max(a0, vec2f(-0.5));
      let hi: vec2f = min(a1, vec2f(0.5));
      let e: vec2f = max(hi - lo, vec2f(0.0));
      let wide: vec2f = a1 - a0;
      let got: f32 = e.x * e.y / (wide.x * wide.y) * mq.x;
      if (got <= 0.0) { continue; }
      mass = mass + got;
      mid = mid + got * (lo + hi) * 0.5;
      vel = vel + got * s.zw;
      dye = dye + got * mq.yzw;
    }
  }
  if (mass > ${NONE}) { mid = mid / mass; }
  // The source fills its cells up to a mass of 1, at "emit" of what is missing in every small step.
  let well: f32 = clamp(${k.in('source')}.x, 0.0, 1.0);
  let add: f32 = max(well - mass, 0.0) * clamp(${k.u('emit')}, 0.0, 1.0);
${k.wired('dye') ? `  let given: vec4f = ${k.in('dye')};
  let ink: vec3f = select(${k.u('color')}, given.rgb / max(given.a, 0.0001), given.a > 0.001);
` : `  let ink: vec3f = ${k.u('color')};
`}${k.wired('flow') ? `  let pour: vec2f = ${k.in('flow')}.xy / U.cell / ${k.scaleOfState} * ${dtOf(k)};
` : '  let pour: vec2f = vec2f(0.0);\n'}  let whole: f32 = mass + add;
`;
};

// The forces on one bit, after it has been gathered: the push and pull of its neighbours, thickness, gravity, the
// pointer, the walls, and at most as fast as the grid lets it go.
const forces = (k) => {
  k.read(`${k.grid}_n`); k.read(`${k.grid}_m`);
  const walls = k.wired('walls');
  if (walls) k.read(`${k.grid}_w`);
  const press = (m) => `(${k.u('pressure')} * max(${m} / max(${k.u('rest')}, 0.05) - 1.0, -${k.u('cohesion')}))`;
  const box = k.choice('edges');
  return `  if (U.dt <= 0.0) { return ${k.grid}Raw(c); }
  let mine: vec4f = ${k.grid}_mRaw(c);
  if (mine.x <= ${NONE}) { return vec4f(0.0); }
  if (${k.u('clear')} > 0.5) { return vec4f(0.0); }
  let last: vec2i = vec2i(ceil(U.grid / ${k.scaleOfState})) - vec2i(1);
  let s: vec4f = ${k.grid}_nRaw(c);
  let at: vec2f = vec2f(c) + 0.5 + s.xy;
  let pi: f32 = ${press('mine.x')};
  var push: vec2f = vec2f(0.0);
  var near: f32 = 0.0;
  var along: vec2f = vec2f(0.0);
  for (var j: i32 = -${REACH}; j <= ${REACH}; j++) {
    for (var i: i32 = -${REACH}; i <= ${REACH}; i++) {
      if (i == 0 && j == 0) { continue; }
      let q: vec2i = c + vec2i(i, j);
      if (q.x < 0 || q.y < 0 || q.x > last.x || q.y > last.y) { continue; }
      let mq: f32 = ${k.grid}_mRaw(q).x;
      if (mq <= ${NONE}) { continue; }
      let sq: vec4f = ${k.grid}_nRaw(q);
      let d: vec2f = vec2f(q) + 0.5 + sq.xy - at;
      let w: f32 = exp(-dot(d, d));
      // Both push apart by the pressure of the two; below "rest" the pressure is less than 0, and they draw together.
      push = push - d * w * (pi + ${press('mq')}) * mq;
      near = near + w * mq;
      along = along + w * mq * (sq.zw - s.zw);
    }
  }
  let dt: f32 = ${dtOf(k)};
  var v: vec2f = s.zw + push * 0.25 / max(mine.x, 0.1);
  if (near > 0.0) { v = v + ${perTime(k.u('viscosity'), 'dt')} * along / near; }
  v.y = v.y + ${k.u('gravity')} / ${k.scaleOfState} * dt * dt;
${k.wired('flow') ? `  // A stream that takes it along: "drag" of the way to its speed, in every small step.
  let stream: vec2f = ${k.in('flow', 'at * ' + k.scaleOfState)}.xy / U.cell / ${k.scaleOfState} * dt;
  v = mix(v, stream, ${perTime(k.u('drag'), 'dt')});
` : ''}  // The pointer stirs it along the way it moves.
  let hand: vec2f = U.pointerVel / ${k.scaleOfState} * dt;
  let off: vec2f = (at * ${k.scaleOfState} - U.pointer) / max(${k.u('radius')}, 0.01);
  v = mix(v, hand, ${perTime(`${k.u('stir')} * exp(-dot(off, off)) * U.pointerOn * select(0.0, 1.0, dot(U.pointerVel, U.pointerVel) > 0.0)`, 'dt')});
${walls ? `  // A wall turns away what goes into it, and pushes out what is inside it.
  let wall: vec4f = ${k.grid}_wRaw(c);
  if (wall.x > 0.0) {
    let into: f32 = dot(v, wall.yz);
    if (into < 0.0) { v = v - wall.yz * into; }
    v = v + wall.yz * wall.x * 0.05;
  }
` : ''}${box === 'open' ? '' : `  if (c.x == 0) { v.x = max(v.x, 0.0); }
  if (c.x == last.x) { v.x = min(v.x, 0.0); }
  if (c.y == 0) { v.y = max(v.y, 0.0); }
${box === 'walls' ? '  if (c.y == last.y) { v.y = min(v.y, 0.0); }\n' : ''}`}  let most: f32 = min(${hardest(k)}, ${k.u('limit')} / ${k.scaleOfState} * dt);
  let fast: f32 = length(v);
  if (fast > most) { v = v * most / fast; }
  return vec4f(s.xy, v);`;
};

// The bits around a place of the picture, each a small round blot at its own middle: its mass (x) and colour (yzw),
// added up. So the picture is finer than the grid: a thread lies where its bits are, not on the cells.
const blots = (c) => c.fn('liquidAt', 'vec4f', () => {
  c.read(c.grid); c.read(`${c.grid}_m`);
  return `  let last: vec2i = vec2i(ceil(U.grid / ${c.scaleOfState})) - vec2i(1);
  let t: vec2f = p / ${c.scaleOfState};
  let b: vec2i = vec2i(floor(t));
  var sum: vec4f = vec4f(0.0);
  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) {
      let q: vec2i = b + vec2i(i, j);
      if (q.x < 0 || q.y < 0 || q.x > last.x || q.y > last.y) { continue; }
      let mq: vec4f = ${c.grid}_mRaw(q);
      if (mq.x <= ${NONE}) { continue; }
      let d: vec2f = t - (vec2f(q) + 0.5 + ${c.grid}Raw(q).xy);
      let w: f32 = mq.x * exp(-dot(d, d) / 0.32);
      sum = sum + vec4f(w, w * mq.yzw);
    }
  }
  return sum;`;
});
const cover = (c, sum) => `smoothstep(0.08, 0.45, ${sum}.x / max(${c.u('rest')}, 0.05))`;

export const fluid2dNode = {
  topics: ['Water and smoke>smoke', 'Interaction>inkcomb'], after: ['blend', 'trail', 'lightcast', 'ramp'],
  added: '2026-12-28', rule: 'verb',
  icon: '<path d="M12 3v5"/><path d="M12 8c0 3-3 4-3 7a3 3 0 0 0 6 0c0-3-3-4-3-7"/><path d="M4 21c2-2 4-2 6 0s4 2 6 0 4-2 4-2"/>',
  group: 'Simulate', title: 'Fluid 2D', also: ['Liquid', 'Water 2D', 'Liquid 2D', 'Reintegration tracking', 'SPH', 'Pour', 'Ink', 'Tendrils', 'Threads', 'Drip', 'Splash', 'Paint pour', 'Goo', 'Fluid simulation'],
  help: 'A liquid in the plane of the picture: it pours out of "source", falls, runs around "walls" in thin threads and drops, and gathers into pools. Nothing of it gets lost, and every cell holds one bit of it with its own place inside the cell, so a thread one pixel wide stays one. ' +
    'The pointer stirs it. "dye" is the liquid in the colour it was poured in (a picture with coverage), "density" how much liquid there is (a mask), "velocity" how fast it goes (pixels per second), for a Trail, a Warp or a Light Cast.',
  uses: ['ink or paint that pours over letters and drips off them in thin threads', 'a liquid on a touch screen in a museum that visitors push around with a hand'],
  in: [{ name: 'source', type: 'mono', label: 'mask', help: 'where liquid wells up: a Shape, the letters of a Text. It fills its cells at "emit" while it is there: fade it out (an Envelope on its opacity) to pour once' },
    { name: 'walls', type: 'mono', label: 'mask', help: 'what the liquid runs around: every place above 0.5. A soft edge (a Blur in front) gives it a smoother way around' },
    { name: 'dye', type: 'color', help: 'the colour of what wells up at each place; without it, "color"' },
    { name: 'flow', type: 'vector', label: 'flow', help: 'a stream that takes the liquid along (see "drag"), and the speed that new liquid starts with, in pixels per second: a Noise, a Smoke' }],
  types: { dye: 'color', density: { type: 'mono', label: 'mask' }, velocity: { type: 'vector', label: 'flow' } },
  mask: false, moves: true,
  tabs: { Liquid: true, Pointer: true, Source: true, Advanced: true },
  params: {
    gravity: { v: 500, min: -5000, max: 5000, soft: [-1500, 1500], px: true, help: 'how hard it is pulled down, in pixels per second per second; below 0 it falls up' },
    pressure: { v: 1, min: 0, max: 4, help: 'how hard it keeps its volume: low is soft and squashes into thin sheets, high is water that splashes' },
    rest: { tab: 'Liquid', v: 1, min: 0.3, max: 3, soft: [0.5, 2], help: 'how full it wants to be, against how full the source fills it: above 1 it draws together into threads and drops, below 1 it spreads out wide and thin' },
    cohesion: { v: 0.25, min: 0, max: 1, help: 'how much it holds together where it is pulled apart: more makes long threads and round drops, 0 falls apart into spray' },
    viscosity: { v: 0.1, min: 0, max: 1, help: 'how thick it is: 0 is water, 0.5 is oil, 1 is honey' },
    spread: { v: 0.1, min: 0, max: 1, help: 'how much it smears out in every step: 0 keeps the finest threads, 1 is soft and blurred' },
    limit: { tab: 'Liquid', v: 3000, min: 50, max: 20000, soft: [100, 5000], px: true, help: 'how fast it may go at most, in pixels per second. The grid sets a limit of its own as well: more "substeps" lets it go faster' },
    stir: { tab: 'Pointer', v: 1, min: 0, max: 1, help: 'how much the pointer takes the liquid along where it moves' },
    radius: { tab: 'Pointer', v: 60, min: 5, max: 600, soft: [10, 200], px: true, help: 'how far around the pointer it stirs, in pixels' },
    emit: { tab: 'Source', v: 1, min: 0, max: 1, help: 'how fast the source fills up: 1 at once, lower lets it come out thinner' },
    color: { tab: 'Source', v: [0.83, 1, 0.24], help: 'the colour of the liquid where no "dye" is wired' },
    drag: { tab: 'Source', v: 0.2, min: 0, max: 1, help: 'with "flow" wired: how much the stream takes the liquid along in every small step' },
    clear: { tab: 'Source', v: 0, min: 0, max: 1, help: 'an empty canvas while it is above 0.5: wire the "held" of a Key into it' },
    edges: { tab: 'Advanced', v: 'walls', choice: ['walls', 'open bottom', 'open'], fixed: true, help: 'what the edges of the canvas do: "walls" hold the liquid, "open bottom" lets it run out at the bottom (for a source that keeps pouring), "open" lets it go everywhere' },
    substeps: { tab: 'Advanced', v: 3, min: 1, max: 8, step: 1, port: false, help: 'small steps in a step, at a cell of 3 pixels: more is steadier and lets it go faster, and costs as many times the work. A finer grid or quality takes more by itself, so it pours as fast on every grid' },
    n: { late: true, v: 3, hidden: true, help: 'the small steps in a step, worked out by the runtime from "substeps" and the size of a cell' },
    grid: { tab: 'Advanced', v: 'full', choice: ['fine', 'full', 'half'], fixed: true, help: 'how fine the liquid is: "fine" has twice as many cells across, for threads half as thin, at four times the work; "half" is cheap' },
  },
  presets: [
    { name: 'Ink', help: 'thin threads that hold together and drip', params: {} },
    { name: 'Water', help: 'it splashes and flows apart', params: { pressure: 2, cohesion: 0.05, viscosity: 0.02, rest: 1 } },
    { name: 'Honey', help: 'thick and slow, it folds over itself', params: { viscosity: 0.85, cohesion: 0.5, gravity: 300, pressure: 0.6 } },
    { name: 'Mercury', help: 'it pulls itself into beads that roll', params: { rest: 1.8, cohesion: 0.8, pressure: 1.5, viscosity: 0.05 } },
  ],
  state: {
    prec: 'f32', scale: scaleOf, turns: 'substeps', turnsBy,
    steps: (c) => [
      ...(c.wired('walls') ? [{ to: 'w', derived: true, body: (k) => `  let a: f32 = clamp(${k.in('walls')}.x, 0.0, 1.0);
  let e: f32 = ${k.scaleOfState};
  let g: vec2f = vec2f(${k.in('walls', 'p + vec2f(e, 0.0)')}.x - ${k.in('walls', 'p - vec2f(e, 0.0)')}.x, ${k.in('walls', 'p + vec2f(0.0, e)')}.x - ${k.in('walls', 'p - vec2f(0.0, e)')}.x);
  let l: f32 = length(g);
  return vec4f(a, select(vec2f(0.0), -g / max(l, 0.000001), l > 0.00001), 0.0);` }] : []),
      // Where the middle of what a cell gathered is (from the middle of the cell) and its speed.
      { to: 'n', derived: true, body: (k) => `  if (U.dt <= 0.0) { return ${k.grid}Raw(c); }
${gather(k)}  if (whole <= ${NONE}) { return vec4f(0.0); }
  return vec4f(mid * mass / whole, (vel + pour * add) / whole);` },
      // How much it gathered, and its colour.
      { to: 'm', body: (k) => `  if (U.dt <= 0.0) { return ${k.grid}_mRaw(c); }
  if (${k.u('clear')} > 0.5) { return vec4f(0.0); }
${gather(k)}  if (whole <= ${NONE}) { return vec4f(0.0); }
  return vec4f(whole, (dye + ink * add) / whole);` },
      { to: '', body: forces },
    ],
  },
  out: {
    dye: (c) => `  let sum: vec4f = ${blots(c)}(p);
  if (sum.x <= ${NONE}) { return vec4f(0.0); }
  let a: f32 = ${cover(c, 'sum')};
  return vec4f(sum.yzw / sum.x * a, a);`,
    density: (c) => `  let sum: vec4f = ${blots(c)}(p);
  return vec4f(${cover(c, 'sum')});`,
    velocity: (c) => { c.read(`${c.grid}_m`); return `  let last: vec2i = vec2i(ceil(U.grid / ${c.scaleOfState})) - vec2i(1);
  let q: vec2i = clamp(vec2i(floor(p / ${c.scaleOfState})), vec2i(0), last);
  if (${c.grid}_mRaw(q).x <= ${NONE}) { return vec4f(0.0); }
  return vec4f(${c.grid}Raw(q).zw * U.cell * ${c.scaleOfState} / ${dtOf(c)}, 0.0, 0.0);`; },
  },
};
