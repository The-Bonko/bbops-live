// bbops live — Volume Trail: a recipe (recipes.js) in which a moving shape leaves the way it went behind, as a solid.
//
// The blocks: a block that keeps a volume (Block Begin and Block End, volumeblock.js). Every step what it held gets a
// little thinner (a Math on the distance), and the shape as it is now is joined to it (a Volume Combine). So the block
// holds a sculpture of where the shape has been, to look at from all sides, and its row "age" says how long ago each
// part was made: a Ramp on that row paints the trail from new to old.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };

export const VOLUMETRAIL = {
  group: 'Recipes', title: 'Volume Trail', also: ['Trail', 'History', 'Sweep', 'Smear', 'Motion sculpture', 'Time sculpture', 'Echo', 'Ribbon', 'Extrude along a path', 'Long exposure'],
  help: 'A moving shape leaves the way it went behind as a solid, in real 3D: wire a shape that moves into "shape" (a Shape 3D or an Extrude with an LFO on its place, a hand). "fade" lets the old part get thinner until it is gone; at 0 it stays for ever. ' +
    'The volume that comes out knows how old each part is: put a Ramp behind it with "on: age" and "to: colour" (and a Remap before it for the seconds). Inside are a Block Begin, a Math, a Volume Combine and a Block End: press I to see them, and "Make editable" to change more.',
  uses: ['a ball that draws a knot in the air', 'a letter that smears into a ribbon as it turns'],
  in: [{ name: 'shape', type: 'volume', help: 'the shape that moves: it is added to the trail at every step' }],
  types: { out: 'volume' },
  params: {
    fade: { v: 0.02, min: 0, max: 2, soft: [0, 0.3], help: 'how much thinner the old part gets every step, in % of the canvas height: 0 keeps it for ever' },
    join: { v: 4, min: 0, max: 100, soft: [0, 20], help: 'how round the shape flows into its trail, in pixels' },
    resolution: { v: '96', choice: ['48', '64', '96', '128', '192'], fixed: true, help: 'how many cells the box of the trail has each way: more is sharper and heavier' },
    room: { v: 90, min: 10, max: 400, soft: [30, 150], fixed: true, port: false, help: 'how large the box is that holds the trail, in % of the canvas height: what goes out of it is cut off' },
  },
  out,
  inside: 'made',
};
export function volumeTrail(params) {
  const w = (k) => word(VOLUMETRAIL, params, k);
  return keep('volumetrail', ['resolution', 'room'].map((k) => JSON.stringify(w(k))), () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: VOLUMETRAIL.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(VOLUMETRAIL) });
    g.put('begin', 1, 1, 'blockbegin', { block: 'end' }); g.wire(['in', 'shape'], 'begin', 'init');
    g.put('thin', 2, 1, 'math', { params: { op: 'add', von: 'distance' } }); g.wire('begin', 'thin', 'a'); g.knob('fade', 'thin', 'value');
    g.put('add', 3, 1, 'volumecombine', { params: { mode: 'smooth' } }); g.wire('thin', 'add', 'a'); g.wire(['in', 'shape'], 'add', 'b'); g.knob('join', 'add', 'smooth');
    g.put('end', 4, 1, 'blockend', { params: { type: 'volume', keep: 'distance', straighten: 'off', // (a distance that only gets a number added and a shape joined stays a distance)
       resolution: w('resolution'), width: w('room'), height: w('room'), depth: w('room') } }); g.wire('add', 'end', 'source');
    g.put('out', 5, 1, 'subout', { ports: [{ name: 'out' }] }); g.wire('end', 'out', 'out');
    return { nodes: g.nodes, wires: g.wires };
  });
}
