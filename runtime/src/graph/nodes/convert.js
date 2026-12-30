// bbops live — the node library, part "convert". runtime/src/graph/nodes.js puts the parts together.

import { SPACE_TYPES, SPACE_PARAMS, heaviest, BETWEEN, readKept } from '../nodekit.js';
import { LINE } from '../delay.js';
import { SCENE_SLOTS, LOG as SCENE_LOG } from '../scenes.js';
import { FIELD_PARAMS } from '../flowing.js';
import { BY_SHAPE, BY_SLIDER, BLOCK_PARAMS, blockPoints, LAYOUT_OUT } from '../layout.js';
import { INPUTS as CUE_INPUTS, MOST_STATES } from '../director.js';
import { MOST_POINTS, MOST_NUMBERS, PLACE_PARAMS, liveKernel, pointsOf, readNumbers, placeOf } from '../blendspace.js';
import { VOLUME_NODES } from '../volume.js';
import { shuffleNode } from '../shuffle.js';
import { LUMA } from '../../core/colour.js';
import { blendFn } from '../nodes.js'; // (used inside functions only: nodes.js is not done when this file loads)

export const CONVERT = {
  convert: {
    keeps: true,
    group: 'Utility', title: 'Convert',
    also: ['Mono', 'Mono to RGB', 'Mono to RGBA', 'RGB to Mono', 'Mono to Vector', 'Vector to Mono', 'RGB to UV', 'UV to RGB', 'Channel Extract', 'Shuffle', 'Swizzle', 'Channel Shuffle', 'Swap channels', 'Reorder channels', 'Swap red and blue', 'BGR', 'Alpha from red', 'xy to yx'],
    help: 'Turns one type into another. To mono: the brightness of a picture, or x of a direction; "channel" picks one channel instead. ' +
      'To vector: (x, x) from a number, red and green from a picture. To color: white with that coverage from a number, (x, y, 0) from a direction. ' +
      '"shuffle" keeps the type and puts the four channels in another order, or sets one to 0 or 1 (a swizzle): blue from red and red from blue swaps them, x from y and y from x turns a vector a quarter.',
    in: [{ name: 'source', help: 'what to turn into another type' }],
    // "shuffle" is the Shuffle node (shuffle.js), the engine of this one (fronts.js): it gives what comes in.
    types: { out: { param: 'to', else: 'source' } },
    params: {
      to: { v: 'mono', choice: ['mono', 'vector', 'color', 'shuffle'], help: 'the type it turns into; "shuffle" keeps the type and puts the channels in another order' },
      channel: { tab: 'Advanced', v: 'auto', choice: ['auto', 'red', 'green', 'blue', 'alpha', 'length'], show: { to: ['mono', 'vector', 'color'] }, help: 'to mono: this channel instead of the brightness (red and green are x and y of a direction)' },
      ...Object.fromEntries(Object.entries(shuffleNode.params).map(([k, p]) => [k, { ...p, show: { to: ['shuffle'] }, when: { to: ['shuffle'] } }])),
    },
    out: { out: (c) => {
      const to = c.choice('to'), ch = c.choice('channel');
      const pick = { red: 'v.r', green: 'v.g', blue: 'v.b', alpha: 'v.a', length: 'length(v.xy)' }[ch];
      if (to === 'mono' && pick) return `  let v: vec4f = ${c.in('source')};\n  return vec4f(${pick});`;
      return `  return ${c.convert(c.in('source'), c.typeOf('source') || 'mono', to)};`;
    } },
    uses: ['the red of a picture as a height', 'a number as a direction'],
  },
  split: {
    keeps: true,
    group: 'Utility', title: 'Channel Split',
    help: 'The four channels of a picture as four numbers. A picture holds colour times coverage; use Premultiply first for the colour itself.',
    in: [{ name: 'source', help: 'the picture to take apart' }],
    types: { r: 'mono', g: 'mono', b: 'mono', a: { type: 'mono', label: 'mask' } },
    out: {
      r: (c) => `  return vec4f(${c.in('source')}.r);`,
      g: (c) => `  return vec4f(${c.in('source')}.g);`,
      b: (c) => `  return vec4f(${c.in('source')}.b);`,
      a: (c) => `  return vec4f(${c.in('source')}.a);`,
    },
    uses: ['four masks packed in one picture', 'only the coverage of a layer'],
  },
  join: {
    keeps: true,
    group: 'Utility', title: 'Channel Join', also: ['Combine channels', 'Merge channels', 'RGB', 'RGBA', 'Pack'],
    help: 'Four numbers as the four channels of a picture. Without "a" it is opaque.',
    in: [{ name: 'r', type: 'mono', help: 'the red channel' }, { name: 'g', type: 'mono', help: 'the green channel' }, { name: 'b', type: 'mono', help: 'the blue channel' }, { name: 'a', type: 'mono', default: 'vec4f(1.0)', help: 'the coverage; without it the picture is opaque' }],
    types: { out: 'color' },
    out: { out: (c) => `  return vec4f(${c.in('r')}.x, ${c.in('g')}.x, ${c.in('b')}.x, ${c.in('a')}.x);` },
    uses: ['a picture from three noises', 'a mask given to a photo as its coverage'],
  },
  premultiply: {
    keeps: true,
    group: 'Utility', title: 'Premultiply',
    help: 'A picture on a wire holds colour times coverage. "premultiply" makes that from a picture that holds the colour itself; "unpremultiply" gives the colour itself back.',
    in: [{ name: 'source', type: 'color', help: 'the picture to change' }],
    types: { out: 'color' },
    params: { mode: { v: 'premultiply', choice: ['premultiply', 'unpremultiply'], help: 'multiply the colour by the coverage, or divide it out again' } },
    out: { out: (c) => `  let v: vec4f = ${c.in('source')};
  return ${c.choice('mode') === 'unpremultiply' ? 'vec4f(v.rgb / max(v.a, 0.0001), v.a)' : 'vec4f(v.rgb * v.a, v.a)'};` },
    uses: ['a cut out photo without a dark edge', 'the pure colour of a soft layer, before a grade'],
  },
  null: {
    keeps: true,
    group: 'Utility', title: 'Null', help: 'Passes its input on unchanged. A place to hang wires on, and a name for a point in the graph.',
    in: [{ name: 'source', help: 'what goes through' }],
    types: { out: { from: 'source' } },
    out: { out: (c) => `  return ${c.in('source')};` },
    uses: ['a name for the place where a branch begins', 'one point to change a wire for ten readers'],
  },
  switch: {
    keeps: true,
    group: 'Utility', title: 'Switch', also: ['Select', 'Choose', 'Pick', 'Index', 'Toggle between', 'Point Switch', 'Switch points'],
    help: 'Passes one of its inputs on: 0 is a, 1 is b, 2 is c, 3 is d. Only the chosen one is worked out. ' +
      'It takes sets of points as well (Point Switch): then "a" says how many points come out, and past "d" the count goes round again.',
    // With points in "a" it is a Point Switch (pointswitch.js), its engine (fronts.js).
    in: [{ name: 'a', takes: ['points'], help: 'what comes out at 0' }, { name: 'b', takes: ['points'], help: 'what comes out at 1' }, { name: 'c', takes: ['points'], help: 'what comes out at 2' }, { name: 'd', takes: ['points'], help: 'what comes out at 3' }],
    types: { out: { widest: ['a', 'b', 'c', 'd'] } },
    outBy: { points: { out: 'points' } },
    params: { pick: { v: 0, min: 0, max: 1000, soft: [0, 3], step: 1, help: 'which input; of points, past "d" it goes round again' } },
    out: { out: (c) => `  let k: f32 = ${c.u('pick')};
  if (k < 0.5) { return ${c.in('a')}; }
  if (k < 1.5) { return ${c.in('b')}; }
  if (k < 2.5) { return ${c.in('c')}; }
  return ${c.in('d')};` },
    uses: ['a choice between four looks', 'a test picture put in for a camera'],
  },
  // One picture out of several. Which one is in view is kept by the runtime (scenes.js): it fills the hidden numbers,
  // and only lets the passes run that somebody sees. Two pictures as large as the canvas: the scene in view, the other one.
  scenes: {
    scenes: true,
    group: 'Utility', title: 'Scenes', also: ['Switch', 'Montage', 'Cut', 'Transition', 'Screens', 'Pages', 'Menu', 'Crossfade', 'Wipe', 'Dissolve'],
    help: 'Shows one scene out of up to ' + SCENE_SLOTS + ' and goes to another with a cut, a fade or a wipe: "pick" is the number of the scene. Put keys on "pick" for a montage in the timeline, wire the "chosen" of a Point Buttons into it for a menu, or a Page In to let the page choose. ' +
      'A scene that is not in view is not worked out, so it costs nothing and its simulations stand still. When it comes back it starts again, or goes on where it was. Wire an "age" into the "time" of a Keys and that animation plays every time the scene comes in. For a small choice without a transition there is Switch.',
    in: [...Array.from({ length: SCENE_SLOTS }, (_, i) => ({ name: 'scene' + i, type: 'color', help: `the picture that shows when "pick" is ${i}` })),
      { name: 'pattern', type: 'mono', help: 'a transition of your own: where it is light the new scene comes first. A Gradient wipes, a Noise dissolves. It takes the place of the fade or the wipe' }],
    grow: { names: Array.from({ length: SCENE_SLOTS }, (_, i) => 'scene' + i), min: 2, outs: Array.from({ length: SCENE_SLOTS }, (_, i) => 'age' + i) },
    given: ['now', ...Array.from({ length: SCENE_SLOTS }, (_, i) => 'age' + i)], // numbers of the runtime: a wire out of these may go back into a scene
    types: { out: 'color', now: 'value', ...Object.fromEntries(Array.from({ length: SCENE_SLOTS }, (_, i) => ['age' + i, 'value'])) },
    params: {
      pick: { v: 0, min: 0, max: SCENE_SLOTS - 1, step: 1, jumps: 'names', help: 'the number of the scene to show; the first is 0. Its keys jump: in the timeline they are a row of blocks' },
      transition: { v: 'fade', choice: ['cut', 'fade', 'wipe'], fixed: true, help: 'how it goes to another scene: at once, through each other, or with an edge that runs over the canvas. In a montage a cut can have its own: click it in the row of scenes above the timeline' },
      duration: { show: { transition: ['fade', 'wipe'] }, v: 0.6, min: 0, max: 10, help: 'seconds from one scene to the other. Both are worked out for that time. Another number on "pick" waits until it is over' },
      angle: { show: { transition: ['wipe'] }, v: 0, min: -180, max: 180, help: 'where a wipe goes, in degrees: 0 is to the right, 90 down' },
      soft: { show: { transition: ['fade', 'wipe'] }, v: 0.1, min: 0, max: 1, help: 'how soft the edge of a wipe or of a "pattern" is' },
      names: { v: '', text: true, asset: true, help: 'names for the scenes, with commas in between (menu, map, film): the timeline shows them' },
      ...Object.fromEntries(Array.from({ length: SCENE_SLOTS }, (_, i) => ['back' + i, { tab: 'Coming back', label: 'scene ' + i, needs: 'scene' + i, fixed: true, v: 'start again', choice: ['start again', 'go on'], help: `what scene ${i} does when it comes back into view: its simulations start again, or go on where they were` }])),
      // Filled in by the runtime: which of the two pictures is the new one, how far the transition is, the scene in
      // view, and the time each scene came into view.
      flip: { v: 0, hidden: true }, mix: { v: 1, hidden: true }, now: { v: 0, hidden: true },
      // With a transition of its own on a key of "pick" (scenes.js fills in "cuts"): which one runs now, and its angle.
      cuts: { v: 'same', choice: ['same', 'each'], hidden: true, fixed: true },
      way: { v: 0, hidden: true, when: { cuts: ['each'] } }, turn: { v: 0, hidden: true, when: { cuts: ['each'] } },
      // With a Blend Space on "pick" (scenes.js fills in "by"): every scene with a weight is in view, at most three, each
      // in a picture of its own, and the picture is their sum with these weights (one per picture).
      by: { v: 'pick', choice: ['pick', 'weights'], hidden: true, fixed: true },
      wa: { v: 1, hidden: true, when: { by: ['weights'] } }, wb: { v: 0, hidden: true, when: { by: ['weights'] } }, wc: { v: 0, hidden: true, when: { by: ['weights'] } },
      ...Object.fromEntries(Array.from({ length: SCENE_SLOTS }, (_, i) => ['in' + i, { v: -1000000, hidden: true }])),
    },
    hold: { prec: 'f16', scale: () => 1, steps: (c) => {
      const used = Array.from({ length: SCENE_SLOTS }, (_, i) => i).filter((i) => c.wired('scene' + i));
      return (used.length ? used : [0]).map((i) => ({ to: '', full: c.choice('by') === 'weights' ? 'three' : true, scene: i, body: (k) => `  return ${k.in('scene' + i)};` }));
    } },
    out: {
      out: (c) => {
        c.read(c.gridB);
        if (c.choice('by') === 'weights') {
          c.read(c.gridC);
          return `  return ${c.grid}At(p) * U.${c.id}_wa + ${c.gridB}At(p) * U.${c.id}_wb + ${c.gridC}At(p) * U.${c.id}_wc;`;
        }
        const each = c.choice('cuts') === 'each', angle = each ? `U.${c.id}_turn` : c.u('angle');
        const way = !each && c.wired('pattern') ? `clamp(${c.in('pattern')}.x, 0.0, 1.0)`
          : `clamp(0.5 - dot(p / U.grid - 0.5, dir) / (abs(dir.x) + abs(dir.y)), 0.0, 1.0)`;
        return `  let second: bool = U.${c.id}_flip > 0.5;
  if (U.${c.id}_mix >= 1.0) {
    if (second) { return ${c.gridB}At(p); }
    return ${c.grid}At(p);
  }
  let a: vec4f = ${c.grid}At(p);
  let b: vec4f = ${c.gridB}At(p);
  let k: f32 = U.${c.id}_mix * U.${c.id}_mix * (3.0 - 2.0 * U.${c.id}_mix);
` + (each ? `  let dir: vec2f = vec2f(cos(radians(${angle})), sin(radians(${angle})));
  let soft: f32 = max(${c.u('soft')}, 0.001);
  var order: f32 = ${way};
` + (c.wired('pattern') ? `  if (U.${c.id}_way > 1.5) { order = clamp(${c.in('pattern')}.x, 0.0, 1.0); }
` : '') + `  // the mattes a cut of a montage can have of its own: an iris from the middle, a dissolve in grains, the light of the new scene
  if (U.${c.id}_way > 2.5 && U.${c.id}_way < 3.5) { order = clamp(1.0 - length((p / U.grid - 0.5) * vec2f(U.grid.x / U.grid.y, 1.0)) * 1.2, 0.0, 1.0); }
  if (U.${c.id}_way > 3.5 && U.${c.id}_way < 4.5) { let g: vec2f = floor(p / 3.0); var q: vec3f = fract(vec3f(g.x, g.y, g.x) * 0.1031); q = q + dot(q, q.yzx + 33.33); order = fract((q.x + q.y) * q.z); }
  if (U.${c.id}_way > 4.5) { var n: vec4f = a; if (second) { n = b; } order = clamp(dot(n.rgb, ${LUMA}), 0.0, 1.0); }
  var w: f32 = k;
  if (U.${c.id}_way > 0.5) { w = clamp((k * (1.0 + soft) - 1.0 + order) / soft, 0.0, 1.0); }
` : c.wired('pattern') || c.choice('transition') === 'wipe' ? (c.wired('pattern') ? '' : `  let dir: vec2f = vec2f(cos(radians(${c.u('angle')})), sin(radians(${c.u('angle')})));
`) + `  let soft: f32 = max(${c.u('soft')}, 0.001);
  let w: f32 = clamp((k * (1.0 + soft) - 1.0 + ${way}) / soft, 0.0, 1.0);
` : '  let w: f32 = k;\n') + `  if (second) { return mix(a, b, w); }
  return mix(b, a, w);`;
      },
      now: (c) => `  return vec4f(U.${c.id}_now);`,
      ...Object.fromEntries(Array.from({ length: SCENE_SLOTS }, (_, i) => ['age' + i, (c) => `  return vec4f(U.time - U.${c.id}_in${i});`])),
    },
    uses: ['a presentation with fades', 'a screen that goes back to its start by itself'],
  },
  // Internal: writes the number on "pick" of a Scenes down at every step, for the runtime to read back (scenes.js).
  scenepick: {
    hidden: true, group: 'Utility', title: 'Scene number', help: 'The number on "pick" of a Scenes, step by step.', in: [], types: { out: 'value' },
    params: { pick: { v: 0, min: 0, max: SCENE_SLOTS - 1, help: 'the number of the scene' } },
    state: { prec: 'f32', size: [SCENE_LOG, 1],
      step: (c) => `  if (abs(f32(c.x) - (U.frame - floor(U.frame / ${SCENE_LOG}.0) * ${SCENE_LOG}.0)) < 0.5) { return vec4f(${c.u('pick')}, U.frame + 1.0, 0.0, 0.0); }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Internal: where on its plane a Blend Space that mixes the scenes of a Scenes is, written down at every step for
  // the runtime to read back (scenes.js): x, the step + 1, y.
  spacelog: {
    hidden: true, group: 'Utility', title: 'Blend Space place', help: 'Where a Blend Space is, step by step.', in: [{ name: 'pos', type: 'vector' }], types: { out: 'value' },
    params: { x: { v: 0.5, min: 0, max: 1 }, y: { v: 0.5, min: 0, max: 1 } },
    state: { prec: 'f32', size: [SCENE_LOG, 1],
      step: (c) => `  if (abs(f32(c.x) - (U.frame - floor(U.frame / ${SCENE_LOG}.0) * ${SCENE_LOG}.0)) < 0.5) {
    let q: vec2f = ${c.wired('pos') ? `${c.in('pos', 'U.grid * 0.5')}.xy` : `vec2f(${c.u('x')}, ${c.u('y')})`};
    return vec4f(q.x, U.frame + 1.0, q.y, 0.0);
  }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // States with cues between them (director.js): which state it is in is kept by the runtime, worked out at every
  // fixed step in plain code. It fills the hidden numbers, as for a Page In; what comes out are numbers.
  director: {
    moves: true, memory: true, // (which state it is in: kept by the runtime, step after step)
    group: 'Utility', title: 'Director', also: ['States', 'Cues', 'Flow', 'Navigation', 'Router', 'Menu logic', 'Story', 'Pages', 'Screens', 'Logic'],
    help: 'Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as "home > smoke on a if b = 0": from home to smoke when a click comes in on a, while b is 0. ' +
      'Wire its "state" into the "pick" of a Scenes and the Scenes shows the scene of that state, with a fade or a wipe that a cue may give ("with wipe 0.8"). "age" is the seconds in this state, "on0" to "on7" are 1 while it is in that state. ' +
      'What makes a cue go: "on a" (a click: an age that starts again, as the "click" of a Button), "when a > 0.5" (the moment that becomes true), "after 3" (seconds in the state) and "at end" (the comp in view has played its length). "any > home ..." goes from every state. ' +
      'The comps of the states one cue away are built in advance, so a click does not wait for them. ' +
      'It is the "decide" of scene logic (feel > decide > move > state): wire its "state" into the "state" of a node with states and that node goes to the state with the same name (by number when no name is the same), on its spring; every node wired so is a follower, and "Save state" in the States view keeps a state on all of them.',
    in: CUE_INPUTS.map((k) => ({ name: k, type: 'value', help: `a number the cues call "${k}": a click, a "chosen", a Page In, a slider` })),
    grow: { names: CUE_INPUTS, min: 2 },
    perState: 'on', // (the studio shows as many of these outputs as there are states)
    types: { state: 'value', age: 'value', ...Object.fromEntries(Array.from({ length: MOST_STATES }, (_, i) => ['on' + i, 'value'])) },
    params: {
      states: { v: 'home, one, two', text: true, asset: true, help: 'the names of the states, with commas in between; the first is state 0. At most ' + MOST_STATES },
      cues: { v: 'home > one on a\none > home on b\ntwo > home after 5', text: true, lines: true, asset: true, help: 'one cue a line: "from > to" and what makes it go: "on a", "when a > 0.5", "after 3" or "at end", then perhaps "if b = 1" and "with fade 0.6" (or cut, or wipe with seconds and an angle). "any" as from is every state. # starts a note' },
      start: { v: 0, min: 0, max: MOST_STATES - 1, step: 1, fixed: true, wire: false, port: false, help: 'the state it is in at the start; the first is 0' },
      ahead: { v: 'next', choice: ['next', 'asked'], fixed: true, wire: false, port: false, help: '"next" builds the comps of the states one cue away before the first picture, so a cue never waits for them. "asked" builds only the state it starts in, and the others when a cue goes there (the first picture comes sooner; a cue to a heavy comp then waits for it). For a page with many heavy states' },
      // Filled in by the runtime: the state it is in, and the time it came there.
      now: { v: 0, hidden: true }, at: { v: 0, hidden: true },
    },
    out: {
      state: (c) => `  return vec4f(U.${c.id}_now);`,
      age: (c) => `  return vec4f(U.time - U.${c.id}_at);`,
      ...Object.fromEntries(Array.from({ length: MOST_STATES }, (_, i) => ['on' + i, (c) => `  return vec4f(select(0.0, 1.0, abs(U.${c.id}_now - ${i}.0) < 0.5));`])),
    },
    uses: ['a menu that goes to a page and back with the back button', 'a kiosk that goes back to its start after a minute without a touch'],
  },
  blendspace: {
    group: 'Utility', title: 'Blend Space', also: ['Blend', 'Mix states', 'Joystick', 'Plane', 'Weights', 'Morph', 'Worlds', 'Pad', 'XY'],
    help: 'States as points on a plane, and where "pos" is, a weight for each: together always 1. The plane is cut into triangles between the points, so at most three have a weight at once and a point far away does not count. ' +
      'Wire its "state" into the "state" of a node with states, and that node mixes its states with these weights: the state with the name of a point takes its weight (or, when no name is the same, the state with its number). ' +
      '"w0" to "w7" are the weights themselves, for any slider. A point in the middle of four (the neutral centre) has the weight alone there, and hands over to the two of a side on the way out. ' +
      'In the studio the plane on top of the panel is where you work: drag the points, keep a look on one, and drag the stick to mix. With "method" on reach every point has a circle of its own, with nearest the closest one wins, and a Scenes then goes to it with its own transition. ' +
      '"numbers" gives the points values of your own, which come out mixed as "n0" to "n3".',
    in: [{ name: 'pos', type: 'vector', help: 'where on the plane, 0 to 1 (y downwards: the "pos" of a Pointer). It replaces x and y' }],
    types: SPACE_TYPES, panel: 'plane', fresh: { places: 'live' }, tabs: { Move: true, 'As text': false },
    params: SPACE_PARAMS,
    out: {
      // As a number: the point with the most weight. Into the "state" of a node with states: the weights (states.js).
      state: (c) => `  let a: vec4f = ${blendFn(c, 0)}(p);\n  let b: vec4f = ${blendFn(c, 1)}(p);\n  var i: f32 = 0.0;\n  var m: f32 = a.x;\n` +
        [...'yzw'].map((k, j) => `  if (a.${k} > m) { m = a.${k}; i = ${j + 1}.0; }\n`).join('') + [...'xyzw'].map((k, j) => `  if (b.${k} > m) { m = b.${k}; i = ${j + 4}.0; }\n`).join('') + '  return vec4f(i);',
      ...Object.fromEntries(Array.from({ length: MOST_POINTS }, (_, i) => ['w' + i, (c) => `  return vec4f(${blendFn(c, i >> 2)}(p).${'xyzw'[i & 3]});`])),
      ...Object.fromEntries(Array.from({ length: MOST_NUMBERS }, (_, j) => ['n' + j, () => '  return vec4f(0.0);'])), // (only with live places)
    },
  },
  // Internal: a Blend Space with places that are numbers (resolveSpaces in blendspace.js). Its weights are worked out once, in two cells.
  blendlive: {
    hidden: true, group: 'Utility', title: 'Blend Space', help: 'A Blend Space whose points can be moved while it runs.', in: [{ name: 'pos', type: 'vector' }, { name: 'phase', type: 'value' }],
    types: { ...SPACE_TYPES, place: 'vector', cells: 'vector', px: 'value', py: 'value', far: 'value' },
    params: { ...SPACE_PARAMS, clock: { v: 'off', choice: ['off', 'on'] }, ...PLACE_PARAMS },
    hold: { prec: 'f32', scale: () => 1, steps: [{ to: '', size: [2, 1], body: liveKernel }] },
    out: {
      state: (c) => `  let a: vec4f = ${c.grid}Raw(vec2i(0, 0));\n  let b: vec4f = ${c.grid}Raw(vec2i(1, 0));\n` + heaviest,
      ...Object.fromEntries(Array.from({ length: MOST_POINTS }, (_, i) => ['w' + i, (c) => `  return vec4f(${c.grid}Raw(vec2i(${i >> 2}, 0)).${'xyzw'[i & 3]});`])),
      ...Object.fromEntries(Array.from({ length: MOST_NUMBERS }, (_, j) => ['n' + j, (c) => {
        const n = pointsOf(c.choice('points')).length;
        if (j >= readNumbers(c.choice('numbers'), 1).length) return '  return vec4f(0.0);';
        return `  let a: vec4f = ${c.grid}Raw(vec2i(0, 0));\n  let b: vec4f = ${c.grid}Raw(vec2i(1, 0));\n  return vec4f(${Array.from({ length: n }, (_, i) => `${'ab'[i >> 2]}.${'xyzw'[i & 3]} * ${c.u(`n${j}v${i}`)}`).join(' + ') || '0.0'});`; }])),
      px: (c) => `  return vec4f(${placeOf(c)}.x);`,
      py: (c) => `  return vec4f(${placeOf(c)}.y);`,
      far: (c) => (c.wired('phase') ? `  return vec4f(${c.in('phase', 'U.grid * 0.5')}.x);` : '  return vec4f(0.0);'),
      cells: (c) => `  return ${c.grid}Raw(vec2i(p));`,
      place: (c) => `  return vec4f(${placeOf(c)}, ${c.u('speed')}, ${c.u('push')});`,
    },
  },
  // Internal: how far along the points of a Blend Space are on the paths they wander. It adds up, so another speed never makes them jump.
  blendclock: {
    hidden: true, group: 'Utility', title: 'Blend Space clock', help: 'How far along the points of a Blend Space are.', in: [{ name: 'place', type: 'vector' }], types: { out: 'value' }, params: {},
    // x: how far along, y and z: where "pos" was, w: how fast it moves (it dies away in a third of a second), below 0 before it has started
    state: { prec: 'f32', size: [1, 1],
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let q: vec4f = ${c.in('place', 'U.grid * 0.5')};
  if (s.w < 0.5) { return vec4f(0.0, q.xy, 1.0); }
  let fast: f32 = max(min(length(q.xy - s.yz) / max(U.dt, 1e-5), 4.0), (s.w - 1.0) * exp(-3.0 * U.dt));
  return vec4f(s.x + U.dt * (max(q.z, 0.0) * 2.4 + max(q.w, 0.0) * fast * 7.0), q.xy, 1.0 + fast);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Internal: the weights of a Blend Space with live places at every step, for the runtime to read back: a row with the step + 1, and two rows of four weights.
  spaceweights: {
    hidden: true, group: 'Utility', title: 'Blend Space weights', help: 'The weights of a Blend Space, step by step.', in: [{ name: 'cells', type: 'vector' }], types: { out: 'value' }, params: {},
    state: { prec: 'f32', size: [SCENE_LOG, 3],
      step: (c) => `  if (abs(f32(c.x) - (U.frame - floor(U.frame / ${SCENE_LOG}.0) * ${SCENE_LOG}.0)) < 0.5) {
    if (c.y == 0) { return vec4f(0.0, U.frame + 1.0, 0.0, 0.0); }
    return ${c.in('cells', 'vec2f(f32(c.y) - 0.5, 0.5)')};
  }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Rows, columns and grids of blocks (layout.js). It makes no picture and has no wires: the nodes that stand in a block
  // name it. The runtime works the blocks out and fills the hidden numbers of those nodes.
  layout: {
    group: 'Utility', title: 'Layout', also: ['Rows', 'Columns', 'Grid', 'Stack', 'Responsive', 'Blocks', 'Masks', 'Frame', 'Flex', 'Areas', 'Many times', 'Copies', 'Breakpoints', 'Mobile layout', 'Columns on a phone'], gizmo: { kind: 'layout' }, tabs: { Motion: false, Tall: false, 'As text': false },
    style: { gap: 'gap', pad: 'edge', inset: 'edge' }, // a new one follows the style of the project
    help: 'Divides the canvas into masks with a name: rows, columns or a grid, all dragged on the canvas itself. Pull a border, click a mask for what can be done with it, or drag it to the side of another one. A Text, Shape, Image, Film In, Camera In or Comp stands in a mask ("in"): drag it there from its node or from the list in this panel. Every place and size of that node is then a part of the mask, so everything that depends on the shape of the screen is in this one node. ' +
      'A mask can be smaller than its place, and a detail lies over the others, held to a corner of a mask or of the canvas at a fixed distance: a logo, a link, a small animation. ' +
      'A name that is there more than once is repeated: what stands in "card" shows in every card, and in the panel of that node each copy can get values of its own. ' +
      'The masks can move (Motion): they push each other aside, or flow through the picture, and always share the space between them. The output "field" is what pushes them, as a picture: light where they grow. So particles, light, letters and colours can answer to it too. ' +
      'A second arrangement for a tall screen says only what is different there: choose a tall format and drag. The masks glide from one to the other. A third one for a tablet lies between them ("tablet"): choose a 4:3 format and drag. ' +
      'The masks are material as well: the output "mask" is 1 inside them (what smoke goes around, where particles may fall), "points" is a point in the middle of each, as large as fits, with its "width" and "height" in pixels beside it, and "x", "y", "width" and "height" fit the sliders of a Shape or a Light. "about" says which mask they are of. ' +
      'It is all kept as text, one mask a line, for exact numbers and for copying.',
    types: { mask: { type: 'mono', label: 'mask' }, points: 'points', x: 'value', y: 'value', width: 'value', height: 'value', field: 'mono' },
    params: {
      rows: { tab: 'As text', v: 'row\n  column 1\n    title 2\n    menu 1\n  picture 2', text: true, lines: true, asset: true, help: 'the masks, one a line: "row", "column" or "grid 3" holds what stands further in below it; a mask is a name and a size: a part (2), 40%, 300px, or "hug", as large as the Text in it, and perhaps "min 80" or "max 400" in pixels. "at 60% right bottom" makes it smaller than its place. "detail logo 120px 60px in picture right bottom" lies over the others, in a corner. The same name again repeats that mask. # starts a note' },
      gap: { v: 2, min: 0, max: 20, soft: [0, 10], wire: false, help: 'the space between two masks, in % of the shorter side of the canvas' },
      pad: { v: 3, min: 0, max: 40, soft: [0, 15], wire: false, help: 'the space around all masks, in % of the shorter side of the canvas' },
      inset: { v: 3, min: 0, max: 40, soft: [0, 15], wire: false, onLine: 'detail', help: 'how far a detail stays from its corner, in % of the shorter side of the canvas. One that you drag somewhere else keeps its own distance, in pixels' },
      block: { label: 'about', v: '', text: true, fixed: true, wire: false, blocks: 'all masks', help: 'which mask the outputs are about: also the button Output of a mask on the canvas. "all masks": the mask and the points are of every one, and x, y, width and height of the first' },
      tall: { tab: 'As text', v: '', text: true, lines: true, asset: true, help: 'the arrangement for a tall screen: only what is different. "menu 0.6" gives a mask another size. "column" alone turns the whole. "column" with masks in it is a new division; a mask without a size keeps its own, and one you do not name comes last. Empty: one arrangement for every screen' },
      tablet: { tab: 'As text', v: '', text: true, lines: true, asset: true, late: true, help: 'a third arrangement, for a tablet: between the first one and the tall one, in the same words as "tall" (only what is different from the first). A screen that is not tall but less wide than "tablet ratio" has it; the masks go by way of it from wide to tall. Empty: no tablet arrangement' },
      choose: { tab: 'Tall', v: BY_SHAPE, choice: [BY_SHAPE, BY_SLIDER], fixed: true, help: '"by shape": the tall arrangement comes by itself on a tall screen. "by slider": the slider "arrange" says it, so a click, keys or a Director can' },
      ratio: { tab: 'Tall', when: { choose: [BY_SHAPE] }, v: 1, min: 0.2, max: 4, wire: false, help: 'the width of the screen divided by its height: below this the tall arrangement counts. 1 is a square' },
      narrow: { tab: 'Tall', when: { choose: [BY_SHAPE] }, v: 0, min: 0, max: 4000, soft: [0, 1200], wire: false, help: 'a screen of fewer pixels wide than this has the tall arrangement as well, whatever its shape. 0 is off' },
      tabletratio: { tab: 'Tall', label: 'tablet ratio', when: { choose: [BY_SHAPE] }, late: true, v: 1.6, min: 0.2, max: 4, wire: false, help: 'with a tablet arrangement: a screen that is not tall, but whose width divided by its height is below this, has the tablet one. 1.33 is 4:3, 1.78 is 16:9' },
      tabletnarrow: { tab: 'Tall', label: 'tablet width', when: { choose: [BY_SHAPE] }, late: true, v: 0, min: 0, max: 4000, soft: [0, 1600], wire: false, help: 'with a tablet arrangement: a screen of fewer pixels wide than this has it as well, when it is not tall. 0 is off' },
      arrange: { tab: 'Tall', when: { choose: [BY_SLIDER] }, port: true, v: 0, min: 0, max: 1, help: '0 is the first arrangement, 1 the tall one, and between them the masks are on their way; with a tablet arrangement that one is 0.5. A wire switches it in the middle: a Toggle, or the "state" of a Director' },
      glide: { tab: 'Tall', v: 0.6, min: 0, max: 10, soft: [0, 3], wire: false, help: 'the seconds the masks take from one arrangement to the other. Keys on "arrange" set their own pace' },
      flow: { tab: 'Motion', wakes: true, v: 0, min: -10000, max: 10000, soft: [0, 10], help: 'how many masks have gone by: the ones that repeat go round, one out while the next comes in, and it comes back as another one (Vary gives it other values). A grid goes by its rows. For keys, a wire or a Drive' },
      speed: { tab: 'Motion', wakes: true, v: 0, min: -10, max: 10, soft: [-1, 1], wire: false, help: 'the same by itself: how many go by in a second. Below 0 the other way' },
      push: { tab: 'Motion', wakes: true, v: 0, min: 0, max: 20, soft: [0, 5], help: 'the masks at the point below grow, and the others make room: how much larger they get' },
      pushx: { tab: 'Motion', label: 'push x', wakes: true, v: 50, min: -100, max: 200, soft: [0, 100], help: 'where it pushes, in % of the width. The "x" of a Pointer follows the mouse' },
      pushy: { tab: 'Motion', label: 'push y', wakes: true, v: 50, min: -100, max: 200, soft: [0, 100], help: 'where it pushes, in % of the height' },
      reach: { tab: 'Motion', wakes: true, v: 30, min: 1, max: 300, soft: [5, 100], help: 'how far the push reaches, in % of the shorter side of the canvas' },
      uneven: { tab: 'Motion', wakes: true, v: 0, min: 0, max: 1, help: 'how different the masks are in size, by chance. One that comes in while they flow has a size of its own' },
      swell: { tab: 'Motion', wakes: true, v: 0, min: 0, max: 1, help: 'waves that go over the masks by themselves: they grow and give way in turn' },
      pace: { tab: 'Motion', wakes: true, v: 0.1, min: 0, max: 2, soft: [0, 0.5], wire: false, help: 'how fast those waves go, in rounds a second' },
      seed: { tab: 'Motion', wakes: true, v: 1, min: 0, max: 99, step: 1, wire: false, help: 'another seed, other sizes for "uneven"' },
      ...FIELD_PARAMS,
      ...BLOCK_PARAMS, // where the blocks are, filled in by the runtime
    },
    count: blockPoints,
    names: () => [{ name: 'width', slot: 'a' }, { name: 'height', slot: 'b' }],
    out: LAYOUT_OUT,
    uses: ['a title, a menu and a picture that fill a wide and a square screen', 'a wall of nine films in a grid'],
  },
  // Internal: an input of a Director that only the video card knows, written down at every step for the runtime to read back (director.js).
  cuelog: {
    hidden: true, group: 'Utility', title: 'Cue input', help: 'A number a Director reads, step by step.', in: [{ name: 'source', type: 'value' }], types: { out: 'value' },
    params: {},
    state: { prec: 'f32', size: [SCENE_LOG, 1],
      step: (c) => `  if (abs(f32(c.x) - (U.frame - floor(U.frame / ${SCENE_LOG}.0) * ${SCENE_LOG}.0)) < 0.5) { return vec4f(${c.in('source', 'U.grid * 0.5')}.x, U.frame + 1.0, 0.0, 0.0); }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Internal: what came in at every step of the last ten seconds, for a wire with a delay whose number nobody knows
  // ahead (delay.js). Row 0 is a ring with a cell per step, each holding what came in at that step. Row 1, cell 0 is
  // the node as a whole (x: the cell that was written last, z: 1 once it has started). At its first step every cell
  // takes what comes in, so before anything is that old the wire gives its first number.
  delayline: {
    hidden: true, group: 'Utility', title: 'Delay line', help: 'What came in, so many steps ago: the delay of a wire that comes from a click, the pointer, sound or a node that remembers.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: { steps: { v: 0, min: 0, max: LINE - 1, step: 1, help: 'how many steps of 1/60 s ago' } },
    state: { prec: 'f32', size: [LINE, 2],
      step: (c) => `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  let v: vec4f = ${c.in('source', 'U.grid * 0.5')};
  if (g.z < 0.5) {
    if (c.y > 0) { return vec4f(0.0, 0.0, 1.0, 0.0); }
    return v;
  }
  let head: i32 = (i32(g.x + 0.5) + 1) % ${LINE};
  if (c.y > 0) { return vec4f(f32(head), 0.0, 1.0, 0.0); }
  if (c.x == head) { return v; }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  let n: i32 = clamp(i32(${c.u('steps')} + 0.5), 0, ${LINE - 1});
  return ${c.grid}Raw(vec2i((i32(g.x + 0.5) + ${LINE} - n) % ${LINE}, 0));` },
  },
  cache: {
    keeps: true,
    group: 'Utility', title: 'Cache', also: ['Bake', 'Store', 'Volume Cache', 'Voxels', 'Keep', 'Compute once', 'Freeze', 'Speed up', 'Faster'],
    help: 'Keeps the result of everything before it in a grid, so the nodes after it do not work it out again and again. ' +
      'Put it after a long chain that several nodes read, or in front of a node that asks its input many times (Slope, Warp, Distance). Half and quarter are cheaper and softer. ' +
      'It takes a volume as well: that is kept in a box of cells, as sharp as those are, so what reads it often (a Volume Surface, points that collide) does not work it out again and again.',
    in: [{ name: 'source', takes: 'volume', help: 'what to keep' }],
    types: { out: { from: 'source' } },
    params: { grid: { picture: true, v: 'full', choice: ['fine', 'full', 'half', 'quarter'], help: 'the resolution it keeps; "fine" is twice as sharp as the canvas grid (four times the memory)' },
      between: BETWEEN,
      ...Object.fromEntries(Object.entries(VOLUME_NODES.volumecache.params).map(([k, p]) => [k, { ...p, volume: true }])) }, // only for a volume
    hold: {
      prec: 'f32',
      scale: (c) => ({ fine: 0.5, half: 2, quarter: 4 })[c.choice('grid')] || 1,
      steps: [{ to: '', body: (c) => `  return ${c.in('source')};` }],
    },
    out: { out: (c) => readKept(c, { fine: 0.5, half: 2, quarter: 4 }) },
    uses: ['a heavy branch that many nodes read', 'a moving cloud that is worked out once'],
  },
};
