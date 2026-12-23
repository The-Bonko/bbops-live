// bbops live — numbers that remember, in plain code.
//
// The kernels keep these in a grid (nodes.js: Follow, Toggle, Counter, Hold, Accumulate, Hotspot). Curves are worked out
// before the kernels run, so they need the same numbers here: the same sums, once every fixed step, with the state kept
// by run.js. That way a click or a spring drives a curve in the very step it happens.
//
//   MEMORY[type] = { step: (c, was) => state, out: (state, output) => number }
//     c.num, c.choice   as in values.js      c.value(input) -> four numbers, or null      c.env.time, c.env.pointer, c.env.marks
//     c.area(input)     the shapes behind a wire (a Shape or a Rasterize behind an area, the curves of a Curve Hit)
//     was               the state one step ago, or null at the start

import { hitNode, stepHit, under } from './hit.js';

const DT = 1 / 60;
const NEVER = 1000000;
const fires = (c, now, prev) => (c.choice('mode') === 'level' ? now > 0.5 && prev <= 0.5 : now < prev);
const event = (c, name = 'event') => c.value(name)?.[0] ?? NEVER, source = (c) => c.value('source')?.[0] ?? 0;
const first = (s) => s.x;

export const MEMORY = {
  follow: { out: first, step(c, was) {
    const goal = source(c), tau = Math.max(c.num('time'), 0.05);
    if (!was) return { x: goal, v: 0 };
    if (c.choice('mode') !== 'spring') return { x: goal + (was.x - goal) * Math.exp(-3 * DT / tau), v: 0 };
    const w = 4 / tau, z = 1 - 0.92 * Math.min(1, Math.max(0, c.num('bounce'))), v = was.v + (w * w * (goal - was.x) - 2 * z * w * was.v) * DT;
    return { x: was.x + v * DT, v };
  } },
  toggle: { out: first, step(c, was) {
    const e = event(c);
    return !was ? { x: c.choice('start') === 'on' ? 1 : 0, e } : { x: fires(c, e, was.e) ? 1 - was.x : was.x, e };
  } },
  counter: { out: first, step(c, was) {
    const e = event(c), r = event(c, 'reset'), lo = c.num('min'), hi = c.num('max'), end = c.choice('end');
    if (!was || fires(c, r, was.r)) return { x: c.num('start'), e, r };
    let n = was.x;
    if (fires(c, e, was.e)) { n += c.num('add'); if (end !== 'free') { if (n > hi) n = end === 'wrap' ? lo : hi; if (n < lo) n = end === 'wrap' ? hi : lo; } }
    return { x: n, e, r };
  } },
  accumulate: { out: first, step(c, was) {
    const r = event(c, 'reset');
    return !was ? { x: c.num('start'), r } : fires(c, r, was.r) ? { x: 0, r } : { x: was.x + (c.value('source')?.[0] ?? 1) * DT, r };
  } },
  hold: { out: first, step(c, was) {
    const v = source(c);
    if (c.choice('mode') === 'timer') return !was || c.env.time - was.e >= c.num('every') - 0.0001 ? { x: v, e: c.env.time } : was;
    const e = event(c);
    return { x: !was || fires(c, e, was.e) ? v : was.x, e };
  } },
  // An area that is made of curves (a Shape, a Rasterize): its edge is felt exactly.
  hotspot: { step(c, was) {
    const p = c.env.pointer, press = c.env.marks.press, hover = p.on && under(c.area('source'), p.x, p.y, 0) >= 0;
    const wait = c.num('wait') || 0, ready = !was || was.at < 0 || c.env.time - was.at >= wait;
    return { hover, down: hover && p.down, press, at: was && press !== was.press && hover && ready ? c.env.time : was?.at ?? -1, now: c.env.time };
  }, out: (s, o) => (o === 'click' ? (s.at >= 0 ? s.now - s.at : NEVER) : s[o] ? 1 : 0) },
  curvehit: { step: stepHit, out: (s, o) => hitNode.gives[o](s) },
};
