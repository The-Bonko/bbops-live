// bbops live — the node library, part "subnet". runtime/src/graph/nodes.js puts the parts together.

import { COMP_PLACE, compPixelAt } from '../nodekit.js';


export const SUBNET = {
  // A graph inside a node (subnet.js). The compiler folds these three away
  // before it builds anything, so they have no kernel text. What a Subnet and
  // its two end nodes look like is written on the nodes themselves.
  subnet: {
    net: true,
    group: 'Utility', title: 'Subnet', also: ['Group', 'Network', 'Subnetwork'],
    help: 'A graph inside a node. Enter or I dives in, U comes back out. Inside, the Input node on the left holds its inputs and the Output node on the right its outputs. ' +
      'Select a few nodes and press Ctrl+G to fold them into one.',
  },
  subin: {
    hidden: true,
    group: 'Utility', title: 'Input',
    help: 'What comes into this subnet from outside. Every port here is an input of the subnet; a green one is a parameter the subnet shows as a slider. ' +
      'Drag a wire from "+" to an input or onto a slider to make a new one.',
  },
  subout: {
    hidden: true, keeps: true,
    group: 'Utility', title: 'Output',
    help: 'What leaves this subnet. Every port here is an output of the subnet. Drop a wire on "+" to make a new one.',
  },

  // A comp of the project as a node: an instance (graph/instances.js). The comp is built once, however many nodes show
  // it; each node has its own numbers, its own time and its own memory. The runtime works it out in a raster of its
  // own and lends that picture to the kernels here; the four hidden numbers say how large it is.
  comp: {
    group: 'Utility', title: 'Comp', also: ['Instance', 'Precomp', 'Nested', 'Reference', 'Symbol', 'Component'], moves: true, gizmo: { kind: 'comp' },
    help: 'Shows another comp of this project, as it is there: change that comp and every node that shows it changes along. The comp is built once, however often it is used. ' +
      'Each Comp node has its own time, which begins when the node comes into view, its own memory for what the comp simulates, and its own values for the sliders the comp puts outside (the green ports of the Input node at its top level). ' +
      'A comp in a smaller format stands in the middle, at its own size. With "in" it stands in a mask of a Layout: it takes the size of that mask and sets itself out in it, or it is scaled to fit.',
    types: { out: 'color', mask: { type: 'mono', label: 'mask' } },
    params: {
      comp: { v: '', text: true, fixed: true, wire: false, hidden: true, help: 'the comp to show: its name in the list of comps' },
      memory: { v: 'restart', choice: ['restart', 'resume', 'continue', 'freeze'], fixed: true,
        help: 'What it does while nobody sees it (behind a Scenes that shows another scene). restart: it stands still, gives its memory back and starts again when it comes back. ' +
          'resume: it stands still, keeps its memory and goes on where it was. continue: it goes on working unseen. freeze: it stands still and keeps its last picture as well, ready to show at once.' },
      start: { v: 0, min: 0, max: 600, soft: [0, 10], port: false, wire: false, help: 'seconds it waits, after it came into view, before its own time begins. Until then it shows nothing. Give twelve buttons twelve numbers and they come in one after another' },
      ...COMP_PLACE,
      cw: { v: 0, hidden: true }, ch: { v: 0, hidden: true }, tw: { v: 0, hidden: true }, th: { v: 0, hidden: true },
    },
    out: { out: (c) => `  return ${compPixelAt(c)}(p);`, mask: (c) => `  return vec4f(${compPixelAt(c)}(p).a);` },
    uses: ['twelve buttons from one design, each with its own numbers', 'a title or a background that several screens share'],
  },
  // Internal: the picture a comp gives, kept as large as its raster, for the comps that show it (instances.js).
  compout: {
    hidden: true, keeps: true, group: 'Utility', title: 'Comp picture', help: 'The picture of a comp, kept for the nodes that show it.',
    in: [{ name: 'source', type: 'color' }], types: { out: 'color' },
    hold: { prec: 'f16', scale: () => 1, steps: [{ to: '', full: 'one', body: (c) => `  return ${c.in('source')};` }] },
    out: { out: (c) => `  return ${c.grid}At(p);` },
  },
};
