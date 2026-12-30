// bbops live — Modulate: a number that moves by a rule, and the Drive on a slider.
//
// Modulate is a node of the library with a graph inside it, as Wave and Button have. Which small nodes that
// graph holds depends on two choices: the source (what it listens to) and the shape (what it makes of it).
// modulateInside() makes it; subnet.js asks for it wherever it folds a graph flat or looks into a node.
//
// A Drive is the same thing without a node to look at. It is kept on the slider it moves:
//
//   node.drives = { radius: { source: 'time', shape: 'pingpong', from: 4, to: 40, every: 2 } }
//
// with the parameters of Modulate, and next to those
//   pick: ['n3', 'hover']   for the source "value", and for "sound" with band "block": the output of the same level it
//                           listens to (for sound, an output of an Audio In, a Band, an Onset, a Beat or a Sections)
//   expr: 'sin(t * 2)'     for the shape "expression": the number itself, as text (expr.js); it has no from and to
//   add: true               what it gives is added to the slider and its keys, instead of taking their place
//   cumulative: 'on'        a round starts where the last one ended, so it goes on and on (shapes in CUMULATIVE)
// node.mute = { radius: true } puts the Drive (and the keys) of a slider to sleep.
//
// withDrives() turns every Drive into a Modulate node and a wire, right before the graph is folded flat, so
// the runtime and the compiler know nothing of it. A wire that is really there goes before a Drive, unless that
// wire adds: then both count. So a slider is its number or its keys, plus a Drive that adds, plus a wire that
// adds; a Drive or a wire without "add" takes the place of what stands before it in that row.

import { rnd } from '../core/random.js';
import { EXPR_HELP, parseExpression } from './expr.js';
import { TEMPO } from './conductor.js';
import { PORT } from './types.js';
import { DURATION, FPS, afterOf, setAfter, setTrack } from './tracks.js';

// What a source can be made into, the first one being what you get when you choose the source.
const EVENTS = ['push', 'repeat', 'gate', 'toggle', 'count', 'spin'], LEVELS = ['follow', 'push', 'repeat', 'gate', 'toggle', 'count', 'spin'];
export const SHAPES = {
  time: ['pingpong', 'loop', 'wander', 'random', 'steps', 'push', 'gate', 'spin', 'expression'],
  click: EVENTS, hover: ['gate', 'push', 'repeat', 'toggle', 'count', 'spin'],
  sound: LEVELS, scroll: LEVELS, value: LEVELS,
};
export const SOURCE_NAMES = { time: 'Time', click: 'Click', hover: 'Hover', sound: 'Sound', scroll: 'Scroll', value: 'Any value' };
export const SHAPE_NAMES = { pingpong: 'Ping-pong', loop: 'Loop', wander: 'Wander', random: 'Random', steps: 'Steps', push: 'Smooth push', repeat: 'Repeat while active', gate: 'Gate', toggle: 'Toggle', count: 'Count hits', spin: 'Spin', follow: 'Follow', expression: 'Expression' };
// The shapes that can go on adding up, round after round ("cumulative"). Spin does that already.
export const CUMULATIVE = ['pingpong', 'loop', 'steps', 'wander', 'random', 'count'];
const ALL = Object.keys(SHAPE_NAMES), RULES = ALL.filter((s) => s !== 'expression'), HARD = ['push', 'repeat', 'gate', 'toggle', 'count'], FELT = ['click', 'hover', 'sound', 'scroll', 'value'];

export const WINDOW = 'Active window';

export const MODULATE = {
  source: { v: 'time', choice: Object.keys(SHAPES), help: 'what it listens to: the clock, a click or the pointer on the canvas, the sound, the scroll wheel, or the number wired into "value"' },
  band: { show: { source: ['sound'] }, v: 'level', choice: ['level', 'bass', 'mid', 'high', 'block'], help: 'which part of the sound: block is an output of a block of sound on this level (an Audio In, a Band, an Onset, a Beat); level, bass, mid and high are the old sound of the page' },
  shape: { v: 'pingpong', choice: ALL, per: { param: 'source', lists: SHAPES }, help: 'what it makes of that. pingpong: there and back. loop: there, and again from the start. wander: noise. random: from one random number to the next. steps: in jumps. push: up and softly down again. ' +
    'repeat: such a push every so many seconds, for as long as it lasts. gate: there as long as it lasts. toggle: there, and back the next time. count: one step further every time. spin: on and on. follow: along with the number itself. expression: what you write' },
  expr: { show: { shape: ['expression'] }, v: 'sin(t * 2) * 0.5', code: true, line: true, help: 'the number itself, written out: ' + EXPR_HELP },
  from: { show: { shape: RULES }, v: 0, min: -1000, max: 1000, soft: [0, 1], help: 'the number at rest' },
  to: { show: { shape: RULES }, v: 1, min: -1000, max: 1000, soft: [0, 1], help: 'the number at its furthest. For "spin": from "from" to "to" is what it goes on by in one round' },
  tempo: { show: { source: ['time'], shape: RULES }, v: 'every', choice: ['every', 'beats', 'fit'], help: 'every: one round in so many seconds. beats: one round in so many beats, of the tempo of the Conductor (120 a minute without one). fit: so many rounds in the length of the timeline, so a loop closes without a seam' },
  every: { show: { tempo: ['every'], shape: RULES }, v: 2, min: 0.05, max: 600, soft: [0.1, 10], help: 'seconds for one round; for "random" the seconds from one number to the next, for "repeat" from one push to the next' },
  beats: { show: { source: ['time'], tempo: ['beats'], shape: RULES }, port: false, v: 4, min: 0.0625, max: 256, soft: [0.25, 16], help: 'beats for one round; for "random" the beats from one number to the next' },
  times: { show: { source: ['time'], tempo: ['fit'], shape: RULES }, v: 2, min: 1, max: 600, soft: [1, 16], step: 1, help: 'rounds in the length of the timeline; for "random" how many numbers' },
  phase: { show: { source: ['time'], shape: ['pingpong', 'loop', 'steps', 'gate', 'push'] }, v: 0, min: 0, max: 1, help: 'where in its round it starts' },
  width: { show: { source: ['time'], shape: ['gate'] }, v: 0.5, min: 0, max: 1, help: 'the part of a round that it is there' },
  detail: { show: { shape: ['wander'] }, v: 0.3, min: 0, max: 1, help: 'how much small, faster movement lies on top' },
  hold: { show: { shape: ['random'] }, v: 0.5, min: 0, max: 1, help: 'the part of the time that it stands still: 0 glides on and on, 1 jumps from number to number' },
  seed: { show: { shape: ['wander', 'random'] }, v: 1, min: 0, max: 99, step: 1, help: 'another seed, another way' },
  steps: { show: { shape: ['steps', 'count'] }, v: 4, min: 2, max: 64, step: 1, help: 'how many places it stops at, the first and the last too' },
  threshold: { show: { source: ['sound', 'scroll', 'value'], shape: HARD }, v: 0.5, min: 0, max: 1, help: 'above this it counts as on' },
  attack: { show: { shape: ['push', 'repeat'] }, v: 0.1, min: 0, max: 5, soft: [0, 2], help: 'seconds to get there' },
  release: { show: { shape: ['push', 'repeat'] }, v: 0.8, min: 0, max: 10, soft: [0, 4], help: 'seconds to come back' },
  smooth: { show: { source: FELT, shape: ['gate', 'toggle', 'count', 'follow'] }, v: 0.3, min: 0.05, max: 5, soft: [0.05, 2], help: 'about how many seconds it takes to get there' },
  bounce: { show: { source: FELT, shape: ['gate', 'toggle', 'count'] }, v: 0, min: 0, max: 1, help: '0 arrives without swinging, 1 swings for a long time' },
  cumulative: { show: { shape: CUMULATIVE }, late: true, v: 'off', choice: ['off', 'on'], help: 'on: each round starts where the last one ended, so it goes on: from "from" to "to", then on by as much again, and again. ' +
    'Ping-pong goes on forward instead of back, eased in every round. Loop goes straight on. Steps: the last place of a round is the first of the next. ' +
    'Wander and Random drift forward, on average by "to" minus "from" in a round. Count hits goes on counting instead of starting again' },
  ends: { show: { shape: CUMULATIVE, cumulative: ['on'] }, late: true, v: 'never', choice: ['never', 'stop', 'wrap'], help: 'for "cumulative": never: on and on. stop: it stays at "at". wrap: after "at" it goes back by that much, so an angle stays within one turn' },
  at: { show: { shape: CUMULATIVE, cumulative: ['on'], ends: ['stop', 'wrap'] }, late: true, v: 360, min: -100000, max: 100000, soft: [0, 360], help: 'stop: the number where it stops. wrap: how far it goes from "from" before it begins again at "from" (360 for a whole turn)' },
  window: { tab: WINDOW, show: { source: FELT }, v: 'off', choice: ['off', 'on'], help: 'on: it only listens between "opens" and "closes", in seconds on the clock. What began in there finishes' },
  opens: { tab: WINDOW, show: { source: FELT, window: ['on'] }, v: 0, min: 0, max: 3600, soft: [0, 10], help: 'the second from which it listens' },
  closes: { tab: WINDOW, show: { source: FELT, window: ['on'] }, v: 4, min: 0, max: 3600, soft: [0, 10], help: 'the second at which it stops listening' },
};

export const paramOfDrive = (d, k) => d?.[k] ?? MODULATE[k].v;
// The shape that is really made: a source that cannot make the one that is asked for makes its first.
export const shapeOf = (d) => { const list = SHAPES[paramOfDrive(d, 'source')] || SHAPES.time, s = paramOfDrive(d, 'shape'); return list.includes(s) ? s : list[0]; };
// Does this parameter do anything with these choices?
export const counts = (d, k) => {
  const at = { source: paramOfDrive(d, 'source'), shape: shapeOf(d), tempo: paramOfDrive(d, 'tempo'), window: paramOfDrive(d, 'window'), cumulative: paramOfDrive(d, 'cumulative'), ends: paramOfDrive(d, 'ends') };
  if (k === 'every') return at.source === 'time' ? at.tempo === 'every' && at.shape !== 'expression' : ['spin', 'repeat'].includes(at.shape);
  return Object.entries(MODULATE[k].show || {}).every(([q, list]) => list.includes(at[q]));
};
// Does it add up, round after round? What it does at the end ('never', 'stop' or 'wrap'), or null when it does not.
export const isCumulative = (d) => paramOfDrive(d, 'cumulative') === 'on' && CUMULATIVE.includes(shapeOf(d));
export const endsOf = (d) => (isCumulative(d) ? (['stop', 'wrap'].includes(paramOfDrive(d, 'ends')) ? paramOfDrive(d, 'ends') : 'never') : null);
// Does it count in beats?
export const inBeats = (d) => paramOfDrive(d, 'source') === 'time' && paramOfDrive(d, 'tempo') === 'beats' && shapeOf(d) !== 'expression';
// Seconds for one round. bpm: beats in a minute, for one that counts in beats (tempoAt in conductor.js).
export const everyOf = (d, duration, bpm = TEMPO) => (inBeats(d) ? Math.max(0.05, 60 / bpm * (+paramOfDrive(d, 'beats') || 1)) : paramOfDrive(d, 'source') === 'time' && paramOfDrive(d, 'tempo') === 'fit'
  ? (duration || DURATION) / Math.max(1, Math.round(+paramOfDrive(d, 'times') || 1)) : Math.max(0.05, +paramOfDrive(d, 'every') || 0.05));
// The same in seconds, for who does not know the tempo.
export const inSeconds = (d, bpm) => { if (!d || !inBeats(d)) return d; const { beats, ...rest } = d; return { ...rest, tempo: 'every', every: everyOf(d, 0, bpm) }; };

const made = new Map(); // one graph for every pair of choices: the same object every time it is asked for
export function modulateInside(params) {
  const source = SHAPES[params?.source] ? params.source : 'time', shape = shapeOf({ ...params, source }), band = params?.band || 'level', fit = source === 'time' && params?.tempo === 'fit';
  const expr = shape === 'expression' ? String(params?.expr ?? MODULATE.expr.v) : null, part = source !== 'time' && params?.window === 'on';
  const ends = endsOf({ ...params, source, shape }), cum = ends !== null, key = [source, shape, band, fit, expr, part].join() + (cum ? ',' + ends : '');
  if (made.has(key)) return made.get(key);
  const nodes = {}, wires = [], knobs = new Set(expr === null ? ['from', 'to'] : []);
  const put = (id, col, row, type, params) => { nodes[id] = { type, x: 40 + col * 250, y: 60 + row * 170, ...(params ? { params } : {}) }; return [id, 'out']; };
  const wire = (from, id, input) => wires.push({ from, to: [id, input] });
  const knob = (name, id, param = name) => { knobs.add(name); (nodes[id].ports ||= []).push(param); wire(['in', name], id, PORT + param); };
  const rate = () => { // rounds per second
    if (nodes.rate) return ['rate', 'out'];
    put('one', 1, 1.4, 'value', { value: 1 }); put('rate', 2, 1.4, 'math', { op: 'divide' });
    wire(['one', 'out'], 'rate', 'a'); knobs.add('every'); wire(['in', 'every'], 'rate', 'b');
    return ['rate', 'out'];
  };
  const saw = (shape) => { const r = rate(); const o = put('wave', 3, 0.4, 'lfo', { shape, min: 0, max: 1 }); nodes.wave.ports = ['speed']; wire(r, 'wave', PORT + 'speed'); knob('phase', 'wave'); return o; };
  const push = (age) => { const o = put('push', 4, 0.4, 'envelope', { curve: 'smooth', base: 0, peak: 1, hold: 0 }); wire(age, 'push', 'age'); knob('attack', 'push'); knob('release', 'push'); return o; };

  let heard = null; // what comes in, for who wants to see it: a node in here and its output
  let w; // the number from 0 (at "from") to 1 (at "to")
  // A round that starts where the last one ended: the whole rounds so far, plus the part of this one, worked out
  // from the clock in one expression (a = rounds per second, b = phase, c = steps), so the two never disagree.
  const adding = (expr, inputs) => { const o = put('cumulative', 5, 1.4, 'math', { op: 'expression', expr }); inputs.forEach(([from, input]) => wire(from, 'cumulative', input)); return o; };
  const fromKnob = (name) => { knobs.add(name); return ['in', name]; };
  // The wander as it was at the start: the same node with its clock at 0.
  const atStart = () => {
    nodes.start = { ...nodes.wander, y: nodes.wander.y + 340, ports: [...nodes.wander.ports] };
    for (const x of wires.filter((x) => x.to[0] === 'wander')) wire(x.from, 'start', x.to[1]);
    wire(put('zero', 3, 3.4, 'value', { value: 0 }), 'start', 'time');
    return ['start', 'out'];
  };
  if (source === 'time' && cum && ['pingpong', 'loop', 'steps'].includes(shape)) {
    const x = 'floor(t * a + b)', f = 'fract(t * a + b)', n = '(max(floor(c + 0.5), 2) - 1)';
    w = adding({ pingpong: `${x} + 0.5 - 0.5 * cos(${f} * pi)`, loop: 't * a + b', steps: `${x} + floor(${f} * ${n}) / ${n}` }[shape],
      [[rate(), 'a'], [fromKnob('phase'), 'b'], ...(shape === 'steps' ? [[fromKnob('steps'), 'c']] : [])]);
  } else if (source === 'time') {
    if (shape === 'pingpong') w = saw('sine');
    else if (shape === 'loop') w = saw('saw');
    else if (shape === 'gate') { w = saw('square'); knob('width', 'wave'); }
    else if (shape === 'steps') { const s = saw('saw'); w = put('steps', 4, 0.4, 'quantize', { rounding: 'down' }); wire(s, 'steps', 'source'); knob('steps', 'steps', 'levels'); }
    else if (shape === 'push') { const s = saw('saw'); const age = put('age', 4, 1.4, 'math', { op: 'multiply' }); wire(s, 'age', 'a'); wire(['in', 'every'], 'age', 'b'); w = push(age); nodes.push.x += 250; }
    else if (shape === 'spin') { const r = rate(); w = put('go', 3, 0.4, 'time'); nodes.go.ports = ['speed']; wire(r, 'go', PORT + 'speed'); }
    else if (shape === 'expression') { // what is written, on the clock (a is the clock too, so that it is one number and not a picture)
      w = put('write', 3, 0.4, 'math', { op: 'expression', expr }); wire(put('clock', 1, 0.4, 'time'), 'write', 'a');
    } else if (shape === 'random') { // one turn is one number
      w = put('wander', 4, 0.4, 'wander', { min: 0, max: 1, detail: 0, rest: 'on', ...(fit ? { loop: 'on' } : {}) }); nodes.wander.ports = ['speed']; wire(rate(), 'wander', PORT + 'speed'); knob('hold', 'wander'); knob('seed', 'wander');
      if (fit) knob('times', 'wander', 'rounds');
      // cumulative: one step forward in every round, of a random length (0.4 to 1.6 rounds), standing still as before;
      // less what it was at the start, so that it starts at "from"
      if (cum) w = adding('floor(t * b + 0.0001) + clamp((fract(t * b + 0.0001) - clamp(c, 0, 1)) / max(1 - clamp(c, 0, 1), 0.0001), 0, 1) + 0.6 * (a - d)', [[w, 'a'], [rate(), 'b'], [fromKnob('hold'), 'c'], [atStart(), 'd']]);
    } else { // wander: three turns in a round, so that one round already goes somewhere
      const r = rate(); const t = put('turns', 3, 1.4, 'math', { op: 'multiply', value: 3 }); wire(r, 'turns', 'a');
      w = put('wander', 4, 0.4, 'wander', { min: 0, max: 1, ...(fit ? { loop: 'on' } : {}) }); nodes.wander.ports = ['speed']; wire(t, 'wander', PORT + 'speed'); knob('detail', 'wander'); knob('seed', 'wander');
      if (fit) { const n = put('rounds', 3, 2.4, 'math', { op: 'multiply', value: 3 }); knobs.add('times'); wire(['in', 'times'], 'rounds', 'a'); nodes.wander.ports.push('rounds'); wire(n, 'wander', PORT + 'rounds'); }
      // cumulative: the clock with the wandering laid on it, small enough that it hardly ever goes back: a speed that wanders
      if (cum) w = adding('t * b + 0.2 * (1 + clamp(c, 0, 1)) / (1 + 3 * clamp(c, 0, 1)) * (a - d)', [[w, 'a'], [rate(), 'b'], [fromKnob('detail'), 'c'], [atStart(), 'd']]);
    }
  } else {
    // raw: the number as it comes; on: 0 or 1; event: what happened, for the nodes that count
    let raw, on, event, mode = 'level';
    if (source === 'click') { put('ear', 1, 0.4, 'pointer'); raw = on = ['ear', 'down']; event = ['ear', 'click']; mode = 'event'; }
    else if (source === 'hover') { put('ear', 1, 0.4, 'pointer'); raw = on = event = ['ear', 'inside']; }
    else {
      raw = source === 'value' || (source === 'sound' && band === 'block') ? ['in', 'value'] : [put('ear', 1, 0.4, source)[0], source === 'sound' ? band : 'wheel'];
      if (HARD.includes(shape)) { on = event = put('over', 2, 0.4, 'compare', { mode: 'above', softness: 0 }); wire(raw, 'over', 'source'); knob('threshold', 'over', 'value'); }
    }
    heard = raw;
    if (part) { // it only listens between two seconds; an event counts when it happened in there
      const look = (id, from, row, expr) => { const o = put(id, 2, row, 'math', { op: 'expression', expr }); wire(from, id, 'a'); wire(['in', 'opens'], id, 'b'); wire(['in', 'closes'], id, 'c'); return o; };
      const was = raw, on1 = on, same = event === on;
      knobs.add('opens'); knobs.add('closes');
      raw = look('window', was, 2.4, 'a * step(b, t) * (1 - step(c, t))');
      if (on1) on = on1 === was ? raw : look('windowon', on1, 3.4, 'a * step(b, t) * (1 - step(c, t))');
      if (event) event = same ? on : look('windowage', event, 4.4, 'a + 1000000 * (1 - step(b, t - a) * (1 - step(c, t - a)))');
    }
    const glide = (from, mode = 'spring') => { const o = put('glide', 5, 0.4, 'follow', { mode }); wire(from, 'glide', 'source'); knob('smooth', 'glide', 'time'); if (mode === 'spring') knob('bounce', 'glide'); return o; };
    if (shape === 'follow') w = glide(raw, 'smooth');
    else if (shape === 'gate') w = glide(on);
    else if (shape === 'toggle') { const t = put('flip', 3, 0.4, 'toggle', { mode }); wire(event, 'flip', 'event'); w = glide(t); }
    else if (shape === 'count') {
      put('less', 2, 1.4, 'math', { op: 'add', value: -1 }); knobs.add('steps'); wire(['in', 'steps'], 'less', 'a');
      const n = put('count', 3, 0.4, 'counter', { mode, end: cum ? 'free' : 'wrap', start: 0, add: 1, min: 0 }); nodes.count.ports = ['max']; wire(event, 'count', 'event'); wire(['less', 'out'], 'count', PORT + 'max');
      const part = put('part', 4, 0.4, 'math', { op: 'divide' }); wire(n, 'part', 'a'); wire(['less', 'out'], 'part', 'b');
      w = glide(part);
    } else if (shape === 'repeat') { // the seconds it has been on (half a step ahead, so that adding up never makes one late) say when the next push starts; the last one finishes
      const since = put('since', 3, 0.4, 'accumulate', { mode: 'level', start: 1000 }); wire(on, 'since', 'reset');
      const beat = put('beat', 3, 1.4, 'math', { op: 'expression', expr: 'a * (1 - step(0.5, fract((b + 0.008) / c)))' }); wire(on, 'beat', 'a'); wire(since, 'beat', 'b'); knobs.add('every'); wire(['in', 'every'], 'beat', 'c');
      const age = put('age', 4, 1.4, 'accumulate', { mode: 'level', start: 1000 }); wire(beat, 'age', 'reset');
      w = push(age); nodes.push.x += 250;
    } else if (shape === 'push') {
      let age = event;
      if (mode === 'level') { age = put('age', 3, 0.4, 'accumulate', { mode: 'level', start: 1000 }); wire(event, 'age', 'reset'); }
      w = push(age);
    } else { const r = rate(); const f = put('fast', 3, 0.4, 'math', { op: 'multiply' }); wire(raw, 'fast', 'a'); wire(r, 'fast', 'b'); w = put('go', 4, 0.4, 'accumulate'); wire(f, 'go', 'source'); }
  }
  if (expr === null) { put('range', 6, 0.4, 'remap', { fromLow: 0, fromHigh: 1, limit: 'none' }); wire(w, 'range', 'source'); knob('from', 'range', 'toLow'); knob('to', 'range', 'toHigh'); w = ['range', 'out']; }
  if (ends === 'stop' || ends === 'wrap') { // a = the number, b = at, c = from, d = to
    const o = put('end', 6, 1.4, 'math', { op: 'expression', expr: ends === 'stop' ? 'mix(max(a, b), min(a, b), step(c, d))' : 'c + mod(a - c, max(abs(b), 0.0001))' });
    wire(w, 'end', 'a'); wire(fromKnob('at'), 'end', 'b'); wire(['in', 'from'], 'end', 'c'); wire(['in', 'to'], 'end', 'd'); w = o;
  }
  nodes.in = { type: 'subin', x: 40, y: 60, ports: [{ name: 'value', help: 'the number it listens to' }], knobs: Object.keys(MODULATE).filter((k) => knobs.has(k)).map((name) => { const { v, min, max, step, help } = MODULATE[name]; return { name, v, min, max, help, ...(step ? { step } : {}) }; }) };
  nodes.out = { type: 'subout', x: 1790, y: 130, ports: [{ name: 'out' }] };
  wire(w, 'out', 'out');
  const graph = { nodes, wires, ...(heard ? { heard } : {}) };
  made.set(key, graph);
  return graph;
}

// ------------------------------------------------------------------ the Drive
export const driveId = (id, k) => id + 'D' + k;
const tidy = (n, digits = 6) => +n.toPrecision(digits);
// The same Drive, so much higher: for when it starts or stops adding to the slider. An expression gets it as a
// number at its end, or has the number that is there changed.
export function shifted(d, by) {
  const to = { ...d };
  for (const k of ['from', 'to']) if (shapeOf(d) !== 'expression' || d[k] !== undefined) to[k] = tidy(+paramOfDrive(d, k) + by);
  if (endsOf(d) === 'stop') to.at = tidy(+paramOfDrive(d, 'at') + by); // (a wrap is a length, not a place)
  if (shapeOf(d) === 'expression' && by) {
    let text = String(paramOfDrive(d, 'expr')).trim(), end = by;
    const m = /^(.*\S)\s*([+-])\s*(\d+\.?\d*|\.\d+)$/s.exec(text);
    if (m) try { written(m[1]); text = m[1]; end += m[2] === '-' ? -m[3] : +m[3]; } catch { /* that number belongs to what stands before it */ }
    end = +tidy(end).toFixed(6);
    to.expr = end ? `${text} ${end < 0 ? '-' : '+'} ${Math.abs(end)}` : text;
  }
  return to;
}
// The expression that does what a Ping-pong with these numbers does, about: something to start from.
export function startExpression(d, duration) {
  const a = +paramOfDrive(d, 'from'), b = +paramOfDrive(d, 'to'), mid = tidy((a + b) / 2, 4);
  return `${tidy((b - a) / 2, 4)} * sin(t * tau / ${tidy(everyOf(d, duration), 4)})` + (mid ? ` ${mid < 0 ? '-' : '+'} ${Math.abs(mid)}` : '');
}
export const isMuted = (node, k) => !!node?.mute?.[k];
export const driveOf = (node, k) => node?.drives?.[k] || null;
// Give a slider its Drive, or (null) take it away.
export function setDrive(node, k, d) {
  if (d) (node.drives ||= {})[k] = d;
  else if (node.drives) { delete node.drives[k]; if (!Object.keys(node.drives).length) delete node.drives; }
}
// Put the keys or the Drive of a slider to sleep, or wake them.
export function setMute(node, k, on) {
  if (on) (node.mute ||= {})[k] = true;
  else if (node.mute) { delete node.mute[k]; if (!Object.keys(node.mute).length) delete node.mute; }
}
// Everything that makes a slider move goes to another one (to: null takes it away).
export function moveMotion(node, k, to, k2) {
  const keys = node.keys?.[k], drive = driveOf(node, k), mute = isMuted(node, k), after = afterOf(node, k);
  setTrack(node, k, null); setDrive(node, k, null); setMute(node, k, false);
  if (!to) return;
  if (keys) { setTrack(to, k2, keys); setAfter(to, k2, after); }
  if (drive) setDrive(to, k2, drive);
  if (mute) setMute(to, k2, true);
}
export const PARAMS = Object.keys(MODULATE);
// The Modulate node a Drive stands for.
export const asNode = (d) => ({ type: 'modulate', params: Object.fromEntries(PARAMS.filter((k) => d[k] !== undefined).map((k) => [k, d[k]])) });

// The node that adds a Drive and a wire up: a wire can have a range, so it goes into a parameter.
export const sumNode = () => ({ type: 'math', params: { op: 'add', value: 0 } });
export const SUM = PORT + 'value';

export const hasDrives = (g) => Object.values(g?.nodes || {}).some((n) => n.drives);
// One level with a Modulate node and a wire for every Drive on it. The graph it is given is left as it is.
export function withDrives(g) {
  if (!hasDrives(g)) return g;
  const nodes = { ...g.nodes }, wires = [...(g.wires || [])];
  for (const [id, n] of Object.entries(g.nodes)) for (const [k, d] of Object.entries(n.drives || {})) {
    const w = wires.findIndex((x) => x.to[0] === id && x.to[1] === PORT + k), other = wires[w];
    if (isMuted(n, k) || (other && !other.add)) continue;
    const at = driveId(id, k);
    nodes[at] = { ...asNode(d), driveOf: id };
    if ((d.source === 'value' || (d.source === 'sound' && d.band === 'block')) && d.pick && g.nodes[d.pick[0]]) wires.push({ from: [...d.pick], to: [at, 'value'] });
    let from = at;
    if (other) { // a wire that adds as well: an input takes one wire, so their sum goes in
      from = at + '_sum';
      nodes[from] = { ...sumNode(), driveOf: id };
      const { add, ...bare } = other;
      wires[w] = { ...bare, to: [from, SUM] };
      wires.push({ from: [at, 'out'], to: [from, 'a'] });
    }
    wires.push({ from: [from, 'out'], to: [id, PORT + k], ...(d.add ? { add: true } : {}) });
  }
  return { ...g, nodes, wires };
}

// ---------------------------------------------------------- drawn ahead of time
// What a Drive on the clock gives at a step, worked out here as the kernels do it, to draw it as a wave.
// Null for a source nobody can know ahead.
function wander(x, seed, n) {
  const i = Math.floor(x), f = x - i, at = (q) => rnd(n ? ((q % n) + n) % n : q + 1000000, seed, 11);
  const a = at(i), b = at(i + 1);
  return a + (b - a) * f * f * (3 - 2 * f);
}
const soft = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const read = new Map();
const written = (text) => { if (!read.has(text)) { if (read.size > 200) read.clear(); read.set(text, parseExpression(text)); } return read.get(text); };
// What such a Drive listens to: the clock, as the part of its round that is over.
export function clockOf(d, f, duration) { const x = f / FPS / everyOf(d, duration) + +paramOfDrive(d, 'phase'); return x - Math.floor(x); }
export function driveAt(d, f, duration) {
  if (paramOfDrive(d, 'source') !== 'time') return null;
  if (shapeOf(d) === 'expression') { try { const v = written(paramOfDrive(d, 'expr')).run({ t: f / FPS }); return Number.isFinite(v) ? v : null; } catch { return null; } }
  const p = (k) => +paramOfDrive(d, k), every = everyOf(d, duration), t = f / FPS, turn = t / every + p('phase'), ph = turn - Math.floor(turn);
  const ends = endsOf(d), cum = ends !== null, k = Math.floor(turn);
  let w;
  switch (shapeOf(d)) {
    case 'loop': if (cum) { w = turn; break; } w = ph; break;
    case 'gate': w = ph >= p('width') ? 0 : 1; break;
    case 'steps': { const n = Math.max(2, Math.floor(p('steps') + 0.5)); w = cum ? k + Math.floor(ph * (n - 1)) / (n - 1) : Math.min(Math.floor(ph * n), n - 1) / (n - 1); break; }
    case 'push': { const s = ph * every, a = p('attack'); w = soft(s / Math.max(a, 0.0001)) * (1 - soft((s - a) / Math.max(p('release'), 0.0001))); break; }
    case 'spin': w = t / every; break;
    case 'random': {
      const h = Math.min(1, Math.max(0, p('hold'))), held = (t) => { const y = t / every + 0.0001; return Math.floor(y) + Math.min(1, Math.max(0, (y - Math.floor(y) - h) / Math.max(1 - h, 0.0001))); };
      const at = (t) => wander(held(t), Math.floor(p('seed') + 0.5), paramOfDrive(d, 'tempo') === 'fit' ? Math.max(1, Math.round(p('times'))) : 0);
      // cumulative: the turns so far, with the random number on it (as it was at the start, so that it starts at "from")
      w = cum ? held(t) + 0.6 * (at(t) - at(0)) : at(t);
      break;
    }
    case 'wander': {
      const seed = Math.floor(p('seed') + 0.5), q = Math.min(1, Math.max(0, p('detail'))), n = paramOfDrive(d, 'tempo') === 'fit' ? Math.max(1, Math.round(p('times'))) * 3 : 0;
      const at = (t) => { const x = t / every * 3; return (wander(x, seed, n) + q * (n ? wander(x * 3, seed + 101, n * 3) : wander(x * 2.7 + 13.1, seed + 101, 0))) / (1 + q); };
      w = cum ? t / every + 0.2 * (1 + q) / (1 + 3 * q) * (at(t) - at(0)) : at(t);
      break;
    }
    default: w = cum ? k + 0.5 - 0.5 * Math.cos(ph * Math.PI) : 0.5 - 0.5 * Math.cos(ph * 2 * Math.PI);
  }
  const a = p('from'), b = p('to'), v = a + (b - a) * w;
  if (ends === 'stop') return b >= a ? Math.min(v, p('at')) : Math.max(v, p('at'));
  if (ends === 'wrap') { const q = Math.max(Math.abs(p('at')), 0.0001); return a + (v - a) - q * Math.floor((v - a) / q); }
  return v;
}
