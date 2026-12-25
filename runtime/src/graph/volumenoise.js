// bbops live — Volume Noise: a solid that is a noise itself.
//
// A Volume Displace pushes the surface of a shape in and out; this node has no shape underneath. Every place where the
// noise is below "level" is solid, so the noise is the rock of a cave or the walls of a sponge, and it never ends: a
// camera can fly through it. Wire a shape into "inside" and it only fills that shape (a coral, a stone, a sponge in the
// form of a letter).
//
// The noise is a sum of layers in space, each half as large and half as strong as the one before it, every next one
// turned so their waves do not line up. "gyroid" is the sum of sines of a triply periodic surface; "simplex" the round
// noise of Volume Displace. With "push" every layer is moved by what the layers before it add up to, so the fine layers
// follow the coarse ones (the caves of Leon Denise are built that way).
//
// A noise is no distance. How far away the surface is at most is the value over how fast the noise can rise: for each
// layer its steepness times how much finer it is, so a ray never walks through a wall. "push" makes the noise steeper
// than that rule counts on; "careful" lets a ray take smaller steps where holes or rings show.
//
// "walls": the solid is where the noise is near "level", not below it: thin walls with open rooms on both sides.

import { UNIT } from './box.js';
import { PLACE, MATERIAL, ownLook, plainRow, GYRO_STEEP, GYRO_TURN, GLOW, glowRow } from './volume.js';

const STEEP = { gyroid: +GYRO_STEEP, simplex: 7.1 }; // how fast each noise of one layer rises at most, per unit
const NOISE_OF = { gyroid: 'gyroid', simplex: 'simplex' };
const flt = (v) => (Number.isInteger(v) ? v.toFixed(1) : v.toFixed(6));

// The steepness of the whole sum, per unit of the first layer: the weights of the layers (so the sum stays within -1 and 1)
// times how much finer each is.
const steepOf = (kind, layers) => {
  const total = 2 - 2 ** (1 - layers);
  let s = 0;
  for (let k = 0; k < layers; k++) s += (0.5 ** k / total) * 2 ** k * STEEP[kind];
  return s;
};

// The noise at p, between -1 and 1, and the steepness it may have (as the name of a function and a number).
const noiseFn = (c) => c.fn('vnoise_at', 'f32', () => {
  const kind = NOISE_OF[c.choice('noise')] || 'gyroid', layers = +c.choice('layers') || 3, total = 2 - 2 ** (1 - layers);
  const moves = c.has('speed'), push = c.has('push');
  if (kind === 'gyroid') c.lib('gyroid'); else { c.lib('space'); c.lib('spaceone'); }
  const t = moves ? `U.time * ${c.u('speed')}` : '0.0';
  const billow = c.choice('type') === 'billow';
  const layer0 = kind === 'gyroid'
    ? `(gnoise(at + vec3f(f32(k) * 3.17 + ${c.u('seed')} * 0.731, 0.0, ${t} * (1.0 + 0.5 * f32(k)))) * 2.0 - 1.0)`
    : `spone(at, ${t} * (1.0 + 0.5 * f32(k)), sph(u32(max(${c.u('seed')}, 0.0)) * 8u + u32(k)), ${moves})`;
  // "billow": every layer folded at its middle (its size, not its sign), so the layers pile up into soft heaps with sharp valleys.
  const layer = billow ? `(abs(${layer0}) * 2.0 - 1.0)` : layer0;
  return `  var q: vec3f = w3 - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  q = vec3f(q.x / max(${c.u('stretchX')}, 0.05), -q.y / max(${c.u('stretchY')}, 0.05), q.z / max(${c.u('stretchZ')}, 0.05));
  q = q / (max(${c.u('scale')}, 0.01) * ${UNIT}) + vec3f(300.0);
  var sum: f32 = 0.0;
  var w: f32 = ${flt(1 / total)};
  // (a number of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loop out)
  let many: i32 = min(${layers}, i32(U.view.x) + ${layers});
  for (var k: i32 = 0; k < many; k++) {
    let at: vec3f = q${push ? ` + vec3f(sum * ${c.u('push')})` : ''};
    sum = sum + ${layer} * w;
    q = ${kind === 'gyroid' ? GYRO_TURN('q') : 'q'} * 2.0;
    w = w * 0.5;
  }
  return sum;`;
}, ', w3: vec3f'); // (w3: the place in space; a function of a node gets the place in the canvas first)

// The distance in cells: the noise against "level", over how fast it may rise, in the size of the pattern. Stretched along an
// axis the pattern rises slower there, so the smallest stretch counts. Inside a shape: the larger of the two.
const distance = (c) => {
  const kind = NOISE_OF[c.choice('noise')] || 'gyroid', layers = +c.choice('layers') || 3;
  const steep = steepOf(kind, layers);
  const walls = c.choice('fill') === 'walls';
  const n = `${noiseFn(c)}(p, w3)`;
  return `  let size: f32 = max(${c.u('scale')}, 0.01) * ${UNIT} * min(max(${c.u('stretchX')}, 0.05), min(max(${c.u('stretchY')}, 0.05), max(${c.u('stretchZ')}, 0.05)));
  let rise: f32 = ${flt(steep * (c.choice('type') === 'billow' ? 2 : 1))}${c.has('push') ? ` * (1.0 + abs(${c.u('push')}))` : ''} / max(${c.u('careful')}, 0.05);
  let v: f32 = ${n} - ${c.u('level')};
  var d: f32 = ${walls ? `(abs(v) - ${c.u('wall')})` : 'v'} * size / rise;
${c.wired('inside') ? (c.choice('mould') === 'carve' ? `  // "carve": the shape itself, eaten into by as much as the noise is high there, up to "depth" deep. (A soft square root:
  // steep where the noise is low, so the edges of the holes stay sharp, yet never steeper than 2.5 for a ray.)
  let high: f32 = clamp(0.5 * (v + ${c.u('level')}) + 0.5, 0.0, 1.0);
  let deep: f32 = max(${c.u('depth')}, 0.0) * ${UNIT};
  // (how steep: as the first layer, the one that moves the surface most. The finer ones are steeper still, but so weak that
  // a ray that trusts the first one only oversteps them by a hair: "careful" and "dither" of the Volume Surface take that.)
  // (the noise only ever eats into the shape, so the shape itself is no further than the eaten surface: a ray goes the
  // whole way up to the shape in one step, and is only careful in the shell that the noise eats.)
  let mould: f32 = ${c.vol('inside')}(w3).x;
  d = max(mould, (mould + deep * (sqrt(high + 0.04) - 0.2) / 1.0198039) / (1.0 + deep * 1.25 * ${flt(STEEP[NOISE_OF[c.choice('noise')] || 'gyroid'] * (c.choice('type') === 'billow' ? 2 : 1))}${c.has('push') ? ` * (1.0 + abs(${c.u('push')}))` : ''} / max(${c.u('careful')}, 0.05) / size));
` : `  d = max(d, ${c.vol('inside')}(w3).x);\n`) : ''}  return d;`;
};
const distFn = (c) => c.fn('vdist', 'f32', () => distance(c), ', w3: vec3f');
const COLOUR = { tab: 'Look', wakes: true, late: true, label: 'color', v: [0.8, 0.8, 0.8], help: 'the colour of the solid. A Volume Surface gives it in "surface" and "color"' };

export const volumeNoise = {
  group: 'Volume', title: 'Volume Noise', gizmo: { kind: 'space' },
  also: ['Noise volume', 'Noise solid', 'Cave', 'Cavern', 'Gyroid', 'Sponge', 'Sea sponge', 'Sculpture', 'Lattice', 'Porous', 'Foam', 'Coral', 'Rock', 'Terrain 3D', 'Isosurface', 'TPMS', 'Fly through', 'Tunnel', 'Membrane'],
  help: 'A solid made of a noise itself: every place where the noise is below "level" is rock, so there is no shape underneath and it never ends. ' +
    'Put a Camera inside it and fly through a cave, or wire a Shape 3D or an Extrude into "inside" for a coral, a sponge or a stone in that form. "walls" keeps only thin walls around the level, with open rooms on both sides. ' +
    '"gyroid" is waves that run into each other, "simplex" round lumps; "push" lets every finer layer follow the coarser ones, for folded rock. Behind it a Volume Surface and a Shade, and a Volume Displace or a Volume Combine (holes from a Volume Repeat) as for any solid. ' +
    'Many layers and a small "scale" are steep, and a ray then takes many steps: raise "steps" of the Volume Surface, and lower "careful" when holes show.',
  topics: ['3D>volumecode'], after: ['volumesurface', 'volumecombine', 'volumedisplace', 'shade'],
  icon: '<path d="M3 17c2-3 4-3 6-1s4 2 6-1 4-3 6 0"/><path d="M3 11c2-3 4-3 6-1s4 2 6-1 4-3 6 0"/><circle cx="7" cy="5.5" r="1.5"/><circle cx="16" cy="6" r="1"/>',
  uses: ['a cave of folded rock that a camera flies through, with water on its floor', 'a coral or a sponge in the form of a letter, from a gyroid inside an Extrude'],
  in: [{ name: 'inside', type: 'volume', help: 'optional: a solid the noise only fills, as a mould. Without it the noise fills all of space' }],
  types: { out: 'volume' },
  params: {
    noise: { v: 'gyroid', choice: ['gyroid', 'simplex'], help: '"gyroid": waves that run into each other, the walls of a sponge, a membrane or a cave. "simplex": round lumps, as a Volume Displace has' },
    fill: { v: 'solid', choice: ['solid', 'walls'], help: '"solid": all that is below "level" is rock. "walls": only what is near "level", as thin walls with rooms on both sides (a sponge, bone, foam)' },
    scale: { v: 30, min: 1, max: 1000, soft: [5, 150], help: 'how large the coarsest layer is, in % of the canvas height' },
    layers: { v: '3', choice: ['1', '2', '3', '4', '5', '6'], help: 'how many layers, each half as large and half as strong as the one before it: more is rougher, and every one costs a noise per step of every ray' },
    type: { late: true, v: 'smooth', choice: ['smooth', 'billow'], help: '"smooth": every layer as it is. "billow": every layer folded at its middle, so they pile up into soft heaps with sharp seams between them, as the Noise in 2D does; with "push" and many layers a gyroid becomes spray and foam' },
    mould: { late: true, needs: 'inside', v: 'fill', choice: ['fill', 'carve'], help: 'what the shape in "inside" does. "fill": the noise only fills it, as a mould. "carve": the shape stays whole and the noise eats into its surface, as deep as "depth" where the noise is highest: a ball of spray, a stone worn into' },
    depth: { late: true, when: { mould: ['carve'] }, v: 20, min: 0, max: 200, soft: [0, 60], help: 'for "carve": how deep the noise eats into the shape at most, in % of the canvas height' },
    level: { v: 0, min: -1, max: 1, help: 'where the surface lies in the noise: higher is more rock and narrower rooms, lower more air' },
    wall: { show: { fill: ['walls'] }, v: 0.08, min: 0.005, max: 1, soft: [0.01, 0.3], help: 'for "walls": how thick the walls are, in the units of the noise' },
    push: { wakes: true, late: true, v: 0, min: 0, max: 3, soft: [0, 1.5], help: 'every finer layer is pushed aside by what the layers before it add up to, so the fine ones follow the coarse ones: folded, flowing rock. 0 is off. It makes the noise steeper: lower "careful" when holes show' },
    speed: { wakes: true, late: true, v: 0, min: 0, max: 10, soft: [0, 2], help: 'how fast the rock changes where it is: 0 stands still' },
    seed: { v: 0, min: 0, max: 1000, step: 1, help: 'another number is another rock' },
    ...PLACE,
    stretchX: { tab: 'Place', label: 'stretch x', v: 1, min: 0.05, max: 20, soft: [0.2, 5], help: 'draws the pattern out from left to right: 3 is three times as long' },
    stretchY: { tab: 'Place', label: 'stretch y', v: 1, min: 0.05, max: 20, soft: [0.2, 5], help: 'the same up and down: below 1 gives layers of rock that lie flat' },
    stretchZ: { tab: 'Place', label: 'stretch z', v: 1, min: 0.05, max: 20, soft: [0.2, 5], help: 'the same from front to back: above 1 is a tunnel that runs into the distance' },
    careful: { tab: 'Advanced', late: true, v: 1, min: 0.1, max: 1, help: 'makes a ray take smaller steps: lower it when the solid shows holes or rings, which "push" and many layers can cause' },
    colour: COLOUR,
    ...MATERIAL,
    glow: GLOW,
  },
  out: { out: () => '' },
  volume: {
    sdf: (c) => `  return vec4f(${distFn(c)}(p.xy, p));`,
    heat: glowRow((c) => `  return vec4f(${distFn(c)}(p.xy, p));`),
    color: (c) => (c.has('colour') ? `  return vec4f(${c.u('colour')}, 1.0);` : '  return vec4f(0.0);'),
    look: ownLook,
    density: (c) => plainRow('density', `${distFn(c)}(p.xy, p)`),
    own: (c) => `  return vec4f((p - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT})), 1.0);`,
  },
};
