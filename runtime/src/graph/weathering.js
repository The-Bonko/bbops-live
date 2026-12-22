// bbops live — Weathering: a recipe (recipes.js) of the surface nodes (surfacespace.js) for rust that runs down a shape.
//
// The blocks: a Surface Flow lets what starts at the edges (or the top, or the hollows), broken up into spots, run down
// in streaks; a Surface Filter softens it over the shape; a Volume Combine puts the world around it; a Volume Surface shows the layer; a Blend lays the rust over
// the colour of the shape; a Surface makes it rough there; a Light and a Shade light it.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };

export const WEATHERING = {
  moves: true,
  group: 'Recipes', title: 'Weathering', also: ['Rust', 'Rust streaks', 'Drips', 'Grime', 'Aged', 'Worn', 'Dirty', 'Stains', 'Decay', 'Patina', 'Corrosion', 'Old metal'],
  help: 'Rust that starts at the edges of a shape and runs down it in streaks, lit. Wire the shape into "volume": a Mesh In, a Shape 3D, an Extrude; a floor goes into "world". It grows with the time; "age" says how far. ' +
    '"layer" is the mask of the rust, for a look of your own; "surface" goes into a Shade of your own. Inside are a Surface Flow, a Surface Filter, a Volume Surface, a Blend, a Surface, a Light and a Shade: press I to see them, and "Make editable" to change more.',
  uses: ['an old machine part with rust under its edges', 'letters of iron that have stood in the rain', 'a model that ages while you look'],
  in: [{ name: 'volume', type: 'volume', help: 'the shape that rusts: a Mesh In, a Shape 3D, an Extrude' },
    { name: 'world', type: 'volume', help: 'what stands around it and does not rust, such as a floor: it is lit and throws shadows with it' },
    { name: 'camera', type: 'camera', help: 'a Camera to look through; without one you look straight from the front' },
    { name: 'light', type: 'light', help: 'more lamps, beside its own' }],
  types: { out: 'color', surface: 'surface', layer: { type: 'mono', label: 'mask' } },
  params: {
    length: { v: 260, min: 1, max: 4000, soft: [10, 800], help: 'how far the streaks run down, in pixels' },
    speed: { v: 90, min: 0, max: 2000, soft: [0, 400], help: 'how fast it runs down, in pixels a second' },
    amount: { v: 0.4, min: 0, max: 1, help: 'how much of the edges starts to rust' },
    spots: { v: 30, min: 1, max: 2000, soft: [5, 200], help: 'how large the patches of rust are, in pixels' },
    soft: { v: 4, min: 0, max: 100, soft: [0, 30], help: 'how soft the rust is at its edges, in pixels' },
    from: { tab: 'Rust', v: 'edges', choice: ['edges', 'top', 'hollows'], fixed: true, help: 'where it starts: the ridges, what faces up, or the corners' },
    colour: { tab: 'Rust', v: [0.42, 0.16, 0.06], port: false, fixed: true, help: 'the colour of the rust' },
    light: { tab: 'Light', v: -35, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from behind, 90 from the front' },
    strength: { tab: 'Light', v: 2.5, min: 0, max: 10, help: 'how bright the light is' },
  },
  out: { out: out.out, surface: out.out, layer: out.out },
  inside: 'made',
};
export function weathering(params) {
  const w = (k) => word(WEATHERING, params, k);
  return keep('weathering', ['from', 'colour'].map((k) => JSON.stringify(w(k))), () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: WEATHERING.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(WEATHERING) });
    g.put('run', 1, 0.6, 'surfaceflow', { params: { from: w('from'), breakup: 1, vary: 0.6 } }); g.wire(['in', 'volume'], 'run', 'volume');
    g.knob('length', 'run'); g.knob('speed', 'run'); g.knob('amount', 'run', 'cover'); g.knob('spots', 'run', 'scale');
    g.put('soften', 2, 0.6, 'surfacefilter', { params: { mode: 'blur' } }); g.wire('run', 'soften', 'volume'); g.knob('soft', 'soften', 'radius');
    g.put('all', 3, -0.6, 'volumecombine'); g.wire('soften', 'all', 'a'); g.wire(['in', 'world'], 'all', 'b');
    g.put('look', 3, 0.6, 'volumesurface', { params: { steps: '256', grid: 'picture' } }); g.wire('all', 'look', 'volume'); // (enough steps for a ray that skims a letter to reach the floor behind it)
    g.wire(['in', 'camera'], 'look', 'camera');
    g.put('rust', 3, 2.2, 'colour', { params: { colour: w('colour') } });
    g.put('over', 4, 1.4, 'blend'); g.wire(['look', 'color'], 'over', 'a'); g.wire('rust', 'over', 'b'); g.wire(['look', 'layer'], 'over', 'mask');
    g.put('skin', 5, 0.6, 'surface', { params: { rough: 0.35 } }); g.wire(['look', 'surface'], 'skin', 'surface'); g.wire('over', 'skin', 'source'); g.wire(['look', 'layer'], 'skin', 'roughMap');
    g.put('sun', 5, 2.4, 'lightsrc', { params: { kind: 'sun', elevation: 40 } }); g.wire(['in', 'light'], 'sun', 'lights'); g.knob('light', 'sun', 'angle'); g.knob('strength', 'sun', 'intensity');
    g.put('shade', 6, 0.6, 'shade', { params: { edges: 'smooth', tone: 'film', environment: [0.2, 0.21, 0.23], ambient: 0.5 } }); g.wire(['skin', 'surface'], 'shade', 'surface'); g.wire(['sun', 'light'], 'shade', 'light'); g.wire('all', 'shade', 'world');
    g.put('out', 7, 0.6, 'subout', { ports: [{ name: 'out' }, { name: 'surface' }, { name: 'layer' }] }); g.wire('shade', 'out', 'out'); g.wire(['skin', 'surface'], 'out', 'surface'); g.wire(['look', 'layer'], 'out', 'layer');
    return { nodes: g.nodes, wires: g.wires };
  });
}
