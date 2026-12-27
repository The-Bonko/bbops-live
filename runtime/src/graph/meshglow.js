// bbops live — Glow Lamps: the parts of a model that glow, as points for the lamps of a Light.
//
// A material of a glTF can give light of itself (emissiveFactor, KHR_materials_emissive_strength). Render Mesh draws that
// light on the part itself; this node makes it light the rest. Mesh In keeps, for every object, where its glowing
// triangles lie (the middle by area), how large they are and the mean of their light, the brightest first
// (core/meshtris.js, "glow"). Here every such part is a point: at its middle, as large as it is, in the colour of its light.
// Wired into the "points" of a Light, each becomes a lamp of the one Shade: it lights what is around it with its falloff,
// shine and shadows (with "mesh shadows" on every lamp they are sharp: meshlamps.js), and a Fog with lit air glows with it.
// A lamp is a point, so a long strip of light lights as a lamp at its middle; its "softness" stands for its size.

import { GLOW_MOST } from '../core/meshtris.js';

// A colour in linear light as the graph has colours (a Light reads its points that way), keeping how bright it is.
const toScreen = (v) => `vec3f(${['x', 'y', 'z'].map((k) => `select(${v}.${k} * 12.92, 1.055 * pow(${v}.${k}, 1.0 / 2.4) - 0.055, ${v}.${k} > 0.0031308)`).join(', ')})`;

export const glowLamps = {
  group: 'Light', title: 'Glow Lamps', added: '2026-12-27',
  also: ['Emission', 'Emissive', 'Emissive light', 'Area light', 'Mesh light', 'Glowing material', 'Window light', 'Lamp from model', 'Self-illumination'],
  help: 'The parts of a model that glow, as points: one at the middle of every part whose material gives light of itself (the emission of the glTF), the brightest first, at most ' + GLOW_MOST + ', in the colour of its light and as large as the part. ' +
    'Wire "out" into the "points" of a Light: each becomes a lamp ("lamps" says how many of them), so the lamp of a lighthouse or a lit window lights the ground and the walls around it, in the one Shade, with its falloff ("radius") and its shine. ' +
    'Give the Shade "point shadows" with "mesh shadows" on every lamp for sharp shadows of these lamps. A part that glows casts no shadow of a lamp itself.',
  uses: ['the lamp of a lighthouse that lights the rocks and the trees around it at night', 'lit windows of houses that throw their light on the street'],
  in: [{ name: 'mesh', type: 'mesh', help: 'the model: the "mesh" of a Mesh In' }],
  types: { out: 'points' },
  params: {
    least: { v: 0, min: 0, max: 100, soft: [0, 5], help: 'leaves out a part whose light is weaker than this (emission times its strength), so only real lamps light the rest' },
  },
  topics: ['Light>lightsrc', '3D'],
  after: ['lightsrc'],
  icon: '<path d="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M18.4 5.6L17 7M19 12h2"/><path d="M8 13a4 4 0 1 1 8 0c0 1.6-1 2.4-1.5 3.5h-5C9 15.4 8 14.6 8 13z"/><path d="M10 19h4M10.5 21h3"/>',
  count: () => GLOW_MOST,
  out: {
    out: (c) => {
      const glow = c.trisGlow('mesh');
      return `  let at: vec4f = ${glow}(i * 2u);
  let lit: vec4f = ${glow}(i * 2u + 1u);
  let peak: f32 = max(max(lit.r, max(lit.g, lit.b)), 0.000001);
  let hue: vec3f = lit.rgb / peak;
  let keep: bool = lit.w > 0.5 && peak > ${c.u('least')};
  return mkPoint(at.xyz, 0.0, vec3f(0.0), 0.0, vec4f(${toScreen('hue')} * peak, 1.0), select(0.0, max(at.w, 0.5), keep), 0.0, f32(i), 0.0);`;
    },
  },
};
