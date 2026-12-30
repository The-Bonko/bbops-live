// bbops live — Point Walk and Letter Swap.
//
// Point Walk: the letters of one Text walk over a grid to the places of another. Who is in which cell at which beat is
// worked out once, in plain code (walkplan.js), and lies in a table. The kernel only looks up the beat of this moment:
// nothing is remembered, so it scrubs exactly and a render gives the same picture.
//
//   gather   every letter goes from where it is set to the middle of its cell
//   walk     one cell per beat, or a wait
//   settle   from the last cell to where the other text has it
//
// With "letters: become the other text" every letter turns into the one whose place it goes to, somewhere on its way. There
// are then as many points as the longer text has letters: the missing ones grow in a free cell behind the first text when
// it is their turn, the ones too many shrink away where they stand.
//
// Letter Swap: a letter shows another one for a moment. It only writes a number on the point, under a name of its own
// (SWAP), and a Render Type behind it draws that letter:
//
//   0        its own letter
//   1 to 2   a letter of the text itself, how far along it
//   2, 3, …  a letter of the alphabets in the graph, counted from 2

import { NEVER } from './tracks.js';

export const SWAP = 'letter_swap';
export const BECOME = 'become the other text'; // of a Point Walk
export const BECOMES = 'become the target';     // of a Point Blend
const LOOPS = ['back', 'again', 'back and again'];

// For a Render Type, after q and with n (how many letters) and k (its own letter): k becomes the letter to show.
export const swapped = (c) => (c.given(SWAP) ? `  let swap: f32 = q.${c.given(SWAP)};
  if (swap >= 2.0) { k = n + u32(swap - 1.5); } else if (swap >= 1.0) {
    let other: u32 = min(u32((swap - 1.0) * f32(n)), max(n, 1u) - 1u);
    if (other == k) { k = (other + 1u) % max(n, 1u); } else { k = other; }
  }
` : '');

// A number on the point that says which letter (or word, or line) it shows: "pick" of a Render Type. Below 0 it shows none.
export const picked = (c) => (picks(c) ? `  let chosen: f32 = floor(${c.own(c.choice('pick'))} + 0.5);
  k = u32(clamp(chosen, 0.0, max(f32(n), 1.0) - 1.0));
` : '');
export const picks = (c) => c.choice('vary') === 'off' && String(c.choice('pick')).trim() !== '';

export const WALK_NODES = {
  // No longer in the library: a Letter Walk (recipes.js) does this with blocks. Older graphs that use more of it than a
  // Letter Walk has on the outside still run on this node (types.js brings the others along).
  pointwalk: {
    hidden: true, moves: true,
    group: 'Points', title: 'Point Walk', also: ['Walk', 'Pathfinding', 'Multi-agent', 'Crowd', 'Grid', 'Snake', 'Queue', 'Traffic', 'Letters walk', 'March'],
    help: 'Lets the letters of a Text walk to the places of another Text, over a grid, in straight lines and without ever touching: a cell belongs to one letter at a time, so a letter waits or goes around. ' +
      'Wire "points" of one Text into "points" and those of the Text that says where they go into "target". The ways are worked out once, when a text or a rule changes, so you can scrub through them. ' +
      'How far a letter is on its way (0 when it leaves, 1 when it is there) comes along as a number, "walk", for a Letter Swap or a Point Style behind it.',
    in: [{ name: 'points', type: 'points', help: 'the letters that walk: the points of a Text (nodes in between that move them are fine)' },
      { name: 'target', type: 'points', help: 'where they go: the points of another Text. A letter without a place there stays where it is, or goes away when the letters become the other text' },
      { name: 'walls', type: 'curves', help: 'cells nobody may enter: the "curves" of a Shape, an SVG In. They count as they are at second 0' },
      { name: 'time', type: 'value', help: 'the seconds it counts on: the clock when nothing is wired in, or the seconds since a click' }],
    types: { out: 'points' },
    params: {
      speed: { v: 6, min: 0.1, max: 60, soft: [1, 20], help: 'how many cells a letter walks in a second' },
      order: { v: 'forward', choice: ['forward', 'backward', 'centre', 'edges', 'random'], help: 'who leaves first: the first letter, the last, the middle one, the two ends, or by chance. A letter that is locked in lets others go first' },
      apart: { v: 1, min: 0, max: 20, soft: [0, 6], port: false, help: 'how many steps there are between one letter that leaves and the next (0: all at once, as far as there is room)' },
      patience: { v: 0.5, min: 0, max: 1, port: false, help: 'what a letter does when another is in its way: 0 walks around, 1 waits' },
      hop: { v: 0, min: 0, max: 1, help: '0 walks on evenly, 1 stops for a moment in every cell' },
      first: { tab: 'Way', v: 'across', choice: ['across', 'down', 'by chance'], help: 'which way a letter goes first when both are as far' },
      letters: { v: 'keep', choice: ['keep', BECOME], fixed: true, help: 'what they say when they arrive: "keep" is still the first text, "become the other text" changes every letter somewhere on its way. A longer text gets letters on the way, a shorter one loses some. They are drawn in the font of the first Text' },
      match: { tab: 'Way', v: 'order', choice: ['order', 'same letter'], help: 'who goes where: the first letter to the first place, or every letter to a place with the same letter (for other words made of the same letters)' },
      seed: { tab: 'Way', v: 1, min: 0, max: 99, step: 1, port: false, help: 'for "random" and "by chance": another seed, other chances' },
      cell: { tab: 'Grid', v: 100, min: 10, max: 400, soft: [50, 200], port: false, help: 'the size of a cell: 100 is as wide as the widest letter and as high as the font. Below that letters can touch' },
      shape: { tab: 'Grid', v: 'letter', choice: ['letter', 'square'], help: 'cells as wide as a letter, or as wide as they are high' },
      by: { tab: 'Time', v: 'clock', choice: ['clock', 'amount'], help: 'what moves it on: the clock (or a wire in "time"), or the slider "amount"' },
      amount: { show: { by: ['amount'] }, tab: 'Time', v: 0, min: 0, max: 1, help: 'how far the whole walk is: 0 is the first text, 1 the second' },
      start: { show: { by: ['clock'] }, tab: 'Time', v: 0.5, min: -600, max: 600, soft: [0, 10], help: 'how many seconds it waits before it starts' },
      then: { show: { by: ['clock'] }, tab: 'Time', v: 'stay', choice: ['stay', ...LOOPS], help: 'what happens at the end: they stay, walk back, start again, or walk back and start again' },
      rest: { show: { by: ['clock'], then: LOOPS }, tab: 'Time', v: 1, min: 0, max: 600, soft: [0, 10], help: 'how many seconds they rest before they go back or start again' },
      snap: { tab: 'Time', v: 0.5, min: 0, max: 10, soft: [0, 2], help: 'how many seconds they take to line up on the grid before the walk, and to close up after it' },
      name: { tab: 'Time', v: 'walk', code: true, line: true, help: 'the name of the number that says how far a letter is on its way' },
      beats: { v: 0, hidden: true }, stride: { v: 2, hidden: true }, // how long the walk is and the cells of the table per letter, filled in by the runtime
    },
    names: (get) => [get('name'), ...(get('letters') === BECOME ? [SWAP] : [])],
    widens: (get) => (get('letters') === BECOME ? 'target' : null), // as many points as that input has, when those are more
    out: { out: (c) => {
      const w = c.walk(), slot = c.slot(c.choice('name')), turns = c.choice('letters') === BECOME, shown = turns && c.slot(SWAP), clear = turns && !c.given(SWAP) ? `  q.${shown} = 0.0;\n` : '';
      if (!w) return `  var q: Point = ${c.pts('points')}(i);\n  q.${slot} = 0.0;\n${clear}  return q;`;
      const then = c.choice('then'), clock = c.choice('by') === 'clock', cell = (k) => `${w.grid}Raw(vec2i(i32((${k}) % 256u), i32((${k}) / 256u)))`;
      return `  var q: Point = ${c.pts('points')}(i);
  q.${slot} = 0.0;
${clear}  if (i >= u32(max(${turns ? `max(${w.n}, ${w.to})` : w.n}, 0.0) + 0.5)) { return q; }
  let beats: f32 = ${c.u('beats')};
  let snap: f32 = max(${c.u('snap')}, 0.0001);
  let speed: f32 = max(${c.u('speed')}, 0.0001);
  let whole: f32 = beats / speed + 2.0 * snap;
${clock ? `  let clock: f32 = ${c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time'};
  var x: f32 = max(clock - ${c.u('start')}, 0.0);
  if (clock >= ${NEVER}.0) { x = 0.0; } // a click that has not been there yet
${then === 'stay' ? '' : `  let rest: f32 = max(${c.u('rest')}, 0.0);\n`}${{ again: '  x = x - floor(x / (whole + rest)) * (whole + rest);\n', 'back and again': '  x = x - floor(x / (2.0 * (whole + rest))) * (2.0 * (whole + rest));\n' }[then] || ''}  x = min(x, whole)${then.startsWith('back') ? ' - clamp(x - whole - rest, 0.0, whole)' : ''};` : `  let x: f32 = clamp(${c.u('amount')}, 0.0, 1.0) * whole;`}
  let gather: f32 = smoothstep(0.0, 1.0, x / snap);
  let settle: f32 = smoothstep(0.0, 1.0, (x - whole + snap) / snap);
  let at: f32 = clamp((x - snap) * speed, 0.0, beats);
  let beat: f32 = floor(at);
  let row: u32 = i * u32(${c.u('stride')} + 0.5);
  let who: vec4f = ${cell('row')}; // its place in the other text, and the beats between which it walks
  let way: vec4f = ${cell('row + 1u + u32(beat)')}; // where it is at this beat and at the next, seen from where it is set
  let part: f32 = at - beat;
  let off: vec2f = mix(way.xy, way.zw, mix(part, smoothstep(0.0, 1.0, part), clamp(${c.u('hop')}, 0.0, 1.0)));
  ${turns ? 'var' : 'let'} here: vec2f = q.pos.xy + off / U.cell * gather;
${turns ? `  let fresh: bool = i >= u32(max(${w.n}, 0.0) + 0.5); // a letter the first text does not have
  if (fresh) { here = off / U.cell; }
  if (who.w < 0.0) { q.size = q.size * (1.0 - max(clamp(at - who.y, 0.0, 1.0), settle)); } // and one the other does not have
` : ''}  if (who.x < 0.0) { q.pos = vec3f(mix(here, q.pos.xy, settle), q.pos.z); return q; }
  let t: Point = ${c.pts('target')}(u32(who.x + 0.5));
  let far: f32 = clamp((at - who.y) / max(who.z - who.y, 1.0), 0.0, 1.0);
  let mixed: f32 = max(far, settle);
${turns ? `  if (fresh) {
    q.pos = t.pos;
    q.size = t.size * max(clamp(at - who.y, 0.0, 1.0), settle);
    q.col = t.col;
    q.turn = t.turn;
  }
` : ''}  q.pos = mix(vec3f(here, mix(q.pos.z, t.pos.z, far)), t.pos, settle);
${turns ? '  if (!fresh) {\n' : ''}  q.size = max(mix(q.size, t.size, mixed), 0.0);
  q.col = mix(q.col, t.col, mixed);
  q.turn = mix(q.turn, t.turn, mixed);
${turns ? `  }
  if (fresh || mixed >= 0.2 + 0.6 * rnd(i, u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u, 75u)) { q.${shown} = who.w; } // every letter turns at a moment of its own
` : ''}  q.${slot} = far;
  return q;`;
    } },
  },
  letterswap: {
    moves: true,
    group: 'Points', title: 'Letter Swap', also: ['Scramble', 'Random letters', 'Decode', 'Change letter', 'Glyph', 'Split flap', 'Matrix', 'Shuffle text'],
    help: 'Now and then a letter shows another letter for a moment. Put it in front of a Render Type, which draws them. ' +
      'Behind a Point Walk, "while: on the way" lets it happen only while a letter walks, so the words are right before and after. The text itself does not change: a screen reader and a search find the real words.',
    in: [{ name: 'points', type: 'points', help: 'the points of a Text, with any nodes for points in between' }],
    types: { out: 'points' },
    params: {
      chance: { v: 0.4, min: 0, max: 1, help: 'how often it happens: at every moment this part of the letters changes' },
      every: { v: 1, min: 0.05, max: 60, soft: [0.1, 5], help: 'how many seconds there are between two moments of a letter. Every letter has its own' },
      hold: { v: 0.35, min: 0.01, max: 60, soft: [0.05, 3], help: 'how many seconds it shows the other letter (as long as "every" at most)' },
      while: { v: 'always', choice: ['always', 'on the way'], help: 'when it may happen: always, or only while a number of the point lies between 0 and 1, as while it walks' },
      name: { show: { while: ['on the way'] }, v: 'walk', code: true, line: true, help: 'for "on the way": the name of that number. A Point Walk writes "walk", a Stagger "t"' },
      from: { v: 'the text', choice: ['the text', 'letters of your own'], help: 'which letters it takes: those of the text itself, or the ones you type' },
      letters: { show: { from: ['letters of your own'] }, v: 'abcdefghijklmnopqrstuvwxyz', code: true, line: true, help: 'the letters it picks from, one after another, without spaces' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other letters at other moments' },
    },
    names: () => [SWAP],
    reads: (get) => (get('while') === 'on the way' ? [get('name')] : []),
    out: { out: (c) => {
      const own = c.choice('from') !== 'the text' ? c.alphabet(c.choice('letters')) : null;
      return `  var q: Point = ${c.pts('points')}(i);
  let there: f32 = ${c.choice('while') === 'on the way' ? c.own(c.choice('name')) : '0.5'};
${c.given(SWAP) ? '' : `  q.${c.slot(SWAP)} = 0.0;\n`}  if (there <= 0.0 || there >= 1.0) { return q; }
  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u;
  let every: f32 = max(${c.u('every')}, 0.01);
  let hold: f32 = min(${c.u('hold')}, every);
  let at: f32 = U.time / every + rnd(i, s, 71u);
  let turn: u32 = s + u32(floor(at)) * 7919u;
  let since: f32 = fract(at) * every - rnd(i, turn, 72u) * (every - hold); // somewhere in its own stretch of time
  if (since < 0.0 || since >= hold || rnd(i, turn, 73u) >= ${c.u('chance')}) { return q; }
  let pick: f32 = min(rnd(i, turn, 74u), 0.999);
  q.${c.slot(SWAP)} = ${own ? (own.many ? `${own.at + 2}.0 + floor(pick * ${own.many}.0)` : '0.0') : '1.0 + pick'};
  return q;`;
    } },
    uses: ['a departure board', 'a glitch in a headline'],
  },
};
