// bbops live — the node library, part "solver". runtime/src/graph/nodes.js puts the parts together.

import { UNREACHED, DRIVE_IN, DRIVE, BETWEEN, driven, readKept, SMOKE } from '../nodekit.js';
import { DISTANCE_CHOICES } from '../arrival.js';
import { VOLUME_END } from '../volumeblock.js';
import { NODES } from '../nodes.js'; // (used inside functions only: nodes.js is not done when this file loads)

// A Time Filter on a plain number that follows or springs is a Follow (fronts.js): what it has then and what it has not.
const NUMBER = { value: { as: ['follow', 'spring'] } };


// "steady" on a Time Filter: what was kept is held within the smallest and largest of what comes in around the place
// (3 by 3 cells), then it follows with "rise". Noise that flickers stays within that box and is smoothed; an edge that moves
// leaves the box and is followed at once, so it does not smear (the neighbourhood clamp of temporal anti-aliasing).
const steadyStep = (c) => {
  const at = (dx, dy) => c.in('source', `p + vec2f(${dx}.0, ${dy}.0)`);
  const around = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  return `  let prev: vec4f = ${c.grid}At(p - U.shift);
  let now: vec4f = ${c.in('source')};
  if (U.frame < 0.5) { return now; }
  var lo: vec4f = now;
  var hi: vec4f = now;
${around.map(([x, y], i) => `  let n${i}: vec4f = ${at(x, y)};
  lo = min(lo, n${i});
  hi = max(hi, n${i});
`).join('')}  let held: vec4f = clamp(prev, lo, hi);
  let k: f32 = 1.0 - exp(-3.0 * U.dt / max(${c.u('rise')}, 0.0001));
  return select(held + (now - held) * k, prev, ${c.in('hold')}.x > 0.5);`;
};

export const SOLVER = {
  distance: {
    version: 2, // 1: "method" was called "solver" (migrate() renames it)
    group: 'Filter', title: 'Distance', also: ['Eikonal', 'Shortest path', 'Pathfinding', 'Arrival', 'Spread'],
    help: 'How far every place is from the seed, in pixels, going around what is expensive. It is a map, not a simulation: nothing in it travels, a Wave behind it does that. The method "steady" gets there in many small steps; "fast" has the whole map in every picture, so it follows a seed that moves. "direction" points the way back to the seed. ' +
      '"cost" is how hard a place is to cross: 1 is normal, 6 is slow ground.',
    in: [{ name: 'seed', type: 'mono', label: 'mask', help: 'where the distance is 0: every place above 0.5' }, { name: 'cost', type: 'mono', default: 'vec4f(1.0)', help: 'how hard each place is to cross' }],
    types: { distance: { type: 'mono', label: 'distance' }, direction: { type: 'vector', label: 'direction' } },
    mask: false,
    params: DISTANCE_CHOICES, // with method "fast" it is built as the node "arrival" (arrival.js)
    state: {
      prec: 'f32', init: [1e9, 1e9, 1e9, 1e9],
      // Jacobi relaxation without "min with yourself": a distance that is too
      // small (the seed moved, the layout jumped) grows back by itself.
      // The cost and the seed do not change within a step: they are worked out once (the grid "k", derived), and every
      // round reads them, instead of working out what goes into them again in every round.
      steps: () => [
        { to: 'k', derived: true, body: (c) => `  return vec4f(max(${c.in('cost')}.x, 0.05), select(0.0, 1.0, ${c.in('seed')}.x > 0.5), 0.0, 0.0);` },
        { to: '', plain: true, init: [1e9, 1e9, 1e9, 1e9], repeat: true, body: (c) => { c.read(`${c.grid}_k`); return `  let kept: vec4f = ${c.grid}_kRaw(c);
  let cost: f32 = kept.x;
  var best: f32 = INF;
  for (var dy: i32 = -1; dy <= 1; dy++) {
    for (var dx: i32 = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) { continue; }
      let nc: vec2i = c + vec2i(dx, dy);
      if (!inGrid(nc)) { continue; }
      let w: f32 = select(1.0, 1.41421356, dx != 0 && dy != 0);
      best = min(best, ${c.grid}Raw(nc).x + w * cost);
    }
  }
  best = min(best, INF);
  if (kept.y > 0.5) { best = 0.0; }
  return vec4f(best, 0.0, 0.0, 0.0);`; } },
      ],
    },
    out: {
      distance: (c) => `  let d: f32 = ${c.grid}Far(p);
  if (d >= INF * 0.5) { return vec4f(${UNREACHED}); }
  return vec4f(d * U.cell);`,
      // The way back to the seed, with length 1; nothing where the distance is not known.
      direction: (c) => `  let x1: f32 = ${c.grid}Far(p + vec2f(1.0, 0.0));
  let x0: f32 = ${c.grid}Far(p - vec2f(1.0, 0.0));
  let y1: f32 = ${c.grid}Far(p + vec2f(0.0, 1.0));
  let y0: f32 = ${c.grid}Far(p - vec2f(0.0, 1.0));
  if (max(max(x0, x1), max(y0, y1)) >= INF * 0.5) { return vec4f(0.0); }
  let g: vec2f = vec2f(x0 - x1, y0 - y1);
  return vec4f(g / max(length(g), 0.0001), 0.0, 0.0);`,
    },
    uses: ['a wave that runs around obstacles', 'the shortest way to an exit on a map'],
  },
  // A block: the one place with memory that you build yourself. Begin gives
  // what End wrote one step ago, End keeps what comes in. What is wired between
  // them runs once per fixed step, on its own result. Trail, Distance and Wave
  // are blocks of this kind that come ready made.
  blockbegin: {
    begin: true, pair: 'blockend', moves: true,
    group: 'Simulate', title: 'Block Begin', also: ['Block', 'Feedback', 'Loop', 'Memory'],
    help: 'The start of a block. It gives what its Block End held one step ago, so the nodes between the two work on their own result, step after step: feedback. ' +
      'On the very first step it gives "init". Without a Block End it only passes "init" on.',
    in: [{ name: 'init', takes: 'volume', help: 'what the block starts from; nothing wired is empty' }],
    types: { out: { block: true } },
    out: {
      out: (c) => {
        const end = c.block();
        const init = c.convert(c.in('init'), c.typeOf('init'), end ? end.type : 'any');
        if (!end) return `  return ${init};`;
        // U.shift: the page scrolled since the last step, and what the block holds goes along.
        return `  if (${end.u('fresh')} > 0.5) { return ${init}; }
  return ${end.out()}(p - U.shift);`;
      },
    },
  },
  blockend: {
    end: true, pair: 'blockbegin',
    group: 'Simulate', title: 'Block End', also: ['Block', 'Feedback', 'Loop', 'Memory'],
    help: 'The end of a block. It keeps what comes in, and its Block Begin gives that back on the next step. Its output is what the block holds now. ' +
      '"iterations" runs everything between Begin and End that many times per step. ' +
      'With "type" on volume the block keeps a volume in a box of cells: a shape that grows, wears away or leaves a trail, with a Math or a Remap on its distance, a Noise in space and a Volume Combine between Begin and End.',
    in: [{ name: 'source', takes: 'volume', help: 'what the block holds after this step' }],
    types: { out: { param: 'type' } },
    params: {
      type: { v: 'color', choice: ['color', 'mono', 'vector', 'volume'], help: 'what the block holds; what comes in is converted to it. "volume": a shape or smoke in space, kept in a box of cells (wire a volume into "init" of its Block Begin)' },
      ...Object.fromEntries(Object.entries(VOLUME_END).map(([k, p]) => [k, { ...p, volume: true }])), // only for a volume (volumeblock.js)
      grid: { picture: true, v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine it remembers: "fine" is twice as fine as the grid of the canvas (four times the work), "half" is coarser and cheaper' },
      iterations: { v: 1, min: 1, max: 32, step: 1, port: false, help: 'how often the block runs in one step of 1/60 s' },
      precision: { picture: true, tab: 'Advanced', v: 'full', choice: ['full', 'half'], help: 'how exactly it remembers: "full" is 32 bits per number (distances, counts, anything that adds up), "half" is 16 bits: half the memory and faster on a phone, fine for pictures between 0 and 1, as Trail uses' },
      fresh: { v: 1, hidden: true }, // 1 on the first step of the block, filled in by the runtime
    },
    state: {
      blends: true, prec: (c) => (c.choice('precision') === 'half' ? 'f16' : 'f32'), scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
      step: (c) => `  return ${c.convert(c.in('source'), c.typeOf('source'), c.choice('type'))};`,
    },
    out: { out: (c) => `  return ${c.grid}At(p);` },
  },
  trail: {
    group: 'Simulate', title: 'Trail',
    help: 'Remembers what came in and lets it fade. With a flow wired in, what it holds drifts along that flow (pixels per second): ink in a stream. "drive" changes "fade" per place: a trail that lasts longer where the drive is bright.',
    in: [{ name: 'source', help: 'what to add' }, { name: 'flow', type: 'vector', label: 'flow', help: 'a direction (x, y) in pixels per second' }, DRIVE_IN('the fade time')],
    types: { out: { from: 'source' } },
    mask: true,
    params: {
      mode: { v: 'brightest', choice: ['brightest', 'add'], help: '"brightest" keeps the brighter of what it holds and what comes in, "add" sums them' },
      grid: { v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine it remembers: "fine" is twice as fine as the grid of the canvas (four times the work), "half" is coarser and cheaper' },
      fade: { v: 2, min: 0.05, max: 20, help: 'seconds before it has faded' },
      gain: { show: { mode: ['add'] }, v: 1, min: 0, max: 10, help: 'how much of the input is added per second (mode "add")' },
      drive: DRIVE('"fade"'),
      between: BETWEEN,
    },
    state: {
      blends: true, prec: 'f16', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
      step: (c) => `  let v: vec2f = ${c.in('flow')}.xy / U.cell;
  let prev: vec4f = ${c.grid}At(p - U.shift - v * U.dt);
  let keep: f32 = exp(-U.dt / max(${driven(c, 'fade')}, 0.01));
  let now: vec4f = ${c.in('source')};
  return ${c.choice('mode') === 'add' ? `prev * keep + now * U.dt * ${c.u('gain')}` : 'max(prev * keep, now)'};`,
    },
    out: { out: (c) => readKept(c, { fine: 0.5, half: 2 }) },
    uses: ['a long exposure of a moving light', 'an area that stays lit where the pointer was'],
  },
  // What makes a flow behave as a fluid: the pressure that undoes every place where the flow piles up or runs dry.
  // Jacobi rounds that carry on from the last step, as in features/smoke.js; here the flow lives in the middle of a cell.
  pressure: {
    group: 'Simulate', title: 'Pressure 2D', also: ['Fluid', 'Project', 'Divergence', 'Incompressible', 'Smoke', 'Solver'],
    help: 'Makes a flow behave as a fluid: where it piles up it is pushed aside, so it curls, and it goes around walls. "flow" is the flow put right, "pressure" the push itself. ' +
      'Put it at the end of a block that moves a flow along itself, with a Cache in front of it (it asks the flow many times). A Trail along that flow is then smoke or ink. Dive into a Smoke to see the whole of it.',
    in: [{ name: 'flow', type: 'vector', label: 'flow', help: 'the flow to put right, in pixels per second' },
      { name: 'walls', type: 'mono', label: 'mask', help: 'where nothing flows: every place above 0.5' },
      { name: 'source', type: 'mono', label: 'mask', help: 'where the flow wells up (see "blow")' }],
    types: { flow: { type: 'vector', label: 'flow' }, pressure: 'mono' },
    params: {
      blow: { v: 1.2, min: -10, max: 10, help: 'how hard the flow wells up at "source"; below 0 it is drawn in there. 0 is off' },
    },
    state: {
      prec: 'f32',
      // Walls, flow and source do not change within a step: what the rounds need of them is worked out once (the grid
      // "k", derived: x a wall here, y what flows away, z the source, w the walls around as bits), and every round reads
      // it, instead of working the chains that go into them out again in every round. The same sums in the same order.
      steps: () => [
        { to: 'k', derived: true, body: (c) => `  if (${c.in('walls')}.x > 0.5) { return vec4f(1.0, 0.0, 0.0, 0.0); }
  let own: vec2f = ${c.in('flow')}.xy / U.cell;
  var away: f32 = 0.0;
  var bits: u32 = 0u;
  for (var k: i32 = 0; k < 4; k++) {
    let s: i32 = 1 - 2 * (k & 1);
    let d: vec2i = vec2i(s * (1 - k / 2), s * (k / 2));
    let to: vec2f = vec2f(d);
    if (!inGrid(c + d)) { away = away + dot(own, to); continue; } // open: it flows on past the edge, the pressure there is 0
    if (${c.in('walls', 'p + to')}.x > 0.5) { bits = bits | (1u << u32(k)); continue; } // nothing goes through a wall
    away = away + dot((own + ${c.in('flow', 'p + to')}.xy / U.cell) * 0.5, to);
  }
  return vec4f(0.0, away, ${c.in('source')}.x, f32(bits));` },
        { to: '', plain: true, repeat: true, body: (c) => { c.read(`${c.grid}_k`); return `  let kept: vec4f = ${c.grid}_kRaw(c);
  if (kept.x > 0.5) { return vec4f(0.0); }
  let o: f32 = ${c.grid}Raw(c).x;
  let bits: u32 = u32(kept.w);
  var sum: f32 = 0.0;
  let away: f32 = kept.y;
  for (var k: i32 = 0; k < 4; k++) {
    let s: i32 = 1 - 2 * (k & 1);
    let d: vec2i = vec2i(s * (1 - k / 2), s * (k / 2));
    if (!inGrid(c + d)) { continue; }
    if ((bits & (1u << u32(k))) != 0u) { sum = sum + o; continue; }
    sum = sum + ${c.grid}Raw(c + d).x;
  }
  return vec4f((sum - away + kept.z * ${c.u('blow')}) * 0.25);`; } },
      ],
    },
    out: {
      flow: (c) => `  if (${c.in('walls')}.x > 0.5) { return vec4f(0.0); }
  let o: f32 = ${c.grid}At(p).x;
  var v: vec2f = ${c.in('flow')}.xy / U.cell;
  var lo: vec2f = vec2f(o);
  var hi: vec2f = vec2f(o);
  let wl: bool = ${c.in('walls', 'p - vec2f(1.0, 0.0)')}.x > 0.5;
  let wr: bool = ${c.in('walls', 'p + vec2f(1.0, 0.0)')}.x > 0.5;
  let wu: bool = ${c.in('walls', 'p - vec2f(0.0, 1.0)')}.x > 0.5;
  let wd: bool = ${c.in('walls', 'p + vec2f(0.0, 1.0)')}.x > 0.5;
  if (!wl) { lo.x = ${c.grid}At(p - vec2f(1.0, 0.0)).x; }
  if (!wr) { hi.x = ${c.grid}At(p + vec2f(1.0, 0.0)).x; }
  if (!wu) { lo.y = ${c.grid}At(p - vec2f(0.0, 1.0)).x; }
  if (!wd) { hi.y = ${c.grid}At(p + vec2f(0.0, 1.0)).x; }
  v = v - (hi - lo) * 0.5;
  if (wl) { v.x = max(v.x, 0.0); }
  if (wr) { v.x = min(v.x, 0.0); }
  if (wu) { v.y = max(v.y, 0.0); }
  if (wd) { v.y = min(v.y, 0.0); }
  return vec4f(v * U.cell, 0.0, 0.0);`,
      pressure: (c) => `  return vec4f(${c.grid}At(p).x);`,
    },
    uses: ['swirls that close in on themselves', 'a flow drawn by hand that gets around obstacles'],
  },
  // Smoke as one node: a block that holds the flow, with Pressure at its end, and two Trails that drift along it.
  // The numbers are those of features/smoke.js.
  smoke: {
    moves: true,
    group: 'Simulate', title: 'Smoke 2D', also: ['Fluid', 'Pyro', 'Fog', 'Ink', 'Steam', 'Smoke solver'],
    help: 'Smoke that wells up at "source", rises while it is warm, curls, and goes around "walls". The pointer stirs it. "smoke" is how thick it is, from 0 to 1: multiply a colour with it. ' +
      '"heat" is 1 where it is fresh and cools down, for a Ramp. "flow" is the stream itself, for a Trail or a Point Flow. Dive in to see the small nodes it is made of.',
    in: [{ name: 'source', type: 'mono', label: 'mask', help: 'where smoke comes from: a Shape, the letters of a Text. A soft edge leaves no line in the smoke' },
      { name: 'walls', type: 'mono', label: 'mask', help: 'what the smoke goes around' }],
    types: { smoke: { type: 'mono', label: 'mask' }, heat: 'mono', flow: { type: 'vector', label: 'flow' } },
    params: SMOKE,
    out: { smoke: () => '  return vec4f(0.0);', heat: () => '  return vec4f(0.0);', flow: () => '  return vec4f(0.0);' },
    inside: {
      nodes: {
        in: { type: 'subin', x: 40, y: 300, ports: [{ name: 'source', help: 'where smoke comes from' }, { name: 'walls', help: 'what the smoke goes around' }], knobs: Object.entries(SMOKE).map(([name, p]) => ({ name, ...p })) },
        // the flow: moved along itself, plus the forces, made a fluid by Pressure
        begin: { type: 'blockbegin', x: 340, y: 40, block: 'end' },
        back: { type: 'math', x: 600, y: 130, params: { op: 'multiply', value: -0.016667 } }, // one step of 1/60 s back
        move: { type: 'warp', x: 860, y: 40, params: { amount: 1 } },
        add: { type: 'math', x: 1380, y: 40, params: { op: 'expression', expr: 'a * 0.9975 + b + c + d' } },
        hold: { type: 'cache', x: 1640, y: 40 },
        press: { type: 'pressure', x: 1900, y: 40, ports: ['blow'] },
        end: { type: 'blockend', x: 2160, y: 40, params: { type: 'vector' } },
        // the forces: heat rises, eddies, the pointer stirs
        lift: { type: 'math', x: 860, y: 300, params: { op: 'expression', expr: 'a * min(b * 2, 1) * c * -0.016667' } },
        up: { type: 'join', x: 1120, y: 300 },
        eddy: { type: 'noise', x: 860, y: 480, params: { scale: 67, speed: 0.25, layers: '1' } },
        turn: { type: 'math', x: 1120, y: 480, params: { op: 'expression', expr: 'a * min(b * 2, 1) * c * 0.011167' } },
        hand: { type: 'cursor', x: 860, y: 660, params: { radius: 70 } },
        push: { type: 'math', x: 1120, y: 660, params: { op: 'expression', expr: 'a * b * 0.166667' } },
        // the smoke and its heat drift along the flow
        wisp: { type: 'noise', x: 340, y: 840, params: { scale: 36, speed: 0.9, layers: '1' } },
        give: { type: 'math', x: 600, y: 840, params: { op: 'expression', expr: 'b * (0.25 + 1.5 * a * a)', value: 0 } },
        thick: { type: 'trail', x: 1900, y: 480, params: { mode: 'add' }, ports: ['fade', 'gain'] },
        warm: { type: 'trail', x: 1900, y: 720, params: { mode: 'brightest', fade: 2.5 } },
        cover: { type: 'math', x: 2160, y: 480, params: { op: 'expression', expr: '(1 - 1 / (1 + a * 1.1 + a * a * 0.6 + a * a * a * 0.22)) * (1 - b)', value: 0 } }, // 1 - exp(-1.1 a), and not in the walls
        out: { type: 'subout', x: 2440, y: 480, ports: [{ name: 'smoke' }, { name: 'heat' }, { name: 'flow' }] },
      },
      wires: [
        ['begin.out', 'back.a'], ['begin.out', 'move.source'], ['back.out', 'move.by'],
        ['move.out', 'add.a'], ['up.out', 'add.b'], ['turn.out', 'add.c'], ['push.out', 'add.d'],
        ['add.out', 'hold.source'], ['hold.out', 'press.flow'], ['in.walls', 'press.walls'], ['in.source', 'press.source'], ['in.blow', 'press.p:blow'], ['press.flow', 'end.source'],
        ['warm.out', 'lift.a'], ['thick.out', 'lift.b'], ['in.rise', 'lift.c'], ['lift.out', 'up.g'],
        ['eddy.flow', 'turn.a'], ['thick.out', 'turn.b'], ['in.curl', 'turn.c'], ['hand.motion', 'push.a'], ['in.stir', 'push.b'],
        ['wisp.out', 'give.a'], ['in.source', 'give.b'], ['give.out', 'thick.source'], ['end.out', 'thick.flow'], ['in.fade', 'thick.p:fade'], ['in.amount', 'thick.p:gain'],
        ['in.source', 'warm.source'], ['end.out', 'warm.flow'], ['thick.out', 'cover.a'], ['in.walls', 'cover.b'],
        ['cover.out', 'out.smoke'], ['warm.out', 'out.heat'], ['end.out', 'out.flow'],
      ].map(([from, to]) => ({ from: from.split('.'), to: to.split('.') })),
    },
    uses: ['smoke from letters', 'ink in water behind the pointer'],
  },
  timefilter: {
    group: 'Simulate', title: 'Time Filter', also: ['Spring', 'Overshoot', 'Bounce', 'Change', 'Difference', 'Motion detect', 'Time Blend', 'Lag', 'Smooth in time', 'Temporal', 'Peak hold', 'Attack Release', 'Freeze', 'Hold', 'Follow', 'Smooth', 'Ease', 'Easing', 'Smooth damp', 'Glide', 'Filter'],
    help: 'Smooths a picture or a number over time: every place follows what comes in with a delay. "rise" is the seconds it takes to follow upwards, "fall" downwards ' +
      '(a short rise and a long fall holds peaks). Where "hold" is above 0.5 the place stands still. 0 follows at once. ' +
      'With "as" on "spring" every place goes to what comes in as on a spring: it shoots past and swings back. On "change" it gives what differs from a moment ago: only what moves shows. ' +
      'A plain number (the "hover" of a Button, a Value) it follows as one number (Follow), in about "time" seconds.',
    in: [
      { name: 'source', help: 'what to follow' },
      { name: 'hold', type: 'mono', label: 'mask', default: 'vec4f(0.0)', help: 'where it freezes: above 0.5 a place keeps what it has' },
    ],
    types: { out: { from: 'source' } },
    mask: true,
    // A plain number that it follows or springs after is one number: its engine is the Follow (fronts.js), with "time".
    params: {
      grid: { v: 'full', choice: ['fine', 'full', 'half'], offType: NUMBER, help: 'how fine it remembers: "half" is coarser and cheaper' },
      rise: { v: 0.3, min: 0, max: 10, offType: NUMBER, help: 'seconds to follow a rise' },
      fall: { v: 0.3, min: 0, max: 10, offType: NUMBER, help: 'seconds to follow a fall' },
      between: { ...BETWEEN, offType: NUMBER },
      as: { v: 'follow', choice: ['follow', 'spring', 'change', 'steady'], help: '"follow" goes after what comes in, smoothly. "spring" goes after it as on a spring, in the time of "rise": it shoots past and swings back ("bounce"). "change" gives how much a place differs from what it was a moment ago ("rise" and "fall" are how long that moment is): what stands still is black. ' +
        '"steady" calms a picture that flickers or crawls (noisy steps, a dither, a grain that moves) without the smear of "follow": what it kept is held within what comes in around each place, so what moves follows at once and only the noise is smoothed ("rise" is how long it smooths; it asks the input nine times)' },
      bounce: { show: { as: ['spring'] }, when: { as: ['spring'] }, port: true, late: true, v: 0.5, min: 0, max: 1, help: 'for "spring": how far it shoots past. 0 arrives without swinging, 1 keeps swinging for a long time' },
      time: { onType: NUMBER, v: 0.5, min: 0.05, max: 5, help: 'a plain number: about how many seconds it takes to get there' },
    },
    state: {
      blends: true, prec: 'f32', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
      // A spring keeps how fast every place goes too, in a grid of its own ("v"): the speed first, then the place with it.
      // "change" keeps what differs too ("d"): what comes in now, less what was kept of a moment ago, before that follows.
      // The largest of its four is the cover, so a colour that changes shows as a colour and a mask that changes as a mask.
      steps: (c) => (c.choice('as') === 'change' ? [
        { to: 'd', body: (c) => { c.read(c.grid); return `  if (U.frame < 0.5) { return vec4f(0.0); }
  let d: vec4f = abs(${c.in('source')} - ${c.grid}At(p - U.shift));
  return vec4f(d.xyz, max(max(d.x, d.y), max(d.z, d.w)));`; } },
        { to: '', body: (c) => NODES.timefilter.state.step(c) },
      ] : c.choice('as') !== 'spring' ? null : [
        { to: 'v', body: (c) => { c.read(c.grid); return `  let at: vec4f = ${c.grid}At(p - U.shift);
  let v: vec4f = ${c.grid}_vAt(p - U.shift);
  if (U.frame < 0.5 || ${c.in('hold')}.x > 0.5) { return vec4f(0.0); }
  let w: f32 = min(6.0 / max(${c.u('rise')}, 0.0001), 1.0 / U.dt);
  return (v + (${c.in('source')} - at) * w * w * U.dt) * exp(-2.0 * (1.0 - 0.93 * ${c.u('bounce')}) * w * U.dt);`; } },
        { to: '', body: (c) => { c.read(`${c.grid}_v`); return `  let at: vec4f = ${c.grid}At(p - U.shift);
  if (U.frame < 0.5) { return ${c.in('source')}; }
  return at + ${c.grid}_vAt(p - U.shift) * U.dt;`; } },
      ]),
      step: (c) => (c.choice('as') === 'steady' ? steadyStep(c) : `  let prev: vec4f = ${c.grid}At(p - U.shift);
  let now: vec4f = ${c.in('source')};
  if (U.frame < 0.5) { return now; }
  let kr: f32 = 1.0 - exp(-3.0 * U.dt / max(${c.u('rise')}, 0.0001));
  let kf: f32 = 1.0 - exp(-3.0 * U.dt / max(${c.u('fall')}, 0.0001));
  let k: vec4f = mix(vec4f(kf), vec4f(kr), step(prev, now));
  return select(prev + (now - prev) * k, prev, ${c.in('hold')}.x > 0.5);`),
    },
    out: { out: (c) => (c.choice('as') === 'change' ? (c.read(`${c.grid}_d`), `  return ${c.grid}_dAt(p);`) : readKept(c, { fine: 0.5, half: 2 })) },
    uses: ['a flickering camera made calm', 'a mask that comes up fast and goes slowly', 'a light or a dent that shoots past where it should be and wobbles back', 'only what moves in a film, as a mask'],
  },
};
