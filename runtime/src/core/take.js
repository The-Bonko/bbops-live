// bbops live — a take: everything that came from outside, kept per step, and played again.
//
// A graph that answers the pointer, the keys, the wheel, a Page In, MIDI or the sound of the page is a different
// picture every time it runs. A take keeps what came in at every step of one run, from step 0, so that run can be
// played again, scrubbed and rendered exactly: a track like the keys of a slider, only for the outside.
//
//   graph.take = { v: 1, on: true, steps: 1800, made: '2026-12-21T…',
//                  hold: { x: [0, 512.5, 3, 514, …], down: [0, 0, 40, 1, …], … },   // per channel: step, value, step, value
//                  before: [[name, number | null, text], …],                       // what a Page In had when it began
//                  given: [[step, name, number | null, text], …] }                 // what came in on the way, in order
//
// hold: a channel only says where it changes, and holds that value until the next. The channels are those of
// core/input.js: the pointer (x, y, vx, vy, on, down, pr(essure), tx, ty: tilt), the scroll speed (sv), the marks
// of the clicks and the keys (press, release, wheel, page, held, code, pressX, pressY, k0 … k11, see KEYS there) and the four sound
// levels of the page (a0 … a3).
//
// What it does not keep: where the page scrolls (a canvas of the studio does not), the triggers of a page with roles,
// and what a live Audio In or a live Camera In hears and sees. Those two get files of their own when a take is made
// (the sound: core/audio.js; the picture: films.js), and the knobs that were turned become keys (the studio).
//
// createTaker(input) wraps the input of core/input.js. It is the same input while nothing is played; with a take
// playing, the pointer, the marks, the levels and the Page In come from the take, and what really comes in is not
// heard.

import { KEYS } from './input.js';

const DT = 1 / 60;
const NEVER = -1e6;
export const TAKE_VERSION = 1;
const POINTER = { x: 'x', y: 'y', vx: 'vx', vy: 'vy', on: 'on', down: 'down', pr: 'pressure', tx: 'tiltX', ty: 'tiltY' };
const MARKS = ['press', 'release', 'wheel', 'page', 'held', 'code', 'pressX', 'pressY'];
const KEY_CH = KEYS.map((_, i) => 'k' + i);
const LEVEL_CH = ['a0', 'a1', 'a2', 'a3'];
// Twelve digits: what the kernels get (32 bits) is the same as what was live, and the file stays small.
const keep = (v) => (typeof v === 'boolean' ? +v : Number.isFinite(v) ? +v.toPrecision(12) : 0);

// The take of a graph that plays, or null: one that is on and that this version can read.
export const takeOf = (graph) => (graph?.take && graph.take.v === TAKE_VERSION && graph.take.on !== false && graph.take.steps > 0 ? graph.take : null);
export const seconds = (take) => (take?.steps || 0) * DT;

// The value of a channel at a step: the last change at or before it, else the first value.
function holdAt(list, step) {
  if (!list?.length) return 0;
  let lo = 0, hi = list.length / 2 - 1;
  if (step < list[0]) return list[1];
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m * 2] <= step) lo = m; else hi = m - 1; }
  return list[lo * 2 + 1];
}

// What a Page In had at a time, over a list of { at, v, s } (the same sum as pageAt in core/input.js).
function pageOf(list, time) {
  const q = list?.findLast((x) => x.at <= time);
  return q ? { at: q.at, v: q.v ?? list.findLast((x) => x.at <= time && x.v !== null)?.v ?? null, length: [...q.s].length } : null;
}

export function createTaker(live) {
  let rec = null, play = null;
  const face = Object.create(live);

  // ------------------------------------------------------------ recording
  function snapshot(step) {
    const p = live.pointer, m = live.marks, now = {};
    for (const [ch, k] of Object.entries(POINTER)) now[ch] = keep(p[k]);
    now.sv = keep(live.scrollVel);
    for (const k of MARKS) now[k] = keep(m[k]);
    KEY_CH.forEach((ch, i) => { now[ch] = keep(m.keys[i]); });
    LEVEL_CH.forEach((ch, i) => { now[ch] = keep(rec.levels[i] || 0); });
    for (const [ch, v] of Object.entries(now)) {
      const list = (rec.hold[ch] ||= []), n = list.length;
      if (n && list[n - 2] === step) { list[n - 1] = v; if (n >= 4 && list[n - 3] === v) list.length = n - 2; continue; } // (a step seen twice: the last counts)
      if (!n || list[n - 1] !== v) list.push(step, v);
    }
    rec.steps = Math.max(rec.steps, step + 1);
  }

  // -------------------------------------------------------------- playing
  function load(take) {
    const given = new Map();
    for (const [name, v, s] of take.before || []) given.set(name, [{ at: NEVER, v, s: String(s ?? '') }]);
    for (const [step, name, v, s] of take.given || []) { if (!given.has(name)) given.set(name, []); given.get(name).push({ at: step * DT, v, s: String(s ?? '') }); }
    return {
      take, given, step: -1,
      pointer: { x: 0, y: 0, vx: 0, vy: 0, on: false, down: false, pressure: 0.5, tiltX: 0, tiltY: 0 },
      marks: { press: NEVER, release: NEVER, wheel: 0, page: 0, keys: new Float32Array(KEYS.length).fill(NEVER), held: 0, code: 0, pressX: NaN, pressY: NaN },
      levels: [0, 0, 0, 0],
    };
  }
  function at(step) {
    if (play.step === step) return;
    play.step = step;
    const h = play.take.hold || {}, p = play.pointer, m = play.marks;
    for (const [ch, k] of Object.entries(POINTER)) p[k] = ch === 'on' || ch === 'down' ? !!holdAt(h[ch], step) : ch in h ? holdAt(h[ch], step) : p[k];
    for (const k of MARKS) m[k] = k in h ? holdAt(h[k], step) : m[k];
    KEY_CH.forEach((ch, i) => { m.keys[i] = ch in h ? holdAt(h[ch], step) : NEVER; });
    LEVEL_CH.forEach((ch, i) => { play.levels[i] = holdAt(h[ch], step); });
    play.scrollVel = holdAt(h.sv, step);
  }

  Object.defineProperties(face, {
    pointer: { get: () => (play ? play.pointer : live.pointer) },
    marks: { get: () => (play ? play.marks : live.marks) },
    scrollVel: { get: () => (play ? play.scrollVel || 0 : live.scrollVel) },
    recording: { get: () => !!rec },
    playing: { get: () => !!play },
  });
  let levels = [0, 0, 0, 0];
  Object.assign(face, {
    readAudio() { levels = live.readAudio(); return play ? play.levels : levels; },
    stamp(time) {
      const marks = live.stamp(time), step = Math.round(time / DT);
      if (rec) { rec.levels = levels; snapshot(step); }
      if (!play) return marks;
      at(step);
      return play.marks;
    },
    pageAt: (name, time) => (play ? pageOf(play.given.get(name), time) : live.pageAt(name, time)),
    wordAt: (name, time) => (play ? play.given.get(name)?.findLast((q) => q.at <= time)?.s : live.wordAt(name, time)),
    // From step 0 on, what comes in is kept. (The graph starts again at 0 itself: index.js.)
    record() {
      play = null;
      rec = { hold: {}, given: [], before: live.lastGiven(), steps: 0, levels, made: new Date().toISOString(), knobs: {} };
      live.listen((name, v, s, time) => { if (rec) rec.given.push([Math.round(time / DT), name, v, s]); });
    },
    // A number that was set while a take is made (a knob, the camera): it becomes keys in the studio. The step is the
    // one it counts from. (Here and not in index.js, so it goes on when the graph is built again in the meantime.)
    // was: what it had before, the first time (from step 0 until then).
    knob(name, v, step, was) {
      const number = (x) => typeof x === 'number' || (Array.isArray(x) && x.length && x.every((y) => typeof y === 'number'));
      if (!rec || !number(v)) return;
      const list = (rec.knobs[name] ||= []);
      if (!list.length && step > 0 && number(was)) list.push([0, Array.isArray(was) ? [...was] : was]);
      const last = list[list.length - 1];
      if (last && last[0] === step) last[1] = v; else list.push([step, v]);
    },
    // { take, knobs }: the take that was made (null when nothing ran) and the numbers set on the way.
    stop() {
      const r = rec; rec = null; live.listen(null);
      if (!r) return { take: null, knobs: {} };
      return { take: r.steps ? { v: TAKE_VERSION, on: true, steps: r.steps, made: r.made, hold: r.hold, before: r.before, given: r.given } : null, knobs: r.knobs };
    },
    // Play this take (null: what really comes in, again).
    play(take) { if (rec) return; play = take ? load(take) : null; },
  });
  return face;
}
