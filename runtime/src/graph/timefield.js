// bbops live — Time Field: every place shows the picture from its own moment (slit-scan, time displacement).
//
// The node keeps the last pictures in a ring: one atlas of small tiles, every tile one picture (a few steps apart, "every").
// A field says for every place how far back to look: 0 is now, 1 is "depth" seconds ago. The output reads the tile that
// belongs to that moment and mixes the two nearest, so a smooth field gives a smooth picture. The field is a number at
// every place: wire a Noise, a Distance, a Pointer glow or a Shape; or choose one of the built-in sweeps.
//
// The pictures are kept at a size of their own (detail, aspect): a fixed number of cells whatever the canvas, so the memory is
// known beforehand: frames * detail ** 2 * 8 bytes at most. It is sharp enough for what a slit-scan does to a picture, not for
// small letters: the field warps the picture, it does not give it back pixel for pixel.

const FRAMES = ['8', '16', '24', '32', '48', '64', '96', '128'];
export const EVERY = ['1', '2', '3', '4', '6', '8', '12', '16'];
const DETAIL = { low: 256, medium: 384, high: 512 };
const ASPECT = { '16:9': [16, 9], '4:3': [4, 3], '1:1': [1, 1], '3:4': [3, 4], '9:16': [9, 16] };

// The tiles: width and height of one, how many in a row, and the size of the atlas.
export const ring = (c) => {
  const n = +c.choice('frames'), long = DETAIL[c.choice('detail')], [aw, ah] = ASPECT[c.choice('aspect')];
  const w = Math.round(aw >= ah ? long : long * aw / ah), h = Math.round(ah >= aw ? long : long * ah / aw);
  const cols = Math.min(n, Math.max(1, Math.floor(4096 / w))), rows = Math.ceil(n / cols);
  return { n, w, h, cols, rows, size: [cols * w, rows * h] };
};

const FIELDS = {
  'left to right': 'uv.x', 'right to left': '1.0 - uv.x', 'top to bottom': 'uv.y', 'bottom to top': '1.0 - uv.y',
  'out from the middle': 'clamp(length((uv - 0.5) * vec2f(U.grid.x / U.grid.y, 1.0)) * 1.4142, 0.0, 1.0)',
  'into the middle': '1.0 - clamp(length((uv - 0.5) * vec2f(U.grid.x / U.grid.y, 1.0)) * 1.4142, 0.0, 1.0)',
  diagonal: '(uv.x + uv.y) * 0.5',
  'rings': 'fract(length((uv - 0.5) * vec2f(U.grid.x / U.grid.y, 1.0)) * 3.0)',
};

// The ring of pictures, also for a Time Volume (timevolume.js): one tile a moment, written once every "every" steps.
export const RING_PARAMS = (tab) => ({
  frames: { tab, v: '24', choice: FRAMES, help: 'how many pictures it keeps. Above 64 a phone (the Web target) keeps 64, each further apart, so it reaches as far back' },
  every: { tab, v: '2', choice: EVERY, help: 'a picture is kept every so many steps of 1/60 s: higher reaches further back with the same memory, but moves in jumps that are blended. 64 pictures every 16 steps reach 17 seconds back' },
  detail: { tab, v: 'medium', choice: Object.keys(DETAIL), help: 'the size of the kept pictures: low 256, medium 384, high 512 on the long side' },
  aspect: { tab, v: '16:9', choice: Object.keys(ASPECT), help: 'the shape of the kept pictures: choose the shape of your canvas, or they are stretched and softer' },
});
export const ringStep = (c) => {
  const r = ring(c), every = +c.choice('every');
  return `  let t: i32 = c.x / ${r.w} + (c.y / ${r.h}) * ${r.cols};
  if (t >= ${r.n}) { return vec4f(0.0); }
  let slot: i32 = i32(floor(U.frame / ${every}.0));
  if (U.frame > 0.5 && t != slot % ${r.n}) { return ${c.grid}Raw(c); }
  let uv: vec2f = (vec2f(f32(c.x % ${r.w}), f32(c.y % ${r.h})) + 0.5) / vec2f(${r.w}.0, ${r.h}.0);
  return ${c.in('source', 'uv * U.grid')};`;
};
// A function (uv: vec2f, slot: i32) -> vec4f: the picture of a moment (a whole number of "every" steps), bilinear in its tile.
export const ringTile = (c) => {
  const r = ring(c);
  return c.fn('tile', 'vec4f', () => `  let k: i32 = ((slot % ${r.n}) + ${r.n}) % ${r.n};
  let at: vec2f = clamp(p * vec2f(${r.w}.0, ${r.h}.0) - 0.5, vec2f(0.0), vec2f(${r.w - 1}.0, ${r.h - 1}.0));
  let c0: vec2i = vec2i(floor(at));
  let f: vec2f = at - vec2f(c0);
  let o: vec2i = vec2i(k % ${r.cols}, k / ${r.cols}) * vec2i(${r.w}, ${r.h});
  let c1: vec2i = min(c0 + vec2i(1), vec2i(${r.w - 1}, ${r.h - 1}));
  let a: vec4f = mix(${c.grid}Raw(o + c0), ${c.grid}Raw(o + vec2i(c1.x, c0.y)), f.x);
  let b: vec4f = mix(${c.grid}Raw(o + vec2i(c0.x, c1.y)), ${c.grid}Raw(o + c1), f.x);
  return mix(a, b, f.y);`, ', slot: i32');
};

export const timeField = {
  group: 'Filter', title: 'Time Field', also: ['Slit-scan', 'Slitscan', 'Time displacement', 'Time warp', 'Temporal', 'Echo', 'Delay per pixel', 'Time slice', 'Time offset'],
  help: 'Every place shows the picture from its own moment: the field says how far back, from now (0) to "depth" seconds ago (1). A field that goes from left to right gives the old slit-scan, where a moving person is smeared like a wave; ' +
    'a field of your own (a Noise, a Distance, the glow of the pointer) lets time ripple as water does. It keeps a ring of small pictures, as many as "frames", so what it shows is a little softer than the picture itself.',
  in: [{ name: 'source', type: 'color', help: 'the picture that is kept and looked back in' },
    { name: 'field', type: 'mono', label: 'field', help: 'how far back every place looks, from 0 (now) to 1 (depth seconds ago). Nothing wired: one of the sweeps of "shape"' }],
  types: { out: 'color' },
  params: {
    depth: { v: 1, min: 0, max: 8, soft: [0, 3], help: 'how many seconds back a place looks where the field is 1. More than the ring holds is cut off: frames times "every" divided by 60' },
    shape: { without: 'field', v: 'left to right', choice: Object.keys(FIELDS), help: 'the field when none is wired in' },
    curve: { v: 1, min: 0.2, max: 4, help: 'above 1 most of the picture is near now, below 1 near the oldest moment' },
    offset: { v: 0, min: 0, max: 1, help: 'what is added to the field: moves the whole picture back in time' },
    ...RING_PARAMS('Memory'),
  },
  state: {
    prec: 'f16', size: (c) => ring(c).size,
    step: (c) => ringStep(c),
  },
  out: {
    out: (c) => {
      const r = ring(c), every = +c.choice('every');
      const tile = ringTile(c);
      const field = c.wired('field') ? `clamp(${c.in('field')}.x, 0.0, 1.0)` : `clamp(${FIELDS[c.choice('shape')]}, 0.0, 1.0)`;
      return `  let uv: vec2f = clamp(p / U.grid, vec2f(0.0), vec2f(1.0));
  let now: i32 = i32(floor(U.frame / ${every}.0));
  let reach: f32 = f32(min(${r.n - 1}, now));
  let back: f32 = min(pow(clamp(${field} + ${c.u('offset')}, 0.0, 1.0), ${c.u('curve')}) * ${c.u('depth')} * 60.0 / ${every}.0, reach);
  let s0: i32 = i32(floor(back));
  let w: f32 = back - f32(s0);
  let v: vec4f = mix(${tile}(uv, now - s0), ${tile}(uv, now - s0 - 1), w * select(0.0, 1.0, s0 < i32(reach)));
  return v;`;
    },
  },
  uses: ['a film where the left of the picture is a second older than the right', 'water of time that ripples around the pointer'],
};

// ----------------------------------------------------------------------------------------------------- Contour Lines
// The lines where a field has a round value, as a map (a mask), not as curves: every place works out how far it is from
// the nearest line, from the value and the slope there, so the lines have a width in pixels and stay sharp at any size.
// (As Curves, to draw and animate by their points, they would have to be read back from the graphics card: a bridge of its
// own, as the Blob Tracker has one. See plan/stylizers-21-dec-2026.md.)
export const contourLines = {
  group: 'Filter', title: 'Contour Lines', mask: false, also: ['Isolines', 'Isolines', 'Contours', 'Topographic', 'Level lines', 'Height lines', 'Iso lines', 'Map lines', 'Bands'],
  help: 'Draws the lines of a map: where the field has a round value (every 0.1, say), a line with a width in pixels. Every few lines one is a thicker "major" line. ' +
    '"level" says which band a place is in, and "distance" how far the nearest line is: with a Ramp that fills the bands with colour, with a Falloff a glow along the lines.',
  in: [{ name: 'source', type: 'mono', help: 'the field: a Noise, a Distance, a Shape, a depth' }],
  types: { lines: { type: 'mono', label: 'mask' }, level: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' } },
  params: {
    count: { v: 12, min: 1, max: 200, soft: [2, 40], step: 1, help: 'how many bands the range from "low" to "high" is cut in' },
    low: { v: 0, min: -10, max: 10, soft: [0, 1], help: 'the value where the first band starts' },
    high: { v: 1, min: -10, max: 10, soft: [0, 1], help: 'the value where the last band ends' },
    offset: { v: 0, min: -1, max: 1, help: 'moves the lines, in bands: with a time wired in they walk' },
    width: { v: 1.5, min: 0.2, max: 60, soft: [0.5, 8], px: true, help: 'the width of a line, in pixels' },
    major: { v: 5, min: 1, max: 50, step: 1, help: 'every so many lines is a major line (1: all alike)' },
    thick: { v: 2.5, min: 1, max: 10, help: 'how many times as wide a major line is' },
    reach: { tab: 'Advanced', v: 1.5, min: 0.5, max: 8, px: true, help: 'how far apart it looks for the slope, in pixels: higher is calmer on a noisy field' },
  },
  out: {
    lines: (c) => lineBody(c, 'lines'), level: (c) => lineBody(c, 'level'), distance: (c) => lineBody(c, 'distance'),
  },
  uses: ['a topographic map of a noise that drifts', 'rings around a shape that grow outwards, with every fifth ring thicker'],
};
function lineBody(c, what) {
  return `  let e: f32 = max(${c.u('reach')}, 0.25);
  let v: f32 = ${c.in('source')}.x;
  let g: vec2f = vec2f(${c.in('source', 'p + vec2f(e, 0.0)')}.x - ${c.in('source', 'p - vec2f(e, 0.0)')}.x, ${c.in('source', 'p + vec2f(0.0, e)')}.x - ${c.in('source', 'p - vec2f(0.0, e)')}.x) / (2.0 * e);
  let span: f32 = max(abs(${c.u('high')} - ${c.u('low')}), 0.00001) * select(-1.0, 1.0, ${c.u('high')} >= ${c.u('low')});
  let t: f32 = (v - ${c.u('low')}) / span * ${c.u('count')} + ${c.u('offset')};
  let idx: f32 = floor(t + 0.5);
  let per: f32 = length(g) / abs(span) * ${c.u('count')}; // bands per grid cell
  let away: f32 = abs(t - idx) / max(per, 0.00001) * U.cell; // pixels to the nearest line
${what === 'level' ? '  return vec4f(clamp(floor(t) / max(' + c.u('count') + ', 1.0), 0.0, 1.0));' : what === 'distance' ? '  return vec4f(away);' : `  let m: f32 = max(floor(${c.u('major')} + 0.5), 1.0);
  let isMajor: f32 = select(0.0, 1.0, idx - m * floor(idx / m) < 0.5);
  let w: f32 = ${c.u('width')} * mix(1.0, ${c.u('thick')}, isMajor);
  return vec4f(clamp(w * 0.5 - away + 0.5, 0.0, 1.0));`}`;
}
