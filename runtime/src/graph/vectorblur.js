// bbops live — motion blur for a picture that is already drawn.
//
// Points smear themselves (streaks "blur" on a Render Points): each one knows where it was. A picture of surfaces
// does not, so it is smeared afterwards, along a second picture that says how fast every place moves:
//
//   Camera Motion   how fast every place of a picture moves because the camera does, from its depth: the place in the
//                   world of every pixel, seen again through the camera of one step ago
//   Vector Blur     smears a picture along such a "flow": the "motion" of a Render Points, an Optical Flow of a film,
//                   or a Camera Motion
//
// A flow is in pixels a second, and where a thing is now less where it was (the "motion" of a Render Points). How far
// the blur reaches is the one shutter of the project (the Output), as for the points.
//
// The blur is a gather (after McGuire, "A reconstruction filter for plausible motion blur", 2012): every place looks
// along the fastest motion near it and takes what passes over it. There is no depth in it, so behind a fast thing the
// background is guessed from what lies beside it.

import { STEP } from './step.js';
import { LENS, NOTHING, VIEW_PARTS } from './shade.js';

const TILE = 16; // cells along the side of a tile, for the fastest motion near a place
const eye = (c) => (x, y) => `${c.grid}Raw(vec2i(${x}, ${y}))`;

export const cameraMotion = {
  moves: true,
  group: 'Field', title: 'Camera Motion', also: ['Motion vectors', 'Velocity pass', 'Camera velocity', 'Motion blur', 'Reprojection'],
  help: 'Says for every place of a picture how fast it moves over the canvas because the camera moves, in pixels a second. It needs the "depth" of that picture ' +
    '(of a Shade, a Volume Surface or a Render Points) and looks through the same camera. A Vector Blur smears the picture along it. ' +
    'It only knows the camera: a thing that moves by itself stands still in it.',
  uses: ['the flow of a flight through a 3D scene, for a Vector Blur behind its Shade', 'smoke that is dragged along when the camera sweeps past'],
  in: [
    { name: 'depth', type: 'mono', help: 'how far every place is from the camera. Nothing wired: everything lies in the canvas' },
    { name: 'camera', type: 'camera', help: 'the Camera the depth was made with. Nothing wired: the one the picture in front of this node was made with' },
  ],
  types: { flow: { type: 'vector', label: 'flow' } },
  params: {
    gain: { v: 1, min: -20, max: 20, soft: [0, 4], help: 'makes the flow stronger. 1 is as fast as the camera moves; below 0 it goes the other way' },
  },
  // Row 0: the camera now (lens and three rows), row 1: the same one step ago. Cell 4: the step it was written in.
  state: {
    prec: 'f32', size: [5, 2],
    step: (c) => `  if (c.y > 0) { return ${c.grid}Raw(vec2i(c.x, 0)); }
${VIEW_PARTS.map((k, i) => `  if (c.x == ${i}) { return ${k === 'lens' ? LENS(c) : (c.wired(k) ? c.in(k, 'U.grid * 0.5') : `vec4f(${[0, 1, 2, 3].map((j) => (j === i - 1 ? '1.0' : '0.0')).join(', ')})`)}; }\n`).join('')}  return vec4f(U.frame, 1.0, 0.0, 0.0);`,
  },
  out: {
    flow: (c) => { const at = eye(c); return `  let tick: vec4f = ${at(4, 0)};
  let tock: vec4f = ${at(4, 1)};
  let gone: f32 = tick.x - tock.x;
  if (tock.y < 0.5 || gone < 0.5 || gone > 1.5) { return vec4f(0.0); }
  let lens: vec4f = ${at(0, 0)};
  let a0: vec4f = ${at(1, 0)};
  let a1: vec4f = ${at(2, 0)};
  let a2: vec4f = ${at(3, 0)};
  let lensB: vec4f = ${at(0, 1)};
  var far: f32 = ${c.wired('depth') ? `${c.in('depth')}.x / U.cell` : 'lens.x'};
  if (far * U.cell >= ${NOTHING} * 0.1) { far = 64.0 * lens.x; }
  far = max(far, 0.01 * lens.x);
  // The place in front of the camera, in the world, and in front of the camera of one step ago.
  let v: vec3f = vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / far, lens.z), 0.0001), lens.x - far);
  let u: vec3f = v - vec3f(a0.w, a1.w, a2.w);
  let w: vec4f = vec4f(a0.xyz * u.x + a1.xyz * u.y + a2.xyz * u.z, 1.0);
  let vb: vec3f = vec3f(dot(${at(1, 1)}, w), dot(${at(2, 1)}, w), dot(${at(3, 1)}, w));
  let then: f32 = lensB.x - vb.z;
  let q: vec2f = U.grid * 0.5 + vb.xy * (lensB.y * mix(1.0, lensB.x / max(then, 0.01 * lensB.x), lensB.z));
  return vec4f((p - q) * (U.cell / ${STEP}) * ${c.u('gain')}, 0.0, 0.0);`; },
  },
};

const TAPS = { 8: 8, 16: 16, 32: 32 };
const taps = (c) => TAPS[c.choice('samples')] || 16;
// How far a place moves while the shutter is open, in cells.
const moved = (c, at = '') => `(${at ? c.in('flow', at) : c.in('flow')}.xy * (${STEP} * max(${c.u('open')} * ${c.u('shutter')}, 0.0) / U.cell))`;

// "stream": from here it walks along the flow, half of the samples one way and half the other, and takes the mean of
// what it passes. Only where the flow points counts; where it says nothing the walk stands still, and it never leaves the canvas.
const stream = (c, n) => `  let here: vec4f = ${c.grid}_sRaw(c);
  let pace: f32 = ${c.u('length')} / ${n}.0;
  var fore: vec2f = p;
  var back: vec2f = p;
  var acc: vec4f = here;
  for (var k: i32 = 0; k < ${n / 2}; k++) {
    let a: vec2f = ${c.grid}_fAt(fore).xy;
    fore = clamp(fore + a / max(length(a), 0.000001) * pace, vec2f(0.5), U.grid - vec2f(0.5));
    let b: vec2f = ${c.grid}_fAt(back).xy;
    back = clamp(back - b / max(length(b), 0.000001) * pace, vec2f(0.5), U.grid - vec2f(0.5));
    acc = acc + ${c.grid}_sAt(fore) + ${c.grid}_sAt(back);
  }
  return acc / ${n + 1}.0;`;

export const vectorBlur = {
  group: 'Filter', title: 'Vector Blur', mask: true, also: ['Motion Blur', 'Directional Blur', 'Velocity Blur', 'Smear', 'BB Vector Blur', 'LIC', 'Line Integral Convolution', 'Stream', 'Brush strokes', 'Painterly'],
  help: 'Smears a picture along a "flow": every place is drawn out over the way it moves while the shutter is open. The flow is the "motion" of a Render Points, ' +
    'the "flow" of an Optical Flow (a film or a camera) or of a Camera Motion (a 3D scene while the camera moves). What stands still stays as it is. ' +
    'How far it reaches is the "shutter" of the Output times the one here. Points can smear themselves: streaks "blur" on a Render Points is sharper. ' +
    'With "path" on "stream" it is no motion blur but a brush: every place is smeared along the way the flow runs, round its bends, over "length". Then only the direction of the flow counts: an Edge Flow of a photo gives strokes along its lines.',
  uses: ['motion blur on a 3D scene while the camera turns', 'a film whose fast parts are drawn out further', 'brush strokes along the lines of a photo', 'a flow made visible: grain smeared along it'],
  in: [
    { name: 'source', type: 'color', help: 'the picture to smear' },
    { name: 'flow', type: 'vector', help: 'how fast every place moves, in pixels a second' },
  ],
  types: { out: { from: 'source' } },
  params: {
    shutter: { v: 1, min: 0, max: 16, soft: [0, 4], late: true, help: 'times the shutter of the Output: 1 is what a camera would give, more draws it out further' },
    most: { v: 96, min: 1, max: 400, px: true, help: 'the longest smear, in pixels' },
    samples: { v: '16', choice: Object.keys(TAPS), help: 'how many places along the way it reads: more is smoother on a long smear and asks more of the video card' },
    path: { v: 'straight', choice: ['straight', 'stream'], help: '"straight" smears every place along a straight line, as far as it moves while the shutter is open: motion blur. "stream" follows the flow round its bends, to both sides, over "length", whatever its speed: brush strokes, and a way to see a flow' },
    length: { show: { path: ['stream'] }, when: { path: ['stream'] }, port: true, late: true, v: 60, min: 1, max: 600, soft: [5, 200], px: true, help: 'for "stream": how long a stroke is, in pixels' },
    open: { hidden: true, shutter: true, late: true, port: false, v: 0.5 }, // how many steps the shutter is open: filled in by the runtime
  },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: [
      // (the picture and the result are as large as the image, so what moves slowly stays as sharp as it was)
      { to: 's', full: 'one', body: (c) => `  return ${c.in('source')};` },
      { to: 'f', full: 'one', body: (c) => (c.choice('path') === 'stream' ? `  return vec4f(${c.in('flow')}.xy, 0.0, 0.0);` : `  let d: vec2f = ${moved(c)};
  let l: f32 = length(d);
  return vec4f(d * (min(l, min(${c.u('most')}, ${2 * TILE}.0 * ${c.scale})) / max(l, 0.0001)), 0.0, 0.0);`) },
      // The fastest motion inside a tile, and then that of the tiles around it: what may pass over a place.
      { to: 'n', scale: TILE, body: (c) => { c.read(`${c.grid}_f`); return `  var best: vec2f = vec2f(0.0);
  for (var j: i32 = 0; j < ${TILE}; j++) {
    for (var i: i32 = 0; i < ${TILE}; i++) {
      let d: vec2f = ${c.grid}_fAt(p + (vec2f(f32(i), f32(j)) + 0.5 - ${TILE / 2}.0) * ${c.scale}).xy;
      if (dot(d, d) > dot(best, best)) { best = d; }
    }
  }
  return vec4f(best, 0.0, 0.0);`; } },
      { to: 'm', scale: TILE, body: (c) => { c.read(`${c.grid}_n`); return `  var best: vec2f = vec2f(0.0);
  for (var j: i32 = -2; j <= 2; j++) {
    for (var i: i32 = -2; i <= 2; i++) {
      let d: vec2f = ${c.grid}_nAt(p + vec2f(f32(i), f32(j)) * ${TILE}.0 * ${c.scale}).xy;
      if (dot(d, d) > dot(best, best)) { best = d; }
    }
  }
  return vec4f(best, 0.0, 0.0);`; } },
      { to: '', full: 'one', body: (c) => { ['s', 'f', 'm'].forEach((g) => c.read(`${c.grid}_${g}`)); const n = taps(c); if (c.choice('path') === 'stream') return stream(c, n); return `  let here: vec4f = ${c.grid}_sRaw(c);
  let way: vec2f = ${c.grid}_mAt(p).xy;
  let far: f32 = length(way);
  if (far * U.cell < 0.5) { return here; }
  let own: f32 = length(${c.grid}_fAt(p).xy);
  let shake: f32 = fract(sin(dot(vec2f(c), vec2f(12.9898, 78.233))) * 43758.5453);
  var acc: vec4f = vec4f(0.0);
  var hit: f32 = 0.0;
  for (var k: i32 = 0; k < ${n}; k++) {
    // What is at "at" now was here a part of the shutter ago, if it (or what is here) moves that far.
    let t: f32 = (f32(k) + shake) / ${n}.0;
    let at: vec2f = p + way * t;
    let reach: f32 = max(length(${c.grid}_fAt(at).xy), own);
    let w: f32 = clamp((reach - far * t) / ${c.scale} + 1.0, 0.0, 1.0);
    acc = acc + ${c.grid}_sAt(at) * w;
    hit = hit + w;
  }
  return (acc + here * (${n}.0 - hit)) / ${n}.0;`; } },
    ],
  },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};

export const VECTORBLUR_NODES = { cameramotion: cameraMotion, vectorblur: vectorBlur };
