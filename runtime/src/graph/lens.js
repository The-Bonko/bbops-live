// bbops live — Lens: a recipe (recipes.js) that shows, under the pointer, what a picture is made of.
//
// The blocks: a Pointer says where the mouse is and whether it is over the canvas; a Falloff around it is the round
// window (only while the pointer is in); a Mix shows the field ("under") through that window and the picture around
// it; a Kernel draws a thin rim where the window fades. With "strength" at 0 it is the picture as it came.
//
// On the home a demo with a Lens can be stepped into (home/stepin.js): the home hands its mouse to this Pointer.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const LIME = [0.867, 1, 0.459];

export const LENS = {
  moves: true,
  group: 'Recipes', title: 'Lens', also: ['X-ray', 'Magnifier', 'Reveal', 'Peek', 'Under the hood', 'See inside', 'Loupe', 'Spotlight'],
  help: 'Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke. ' +
    'Wire the picture into "picture" and any wire of the graph into "under" (a mask, a direction, a colour); around the window you see the picture. ' +
    'Inside are a Pointer, a Falloff around it, a Mix and a Kernel for the rim. "strength" at 0 is the picture as it came. "lens" is the window itself, as a mask.',
  uses: ['the noise under a field of hair, under the mouse', 'the flow of a smoke where you look', 'how a demo is made, on the home'],
  in: [{ name: 'picture', type: 'color', help: 'what you see around the window' },
    { name: 'under', help: 'what you see through it: any wire of the graph' }],
  types: { out: 'color', lens: { type: 'mono', label: 'mask' } },
  outs: { lens: { help: 'the window as a mask: 1 inside, 0 outside and while the mouse is away' } },
  params: {
    size: { v: 24, min: 1, max: 100, soft: [4, 40], help: 'how wide the window is, in % of the canvas height' },
    soft: { v: 10, min: 1, max: 300, soft: [1, 80], help: 'pixels over which the window fades into the picture' },
    strength: { v: 1, min: 0, max: 1, help: 'how much of "under" shows in the window: 0 is no window' },
    rim: { v: 0.8, min: 0, max: 1, help: 'how strong the thin ring around the window is' },
    colour: { v: LIME, port: false, fixed: true, help: 'the colour of the ring' },
  },
  out: { out: out.out, lens: out.out },
  inside: 'made',
};

const word = (params, k) => { const p = LENS.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
// The ring: where the window fades (b runs from 1 inside to 0 outside), brightest halfway; k1 is how strong.
const rimCode = (c) => `let r: f32 = pow(clamp(4.0 * b.x * (1.0 - b.x), 0.0, 1.0), 2.0) * k1;
return mix(a, vec4f(${c.map((v) => (+v).toFixed(4)).join(', ')}, 1.0), r);`;

export function lens(params) {
  const colour = word(params, 'colour');
  return keep('lens', [JSON.stringify(colour)], () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: LENS.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(LENS) });
    g.put('mouse', 1, 2, 'pointer');
    g.put('window', 2, 2, 'falloff', { params: { shape: 'circle', ease: 'smooth', combine: 'multiply' } });
    g.wire(['mouse', 'pos'], 'window', 'pos'); g.wire(['mouse', 'inside'], 'window', 'with');
    g.knob('size', 'window', 'width'); g.knob('size', 'window', 'height'); g.knob('soft', 'window', 'reach'); g.knob('strength', 'window');
    g.put('show', 3, 1, 'mix'); g.wire(['in', 'picture'], 'show', 'a'); g.wire(['in', 'under'], 'show', 'b'); g.wire('window', 'show', 'by');
    g.put('ring', 4, 1, 'kernel', { params: { code: rimCode(colour) } }); g.wire('show', 'ring', 'a'); g.wire('window', 'ring', 'b'); g.knob('rim', 'ring', 'k1');
    g.put('out', 5, 1, 'subout', { ports: [{ name: 'out' }, { name: 'lens' }] }); g.wire('ring', 'out', 'out'); g.wire('window', 'out', 'lens');
    return { nodes: g.nodes, wires: g.wires };
  });
}
