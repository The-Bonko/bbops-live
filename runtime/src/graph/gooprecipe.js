// bbops live — Goop: a recipe (recipes.js) that melts points into one soft shape and puts it in a studio.
//
// The blocks: a Points to Volume with "as: goop" makes a ball of every point and lets balls that come close melt; a Studio
// Look puts that on a floor in soft light. So anything that gives points becomes goop: a Pattern, letters as points, the
// points of a simulation.

import { keep, knobs, sketch } from './made.js';
// (The names of the materials are written out here: importing volume.js would close a circle of imports through subnet.js.)

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };

export const GOOP = {
  group: 'Recipes', title: 'Goop', also: ['Metaballs', 'Blobs', 'Melt', 'Lava lamp', 'Slime', 'Liquid shape', 'Soft shapes', 'Womp', 'Smooth union', 'Metaball'],
  help: 'Melts points into one soft shape, lit in a studio: wire points into "points" (a Pattern, a Text to Points, the points of a simulation). Every point is a ball as large as the point, and balls that come close flow into each other, with their colours. ' +
    '"smooth" says how far they melt. Inside are a Points to Volume ("as: goop") and a Studio Look: press I to see them, and "Make editable" to change more. "volume" gives the shape itself, for a Volume Combine with other shapes.',
  uses: ['a lava lamp of letters', 'the points of a fluid as one glossy blob', 'balls that melt on the beat'],
  in: [{ name: 'points', type: 'points', help: 'the points that become goop: each a ball of its own size and colour' },
    { name: 'camera', type: 'camera', help: 'a Camera to look through; without one you look straight from the front' },
    { name: 'light', type: 'light', help: 'more lamps, beside the one of the studio' }],
  types: { out: 'color', surface: 'surface', volume: 'volume' },
  params: {
    smooth: { v: 10, min: 0.1, max: 200, soft: [1, 40], help: 'how far the balls melt into each other, in pixels' },
    size: { v: 1, min: 0, max: 20, soft: [0, 4], help: 'makes every ball larger or smaller' },
    floor: { v: 80, min: -100, max: 200, soft: [40, 100], help: 'how low the floor lies, in % of the canvas height' },
    strength: { v: 2.3, min: 0, max: 10, soft: [0, 5], help: 'how bright the lamp is' },
    fill: { v: 0.5, min: 0, max: 3, soft: [0, 1.5], help: 'how much soft light comes from all around' },
    material: { tab: 'Goop', v: 'soft plastic', choice: ['none', 'clay', 'soft plastic', 'chrome', 'glass'], fixed: true, help: 'what the goop is made of' },
    color: { tab: 'Goop', v: 'points', choice: ['points', 'none'], fixed: true, help: '"points": the colours of the points, flowing into each other. "none": plain' },
    resolution: { tab: 'Goop', v: '96', choice: ['64', '96', '128', '192'], fixed: true, help: 'how many cells the box of the goop has each way: more is sharper and heavier' },
    slices: { tab: 'Goop', v: '32', choice: ['16', '32', '64'], fixed: true, help: 'how many layers of that box one point reaches: raise it with "resolution", or when large balls are cut off in depth' },
    room: { tab: 'Goop', v: 80, min: 10, max: 400, soft: [30, 150], fixed: true, port: false, help: 'how large the box is that holds the goop, in % of the canvas height: what goes out of it is cut off' },
    ground: { tab: 'Goop', v: [0.9255, 0.8863, 0.9216], port: false, fixed: true, help: 'the colour of the floor' },
  },
  out: { out: out.out, surface: out.out, volume: out.out },
  inside: 'made',
};
export function goopLook(params) {
  const w = (k) => word(GOOP, params, k);
  return keep('goop', ['material', 'color', 'resolution', 'slices', 'room', 'ground'].map((k) => JSON.stringify(w(k))), () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: GOOP.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(GOOP) });
    g.put('melt', 1, 1, 'pointstovolume', { params: { as: 'goop', tint: w('color'), material: w('material'), resolution: w('resolution'), slices: w('slices'), band: 30, width: w('room'), height: w('room'), depth: w('room') } });
    g.wire(['in', 'points'], 'melt', 'points'); g.knob('smooth', 'melt'); g.knob('size', 'melt', 'scale');
    g.put('look', 2, 1, 'studiolook', { params: { smooth: 'soft', ground: w('ground') } }); g.wire('melt', 'look', 'volume'); g.wire(['in', 'camera'], 'look', 'camera'); g.wire(['in', 'light'], 'look', 'light');
    g.knob('floor', 'look'); g.knob('strength', 'look'); g.knob('fill', 'look');
    g.put('out', 3, 1, 'subout', { ports: [{ name: 'out' }, { name: 'surface' }, { name: 'volume' }] }); g.wire('look', 'out', 'out'); g.wire(['look', 'surface'], 'out', 'surface'); g.wire('melt', 'out', 'volume');
    return { nodes: g.nodes, wires: g.wires };
  });
}
