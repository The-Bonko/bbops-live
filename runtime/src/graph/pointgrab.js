// bbops live — Point Grab: take hold of the points under the pointer, and let go of them with the speed they had.
//
// It stands in a Points block, in front of a Hold Together (cloth) or on its own (loose letters, balls). There is no list of
// what is held: every point carries it itself, as the number "held". 0 is free. From 1 it is held, and the fraction says
// where it was from the pointer when it was taken, so what you hold keeps its shape. A point that was not under the pointer
// when it went down has a trace (0.001) until it comes up again: a drag takes nothing more along on its way.

import { LENS } from './shade.js';

const STEPS = 1023; // the place from the pointer, in so many steps across, twice in one number

export const pointGrabNode = {
  moves: true,
  group: 'Points', title: 'Point Grab', also: ['Grab', 'Drag', 'Pick up', 'Hold', 'Grabber', 'Mouse', 'Pull', 'Throw', 'Hand', 'Pinch', 'Touch'],
  help: 'Takes hold of the points under the pointer when it goes down, between Points Begin and Points End. They go where the pointer goes until it comes up, and keep the speed they had: so you can throw them. ' +
    'Put it behind the Point Forces, and for cloth in front of the Hold Together, which then hangs from your hand. ' +
    'For a hand in front of a camera, wire the place of a finger into "pos" and the pinch of a Hand Tracker into "press". With a Camera, wire the same one in here. ' +
    'Points carry "held" for a node behind it: 1 while they are held.',
  uses: ['pulling a poster off a wall', 'picking up a letter and throwing it away'],
  in: [
    { name: 'points', type: 'points', help: 'the points to take hold of' },
    { name: 'pos', type: 'vector', help: 'where the hand is, from 0 to 1 over the canvas: the "pos" of a Pointer, a finger of a Hand Tracker. Without it that is the mouse or a finger on the screen' },
    { name: 'press', type: 'mono', help: 'above 0.5 it holds on, below it lets go. Without it that is the button of the mouse or a finger on the screen' },
    { name: 'camera', type: 'camera', help: 'the Camera the points are seen through; without one you look straight from the front' },
  ],
  types: { out: 'points' }, mask: false,
  params: {
    radius: { v: 40, min: 1, max: 1000, soft: [5, 200], px: true, help: 'how far around the pointer it takes hold, in pixels' },
    lag: { v: 0.04, min: 0, max: 2, soft: [0, 0.5], help: 'about how many seconds they are behind the pointer: 0 is at once, more feels heavy' },
    edge: { wakes: true, late: true, v: 0, min: 0, max: 1, help: 'how soft the edge of the hand is: 0 holds all it took as one stiff plate, 1 holds only the middle firmly and the rest ever more loosely, so cloth folds round the hand without a ring of small folds. Until this is set or wired it holds as one plate' },
    glide: { wakes: true, late: true, v: 0, min: 0, max: 10, soft: [0, 3], help: 'how many seconds what you let go flies on before the drag of the Points End slows it again (it comes back over that time): a card that is thrown glides through the others. Until this is set or wired it is slowed at once' },
    zoom: { tab: 'View', wakes: true, late: true, v: 1, min: 0.01, max: 20, soft: [0.1, 4], help: 'the scale of a Transform the points are seen through behind the block: wire the same number in, so it takes hold of them where they are drawn' },
    stretch: { tab: 'View', wakes: true, late: true, v: 1, min: 0.05, max: 5, soft: [0.25, 4], help: 'the "stretch" of that Transform, for a view that is taller than wide' },
    viewx: { tab: 'View', label: 'view x', wakes: true, late: true, v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'the "x" of that Transform, in % of the canvas width: wire the "x" of a View in, for a view that is moved' },
    viewy: { tab: 'View', label: 'view y', wakes: true, late: true, v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'the "y" of that Transform, in % of the canvas height' },
    lift: { wakes: true, late: true, v: 0, min: -200, max: 200, soft: [-20, 60], help: 'how far towards you what you hold comes, in % of the canvas height. Until this is set or wired it keeps its depth' },
  },
  names: () => ['held'],
  reads: () => ['held'],
  out: { out: (c) => {
    const cam = c.wired('row0'), held = c.slot('held'), pan = c.has('viewx') || c.has('viewy'), view = c.has('zoom') || c.has('stretch') || pan;
    return `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
  let runs: bool = q.size > 0.0 && q.life >= 0.0 && dt > 0.0;
  // (One way out, at the end: with more of them a driver was seen to lose one of the numbers of a point.)
  let down: bool = (${c.wired('press') ? `${c.in('press', 'U.grid * 0.5')}.x` : 'U.pointerDown * U.pointerOn'}) > 0.5;
${c.has('glide') ? `  // "glide": what was let go counts the seconds up from minus "glide" to 0 in "held", and loses less of its speed meanwhile
  if (runs && !down && q.${held} > 0.5) { q.${held} = -max(${c.u('glide')}, 0.0001); }
  if (runs && !down && q.${held} < 0.0) {
    let left: f32 = -q.${held} / max(${c.u('glide')}, 0.0001);
    q.vel = q.vel * exp(${c.inBlock ? c.ofEnd('drag') : '0.0'} * dt * clamp(left, 0.0, 1.0) * 0.9);
    q.${held} = min(q.${held} + dt, 0.0);
  }
  if (runs && (q.age <= 0.0 || (!down && q.${held} >= 0.0 && q.${held} < 0.5))) { q.${held} = 0.0; } // (a press that missed it is forgotten when it comes up)` : `  if (runs && (!down || q.age <= 0.0)) { q.${held} = 0.0; } // (new: what stands there is of the point it was made from)`}
  let hand: vec2f = ${c.wired('pos') ? `${c.in('pos', 'U.grid * 0.5')}.xy * U.grid` : 'U.pointer'};
  let mid: vec2f = U.grid * 0.5;
  // Where the point is in front of the camera, and on the screen.
${cam ? `  let row0: vec4f = ${c.in('row0', 'mid')};
  let row1: vec4f = ${c.in('row1', 'mid')};
  let row2: vec4f = ${c.in('row2', 'mid')};
  let w: vec4f = vec4f(q.pos.xy - mid, q.pos.z, 1.0);
  let v: vec3f = vec3f(dot(row0, w), dot(row1, w), dot(row2, w));
` : '  let v: vec3f = vec3f(q.pos.xy - mid, q.pos.z);\n'}  let lens: vec4f = ${LENS(c)};
  let k: f32 = max(lens.y * mix(1.0, lens.x / max(lens.x - v.z, 0.01 * lens.x), lens.z), 0.0001);
${view ? `  let seen: vec2f = vec2f(${c.has('zoom') ? c.u('zoom') : '1.0'}, ${c.has('zoom') ? c.u('zoom') : '1.0'} * ${c.has('stretch') ? c.u('stretch') : '1.0'}); // (the view behind the block)
${pan ? `  let moved: vec2f = vec2f(${c.has('viewx') ? c.u('viewx') : '0.0'}, ${c.has('viewy') ? c.u('viewy') : '0.0'}) * 0.01 * U.grid; // (how far the view is moved)
` : ''}` : ''}  let off: vec2f = v.xy * k${view ? ' * seen' : ''} + mid${pan ? ' + moved' : ''} - hand;
  let far: f32 = max(${c.u('radius')}, 0.01);
  if (runs && down && q.${held} < 0.0005) {
    q.${held} = 0.001;
    if (length(off) < far) {
      let at: vec2f = floor((off / far * 0.5 + 0.5) * ${STEPS}.0 + 0.5);
      q.${held} = 1.0 + (at.x + at.y * 1024.0) / 4194304.0;
    }
  }
  if (runs && down && q.${held} > 0.5) {
  let all: f32 = floor((q.${held} - 1.0) * 4194304.0 + 0.5);
  let up: f32 = floor(all / 1024.0);
  let grip: vec2f = (vec2f(all - up * 1024.0, up) / ${STEPS}.0 * 2.0 - 1.0) * far;
  let part: f32 = 1.0 - exp(-dt / max(${c.u('lag')}, 0.0001));
  ${c.has('lift') ? `let rise: f32 = (${c.u('lift')} * 0.01 * U.grid.y - v.z) * (1.0 - exp(-dt / (0.1 + max(${c.u('lag')}, 0.0))));` : 'let rise: f32 = 0.0;'}
  let k1: f32 = max(lens.y * mix(1.0, lens.x / max(lens.x - v.z - rise, 0.01 * lens.x), lens.z), 0.0001);
${c.has('edge') ? `  let gripped: f32 = pow(1.0 - smoothstep(1.0 - clamp(${c.u('edge')}, 0.0, 1.0), 1.0001, length(grip) / far), 3.0); // 1 in the middle, 0 at the edge
` : ''}  let go: vec3f = vec3f(((hand + grip - mid${pan ? ' - moved' : ''})${view ? ' / seen' : ''} / k1 - v.xy) * part${c.has('edge') ? ' * gripped' : ''}, rise${c.has('edge') ? ' * gripped' : ''});
  // The Points End takes its drag off this and moves the point along it.
  q.vel = ${cam ? 'vec3f(row0.x * go.x + row1.x * go.y + row2.x * go.z, row0.y * go.x + row1.y * go.y + row2.y * go.z, row0.z * go.x + row1.z * go.y + row2.z * go.z)' : 'go'} / dt * U.cell * exp(${c.inBlock ? c.ofEnd('drag') : '0.0'} * dt);
  }
  return q;`;
  } },
};
