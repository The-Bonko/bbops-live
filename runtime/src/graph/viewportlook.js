// bbops live — Viewport Look: a recipe (recipes.js) for a fast light to work in (plan/viewport-1-jan-2027.md): a Shade on
// its viewport mode (lamps that go with the view, darker folds from the depth, no rays through the world) and an Outline
// from the depth, the normal and the id. Solid, Clay, Studio, Technical and Ink are presets of it (presets.js).
//
// The blocks: a Shade with "mode" viewport lights the surface; an Outline draws the lines on it. Both are plain blocks:
// press I to see them, and "Make editable" to change more.

import { paramOf as word } from './paramof.js';
import { keep, knobs, sketch } from './made.js';
const VIEW_LIGHTS = ['headlight', 'three-point', 'matcap', 'hdri', 'scene lights']; // (those of the Shade, viewLight in shade.js)

const out = { out: () => '  return vec4f(0.0);' };

export const VIEWPORTLOOK = {
  group: 'Recipes', title: 'Viewport Look', rule: 'scene', added: '2027-01-01', topics: ['3D>shade', 'Recipes'], after: ['tonemap', 'output'],
  icon: '<rect x="3" y="4" width="18" height="14" rx="1"/><circle cx="12" cy="11" r="4"/><path d="M8 21h8"/>',
  also: ['Viewport', 'Solid', 'Clay', 'Matcap', 'Headlight', 'Three-point', 'Technical', 'Ink', 'Toon', 'Preview', 'Fast light', 'Workbench', 'Look dev'],
  help: 'A fast light to work in: lamps that go with the view, darker folds and seams from the depth, and lines on the outline and the creases. No rays through the world, so it stays quick on heavy shapes and on a weak machine. ' +
    'Wire a surface into "surface" (a Volume Surface, a Render Mesh, a Render Points) and, for more lines, its normal and id. Its presets are Solid, Clay, Studio, Technical and Ink. Inside are a Shade on "viewport" and an Outline: press I to see them.',
  uses: ['a clay look at a heavy shape while you model it', 'a technical drawing of a mesh, with its creases as lines'],
  in: [{ name: 'surface', type: 'surface', help: 'what to light: the surface of a Volume Surface, a Render Mesh or a Render Points' },
    { name: 'normal', type: 'color', label: 'normal', help: 'which way the surface faces (the normal of the same Render Mesh or Volume Surface): lines on its creases too' },
    { name: 'id', type: 'mono', label: 'id', help: 'a number per object (the id of a Render Mesh): a line where one meets another' },
    { name: 'light', type: 'light', help: 'the lamps of the scene, for "lamps" on "scene lights"' }],
  types: { out: 'color' },
  params: {
    brightness: { v: 1.2, min: 0, max: 10, soft: [0, 3], help: 'how bright the lamps that go with the view are' },
    fill: { v: 0.35, min: 0, max: 3, soft: [0, 1.5], help: 'how much soft light comes from all around: more is flatter, less is darker on the far side' },
    occlusion: { v: 0.8, min: 0, max: 4, soft: [0, 2], help: 'how dark the folds, seams and corners get' },
    lines: { v: 0, min: 0, max: 1, help: 'how strongly the outline and the creases are drawn: 0 is no lines' },
    width: { v: 1.5, min: 0.5, max: 20, soft: [1, 6], help: 'how wide the lines are, in pixels' },
    lamps: { tab: 'Look', v: 'headlight', choice: VIEW_LIGHTS, fixed: true, help: 'which lamps: "headlight" one lamp from over your shoulder, "three-point" a key, a fill and a rim, "matcap" a soft studio sphere, "hdri" the light of the room (an "around" of the Shade inside), "scene lights" the lamps wired into "light"' },
    ink: { tab: 'Look', v: [0.05, 0.05, 0.06], port: false, fixed: true, help: 'the colour of the lines' },
  },
  presets: [
    { name: 'Solid', help: 'one lamp from over your shoulder and darker folds: the plain look to work in', params: {} },
    { name: 'Clay', help: 'a soft studio sphere and deep folds, as if modelled in clay', params: { lamps: 'matcap', brightness: 1.1, fill: 0.5, occlusion: 1.4 } },
    { name: 'Studio', help: 'a key, a fill and a rim lamp, as on a set', params: { lamps: 'three-point', brightness: 1.3, fill: 0.25, occlusion: 0.8 } },
    { name: 'Technical', help: 'flat light with thin lines on the outline and every crease', params: { fill: 0.8, brightness: 0.8, occlusion: 0.4, lines: 1, width: 1 } },
    { name: 'Ink', help: 'bold lines over a bright, nearly flat light', params: { lamps: 'matcap', fill: 1, brightness: 0.6, occlusion: 0.3, lines: 1, width: 3 } },
  ],
  out,
  inside: 'made',
};

export function viewportLook(params) {
  const w = (k) => word(VIEWPORTLOOK, params, k);
  return keep('viewportlook', ['lamps', 'ink'].map((k) => JSON.stringify(w(k))), () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: VIEWPORTLOOK.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(VIEWPORTLOOK) });
    g.put('shade', 1, 1, 'shade', { params: { mode: 'viewport', viewLight: w('lamps'), environment: [0.92, 0.92, 0.95] } });
    g.wire(['in', 'surface'], 'shade', 'surface'); g.wire(['in', 'light'], 'shade', 'light');
    g.knob('brightness', 'shade', 'intensity'); g.knob('fill', 'shade', 'ambient'); g.knob('occlusion', 'shade', 'viewAO');
    g.put('lines', 2, 1, 'outline', { params: { colour: w('ink') } });
    g.wire('shade', 'lines', 'source'); g.wire(['shade', 'depth'], 'lines', 'depth'); g.wire(['in', 'normal'], 'lines', 'normal'); g.wire(['in', 'id'], 'lines', 'id');
    g.knob('lines', 'lines', 'amount'); g.knob('width', 'lines', 'width');
    g.put('out', 3, 1, 'subout', { ports: [{ name: 'out' }] }); g.wire('lines', 'out', 'out');
    return { nodes: g.nodes, wires: g.wires };
  });
}
