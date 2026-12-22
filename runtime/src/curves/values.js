// bbops live — Values in plain code, for what Curves are driven by.
//
// A slider of a Curves node can be driven by a Value, like any slider. Curves are
// worked out before the GPU starts, so the small nodes that give a Value exist
// here a second time. Each gives the same number as its kernel in nodes.js (up to
// the rounding of 32-bit floats): change one and change the other.
//
// What only the GPU knows (a Follow, a Toggle, a Hotspot: they remember; a Noise:
// it is a field) is not here: reading it back would be a few steps late.
//
//   VALUES[type](c, out) -> [x, y, z, w]
//   c.num(param)   c.choice(param)
//   c.numAt(param, seconds) the same with its keys at that time, for Keys
//   c.value(input) -> the same four, or null when nothing is wired in
//   c.id           the node itself
//   c.env          { time, view: [w, h], pointer, marks, levels, scrollVel, scenes, page }
//                  scenes: the numbers of every Scenes now (graph/scenes.js); director(id): its state and when it came; page(name, time): what the page gave

import { layoutValue } from '../graph/layout.js';
import { KEYS } from '../core/input.js';
import { rnd } from '../core/random.js';
import { midiName, deviceRead } from '../core/midiname.js';
import { parseExpression } from '../graph/expr.js';
import { mixAt } from '../graph/states.js';

const all = (v) => [v, v, v, v];
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

// The random numbers of the kernels (vnoise in core/dialect.js).
export { rnd };
export function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), u = ease(x - ix), v = ease(y - iy), w = ease(z - iz);
  let acc = 0;
  for (let k = 0; k < 8; k++) {
    const a = k & 1, b = (k >> 1) & 1, c = k >> 2;
    acc += rnd(ix + a, iy + b, iz + c + 77) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return acc;
}
const wander = (x, s) => { const i = Math.floor(x), k = i + 1000000, a = rnd(k, s, 11); return a + (rnd(k + 1, s, 11) - a) * ease(x - i); };

// The same, over n places that come round again (wanderLoop in nodes.js).
const round = (i, n) => i - Math.floor(i / n) * n;
const wanderLoop = (x, s, n) => { const i = Math.floor(x), a = rnd(round(i, n), s, 11); return a + (rnd(round(i + 1, n), s, 11) - a) * ease(x - i); };

const read = new Map(); // the expressions, read once
const written = (text) => { if (!read.has(text)) { if (read.size > 200) read.clear(); read.set(text, parseExpression(text)); } return read.get(text); };
const clock = (c) => c.value('time')?.[0] ?? c.env.time;
const each = (c, f) => (c.value('source') || all(0)).map(f);
const between = (c, a, b, w) => all(c.num(a) + (c.num(b) - c.num(a)) * w);
const MATH = {
  add: (a, b) => a + b, subtract: (a, b) => a - b, multiply: (a, b) => a * b, divide: (a, b) => a / Math.max(b, 0.0001), mod: (a, b) => { const m = Math.max(Math.abs(b), 0.0001); return a - m * Math.floor(a / m); },
  min: (a, b) => Math.min(a, b), max: (a, b) => Math.max(a, b), difference: (a, b) => Math.abs(a - b), power: (a, b) => Math.max(a, 0) ** b,
  brighten: (a, b) => a * (1 + b), cut: (a, b) => a * (1 - clamp(b, 0, 1)),
};

// These have their numbers from the runtime: what is wired into them does not matter here.
export const GIVEN = ['scenes', 'pagein', 'midiin', 'mididevice', 'director'];
const slots = (c) => Array.from({ length: +c.choice('n') }, (_, i) => i);
export const VALUES = {
  value: (c) => all(c.num('value')),
  layout: (c, out) => all(layoutValue(c, out)), // where a block is
  null: (c) => c.value('source') || all(0),
  delayline: (c) => c.late(), // what came in so many steps ago: the runner keeps it (run.js)
  scenes: (c, out) => { const s = c.env.scenes || {}; return all(out === 'now' ? s[c.id + '_now'] ?? 0 : c.env.time - (s[`${c.id}_in${out.slice(3)}`] ?? -1e6)); },
  director: (c, out) => { const [now, at] = c.env.director?.(c.id) || [0, 0]; return all(out === 'state' ? now : out === 'age' ? c.env.time - at : Math.abs(now - +out.slice(2)) < 0.5 ? 1 : 0); }, // (director.js works it out)
  pagein: (c, out) => { const got = c.env.page?.(String(c.choice('name')), c.env.time); return all(out === 'length' ? got?.length ?? 0 : out === 'age' ? c.env.time - (got?.at ?? -1e6) : got?.v ?? c.num('value')); },
  midiin: (c, out) => { const got = c.env.page?.(midiName(c.choice('kind'), c.num('control'), c.num('channel')), c.env.time); const v = got?.v ?? c.num('value'); return all(out === 'age' ? c.env.time - (got?.at ?? -1e6) : out === 'gate' ? (v > 0.0001 ? 1 : 0) : v); },
  mididevice: (c, out) => { const [name, how] = deviceRead(out, c.num('first'), c.num('channel')), got = c.env.page?.(name, c.env.time), v = got?.v ?? 0; return all(how === 'age' ? c.env.time - (got?.at ?? -1e6) : how === 'gate' ? (v > 0 ? 1 : 0) : v); },
  statelerp: (c) => all(mixAt(slots(c).map((i) => c.num('v' + i)), c.num('at'), { min: c.num('low'), max: c.num('high') })),
  statecolour: (c) => [...mixAt(slots(c).map((i) => c.colour('v' + i)), c.num('at')), 1],
  time(c, out) {
    if (out === 'day') { const t = c.env.time + c.num('dayAt'); return all(t - Math.floor(t / 86400) * 86400); }
    if (out === 'left') return all(Math.max(0, c.num('leftAt') - c.env.time));
    return all(c.env.time * c.num('speed'));
  },
  position: (c, out) => all({ width: c.env.view[0], height: c.env.view[1], aspect: c.env.view[0] / Math.max(c.env.view[1], 1) }[out] ?? 0),
  keys(c) { const t = c.value('time'); return all(t ? c.numAt('value', t[0]) : c.num('value')); },
  lfo(c) {
    const x = clock(c) * c.num('speed') + c.num('phase'), ph = x - Math.floor(x), saw = 1 - Math.abs(ph * 2 - 1);
    const w = { sine: () => 0.5 - 0.5 * Math.cos(ph * 2 * Math.PI), triangle: () => saw, square: () => (ph < c.num('width') ? 1 : 0), ramp: () => 1 - ph,
      bounce: () => Math.abs(Math.sin(ph * Math.PI)), ease: () => ease(saw) }[c.choice('shape')]?.() ?? ph;
    return between(c, 'min', 'max', w);
  },
  wander(c) {
    let x = clock(c) * c.num('speed');
    if (c.choice('rest') === 'on') { const y = x + 0.0001, h = c.num('hold'); x = Math.floor(y) + clamp((y - Math.floor(y) - h) / Math.max(1 - h, 0.0001), 0, 1); }
    const s = Math.floor(Math.max(c.num('seed'), 0) + 0.5), d = clamp(c.num('detail'), 0, 1);
    if (c.choice('loop') === 'on') {
      const n = Math.max(Math.floor(c.num('rounds') + 0.5), 1);
      return between(c, 'min', 'max', (wanderLoop(x, s, n) + d * wanderLoop(x * 3, s + 101, n * 3)) / (1 + d));
    }
    return between(c, 'min', 'max', (wander(x, s) + d * wander(x * 2.7 + 13.1, s + 101)) / (1 + d));
  },
  envelope(c) {
    const F = { linear: (x) => 1 - x, smooth: (x) => 1 - ease(x), exp: (x) => (Math.exp(-5 * x) - 0.006737947) / 0.993262053 }[c.choice('curve')];
    const t = c.value('age')?.[0] ?? 1e6, a = Math.max(c.num('attack'), 0);
    const rise = 1 - F(clamp(t / Math.max(a, 0.0001), 0, 1)), fall = F(clamp((t - a - Math.max(c.num('hold'), 0)) / Math.max(c.num('release'), 0.0001), 0, 1));
    return between(c, 'base', 'peak', rise * fall);
  },
  pointer(c, out) {
    const p = c.env.pointer, m = c.env.marks, [w, h] = c.env.view, on = p.on ? 1 : 0;
    if (out === 'pos') return [p.x / w, p.y / h, 0, 0];
    if (out === 'tilt') return [(p.tiltX || 0) / 90, (p.tiltY || 0) / 90, 0, 0];
    if (out === 'pressed') return Number.isFinite(m.pressX) && m.press > -1e5 ? [m.pressX / w, m.pressY / h, 0, 0] : [0.5, 0.5, 0, 0];
    return all({ x: p.x / w, y: p.y / h, down: p.down ? on : 0, inside: on, click: c.env.time - m.press, release: c.env.time - m.release, speed: Math.hypot(p.vx, p.vy) / h, pressure: p.pressure ?? 0.5 }[out] ?? 0);
  },
  key(c, out) { const k = KEYS.indexOf(c.choice('key')), m = c.env.marks; return all(out === 'held' ? (m.held >> k) & 1 : c.env.time - m.keys[k]); },
  scroll: (c, out) => all({ page: c.env.marks.page, wheel: c.env.marks.wheel, speed: c.env.scrollVel / c.env.view[1] }[out]),
  sound: (c, out) => all(c.env.levels[['level', 'bass', 'mid', 'high'].indexOf(out)] || 0),
  math(c) {
    if (c.choice('op') === 'expression') {
      const { uses, run } = written(c.choice('expr')), from = Object.fromEntries(uses.map((k) => [k, c.value(k) || all(k === 'b' ? c.num('value') : 0)]));
      return [0, 1, 2, 3].map((i) => run({ t: c.env.time, ...Object.fromEntries(uses.map((k) => [k, from[k][i]])) }));
    }
    const op = MATH[c.choice('op')] || MATH.multiply;
    const b = c.value('b') || all(c.num('value'));
    let r = (c.value('a') || all(0)).map((a, i) => op(a, b[i]));
    for (const k of ['c', 'd']) { const v = c.value(k); if (v) r = r.map((a, i) => op(a, v[i])); }
    return r;
  },
  remap(c) {
    const span = c.num('fromHigh') - c.num('fromLow'), den = Math.abs(span) < 0.0001 ? 0.0001 : span, lo = c.num('toLow'), hi = c.num('toHigh');
    return each(c, (v) => { const k = (v - c.num('fromLow')) / den; return lo + (hi - lo) * (c.choice('limit') === 'none' ? k : clamp(k, 0, 1)); });
  },
  quantize(c) {
    const n = Math.max(Math.floor(c.num('levels') + 0.5), 2), f = { nearest: (v) => Math.floor(v * (n - 1) + 0.5), down: (v) => Math.min(Math.floor(v * n), n - 1), up: (v) => Math.ceil(v * (n - 1)) }[c.choice('rounding')];
    return each(c, (v) => f(v) / (n - 1));
  },
  clamp(c) { const a = c.num('low'), b = c.num('high'); return each(c, (v) => clamp(v, Math.min(a, b), Math.max(a, b))); },
};
