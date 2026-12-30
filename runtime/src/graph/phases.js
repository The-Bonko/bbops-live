// bbops live — Phases: one time becomes a few movements after each other.
//
// "spin 0.6, stretch 0.4 overshoot, rest 0.2": every phase has a name, a length and an ease of its own (or that of the
// node). Each one goes from 0 to 1 in its own part of the time, and "overlap" lets the next one start before the one before
// it is done. A phase called "rest" (or "-") only waits.
//
// Of points it writes every phase as a number by its name, read from a number on each point (the "t" of a Stagger,
// or its seconds), so every letter goes through the phases in its own time; a Point Style reads them by name, as it
// does the "t" of a Stagger. Of one time (a Keys, a Time, the "click" of a Pointer) it gives the first four phases as
// values, "p1" to "p4", named after their phase where people see them (outName in blendspace.js).
//
// The phases are part of the kernel: another text builds it again, the sliders do not.

import { EASES, varied, VARY } from './stagger.js';

export const MOST_PHASES = 8;
const REST = new Set(['rest', '-', 'wait', 'pause']);
const clean = (s) => String(s ?? '').trim().replace(/[^\p{L}\p{N}_]/gu, '_').replace(/^(\d)/, '_$1');

// The phases of a text: [{ name, length, ease, rest }], at most MOST_PHASES. A part it cannot read is left out.
export function phasesOf(text) {
  const out = [];
  for (const part of String(text ?? '').split(/[,;\n]+/)) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const at = words.findIndex((w) => Number.isFinite(+w) && +w > 0);
    const name = clean(words.slice(0, at < 0 ? words.length : at).join('_')) || `phase${out.length + 1}`;
    const length = at < 0 ? 1 : +words[at], rest = words.slice(at < 0 ? words.length : at + 1).join(' ');
    out.push({ name, length, ease: Object.hasOwn(EASES, rest) ? rest : null, rest: REST.has(name.toLowerCase()) });
    if (out.length >= MOST_PHASES) break;
  }
  return out;
}
// The names a Phases writes on points, and how its value outputs are called: [['p1', 'spin'], …].
export const namesOf = (text) => phasesOf(text).filter((p) => !p.rest).map((p) => p.name);
export const outsOf = (params = {}) => namesOf(params.phases ?? DEFAULT).slice(0, 4).map((name, i) => ['p' + (i + 1), name]);

const DEFAULT = 'spin 0.6, stretch 0.4, rest 0.2';
const VALUES = ['p1', 'p2', 'p3', 'p4'];

// Kernel text that gives the value of every phase, from the number x (in seconds, or 0 to 1 with "of: the whole").
// Gives "let ph_<k>: f32" for every phase that is not a rest. points: for the point of row i (it may then vary).
function phaseCode(c, x, points = false) {
  const list = phasesOf(c.choice('phases')), whole = c.choice('scale') === 'the whole', loop = c.choice('then') === 'again';
  if (!list.length) return { list, code: '' };
  const over = `clamp(${c.u('overlap')}, 0.0, 0.95)`;
  let code = `  let over: f32 = ${over};\n  var at: f32 = 0.0;\n`;
  // where each phase starts, and how long all of them take: then x in seconds
  list.forEach((p, k) => { code += `  let st_${k}: f32 = at;\n  at = at + ${p.length.toFixed(6)} * ${k === list.length - 1 ? '1.0' : '(1.0 - over)'};\n`; });
  code += `  let total: f32 = max(${list.map((p, k) => `st_${k} + ${p.length.toFixed(6)}`).reduce((a, b) => `max(${a}, ${b})`)}, 0.000001);\n`;
  code += `  var x: f32 = ${whole ? `(${x}) * total` : `${x}`} * max(${c.u('tempo')}, 0.0001);\n`;
  // (with "vary" every point its own tempo and a later start; a value has no point, so it has none)
  if (c.has('vary') && points) code += `  x = max(x * (1.0 + 0.5 * ${varied(c, 231)}) - 0.25 * total * (${varied(c, 232)} + clamp(${c.u('vary')}, 0.0, 1.0)), 0.0);\n`;
  if (loop) code += `  let whole_: f32 = total + max(${c.u('rest')}, 0.0);\n  if (x > 0.0) { x = x - floor(x / whole_) * whole_; }\n`;
  for (const [k, p] of list.entries()) {
    if (p.rest) continue;
    // (an ease is a little function of t, one for each that is used: PHASE_LIBS)
    const ease = (p.ease || c.choice('ease')).replace(/\s/g, '_');
    if (ease === 'bounce') c.lib('bounceout');
    c.lib(`phaseease_${ease}`);
    code += `  let ph_${k}: f32 = phaseEase_${ease}(clamp((x - st_${k}) / ${p.length.toFixed(6)}, 0.0, 1.0));\n`;
  }
  return { list, code };
}

export const PHASE_LIBS = Object.fromEntries(Object.entries(EASES).map(([name, t]) => [`phaseease_${name.replace(/\s/g, '_')}`, /* wgsl */ `
fn phaseEase_${name.replace(/\s/g, '_')}(t: f32) -> f32 { return ${t}; }
`]));

export const phasesNode = {
  counts: 'points', moves: true,
  group: 'Points', title: 'Phases', also: ['Sequence', 'Sequencer', 'Timeline', 'Then', 'After that', 'Chain of moves', 'Steps', 'Stages', 'Spin then stretch', 'Choreography', 'Act', 'State', 'States', 'One state to another'],
  help: 'One time becomes a few movements after each other. Write them as "spin 0.6, stretch 0.4, rest 0.2": a name and a length, and an ease behind it if that one is to be another. Each goes from 0 to 1 in its own part of the time; "overlap" lets the next start before the one before it is done, and "rest" only waits. ' +
    'Of points it writes every phase as a number by its name, read from a number of each point: the "t" of a Stagger (with "of: the whole") or its seconds ("gives: seconds"), so every letter goes through the phases in its own time. A Point Style reads a phase by its name. ' +
    'Of one time, wired into "time" (a Keys, a Time, the "click" of a Pointer), it gives the first four phases as values.',
  in: [{ name: 'points', type: 'points', help: 'the points that go through the phases, each in its own time (optional)' },
    { name: 'time', type: 'value', help: 'the time for the values, and for points with "from: time": the clock when nothing is wired in, or the seconds since a click' }],
  types: { out: 'points', ...Object.fromEntries(VALUES.map((v) => [v, 'value'])) },
  params: {
    phases: { v: DEFAULT, code: true, line: true, help: 'the phases after each other: a name, a length and, if you like, an ease of its own (linear, smooth, ease out, overshoot, bounce), with a comma between them. "rest" only waits' },
    from: { v: 'name', choice: ['name', 'time'], help: 'of points, the time of each point: a number on it by its name (the "t" or the seconds of a Stagger), or the one "time" for all' },
    name: { show: { from: ['name'] }, v: 't', code: true, line: true, help: 'for "from: name": the number each point goes by, as a Stagger writes it' },
    scale: { v: 'seconds', choice: ['seconds', 'the whole'], help: 'what the lengths are: seconds, or parts of the whole, for a number that goes from 0 to 1 (the "t" of a Stagger)' },
    overlap: { v: 0, min: 0, max: 0.95, help: 'how much of a phase the next one starts early: 0 after each other, 0.5 halfway' },
    ease: { v: 'smooth', choice: Object.keys(EASES), help: 'how a phase goes from 0 to 1, for every phase that names no ease of its own' },
    tempo: { v: 1, min: 0.05, max: 10, soft: [0.1, 4], help: 'how fast all of it goes: 2 is twice as fast' },
    then: { v: 'stay', choice: ['stay', 'again'], help: 'at the end: stay there, or start again after "rest"' },
    rest: { show: { then: ['again'] }, v: 0.5, min: 0, max: 60, soft: [0, 5], help: 'for "again": seconds of rest before it starts again (in the units of the lengths)' },
    ...VARY,
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed: another character for every point with "vary"' },
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
  },
  names: (get) => namesOf(get('phases')),
  reads: (get) => (get('from') === 'name' ? [get('name')] : []),
  out: {
    out: (c) => {
      const clock = c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time';
      const own = c.choice('from') === 'name' ? c.own(c.choice('name')) : clock;
      const { list, code } = phaseCode(c, `max(${own}, 0.0)`, true);
      return `  var q: Point = ${c.pts('points')}(i);
${code}${list.map((p, k) => (p.rest ? '' : `  q.${c.slot(p.name)} = ph_${k};\n`)).join('')}  return q;`;
    },
    ...Object.fromEntries(VALUES.map((v, j) => [v, (c) => {
      const clock = c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time';
      const { list, code } = phaseCode(c, `max(${clock}, 0.0)`), k = list.map((p, i) => [p, i]).filter(([p]) => !p.rest)[j]?.[1];
      return k === undefined ? '  return vec4f(0.0);' : `${code}  return vec4f(ph_${k});`;
    }])),
  },
  uses: ['a letter that turns, stretches and comes to rest', 'a click that plays a few movements in a row'],
};
