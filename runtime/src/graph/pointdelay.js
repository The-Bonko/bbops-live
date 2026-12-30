// bbops live — Point Delay: every point as it was a moment before, a little later for each next one in the row.
//
// Whatever moves the points before this node (a Point Style with the mouse as its drive, a Stagger, a simulation) then
// runs through them as a wave: "Every next letter answers the mouse 80 ms later". The order of the turns is that of
// Stagger (turnOf in stagger.js), with the same words. A point at turn g is g × "step" late; for an order by place, the
// farthest point is as late as the last one in a row.
//
// The memory is a row of cells for every point: the last HISTORY steps of it, newest first, three cells a step (place and
// size; colour; turn, and w = 1 once it holds something). Every step all of them move on one step, the way Point Trail
// does it. Three more cells at the end of the row hold a spring for "follow: spring": the point goes after the place it
// would have had, with a speed of its own (as a Follow does for one number).

import { turnOf, varied, VARY } from './stagger.js';
import { STEP } from './step.js';

export const HISTORY = 128; // steps: a little over 2 seconds at 60 a second
const PARTS = 3, WIDE = HISTORY * PARTS + 3, MOST = 4096; // at most this many points have a memory; the rest go through as they are
const ONE_BY_ONE = ['forward', 'backward', 'centre', 'edges', 'random'];
const groupOf = (get) => (ONE_BY_ONE.includes(get('order')) && ['word', 'line'].includes(get('together')) ? get('together') : null);

// How many steps late point q of row i is, as kernel text (needs q and i). Ends with "late".
const lateOf = (c) => `${turnOf(c)}
  let late: f32 = clamp(o * max(turns - 1.0, 0.0) * max(${c.u('step')}, 0.0) * 0.001 / ${STEP}${c.has('vary') ? ` * (1.0 + 0.5 * ${varied(c, 221)})` : ''}, 0.0, ${HISTORY - 2}.0);`;

// Which two samples of the memory lie around "late", as kernel text: ka and kb, and t between them. shift: 1 while the
// memory has not yet moved on in this step (its sample k is then k + 1 steps old, and -1 is the point as it is now).
const between = (c, shift) => `  let j: i32 = i32(floor(late));
  let t: f32 = late - f32(j);
  let ka: i32 = j - ${shift};
  let kb: i32 = j + 1 - ${shift};`;

export const pointDelayNode = {
  counts: 'points', moves: true,
  group: 'Points', title: 'Point Delay', also: ['Delay', 'Echo', 'Lag per point', 'Delay per letter', 'Delay Effector', 'Follow per point', 'Spring per point', 'Cascade', 'Ripple', 'Time offset', 'Overlap'],
  help: 'Every point comes out as it was a moment before: the first as it is now, the next "step" milliseconds later, the one after that twice as late, and so on. ' +
    'Whatever moves the points before this node then runs through them as a wave: a Point Style with the mouse as its drive, a Stagger, a simulation. ' +
    '"order" says who is first, with the words of a Stagger; wire the "pressed at" of a Pointer into "place" with "order: from a place" and the wave starts where you click. ' +
    '"follow: spring" lets every point go after that place on a spring of its own, so it shoots past and swings back. ' +
    `It remembers about ${(HISTORY * 1 / 60).toFixed(1)} seconds, for at most ${MOST} points: letters and copies, not a cloud of dust.`,
  in: [{ name: 'points', type: 'points', help: 'the points that follow themselves: the letters of a Text after a Point Style, copies, the points of a block' },
    { name: 'picture', type: 'mono', help: 'for "order: from a picture": where it is dark a point is first, where it is 1 last' },
    { name: 'place', type: 'vector', help: 'for "order: from a place": that place, 0 to 1 over the canvas, as the "pos" or the "pressed at" of a Pointer gives it. It takes the place of px and py' }],
  types: { out: 'points' },
  params: {
    step: { v: 80, min: 0, max: 1000, soft: [0, 300], help: 'how many milliseconds each next point is later than the one before it' },
    order: { v: 'forward', choice: [...ONE_BY_ONE, 'from a place', 'in a direction', 'from a picture'], help: 'who is first: the first point (a Point Sort in front of this node says which one that is), the last, the middle one, the two ends, by chance, the points near a place, the points on one side, or the points where a picture is dark' },
    together: { show: { order: ONE_BY_ONE }, v: 'each point', choice: ['each point', 'word', 'line', 'name'], help: 'which points are late together: none, the letters of a word or of a line of a Text, or the points with the same number under a name' },
    group: { show: { together: ['name'] }, v: 'id', code: true, line: true, help: 'for "together: name": the name of the number, which counts 0, 1, 2 and so on' },
    groups: { show: { together: ['name'] }, v: 8, min: 1, max: 1000, soft: [1, 50], step: 1, help: 'for "together: name": how many groups there are. The words and lines of a Text are counted by themselves' },
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed: another order for "random", another character for every point with "vary"' },
    px: { show: { order: ['from a place'] }, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas width' },
    py: { show: { order: ['from a place'] }, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas height' },
    reach: { show: { order: ['from a place'] }, v: 80, min: 1, max: 400, soft: [10, 200], help: 'for "from a place": how far away the last ones are, in % of the canvas height' },
    direction: { when: { order: ['in a direction'] }, late: true, port: true, v: 0, min: -180, max: 180, help: 'for "in a direction": which way it runs, in degrees: 0 from left to right, 90 from top to bottom' },
    follow: { v: 'exact', choice: ['exact', 'spring'], help: '"exact": each point is just where it was. "spring": each point goes after that place on a spring, so it shoots past and swings back' },
    time: { show: { follow: ['spring'] }, v: 0.4, min: 0.05, max: 5, soft: [0.05, 2], help: 'for "spring": about how many seconds a point takes to get there' },
    bounce: { show: { follow: ['spring'] }, v: 0.5, min: 0, max: 1, help: 'for "spring": 0 arrives without swinging, 1 swings for a long time' },
    runup: { when: { follow: ['spring'] }, wakes: true, late: true, v: 0, min: 0, max: 3, soft: [0, 1.5], help: 'for "spring": a run-up. A point first goes a little the other way before it leaves, as a jumper bends the knees: 0 is none, 1 is about half its size' },
    speed: { when: { follow: ['spring'] }, late: true, v: 'as it came', choice: ['as it came', 'of the spring'], fixed: true, help: 'for "spring": the speed the points carry on. "of the spring" is how fast each one flies now, for a Render Type with "squash" or for streaks behind it' },
    ...VARY,
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    m: { v: 1, hidden: true }, // how many words or lines they make, also
  },
  reads: (get) => (ONE_BY_ONE.includes(get('order')) ? (get('together') === 'name' ? [get('group')] : []) : ['home']),
  groupOf,
  state: {
    prec: 'f32', size: (c) => [WIDE, Math.min(MOST, c.room('points'))],
    step: (c) => {
      const spring = c.choice('follow') === 'spring';
      return `  let s: u32 = u32(c.y);
  if (s >= ${c.many('points')}) { return vec4f(0.0); }
  if (U.dt <= 0.0) { return ${c.grid}Raw(c); }
  if (c.x < ${HISTORY * PARTS} && c.x >= ${PARTS}) { return ${c.grid}Raw(c - vec2i(${PARTS}, 0)); }
  let i: u32 = s;
  let q: Point = ${c.pts('points')}(s);
  if (c.x < ${PARTS}) {
    if (c.x == 0) { return vec4f(q.pos, q.size); }
    if (c.x == 1) { return q.col; }
    return vec4f(q.turn, 0.0, 0.0, 1.0);
  }
${spring ? `  // The spring: it goes after the place the point had "late" steps ago. (The memory has not moved on yet in this step:
  // its sample k is k + 1 steps old.)
${lateOf(c)}
${between(c, 1)}
  let row: i32 = c.y;
  var a0: vec4f = vec4f(q.pos, q.size);
  var a2: vec4f = vec4f(q.turn, 0.0, 0.0, 1.0);
  if (ka >= 0) { a0 = ${c.grid}Raw(vec2i(ka * ${PARTS}, row)); a2 = ${c.grid}Raw(vec2i(ka * ${PARTS} + 2, row)); }
  let b0: vec4f = ${c.grid}Raw(vec2i(kb * ${PARTS}, row));
  let b2: vec4f = ${c.grid}Raw(vec2i(kb * ${PARTS} + 2, row));
  var goal: vec4f = a0;
  var turn: f32 = a2.x;
  if (a2.w < 0.5) { goal = vec4f(q.pos, q.size); turn = q.turn; }
  else if (b2.w > 0.5) { goal = mix(a0, b0, t); turn = mix(a2.x, b2.x, t); }${c.has('runup') ? `
  { // the run-up: a little away from where it is about to go, at most about half its size
    let la: i32 = ka - 8;
    var lead: vec4f = vec4f(q.pos, q.size);
    if (la >= 0 && ${c.grid}Raw(vec2i(la * ${PARTS} + 2, row)).w > 0.5) { lead = ${c.grid}Raw(vec2i(la * ${PARTS}, row)); }
    let ahead: vec3f = lead.xyz - goal.xyz;
    let far: f32 = length(ahead);
    goal = vec4f(goal.xyz - ahead / max(far, 0.0001) * min(far * 0.5, max(goal.w, 1.0) * 0.5) * ${c.u('runup')}, goal.w);
  }` : ''}
  let sp: vec4f = ${c.grid}Raw(vec2i(${HISTORY * PARTS}, row));
  let sv: vec4f = ${c.grid}Raw(vec2i(${HISTORY * PARTS + 1}, row));
  let sr: vec4f = ${c.grid}Raw(vec2i(${HISTORY * PARTS + 2}, row));
  if (sr.z < 0.5) {
    if (c.x == ${HISTORY * PARTS}) { return goal; }
    if (c.x == ${HISTORY * PARTS + 1}) { return vec4f(0.0); }
    return vec4f(turn, 0.0, 1.0, 0.0);
  }
  let sw: f32 = 4.0 / max(${c.u('time')}${c.has('vary') ? ` * (1.0 + 0.5 * ${varied(c, 222)})` : ''}, 0.05);
  let sz: f32 = 1.0 - 0.92 * clamp(${c.u('bounce')}${c.has('vary') ? ` + 0.3 * ${varied(c, 223)}` : ''}, 0.0, 1.0);
  let nv: vec4f = sv + (sw * sw * (goal - sp) - 2.0 * sz * sw * sv) * U.dt;
  let nt: f32 = sr.y + (sw * sw * (turn - sr.x) - 2.0 * sz * sw * sr.y) * U.dt;
  if (c.x == ${HISTORY * PARTS}) { return sp + nv * U.dt; }
  if (c.x == ${HISTORY * PARTS + 1}) { return nv; }
  return vec4f(sr.x + nt * U.dt, nt, 1.0, 0.0);` : '  return vec4f(0.0);'}`;
    },
  },
  out: { out: (c) => {
    c.read(c.grid);
    const spring = c.choice('follow') === 'spring';
    return `  var q: Point = ${c.pts('points')}(i);
  if (i >= ${MOST}u) { return q; }
  let row: i32 = i32(i);
${spring ? `  let sr: vec4f = ${c.grid}Raw(vec2i(${HISTORY * PARTS + 2}, row));
  if (sr.z < 0.5) { return q; }
  let sp: vec4f = ${c.grid}Raw(vec2i(${HISTORY * PARTS}, row));
${lateOf(c)}
${between(c, 0)}
  let col: vec4f = mix(${c.grid}Raw(vec2i(ka * ${PARTS} + 1, row)), ${c.grid}Raw(vec2i(kb * ${PARTS} + 1, row)), select(t, 0.0, ${c.grid}Raw(vec2i(kb * ${PARTS} + 2, row)).w < 0.5));
  if (${c.grid}Raw(vec2i(ka * ${PARTS} + 2, row)).w > 0.5) { q.col = col; }
  q.pos = sp.xyz;
  q.size = max(sp.w, 0.0);
  q.turn = sr.x;
${c.choice('speed') === 'of the spring' ? `  q.vel = ${c.grid}Raw(vec2i(${HISTORY * PARTS + 1}, row)).xyz; // how fast it flies now
` : ''}  return q;` : `${lateOf(c)}
${between(c, 0)}
  let a2: vec4f = ${c.grid}Raw(vec2i(ka * ${PARTS} + 2, row));
  if (a2.w < 0.5) { return q; } // nothing there yet: as it is now
  let b2: vec4f = ${c.grid}Raw(vec2i(kb * ${PARTS} + 2, row));
  let u: f32 = select(t, 0.0, b2.w < 0.5);
  let a0: vec4f = mix(${c.grid}Raw(vec2i(ka * ${PARTS}, row)), ${c.grid}Raw(vec2i(kb * ${PARTS}, row)), u);
  q.pos = a0.xyz;
  q.size = max(a0.w, 0.0);
  q.col = mix(${c.grid}Raw(vec2i(ka * ${PARTS} + 1, row)), ${c.grid}Raw(vec2i(kb * ${PARTS} + 1, row)), u);
  q.turn = mix(a2.x, b2.x, u);
  return q;`}`;
  } },
  uses: ['letters that answer the mouse one after the other', 'points that spring back to their place a little late'],
};
