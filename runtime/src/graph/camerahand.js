// bbops live — the hand of a Camera: a visitor who turns it, flies it or walks it, with the mouse, fingers and keys.
//
// A Camera with "hand" set to orbit, fly or walk is looked through as before, but camerarig.js puts this node between it
// and what looks through it. It keeps how far the visitor has moved the camera away from its own numbers (which still
// move: a slider, keys, a Drive or a wire), and gives the numbers that come out of that:
//   orbit  a drag turns the world around the middle as if you hold it, the wheel and two fingers come closer or go
//          further, the arrow keys turn it
//   fly    the camera stands where it is (as with "free") and a drag looks around, as if you move the world; the wheel,
//          two fingers, W A S D and the arrow keys move it along where it looks, Shift is faster
//   walk   as fly, but it stays at its height and looks up and down less far
// It is one memory of three cells, worked out on the graphics card at every fixed step from what came in, so a run that
// gets the same input is the same run:
//   cell 0: the turn and the tilt it added, how much larger or smaller (the logarithm of a zoom), 1 once it has started
//   cell 1: where it moved the camera to (right, up, back, in % of the canvas height); for an orbit with "pan" on: where it
//           moved the point it turns around (x, y down, z)
//   cell 2: where the pointer was (0 to 1), the wheel as it was, the press seen last

import { KEYS } from '../core/input.js';

export const HAND_MODES = ['off', 'orbit', 'fly', 'walk'];
// The numbers of the Camera the hand changes, and those it is steered by.
export const HAND_TAKES = ['turn', 'tilt', 'zoom', 'right', 'up', 'back'];
export const HAND_KNOBS = ['sense', 'pace'];
// The point an orbit turns around, for a hand with "pan" on (in % of the canvas height, as right, up and back).
export const HAND_PAN = ['pivotx', 'pivoty', 'pivotz'];
// With "wheel" on distance an orbit goes nearer for real (its "distance"), so the perspective grows as you come closer;
// with "pan" on a drag with Shift moves the point it turns around sideways.
export const handTakes = (params) => {
  if (params?.hand !== 'orbit') return HAND_TAKES;
  return [...HAND_TAKES, ...(params.wheel === 'distance' ? ['distance'] : []), ...(params.pan === 'on' ? HAND_PAN : [])];
};
// An orbit Camera turns around its pivot (and not around the middle) only with a hand on orbit and "pan" on: older graphs
// and every other Camera keep the sums they had (shade.js row, the older Camera in nodes/points.js).
export const pivoted = (c) => c.choice('mode') !== 'free' && c.choice('hand') === 'orbit' && c.choice('pan') === 'on';
export const PIVOT = (c) => `vec3f(${c.u('pivotx')}, -(${c.u('pivoty')}), ${c.u('pivotz')})`;

const bit = (key) => `f32((u32(U.keysHeld) >> ${KEYS.indexOf(key)}u) & 1u)`;
const held = (...keys) => `min(${keys.map(bit).join(' + ')}, 1.0)`;
const BASE = (k) => ({ v: k === 'zoom' ? 1 : k === 'back' || k === 'distance' ? 200 : 0, help: `the "${k}" of the Camera, as it is without the hand` });
const ALL = [...HAND_TAKES, 'distance', ...HAND_PAN];

export const cameraHand = {
  clicks: false, // (reads a press only to see a drag: clicks.js)
  hidden: true, moves: true, group: 'Points', title: 'Camera hand', help: 'The hand of a Camera: what a visitor does to it (put in by the camera rig).',
  in: [], types: Object.fromEntries(ALL.map((k) => [k, 'value'])),
  params: {
    mode: { v: 'orbit', choice: HAND_MODES.slice(1), fixed: true, help: 'orbit, fly or walk' },
    sense: { v: 1, min: 0, max: 5, help: 'how far a drag turns' },
    pace: { v: 60, min: 0, max: 1000, help: 'how fast it moves' },
    wheel: { v: 'zoom', choice: ['zoom', 'distance'], fixed: true, late: true, help: 'orbit: the wheel changes the zoom, or the distance' },
    pan: { v: 'off', choice: ['off', 'on'], fixed: true, late: true, help: 'orbit: a drag with Shift moves the point it turns around' },
    ...Object.fromEntries(ALL.map((k) => ['b' + k, { ...BASE(k), ...(HAND_PAN.includes(k) ? { late: true, port: true, when: { pan: ['on'] } } : {}) }])), // (the pivot came later, and only with pan)
  },
  state: {
    prec: 'f32', size: () => [3, 1],
    step: (c) => {
      const mode = c.choice('mode'), orbit = mode === 'orbit', walk = mode === 'walk', pan = orbit && c.choice('pan') === 'on';
      return `  let s0: vec4f = ${c.grid}Raw(vec2i(0, 0));
  let s1: vec4f = ${c.grid}Raw(vec2i(1, 0));
  let s2: vec4f = ${c.grid}Raw(vec2i(2, 0));
  let ptr: vec2f = U.pointer * U.cell / U.view;
  if (s0.w < 0.5) {
    if (c.x == 0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
    if (c.x == 1) { return vec4f(0.0); }
    return vec4f(ptr, U.wheel, U.pressAt);
  }
  var turn: f32 = s0.x;
  var tilt: f32 = s0.y;
  var near: f32 = s0.z;
  var moved: vec3f = s1.xyz;
  if (U.dt > 0.0) {
    // a drag: the step since the last one, of the same press
    let by: vec2f = select(vec2f(0.0), ptr - s2.xy, U.pointerDown > 0.5 && U.pressAt == s2.w);
    let k: f32 = 180.0 * ${c.u('sense')};
    let fwd: f32 = ${held('w', 'up')} - ${held('s', 'down')};
    let side: f32 = ${held('d', 'right')} - ${held('a', 'left')};
    let wheel: f32 = U.wheel - s2.z;
${pan ? `    // Shift and a drag: the point it turns around goes along with the pointer, in the plane of the picture (as far as the
    // picture moves at that point: 100 % of the height for a drag over the whole height, at the zoom it has)
    let slide: f32 = ${bit('shift')};
    let ay: f32 = radians(${c.u('bturn')} + turn);
    let ax: f32 = radians(${c.u('btilt')} + tilt);
    let sx: vec3f = vec3f(cos(ay), 0.0, sin(ay));
    let sy: vec3f = vec3f(sin(ay) * sin(ax), cos(ax), -cos(ay) * sin(ax));
    let zoomNow: f32 = max(${c.choice('wheel') === 'distance' ? c.u('bzoom') : `${c.u('bzoom')} * exp(near)`}, 0.001);
    moved = moved - (sx * by.x * (U.grid.x / U.grid.y) + sy * by.y) * (100.0 / zoomNow) * slide;
    let held: vec2f = by * (1.0 - slide);
    turn = turn + held.x * k + side * 60.0 * U.dt;
    tilt = tilt - held.y * k + fwd * 40.0 * U.dt;` : orbit ? `    turn = turn + by.x * k + side * 60.0 * U.dt;
    tilt = tilt - by.y * k + fwd * 40.0 * U.dt;` : ''}${orbit ? `
    tilt = clamp(${c.u('btilt')} + tilt, -89.0, 89.0) - ${c.u('btilt')};
    // nearer or further: larger or smaller as the zoom of the Camera (its perspective stays), at most 20 times either way
    near = clamp(near - wheel, -3.0, 3.0);` : `    turn = turn - by.x * k;
    tilt = tilt + by.y * k;
    tilt = clamp(${c.u('btilt')} + tilt, ${walk ? '-60.0, 60.0' : '-89.0, 89.0'}) - ${c.u('btilt')};
    let ay: f32 = radians(${c.u('bturn')} + turn);
    let ax: f32 = radians(${c.u('btilt')} + tilt);
    let ahead: vec3f = ${walk ? 'vec3f(sin(ay), 0.0, -cos(ay))' : 'vec3f(sin(ay) * cos(ax), sin(ax), -cos(ay) * cos(ax))'};
    let aside: vec3f = vec3f(cos(ay), 0.0, sin(ay));
    let v: f32 = max(${c.u('pace')}, 0.0) * select(1.0, 3.0, ${bit('shift')} > 0.5);
    moved = moved + ahead * (fwd * v * U.dt - wheel * v) + aside * side * v * U.dt;`}
  }
  if (c.x == 0) { return vec4f(turn, tilt, near, 1.0); }
  if (c.x == 1) { return vec4f(moved, 0.0); }
  return vec4f(ptr, U.wheel, U.pressAt);`;
    },
  },
  out: {
    turn: (c) => `  return vec4f(${c.u('bturn')} + ${c.grid}Raw(vec2i(0, 0)).x);`,
    tilt: (c) => `  return vec4f(${c.u('btilt')} + ${c.grid}Raw(vec2i(0, 0)).y);`,
    zoom: (c) => (c.choice('wheel') === 'distance' ? `  return vec4f(${c.u('bzoom')});` : `  return vec4f(${c.u('bzoom')} * exp(${c.grid}Raw(vec2i(0, 0)).z));`),
    // nearer for real: the distance, as far as a Camera lets it (20 to 2000 % of the height)
    distance: (c) => `  return vec4f(clamp(${c.u('bdistance')} * exp(-${c.grid}Raw(vec2i(0, 0)).z), 20.0, 2000.0));`,
    right: (c) => `  return vec4f(${c.u('bright')} + ${c.grid}Raw(vec2i(1, 0)).x);`,
    up: (c) => `  return vec4f(${c.u('bup')} + ${c.grid}Raw(vec2i(1, 0)).y);`,
    back: (c) => `  return vec4f(${c.u('bback')} + ${c.grid}Raw(vec2i(1, 0)).z);`,
    // where the orbit turns around: what the Shift drags moved it, in the numbers of a Camera (up is minus y)
    // (without pan the pivot sliders are not there: a probe of the studio or of read, which builds every output, reads 0)
    pivotx: (c) => (c.choice('pan') === 'on' ? `  return vec4f(${c.u('bpivotx')} + ${c.grid}Raw(vec2i(1, 0)).x);` : '  return vec4f(0.0);'),
    pivoty: (c) => (c.choice('pan') === 'on' ? `  return vec4f(${c.u('bpivoty')} - ${c.grid}Raw(vec2i(1, 0)).y);` : '  return vec4f(0.0);'),
    pivotz: (c) => (c.choice('pan') === 'on' ? `  return vec4f(${c.u('bpivotz')} + ${c.grid}Raw(vec2i(1, 0)).z);` : '  return vec4f(0.0);'),
  },
};

// The parameters a Camera gets for it ("hand" and what steers it). Old graphs have no hand: these numbers are not there.
const ON = { when: { hand: HAND_MODES.slice(1) }, tab: 'Hand' };
export const HAND_PARAMS = {
  hand: { v: 'off', choice: HAND_MODES, late: true, tab: 'Hand', help: 'what a visitor can do with the camera, with the mouse, fingers and keys. "orbit": a drag turns the world around the middle, the wheel and two fingers come nearer. "fly": a drag looks around, the wheel, two fingers, W A S D and the arrow keys move along where it looks (Shift is faster); it sets "mode" to free. "walk": as fly, at the height it stands. The camera\'s own numbers are where it starts' },
  sense: { ...ON, v: 1, min: 0, max: 5, soft: [0, 3], help: 'for a hand: how far a drag turns; 1 turns half around for a drag over the whole canvas' },
  pace: { ...ON, v: 60, min: 0, max: 1000, soft: [0, 300], help: 'for fly and walk: how fast it moves, in % of the canvas height per second (the wheel: per screen it scrolls)' },
  wheel: { v: 'zoom', choice: ['zoom', 'distance'], late: true, when: { hand: ['orbit'] }, tab: 'Hand', help: 'for orbit: what the wheel and two fingers change. "zoom" makes the picture larger, the perspective stays; "distance" brings the camera nearer, so what is near grows faster than what is far, as when you walk up to it' },
  pan: { v: 'off', choice: ['off', 'on'], late: true, when: { hand: ['orbit'] }, tab: 'Hand', help: 'for orbit: "on" lets a drag with Shift move the camera sideways with the picture; it then turns around that place instead of the middle (its pivot)' },
  pivotx: { v: 0, min: -1000, max: 1000, late: true, port: true, when: { pan: ['on'] }, tab: 'Hand', help: 'for orbit with pan: the point it turns around, to the right of the middle, in % of the canvas height (where a visitor starts)' },
  pivoty: { v: 0, min: -1000, max: 1000, late: true, port: true, when: { pan: ['on'] }, tab: 'Hand', help: 'for orbit with pan: the point it turns around, above the middle' },
  pivotz: { v: 0, min: -1000, max: 1000, late: true, port: true, when: { pan: ['on'] }, tab: 'Hand', help: 'for orbit with pan: the point it turns around, towards you from the canvas' },
};
