// bbops live — Controls: the keys, the arrows and a touch stick steer one thing, with speed, grip, friction and a jump.
//
// What a game needs first: something you steer. Spline has it as a ready block ("game controls"); here it is one small
// node with memory, as a Follow is: a little grid in which every cell works out the same two cells, step after step on
// the fixed step, so a session plays back to the step.
//
//   even columns: x, y (in % of the canvas, as the x and y of a Shape), vx, vy (in % a second)
//   odd columns:  1 once it has started, the jump key a step ago, the time of the last jump, the jump input a step ago
//
// "as: side" is a platform game: left and right steer, gravity pulls down to "floor", and the jump key, a drag up on a
// touch screen or an event into "jump" jumps, only from the floor. "as: top" is seen from above: four ways, no gravity.
// What it steers is anything with an x and a y: wire "x" and "y" into a Shape, a Camera, a Transform, the "place" of a
// Button (a trigger area), or "pos" into what takes a place from 0 to 1, as the "pos" of a Pointer.

import { MEMO, NO_EVENT, UNREACHED, PRESSED } from './nodekit.js';
import { KEYS } from '../core/input.js';

const bit = (name) => `f32((u32(U.keysHeld) >> ${KEYS.indexOf(name)}u) & 1u)`;
const KEYSETS = {
  'arrows and wasd': { l: ['left', 'a'], r: ['right', 'd'], u: ['up', 'w'], d: ['down', 's'], j: ['up', 'w', 'space'] },
  arrows: { l: ['left'], r: ['right'], u: ['up'], d: ['down'], j: ['up', 'space'] },
  wasd: { l: ['a'], r: ['d'], u: ['w'], d: ['s'], j: ['w', 'space'] },
  // Two players on one keyboard (and two game pads, core/input.js): each jumps with its own up key, not with space.
  'player 1 (wasd)': { l: ['a'], r: ['d'], u: ['w'], d: ['s'], j: ['w'] },
  'player 2 (arrows)': { l: ['left'], r: ['right'], u: ['up'], d: ['down'], j: ['up'] },
};
const any = (list) => list.map(bit).reduce((a, b) => `max(${a}, ${b})`);

function step(c) {
  const k = KEYSETS[c.choice('keys')] || KEYSETS['arrows and wasd'], side = c.choice('as') !== 'top';
  const stick = c.choice('touch') === 'stick';
  return `  let s: vec4f = ${c.grid}Raw(vec2i(0, 0));
  let a: vec4f = ${c.grid}Raw(vec2i(1, 0));
  let even: bool = (c.x & 1) == 0;
  if (a.x < 0.5) {
    let born: vec4f = vec4f(${c.u('startx')}, ${c.u('starty')}, 0.0, 0.0);
    return select(vec4f(1.0, 0.0, -${UNREACHED}, ${c.in('jump', 'U.grid * 0.5')}.x), born, even);
  }
  let dt: f32 = U.dt;
  var ix: f32 = ${any(k.r)} - ${any(k.l)};
  var iy: f32 = ${any(k.d)} - ${any(k.u)};
  var up: bool = ${any(k.j)} > 0.5;
` + (stick ? `  // A touch stick: a press and a drag from there, anywhere on the canvas. A drag of "reach" (in canvas heights) is full.
  let pressAt: vec2f = ${PRESSED};
  let here: vec2f = U.pointer * U.cell / U.view;
  if (U.pointerDown > 0.5 && U.pressX > -100000.0) {
    var d: vec2f = (here - pressAt) * vec2f(U.view.x / U.view.y, 1.0) / max(${c.u('reach')}, 0.01);
    if (length(d) > 1.0) { d = d / length(d); }
    ix = ix + d.x;
    iy = iy + d.y;
    up = up || d.y < -0.6;
  }
` : '') + `  let steer: vec2f = ${c.in('steer', 'U.grid * 0.5')}.xy;
  ix = clamp(ix + steer.x, -1.0, 1.0);
  iy = clamp(iy + steer.y, -1.0, 1.0);
  let given: f32 = ${c.in('jump', 'U.grid * 0.5')}.x;
  let asked: bool = (up && a.y < 0.5) || given < a.w;
  let speed: f32 = ${c.u('speed')};
  let grip: f32 = 3.0 / max(${c.u('grip')}, 0.01);
  let slide: f32 = 3.0 / max(${c.u('friction')}, 0.01);
  var vx: f32 = mix(ix * speed, s.z, exp(-dt * select(slide, grip, abs(ix) > 0.01)));
` + (side ? `  let floor_: f32 = ${c.u('floor')};
  let ground: bool = s.y >= floor_ - 0.001;
  var vy: f32 = s.w + ${c.u('gravity')} * dt;
  var jumped: f32 = a.z;
  if (asked && ground) { vy = -${c.u('jump')}; jumped = U.time; }
` : `  var vy: f32 = mix(iy * speed, s.w, exp(-dt * select(slide, grip, abs(iy) > 0.01)));
  let jumped: f32 = select(a.z, U.time, asked);
`) + `  var x: f32 = s.x + vx * dt;
  var y: f32 = s.y + vy * dt;
  let bounce: f32 = ${c.u('bounce')};
  if (x < ${c.u('left')}) { x = ${c.u('left')}; vx = abs(vx) * bounce; }
  if (x > ${c.u('right')}) { x = ${c.u('right')}; vx = -abs(vx) * bounce; }
  if (y < ${c.u('top')}) { y = ${c.u('top')}; vy = abs(vy) * bounce; }
  if (y > ${c.u('floor')}) { y = ${c.u('floor')}; vy = ${side ? '0.0' : '-abs(vy) * bounce'}; }
  return select(vec4f(1.0, select(0.0, 1.0, up), jumped, given), vec4f(x, y, vx, vy), even);`;
}

export const controlsNode = {
  // Its place in the library, said here and not in the shared lists.
  topics: ['Interaction>drag', 'Motion'], after: ['shape', 'button', 'transform', 'cameraview'],
  added: '2026-12-29', rule: 'verb',
  icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
  group: 'Input', title: 'Controls', also: ['Game controls', 'Keyboard controls', 'WASD', 'Arrow keys', 'Joystick', 'Touch stick', 'Player', 'Character controller', 'Platformer', 'Jump', 'Steer', 'Move with keys', 'Gamepad'],
  help: 'Steers one thing with the keys (the arrows, W A S D) and a touch stick, as in a game: it speeds up, slides to a stop and, from the side, jumps. ' +
    '"x" and "y" are where it is, in % of the canvas, as the x and y of a Shape: wire them there, into a Camera, a Transform or the "place" of a Button (a trigger area). "pos" is the same from 0 to 1, as the "pos" of a Pointer. ' +
    '"as: side" is a platform game: left and right steer, gravity pulls it down to "floor", and up, W, space, a drag up or an event into "jump" makes it jump, only from the floor. "as: top" is seen from above: four ways, no gravity. ' +
    'A game pad steers as the keys do (its stick or cross, the A button jumps), and two Controls with "player 1" and "player 2" are two players on one keyboard or two pads. A Tilt in "steer" rolls it by tilting a phone. ' +
    'It remembers where it is, so it plays from the start. The canvas must have the focus for keys: in the studio switch on Play (M) and click the canvas.',
  uses: ['a mini game on a campaign page: steer a ball over the floor and jump onto a goal', 'walk a camera or a light through a scene with the arrow keys in a museum screen'],
  in: [
    { name: 'steer', type: 'vector', default: 'vec4f(0.0)', help: 'more steering from outside, -1 to 1 each way (y downwards), added to the keys: a Blend Space, a Drag, a tracked hand' },
    { name: 'jump', type: 'value', label: 'event', default: NO_EVENT, help: 'an event that jumps: the "click" of a Button, the age of a Key' },
  ],
  types: { x: 'value', y: 'value', pos: 'vector', speed: 'value', ground: 'value', jumped: { type: 'value', label: 'event' } },
  params: {
    as: { v: 'side', choice: ['side', 'top'], help: '"side": a platform game, with gravity and a jump. "top": seen from above, four ways and no gravity' },
    keys: { v: 'arrows and wasd', choice: Object.keys(KEYSETS), help: 'which keys steer. The jump is up, W or space. "player 1 (wasd)" and "player 2 (arrows)" are two players on one keyboard, each jumping with its own up key. A game pad steers too: the first as W A S D (its A button is space), the second as the arrows' },
    touch: { v: 'stick', choice: ['stick', 'off'], help: '"stick": a press anywhere and a drag from there steers, as a stick on a game pad; a drag up jumps. Also with the mouse' },
    speed: { v: 40, min: 0, max: 400, soft: [5, 120], help: 'the top speed, in % of the canvas a second' },
    grip: { v: 0.15, min: 0.01, max: 3, help: 'about how many seconds it takes to get to the top speed' },
    friction: { v: 0.25, min: 0.01, max: 5, help: 'about how many seconds it slides on once you let go' },
    gravity: { show: { as: ['side'] }, v: 300, min: 0, max: 3000, soft: [0, 800], help: 'for "side": how hard it falls, in % of the canvas a second, each second' },
    jump: { show: { as: ['side'] }, v: 110, min: 0, max: 600, soft: [0, 250], help: 'for "side": how fast it leaves the floor, in % a second. Higher jumps higher' },
    bounce: { v: 0, min: 0, max: 1, help: 'how much it bounces back from the edges: 0 stops there' },
    startx: { tab: 'Room', v: 50, min: 0, max: 100, help: 'where it starts, in % of the canvas width' },
    starty: { tab: 'Room', v: 80, min: 0, max: 100, help: 'where it starts, in % of the canvas height' },
    left: { tab: 'Room', v: 5, min: -100, max: 200, help: 'the left edge it stops at, in % of the canvas width' },
    right: { tab: 'Room', v: 95, min: -100, max: 200, help: 'the right edge it stops at' },
    top: { tab: 'Room', v: 5, min: -100, max: 200, help: 'the top edge it stops at, in % of the canvas height' },
    floor: { tab: 'Room', v: 80, min: -100, max: 200, help: 'the floor: where it stands from the side, the lower edge from above' },
    reach: { tab: 'Room', show: { touch: ['stick'] }, v: 0.12, min: 0.02, max: 1, help: 'for the touch stick: how far a drag goes for full speed, in canvas heights' },
  },
  state: { ...MEMO, step },
  out: {
    x: (c) => `  return vec4f(${c.grid}Raw(vec2i(0, 0)).x);`,
    y: (c) => `  return vec4f(${c.grid}Raw(vec2i(0, 0)).y);`,
    pos: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0, 0));\n  return vec4f(s.xy * 0.01, 0.0, 0.0);`,
    speed: (c) => `  return vec4f(length(${c.grid}Raw(vec2i(0, 0)).zw));`,
    ground: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0, 0));\n  return vec4f(select(0.0, 1.0, s.y >= ${c.u('floor')} - 0.001));`,
    jumped: (c) => `  let a: vec4f = ${c.grid}Raw(vec2i(1, 0));\n  return vec4f(select(${UNREACHED}, U.time - a.z, a.z > -${UNREACHED}));`,
  },
};
