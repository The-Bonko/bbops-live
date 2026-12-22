// bbops live — the masks of a Layout that move: they push each other, and they flow through the picture.
//
// Nothing collides and nothing is remembered. Pushing is dividing the same space in another way: a mask gets more weight
// and its neighbours make room, so it always fits, and any moment can be asked for by itself (a jump, a render).
//
//   push        a mask near the point (pushx, pushy) is up to 1 + push times as large as it would be, less further away
//   uneven      every mask has a weight of its own, drawn by chance
//   swell       waves of weight that go over the masks by themselves, in rounds a second ("pace")
//   flow, speed how many masks have gone by. The masks that repeat go round: one is always on its way out while the next comes
//               in, and the others share the space. What went out comes back as the next one: it counts on, so Vary (vary.js)
//               gives it other values.
//
// A group that reaches to the edge of the canvas flows over that edge. One that has something beside it folds at its border:
// the mask that leaves gets thinner until it is gone, so nothing ever lies over a neighbour.
// A mask with a size in pixels, and one that hugs its text, keeps its size when it is pushed.

import { rnd } from '../core/random.js';
import { FOLLOWS, canFollow, followed, spreadSeeds, variedIn } from './vary.js';

export const MOVING = ['flow', 'speed', 'push', 'pushx', 'pushy', 'reach', 'uneven', 'swell', 'pace', 'seed'];
// What a wire or a Drive can go into; plain code works it out, or it is read back (says.js).
export const MOVED_BY = ['flow', 'push', 'pushx', 'pushy', 'reach', 'uneven', 'swell'];
export const REST = { flow: 0, speed: 0, push: 0, pushx: 50, pushy: 50, reach: 30, uneven: 0, swell: 0, pace: 0.1, seed: 1 };

// v: the values of the sliders above now. led: something else moves "flow", so it flows also where that is 0.
// Gives null when nothing moves: then the Layout is worked out as it always was.
export function motionOf(v, seconds, led = false) {
  const q = Object.fromEntries(MOVING.map((k) => [k, Number.isFinite(+v[k]) && v[k] !== null && v[k] !== undefined ? +v[k] : REST[k]])), flows = led || !!q.flow || !!q.speed;
  if (!flows && !(q.push > 0) && !(q.uneven > 0) && !(q.swell > 0)) return null;
  return { ...q, flows, shift: flows ? q.flow + q.speed * seconds : 0, turn: q.pace * seconds, sig: '' + [flows, flows && q.flow + q.speed * seconds, q.push, q.push && [q.pushx, q.pushy, q.reach], q.uneven, q.uneven && q.seed, q.swell, q.swell && q.pace * seconds] };
}

// The same for a picture of the field (the output "field"), as the kernel reads it: see FIELD_OUT.
export const FIELD = { fpush: 'push', fx: 'pushx', fy: 'pushy', freach: 'reach', fswell: 'swell', fturn: 'turn' };
export const FIELD_PARAMS = Object.fromEntries(Object.keys(FIELD).map((k) => [k, { v: k === 'freach' ? 30 : 0, hidden: true, outs: ['field'] }]));
// How hard it pushes at a place, from 0 to 1; 0.5 where nothing pushes or waves.
export function fieldAt(m, r, view) {
  if (!m || !(m.push > 0) && !(m.swell > 0)) return 0.5;
  const down = m.swell * Math.log(4), up = Math.log(1 + m.push) + down;
  return (Math.log(pull(m, r, view)) + down) / (up + down);
}
export const FIELD_OUT = (c) => `  let at: vec2f = p * U.cell;
  let away: f32 = length(at - vec2f(${c.u('fx')}, ${c.u('fy')}) / 100.0 * U.view) / (max(1.0, ${c.u('freach')}) / 100.0 * min(U.view.x, U.view.y));
  let q: vec2f = at / U.view.y;
  let wave: f32 = 0.6 * sin(6.2831853 * (q.x * 0.9 + q.y * 0.35 - ${c.u('fturn')})) + 0.4 * sin(6.2831853 * (q.y * 1.3 - q.x * 0.5 + ${c.u('fturn')} * 0.62 + 0.3));
  let down: f32 = ${c.u('fswell')} * 1.3862944;
  let span: f32 = log(1.0 + ${c.u('fpush')}) + 2.0 * down;
  if (span < 0.0001) { return vec4f(0.5); }
  return vec4f((log(1.0 + ${c.u('fpush')} * exp(-away * away)) + wave * down + down) / span);`;

// How much more space a mask asks for: r is where it would be without this, in pixels.
function pull(m, r, view) {
  let w = 1;
  if (m.push > 0) {
    const d = [0, 1].map((i) => { const at = (i ? m.pushy : m.pushx) / 100 * view[i]; return Math.max(0, r[i] - at, at - r[i] - r[i + 2]); }), far = Math.hypot(...d) / (Math.max(1, m.reach) / 100 * Math.min(...view));
    w *= 1 + m.push * Math.exp(-far * far);
  }
  if (m.swell > 0) {
    const x = (r[0] + r[2] / 2) / view[1], y = (r[1] + r[3] / 2) / view[1], T = Math.PI * 2;
    w *= 4 ** (m.swell * (0.6 * Math.sin(T * (x * 0.9 + y * 0.35 - m.turn)) + 0.4 * Math.sin(T * (y * 1.3 - x * 0.5 + m.turn * 0.62 + 0.3))));
  }
  return w;
}
const chance = (m, line, round) => (m.uneven > 0 ? 4 ** (m.uneven * (2 * rnd(line * 131 + round * 7919, m.seed, 4409) - 1)) : 1);

// One line of masks along an axis. len: how long each is at rest. fixed: which of them keep that. line: a number of its own for
// each. whole: whether the start and the end reach the edge of the canvas. rectOf(at, length): the rectangle of one.
// Gives { at, len, round, age } for each; round: how often it has gone by; age: how far it is on its way, 0 to 1.
export function moveLine({ m, len, fixed, limit, line, from, all, gap, flows, whole, rectOf, view }) {
  const n = len.length;
  if (!flows) {
    const room = len.reduce((s, v) => s + v, 0), share = (w) => limit(w), place = (l) => { let at = from; return l.map((v) => { const got = at; at += v + gap; return got; }); };
    const first = len.map((v, i) => (fixed[i] ? v : v * chance(m, line[i], 0))), rest = share(first, room), at = place(rest);
    const last = share(first.map((v, i) => (fixed[i] ? v : v * pull(m, rectOf(at[i], rest[i]), view))), room), to = place(last);
    return last.map((v, i) => ({ at: to[i], len: v, round: 0 }));
  }
  const k = Math.floor(m.shift), f = m.shift - k, order = Array.from({ length: n }, (_, i) => { const j = k + i, slot = j - Math.floor(j / n) * n; return { slot, round: Math.floor(j / n) }; });
  const g = Math.min(gap, all / n / 2), room = all - g * Math.max(0, n - 2), part = (i) => (i === 0 ? 1 - f : i === n - 1 ? f : 1);
  const lay = (w) => {
    const sum = w.reduce((s, v, i) => s + v * part(i), 0), l = w.map((v) => v * room / sum), out = [];
    let at = from + (1 - f) * (l[0] + g);
    l.forEach((v, i) => {
      if (i === 0) out.push(whole[0] ? { at: from - f * (v + g), len: v } : { at: from, len: v * (1 - f) });
      else if (i === n - 1) out.push(whole[1] ? { at: from + all + g - f * (v + g), len: v } : { at: from + all - f * v, len: v * f });
      else { out.push({ at, len: v }); at += v + g; }
    });
    return out;
  };
  const w = order.map(({ slot, round }) => Math.max(1e-3, len[slot]) * chance(m, line[slot], round)), rest = lay(w);
  const got = m.push > 0 || m.swell > 0 ? lay(w.map((v, i) => v * pull(m, rectOf(rest[i].at, rest[i].len), view))) : rest, out = [];
  order.forEach(({ slot, round }, i) => { out[slot] = { ...got[i], round, age: (n - 1 - i + f) / n }; });
  return out;
}

// A copy whose mask went by and came back is the next one: Vary gives it the values of that one. A value it was given by
// hand stays, and so does a word of a choice, which is built in. feature: the compiled graph; areas: its Layouts at work
// (layout.js); give(values): into the running picture. Gives a function to call after every step, or null.
export function createRenewal(feature, areas, give) {
  const list = (feature.repeats || []).filter((r) => r.fresh), went = new Map(), last = new Map();
  if (!areas || !list.length) return null;
  return () => {
    let more = null;
    for (const r of list) r.ids.forEach((id, i) => {
      const { many, node, sliders, seed } = r.fresh, name = i ? `${r.fresh.in} ${i + 1}` : r.fresh.in, round = areas.round(name);
      for (const [k, p] of Object.entries(sliders)) { // what follows its mask, at every step
        const spec = node.vary[k]; if (!FOLLOWS.includes(spec.how) || !canFollow(p) || r.own[i].includes(k)) continue;
        const v = followed(spec, p, areas.live(name)[spec.how]), key = `${id}_${k}`;
        if (last.get(key) !== '' + v) { last.set(key, '' + v); (more ||= {})[key] = v; }
      }
      if (round === (went.get(id) || 0)) return;
      went.set(id, round);
      for (const [k, v] of Object.entries(variedIn(node, sliders, i + round * many, many, seed))) if (!r.own[i].includes(k) && !FOLLOWS.includes(node.vary[k].how)) (more ||= {})[`${id}_${k}`] = v;
    });
    if (more) give(feature.seeds ? spreadSeeds(feature, more) : more);
  };
}
