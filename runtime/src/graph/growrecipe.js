// bbops live — Volume Grow as a recipe (recipes.js): a solid that grows or wears away, built from blocks.
//
// The node Volume Grow (volumegrow.js) did every kind of growth in one kernel. This is the same thing made of the blocks
// a volume in a block gives (volumeblock.js): press I and it lies open, and "Make editable" lets you grow it another way.
//
// Every kind is one line of blocks: a Block Begin and End that keep the shape, a Math that takes "how fast here" off its
// distance every step, and a Volume Combine that keeps the first shape. "How fast here" is a product of a few numbers
// per place, each from its own block:
//
//   the pattern   coral: two Noises in space, and where both pass zero (Function "abs", Math "max", a Remap) is a tube.
//                 branches: one Noise, a little faster here than there.
//                 mushroom: a Noise asked at the nearest place on the first shape (Volume Lookup), so a spot on the
//                 shape is a stem that goes straight out; the spot is wider far from the shape (the cap).
//                 drip: a Noise asked at one height (Volume Lookup), so a spot is a column; only under the shape.
//   the end       a Remap on the distance to the first shape: it stops at "reach" (a drip at its own length).
//   upward        a Volume Measure "from above": faster where the surface faces up.
//   room          a Volume Measure "hollow" on what has grown: slower where something is in the way ("avoid").
//
//   erode   one Noise in space picks the places; a Math adds it to the distance, as deep as "reach"; a Volume Combine
//           ("intersect") lets nothing be added.
//   melt    cells that hand their fill to the cell below: no block says that yet, so inside is the node itself.
//
// A "tint" is a Ramp behind the block, with a Remap on the distance to the first shape as its mask.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
const GROWS = ['coral', 'branches', 'mushroom', 'drip'], NOT_MELT = [...GROWS, 'erode'];

export const GROW = {
  moves: true,
  group: 'Recipes', title: 'Volume Grow', also: ['Growth', 'Coral', 'Mushroom', 'Drip', 'Melt', 'Erode', 'Level set', 'Sculpt over time', 'Organic', 'Accretion', 'Stalactite', 'Fungus', 'Moss'],
  help: 'A solid that changes as time runs: coral or mushrooms grow out of it, it drips, it melts, or it is eaten away. Wire a Shape 3D, an Extrude of a Text or a Mesh In into "volume", and a Studio Look (or a Volume Surface with a Shade) behind it. ' +
    'It is built from blocks: a Block Begin and Block End that keep the volume, Noises in space, a Volume Lookup, Volume Measures, and Maths and Remaps on its distance. Press I to see them, and "Make editable" to grow it your own way. Only "melt" runs on one node inside. What comes out knows how old each part is ("on: age" of a Remap or a Ramp), except for "melt".',
  uses: ['coral that grows out of a word', 'a letter that melts into a puddle'],
  in: [{ name: 'volume', type: 'volume', help: 'the solid that it starts from' },
    { name: 'floor', type: 'volume', help: 'for "melt": what the melt cannot run into and comes to rest on, a floor or a bowl. Join it to the result with a Volume Combine to see it' }],
  types: { out: 'volume' },
  params: {
    mode: { v: 'coral', fixed: true, choice: [...GROWS, 'melt', 'erode'], help: '"coral": tubes that fork, along a pattern. "branches": no pattern, it grows where there is room, so branches form by themselves. "mushroom": stems with a cap. "drip": strands that run down from under the shape. "melt": the shape becomes a thick liquid that runs out into a puddle. "erode": a noise eats into the shape' },
    speed: { v: 6, min: 0, max: 100, soft: [0, 30], help: 'how fast it goes, in % of the canvas height a second. At 0 it stands still as it is' },
    reach: { v: 18, min: 0.5, max: 200, soft: [2, 60], when: { mode: NOT_MELT }, help: 'how far it grows from the shape, or eats into it, in % of the canvas height' },
    scale: { v: 9, min: 5, max: 200, soft: [5, 40], when: { mode: NOT_MELT }, help: 'how large the pattern is that it grows along, in % of the canvas height: the distance between branches, stems or drips' },
    amount: { v: 0.35, min: 0.01, max: 1, when: { mode: ['coral', 'mushroom', 'drip', 'erode'] }, help: 'how thick and how many: thin branches or few spots at a low number' },
    up: { v: 0.5, min: 0, max: 1, when: { mode: ['coral', 'branches', 'mushroom'] }, help: 'how much it prefers to grow upwards' },
    avoid: { v: 0, min: 0, max: 1, fixed: true, port: false, when: { mode: GROWS }, help: 'how much what grows keeps away from itself: it slows down where something is in its way (in a hollow, near another branch), so branches stay apart. "branches" always has at least half of it' },
    smooth: { v: 0.5, min: 0, max: 1, fixed: true, port: false, when: { mode: NOT_MELT }, help: 'how much the surface is evened out every step: round and soft at a high number, finer and rougher at a low one' },
    seed: { v: 0, min: 0, max: 1000, step: 1, fixed: true, port: false, when: { mode: NOT_MELT }, help: 'another number is another pattern' },
    tint: { tab: 'Colour', v: [1, 0.361, 0.2], fixed: true, port: false, when: { mode: GROWS }, help: 'the colour of what has grown' },
    tintAmount: { tab: 'Colour', label: 'tint amount', v: 0, min: 0, max: 1, fixed: true, port: false, when: { mode: GROWS }, help: 'how much of that colour what has grown gets, more the further from the shape. At 0 it has the colour of the shape' },
    resolution: { v: '96', choice: ['32', '48', '64', '96', '128', '192'], fixed: true, help: 'how many cells the box has each way: more is sharper, and eight times the work for twice the number' },
    width: { tab: 'Box', v: 100, min: 5, max: 400, soft: [20, 200], fixed: true, port: false, help: 'how wide the box of cells is, in % of the canvas height: no larger than what grows needs' },
    height: { tab: 'Box', v: 100, min: 5, max: 400, soft: [20, 200], fixed: true, port: false, help: 'how high the box is, in % of the canvas height' },
    depth: { tab: 'Box', v: 100, min: 5, max: 400, soft: [20, 200], fixed: true, port: false, help: 'how deep the box is, in % of the canvas height' },
  },
  out,
  inside: 'made',
};
const FIXED = ['mode', 'avoid', 'smooth', 'seed', 'tint', 'tintAmount', 'resolution', 'width', 'height', 'depth'];
export function growInside(params) {
  const w = (k) => word(GROW, params, k);
  return keep('grow', FIXED.map((k) => JSON.stringify(w(k))), () => {
    const g = sketch(), mode = w('mode'), box = { resolution: w('resolution'), width: w('width'), height: w('height'), depth: w('depth') };
    const noise = (seed, low = -1) => ({ params: { basis: 'simplex', unit: '%', speed: 0, layers: '1', low, high: 1, seed: +w('seed') * 2 + seed } });
    const ON = { von: 'density' }, FAR = { von: 'distance', vto: 'density' };
    g.put('in', 0, 1, 'subin', { ports: GROW.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(GROW) });
    const done = (from, col) => { g.put('out', col, 1, 'subout', { ports: [{ name: 'out' }] }); g.wire(from, 'out', 'out'); return { nodes: g.nodes, wires: g.wires }; };
    if (mode === 'melt') {
      g.put('grow', 1, 1, 'volumegrow', { params: { mode, ...box } }); g.wire(['in', 'volume'], 'grow', 'volume'); g.wire(['in', 'floor'], 'grow', 'floor'); g.knob('speed', 'grow');
      return done('grow', 2);
    }
    g.put('begin', 1, 1, 'blockbegin', { block: 'end' }); g.wire(['in', 'volume'], 'begin', 'init');
    // A Remap on a row "density", and the product of two such rows.
    const remap = (id, col, row, from, fromLow, fromHigh, toLow, toHigh, more = ON) => { g.put(id, col, row, 'remap', { params: { ...more, fromLow, fromHigh, toLow, toHigh } }); g.wire(from, id, 'source'); };
    const times = (id, col, row, a, b) => { g.put(id, col, row, 'math', { params: { ...ON, op: 'multiply' } }); g.wire(a, id, 'a'); g.wire(b, id, 'b'); return id; };
    if (mode === 'erode') {
      g.put('noise1', 1, 2, 'noise', noise(3, 0)); g.knob('scale', 'noise1');
      remap('spots', 2, 2, ['noise1', 'volume'], 0, 1, 0, 1);
      g.knob('amount', 'spots', 'fromLow', [1, -0.2]); g.knob('amount', 'spots', 'fromHigh', [1, 0.6]); g.knob('speed', 'spots', 'toHigh', [0, 1 / 60]);
      remap('near', 2, 0, ['in', 'volume'], 0, 1, 0, 1, FAR);
      g.knob('reach', 'near', 'fromLow', [0, -1]); g.knob('reach', 'near', 'fromHigh', [0, -0.8]);
      times('here', 3, 2, 'spots', 'near');
      g.put('grow', 4, 1, 'math', { params: { op: 'add', von: 'distance' } }); g.wire('begin', 'grow', 'a'); g.wire('here', 'grow', 'b');
      g.put('keep', 5, 1, 'volumecombine', { params: { mode: 'intersect' } }); g.wire('grow', 'keep', 'a'); g.wire(['in', 'volume'], 'keep', 'b');
      g.put('end', 6, 1, 'blockend', { params: { type: 'volume', keep: 'distance', smooth: w('smooth'), ...box } }); g.wire('keep', 'end', 'source');
      return done('end', 7);
    }
    // The pattern: 0 to 1, where it grows. And the end: 1 near the first shape, 0 where it stops.
    if (mode === 'coral') {
      g.put('noise1', 1, 2, 'noise', noise(3)); g.put('noise2', 1, 3, 'noise', noise(8)); g.knob('scale', 'noise1'); g.knob('scale', 'noise2');
      g.put('abs1', 2, 2, 'function', { params: { ...ON, mode: 'abs' } }); g.wire(['noise1', 'volume'], 'abs1', 'source');
      g.put('abs2', 2, 3, 'function', { params: { ...ON, mode: 'abs' } }); g.wire(['noise2', 'volume'], 'abs2', 'source');
      g.put('both', 3, 2, 'math', { params: { ...ON, op: 'max' } }); g.wire('abs1', 'both', 'a'); g.wire('abs2', 'both', 'b');
      remap('pattern', 4, 2, 'both', 0, 1, 1, 0); g.knob('amount', 'pattern', 'fromLow', [0, 0.1]); g.knob('amount', 'pattern', 'fromHigh', [0, 0.5]);
      remap('ends', 4, 0, ['in', 'volume'], 0, 1, 1, 0, FAR); g.knob('reach', 'ends', 'fromLow', [0, 0.55]); g.knob('reach', 'ends', 'fromHigh');
    } else if (mode === 'branches') {
      g.put('noise1', 1, 2, 'noise', noise(3, 0)); g.knob('scale', 'noise1');
      remap('pattern', 4, 2, ['noise1', 'volume'], 0, 1, 0.35, 1);
      remap('ends', 4, 0, ['in', 'volume'], 0, 1, 1, 0, FAR); g.knob('reach', 'ends', 'fromLow', [0, 0.8]); g.knob('reach', 'ends', 'fromHigh');
    } else if (mode === 'mushroom') {
      // How far from the first shape, as a part of "reach": the stem below 0.55, the cap from 0.75.
      remap('far', 1, 0, ['in', 'volume'], 0, 1, 0, 1, FAR); g.knob('reach', 'far', 'fromHigh');
      g.put('noise1', 1, 2, 'noise', noise(3, 0)); g.knob('scale', 'noise1');
      g.put('foot', 2, 2, 'volumelookup', { params: { at: 'on the shape' } }); g.wire(['noise1', 'volume'], 'foot', 'volume'); g.wire(['in', 'volume'], 'foot', 'shape');
      // A spot is where the noise comes within "amount" of 1; the cap lets more of it through.
      remap('spot', 3, 2, 'foot', 0, 1, -1, 0); g.nodes.spot.params.limit = 'none'; g.knob('amount', 'spot', 'fromLow', [1, 0]);
      remap('cap', 2, 3, 'far', 0.55, 0.75, 0.45, 1.3);
      g.put('wider', 3, 3, 'math', { params: { ...ON, op: 'add' } }); g.wire('spot', 'wider', 'a'); g.wire('cap', 'wider', 'b');
      remap('pattern', 4, 2, 'wider', 0, 0.17, 0, 1);
      remap('ends', 4, 0, 'far', 0.85, 1, 1, 0);
    } else {
      g.put('noise1', 1, 2, 'noise', noise(3, 0)); g.knob('scale', 'noise1');
      g.put('column', 2, 2, 'volumelookup', { params: { at: 'one height' } }); g.wire(['noise1', 'volume'], 'column', 'volume');
      remap('pattern', 4, 2, 'column', 0, 1, 0, 1); g.knob('amount', 'pattern', 'fromLow', [1, 0.4]); g.knob('amount', 'pattern', 'fromHigh', [1, 0.6]);
      // Every column its own length: a part of "reach" that goes by the noise.
      g.put('dice', 2, 3, 'math', { params: { ...ON, op: 'multiply', value: 37 } }); g.wire('column', 'dice', 'a');
      g.put('part', 3, 3, 'function', { params: { ...ON, mode: 'fract' } }); g.wire('dice', 'part', 'source');
      remap('length', 4, 3, 'part', 0, 1, 0.3, 1);
      remap('far', 1, 0, ['in', 'volume'], 0, 1, 0, 1, FAR); g.knob('reach', 'far', 'fromHigh');
      g.put('along', 3, 0, 'math', { params: { ...ON, op: 'divide' } }); g.wire('far', 'along', 'a'); g.wire('length', 'along', 'b');
      remap('ends', 4, 0, 'along', 0.85, 1, 1, 0);
    }
    // Only at the surface: further out the pattern would dent the distance, and a soft shadow shows that as wisps.
    const cell = Math.max(+w('width'), +w('height'), +w('depth')) / +w('resolution');
    remap('skin', 4, 1, 'begin', cell * 2, cell * 4, 1, 0, FAR);
    let rate = times('here', 5, 2, 'pattern', times('at', 5, 0, 'ends', 'skin'));
    // Which way it faces. Coral and branches go by what has grown, a mushroom by the first shape, a drip only hangs under it.
    if (mode === 'drip') {
      g.put('faces', 4, 4, 'volumemeasure', { params: { measure: 'from above' } }); g.wire(['in', 'volume'], 'faces', 'volume');
      remap('upward', 5, 4, 'faces', 0.3, 0.4, 1, 0);
    } else {
      g.put('faces', 4, 4, 'volumemeasure', { params: { measure: 'from above' } }); g.wire(mode === 'mushroom' ? ['in', 'volume'] : 'begin', 'faces', 'volume');
      remap('upward', 5, 4, 'faces', 0.5, 1, 1, 1);
      if (mode === 'mushroom') g.knob('up', 'upward', 'toLow', [1, 0]); else g.knob('up', 'upward', 'toHigh', [1, 2]);
    }
    rate = times('much', 6, 2, rate, 'upward');
    // Room: slower where what has grown is in its own way.
    const shy = mode === 'branches' ? 0.5 + 0.5 * w('avoid') : +w('avoid');
    if (shy > 0) {
      g.put('crowd', 4, 5, 'volumemeasure', { params: { measure: 'hollow' } }); g.wire('begin', 'crowd', 'volume'); g.knob('scale', 'crowd', 'radius', [0, 0.7]);
      remap('room', 5, 5, 'crowd', 0.04, 0.3, 1, 1 - shy);
      rate = times('free', 7, 2, rate, 'room');
    }
    g.put('pace', 8, 2, 'math', { params: { ...ON, op: 'multiply' } }); g.wire(rate, 'pace', 'a'); g.knob('speed', 'pace', 'value', [0, 1 / 60]);
    g.put('grow', 9, 1, 'math', { params: { op: 'subtract', von: 'distance' } }); g.wire('begin', 'grow', 'a'); g.wire('pace', 'grow', 'b');
    g.put('keep', 10, 1, 'volumecombine'); g.wire('grow', 'keep', 'a'); g.wire(['in', 'volume'], 'keep', 'b');
    g.put('end', 11, 1, 'blockend', { params: { type: 'volume', keep: 'distance', smooth: w('smooth'), ...box } }); g.wire('keep', 'end', 'source');
    if (!(w('tintAmount') > 0)) return done('end', 12);
    // The tint: the colour of "tint" where it has grown, more the further from the first shape.
    remap('grown', 11, 0, ['in', 'volume'], 0, 1, 0, w('tintAmount'), FAR); g.knob('reach', 'grown', 'fromHigh', [0, 0.6]);
    g.put('paint', 12, 1, 'rampgen', { params: { ...ON, vto: 'colour', low: w('tint'), high: w('tint') } }); g.wire('end', 'paint', 'source'); g.wire('grown', 'paint', 'mask');
    return done('paint', 13);
  });
}
