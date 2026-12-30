// bbops live — the node library, part "light": the Light (a lamp, a wire of its own kind) and the Light Cast that
// lights a flat picture with it. runtime/src/graph/nodes.js puts the parts together; the Shade, the Volume Render and
// the Fog read lamps through lampsOf. (Until 30 Dec 2026 this was in nodes.js.)

import { LUMA } from '../../core/colour.js';
import { SPOT } from '../nodekit.js';
import { TONE, lightOf, litLamps, onScreen } from '../shade.js';

// A lamp is a wire of its own kind ("light"), like a camera: it is no picture, a reader uses it.
// A Light gives its lamp as three vec4s (its "parts"), and passes on the lamps that come in
// through "lights". graph/lightrig.js walks that chain before compiling and wires the parts of
// every lamp into hidden inputs of the reader (lamp0a, lamp0b, lamp0c, lamp1a ...), so a reader
// calls plain functions and every slider and wire of a Light stays live.
//
//   a   place in cells (x, y) and the height above the canvas in cells; w is 1 for a sun
//   b   colour times intensity, and the falloff radius in cells
//   c   softness, 1 when it casts shadows, and for a sun: where it shines from, how high it stands (radians)
export const LIGHT_SLOTS = 8;
export const LAMP_PARTS = ['a', 'b', 'c'];
const RAD = '0.01745329';
// The place and the colour of lamp k of a Light. With points wired in (and no sun) it is point k; one that is not there is dark.
const lampPoints = (c) => c.wired('points') && c.choice('kind') !== 'sun';
const lampPlace = (c, k) => (c.choice('kind') === 'sun' ? '  return vec4f(0.0, 0.0, 0.0, 1.0);'
  : lampPoints(c) ? `  if (${k}u >= ${c.many('points')}) { return vec4f(U.grid * 0.5, ${c.u('height')} * 0.01 * U.grid.y, 0.0); }
  let q: Point = ${c.pts('points')}(${k}u);
  return vec4f(q.pos.xy, q.pos.z + ${c.u('height')} * 0.01 * U.grid.y, 0.0);`
  : `  return vec4f(${c.wired('pos') ? `(${c.in('pos', 'U.grid * 0.5')}.xy * U.grid)` : SPOT(c)}, ${c.u('height')} * 0.01 * U.grid.y, 0.0);`);
const lampColour = (c, k) => (lampPoints(c) ? `  if (${k}u >= ${c.many('points')}) { return vec4f(0.0, 0.0, 0.0, ${c.u('radius')} * 0.01 * U.grid.y); }
  let q: Point = ${c.pts('points')}(${k}u);
  return vec4f(${c.u('colour')} * ${c.u('intensity')} * q.col.rgb * select(0.0, 1.0, q.size > 0.0), ${c.u('radius')} * 0.01 * U.grid.y);`
  : `  return vec4f(${c.u('colour')} * ${c.u('intensity')}, ${c.u('radius')} * 0.01 * U.grid.y);`);
export const lightSrc = {
  group: 'Light', title: 'Light', also: ['Lamp', 'Sun', 'Point light', 'Spot', 'Bulb', 'Spotlight', 'Cone', 'Lamp light'], gizmo: { kind: 'light' },
  help: 'A lamp. It makes no picture: wire "light" into the "light" input of a Light Cast, which lights a flat picture with it, or of a Shade, which lights what has depth. ' +
    '"point" is a lamp that hangs above the canvas: drag it on the canvas, or wire a Pointer or a Wander into "pos". "sun" shines from one direction everywhere. ' +
    'Lights in a row add up: wire one Light into the "lights" of the next (up to ' + LIGHT_SLOTS + '). With points in "points" it is a lamp at each of the first points: fireflies, sparks, the bars of a spectrum.',
  in: [{ name: 'lights', type: 'light', help: 'other lights: this one is added to them' },
    { name: 'points', type: 'points', help: 'a lamp at each of the first points ("lamps" says how many), instead of one at x and y: at its place and its z, in its colour times the colour of the Light. A point that is not there gives no light' },
    { name: 'pos', type: 'vector', help: 'where a point light hangs, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y' },
    { name: 'gobo', type: 'color', help: 'a stencil in front of the lamp, for a Shade and a Fog: a Text, a Stripes, a Noise, a film. It lies in the canvas, and the light goes through where it is bright, in its colour, as from a projector. Hang the Light behind the canvas (its "z" below 0) for beams towards you in a Fog' }],
  types: { light: 'light' },
  params: {
    kind: { v: 'point', choice: ['point', 'sun'], help: 'point: a lamp at a place above the canvas. sun: light from one direction, the same everywhere' },
    x: { show: { kind: ['point'] }, tab: 'Place', v: 35, min: 0, max: 100, help: 'where the lamp hangs, in % of the canvas width' },
    y: { show: { kind: ['point'] }, tab: 'Place', v: 30, min: 0, max: 100, help: 'where the lamp hangs, in % of the canvas height' },
    // (it keeps the name it has in the graphs there are; the studio calls it z)
    height: { label: 'z', show: { kind: ['point'] }, tab: 'Place', v: 20, min: -1000, max: 1000, soft: [0.5, 200], help: 'how far the lamp hangs in front of the canvas, towards you, in % of the canvas height, like the z of points. For a Light Cast this is how high it hangs above the picture: low gives long shadows. Below 0 it hangs behind the canvas, for a Shade' },
    angle: { show: { kind: ['sun'] }, tab: 'Place', v: -135, min: -180, max: 180, help: 'where the sun stands, in degrees: 0 is to the right, -90 is above the canvas, -135 is top left' },
    elevation: { show: { kind: ['sun'] }, tab: 'Place', v: 35, min: 1, max: 90, help: 'how high the sun stands, in degrees: low gives long shadows, 90 is straight above' },
    colour: { tab: 'Light', v: [1.0, 0.95, 0.88], help: 'the colour of the light' },
    intensity: { tab: 'Light', v: 1.5, min: 0, max: 10, help: 'how bright' },
    radius: { show: { kind: ['point'] }, tab: 'Light', v: 60, min: 1, max: 400, help: 'falloff: at this distance from the lamp half of the light is left, in % of the canvas height' },
    softness: { tab: 'Light', v: 0.3, min: 0, max: 1, help: 'the size of the lamp: larger gives softer shadows, and softer the further they fall from what casts them' },
    shadows: { tab: 'Light', v: 'on', choice: ['off', 'on'], help: 'does this lamp cast shadows?' },
    lamps: { needs: 'points', tab: 'Light', v: '4', choice: ['1', '2', '3', '4', '5', '6', '7', '8'], fixed: true, help: 'with points wired in: how many of them are a lamp, the first ones. Every lamp costs as much as a Light, and a reader takes ' + LIGHT_SLOTS + ' in all' },
  },
  out: { light: () => '  return vec4f(0.0);' },
  parts: {
    a: (c) => lampPlace(c, 0), b: (c) => lampColour(c, 0),
    // (the second lamp and on of a Light with points: lightrig.js wires as many as "lamps" says)
    ...Object.fromEntries(Array.from({ length: LIGHT_SLOTS - 1 }, (_, i) => [['a' + (i + 1), (c) => lampPlace(c, i + 1)], ['b' + (i + 1), (c) => lampColour(c, i + 1)]]).flat()),
    c: (c) => `  return vec4f(${c.u('softness')}, ${c.choice('shadows') === 'off' ? '0.0' : '1.0'}, ${c.u('angle')} * ${RAD}, ${c.u('elevation')} * ${RAD});`,
    g: (c) => `  return ${c.in('gobo')};`, // its stencil at a place of the canvas (lightrig.js wires it only when there is one)
  },
  uses: ['a lamp on a scene in space', 'a light that follows the pointer over a relief'],
};

// The lamps a reader works with, each as three pieces of kernel text [a, b, c]: the ones the
// rig wired in, or its own default light (a sun) when no Light is wired into "light".
// soft: how soft that default light is.
export function lampsOf(c, soft = c.u('softness')) {
  const list = [];
  for (let k = 0; k < LIGHT_SLOTS; k++) if (c.wired(`lamp${k}a`)) list.push(LAMP_PARTS.map((s) => c.in(`lamp${k}${s}`)));
  if (!list.length) list.push(['vec4f(0.0, 0.0, 0.0, 1.0)', `vec4f(vec3f(${c.u('intensity')}), 1.0)`,
    `vec4f(${soft}, 1.0, ${c.u('angle')} * ${RAD}, ${c.u('elevation')} * ${RAD})`]);
  return list;
}
// The shadow of one lamp at p, 1 in the light and 0 in the shadow: walks over the heights towards the lamp
// and keeps how far the relief sticks out above the ray, as a slope. A larger lamp fades that over a wider
// slope, so a shadow gets softer the further it falls from what casts it. It only walks as far as the
// ray stays below the highest relief, so the steps stay small.
const castShadow = (c) => c.fn('march', 'f32', () => {
  c.lib('lights'); c.read(c.grid);
  return `  let h0: f32 = ${c.grid}At(p).x;
  let l: vec4f = lampAt(a, b, c, vec3f(p, h0));
  let along: f32 = length(l.xy);
  if (along < 0.0001) { return 1.0; }
  let dir: vec2f = l.xy / along;
  let rise: f32 = max(l.z, 0.0) / along;
  let top: f32 = abs(${c.u('depth')}) * 0.01 * U.grid.y;
  var reach: f32 = min((top - h0) / max(rise, 0.0001), U.grid.y);
  if (a.w < 0.5) { reach = min(reach, length(a.xy - p)); }
  if (reach <= 0.01) { return 1.0; }
  let n: i32 = max(i32(U.shadow), 8);
  let soft: f32 = 0.02 + max(c.x, 0.0) * 0.5;
  var pen: f32 = -1.0;
  for (var k: i32 = 0; k < n; k++) {
    let u: f32 = (f32(k) + 0.5) / f32(n);
    let t: f32 = reach * u * (0.5 + 0.5 * u);
    pen = max(pen, (${c.grid}At(p + dir * t).x - h0) / t - rise);
  }
  return 1.0 - smoothstep(0.0, soft, pen);`;
}, ', a: vec4f, b: vec4f, c: vec4f');
// One grid of shadows: four lamps, one in each channel.
function shadowPass(c, first) {
  const lamps = lampsOf(c).slice(first, first + 4);
  if (!lamps.length) return '  return vec4f(1.0);';
  const fn = castShadow(c);
  let t = '';
  lamps.forEach(([a, b, cc], k) => {
    t += `  let la${k}: vec4f = ${a};\n  let lb${k}: vec4f = ${b};\n  let lc${k}: vec4f = ${cc};\n  var s${k}: f32 = 1.0;\n  if (lc${k}.y > 0.5) { s${k} = ${fn}(p, la${k}, lb${k}, lc${k}); }\n`;
  });
  return t + `  return vec4f(${[0, 1, 2, 3].map((k) => (k < lamps.length ? 's' + k : '1.0')).join(', ')});`;
}
// The lit picture of a Light Cast: "out" is the source lit, "light" the light alone, "shadow" the shadows.
function castBody(c, which) {
  c.lib('lights');
  const g = c.grid, { first, list: lamps } = which === 'shadow' ? { first: '', list: lampsOf(c) } : litLamps(c, lampsOf(c));
  for (const s of ['', '_b', '_d', ...(lamps.length > 4 ? ['_c'] : [])]) c.read(g + s);
  let t = `  let src: vec4f = ${c.in('source')};
  let h0: f32 = ${g}At(p).x;
  let e: f32 = ${c.scale};
`;
  if (c.wired('normal')) t += `  let nv: vec2f = ${c.in('normal')}.xy * ${c.u('bump')};
  let nrm: vec3f = normalize(vec3f(nv, sqrt(max(1.0 - dot(nv, nv), 0.0001))));
`;
  else t += `  let gx: f32 = (${g}At(p + vec2f(e, 0.0)).x - ${g}At(p - vec2f(e, 0.0)).x) / (2.0 * e);
  let gy: f32 = (${g}At(p + vec2f(0.0, e)).x - ${g}At(p - vec2f(0.0, e)).x) / (2.0 * e);
  let nrm: vec3f = normalize(vec3f(-gx * ${c.u('bump')}, -gy * ${c.u('bump')}, 1.0));
`;
  t += `  let q: vec3f = vec3f(p, h0);
  let sa: vec4f = ${g}_bAt(p);
${lamps.length > 4 ? `  let sb: vec4f = ${g}_cAt(p);\n` : ''}  let dark: f32 = clamp(${c.u('shadow')}, 0.0, 1.0);
  var lit: vec3f = vec3f(0.0);
  var gloss: vec3f = vec3f(0.0);
  var shade: f32 = 1.0;
${first}`;
  lamps.forEach(([a, b, cc], k) => {
    t += `  let la${k}: vec4f = ${a};
  let lb${k}: vec4f = ${b};
  let lc${k}: vec4f = ${cc};
  let l${k}: vec4f = lampAt(la${k}, lb${k}, lc${k}, q);
  let s${k}: f32 = mix(1.0, ${k < 4 ? 'sa' : 'sb'}.${'xyzw'[k % 4]}, dark);
  lit = lit + lb${k}.rgb * (max(dot(nrm, l${k}.xyz), 0.0) * l${k}.w * s${k});
  gloss = gloss + lb${k}.rgb * (ggx(nrm, l${k}.xyz, ${c.u('rough')}) * l${k}.w * s${k});
  shade = min(shade, s${k});
`;
  });
  // Light that is a picture ("glow"): as bright and coloured as it is here, and it comes from where it gets brighter.
  // Right under a lamp that is from straight above, further away ever lower. No shadows: it has no one place.
  if (c.wired('glow') && which !== 'shadow') {
    const lum = (at) => `dot(${c.in('glow', at)}.rgb, ${LUMA})`;
    t += `  let gw: vec4f = ${c.in('glow')};
  let ge: f32 = 3.0 * e;
  let gslope: vec2f = vec2f(${lum('p + vec2f(ge, 0.0)')} - ${lum('p - vec2f(ge, 0.0)')}, ${lum('p + vec2f(0.0, ge)')} - ${lum('p - vec2f(0.0, ge)')}) / max(dot(gw.rgb, ${LUMA}), 0.0001);
  let gfrom: vec3f = normalize(vec3f(gslope * (${c.u('lean')} * 4.0), 1.0));
  lit = lit + ${lightOf(c, 'gw.rgb')} * max(dot(nrm, gfrom), 0.0);
  gloss = gloss + ${lightOf(c, 'gw.rgb')} * ggx(nrm, gfrom, ${c.u('rough')});
`;
  }
  t += `  let open: f32 = 1.0 - clamp(${c.u('occlusion')}, 0.0, 1.0) * ${g}_dAt(p).x;
  let sky: vec3f = ${which === 'shadow' ? c.u('tint') : lightOf(c, c.u('tint'))} * (${c.u('sky')} * open * (0.5 + 0.5 * nrm.z));
  let all: vec3f = lit + sky;
  gloss = gloss * ${c.u('specular')}${c.wired('gloss') ? ` * ${c.in('gloss')}.x` : ''};
`;
  if (which === 'light') return `${t}  return ${onScreen(c, 'vec4f(all + gloss, 1.0)')};`;
  if (which === 'shadow') return t + '  return vec4f(shade * open);';
  return t + `  let alb: vec3f = ${lightOf(c, 'src.rgb / max(src.a, 0.0001)')};
  return ${onScreen(c, 'vec4f((alb * all + gloss) * src.a, src.a)')};`;
}
const DEFAULT_LIGHT = { free: 'light', tab: 'Default light' };
export const lightCast = {
  group: 'Light', title: 'Light Cast', also: ['Relight', 'Relief', 'Emboss', 'Bevel', 'Shadow', 'Drop shadow', 'Bump', 'Shading'], gizmo: { kind: 'sun' }, mask: true,
  help: 'Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes, ' +
    'the shadows that high parts cast, a gloss and soft light from the sky. Letters or a Shape as height give depth and a cast shadow at once; a Blur in front rounds the edges. ' +
    'Without a Light it uses a light of its own (a sun); wire a Light into "light" to place lamps yourself. Without "height" the brightness of the source is the height.',
  in: [{ name: 'source', type: 'color', default: 'vec4f(0.8, 0.8, 0.8, 1.0)', help: 'the picture that is lit: its colours are the colours of the surface. Nothing wired: light grey' },
    { name: 'height', type: 'mono', help: 'how high every place stands: 0 is the canvas, 1 is "depth" above it' },
    { name: 'normal', type: 'vector', help: 'optional: the slope yourself, as a direction (x, y) between -1 and 1. Without it the slope comes from the height' },
    { name: 'light', type: 'light', help: 'a Light, or a row of Lights. Nothing wired: the default light of this node' },
    { name: 'gloss', type: 'mono', label: 'mask', help: 'where it shines: 1 is all of "specular", 0 is mat. "wet" of a Wet Paint, for example' },
    { name: 'glow', type: 'color', help: 'light that is a picture, beside the lamps: every place is lit as bright and in the colour this picture has there, from the side where it gets brighter. So a thousand sparks drawn as soft dots (a Render Points on "glow"), a neon word with a Blur or a film light the relief around them. It casts no shadows' }],
  types: { out: 'color', light: 'color', shadow: { type: 'mono', label: 'mask' } },
  // What a Light Cast made in the editor starts with: it adds up in light, as a Shade does. An older graph keeps what it had.
  // (soft light counts for more in there, so less of it keeps the shadows dark)
  fresh: { tone: 'film', sky: 0.07, intensity: 1.6 },
  params: {
    depth: { tab: 'Relief', v: 3, min: 0, max: 30, help: 'how high white stands above black, in % of the canvas height: higher gives longer shadows' },
    bump: { tab: 'Relief', v: 1, min: 0, max: 8, help: 'how strongly the slopes catch the light, apart from the shadows' },
    grid: { tab: 'Relief', v: 'full', choice: ['fine', 'full', 'half'], help: 'the resolution of the heights and the shadows: fine shows the hairs of a brush and costs four times as much, half is four times cheaper and softer' },
    angle: { ...DEFAULT_LIGHT, v: -135, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from above the canvas, -135 from the top left' },
    elevation: { ...DEFAULT_LIGHT, v: 35, min: 1, max: 90, help: 'how high the light stands, in degrees: low gives long shadows' },
    intensity: { ...DEFAULT_LIGHT, v: 1.3, min: 0, max: 10, help: 'how bright' },
    softness: { ...DEFAULT_LIGHT, v: 0.3, min: 0, max: 1, help: 'the size of the light: larger gives softer shadows' },
    shadow: { tab: 'Shadow and gloss', v: 0.85, min: 0, max: 1, help: 'how dark the cast shadows are: 0 is none' },
    lean: { wired: 'glow', needs: 'glow', late: true, tab: 'Relief', v: 1, min: 0, max: 8, soft: [0, 3], help: 'for the light of "glow": how low it comes in away from its bright places. 0 is from straight above everywhere, more shows the relief' },
    specular: { tab: 'Shadow and gloss', v: 0.3, min: 0, max: 3, help: 'how strong the gloss is: the reflection of the lamps' },
    rough: { tab: 'Shadow and gloss', v: 0.4, min: 0.05, max: 1, help: 'low is a small sharp gloss, high a wide dull one' },
    sky: { tab: 'Sky', v: 0.25, min: 0, max: 3, help: 'soft light from everywhere, so shadows are not black' },
    tint: { tab: 'Sky', v: [0.75, 0.85, 1.0], help: 'the colour of the sky light' },
    occlusion: { tab: 'Sky', v: 0.8, min: 0, max: 1, help: 'how much less sky light reaches a place that lies low between higher parts' },
    reach: { tab: 'Sky', v: 24, min: 1, max: 200, px: true, help: 'how far around a place the occlusion looks, in pixels' },
    ...TONE('Tone'),
  },
  hold: {
    prec: 'f32', // heights in cells: half precision would show as steps in the slopes
    scale: (c) => ({ half: 2, fine: 0.5 })[c.choice('grid')] || 1,
    steps: [
      { to: '', body: (c) => `  return vec4f(${c.wired('height') ? c.in('height') : c.convert(c.in('source'), 'color', 'mono')}.x * ${c.u('depth')} * 0.01 * U.grid.y);` },
      { to: 'b', body: (c) => shadowPass(c, 0) },
      { to: 'c', body: (c) => shadowPass(c, 4) },
      { to: 'd', body: (c) => { c.read(c.grid); return `  let h0: f32 = ${c.grid}At(p).x;
  let r: f32 = max(${c.u('reach')}, 1.0);
  var occ: f32 = 0.0;
  for (var k: i32 = 0; k < 8; k++) {
    let ang: f32 = f32(k) * 0.7853982 + 0.3;
    let dir: vec2f = vec2f(cos(ang), sin(ang));
    var m: f32 = 0.0;
    for (var j: i32 = 1; j <= 4; j++) {
      let t: f32 = r * f32(j) * 0.25;
      m = max(m, (${c.grid}At(p + dir * t).x - h0) / t);
    }
    occ = occ + m / sqrt(1.0 + m * m);
  }
  return vec4f(occ * 0.125);`; } },
    ],
  },
  out: { out: (c) => castBody(c, 'out'), light: (c) => castBody(c, 'light'), shadow: (c) => castBody(c, 'shadow') },
  uses: ['paper with a raised print', 'a map with mountains that cast shadows'],
};

