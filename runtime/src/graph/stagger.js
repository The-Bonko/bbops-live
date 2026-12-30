// bbops live — Stagger: a time of its own for every point.
//
// It only writes one number on every point, under a name. Other nodes make the movement: a Point Style reads the
// number by its name, and so do the Adjust nodes, Keys, Oscillator and Envelope.
//
// Every point has a turn o between 0 (the first) and 1 (the last). Of the whole length L a point takes the part w:
//
//   w = mix(1 / turns, 1, overlap)         1 / turns: one after another; 1: all at once
//   t = ease(clamp((p - o * (1 - w)) / w, 0, 1))      p: how far the whole thing is
//
// With "then: go on" everyone goes again after the rest, and the number counts on: 0 to 1, 1 to 2, 2 to 3. An ease may
// go past the end for a moment, so the number alone does not say which move a point is in. That goes along under a
// second name (stepOf), which the states of a node read (states.js).
//
// so the first starts at 0 and the last is done at L, whatever the number of points: three letters and a
// paragraph take the same time, and a letter never gets less than its share.

import { NEVER } from './tracks.js';

const ONE_BY_ONE = ['forward', 'backward', 'centre', 'edges', 'random'];
const LOOPS = ['back', 'again', 'back and again', 'go on'];

// The name of the number that says which move a point is in: 0, 1, 2 …
export const stepOf = (name) => `${String(name ?? '').trim()}_step`;

export const EASES = {
  linear: 't',
  smooth: 't * t * (3.0 - 2.0 * t)',
  'ease out': '1.0 - (1.0 - t) * (1.0 - t) * (1.0 - t)',
  overshoot: '1.0 + (t - 1.0) * (t - 1.0) * (2.70158 * (t - 1.0) + 1.70158)',
  bounce: 'bounceOut(t)',
};

const EASE = EASES;

export const STAGGER_LIBS = {
  // 0 to n - 1 in another order, each number once: four rounds of mixing two halves, again while it lands above n.
  shuffle: /* wgsl */ `
fn shuffled(at: u32, n: u32, seed: u32) -> u32 {
  if (n < 2u) { return 0u; }
  var h: u32 = 1u;
  for (var k: i32 = 0; k < 14; k++) { if ((1u << (h * 2u)) < n) { h = h + 1u; } }
  let low: u32 = (1u << h) - 1u;
  var x: u32 = at;
  for (var k: i32 = 0; k < 128; k++) {
    var l: u32 = x >> h;
    var r: u32 = x & low;
    for (var j: u32 = 0u; j < 4u; j++) {
      let was: u32 = r;
      r = l ^ (pcg(r ^ pcg(seed * 4u + j)) & low);
      l = was;
    }
    x = (l << h) | r;
    if (x < n) { return x; }
  }
  return x % n;
}
`,
  bounceout: /* wgsl */ `
fn bounceOut(t: f32) -> f32 {
  if (t >= 1.0) { return 1.0; }
  if (t < 0.36363636) { return 7.5625 * t * t; }
  if (t < 0.72727273) { let a: f32 = t - 0.54545455; return 7.5625 * a * a + 0.75; }
  if (t < 0.90909091) { let a: f32 = t - 0.81818182; return 7.5625 * a * a + 0.9375; }
  let a: f32 = t - 0.95454545;
  return 7.5625 * a * a + 0.984375;
}
`,
};

const groupOf = (get) => (ONE_BY_ONE.includes(get('order')) && ['word', 'line'].includes(get('together')) ? get('together') : null);

// A character of its own for every point, the same every time: a number from -vary to vary, as kernel text (needs the
// row i). "salt" makes another one for another use. Stagger, Point Delay and Phases share the sliders "vary" and "seed".
export const varied = (c, salt) => `((rnd(i, u32(max(${c.u('seed')}, 0.0) + 0.5), ${salt}u) * 2.0 - 1.0) * clamp(${c.u('vary')}, 0.0, 1.0))`;
export const VARY = {
  vary: { wakes: true, late: true, v: 0, min: 0, max: 1, help: 'how much every point has a character of its own: its own tempo, its own start (and its own spring), the same every time for the same "seed"' },
};

// The order of the turns, as kernel text that gives o (0: the first to go, 1: the last) and turns (how many there are),
// for the point q of row i. Stagger and Point Delay share it, with the same sliders: order, together, group, groups,
// seed, px, py, reach, direction, the inputs "picture" and "place", and n and m that the runtime fills in.
export function turnOf(c) {
  const order = c.choice('order'), one = ONE_BY_ONE.includes(order), together = one ? c.choice('together') : 'each point';
  let turn;
  if (one) {
    const many = together === 'each point' ? 'n' : together === 'name' ? 'groups' : 'm';
    const own = together === 'each point' ? 'f32(i)' : c.own(together === 'name' ? c.choice('group') : together);
    // centre: the one or two in the middle have turn 0. Those two go together, so there are half as many turns.
    const middle = '  let low: f32 = 1.0 - (n - 2.0 * floor(n * 0.5));\n  let off: f32 = (abs(2.0 * g - (n - 1.0)) - low) / max(n - 1.0 - low, 1.0);\n';
    if (order === 'random') c.lib('shuffle');
    turn = `  let n: f32 = max(floor(${c.u(many)} + 0.5), 1.0);
  let g: f32 = clamp(floor(${own} + 0.5), 0.0, n - 1.0);
${['centre', 'edges'].includes(order) ? middle : ''}  let o: f32 = ${{
    forward: 'g / max(n - 1.0, 1.0)',
    backward: '1.0 - g / max(n - 1.0, 1.0)',
    centre: 'off',
    edges: '1.0 - off',
    random: `f32(shuffled(u32(g), u32(n), u32(max(${c.u('seed')}, 0.0) + 0.5))) / max(n - 1.0, 1.0)`,
  }[order]};
  let turns: f32 = ${['centre', 'edges'].includes(order) ? 'ceil(n * 0.5)' : 'n'};`;
  } else {
    // (in a direction: the canvas as seen along it, from one corner to the other, as in a Cell Stagger)
    turn = `${order === 'in a direction' ? `  let ang: f32 = ${c.u('direction')} * 0.01745329;\n  let way: vec2f = vec2f(cos(ang), sin(ang));\n` : ''}  let o: f32 = clamp(${order === 'in a direction' ? 'dot(q.home.xy - U.grid * 0.5, way) / max(dot(abs(way), U.grid), 0.0001) + 0.5' : order === 'from a place'
        ? `length(q.home.xy * U.cell - ${c.wired('place') ? `${c.in('place', 'U.grid * 0.5')}.xy` : `vec2f(${c.u('px')}, ${c.u('py')}) * 0.01`} * U.view) / max(${c.u('reach')} * 0.01 * U.view.y, 0.0001)`
        : `${c.in('picture', 'q.home.xy')}.x`}, 0.0, 1.0);
  let turns: f32 = max(${c.u('n')}, 1.0);`;
  }
  return turn;
}

export const staggerNode = {
  counts: 'points', moves: true,
  group: 'Points', title: 'Stagger', also: ['Delay per point', 'Sequence', 'Cascade', 'One after another', 'Offset', 'Type Motion', 'Time per point', 'Reveal', 'Typewriter', 'Delay per letter', 'Ripple', 'Wave from a click', 'Cell Stagger', 'Time per tile', 'Delay per cell', 'Offset per cell', 'Mosaic', 'Value per cell'],
  help: 'Gives every point its own moment: one after another they go from 0 to 1. It only writes that number, under a name ("t"); a Point Style behind it ("by: name") makes a size, a place, a turn or a colour of it. ' +
    '"length" is how long all of them take together, whatever their number, and "overlap" how much they run at the same time. ' +
    'It runs on the clock. Wire the "click" of a Pointer or a Button into "time" and it plays on every click; wire its "pressed at" into "place" as well, with "order: from a place", and every click sends a wave out from where you clicked. ' +
    'With "gives: seconds" it writes the seconds since the turn of each point: wire the points into the time of a Keys, an Oscillator or an Envelope and that one runs for every point in its own time. ' +
    'It takes the "cells" of a Tile Pattern, a Cellular Noise or a Cracks as well (Cell Stagger): then every cell goes in its turn and it gives a mono, for the "amount" of a Cell Transform; "gives: the picture" gives every cell the brightness of "picture" in its middle.',
  // With cells in it the engine is the Cell Stagger (cells.js, fronts.js).
  in: [{ name: 'points', type: 'points', takes: ['cells'], help: 'the points that take turns: the letters of a Text, a Point Pattern, the points of a block. Or the "cells" of a pattern: then every cell takes its turn' },
    { name: 'time', type: 'value', help: 'the seconds it counts on: the clock when nothing is wired in, or the seconds since a click' },
    { name: 'picture', type: 'mono', help: 'for "order: from a picture": where it is dark a point goes first, where it is 1 last' },
    { name: 'place', type: 'vector', help: 'for "order: from a place": that place, 0 to 1 over the canvas, as the "pos" or the "pressed at" of a Pointer gives it. It takes the place of px and py' }],
  types: { out: 'points' },
  outBy: { cells: { out: 'mono' } },
  params: {
    order: { v: 'forward', choice: [...ONE_BY_ONE, 'from a place', 'in a direction', 'from a picture'], help: 'who goes first: the first point (a Point Sort in front of this node says which one that is), the last, the middle one, the two ends, by chance (everyone gets a turn of its own), the points near a place, the points on one side, or the points where a picture is dark' },
    together: { show: { order: ONE_BY_ONE }, v: 'each point', choice: ['each point', 'word', 'line', 'name'], help: 'which points take their turn together: none, the letters of a word or of a line of a Text, or the points with the same number under a name' },
    group: { show: { together: ['name'] }, v: 'id', code: true, line: true, help: 'for "together: name": the name of the number, which counts 0, 1, 2 and so on (a Point Attribute or a Math can write it)' },
    groups: { show: { together: ['name'] }, v: 8, min: 1, max: 1000, soft: [1, 50], step: 1, help: 'for "together: name": how many groups there are. The words and lines of a Text are counted by themselves' },
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed: another order for "random", another character for every point with "vary"' },
    px: { show: { order: ['from a place'] }, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas width' },
    py: { show: { order: ['from a place'] }, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas height' },
    reach: { show: { order: ['from a place'] }, v: 80, min: 1, max: 400, soft: [10, 200], help: 'for "from a place": how far away the last ones are, in % of the canvas height' },
    direction: { when: { order: ['in a direction'] }, late: true, port: true, v: 0, min: -180, max: 180, help: 'for "in a direction": which way it runs, in degrees: 0 from left to right, 90 from top to bottom' },
    length: { v: 2, min: 0.01, max: 600, soft: [0.1, 10], help: 'how many seconds it takes until the last point is done' },
    overlap: { v: 0.7, min: 0, max: 1, help: '0: a point starts when the one before it is done. 1: all at the same time' },
    start: { v: 0, min: -600, max: 600, soft: [0, 10], help: 'how many seconds it waits before the first one starts' },
    then: { v: 'stay', choice: ['stay', ...LOOPS], help: 'what happens at the end: they stay, go back the way they came, start again, go back and start again, or go on: they go again and the number counts on, from 1 to 2, from 2 to 3 (for a node with states and "stateby: name")' },
    rest: { show: { then: LOOPS }, v: 1, min: 0, max: 600, soft: [0, 10], help: 'how many seconds it rests before it goes back, starts again or goes on' },
    ease: { show: { gives: ['0 to 1'] }, v: 'smooth', choice: Object.keys(EASE), help: 'how a point goes from 0 to 1: at one speed, softly, fast at first, past 1 and back, or with a few bounces' },
    ...VARY,
    gives: { v: '0 to 1', choice: ['0 to 1', 'seconds', 'the picture'], help: 'what it writes: how far the point is, or the seconds since its turn (0 until then), for a node with a time. "the picture" is for cells: every cell the brightness of "picture" in its middle' },
    mixed: { onType: ['cells'], show: { order: ['from a place', 'in a direction', 'from a picture'] }, v: 0.1, min: 0, max: 1, help: 'cells: how much chance there is in the order: 0 goes exactly in turn, 1 is all by chance' },
    name: { v: 't', code: true, line: true, help: 'the name of the number; a, b, c or d writes that number itself' },
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    m: { v: 1, hidden: true }, // how many words or lines they make, also
  },
  names: (get) => [get('name'), ...(get('then') === 'go on' && get('gives') !== 'seconds' ? [stepOf(get('name'))] : [])],
  reads: (get) => [...(ONE_BY_ONE.includes(get('order')) ? (get('together') === 'name' ? [get('group')] : []) : ['home'])],
  groupOf, // the runtime counts those of a Text
  out: { out: (c) => {
    const turn = turnOf(c);
    const then = c.choice('then'), seconds = c.choice('gives') === 'seconds', on = then === 'go on' && !seconds, ease = c.choice('ease');
    const there = `clamp(x / span, 0.0, 1.0)`, back = `clamp((x - span - rest) / span, 0.0, 1.0)`;
    if (!seconds && ease === 'bounce') c.lib('bounceout');
    return `  var q: Point = ${c.pts('points')}(i);
${turn}
  let clock: f32 = ${c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time'};
  let span: f32 = max(${c.u('length')}, 0.0001);
  var x: f32 = max(clock - ${c.u('start')}, 0.0);
${c.has('vary') ? `  x = max(x * (1.0 + 0.5 * ${varied(c, 211)}) - 0.25 * span * (${varied(c, 212)} + clamp(${c.u('vary')}, 0.0, 1.0)), 0.0); // its own tempo, and a later start
` : ''}  if (clock >= ${NEVER}.0) { x = 0.0; } // a click that has not been there yet
${then === 'stay' ? '' : `  let rest: f32 = max(${c.u('rest')}, 0.0);\n`}${{
    again: '  let whole: f32 = span + rest;\n  x = x - floor(x / whole) * whole;\n',
    ...(on ? { 'go on': '  let whole: f32 = span + rest;\n  let turnNo: f32 = floor(x / whole);\n  x = x - turnNo * whole;\n' } : {}),
    'back and again': '  let whole: f32 = 2.0 * (span + rest);\n  x = x - floor(x / whole) * whole;\n',
  }[then] || ''}  let w: f32 = mix(1.0 / turns, 1.0, clamp(${c.u('overlap')}, 0.0, 1.0));
  let wait: f32 = o * (1.0 - w);
${seconds
    ? `  let v: f32 = max(${then.startsWith('back') ? `x - 2.0 * max(x - span - rest, 0.0) - min(max(x - span, 0.0), rest)` : 'x'} - wait * span, 0.0);`
    : `  let p: f32 = ${then.startsWith('back') ? `${there} - ${back}` : there};
  let t: f32 = clamp((p - wait) / max(w, 0.000001), 0.0, 1.0);
  let v: f32 = ${on ? 'turnNo + ' : ''}${on ? `(${EASE[ease] || 't'})` : EASE[ease] || 't'};`}
${on ? `  q.${c.slot(stepOf(c.choice('name')))} = turnNo;\n` : ''}  q.${c.slot(c.choice('name'))} = v;
  return q;`;
  } },
  uses: ['a title that comes in letter by letter', 'a menu whose buttons open from the middle'],
};
// What only points have.
for (const k of ['together', 'group', 'groups', 'seed', 'vary', 'name']) if (staggerNode.params[k]) staggerNode.params[k] = { ...staggerNode.params[k], offType: ['cells'] };
