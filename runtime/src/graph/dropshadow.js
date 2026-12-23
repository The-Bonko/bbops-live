// bbops live — Drop Shadow: a recipe (recipes.js) that gives a picture of things a soft shadow under each of them.
//
// The blocks: a Kernel reads the cover of the picture where the light throws it from, a little further for what stands
// higher ("height", 0 to 1), and lighter for that too; a Blur makes it soft; a second Kernel lays the picture over the
// shadow, so what comes out is the things with their shadow and nothing else (put it over a ground with a Blend).
//
// Made for the agents of the comparisons (plan/agents-as-a-second-audience-21-dec-2026.md): every one of them built this
// out of a Channel Split, a Transform, a Blur and a Math, and a shadow under a lifted letter stayed where it was.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const SHADE = [0.22, 0.17, 0.12]; // warm, as a shadow on paper is

export const DROPSHADOW = {
  moves: true,
  group: 'Recipes', title: 'Drop Shadow', also: ['Shadow', 'Soft shadow', 'Contact shadow', 'Cast shadow', 'Layer style', 'Lift', 'Elevation', 'Box shadow'],
  help: 'A soft shadow under every thing in a picture, as the light throws it: letters, pieces, shapes. Wire the things (on nothing, before the ground) into "picture", and put what comes out over the ground with a Blend. ' +
    'Wire into "height" what lifts them, 0 to 1 (the Falloff that makes letters come up under the mouse, the "thickness" of a Render Points): what stands higher throws its shadow further away, and lighter. ' +
    'Inside are a Kernel that reads where the shadow falls, a Blur, and a Kernel that lays the picture over it.',
  uses: ['letters that lift off the paper under the mouse', 'pieces that fly up and throw their shadow on the floor', 'cards on a table'],
  in: [{ name: 'picture', type: 'color', help: 'the things that throw a shadow, on nothing (their cover is their shape)' },
    { name: 'height', type: 'mono', help: 'how high each thing stands, 0 to 1, read where the thing is. Nothing wired: all lie on the ground' }],
  types: { out: 'color', shadow: { type: 'mono', label: 'mask' } },
  outs: { shadow: { help: 'the shadow alone, how dark it is at every place' } },
  params: {
    x: { v: 6, min: -200, max: 200, soft: [-40, 40], help: 'how far the shadow falls to the right of a thing on the ground, in pixels' },
    y: { v: 10, min: -200, max: 200, soft: [-40, 40], help: 'how far it falls down, in pixels' },
    soft: { v: 10, min: 0, max: 200, soft: [0, 60], help: 'how soft its edge is, in pixels' },
    opacity: { v: 0.35, min: 0, max: 1, help: 'how dark the shadow is' },
    lift: { v: 3, min: 0, max: 20, soft: [0, 8], port: false, fixed: true, help: 'how much further a thing at height 1 throws its shadow: 3 is four times as far. It is lighter as well' },
    colour: { v: SHADE, port: false, fixed: true, help: 'the colour of the shadow' },
  },
  out: { out: out.out, shadow: out.out },
  inside: 'made',
};

const word = (params, k) => { const p = DROPSHADOW.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
const f = (v) => (+v).toFixed(4);
// Where the shadow at p comes from: the thing at p minus the offset, further for what stands higher. k1 and k2 are the
// offset in pixels, "lift" how much further at height 1. The height is read where the thing on the ground would be.
const castCode = (lift) => `let off: vec2f = vec2f(k1, k2) / U.cell;
let h: f32 = clamp(B(p - off).x, 0.0, 1.0);
let src: vec2f = p - off * (1.0 + ${f(lift)} * h);
return vec4f(clamp(A(src).a, 0.0, 1.0) * (1.0 - 0.5 * h));`;
// The picture over its shadow: what is there covers, the shadow shows where it does not.
const overCode = (colour) => `let s: f32 = clamp(b.x * k1, 0.0, 1.0);
return a + vec4f(vec3f(${colour.map(f).join(', ')}) * s, s) * (1.0 - a.a);`;

export function dropShadow(params) {
  const lift = word(params, 'lift'), colour = word(params, 'colour');
  return keep('dropshadow', [String(lift), JSON.stringify(colour)], () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: DROPSHADOW.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(DROPSHADOW).filter((k) => k.name !== 'lift') });
    g.put('cast', 1, 1, 'kernel', { params: { code: castCode(lift), gives: 'mono' } });
    g.wire(['in', 'picture'], 'cast', 'a'); g.wire(['in', 'height'], 'cast', 'b'); g.knob('x', 'cast', 'k1'); g.knob('y', 'cast', 'k2');
    g.put('soften', 2, 1, 'blur'); g.wire('cast', 'soften', 'source'); g.knob('soft', 'soften', 'radius');
    g.put('over', 3, 1, 'kernel', { params: { code: overCode(colour), gives: 'color' } });
    g.wire(['in', 'picture'], 'over', 'a'); g.wire('soften', 'over', 'b'); g.knob('opacity', 'over', 'k1');
    g.put('out', 4, 1, 'subout', { ports: [{ name: 'out' }, { name: 'shadow' }] }); g.wire('over', 'out', 'out'); g.wire('soften', 'out', 'shadow');
    return { nodes: g.nodes, wires: g.wires };
  });
}
