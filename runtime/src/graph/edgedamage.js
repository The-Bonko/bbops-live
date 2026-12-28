// bbops live — Edge Damage: a recipe (recipes.js) that breaks pieces out of the edges of a solid, made of three blocks.
//
// What was the node Volume Damage (volume.js), opened up (plan/heavy-nodes-as-recipes-28-dec-2026.md):
//
//   Volume Measure "edges"    how much of an edge every place is: 0 on a flat side and in a fold, 1 on a right angle
//   Math on its density       times the density of "mask": only where that is
//   Remap on its density      "amount" moves where an edge starts to count, so more or less of the edges breaks
//   Volume Noise "ridged"     the bites: scoops of a noise in space with sharp crests between them, as stone breaks
//   Volume Combine            subtract the bites, "only" by the density of the mask (the measured edges)
//
// It is still one sum of distances in the kernel, as the node was: flatten() folds the recipe away before anything is
// built. Old graphs keep the node Volume Damage, which is hidden now and draws what it drew.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '' };
const word = (params, k) => { const p = EDGEDAMAGE.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
// How far the measured edges go from "counts not at all" to "counts whole", once Remapped: the cut fades in over that.
const SOFT = 2;

export const EDGEDAMAGE = {
  group: 'Recipes', title: 'Edge Damage', rule: 'scene', added: '2026-12-28', topics: ['3D>volumedisplace', 'Recipes'], after: ['volumesurface', 'studiolook'],
  icon: '<path d="M4 5h9l1 3 3-1 1 4 2 1v8H4z"/><path d="M14 8l-1 4 3 1 2-2"/>',
  also: ['Volume Damage', 'Damage', 'Chip', 'Chipped', 'Broken Edges', 'Bites', 'Crumble', 'Erode', 'Wear', 'Old stone', 'Hewn', 'Concrete'],
  help: 'Breaks pieces out of the edges of a solid: a block becomes an old stone, letters look hewn. Flat sides stay whole, and the outline and the shadows change with it. Put it between a Shape 3D, an Extrude or a Volume Combine and a Volume Surface, and wire it into "world" of a Shade for shadows and mirrors. ' +
    'Inside are a Volume Measure on "edges" (where the edges are), a Math (only inside "mask"), a Remap (how much of them counts), a Volume Noise (the bites) and a Volume Combine that cuts the bites out only where the edges are: press I to see them, and "Make editable" to cut with a shape of your own. ' +
    'With a "colour" the broken faces get it, as what lies under the paint.',
  uses: ['a block that becomes an old stone, with chips out of its corners', 'hewn letters whose broken faces show another colour'],
  in: [{ name: 'volume', type: 'volume', help: 'the solid whose edges break' },
    { name: 'mask', type: 'volume', help: 'where the edges may break: only inside this solid, a hidden Shape 3D over one end. Its rim is sharp: a Volume Blur on "density" in front of it makes it soft. Without it everywhere' }],
  types: { out: 'volume' },
  params: {
    amount: { v: 0.6, min: 0, max: 1, help: 'how much of the edges is broken: at 0 nothing, at 1 nearly all of it' },
    reach: { v: 6, min: 0.2, max: 40, soft: [0.5, 12], help: 'how far from an edge a bite can reach, in % of the canvas height. Keep it below half of how thick the shape is' },
    scale: { v: 16, min: 1, max: 400, soft: [3, 60], help: 'how large the bites are, in % of the canvas height' },
    rough: { v: -0.2, min: -1, max: 1, soft: [-0.6, 0.3], help: 'how much of the noise is bite: more gives larger chips with thinner crests between them' },
    seed: { v: 0, min: 0, max: 1000, step: 1, help: 'another number breaks other pieces' },
    layers: { tab: 'Look', v: '3', choice: ['1', '2', '3'], fixed: true, help: 'how rough the broken faces are: more is rougher and costs more' },
    colour: { tab: 'Look', v: 'as the shape', choice: ['as the shape', 'own colour'], fixed: true, help: 'the colour of the broken faces: that of the shape, or "inside"' },
    inside: { tab: 'Look', show: { colour: ['own colour'] }, v: [0.867, 1, 0.459], port: false, fixed: true, help: 'for "own colour": the colour that comes out under the paint' },
  },
  presets: [
    { name: 'Old stone', help: 'chips out of every corner, as a step that was walked on for a century', params: {} },
    { name: 'Hewn', help: 'large flat breaks, as cut with a chisel', params: { amount: 0.75, reach: 8, scale: 30, rough: -0.1, layers: '1' } },
    { name: 'Crumbled', help: 'small rough bites all along the edges', params: { amount: 0.85, reach: 3.5, scale: 7, rough: -0.15 } },
    { name: 'Painted', help: 'a few chips that show a lime colour under the paint', params: { amount: 0.45, colour: 'own colour' } },
  ],
  out,
  inside: 'made',
};

export function edgeDamage(params) {
  const layers = word(params, 'layers'), colour = word(params, 'colour'), inside = word(params, 'inside');
  return keep('edgedamage', [layers, colour, JSON.stringify(inside)], () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: EDGEDAMAGE.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(EDGEDAMAGE) });
    // Where the edges are, and how much of them counts: "amount" 0 lets only what is sharper than a right angle count.
    g.put('edges', 1, 2, 'volumemeasure', { params: { measure: 'edges' } }); g.wire(['in', 'volume'], 'edges', 'volume'); g.knob('reach', 'edges', 'radius');
    // (a mask is its density: 1 inside. Nothing wired: 1 everywhere)
    g.put('where', 2, 2.6, 'math', { params: { von: 'density', vto: 'same', op: 'multiply' } }); g.wire('edges', 'where', 'a'); g.wire(['in', 'mask'], 'where', 'b');
    g.put('counts', 3, 2, 'remap', { params: { von: 'density', vto: 'same' } }); g.wire('where', 'counts', 'source');
    // (the middle of that range is where the cut begins: at 1.05 - amount, so at 0 not even a right angle breaks)
    g.knob('amount', 'counts', 'fromLow', [1.05 - SOFT / 2, 0.05 - SOFT / 2]); g.knob('amount', 'counts', 'fromHigh', [1.05 + SOFT / 2, 0.05 + SOFT / 2]);
    // The bites: where the folded noise is high, so scoops with sharp crests between them.
    g.put('bites', 1, 0, 'volumenoise', { params: { noise: 'simplex', type: 'ridged', range: 'full', bound: 'tight', layers, ...(colour === 'own colour' ? { colour: inside } : null) } });
    for (const k of ['scale', 'seed']) g.knob(k, 'bites'); g.knob('rough', 'bites', 'level');
    // The density of the edges can go from 0 to 1 over a sixth of the reach (it is three times a mean of six over the
    // reach), and over SOFT of that once Remapped.
    g.put('cut', 4, 1, 'volumecombine', { params: { mode: 'subtract', only: 'by the density of the mask' } });
    g.wire(['in', 'volume'], 'cut', 'a'); g.wire('bites', 'cut', 'b'); g.wire('counts', 'cut', 'mask'); g.knob('reach', 'cut', 'spread', [0, 1 / 6]); // (a sixth of the reach: 1 at the 6 it starts with, which the cut had before its wire worked)
    g.put('out', 5, 1, 'subout', { ports: [{ name: 'out' }] }); g.wire('cut', 'out', 'out');
    return { nodes: g.nodes, wires: g.wires };
  });
}
