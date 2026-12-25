// bbops live — Studio Look: a recipe (recipes.js) that puts shapes in a photo studio: a floor, one soft lamp, a soft box
// to mirror, a soft shadow, darker seams where shapes meet, and light that adds up as film.
//
// The blocks: a Shape 3D is the floor; a Volume Combine puts the shapes on it; a Volume Surface shows them; a Studio Light
// is what a glossy shape mirrors; a Light is the lamp; a Shade lights it all, with "occlusion" and "bounce".

import { keep, knobs, sketch } from './made.js';
const GROUND = [0.9255, 0.8863, 0.9216]; // the light ground of the house (HOUSE in nodes.js)

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };

export const STUDIOLOOK = {
  group: 'Recipes', title: 'Studio Look', also: ['Studio', 'Photo studio', 'Product shot', 'Packshot', 'Soft light', 'Clay render', 'Ambient occlusion', 'Floor', 'Backdrop', 'Render'],
  help: 'Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow. Wire the shapes into "volume": a Shape 3D, an Extrude, a Points to Volume, a Volume Combine. ' +
    'It gives the picture; "surface" goes into a Shade of your own. A shape with a colour of its own keeps it. Inside are a Shape 3D (the floor), a Volume Combine, a Volume Surface, a Studio Light, a Light and a Shade: press I to see them, and "Make editable" to change more.',
  uses: ['a logo in clay on a coloured floor', 'goop that melts, lit as a product', 'the first look at any shape you make'],
  in: [{ name: 'volume', type: 'volume', help: 'the shapes that stand in the studio' },
    { name: 'camera', type: 'camera', help: 'a Camera to look through; without one you look straight from the front' },
    { name: 'light', type: 'light', help: 'more lamps, beside its own' }],
  types: { out: 'color', surface: 'surface' },
  params: {
    floor: { v: 80, min: -100, max: 200, soft: [40, 100], help: 'how low the floor lies, in % of the canvas height' },
    strength: { v: 1.9, min: 0, max: 10, soft: [0, 5], help: 'how bright the lamp is' },
    softness: { v: 0.3, min: 0, max: 1, help: 'how soft the shadows are' },
    fill: { v: 0.4, min: 0, max: 3, soft: [0, 1.5], help: 'how much soft light comes from all around: more is flatter and brighter, less is darker in the shadows' },
    occlusion: { v: 1, min: 0, max: 4, soft: [0, 2], help: 'how dark the seams are where shapes meet, and every fold' },
    ground: { tab: 'Studio', v: GROUND, port: false, fixed: true, help: 'the colour of the floor' },
    studio: { tab: 'Studio', v: 'white room', choice: ['white room', 'soft box', 'two strips', 'ring light', 'sky and horizon'], fixed: true, help: 'the room around the shapes: what a glossy shape mirrors, and where the soft light from all around comes from. A white room with a soft box overhead, one soft box in a dark room, two strips, a ring of light, or a sky' },
    mirror: { tab: 'Studio', v: 1, min: 0, max: 5, soft: [0, 3], help: 'how bright that studio is in what mirrors it' },
    bounce: { tab: 'Studio', v: 0.6, min: 0, max: 3, soft: [0, 1], help: 'how much light the shapes and the floor throw on each other' },
    detail: { tab: 'Studio', v: 'full', choice: ['full', 'fine'], fixed: true, help: 'how fine the picture is worked out: "fine" is twice as fine each way again, for the cleanest edges, and costs about four times as much. (The studio already works a project out twice as fine)' },
    cache: { tab: 'Studio', v: 'none', choice: ['none', '96', '128', '192'], fixed: true, help: 'keeps the shape in a box of that many cells each way, worked out once per picture. For a shape that is heavy and moves (a Volume Repeat with "smooth", a warp, many joins): the light then reads the box and not the whole chain, which is many times faster. It is as sharp as its cells: set "smooth" to soft with it' },
    smooth: { tab: 'Studio', v: 'sharp', choice: ['sharp', 'soft'], fixed: true, help: 'how the surface finds which way it faces: "soft" for shapes kept in cells, such as a Points to Volume' },
  },
  out: { out: out.out, surface: out.out },
  inside: 'made',
};
// A studio has no horizon: far away the floor goes over into the colour of the backdrop, and where there is no floor that
// colour stands. a: the lit picture, b: the depth of the surface in pixels; from 2.5 to 7 canvas heights away.
export const coveCode = (ground) => `let h: f32 = U.grid.y * U.cell;
let away: f32 = smoothstep(2.5 * h, 7.0 * h, b.x);
let back: vec3f = vec3f(${ground.map((v) => (+v).toFixed(4)).join(', ')});
return vec4f(mix(back, a.rgb + back * (1.0 - a.a), 1.0 - away), 1.0);`;
export function studioLook(params) {
  const w = (k) => word(STUDIOLOOK, params, k);
  return keep('studiolook', ['ground', 'studio', 'smooth', 'detail', 'cache'].map((k) => JSON.stringify(w(k))), () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: STUDIOLOOK.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(STUDIOLOOK) });
    g.put('floor', 1, 2, 'shape3d', { params: { shape: 'box', y: 80, width: 4000, height: 6, depth: 4000, colour: w('ground') } }); g.knob('floor', 'floor', 'y');
    g.put('all', 2, 1, 'volumecombine');
    if (w('cache') !== 'none') { g.put('kept', 1, 0.2, 'volumecache', { params: { resolution: w('cache') } }); g.wire(['in', 'volume'], 'kept', 'volume'); g.wire('kept', 'all', 'a'); } else g.wire(['in', 'volume'], 'all', 'a'); g.wire('floor', 'all', 'b');
    g.put('look', 3, 1, 'volumesurface', { params: { steps: '256', grid: w('detail') === 'fine' ? 'fine' : 'picture', ...(w('smooth') === 'soft' ? { normals: 'soft' } : null) } }); g.wire('all', 'look', 'volume'); g.wire(['in', 'camera'], 'look', 'camera');
    g.put('box', 3, 2.4, 'studiolight', { params: { kind: w('studio') } }); g.knob('mirror', 'box', 'intensity');
    g.put('lamp', 3, 3.6, 'lightsrc', { params: { x: -5, y: -60, height: 15, radius: 320, colour: [1.0, 0.97, 0.92] } }); g.wire(['in', 'light'], 'lamp', 'lights'); g.knob('strength', 'lamp', 'intensity'); g.knob('softness', 'lamp');
    g.put('shade', 4, 1, 'shade', { params: { edges: 'smooth', tone: 'film', gloss: 0.4, rough: 0.45, environment: [0.95, 0.93, 0.96], occlusionReach: 40, ambientFrom: 'around', softShadows: 'whole lamp', denoise: 1, matte: 1, glass: 'real', glassShadow: 'clear' } });
    g.wire(['look', 'surface'], 'shade', 'surface'); g.wire('all', 'shade', 'world'); g.wire('box', 'shade', 'around'); g.wire(['lamp', 'light'], 'shade', 'light');
    g.knob('fill', 'shade', 'ambient'); g.knob('occlusion', 'shade'); g.knob('bounce', 'shade');
    g.put('cove', 5, 1, 'kernel', { params: { code: coveCode(w('ground')) } }); g.wire('shade', 'cove', 'a'); g.wire(['look', 'depth'], 'cove', 'b');
    g.put('out', 6, 1, 'subout', { ports: [{ name: 'out' }, { name: 'surface' }] }); g.wire('cove', 'out', 'out'); g.wire(['look', 'surface'], 'out', 'surface');
    return { nodes: g.nodes, wires: g.wires };
  });
}
