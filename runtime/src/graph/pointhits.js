// bbops live — Point Hits: points that touch a shape, as an event and a count. Coins, enemies, bullets, sparks.
//
// It stands in a Points block, as a Point Collide does, but it keeps nothing out: it only says that a point came in, and
// what happens to that point then (nothing, it dies, or it gets a push). What a game needs of it leaves the block as
// numbers: how many came in at this step, how many since the start, and the age of the last hit (an event, see event.js).
//
// A visit counts once. While a point touches, its own number (named by "name", "hit" by default) is exactly 1; after it
// has left the number fades. So "was it inside one step ago" is "is its number 1", and the same number colours what was
// hit (Point Style, Ramp). A point that dies needs no number: one that is dying is not counted again.
//
// The counting is a node with memory of its own, in two passes at every step of the block (and at every substep):
//
//   p   PARTS cells; cell k counts the points that came in among the rows k, k + PARTS, k + 2 PARTS, …
//   ''  two cells. 0: x the hits of this step, y the count since the start, z the seconds since the last hit,
//       w 1 once there was one. 1: x the step number it last ran in (so the substeps of one step add up).
//
// The passes ask the same question of the same points as the block does, before its Points End moves them (a node with
// a grid between a Begin and an End runs before the End: compile.js, "inside a block"), so the count is of this step,
// and the same on both backends: only whole numbers are added.

import { UNREACHED } from './nodekit.js';

const PARTS = 256;
const DIES = { then: ['die'] }, STAYS = { then: ['nothing', 'push'] };
const dies = (c) => c.choice('then') === 'die';
// Does it work at all: in a block that runs, with something to touch (and for "die": a block that lets points die).
const works = (c) => (c.wired('distance') || c.wired('mask')) && c.inBlock && (!dies(c) || !!c.born?.kills.includes(c.id));
const gap = (c, at) => `(${c.in('distance', at)}.x / U.cell)`; // in cells, negative inside
// Kernel text: does the point q touch? Its edge reaches into the distance, or its middle lies in the mask.
const touches = (c) => [
  c.wired('distance') ? `${gap(c, 'q.pos.xy')} - q.size * 0.5 - ${c.u('margin')} < 0.0` : '',
  c.wired('mask') ? `${c.in('mask', 'q.pos.xy')}.x > 0.5` : '',
].filter(Boolean).join(' || ');
// Kernel text for a point q that comes in: `there` (it is a point that can hit), `inside` (it touches now) and `came`
// (it does, and did not one step ago). The block and the count both work this out, from the same lines.
// A point is "new" in the step it is born and the one after: what stands in its number is then of its source.
const feels = (c) => `  let dt: f32 = ${c.dt};
  let young: bool = q.age < dt * 0.5;
  let there: bool = q.size > 0.0 && q.life >= 0.0 && !young${dies(c) ? ' && q.b - floor(q.b) < 0.1' : ''};
  var inside: bool = false;
  if (there) { inside = ${touches(c)}; }
  let came: bool = inside${dies(c) ? '' : ` && q.${c.slot(c.choice('name'))} < 1.0`};
`;

export const pointHitsNode = {
  kills: (get) => get('then') === 'die', // (a block with a point that can die here lets its points wait: bornOf in compile.js)
  moves: true,
  // Its place in the library, said here and not in the shared lists.
  topics: ['Particles>pointcollide', 'Interaction>counter'], after: ['counter', 'text', 'pointstyle', 'pointsend', 'event', 'director'], added: '2026-12-29', rule: 'verb',
  icon: '<circle cx="15" cy="12" r="6"/><path d="M2 12h5"/><circle cx="9" cy="12" r="1"/><path d="M19 3l1.5 1.5M21.5 8h-2M17 2v2"/>',
  group: 'Points', title: 'Point Hits', also: ['Hit test', 'Hit', 'Pickup', 'Pick up', 'Collect', 'Coin', 'Overlap', 'Trigger', 'Bullet', 'Enemy', 'Score', 'Touch', 'Enter', 'Collision event', 'On collision', 'Catch', 'Game'],
  help: 'Says when points touch a shape, between Points Begin and Points End: the coins a player picks up, the bullets that reach an enemy, the sparks that land on a logo. It keeps nothing out, as a Point Collide does; it only feels the touch. ' +
    'Wire the "distance" of a Shape into "distance" (a point touches when its edge reaches inside) or a picture into "mask" (when its middle lies where the mask is above a half). A visit counts once: a point that stays inside is not counted again until it has left. ' +
    '"then" says what happens to the point: nothing, it dies, or it gets a push away from the shape. Unless it dies it carries a number of its own ("name"): 1 while it touches, fading after it has left, for a Point Style, a Ramp or a Point Value. ' +
    'For the game: "hits" is how many points came in at this step, "count" how many since the start (wire it into the "a" of a Text that says "{a}"), and "hit" is an event, the seconds since the last one: into a Counter, an Event, a Director or the "time" of a Keys.',
  uses: ['coins that a player picks up in a small game, and a score that counts them', 'sparks that light a logo where they land on it'],
  in: [
    { name: 'points', type: 'points', help: 'the points that can hit: coins, bullets, sparks' },
    { name: 'distance', type: 'mono', label: 'distance', help: 'what they hit, as a distance: how far each place is from the edge, in pixels, negative inside (the "distance" of a Shape that a Controls steers, say). A point touches when its edge, by its size, reaches inside' },
    { name: 'mask', type: 'mono', label: 'mask', help: 'what they hit, as a picture: a point touches where the mask is above a half at its middle. With a distance as well: either of the two' },
  ],
  types: { out: 'points', hits: 'value', count: 'value', hit: { type: 'value', label: 'event' } },
  mask: false,
  params: {
    then: { v: 'nothing', choice: ['nothing', 'die', 'push'], fixed: true, help: 'what happens to a point that comes in. "nothing": it goes on, and only carries its number. "die": its life ends there, as with a Point Kill (a coin that is taken, a bullet that has hit). "push": it gets a kick away from the shape' },
    margin: { v: 0, min: -200, max: 400, soft: [-20, 100], px: true, help: 'for a distance: a point touches from this far outside the edge, in pixels (the reach of a hand that picks up). Negative: only when it is that deep inside' },
    push: { show: { then: ['push'] }, when: { then: ['push'] }, v: 400, min: -8000, max: 8000, soft: [0, 2000], help: 'for "push": the speed a point gets at the hit, in pixels per second, away from the shape (along its distance). Negative pulls it in. A mask has no direction: the point is then sent back the way it came' },
    shrink: { show: DIES, when: DIES, v: 0.15, min: 0, max: 10, soft: [0, 2], help: 'for "die": seconds in which the point shrinks away before it is dead' },
    after: { show: DIES, when: DIES, v: 'gone', choice: ['gone', 'born again'], help: 'for "die", what comes then: the point is gone for good (a coin), or it is born again at the source (a bullet, an enemy that comes back)' },
    name: { show: STAYS, v: 'hit', code: true, line: true, help: 'the name of the number each point carries: 1 while it touches, fading to 0 after it has left. Point Style, Ramp, Point Kill ("its number") and Point Value read it' },
    fades: { show: STAYS, when: STAYS, v: 0.5, min: 0, max: 10, help: 'how many seconds that number takes to fade to about a third, once the point has left' },
  },
  names: (get) => (get('then') === 'die' ? [] : [get('name')]),
  reads: (get) => (get('then') === 'die' ? [] : [get('name')]),
  state: {
    prec: 'f32',
    steps: () => [
      { to: 'p', size: [PARTS, 1], body: (c) => (!works(c) ? '  return vec4f(0.0);' : `  let n: i32 = i32(${c.many('points')});
  var many: f32 = 0.0;
  for (var j: i32 = c.x; j < n; j = j + ${PARTS}) {
    let q: Point = ${c.pts('points')}(u32(j));
${feels(c).replace(/^(?=.)/gm, '  ')}    if (came) { many = many + 1.0; }
  }
  return vec4f(many, 0.0, 0.0, 0.0);`) },
      { to: '', size: [2, 1], body: (c) => { c.read(c.grid); c.read(c.grid + '_p'); return `  let s: vec4f = ${c.grid}Raw(vec2i(0, 0));
  let ran: vec4f = ${c.grid}Raw(vec2i(1, 0));
  let again: bool = ran.y > 0.5 && ran.x == U.frame; // a later substep of the same step
  if (c.x == 1) { return vec4f(U.frame, 1.0, 0.0, 0.0); }
  var many: f32 = 0.0;
  for (var k: i32 = 0; k < ${PARTS}; k++) { many = many + ${c.grid}_pRaw(vec2i(k, 0)).x; }
  let hits: f32 = many + select(0.0, s.x, again);
  let age: f32 = select(s.z + select(U.dt, 0.0, again), 0.0, many > 0.5);
  return vec4f(hits, s.y + many, age, max(s.w, step(0.5, many)));`; } },
    ],
  },
  out: {
    out: (c) => {
      if (!works(c)) return `  return ${c.pts('points')}(i);`;
      const kills = dies(c), slot = kills ? null : c.slot(c.choice('name'));
      const way = c.wired('distance')
        ? `    var n: vec2f = vec2f(${gap(c, 'q.pos.xy + vec2f(1.0, 0.0)')} - ${gap(c, 'q.pos.xy - vec2f(1.0, 0.0)')}, ${gap(c, 'q.pos.xy + vec2f(0.0, 1.0)')} - ${gap(c, 'q.pos.xy - vec2f(0.0, 1.0)')});
    if (length(n) < 0.0001) { n = -q.vel.xy; } // (the very middle of a shape has no way out)
`
        : '    var n: vec2f = -q.vel.xy; // a mask has no direction: back the way it came\n';
      return `  var q: Point = ${c.pts('points')}(i);
${feels(c)}${kills ? `  if (came) {
    // As a Point Kill ends a life: the growing and shrinking of the Points End stops, and it goes on from the size it shows.
    let f: f32 = ${c.ofEnd('fade')};
    if (q.life > 0.0 && f > 0.0) {
      let t: f32 = clamp(q.age / q.life, 0.0, 1.0);
      q.size = q.size * smoothstep(0.0, f, t) * (1.0 - smoothstep(1.0 - f, 1.0, t));
    }
    let away: f32 = max(${c.u('shrink')}, 0.0);
    if (away <= 0.0) { q.size = 0.0; }
    q.life = max(q.age + away, 0.0001);
    q.b = floor(q.b) + ${c.choice('after') === 'gone' ? '0.25' : '0.5'};
  }
` : `${c.choice('then') === 'push' ? `  if (came) {
${way}    q.vel = vec3f(q.vel.xy + n / max(length(n), 0.0001) * ${c.u('push')}, q.vel.z);
  }
` : ''}  // Its number: 1 while it touches (that is also "it was inside one step ago"), below 1 and fading after it has left.
  if (young) { q.${slot} = 0.0; }
  else if (inside) { q.${slot} = 1.0; }
  else if (there) { q.${slot} = min(q.${slot}, 0.999) * exp(-dt / max(${c.u('fades')}, 0.01)); }
`}  return q;`;
    },
    hits: (c) => { c.read(c.grid); return `  return vec4f(${c.grid}Raw(vec2i(0, 0)).x);`; },
    count: (c) => { c.read(c.grid); return `  return vec4f(${c.grid}Raw(vec2i(0, 0)).y);`; },
    hit: (c) => { c.read(c.grid); return `  let s: vec4f = ${c.grid}Raw(vec2i(0, 0));
  return vec4f(select(${UNREACHED}, s.z, s.w > 0.5));`; },
  },
};
