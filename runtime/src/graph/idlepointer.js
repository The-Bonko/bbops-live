// bbops live — Idle Pointer: a pointer that moves by itself while nobody touches the canvas.
//
// Agents wrote it again and again in a Point Code or a Kernel of their own: "a brush that paints by itself at the start,
// until someone takes over", "left alone, an unseen stylus draws long slow strokes". A piece that only answers the mouse
// looks dead until somebody comes; on a screen in a museum it waits for hours. This is that hand as a node: the real
// pointer while somebody is there, and after "after" seconds without a touch a slow wandering path that presses in
// strokes. The moment somebody moves, presses or lets go, the real pointer is back.
//
// On "drives: its outputs" it only gives numbers and one point: wire "points" into a Brush or a Living Paint, "pos" into
// a Shape, "down" into what a press does. On "drives: every node" the runtime moves the pointer of the whole graph
// (core/idle.js), so the nodes that read the mouse themselves (Ink Comb, Elastic, Drag, a Pointer) play along; its
// outputs are then that pointer, and "idle" is filled in by the runtime ("now").

// One number that stays between steps (as MEMO in nodes.js): x, y where the pointer was (cells), z the time of the
// last touch, w 1 once it has started.
const MEMO = { prec: 'f32', scale: 32 };

// The wandering path at the time t, as WGSL: its place in parts of the canvas, and how fast that changes (per second).
const path = (c) => {
  const s = `(U.time * ${c.u('speed')} * 0.6 + ${c.u('seed')} * 7.31)`, k = `(${c.u('speed')} * 0.6)`, r = `(${c.u('reach')} * 0.005)`;
  return {
    at: `vec2f(0.5 + ${r} * (0.82 * sin(${s}) + 0.18 * sin(${s} * 2.7 + 1.0 + ${c.u('seed')})), 0.5 + ${r} * (0.78 * sin(${s} * 1.63 + 0.6) + 0.22 * cos(${s} * 3.1 + ${c.u('seed')})))`,
    speed: `(vec2f(${r} * (0.82 * cos(${s}) + 0.486 * cos(${s} * 2.7 + 1.0 + ${c.u('seed')})), ${r} * (1.2714 * cos(${s} * 1.63 + 0.6) - 0.682 * sin(${s} * 3.1 + ${c.u('seed')}))) * ${k})`,
    // pressed in strokes: "strokes" of the time, 0 only hovers, 1 holds down all the time
    down: `smoothstep(1.05 - 2.4 * ${c.u('strokes')}, 1.35 - 2.4 * ${c.u('strokes')}, sin(${s} * 1.9 + ${c.u('seed')} * 3.0))`,
  };
};
// 0 while somebody is there, 1 once nobody touched it for "after" seconds (and "fade" more to hand over).
const every = (c) => c.choice('drives') === 'every node';
const idle = (c) => every(c) ? c.u('now') : `clamp((U.time - max(max(${c.grid}Raw(vec2i(0)).z, U.pressAt), U.releaseAt) - ${c.u('after')}) / max(${c.u('fade')}, 0.001), 0.0, 1.0)`;
const real = 'vec2f(U.pointer.x * U.cell / U.view.x, U.pointer.y * U.cell / U.view.y)';
const realDown = '(U.pointerDown * U.pointerOn)';

export const idlePointerNode = {
  moves: true, group: 'Input', title: 'Idle Pointer', mask: false,
  also: ['Attract mode', 'Attract loop', 'Autopilot', 'Idle', 'Idle mode', 'Nobody there', 'Unattended', 'Screensaver', 'Demo mode', 'Auto play', 'Ghost hand', 'Paints by itself', 'By itself', 'Nobody', 'Left alone', 'When nobody is there', 'Self playing', 'Wander', 'Mouse'],
  help: 'The mouse or a finger, and while nobody touches the canvas a hand of its own: after "after" seconds without a touch it wanders slowly over the canvas and presses in strokes, until somebody moves, presses or lets go. ' +
    '"pos", "x", "y" and "down" are as those of a Pointer; "points" is one point there, in "colour" and as large as "size" while it presses and 0 (a lifted brush) when not: wire it into a Brush or a Living Paint. ' +
    '"idle" runs from 0 (somebody is there) to 1 (it plays by itself): wire it into the opacity of a hint, or into what changes while nobody is there. "velocity" is how fast "pos" moves, in parts of the canvas per second. ' +
    'With "drives: every node" the pointer of the whole graph plays by itself, so also the nodes that read the mouse themselves (Ink Comb, Elastic, Drag); with "its outputs" only what is wired from it.',
  types: { pos: 'vector', x: 'value', y: 'value', down: 'value', idle: 'value', velocity: 'vector', points: 'points' },
  params: {
    drives: { v: 'its outputs', fixed: true, choice: ['its outputs', 'every node'], help: '"its outputs": only what is wired from it plays by itself. "every node": the pointer of the whole graph does, so also the nodes that read the mouse themselves (Ink Comb, Elastic, Drag, a Pointer, a Button) play along. Then its sliders count as they stand: a wire into one is not followed. One Idle Pointer in a graph can do this' },
    now: { v: 0, hidden: true }, // for "every node": how far the hand has taken over, filled in by the runtime
    after: { v: 6, min: 0, max: 600, soft: [1, 30], help: 'seconds without a touch before it plays by itself' },
    fade: { v: 1, min: 0, max: 10, soft: [0, 3], help: 'seconds it takes to take over. Giving back is at once: the first touch is the real pointer' },
    start: { v: 'by itself', fixed: true, choice: ['by itself', 'waits'], help: '"by itself": it plays from the first moment, so the piece shows what it does before anybody comes; "waits": the first "after" seconds it stands still too' },
    speed: { v: 1, min: 0, max: 5, soft: [0.1, 3], help: 'how fast it wanders' },
    reach: { v: 70, min: 0, max: 100, help: 'how much of the canvas it goes over, in %' },
    strokes: { v: 0.6, min: 0, max: 1, help: 'how much of the time it presses: 0 only moves over the canvas, 1 holds down all the time' },
    seed: { v: 1, min: 0, max: 100, step: 1, help: 'another path' },
    size: { tab: 'Point', v: 16, min: 0, max: 200, soft: [1, 60], px: true, help: 'radius of its point while it presses, in pixels' },
    colour: { tab: 'Point', v: [0.1, 0.12, 0.2], help: 'the colour of its point: the paint, in a Brush' },
  },
  count: () => 1,
  state: {
    ...MEMO,
    step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  if (s.w < 0.5) { return vec4f(U.pointer, ${c.choice('start') === 'waits' ? 'U.time' : '-1000000.0'}, 1.0); }
  let touched: bool = length(U.pointer - s.xy) > 0.25 || U.pointerDown > 0.5;
  return vec4f(U.pointer, select(s.z, U.time, touched), 1.0);`,
  },
  out: {
    pos: (c) => every(c) ? `  return vec4f(${real}, 0.0, 0.0);` : `  return vec4f(mix(${real}, ${path(c).at}, ${idle(c)}), 0.0, 0.0);`,
    x: (c) => every(c) ? `  return vec4f(${real}.x);` : `  return vec4f(mix(${real}, ${path(c).at}, ${idle(c)}).x);`,
    y: (c) => every(c) ? `  return vec4f(${real}.y);` : `  return vec4f(mix(${real}, ${path(c).at}, ${idle(c)}).y);`,
    down: (c) => every(c) ? `  return vec4f(${realDown});` : `  return vec4f(mix(${realDown}, ${path(c).down}, ${idle(c)}));`,
    idle: (c) => `  return vec4f(${idle(c)});`,
    velocity: (c) => every(c) ? '  return vec4f(U.pointerVel * U.cell / U.view, 0.0, 0.0);' : `  return vec4f(mix(U.pointerVel * U.cell / U.view, ${path(c).speed}, ${idle(c)}), 0.0, 0.0);`,
    points: (c) => every(c) ? `  return mkPoint(vec3f(U.pointer, 0.0), 0.0, vec3f(U.pointerVel, 0.0), 0.0, vec4f(${c.u('colour')}, 1.0), ${c.u('size')} * ${realDown}, 0.0, 0.0, 0.0);` : `  let w: f32 = ${idle(c)};
  let at: vec2f = mix(${real}, ${path(c).at}, w) * U.grid;
  let down: f32 = mix(${realDown}, ${path(c).down}, w);
  return mkPoint(vec3f(at, 0.0), 0.0, vec3f(mix(U.pointerVel, ${path(c).speed} * U.grid, w), 0.0), 0.0, vec4f(${c.u('colour')}, 1.0), ${c.u('size')} * down, 0.0, 0.0, 0.0);`,
  },
  uses: ['a wall that paints itself until a visitor takes the brush', 'a hint that fades in when nobody has touched the screen for a while'],
};
