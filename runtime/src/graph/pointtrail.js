// bbops live — Point Trail: the way every point has come, as a strand of points behind it.
//
// Places are kept, not drawn, so the trail is a line that can be thin, lit, dashed or carried on, and never smears.
// For every point the grid has a row of cells: where it was, "every" steps apart, the newest first; w is which life of the
// point it was in (0: there was none). When a new one comes in all move on one cell. In between nothing changes, and the
// output reads between two of them, so the trail slides on smoothly and keeps its length.

import { STEP } from './step.js';

const ACROSS = 1024, MOST_ROWS = 1024; // 1048576 points at most
const longOf = (c) => +c.choice('points');
const trailsOf = (c) => ACROSS / longOf(c);
// Steps between two places, for a trail this long.
const everyOf = (c) => `max(ceil(${c.u('seconds')} / ${longOf(c) - 1}.0 / ${STEP} - 0.001), 1.0)`;
const lifeOf = (c) => (c.given('lives') ? `1.0 + f32(i32(max(floor(q.${c.given('lives')}), 0.0)) % 4096)` : '1.0');

export const pointTrailNode = {
  group: 'Points', title: 'Point Trail', also: ['Trail', 'Path', 'History', 'Ribbon', 'Streak', 'Light trail', 'Tracer', 'Comet', 'Tail', 'Track', 'Trail delay', 'Delayed copies'],
  help: 'Draws the way a point has come: behind every point it puts a row of points on the places where it was, as far back as "seconds". Show them with Render Lines; its "surface" into a Shade gives them light. ' +
    'It works on any points that move: out of a Points block, along a curve, or one that follows the mouse. It has a memory, so it starts at nothing and grows. Every point carries "path" (whose trail) and "along" (0 at the point itself, 1 at the end). ' +
    'For a picture that fades behind anything that moves there is Trail; for lines through a field without a memory there is Strands.',
  uses: ['light trails behind points in a Points block', 'a ribbon that a hand or a mouse draws in the air'],
  in: [{ name: 'points', type: 'points', help: 'the points that leave a trail' }],
  types: { out: 'points' },
  moves: true,
  params: {
    seconds: { v: 1, min: 0.05, max: 20, soft: [0.1, 5], help: 'how long the trail is: the way a point went in this many seconds' },
    points: { v: '32', choice: ['8', '16', '32', '64', '128'], help: 'how many points a trail has: more are smoother in a sharp bend and cost as much more. All trails together have at most 1048576' },
    fade: { v: 1, min: 0, max: 1, help: 'how much it fades towards its end: 0 not at all' },
  },
  count: (get, into) => +get('points') * Math.min(ACROSS * MOST_ROWS / +get('points'), into('points')),
  names: () => [{ name: 'path', slot: 'a' }, { name: 'along', slot: 'c' }],
  state: {
    prec: 'f32', size: (c) => [ACROSS, Math.min(MOST_ROWS, Math.max(1, Math.ceil(c.room('points') / trailsOf(c))))],
    step: (c) => `  let s: u32 = u32(c.y * ${trailsOf(c)} + c.x / ${longOf(c)});
  let k: i32 = c.x % ${longOf(c)};
  if (s >= ${c.many('points')}) { return vec4f(0.0); }
  let tick: f32 = floor(U.time / ${STEP} + 0.5);
  let every: f32 = ${everyOf(c)};
  if (tick - floor(tick / every) * every > 0.5) { return ${c.grid}Raw(c); }
  if (k > 0) { return ${c.grid}Raw(c - vec2i(1, 0)); }
  let q: Point = ${c.pts('points')}(s);
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0); }
  return vec4f(q.pos, ${lifeOf(c)});`,
  },
  out: { out: (c) => {
    const n = longOf(c);
    c.read(c.grid);
    return `  let s: u32 = i / ${n}u;
  let k: i32 = i32(i % ${n}u);
  var q: Point = ${c.pts('points')}(s);
  let life: f32 = ${lifeOf(c)};
  q.a = f32(s);
  q.c = f32(k) / ${n - 1}.0;
  q.col = q.col * (1.0 - clamp(${c.u('fade')}, 0.0, 1.0) * q.c);
  if (k == 0 || q.size <= 0.0) { return q; }
  let tick: f32 = floor(U.time / ${STEP} + 0.5);
  let every: f32 = ${everyOf(c)};
  let since: f32 = tick - floor(tick / every) * every; // steps since the newest place came in
  let back: f32 = q.c * min(${c.u('seconds')} / ${STEP}, every * ${n - 1}.0); // … that this point lies back
  let corner0: vec2i = vec2i((i32(s) % ${trailsOf(c)}) * ${n}, i32(s) / ${trailsOf(c)});
  let place: f32 = (back - since) / every;
  let j: i32 = i32(floor(max(place, 0.0)));
  var a: vec4f = ${c.grid}Raw(corner0 + vec2i(min(j, ${n - 1}), 0));
  var b: vec4f = ${c.grid}Raw(corner0 + vec2i(min(j + 1, ${n - 1}), 0));
  var t: f32 = place - f32(j);
  if (place < 0.0) { b = a; a = vec4f(q.pos, life); t = back / max(since, 1.0); }
  if (abs(a.w - life) > 0.5 || (t > 0.001 && abs(b.w - life) > 0.5)) { q.size = 0.0; return q; }
  q.pos = mix(a.xyz, b.xyz, clamp(t, 0.0, 1.0));
  return q;`;
  } },
};
