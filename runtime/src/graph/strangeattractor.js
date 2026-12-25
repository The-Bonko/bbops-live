// bbops live — Strange Attractor: points that all end up on one tangled orbit.
//
// Between Points Begin and Points End every point takes its speed from where it is, by three short formulas (a system
// of differential equations). Whatever place a point starts from, it is drawn onto the same shape: the attractor of that
// system. Each formula works in its own little space; "size" says how many pixels one unit of it is, and the speed of
// each is scaled so that "speed" 1 looks about as lively for all of them. The point code of the example Attractor did
// this by hand; this is the same without code, with four well known systems to choose from.

import { WEIGHT, WEIGHT_MASK, weighs, weighed, readsMask } from './nodekit.js';

// Per system: the speed in its own space (c, with k the one number that shapes it), how fast it goes for "speed" 1,
// its middle (subtracted, so the shape stands around "x", "y", "depth") and which of its axes points up.
const SYSTEMS = {
  thomas: { k: 'damp', pace: 2.5, mid: '0.0, 0.0, 0.0', speed: 'vec3f(sin(c.y) - k * c.x, sin(c.z) - k * c.y, sin(c.x) - k * c.z)' },
  lorenz: { k: 'rho', pace: 0.25, mid: '0.0, 0.0, 25.0', up: true, speed: 'vec3f(10.0 * (c.y - c.x), c.x * (k - c.z) - c.y, c.x * c.y - 2.667 * c.z)' },
  aizawa: { k: 'alpha', pace: 1.2, mid: '0.0, 0.0, 0.6', up: true, speed: 'vec3f((c.z - 0.7) * c.x - 3.5 * c.y, 3.5 * c.x + (c.z - 0.7) * c.y, 0.6 + k * c.z - c.z * c.z * c.z / 3.0 - (c.x * c.x + c.y * c.y) * (1.0 + 0.25 * c.z) + 0.1 * c.z * c.x * c.x * c.x)' },
  halvorsen: { k: 'arm', pace: 0.5, mid: '-3.0, -3.0, -3.0', speed: 'vec3f(-k * c.x - 4.0 * c.y - 4.0 * c.z - c.y * c.y, -k * c.y - 4.0 * c.z - 4.0 * c.x - c.z * c.z, -k * c.z - 4.0 * c.x - 4.0 * c.y - c.x * c.x)' },
};

export const strangeAttractorNode = {
  topics: ['Particles>pointforce', 'Motion', '3D'], after: ['pointsend', 'renderpoints', 'cameraview'],
  icon: '<path d="M12 12c4-6 9-3 7 1s-8 5-11 1-1-9 3-9 6 4 3 7-7 4-9 1"/><circle cx="12" cy="12" r="1"/>',
  group: 'Points', title: 'Strange Attractor',
  also: ['Attractor', 'Lorenz', 'Thomas', 'Aizawa', 'Halvorsen', 'Chaos', 'Chaotic', 'Orbit', 'ODE', 'Differential equation', 'Butterfly', 'Swarm'],
  help: 'Lets points fly along one tangled orbit, between Points Begin and Points End: every point takes its speed from where it is, by three short formulas, and wherever it starts it ends up on the same shape. ' +
    '"system" is which formulas (Thomas, Lorenz, Aizawa, Halvorsen), "size" how large the shape is and "shape" changes how tangled it is. Many points (a Point Pattern on "random 3d") and a Camera show it as a cloud of threads. ' +
    'It sets the speed of the points: put Point Force or Point Collide behind it to push them off their orbit, or give it a "lag" so the forces before it keep counting.',
  uses: ['a cloud of threads that turns slowly behind a title', 'particles that swarm over a logo and fall back into their orbit when the pointer has passed'],
  in: [{ name: 'points', type: 'points', help: 'the points that fly the orbit' }, WEIGHT_MASK],
  types: { out: 'points' },
  reads: readsMask,
  params: {
    system: { v: 'thomas', choice: Object.keys(SYSTEMS), help: '"thomas": a soft knot of loops, the same on every axis. "lorenz": the butterfly, two wings it hops between. "aizawa": a ball with a tube through it. "halvorsen": three arms that wind around each other' },
    size: { v: 28, min: 0.5, max: 2000, soft: [2, 300], px: true, help: 'how many pixels one unit of the formulas is: larger makes the whole shape larger. A good start: Thomas 28, Lorenz 10, Aizawa 140, Halvorsen 18' },
    speed: { v: 1, min: -10, max: 10, soft: [0, 4], help: 'how fast the points go along the orbit: 1 is a calm pace for every system; negative flies it backwards, and then the points leave it' },
    damp: { when: { system: ['thomas'] }, v: 0.19, min: 0.02, max: 0.5, help: 'for "thomas": low is tangled and fills space, near 0.21 it closes into a few clean loops' },
    rho: { when: { system: ['lorenz'] }, v: 28, min: 10, max: 80, help: 'for "lorenz": 28 is the butterfly; lower settles into one wing, higher makes it wilder' },
    alpha: { when: { system: ['aizawa'] }, v: 0.95, min: 0.5, max: 1.1, help: 'for "aizawa": how far the tube reaches out of the ball' },
    arm: { when: { system: ['halvorsen'] }, v: 1.89, min: 1.2, max: 2.4, help: 'for "halvorsen": lower gives longer, wilder arms; higher draws them in' },
    x: { v: 50, min: -100, max: 200, soft: [0, 100], help: 'the middle of the shape, in % of the canvas width' },
    y: { v: 50, min: -100, max: 200, soft: [0, 100], help: 'the middle of the shape, in % of the canvas height' },
    depth: { v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'the middle of the shape towards you, in % of the canvas height' },
    lag: { wakes: true, v: 0, min: 0, max: 10, soft: [0, 2], help: 'how many seconds a point takes to fall into the speed of the orbit: 0 at once (the speed is the orbit, whatever came before), more is lazier, so pushes of the nodes before it last a while' },
    ...WEIGHT,
  },
  out: { out: (c) => {
    const s = SYSTEMS[c.choice('system')] || SYSTEMS.thomas;
    const from = s.up ? 'vec3f(at.x, at.z, -at.y)' : 'at', to = s.up ? 'vec3f(v.x, -v.z, v.y)' : 'v'; // a system whose z is up stands upright on the canvas
    const lazy = c.has('lag') ? `mix(want, q.vel, exp(-${c.dt} / max(${c.u('lag')}, 0.0001)))` : 'want';
    return `  var q: Point = ${c.pts('points')}(i);
  let s: f32 = max(${c.u('size')}, 0.001); // cells per unit of the formulas
  let k: f32 = ${c.u(s.k)}; // the number that shapes it
  let at: vec3f = (q.pos - vec3f(vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid, ${c.u('depth')} * 0.01 * U.grid.y)) / s;
  let c: vec3f = ${from} + vec3f(${s.mid});
  let v: vec3f = ${s.speed};
  let want: vec3f = ${to} * (${c.u('speed')} * ${s.pace}) * s * U.cell;
${weighs(c)}  q.vel = ${weighed(c) ? `mix(q.vel, ${lazy}, w)` : lazy};
  return q;`;
  } },
};
