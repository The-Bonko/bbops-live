// bbops live — Light Spread and Glow, and the pyramid of grids they share: a coarser grid each step, read back without
// a raster. (In nodes.js until 30 Dec 2026.)
import { FIELD_AT } from '../nodekit.js';

// A pyramid of grids for Light Spread and Glow: grid 0 is the node's own grid, every next one ("d1", "d2" ...)
// is half as fine, each texel the mean of 4 x 4 texels of the one before (overlapping, so nothing flickers).
const PYRAMID = 6;
const levelGrid = (c, k) => (k ? `${c.grid}_d${k}` : c.grid);
const fourTaps = (at, o) => `((${at(`p + vec2f(-${o}, -${o})`)} + ${at(`p + vec2f(${o}, -${o})`)} + ${at(`p + vec2f(-${o}, ${o})`)} + ${at(`p + vec2f(${o}, ${o})`)}) * 0.25)`;
const pyramidSteps = (levels = PYRAMID) => Array.from({ length: levels - 1 }, (_, i) => ({
  to: 'd' + (i + 1), scale: 2 ** (i + 1),
  body: (c) => { const from = levelGrid(c, i); c.read(from); return `  return ${fourTaps((q) => `${from}At(${q})`, flt(+c.scale * 2 ** i))};`; },
}));
const flt = (x) => (Number.isInteger(x) ? x + '.0' : String(x));
// A coarse grid read without a raster. Blending the four texels around a place (At) bends at every texel line, and in
// a soft gradient the eye sees those bends as a fine pattern of squares. This blends nine texels with a curve whose
// slope has no bends (a quadratic B-spline). scale: the texel of that grid in cells of the page.
const smoothRead = (c, g, scale) => c.fn('soft' + g.slice(c.grid.length), 'vec4f', () => {
  c.read(g);
  const at = (x, y) => `${g}Raw(clamp(c + vec2i(${x}, ${y}), vec2i(0), last))`;
  const row = (y) => `(${at(-1, y)} * a.x + ${at(0, y)} * b.x + ${at(1, y)} * d.x)`;
  return `  let last: vec2i = vec2i(ceil(U.grid / ${flt(scale)})) - vec2i(1);
  let q: vec2f = p / ${flt(scale)};
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q) - 0.5;
  let a: vec2f = 0.5 * (0.5 - t) * (0.5 - t);
  let b: vec2f = 0.75 - t * t;
  let d: vec2f = 0.5 * (0.5 + t) * (0.5 + t);
  return ${row(-1)} * a.y + ${row(0)} * b.y + ${row(1)} * d.y;`;
});
// An input as the mean over one texel of the node's grid (four places), so a coarse grid does not skip thin things.
// (a long chain in front is read from a pass in front of the step instead, with the same numbers: c.paired, compile.js)
const texelMean = (c, name) => (+c.scale > 1 ? c.paired?.(name) || fourTaps((q) => c.in(name, q), flt(+c.scale * 0.25)) : c.in(name));
const GRID_CHOICE = (v, help) => ({ v, choice: ['full', 'half', 'quarter'], help });
const gridScale = (c) => ({ full: 1, quarter: 4 })[c.choice('grid')] || 2;
// Light laid over a picture: "add" adds it, "screen" never clips, the last choice shows the light alone.
const lightOver = (c, alone) => ({ add: 'vec4f(s.rgb + l, min(s.a + cover, 1.0))', screen: 'vec4f(s.rgb + l - s.rgb * min(l, vec3f(1.0)), min(s.a + cover, 1.0))', [alone]: 'vec4f(l, cover)' })[c.choice('blend')] || 'vec4f(s.rgb + l, min(s.a + cover, 1.0))';

export const LIGHT_SPREAD = {
  group: 'Light', title: 'Light Spread', also: ['2D light', 'Lamp', 'Emission', 'Radiance', 'Shine', 'Shadow', 'Illuminate', 'Lamp light'], mask: true,
  help: 'What glows is the light: everything on "emission" shines over the picture, fades with distance and is held back by what stands on "occluder", which casts a shadow. ' +
    'A dot is a lamp, a word is a light box, a thousand points are a thousand lamps. Without "emission" the bright parts of the source shine (above "threshold"). ' +
    '"light" is the light alone. It works on a coarser grid, so shadows are soft; "full" is sharper and four times the work.',
  in: [{ name: 'source', type: 'color', help: 'the picture the light falls over' },
    { name: 'emission', type: 'color', help: 'what gives light, in its own colours. Nothing wired: the bright parts of the source' },
    { name: 'occluder', type: 'mono', label: 'mask', help: 'what holds the light back: 1 blocks it, 0 lets it through' }],
  types: { out: 'color', light: 'color' },
  params: {
    exposure: { v: 1, min: 0, max: 20, help: 'how bright the light is' },
    radius: { v: 300, min: 10, max: 2000, px: true, help: 'how far the light reaches, in pixels: at this distance half of it is left' },
    occlusion: { v: 1, min: 0, max: 1, help: 'how much the occluder holds back: 0 lets everything through' },
    threshold: { free: 'emission', v: 0.6, min: 0, max: 2, help: 'without "emission": the source shines where it is brighter than this' },
    limit: { v: 2, min: 0.2, max: 20, help: 'the light never gets brighter than this: it rolls off softly towards it' },
    blend: { v: 'add', choice: ['add', 'screen', 'light only'], help: 'add: the light on top of the source. screen: the same, and it never clips. light only: without the source' },
    grid: GRID_CHOICE('half', 'the resolution the light is worked out at: coarser is cheaper and softer'),
  },
  hold: {
    prec: 'f16',
    scale: gridScale,
    steps: [
      // The emission (colour) and the occluder (coverage) in one grid, and its pyramid.
      { to: '', body: (c) => { c.lib('lights'); return `  let e: vec4f = ${texelMean(c, c.wired('emission') ? 'emission' : 'source')};
  let hold: f32 = clamp(${c.wired('occluder') ? texelMean(c, 'occluder') : 'vec4f(0.0)'}.x, 0.0, 1.0);
  return vec4f(${c.wired('emission') ? 'max(e.rgb, vec3f(0.0))' : `bright(e, ${c.u('threshold')})`}, hold);`; } },
      ...pyramidSteps(),
      // The gather: from every place a fan of cones. A cone walks outwards in steps as long as it is wide there,
      // and reads the grid of the pyramid whose texels are that wide: so a small lamp far away is never missed,
      // and with the same steps for every place nothing flickers. What the occluder covers of a step is lost for the rest.
      { to: 'l', body: (c) => {
        // lod is a level with a fraction: between two grids it blends them, so a cone widens without a jump
        // (a jump from one grid to the next shows as a ring around a small lamp).
        const levels = c.fn('level', 'vec4f', () => {
          const read = (k) => (k ? smoothRead(c, levelGrid(c, k), +c.scale * 2 ** k) : levelGrid(c, 0) + 'At');
          c.read(levelGrid(c, 0));
          let t = '  let k: i32 = i32(floor(lod));\n  let f: f32 = fract(lod);\n';
          for (let k = 0; k < PYRAMID - 1; k++) t += `  if (k == ${k}) { return mix(${read(k)}(p), ${read(k + 1)}(p), f); }\n`;
          return t + `  return ${read(PYRAMID - 1)}(p);`;
        }, ', lod: f32');
        return `  let nd: i32 = clamp(i32(U.shadow) / 2, 8, 64);
  let da: f32 = 6.2831853 / f32(nd);
  let r: f32 = max(${c.u('radius')}, 1.0);
  let far: f32 = r * 3.0;
  let dim: f32 = clamp(${c.u('occlusion')}, 0.0, 1.0);
  var acc: vec3f = vec3f(0.0);
  for (var i: i32 = 0; i < nd; i++) {
    let ang: f32 = (f32(i) + 0.5) * da;
    let dir: vec2f = vec2f(cos(ang), sin(ang));
    var t: f32 = ${c.scale} * 0.5;
    var tr: f32 = 1.0;
    for (var j: i32 = 0; j < 64; j++) {
      if (t > far || tr < 0.004) { break; }
      // a step is as long as the cone is wide here, and reads the grids whose texels are about that wide: so the
      // steps of one cone join without a gap, and so do the cones next to each other
      let wide: f32 = ${c.scale} * clamp(t * da / ${c.scale}, 1.0, ${2 ** (PYRAMID - 1)}.0);
      let lod: f32 = clamp(log2(wide / ${c.scale}) + 0.5, 0.0, ${PYRAMID - 1}.0);
      let m: f32 = t + wide * 0.5;
      let v: vec4f = ${levels}(p + dir * m, lod);
      acc = acc + v.rgb * (tr * wide * r * r / (r * r + m * m));
      tr = tr * (1.0 - v.a * dim);
      t = t + wide;
    }
  }
  let l: vec3f = acc * da / (6.2831853 * 2.0 / U.cell) * ${c.u('exposure')}; // a dot of 20 pixels lights its surroundings at exposure 1
  let top: f32 = max(${c.u('limit')}, 0.01);
  return vec4f(l * top / (top + l), 1.0);`; } },
    ],
  },
  out: Object.fromEntries(['out', 'light'].map((name) => [name, (c) => { const lit = smoothRead(c, `${c.grid}_l`, +c.scale); return `  let s: vec4f = ${c.in('source')};
  let l: vec3f = ${lit}(p).rgb;
  let cover: f32 = clamp(max(l.r, max(l.g, l.b)), 0.0, 1.0);
  return ${name === 'light' ? 'vec4f(l, cover)' : lightOver(c, 'light only')};`; }])),
  uses: ['a neon sign that lights a wall', 'shadows of letters in front of a screen'],
};

// Glow: the bright parts of the source in a pyramid of ever wider, ever coarser grids, and those added up
// again from the widest to the finest ("u4" ... "u0"), each with its own weight and colour.
// Every level doubles the reach, so the number of levels says how far "radius" can go: 1000 pixels here, whatever
// the grid is. The tint of a level belongs to its reach, so a wider glow does not change the colours near the light.
const glowLevels = (c) => 9 + ({ full: 1, quarter: -1 }[c.choice('grid')] || 0) + (c.detail === 'finest' ? 1 : 0);
const glowWeight = (c, k) => `(pow(max(${c.u('falloff')}, 0.01), ${k}.0) * clamp(log2(max(${c.u('radius')} / ${c.scale}, 1.0)) - ${k - 1}.0, 0.0, 1.0))`;
const glowPart = (c, k) => `${levelGrid(c, k)}At(p).rgb * mix(${c.u('inner')}, ${c.u('outer')}, ${flt(Math.min(k / (PYRAMID - 1), 1))}) * ${glowWeight(c, k)}`;
export const GLOW = {
  group: 'Light', title: 'Glow', also: ['Bloom', 'Halo', 'Shine', 'Blur', 'Light'], mask: true,
  help: 'The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius". ' +
    'It is built from blurs of ever wider reach, so a wide glow costs no more than a small one. "falloff" says whether the light stays close or spreads, the two colours tint the glow near and far.',
  in: [{ name: 'source', type: 'color', help: 'the picture that glows' }],
  types: { out: 'color' },
  params: {
    radius: { v: 160, min: 4, max: 1000, soft: [4, 600], px: true, help: 'how far the glow reaches, in pixels' },
    exposure: { v: 0.5, min: 0, max: 10, perPixel: true, help: 'how bright the glow is. A field wired into it is read at every pixel: a Falloff makes it glow only near a place' },
    falloff: { v: 1.4, min: 0.3, max: 2.5, help: 'below 1 the glow stays close to what shines, above 1 it spreads wide' },
    threshold: { v: 0.5, min: 0, max: 2, perPixel: true, help: 'only what is brighter than this glows; 0 lets everything glow. A field wired into it is read at every pixel' },
    inner: { v: [1.0, 1.0, 1.0], help: 'tints the glow close to what shines' },
    outer: { v: [1.0, 1.0, 1.0], help: 'tints the glow far away' },
    blend: { v: 'add', choice: ['add', 'screen', 'glow only'], help: 'add: the glow on top of the source. screen: the same, and it never clips. glow only: without the source' },
    grid: GRID_CHOICE('half', 'the resolution of the finest glow: "full" keeps a small glow around thin lines sharp (four times the work)'),
    fieldat: FIELD_AT,
  },
  fresh: { fieldat: 'each' },
  hold: {
    prec: 'f16',
    scale: gridScale,
    steps: (c0) => { const n = glowLevels(c0); return [
      { to: '', body: (c) => { c.lib('lights'); return `  return vec4f(bright(${texelMean(c, 'source')}, ${c.u('threshold')}), 1.0);`; } },
      ...pyramidSteps(n),
      ...Array.from({ length: n - 1 }, (_, i) => n - 2 - i).map((k) => ({
        to: 'u' + k, scale: 2 ** k,
        body: (c) => {
          c.read(levelGrid(c, k));
          const wider = k === n - 2 ? levelGrid(c, k + 1) : `${c.grid}_u${k + 1}`;
          c.read(wider);
          const up = fourTaps((q) => `${wider}At(${q})`, flt(+c.scale * 2 ** k));
          return `  return vec4f(${glowPart(c, k)} + ${up}.rgb${k === n - 2 ? ` * mix(${c.u('inner')}, ${c.u('outer')}, 1.0) * ${glowWeight(c, k + 1)}` : ''}, 1.0);`;
        },
      })),
    ]; },
  },
  out: { out: (c) => { c.read(`${c.grid}_u0`); return `  let s: vec4f = ${c.in('source')};
  let l: vec3f = ${c.grid}_u0At(p).rgb * ${c.u('exposure')};
  let cover: f32 = clamp(max(l.r, max(l.g, l.b)), 0.0, 1.0);
  return ${lightOver(c, 'glow only')};`; } },
};
