// bbops live — Light Gather: the light of many points, gathered in a box of cells, for a Shade.
//
// A Light is one lamp (or eight, with points wired in): each is worked out at every place of the picture, with its own
// shadow. A thousand sparks cannot be lamps that way. Here every cell of a coarse box in space adds up, once a step, the
// light of all points as it arrives there: how much and in which colour, and from which side most of it comes. A Shade
// with this node in "glow" then reads one cell (mixed with its neighbours) at every place of the surface, however many
// points there are. Light that is gathered has no one place to come from, so it casts no shadows.
//
//   grid      rgb: the light that arrives at the middle of the cell, from all sides together
//   grid_d    xyz: the same as a direction, each point pulling towards itself with its brightness. Its length against
//             the brightness says how much the light comes from one side (1) or from all around (0)
//
// It is a volume, so it goes over the same wire as smoke: the row "color" is the light and "velocity" the direction.

import { boxOf } from './box.js';
import { BOX, atlasOf, cellPlace, inBox } from './volume.js';
import { LUMA } from '../core/colour.js';

const LUM = LUMA;
// One cell: all points, one after another. part: what is kept of it.
const gather = (c, a, part) => `${cellPlace(c, a)}  if (layer >= ${a.n}) { return vec4f(0.0); }
  let r: f32 = max(${c.u('reach')} * 0.01 * U.grid.y, 0.0001);
  // (the number of rounds is not known when the kernel is built, so it stays a loop)
  let many: i32 = min(i32(min(${c.many('points')}, ${+c.choice('most')}u)), i32(U.view.x) + ${+c.choice('most')});
  var sum: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < many; k++) {
    let q: Point = ${c.pts('points')}(u32(k));
    let to: vec3f = q.pos - at;
    let d2: f32 = dot(to, to);
    // as bright as the point at "reach" away, a quarter at twice that; nearer it rises no further than four times
    let w: f32 = select(0.0, r * r / max(d2, r * r * 0.25), q.size > 0.0)${c.choice('size') === 'counts' ? ' * q.size' : ''};
    let light: vec3f = max(q.col.rgb, vec3f(0.0)) * w;
    sum = sum + ${part === 'd' ? `to * (dot(light, ${LUM}) / sqrt(max(d2, 0.000001)))` : 'light'};
  }
  return vec4f(sum * ${c.u('intensity')}, 1.0);`;

export const lightGather = {
  group: 'Light', title: 'Light Gather', also: ['Many lights', 'Point lights', 'Sparks as lamps', 'Light grid', 'Light field', 'Light probes', 'Clustered lights', 'Glow in 3D', 'Embers'],
  help: 'Makes every point a small lamp, for as many points as you like: sparks, embers, fireflies, the letters of a neon word. The light of all of them is gathered in a coarse box of cells in space, once a step, and a Shade reads that box. Wire it into "glow" of a Shade. ' +
    'A point shines in its own colour. Gathered light casts no shadows and is as coarse as the box: for a lamp that needs a shadow or a sharp gloss use a Light.',
  uses: ['a thousand sparks that light the letters they fly around', 'embers that glow on the rocks below'],
  in: [{ name: 'points', type: 'points', help: 'the points that shine: each in its own colour. A point of size 0 gives no light' }],
  types: { out: 'volume' },
  tabs: { Box: true },
  params: {
    intensity: { late: true, port: true, v: 1, min: 0, max: 50, soft: [0, 5], help: 'how bright every point is' },
    reach: { late: true, port: true, v: 6, min: 0.2, max: 100, soft: [1, 30], help: 'how far a point shines, in % of the canvas height: at this distance a surface gets the full colour of the point, at twice the distance a quarter' },
    size: { v: 'no', choice: ['no', 'counts'], help: '"counts": a larger point is a brighter lamp, by its size' },
    most: { v: '512', choice: ['128', '512', '2048'], fixed: true, help: 'how many points are looked at, from the first: every cell of the box asks all of them every step, so twice as many is twice the work' },
    resolution: { v: '24', choice: ['16', '24', '32', '48'], fixed: true, help: 'how many cells the box has each way. Light is soft, so a few are enough; twice the number is eight times the work' },
    ...BOX,
  },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')), step = (to) => ({ to, size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }), body: (c) => gather(c, a, to) });
      return [step(''), step('d')]; },
  },
  out: { out: () => '' },
  volume: {
    sdf: () => '  return vec4f(100000.0);', // (no shape: nothing for a ray to hit)
    density: () => '  return vec4f(0.0);',
    color: (c) => `${inBox(c)}  return vec4f(${c.grid}Vol(b).rgb, 1.0);`,
    velocity: (c) => { c.read(c.grid + '_d'); return `${inBox(c)}  return vec4f(${c.grid}_dVol(b).xyz, 0.0);`; },
  },
};
