// bbops live — the shared light of everything that has depth: the outputs depth, normal and thickness of
// Render Points, and the nodes Surface, Shade and Depth Composite that work with them.
//
// These are plain fields with a label. They keep to the agreement on the camera (CONCEPT.md): x to the right,
// y down, z towards the viewer; depth is how far something is from the camera along the way it looks, in CSS
// pixels, and 1e9 where there is nothing; a normal runs from -1 to 1, times the coverage.
//
// A round point is a little ball: a pixel of its dot is a place on the front of that ball. A square or a stamp
// is a card that faces the viewer. The ball is as large as the part of the dot that "depth" draws, so the rim
// of the picture is where the surface turns away.
//
// A Camera gives its numbers as four vec4s (its "parts"), wired in by camerarig.js before compiling:
//   lens         how far the canvas lies from the camera (cells), the zoom, 1 with a vanishing point
//   row0 .. row2 the turn and the shift that bring a place (from the middle of the canvas) in front of the camera

import { ownShift, inAir, raysOf } from './rays.js';
import { aroundLitAt } from './aroundlight.js';
import { PATH_RAYS, pathsOf } from './pathtrace.js';
import { ALONE, SETTLED } from './lightmemory.js';
import { STEP } from './step.js';
import { traceWide } from './motion.js';
import { FINER } from '../core/dialect.js';
import { SHADOW_SLOTS, combOf, veilOf } from './pointshadow.js';
import { meshVeilText } from './meshlamps.js';
import { FIELD_AT } from './fieldat.js';
import { smokeRays } from './smokemap.js';
import { pivoted, PIVOT } from './camerahand.js';
import { LUMA } from '../core/colour.js';
import { aoText } from './screenao.js';

export const NOTHING = '1000000000.0';

// ------------------------------------------------------------------ the camera
export const VIEW_PARTS = ['lens', 'row0', 'row1', 'row2'];
const turnRows = (c) => `  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  let unit: f32 = 0.01 * U.grid.y;
  let a: vec3f = vec3f(cos(ay), 0.0, sin(ay));
  let b: vec3f = vec3f(sin(ay) * sin(ax), cos(ax), -cos(ay) * sin(ax));
  let d: vec3f = vec3f(-sin(ay) * cos(ax), sin(ax), cos(ay) * cos(ax));
`;
const free = (c) => c.choice('mode') === 'free';
const row = (c, r, shift = '0.0') => `${turnRows(c)}  let r: vec3f = ${r};
` + (free(c) ? `  return vec4f(r, ${shift} - dot(r, vec3f(${c.u('right')}, -(${c.u('up')}), ${c.u('back')}) * unit));`
  : pivoted(c) ? `  return vec4f(r, -dot(r, ${PIVOT(c)} * unit));` : '  return vec4f(r, 0.0);'); // (an orbit around its pivot: camerahand.js)
// The same sums as the Camera does for a point (see "camera" in nodes.js): change one and change the other.
export const cameraParts = {
  lens: (c) => (free(c) ? `  return vec4f(max(${c.u('lens')}, 1.0) * 0.01 * U.grid.y, ${c.u('zoom')}, ${c.choice('ortho') === 'on' ? '0.0' : '1.0'}, 0.0);`
    : `  return vec4f(max(${c.u('distance')}, 1.0) * 0.01 * U.grid.y, ${c.u('zoom')}, ${c.choice('projection') === 'flat' ? '0.0' : '1.0'}, 0.0);`),
  row0: (c) => row(c, 'a * cos(az) - b * sin(az)'),
  row1: (c) => row(c, 'a * sin(az) + b * cos(az)'),
  row2: (c) => row(c, 'd', `max(${c.u('lens')}, 1.0) * unit`),
};
// Without a camera you look straight from the front, from twice the height of the canvas, without a vanishing point.
export const LENS = (c) => (c.wired('lens') ? c.in('lens', 'U.grid * 0.5') : 'vec4f(2.0 * U.grid.y, 1.0, 0.0, 0.0)');

// ------------------------------------------------------------------ Render Points
const softOf = (c) => `max(${c.u('soft')}, 0.02)`;
// The picture of the points: how large one cell of it is, in cells of the canvas, how much of the canvas it holds, and
// the last cell of it. On "picture" it goes with the pixels of the picture, two cells along each side of one.
export const asPicture = (c) => c.choice('grid') === 'picture';
export const cellOf = (c) => (asPicture(c) ? `(U.view.x / (U.render.x * ${FINER} * U.cell))` : c.scale);
export const extOf = (c) => (asPicture(c) ? 'U.view / U.cell' : 'ceil(U.grid / cellsz) * cellsz');
export const lastOf = (c) => (asPicture(c) ? `vec2i(U.render * ${FINER}) - vec2i(1)` : `vec2i(ceil(U.grid / ${c.scale})) - vec2i(1)`);
export const sheetOf = (c) => (asPicture(c) ? { full: 'one', twice: true } : null);
const isFlat = (c) => c.choice('shape') === 'square' || (c.choice('shape') === 'stamp' && c.wired('stamp')); // (a stamp without a picture is a disc)
// How large the ball is against the square that is drawn: where the cut of "depth" falls (see frag of Render Points).
const ballOf = (c) => ({ gaussian: '0.44853', glow: '0.41628' }[c.choice('shape')] || (isFlat(c) ? '1.0' : `(1.0 - 0.5 * ${softOf(c)})`));
export const dotPart = (c) => `  return vec4f(${c.u('scale')} * ${ballOf(c)}${c.choice('shape') === 'gaussian' ? ' * 2.0' : ''});`; // the ball of a point against its size
// A point is drawn larger or smaller than it is in space; from that the size of its ball in space.
const ballSize = (c) => `  let lens: vec4f = ${LENS(c)};
  let away: f32 = max(lens.x - q.pos.z, 0.01 * lens.x);
  let ball: f32 = r * ${ballOf(c)} / max(lens.y * mix(1.0, lens.x / away, lens.z), 0.0001);
`;
// The depth of a pixel for the depth buffer, 0 near and 1 far: the same sum as for the middle of a point.
const BUFFER = '0.5 - atan((mid + front * ball) / U.grid.y) * 0.3183099';
const front = (c) => (isFlat(c) ? '  let front: f32 = 0.0;\n' : `  let e: vec2f = uv / ${ballOf(c)};
  let front: f32 = sqrt(max(1.0 - dot(e, e), 0.0));
`);

// "facing": the normal the point carries, as the camera sees it, mixed into that of its ball. So a grain of sand takes
// the light of the slope it lies on, and a heap of grains shows its shape. x and y go along; z is always towards the viewer.
const faced = (c) => !isFlat(c) && c.has('facing');
const FACE = (c) => `  let nv: vec3f = ${c.wired('row0') ? `vec3f(dot(${c.in('row0', 'U.grid * 0.5')}.xyz, q.nrm), dot(${c.in('row1', 'U.grid * 0.5')}.xyz, q.nrm), dot(${c.in('row2', 'U.grid * 0.5')}.xyz, q.nrm))` : 'q.nrm'};
  s.more = nv.xy / max(length(nv), 0.0001);
`;

const surfaced = (c) => c.asked('depth') || c.asked('normal');
const tracked = (c) => c.asked('motion') || c.asked('id');
// With the blend "depth" and something that reads the surface, the picture itself is cut along the balls as well,
// so a colour and its normal are always of the same point.
// The Point Values in the picture that is drawn at every point (c.lends): their numbers go along with the corners of a
// point, up to four, or two where the depth or the motion of the point needs the other two. at: where they begin.
const lentBy = (c) => c.lends('stamp', c.asked('motion') || c.asked('id') || pictureOfBalls(c) ? 2 : 4);
export const lendsStamp = (c) => c.choice('shape') === 'stamp' && c.wired('stamp') && lentBy(c).n > 0;
export const lendMore = (c, two, first = 'vec2f(q.pos.z, ball)') => {
  const texts = lentBy(c).texts(), fill = Array.from({ length: (two ? 2 : 4) - texts.length }, () => '0.0');
  return `${two && first.includes('ball') ? ballSize(c) : ''}  s.more = vec4f(${[...(two ? [first] : []), ...texts, ...fill].join(', ')});\n`;
};
export const lendLine = (c, two) => (lendsStamp(c) ? lentBy(c).line(['x', 'y', 'z', 'w'].slice(two ? 2 : 0).map((k) => `more.${k}`)) : '');
export const pictureOfBalls = (c) => c.choice('blend') === 'depth' && (surfaced(c) || tracked(c));
export const ballsMore = (c) => ballSize(c) + '  s.more = vec2f(q.pos.z, ball);\n';
export const ballsZ = (c) => `  let mid: f32 = more.x;
  let ball: f32 = more.y;
${front(c)}  return ${BUFFER};`;

// The quad of a point once more, now with what its surface needs in the place of its colour:
// which way the quad lies (shorter the longer a streak is), the z of its middle and the size of its ball.
const ballQuad = (c, thick) => `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${cellOf(c)};
  let ext: vec2f = ${extOf(c)};
  let want: f32 = q.size * ${c.u('scale')};
  let least: f32 = max(want, 0.75 * cellsz);
  let r: f32 = least${c.choice('shape') === 'gaussian' ? ' * 2.0' : ''};
  var dir: vec2f = ${isFlat(c) ? 'vec2f(cos(q.turn), sin(q.turn))' : 'vec2f(1.0, 0.0)'};
  var reach: f32 = r;
  var shift: vec2f = vec2f(0.0);
${c.choice('streaks') === 'on' ? `  let way: vec2f = q.vel.xy / U.cell * ${c.u('stretch')};
  let far: f32 = length(way);
  if (far > 0.0) { dir = way / far; reach = r + 0.5 * far; shift = way * -0.5; }
` : ''}  let off: vec2f = dir * (corner.x * reach) + vec2f(-dir.y, dir.x) * (corner.y * r) + shift;
${ballSize(c)}  var s: Splat;
  s.pos = vec4f((q.pos.xy + off) / ext, select(0.0, 1.0, want > 0.0 && q.col.a > 0.001), 0.5);
${thick ? `  // A point smaller than a cell is drawn as large as a cell, and holds as much as it did.
  let keep: f32 = want / least;
` : ''}  s.col = vec4f(dir * (r / reach), q.pos.z, ball${thick ? ' * keep * keep * keep' : ''});
  s.fw = 1.0 / r;
  return s;`;
// How much of a card covers this pixel.
const card = (c) => (c.choice('shape') === 'stamp' ? `${c.in('stamp', 'U.grid * 0.5 + uv * 0.5 * min(U.grid.x, U.grid.y)')}.a`
  : `(1.0 - smoothstep(1.0 - ${softOf(c)}, 1.0, max(abs(uv.x), abs(uv.y))))`);
const outside = (c, two = false) => `${lendLine(c, two)}  if (${isFlat(c) ? `${card(c)} < 0.5` : `length(uv) > ${ballOf(c)}`}) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n`;

const lending = (c, text) => (lendsStamp(c) ? text.replace('  s.fw = 1.0 / r;\n', (a) => a + lendMore(c, false)) : text);
export const surfaceSteps = (c) => [
  // x and y of the normal, the depth, and 1 where there is a point.
  ...(surfaced(c) ? [{
    to: 's', ...sheetOf(c), prec: 'f32', count: 'points', blend: () => 'nearest', splat: (k) => (faced(k) ? ballQuad(k, false).replace('  s.fw = 1.0 / r;\n', (a) => a + FACE(k)) : lending(k, ballQuad(k, false))), ...(faced(c) ? { more: true } : lendsStamp(c) ? { more: 4 } : {}),
    frag: (k) => `${outside(k)}${front(k)}  let lens: vec4f = ${LENS(k)};
${isFlat(k) ? '  let n: vec3f = vec3f(0.0, 0.0, 1.0);\n' : `  let across: vec2f = vec2f(-col.y, col.x) / max(length(col.xy), 0.0001);
  ${faced(k) ? 'var' : 'let'} n: vec3f = normalize(vec3f(col.xy * e.x + across * e.y, front + 0.00001));
${faced(k) ? `  n = normalize(mix(n, vec3f(more, sqrt(max(1.0 - dot(more, more), 0.0))), clamp(${k.u('facing')}, 0.0, 1.0)) + vec3f(0.0, 0.0, 0.00001));\n` : ''}`}  return vec4f(n.xy, (lens.x - col.z - front * col.w) * U.cell, 1.0);`,
    z: (k) => `  let mid: f32 = col.z;
  let ball: f32 = col.w;
${front(k)}  return ${BUFFER};`,
  }] : []),
  ...(c.asked('thickness') ? [{
    to: 't', ...sheetOf(c), prec: 'f16', count: 'points', blend: () => 'add', splat: (k) => lending(k, ballQuad(k, true)), ...(lendsStamp(c) ? { more: 4 } : {}),
    frag: (k) => (isFlat(k) ? `${lendLine(k, false)}  return vec4f(2.0 * col.w * U.cell * clamp(${card(k)}, 0.0, 1.0));` : `${front(k)}  return vec4f(2.0 * front * col.w * U.cell);`),
  }] : []),
  // The nearest point of every pixel: how it moves over the screen, and its number. Cut and sorted as the surface is.
  ...(tracked(c) ? [{
    to: 'm', ...sheetOf(c), prec: 'f32', count: 'points', blend: () => 'nearest', more: lendsStamp(c) ? 4 : true,
    splat: (k) => ballQuad(k, false).replace('  s.fw = 1.0 / r;\n', `  s.fw = f32(i) + 1.0;
${c.asked('motion') && k.wired('trace') ? `  let step: vec4f = ${k.in('trace', ((w) => `vec2f(f32(i % ${w}u) + 0.5, f32(i / ${w}u) + 0.5)`)(traceWide(k.room('points'))))};
${lendsStamp(k) ? lendMore(k, true, `(step.xy - step.zw) * U.cell / ${STEP}`) : `  s.more = (step.xy - step.zw) * U.cell / ${STEP};
`}` : lendsStamp(k) ? lendMore(k, true, 'vec2f(0.0)') : '  s.more = vec2f(0.0);\n'}`),
    frag: (k) => `${outside(k, true)}  return vec4f(${lendsStamp(k) ? 'more.xy' : 'more'}, floor(fw + 0.5), 1.0);`,
    z: (k) => `  let mid: f32 = col.z;
  let ball: f32 = col.w;
${front(k)}  return ${BUFFER};`,
  }] : []),
];
// Of the four cells around a place the nearest one that holds a point counts, as for "depth": halfway between the
// numbers of two points there is nothing.
export const nearestOf = (c, give) => { c.read(c.grid + '_m'); return `  let last: vec2i = ${lastOf(c)};
  let q: vec2f = p / ${cellOf(c)} - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  var best: f32 = -1.0;
  var got: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < 4; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let s: vec4f = ${c.grid}_mRaw(clamp(o + a, vec2i(0), last));
    let w: f32 = mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y));
    if (s.w > 0.5 && w > best) { best = w; got = s; }
  }
  return ${give};`; };
export const SURFACE_OUTS = ['depth', 'normal', 'thickness', 'motion', 'id']; // only drawn when something is wired to them
export const SURFACE_TYPES = { surface: 'surface', depth: { type: 'mono', label: 'depth' }, normal: { type: 'color', label: 'normal' }, thickness: { type: 'mono', label: 'thickness' }, motion: { type: 'vector', label: 'flow' }, id: { type: 'mono', label: 'id' } };
export const surfaceOut = {
  surface: () => '  return vec4f(0.0);', // all of it on one wire: see surfacerig.js
  // Halfway between two depths there is nothing: of the four cells around a place the nearest one that holds a point counts.
  depth: (c) => { c.read(c.grid + '_s'); return `  let last: vec2i = ${lastOf(c)};
  let q: vec2f = p / ${cellOf(c)} - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  var best: f32 = -1.0;
  var d: f32 = ${NOTHING};
  for (var k: i32 = 0; k < 4; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let s: vec4f = ${c.grid}_sRaw(clamp(o + a, vec2i(0), last));
    let w: f32 = mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y));
    if (s.w > 0.5 && w > best) { best = w; d = s.z; }
  }
  return vec4f(d);`; },
  normal: (c) => { c.read(c.grid + '_s'); return `  let s: vec4f = ${c.grid}_sAt(p);
  let m: vec2f = s.xy / max(s.w, 0.0001);
  return vec4f(s.xy, sqrt(max(1.0 - dot(m, m), 0.0)) * s.w, s.w);`; },
  thickness: (c) => { c.read(c.grid + '_t'); return `  return vec4f(min(${c.grid}_tAt(p).x, 65000.0));`; },
  motion: (c) => nearestOf(c, 'vec4f(got.xy, 0.0, got.w)'),
  id: (c) => nearestOf(c, 'vec4f(got.z)'),
};

// ------------------------------------------------------------------ how they look when you display them
export const SEE = /* wgsl */ `
// A depth as light: near is white, twice the height of the canvas away is halfway, nothing is black.
fn seeDepth(v: vec4f) -> vec4f {
  if (v.x >= 100000000.0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let d: f32 = max(v.x, 0.0) / (2.0 * U.grid.y * U.cell);
  return vec4f(vec3f(1.0 / (1.0 + d * d * d * d)), 1.0);
}
fn seeThickness(v: vec4f) -> vec4f { return vec4f(vec3f(1.0 - exp(-v.x / (0.2 * U.grid.y * U.cell))), 1.0); }
fn seeNormal(v: vec4f) -> vec4f { return vec4f(v.xyz * 0.5 + vec3f(0.5 * v.w), v.w); }
`;
// A number of a thing has no brightness: every one gets a colour of its own, and 0 (nothing) stays clear.
export const SEE_ID = /* wgsl */ `
fn seeId(v: vec4f) -> vec4f {
  if (v.x < 0.5) { return vec4f(0.0); }
  let n: u32 = u32(v.x + 0.5);
  return vec4f(0.25 + 0.75 * rnd(n, 11u, 1u), 0.25 + 0.75 * rnd(n, 12u, 1u), 0.25 + 0.75 * rnd(n, 13u, 1u), 1.0);
}
`;
export const seeAs = (label) => ({ id: 'seeId', depth: 'seeDepth', thickness: 'seeThickness', normal: 'seeNormal' })[label] || null;

// ------------------------------------------------------------------ light and the screen
// A colour on a screen is not an amount of light: 0.5 on the screen is about a fifth of the light of 1. With "tone" a
// Shade turns every colour that comes in into light, adds up in light, and turns the sum back for the screen, past a
// curve that bends what is brighter than white. So everything outside the Shade keeps working with colours of the
// screen. Without "tone" (older graphs) it adds up the colours themselves, and its kernels are the ones they were.
// Volume Render and Light Cast have a light of their own and work the same way, with the same two sliders; a Fluid
// Surface hands them to the Shade inside it. So the same lamp on the same colour gives the same picture in all four.
export const LINEAR = /* wgsl */ `
fn toLight(v: vec3f) -> vec3f {
  let x: vec3f = max(v, vec3f(0.0));
  return mix(x / 12.92, pow((x + 0.055) / 1.055, vec3f(2.4)), step(vec3f(0.04045), x));
}
fn toScreen(v: vec3f) -> vec3f {
  let x: vec3f = max(v, vec3f(0.0));
  return mix(x * 12.92, 1.055 * pow(x, vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), x));
}
// A picture with its coverage in it, as light.
fn pictureLight(v: vec4f) -> vec4f { return vec4f(toLight(v.rgb / max(v.a, 0.0001)) * v.a, v.a); }
// A lamp: its colour becomes light, its strength is an amount of light already.
fn lampLit(v: vec4f) -> vec4f {
  let peak: f32 = max(max(v.r, max(v.g, v.b)), 0.0001);
  return vec4f(toLight(v.rgb / peak) * peak, v.w);
}
// The curve of film (the ACES fit): deep darks, a long shoulder. A middle grey stays about where it was.
fn filmCurve(v: vec3f) -> vec3f {
  let x: vec3f = v * 0.8;
  return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0));
}
// Colours stay as they are up to three quarters of white; only what is brighter bends, and keeps its hue (after the
// PBR Neutral tone mapper of Khronos, without the part that takes off a standard gloss).
fn trueCurve(v: vec3f) -> vec3f {
  let peak: f32 = max(v.r, max(v.g, v.b));
  if (peak <= 0.76) { return v; }
  let top: f32 = 1.0 - 0.0576 / (peak - 0.52);
  return mix(vec3f(top), v * (top / peak), 1.0 / (0.15 * (peak - top) + 1.0));
}
`;
export const linear = (c) => c.choice('tone') !== 'off';
export const lightOf = (c, colour) => { if (!linear(c)) return colour; c.lib('linear'); return `toLight(${colour})`; };
const pictureOf = (c, picture) => { if (!linear(c)) return picture; c.lib('linear'); return `pictureLight(${picture})`; };
// Glass over the picture in "behind" without a world, with "dispersion": red is bent less than green, and blue more, so
// the picture is read three times, a little apart, and the edges in it get the colours of a prism. at: where green lands
// (kernel text), by: how far the glass bends it there. Without "dispersion", or with a world (its rays split the light,
// rays.js), the one picture at "at".
const behindAt = (c, at, by) => (c.has('dispersion') && !c.wired('world') ? `${c.fn('splitBehind', 'vec4f', () => `  let k: f32 = 2.0 * max(${c.u('dispersion')}, 0.0);
  let g: vec4f = ${pictureOf(c, c.in('behind', 'at'))};
  let r: vec4f = ${pictureOf(c, c.in('behind', 'at + by * k'))};
  let b: vec4f = ${pictureOf(c, c.in('behind', 'at - by * k'))};
  return vec4f(r.r, g.g, b.b, g.a);`, ', at: vec2f, by: vec2f')}(p, ${at}, ${by})` : pictureOf(c, c.in('behind', at)));
// The lamps of a reader as light: kernel text that goes first, and the same lamps with their colour out of it.
export const litLamps = (c, list) => {
  if (!linear(c)) return { first: '', list };
  c.lib('linear');
  return { first: list.map(([, b], k) => `  let lamp${k}: vec4f = lampLit(${b});\n`).join(''), list: list.map(([a, , cc], k) => [a, `lamp${k}`, cc]) };
};
const bent = (c) => ({ film: 'filmCurve(x)', true: 'trueCurve(x)' }[c.choice('tone')] || 'x');
// The two sliders, for every node with a light of its own. more: what goes for both (a "show").
export const TONE = (tab, more = {}) => ({
  tone: { tab, keep: true, ...more, v: 'off', choice: ['off', 'film', 'true', 'open'], help: 'how the light becomes a picture, the same as on a Shade. "film" adds the lamps up as real light and rolls off what is too bright, as film does; "true" does that too but leaves colours as you picked them up to near white; "open" lets what is brighter than white through, for a Glow with a Tone Map behind it (set "light" there to linear). "off" adds up the colours of the screen, as older graphs do: bright parts clip' },
  exposure: { tab, keep: true, ...more, when: { tone: ['film', 'true', 'open'] }, port: true, late: true, v: 0, min: -8, max: 8, soft: [-3, 3], help: 'the light of this node brighter or darker, in stops: +1 is twice the light' },
});
// What the Shade gives: the sum of the light (its coverage in it) back on the screen. A shine on clear glass is much light
// and little coverage, so the curve looks at whichever of the two is the most.
export const onScreen = (c, sum) => (linear(c) ? `${c.fn('onScreen', 'vec4f', () => { c.lib('linear'); return `  let all: f32 = max(max(v.a, 0.0001), min(max(v.r, max(v.g, v.b)), 1.0));
  let x: vec3f = max(v.rgb, vec3f(0.0)) / all * exp2(${c.u('exposure')});
  return vec4f(toScreen(${bent(c)}) * all, v.a);`; }, ', v: vec4f')}(p, ${sum})` : sum);

// The same, laid over a picture of the screen that shows through: the light of that picture is added, but the curve only
// bends what was lit here. So where there is nothing of it the picture stays what it is, also when it went past a curve before.
export const onScreenOver = (c, sum, picture) => `${c.fn('onScreenOver', 'vec4f', () => { c.lib('linear'); return `  if (v.a <= 0.0 && max(v.r, max(v.g, v.b)) <= 0.0) { return b; }
  let all: f32 = max(max(v.a, 0.0001), min(max(v.r, max(v.g, v.b)), 1.0));
  let x: vec3f = max(v.rgb, vec3f(0.0)) / all * exp2(${c.u('exposure')});
  let low: f32 = max(max(b.a, 0.0001), min(max(b.r, max(b.g, b.b)), 1.0));
  let sum: vec4f = vec4f(${bent(c)} * all, v.a) + vec4f(toLight(b.rgb / low) * low, b.a) * (1.0 - v.a);
  let both: f32 = max(max(sum.a, 0.0001), min(max(sum.r, max(sum.g, sum.b)), 1.0));
  return vec4f(toScreen(sum.rgb / both) * both, sum.a);`; }, ', v: vec4f, b: vec4f')}(p, ${sum}, ${picture})`;

// ------------------------------------------------------------------ glass
// With "glass" on real, light is either mirrored or let through: what the mirror takes is gone from what is seen through
// the surface. How much that is goes with the angle, and looked at straight on it is what "index" says (Schlick). And a
// shape of the world takes colour out of the light over the whole way the ray goes through it (Beer-Lambert), as a
// wired "thickness" does. With "simple" (older graphs) the mirror lies on top, and the kernels are the ones they were.
const real = (c) => c.choice('glass') === 'real';
// How much is mirrored at the angle of "n" to "see". clear: gives kernel text, and is only asked when it is needed (asking for an
// input sets the order of the functions in a kernel).
const rimText = (c, clear, strength) => (real(c) ? `  let index: f32 = ${c.has('index') ? `max(${c.u('index')}, 1.0)` : '1.33'};
  let straight: f32 = (index - 1.0) / (index + 1.0);
  let rim: f32 = mix(straight * straight * ${clear()}, 1.0, pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0)) * ${strength};
` : `  let rim: f32 = pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0) * ${strength};
`);
// What the mirror leaves over, as "gets". A metal lets nothing through.
const passText = (mirrors, metal) => `  let gets: f32 = (1.0 - clamp(rim${mirrors ? ' + mirror' : ''}, 0.0, 1.0))${metal ? ' * (1.0 - ore)' : ''};
`;
// The colour left of white light after "way" cells through a shape, of which "reach" cells give its own colour.
const tintText = 'pow(clamp(alb, vec3f(0.001), vec3f(1.0)), vec3f(deep))';
// The shapes of the world that are glass in their shadow ("glassShadow"), for rays.js; none: every shadow is that of something
// solid. Their volumes are wired in by surfacerig.js. Each: the input with its volume, and kernel text for how clear it is,
// how strongly it mirrors, how much of a metal it is and its reach in cells.
export const panesOf = (c) => {
  if (!real(c) || c.choice('glassShadow') !== 'clear') return [];
  const own = (vol) => ({ vol, look: lookOf(c, 'middle'), metal: c.has('metal') ? metalOf(c, 'middle') : null, reach: reachOf(c) });
  return [...SURFACE_SLOTS.map((_, k) => k).filter((k) => c.wired(`s${k}solid`)).map((k) => (c.wired(`s${k}look`)
    ? { vol: `s${k}solid`, look: c.in(`s${k}look`), metal: c.wired(`s${k}metal`) ? `${c.in(`s${k}metal`)}.x` : null, reach: `${c.in(`s${k}thru`)}.y` } : own(`s${k}solid`))),
  ...(c.wired('solid') ? [own('solid')] : [])];
};
// How much light a pane lets in, looked at straight on: what rimText leaves over there.
export const straightOf = (c, strength) => { const i = c.has('index') ? `max(${c.u('index')}, 1.0)` : '1.33'; return `(1.0 - clamp((${i} - 1.0) * (${i} - 1.0) / ((${i} + 1.0) * (${i} + 1.0)) * ${strength}, 0.0, 1.0))`; };

// ------------------------------------------------------------------ what is all around
// A panorama is one picture of all that is around: its width is once around, its middle row the horizon, its top
// straight up, and its middle is straight ahead of a camera that is not turned. d: a direction in the world
// (x to the right, y down as in the picture, z towards the viewer).
export const panoramaAt = (c, input, d) => c.in(input, `vec2f(atan2(${d}.x, -${d}.z) / 6.2831853 + 0.5, asin(clamp(${d}.y, -1.0, 1.0)) / 3.14159265 + 0.5) * U.grid`);
// What a Shade sees all around in the direction d (in front of the camera): the panorama in "around", turned back
// out of the camera so it stands still when the camera moves, or the colour "environment".
export const aroundOf = (c, d) => (c.wired('around') ? `${c.fn('aroundAt', 'vec3f', () => `${c.wired('row0') ? `${VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('')}  let w: vec3f = normalize(row0.xyz * d.x + row1.xyz * d.y + row2.xyz * d.z + vec3f(0.0, 0.0, 0.000001));` : '  let w: vec3f = normalize(d + vec3f(0.0, 0.0, 0.000001));'}
  return ${lightOf(c, `${panoramaAt(c, 'around', 'w')}.rgb`)};`, ', d: vec3f')}(p, ${d})` : softboxed(c) ? `${c.fn('softboxAt', 'vec3f', () => `${c.wired('row0') ? `${VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('')}  let w: vec3f = normalize(row0.xyz * d.x + row1.xyz * d.y + row2.xyz * d.z + vec3f(0.0, 0.0, 0.000001));` : '  let w: vec3f = normalize(d + vec3f(0.0, 0.0, 0.000001));'}
  // A studio that is not there: a round softbox straight above, walls that get lighter upwards, a dark floor.
  let up: f32 = -w.y;
  let spread: f32 = cos(radians(mix(8.0, 70.0, clamp(${c.u('softboxSize')}, 0.0, 1.0))));
  let box: f32 = smoothstep(spread - 0.04, spread + 0.04, up);
  let wall: f32 = mix(0.04, 0.5, smoothstep(-0.05, 0.9, up)) * smoothstep(-0.12, 0.02, up) + 0.03;
  return ${lightOf(c, c.u('environment'))} * wall + vec3f(max(${c.u('softbox')}, 0.0) * box);`, ', d: vec3f')}(p, ${d})` : lightOf(c, c.u('environment')));
// "backdrop" on softbox (a choice of the Shade; a node without it has the colour).
const softboxed = (c) => { try { return c.choice('backdrop') === 'softbox'; } catch { return false; } };

// The soft light from all around on a surface that faces n (in front of the camera): the colour "environment", or with
// "ambient from" on around the light of the half of the panorama it faces (aroundlight.js), turned back out of the camera.
export const ambientOf = (c, n) => (c.wired('aroundLit') ? `${c.fn('ambientAt', 'vec3f', () => `${c.wired('row0') ? `${VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('')}  let w: vec3f = normalize(row0.xyz * d.x + row1.xyz * d.y + row2.xyz * d.z + vec3f(0.0, 0.0, 0.000001));` : '  let w: vec3f = normalize(d + vec3f(0.0, 0.0, 0.000001));'}
  return ${aroundLitAt(c, 'w')}.rgb;`, ', d: vec3f')}(p, ${n})` : c.choice('ambientFrom') === 'sky' ? skyAt(c, n) : lightOf(c, c.u('environment')));
// "ambient from" on sky: the colour "environment" from above and "ground" from below, as a sky over a floor. A surface that
// faces up gets the sky, one that faces down the ground, one that faces sideways half of each. Turned back out of the camera,
// so it stays where it is when the camera moves.
const skyAt = (c, n) => `${c.fn('skyAt', 'vec3f', () => `${c.wired('row0') ? `${VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('')}  let w: vec3f = normalize(row0.xyz * d.x + row1.xyz * d.y + row2.xyz * d.z + vec3f(0.0, 0.0, 0.000001));` : '  let w: vec3f = normalize(d + vec3f(0.0, 0.0, 0.000001));'}
  let up: f32 = clamp(0.5 - 0.5 * w.y, 0.0, 1.0);
  return mix(${lightOf(c, c.u('ground'))}, ${lightOf(c, c.u('environment'))}, up);`, ', d: vec3f')}(p, ${n})`;

// ------------------------------------------------------------------ Shade
export const SHADING = /* wgsl */ `
fn inView(r0: vec4f, r1: vec4f, r2: vec4f, v: vec4f) -> vec3f { return vec3f(dot(r0, v), dot(r1, v), dot(r2, v)); }
// The gloss of a lamp on a surface seen from v (GGX), as strong as the one of Light Cast.
fn glossOf(n: vec3f, l: vec3f, v: vec3f, rough: f32) -> f32 {
  let h: vec3f = normalize(l + v + vec3f(0.0, 0.0, 0.00001));
  let al: f32 = max(rough * rough, 0.002);
  let nh: f32 = max(dot(n, h), 0.0);
  let k: f32 = nh * nh * (al * al - 1.0) + 1.0;
  return al * al / (3.14159265 * k * k) * max(dot(n, l), 0.0) * 0.25;
}
`;
// One surface at one place, as a Shade with wires into "surface" works with it. far: how far it is, in cells;
// look: gloss, rough, fresnel, clear; bend: how far it bends, in cells; deep: its thickness against its reach, under 0 without one.
export const SURF = /* wgsl */ `
struct Surf { col: vec4f, n: vec3f, far: f32, look: vec4f, bend: f32, deep: f32 };
`;
// The light of the lamps on one place: what the surface scatters of it, and its shine (rays.js, "rounds").
export const LIT = /* wgsl */ `
struct Lit { lit: vec3f, shine: vec3f };
`;
// The same with how much of a metal it is, once a surface speaks of that.
export const SURF_METAL = SURF.replace('deep: f32 }', 'deep: f32, metal: f32 }');
// ... and with how much of a thin film lies on it ("film").
export const SURF_FILM = SURF.replace('deep: f32 }', 'deep: f32, metal: f32, film: f32 }');
// ... and each of them with the light it gives of itself (a Render Mesh with an emissive material), once a surface has that.
export const SURF_GLOWS = { surfglow: SURF, surfmetalglow: SURF_METAL, surffilmglow: SURF_FILM };
for (const k of Object.keys(SURF_GLOWS)) SURF_GLOWS[k] = SURF_GLOWS[k].replace(' };', ', glow: vec3f };');
export const SURFACE_SLOTS = ['surface', 'surface2', 'surface3', 'surface4'];
const RAYS = { tab: 'Rays', needs: 'world', wakes: true, late: true };
const OWN = { free: 'light', tab: 'Default light' };
// What a surface looks like: the same sliders on a Shade and on a Surface.
const LOOK = {
  gloss: { tab: 'Surface', v: 0.5, min: 0, max: 5, perPixel: true, help: 'how strong the shine of the lamps is. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)' },
  rough: { tab: 'Surface', v: 0.35, min: 0.05, max: 1, perPixel: true, help: 'low is a small sharp shine, high a wide dull one. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)' },
};
// The same on a Shade: the material of what comes in without a Surface.
export const DEFAULT_LOOK = 'Default material';
const PLAIN = { tab: DEFAULT_LOOK, look: true };
const REACH = { tab: 'Look through', v: 80, min: 1, max: 5000, soft: [10, 400], px: true };
// One that is not there until a graph speaks of it, so a Shade without it has the kernels it had.
const HAZE = { tab: 'Look through', v: 0, min: 0, max: 200, soft: [0, 60], px: true, wakes: true, late: true };
export const HAZE_MOST = 200; // the radius of the hidden Blur (surfacerig.js); every surface takes its part of it
// The same for metal: its mirror has the colour of the metal, and it scatters no light of its own.
const METAL = { tab: 'Surface', v: 0, min: 0, max: 1, wakes: true, late: true, perPixel: true, help: 'how much of a metal it is: 1 is gold, copper or steel, in the colour of the surface. A metal has no colour of its own but mirrors what is around it in that colour, so give it something to mirror: a picture in "around" of the Shade, or shapes in its "world". A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)' };
// A thin film on the surface, as on a soap bubble, oil on water or a pearl: what it mirrors and its own colour turn through
// the rainbow with the angle you look at it.
const FILM = { tab: 'Surface', v: 0, min: 0, max: 1, wakes: true, late: true, perPixel: true, help: 'a thin film on the surface, as on a soap bubble or a pearl: its colours turn through the rainbow with the angle you look at it. 0 is none. It shows best on something round with a little "gloss". A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)' };
const filmy = (c) => c.has('film') || SURFACE_SLOTS.some((_, k) => c.wired(`s${k}film`));
const filmOf = (c, xyz) => (c.has('film') ? `clamp(${c.u('film', undefined, xyz)}, 0.0, 1.0)` : '0.0');
// The text of a look ("over" and "body") with a film on it. film: kernel text for how much, or null for none.
const filmed = (c, text, film) => (film ? `${text.replace('  let over: vec3f =', '  let over0: vec3f =').replace('  let body: vec3f =', '  let body0: vec3f =')}  let much: f32 = ${film};
  let hue: vec3f = 0.5 + 0.5 * cos(6.2831853 * (vec3f(0.0, 0.33, 0.67) + 1.2 * (1.0 - clamp(dot(n, see), 0.0, 1.0)) + 0.55));
  let over: vec3f = over0 * mix(vec3f(1.0), hue * 1.4, much) + ${aroundOf(c, 'reflect(-see, n)')} * hue * (0.35 * much);
  let body: vec3f = body0 * mix(vec3f(1.0), hue * 1.2, 0.5 * much);
` : text);
// Does any surface here speak of metal? (surfacerig.js wires the metal of a Surface that does.)
export const metallic = (c) => c.has('metal') || filmy(c) || SURFACE_SLOTS.some((_, k) => c.wired(`s${k}metal`) || c.wired(`s${k}vlook`));
const metalOf = (c, xyz) => (c.has('metal') ? `clamp(${c.u('metal', undefined, xyz)}, 0.0, 1.0)` : '0.0');
const hazeOf = (c) => (c.has('haze') ? c.u('haze') : '0.0');
const MAPS = [{ name: 'roughMap', type: 'mono', help: 'how rough it is at every place, from 0 to 1; it takes the place of "rough"' },
  { name: 'clearMap', type: 'mono', help: 'how see-through it is at every place, from 0 to 1; it takes the place of "clear"' },
  { name: 'reliefMap', type: 'mono', help: 'a height at every place, white is high: scratches, pores, the grain of stone. It bends the light on top of the shape of the surface; see "relief". Put a Map in front of it to keep it on the shape' }];
// How high the white of "reliefMap" is.
const RELIEF = { tab: 'Surface', needs: 'reliefMap', v: 30, min: -1000, max: 1000, soft: [-100, 100], px: true, wakes: true, late: true, help: 'how high the white of "reliefMap" stands above the surface, in pixels; below 0 it goes in. Only the light changes: the outline and the shadows stay those of the shape' };
const reliefOf = (c) => `${c.in('reliefMap')}.x * ${c.has('relief') ? c.u('relief') : '(30.0 / U.cell)'}`;
// xyz: the place in space of what is lit (kernel text or a function that makes it), for a field in space wired into a slider
// or a map; 'middle' reads a slider at the middle of the canvas, as for a ray that lights another place. A map gets the place
// only on a node that reads its sliders per place ("fieldat" each), so older graphs keep their kernels.
const eachOf = (c) => c.choice('fieldat') === 'each';
const mapIn = (c, name, xyz) => (xyz && xyz !== 'middle' && eachOf(c) ? c.in(name, 'p', xyz) : c.in(name));
const roughOf = (c, xyz) => (c.wired('roughMap') ? `clamp(${mapIn(c, 'roughMap', xyz)}.x, 0.05, 1.0)` : c.u('rough', undefined, xyz));
const clearOf = (c, xyz) => (c.wired('clearMap') ? `${mapIn(c, 'clearMap', xyz)}.x` : c.u('clear', undefined, xyz));
const lookOf = (c, xyz) => `vec4f(${c.u('gloss', undefined, xyz)}, ${roughOf(c, xyz)}, ${c.u('fresnel', undefined, xyz)}, clamp(${clearOf(c, xyz)}, 0.0, 1.0))`;

// "lookMap": the look of the surface below and the one of this node, blended by a mask. Below a metal or a film that
// nobody spoke of is none.
const blended = (c, part, own) => (c.wired('underlook') && c.wired('lookMap') ? `mix(${c.wired('under' + part) ? c.in('under' + part) : 'vec4f(0.0)'}, ${own}, clamp(${c.in('lookMap')}.x, 0.0, 1.0))` : own);

// A surface out of plain fields, or a surface in another look. surfacerig.js wires its parts into the Shade.
export const surfaceNode = {
  group: 'Light', title: 'Surface', also: ['Material', 'Look', 'Shader', 'Paint', 'Glass', 'Metal', 'Surface material'], mask: false,
  help: 'Gives a surface a look of its own, for a Shade that lights several surfaces together. Wire the "surface" of a Render Points or a Fluid Surface into it, or make a surface out of a picture with its depth and normal. ' +
    'Then wire its "surface" into a Shade. Displaying it shows the surface in a light from the top left.',
  in: [{ name: 'surface', type: 'surface', help: 'the surface that gets this look' },
    { name: 'source', type: 'color', help: 'other colours for the surface. Without a wire into "surface": its colours (nothing wired is light grey)' },
    { name: 'depth', type: 'mono', label: 'depth', help: 'another depth, in pixels from the camera. Without a wire into "surface": its depth (nothing wired: it lies in the canvas)' },
    { name: 'normal', type: 'color', label: 'normal', help: 'another normal. Without a wire into "surface": its normal (nothing wired: it is worked out from the depth)' },
    { name: 'thickness', type: 'mono', label: 'thickness', help: 'another thickness, in pixels: how much there is to look through' },
    ...MAPS,
    { name: 'lookMap', type: 'mono', label: 'look mask', help: 'where this look counts, from 0 to 1: at 1 the surface has the look of this node, at 0 the look it came in with, and in between the two are blended, slider by slider. Wire the "material" of a Fluid Surface into it and two materials flow into each other as the fluid mixes. It needs a surface that has a look already (a Fluid Surface, another Surface)' }],
  types: { surface: 'surface' },
  params: {
    ...LOOK,
    metal: METAL,
    film: FILM,
    relief: RELIEF,
    fresnel: { tab: 'Surface', v: 0.5, min: 0, max: 3, perPixel: true, help: 'how strongly it mirrors what is around it where it turns away from you, at its rim. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)' },
    clear: { tab: 'Look through', v: 0, min: 0, max: 1, perPixel: true, help: 'how much you see through it of the surfaces behind it, and of the picture in "behind" of the Shade. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)' },
    refraction: { tab: 'Look through', v: 40, min: -500, max: 500, soft: [-100, 100], px: true, help: 'how far it bends what is behind it, in pixels' },
    reach: { ...REACH, help: 'how thick it is, in pixels, where what is behind it has the colour of the surface; thinner is clearer, thicker is darker' },
    haze: { ...HAZE, help: 'how blurry what is behind it gets where it is thick, in pixels: frosted glass. 0 is clear' },
    fieldat: FIELD_AT,
    inRays: { hidden: true, v: 'off', choice: ['off', 'on'], help: 'set by the editor, not by hand: "on" while a Shade asks this surface for its colour and look at the places its rays meet (its "rays see" on surface)' },
  },
  fresh: { fieldat: 'each' }, // a Surface made in the editor reads a field in its sliders at every place; an older graph keeps the middle
  out: { surface: () => '  return vec4f(0.0);' },
  parts: {
    // "cover" is only there behind a Map (surfacerig.js): a texture has no edge of its own, so it takes that of the surface.
    // (asked at the place a ray met, map.js: there it covers all, as the ray met the shape)
    color: (c) => (c.wired('cover') ? `  return ${c.in('source')} * ${c.choice('inRays') === 'on' ? (c.lib('rayhit'), `select(${c.in('cover')}.w, 1.0, rayAt.w > 0.5)`) : `${c.in('cover')}.w`};` : `  return ${c.in('source')};`),
    depth: (c) => `  return ${c.in('depth')};`,
    normal: (c) => `  return ${c.in('normal')};`,
    thick: (c) => `  return ${c.in('thickness')};`,
    // (with a "lookMap" over a surface that has a look: surfacerig.js wires that look into "underlook" ... "underfilm")
    look: (c) => `  return ${blended(c, 'look', lookOf(c))};`,
    thru: (c) => `  return ${blended(c, 'thru', `vec4f(${c.u('refraction')}, ${c.u('reach')}, ${hazeOf(c)}, 0.0)`)};`,
    metal: (c) => `  return ${blended(c, 'metal', `vec4f(${metalOf(c)})`)};`,
    film: (c) => `  return ${blended(c, 'film', `vec4f(${filmOf(c)})`)};`,
    relief: (c) => `  return vec4f(${reliefOf(c)});`,
  },
  uses: ['water and solid letters under one light', 'a material of your own for a depth map'],
};

// lampsOf: the lamps of a reader, from nodes.js.
// The viewport mode (plan/viewport-1-jan-2027.md): a Shade on "viewport" sends no rays through the world (no traced shadows,
// mirrors, glass or bounced light: resolveViewport in viewport.js takes its "world" and "smoke" away before it is built),
// lights with one of a few ready lamps that stay with the eye, or with the Lights of the scene, and darkens its folds from
// the depth (screenao.js). On "full", the default, everything is as it was.
const VIEW_LIGHTS = ['scene lights', 'headlight', 'three-point', 'matcap', 'hdri'];
const viewport = (c) => c.choice('mode') === 'viewport';
// A lamp that stays with the eye, as the default light of a Shade does: from "angle" around, "elevation" towards you (below
// 0: from behind, a rim), so much of the "intensity" of the Shade in the colour col.
const eyeLamp = (c, angle, elevation, much, col = [1, 1, 1], soft = '0.3') => ['vec4f(0.0, 0.0, 0.0, 1.0)',
  `vec4f(vec3f(${col.map((x) => (x * much).toFixed(3)).join(', ')}) * ${c.u('intensity')}, 1.0)`,
  `vec4f(${soft}, 1.0, ${(angle * Math.PI / 180).toFixed(5)}, ${(elevation * Math.PI / 180).toFixed(5)})`];
const VIEW_LAMPS = {
  headlight: (c) => [eyeLamp(c, -120, 65, 0.95)],
  'three-point': (c) => [eyeLamp(c, -135, 40, 0.9, [1, 0.96, 0.9]), eyeLamp(c, -20, 20, 0.35, [0.85, 0.9, 1]), eyeLamp(c, -75, -30, 0.8)],
  matcap: (c) => [eyeLamp(c, -110, 55, 0.85, [1, 0.98, 0.95], '0.6'), eyeLamp(c, 35, 25, 0.25, [0.9, 0.93, 1], '0.6'), eyeLamp(c, -90, -35, 0.9)],
  hdri: (c) => [eyeLamp(c, -120, 65, 0)], // (the panorama in "around" lights it: viewport.js sets "ambient from" on around)
};
const lampsIn = (lampsOf) => (c, ...rest) => {
  const preset = viewport(c) && VIEW_LAMPS[c.choice('viewLight')];
  return preset ? preset(c) : lampsOf(c, ...rest);
};
// The picture of the viewport mode: the light of the Shade, darkened in its folds from the depth of its surfaces.
function viewOut(c, body) {
  const lit = c.fn('vlit', 'vec4f', () => body(c));
  // (the occlusion worked out and blurred in passes of its own, viewport.js: calm; else in this pass, with its grain)
  if (c.wired('viewaoIn')) return `  let col: vec4f = ${lit}(p);
  if (col.a <= 0.0 || ${c.u('viewAO')} <= 0.0) { return col; }
  return vec4f(col.rgb / (1.0 + max(${c.u('viewAO')}, 0.0) * ${c.in('viewaoIn')}.x), col.a);`;
  const all = [...wiredOf(c).filter((k) => c.wired(`s${k}depth`)).map((k) => `s${k}depth`), ...(c.wired('depth') ? ['depth'] : [])];
  if (!all.length) return `  return ${lit}(p);`;
  const vd = c.fn('vdepth', 'f32', () => `  var d: f32 = ${GONE};
${all.map((name) => `  d = min(d, ${c.in(name)}.x / U.cell);
`).join('')}  return d;`);
  const ao = c.fn('vao', 'f32', () => aoText((q) => `${vd}(${q})`, c.u('viewAO'), c.u('viewAOReach')));
  return `  let col: vec4f = ${lit}(p);
  if (col.a <= 0.0 || ${c.u('viewAO')} <= 0.0) { return col; }
  return vec4f(col.rgb * ${ao}(p), col.a);`;
}
export const shadeNode = (lampsOf0) => { const lampsOf = lampsIn(lampsOf0); return ({
  group: 'Light', title: 'Shade', also: ['Lighting', 'Material', 'Relight', 'Phong', 'Fresnel', 'Refraction', 'Glass', '3D light', 'Renderer', 'Raytracing', 'Ray tracing', 'Shadow', 'Reflection', 'Mirror', 'Metal', 'Gold', 'Exposure', 'Ambient occlusion', 'AO'], gizmo: { kind: 'sun' }, mask: true,
  help: 'Lights what has depth. Wire the "surface" of a Render Points or a Fluid Surface into it, and more of them into the inputs that appear: one light for all of them, and the nearest covers the rest. Use the same Camera for all. ' +
    'Or wire the out, depth and normal of a Render Points into source, depth and normal. ' +
    'Lamps stand in space: a Light has a place and a z. Without a Light it uses a light of its own, which stays with the viewer. ' +
    'Wire a volume into "world" for real shadows, reflections and refraction of it. ' +
    'Raise "clear" to look through a surface, bent as by glass, at the surfaces behind it and the picture in "behind". One layer is see-through: a see-through surface behind another one is drawn closed.',
  in: [{ name: 'source', type: 'color', help: 'the colours of the surface. Nothing wired: light grey where there is a surface' },
    { name: 'surface', type: 'surface', help: 'a surface with all that belongs to it: the "surface" of a Render Points, a Fluid Surface or a Surface. One without a Surface node takes the "Default material" of this node' },
    ...SURFACE_SLOTS.slice(1).map((name) => ({ name, type: 'surface', help: 'one more surface in the same light; the nearest covers the others' })),
    { name: 'depth', type: 'mono', label: 'depth', help: 'how far the surface is from the camera, in pixels: the depth of a Render Points. Nothing wired: the surface lies in the canvas' },
    { name: 'normal', type: 'color', label: 'normal', help: 'where the surface faces: the normal of a Render Points. Nothing wired: it is worked out from the depth' },
    { name: 'behind', type: 'color', help: 'what lies behind the surface, for "clear" and "refraction"' },
    { name: 'around', type: 'color', help: 'a panorama of what is all around, to mirror: its width is once around, its middle row the horizon. It takes the place of the colour "environment" in the mirror at the rim ("fresnel") and in "reflections". Show the same panorama behind the surface with a Panorama node. A Studio Light is brighter than white: with "tone" off its highlights clip, so use film or true' },
    { name: 'world', type: 'volume', help: 'solid shapes for rays to hit: a Shape 3D, an Extrude, a Volume Combine. With a wire here they cast shadows on every surface, can be mirrored in it (see "reflections") and are seen bent through a clear one' },
    { name: 'glow', type: 'volume', help: 'the light of many points, gathered in space: a Light Gather. It lights every surface beside the lamps, without shadows' },
    { name: 'smoke', type: 'volume', help: 'smoke between the lamps and the surface: a Smoke 3D, or a Cloud with a Cache behind it. It casts its shadow on every surface (see "smokeDensity")' },
    { name: 'thickness', type: 'mono', label: 'thickness', help: 'how much there is to look through, in pixels: the thickness of a Render Points. What is behind then takes on more of the colour, and bends more, where it is thicker (see "reach")' },
    ...MAPS,
    { name: 'camera', type: 'camera', help: 'the Camera the depth was made with. Nothing wired: the one the Render Points in front of this node looks through' },
    { name: 'light', type: 'light', help: 'a Light, or a row of Lights. Nothing wired: the default light of this node' }],
  grow: { names: SURFACE_SLOTS, min: 1 }, tabs: { [DEFAULT_LOOK]: true, 'All surfaces': true, Environment: true, Rays: true, Tone: true, Viewport: true },
  types: { out: 'color', depth: { type: 'mono', label: 'depth' }, albedo: { type: 'color', label: 'albedo' }, emission: { type: 'color', label: 'emission' }, position: { type: 'color', label: 'position' },
    // (the light of the lamps alone, as the viewport mode has it. Of a Shade on full that sends rays through a world they are
    // of the full light: a held copy beside it writes them in the pass that lights it, shadeLit below and viewport.js)
    diffuse: { type: 'color', label: 'diffuse' }, specular: { type: 'color', label: 'specular' }, shadow: { type: 'color', label: 'shadow' } },
  // What a Shade made in the editor starts with: its mirror goes by "rough", it adds up in light, its glass is real and lets light through its shadow. An older graph keeps what it had.
  fresh: { rayLook: 'surface', matte: 1, denoise: 1, tone: 'film', glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', bounceSteps: 'every 4th step', glowLamps: 'asked', glowRays: 'asked', smokeLight: 'map', fieldat: 'each' },
  params: {
    // The look of what has no Surface of its own: one section, that goes when everything in this light has one ("look", see nodes.js).
    diffuse: { tab: 'All surfaces', v: 1, min: 0, max: 4, help: 'how much light of the lamps the surface scatters' },
    gloss: { ...LOOK.gloss, ...PLAIN, look: 'world' }, rough: { ...LOOK.rough, ...PLAIN, look: 'world' },
    metal: { ...METAL, ...PLAIN },
    film: { ...FILM, ...PLAIN },
    relief: { ...RELIEF, ...PLAIN },
    environment: { tab: 'Environment', v: [0.55, 0.7, 1.0], help: 'the colour of what is all around' },
    backdrop: { tab: 'Environment', v: 'colour', choice: ['colour', 'softbox'], help: 'what a shiny surface mirrors where no shape is in the way. "colour": the one colour "environment". "softbox": a photo studio that is not there: a round soft light straight above, walls in "environment" that get darker downwards, and a dark floor. It is no lamp and costs next to nothing: it only shows in reflections, as the long highlight on a car or a bottle. A panorama in "around" takes its place' },
    softbox: { tab: 'Environment', when: { backdrop: ['softbox'] }, late: true, v: 3, min: 0, max: 30, soft: [0, 8], help: 'for "softbox": how bright the soft light above is' },
    softboxSize: { label: 'softbox size', tab: 'Environment', when: { backdrop: ['softbox'] }, late: true, v: 0.45, min: 0, max: 1, help: 'for "softbox": how large the soft light above is: 0 a small lamp, 1 most of the ceiling' },
    ambient: { tab: 'Environment', v: 0.2, min: 0, max: 3, help: 'soft light from all around, so the dark side is not black' },
    ground: { tab: 'Environment', when: { ambientFrom: ['sky'] }, v: [0.36, 0.3, 0.27], help: 'for "ambient from" on sky: the colour of the light from below, as it comes off a floor' },
    fresnel: { ...PLAIN, look: 'world', v: 0.5, min: 0, max: 3, perPixel: true, help: 'how strongly the surface mirrors what is around it where it turns away from you, at its rim. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)' },
    ambientFrom: { label: 'ambient from', tab: 'Environment', v: 'colour', choice: ['colour', 'around', 'sky'], help: 'where the soft light from all around comes from. "sky": "environment" from above and "ground" from below, as a sky over a floor, without a panorama. "colour": the one colour "environment", the same on every side. "around": the panorama in "around" is a lamp too, so a surface gets the light of the half of it that it faces: bright under a soft box, in the colour of a strip beside it, darker towards a dark floor. "ambient" is still how much, and "occlusion" what the shapes keep out of it. It needs a picture in "around"' },
    clear: { ...PLAIN, v: 0, min: 0, max: 1, perPixel: true, help: 'how much you see through the surface, in the colour of the surface, of the picture in "behind" and of the surfaces behind it; without a wire into "surface" it needs one into "behind". A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)' },
    refraction: { ...PLAIN, v: 40, min: -500, max: 500, soft: [-100, 100], px: true, help: 'how far the surface bends what is behind it, in pixels' },
    glass: { tab: 'All surfaces', v: 'simple', choice: ['simple', 'real'], help: 'how a clear surface lets light through. "real": what it mirrors is no longer seen through it, more so towards its rim, and a shape that is also in "world" gets deeper in colour where it is thicker (see "reach"). "simple" lays the mirror on top and gives every thickness the same colour, as older graphs do' },
    reach: { ...REACH, ...PLAIN, needs: ['thickness', 'surface', 'world'], wakes: true, late: true, help: 'with a thickness, or "glass" on real: how thick it is, in pixels, where what is behind it has the colour of the surface; thinner is clearer, thicker is darker' },
    haze: { ...HAZE, ...PLAIN, needs: 'surface', help: 'how blurry what is behind a surface gets where it is thick, in pixels: frosted glass. 0 is clear. It blurs the other surfaces and the picture in "behind"' },
    shadows: { ...RAYS, v: 1, min: 0, max: 1, help: 'how dark the shadows are that the world casts. How soft they are is the "softness" of the Light, and a Light can be set to cast none' },
    worldRays: { label: 'rays', tab: 'Rays', needs: 'world', v: 'walk', choice: ['walk', 'exact'], help: 'how the ray off a mirror and the ray through glass find what they meet. "walk" steps along the distance to the nearest shape. "exact" works out where the ray meets a shape, for a world of Shape 3D nodes and Point Spheres joined on union (as "rays" of a Volume Surface): sharp reflections at any distance, and many shapes cost less. In any other world it is "walk"' },
    rayLook: { label: 'rays see', tab: 'Rays', needs: 'world', fixed: true, v: 'shade', choice: ['shade', 'surface'], help: 'what the ray off a mirror and the ray through glass show of a shape they meet. "surface": the look of the Surface of that shape in this Shade, with its colours and textures from a Map, so a marble ball in a chrome one is marble there too, and a matt one is matt. "shade": its colour in the volume, in the look of this Shade, as older graphs do. A shape counts as the shape of a surface when that surface is a Volume Surface of a part of "world"' },
    shadowRays: { label: 'shadow rays', tab: 'Rays', needs: 'world', v: 'walk', choice: ['walk', 'scan', 'exact'], help: '"exact", in a world of Shape 3D and Point Spheres nodes joined on union: four rays to the lamp that are each asked once where they meet a shape, hard and true to the shape; the edge of a wide lamp is fine grain instead of a smooth fade. It costs about what the walk does. how a ray to a lamp goes through the world. "walk" steps as far as the distance to the nearest shape says. "scan" is for a world whose distance says more than is true (a steep Volume Noise with "push", a fold, a Volume Code): a step is never longer than a set length that grows along the ray, another part of it in every pixel, so the rings such a world leaves in its shadows become fine grain. It takes more steps for the same reach, so a shadow from very far off can go missing at the Web target' },
    softOnWeb: { label: 'soft on the web', tab: 'Rays', needs: 'world', late: true, hidden: true, when: { softShadows: ['whole lamp'] }, v: 'off', choice: ['off', 'on'], fixed: true, help: 'for "soft shadows" on whole lamp: also on the Web target (a phone), for one pass more. Off, the Web target guesses the soft edge from one ray' },
    secondary: { label: 'secondary rays', tab: 'Rays', needs: 'world', late: true, fixed: true, v: 'exact', choice: ['exact', 'cached'], help: 'what the rays after the first one walk through: the bounce light, the shadows and the probes. "exact": the whole world, at every step. "cached": the world kept in a box of cells (a box twice the canvas each way, 128 cells at the Web target, 192 at Desktop), worked out once per picture: a heavy world (a Volume Damage, Displace, Deform or Repeat) costs a third or less, with shadows a little softer where they touch. The surface you see stays exact, and so does a Shape 3D joined on union (a floor); a heavy shape further away than the box casts no shadow. A Render walks the exact world' },
    softShadows: { label: 'soft shadows', tab: 'Rays', needs: 'world', v: 'one ray', choice: ['one ray', 'whole lamp'], help: '"one ray" guesses the soft edge of a shadow from how near one ray passes a shape: fast, but where two shadows meet it shows a fold. "whole lamp" sends the rays of neighbouring pixels to different places on the lamp and takes their mean: a clean soft shadow, also while it plays, for one pass more; a picture that stands still gets cleaner yet. On the Web target only with "soft on the web"' },
    pointShadows: { label: 'point shadows', tab: 'Rays', needs: ['surface', 'depth'], wakes: true, late: true, v: 0, min: 0, max: 1, help: 'how dark the shadows are that points cast, on each other and on every other surface in this Shade: grains, dust, a flock. They come from the first Light, so wire one in; how soft they are is its "softness". The points come from every Render Points this Shade lights, and the triangles of every Render Mesh: they cast sharp shadows, on themselves too' },
    meshShadows: { label: 'mesh shadows', tab: 'Rays', needs: ['surface', 'depth'], late: true, fixed: true, v: 'first lamp', choice: ['first lamp', 'every lamp'], help: 'for "point shadows": which Lights give the triangles of a Render Mesh a sharp shadow. "first lamp": the first Light, as for points. "every lamp": every Light of this Shade (up to 8), the sun and every lamp, from one map for all meshes: a lamp by a house throws the shadows of the trees around it. Each lamp that is on costs about as much as the first does; one that is off, or has shadows off, costs nothing. A part of a model that glows casts no shadow of a lamp (a lamp mostly sits inside it), only of a sun' },
    shadowRoom: { label: 'shadow room', tab: 'Rays', needs: ['surface', 'depth'], wakes: true, late: true, v: 100, min: 5, max: 1000, soft: [20, 300], help: 'for "point shadows": how far from the middle of the canvas points still cast a shadow, in % of its height. Smaller is sharper' },
    glassShadow: { label: 'glass shadow', tab: 'Rays', needs: 'world', when: { glass: ['real'] }, v: 'solid', choice: ['solid', 'clear'], help: 'the shadow of clear shapes of the world. "clear": light goes through them, as much as "clear" says, and takes on their colour, deeper where they are thicker (see "reach"). It goes straight on, so it draws no bright lines. "solid": they cast the shadow of something closed, as older graphs do. A surface that takes "clear" from a map stays solid' },
    glassCaustics: { label: 'glass caustics', tab: 'Rays', needs: 'world', when: { glassShadow: ['clear'] }, wakes: true, late: true, v: 0, min: 0, max: 4, soft: [0, 2], help: 'how much of the light that clear shapes of the world bend together is shown: the bright spots and lines in the shadow of glass, and next to it. 0 is none, 1 is as much as there is. The light of the first Light is followed from the lamp through the glass (see "index") to where it lands on the shapes of the world. It needs "glass shadow" on clear and a Light' },
    smokeDensity: { label: 'smoke', tab: 'Rays', needs: 'smoke', late: true, v: 3, min: 0, max: 200, soft: [0, 20], help: 'how dark the shadow of the smoke is: the same number as "density" of the Volume Render that shows it' },
    smokeLight: { label: 'smoke light', tab: 'Rays', needs: 'smoke', late: true, fixed: true, v: 'rays', choice: ['rays', 'map'], help: 'with "caustics": how the light of a lamp finds out how the smoke in its way bends it. "rays": every pixel walks to the lamp five times. "map": every lamp walks once through the smoke for a map of what it meets, and the pixels walk once for the shadow and read the rest from the map: the same shadow, about the same caustics for less than half the work, the patterns a little rounder. Lamps after the fourth still walk. Only with a Light wired' },
    caustics: { tab: 'Rays', needs: 'smoke', wakes: true, late: true, v: 0, min: 0, max: 50, soft: [0, 10], help: 'how much what is wired into "smoke" bends the light, as water and glass do: bright lines and spots in its shadow, where the light is drawn together. Wire the points of a fluid through a Points to Density into "smoke"; with "smoke" at 0 it bends the light without a shadow' },
    reflections: { ...RAYS, v: 0, min: 0, max: 1, help: 'how much of a mirror the surface is: the world shows in it, and where there is none the colour of "environment"' },
    matte: { ...RAYS, v: 0, min: 0, max: 1, help: 'how matte the mirror and the glass are: 0 is sharp, 1 is as dull as "rough" says. Near things then show clearer than far ones, as in brushed metal or frosted glass. It needs "reflections" or "clear"' },
    bounce: { ...RAYS, v: 0, min: 0, max: 3, soft: [0, 1], help: 'how much light the shapes of the world throw on each other. 0 is none, 1 is as in the real world. What hides in a corner then also gets less of "ambient"' },
    glowLamps: { label: 'glow lamps', tab: 'Rays', needs: 'world', late: true, fixed: true, v: 'found', choice: ['found', 'asked'], help: 'how bounced light finds the shapes that glow. "found": only when a bounced ray happens to meet one, so a small bright shape gives specks that take long to settle. "asked": every bounced ray also asks a place on it for its light and checks that nothing is in between, as a Render does, so the light of a glowing ball or panel on what is around it is calm at once, for one ray more. Only in a world of exact shapes where every shape that glows is a sphere or a box (a Shape 3D); elsewhere it does nothing. It does nothing without "bounce"' },
    glowRays: { label: 'glow on rays', tab: 'Rays', needs: 'world', late: true, fixed: true, v: 'off', choice: ['off', 'asked'], help: 'what the ray off a mirror and the ray through glass see of the light of shapes that glow. "asked": the place such a ray meets asks four places on the glowing shapes for their light and checks that nothing is in between, so a glass ball or a mirror in a room lit only by a glowing panel shows that room lit. "off": only the lamps and the light from all around light that place, as older graphs do; in a room lit by a glowing shape alone, glass and mirrors then look dark. Only in a world of exact shapes where every shape that glows is a sphere or a box (a Shape 3D); elsewhere it does nothing' },
    bounceSteps: { label: 'bounce while it changes', tab: 'Rays', needs: 'world', late: true, fixed: true, v: 'every step', choice: ['every step', 'every 2nd step', 'every 4th step'], help: 'how often the light that shapes throw on each other is worked out again while something in the picture changes (a shape that grows, the camera that turns). Bounced light is soft and changes slowly, so "every 4th step" draws the picture faster and the light follows a few steps later. Once nothing changes it is worked out at every step again, so the picture it comes to rest on is the same' },
    bounceFilter: { label: 'bounce filter', tab: 'Rays', needs: 'world', late: true, fixed: true, v: 'soft', choice: ['soft', 'edges'], help: 'how the grain is taken out of bounced light. "soft" smooths it wide along each surface: calm, but a patch of light that bounces off a bright shape is spread out too. "edges" smooths in a few passes that stop where the light itself changes more than its grain (a-trous, as SVGF does): the patch keeps its edge, and the grain goes as well, for three or four passes more. A Render keeps "soft". It does nothing without "bounce"' },
    occlusion: { ...RAYS, v: 0, min: 0, max: 4, soft: [0, 2], help: 'how much less of "ambient" reaches a place that is shut in by the shapes of the world: dark seams where shapes meet and in every fold. 0 is none, 1 is as it is, more is darker' },
    occludes: { ...RAYS, needs: 'world', woken: 'occlusion', v: 'ambient', choice: ['ambient', 'all'], help: 'what "occlusion" keeps out of a place that is shut in. "ambient": the soft light from all around. "all": also what the surface mirrors at its rim and in its gloss, so hollows and the floor under a shape do not glow' },
    occlusionReach: { label: 'occlusion reach', ...RAYS, woken: 'occlusion', v: 40, min: 1, max: 1000, soft: [5, 200], px: true, help: 'for "occlusion": how far around a place it looks for something that stands in the way, in pixels: low darkens only the seams, high whole corners' },
    denoise: { ...RAYS, v: 1, min: 0, max: 1, help: 'takes the grain out of a matte mirror, matte glass and bounced light, by keeping light over the last pictures and smoothing what is left: 1 is on, 0 is off and shows the bare rays of one picture. It does nothing without "matte" or "bounce"' },
    index: { ...RAYS, v: 1.33, min: 1, max: 3, soft: [1, 2.5], help: 'how strongly a clear surface bends the rays to the world: 1 is air, 1.33 water, 1.5 glass, 2.4 diamond' },
    dispersion: { ...RAYS, needs: ['world', 'behind'], late: true, v: 0, min: 0, max: 1, soft: [0, 0.3], help: 'how much the glass splits light into its colours, as a prism or a gem does: violet bends more than red, so the edges of what is seen through it get rainbow fringes. 0 is none; real glass is about 0.02, diamond 0.04, and 0.1 to 0.3 shows it well. With a "world" each ray takes a colour of its own: a few per picture, that settle into a quiet picture when nothing moves (see "denoise"). Without one the picture in "behind" is split, three times a little apart: sharp at once. It needs "clear"' },
    worldColour: { label: 'world', ...RAYS, v: [0.8, 0.8, 0.8], help: 'the colour of the shapes in the world that have none of their own, in a mirror, through a clear surface and in the light it throws on other shapes ("bounce").'
      + ' Give it the colour of the surface that shows the same shapes' },
    edges: { tab: 'All surfaces', v: 'plain', choice: ['plain', 'smooth'], help: 'how the outline of a surface is drawn, and the place where one stands in front of another. "smooth" works every pixel on such an edge out four times, so it has no steps. It is at its best with a Volume Surface on grid "picture"; "plain" takes every pixel once, as older graphs do' },
    tone: { tab: 'Tone', v: 'off', choice: ['off', 'film', 'true', 'open'], help: 'how the light becomes a picture. "film" adds the lamps up as real light and rolls off what is too bright, as film does; "true" does that too but leaves colours as you picked them up to near white; "open" lets what is brighter than white through, for a Glow with a Tone Map behind it (set "light" there to linear). "off" adds up the colours of the screen, as older graphs do: bright parts clip, also the highlights of a Studio Light in "around"' },
    exposure: { tab: 'Tone', when: { tone: ['film', 'true', 'open'] }, port: true, late: true, v: 0, min: -8, max: 8, soft: [-3, 3], help: 'the whole picture brighter or darker, in stops: +1 is twice the light' },
    angle: { ...OWN, v: -135, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from above, -135 from the top left' },
    elevation: { ...OWN, v: 40, min: 1, max: 90, help: 'how far the light stands in front of the canvas, in degrees: 90 shines from where you look' },
    intensity: { ...OWN, v: 1.2, min: 0, max: 10, help: 'how bright' },
    mode: { tab: 'Viewport', late: true, fixed: true, v: 'full', choice: ['full', 'viewport'], help: 'how much of the light is worked out. "full": everything this Shade is set to, rays through the world included. "viewport": a fast light to work in, as the viewport of a 3D program: no rays through the world (no shadows of the world, mirrors of it, glass or bounced light), the lamps of "viewport light", point and mesh shadows, and the folds darkened from the depth ("viewport AO"). The studio can switch to it by itself while you turn the view or hold a slider (the switch above the picture)' },
    viewLight: { label: 'viewport light', tab: 'Viewport', late: true, fixed: true, when: { mode: ['viewport'] }, v: 'scene lights', choice: VIEW_LIGHTS, help: 'the lamps of the viewport mode, also when the studio switches to it by itself. "scene lights": the Lights wired into "light" (or the default light). "headlight": one lamp from just above your eye, so whatever you turn to is lit. "three-point": a key light, a soft fill from the other side and a rim from behind, all staying with the eye. "matcap": the even, rounded light of a clay ball, with a bright rim. "hdri": no lamps, only the panorama in "around" as light from all around (without one, a sky). Each goes by "intensity" and "ambient"' },
    viewAO: { label: 'viewport AO', tab: 'Viewport', late: true, port: true, when: { mode: ['viewport'] }, v: 0.8, min: 0, max: 4, soft: [0, 2], help: 'in the viewport mode: how dark the folds, seams and corners get, worked out from the depth of the surfaces (no rays). 0 is none' },
    viewAOReach: { label: 'AO reach', tab: 'Viewport', late: true, port: true, when: { mode: ['viewport'] }, v: 24, min: 1, max: 400, soft: [4, 100], px: true, help: 'for "viewport AO": how far around a pixel it looks, in pixels: low darkens only the seams, high whole corners' },
    fieldat: FIELD_AT,
  },
  out: { out: (c) => (viewport(c) ? viewOut(c, shadeBody(lampsOf)) : shadeBody(lampsOf)(c)),
    // How far the nearest of all its surfaces is, in pixels: for a Depth of Field or a Depth Composite behind it.
    depth: (c) => { const all = [...wiredOf(c).filter((k) => c.wired(`s${k}depth`)).map((k) => `s${k}depth`), ...(c.wired('depth') ? ['depth'] : [])];
      return all.length ? `  var d: f32 = ${NOTHING};\n${all.map((name) => `  d = min(d, ${c.in(name)}.x);\n`).join('')}  return vec4f(d);` : `  let lens: vec4f = ${LENS(c)};\n  return vec4f(lens.x * U.cell);`; },
    // (layers of its surfaces, in the full light and on viewport alike: together, above)
    ...Object.fromEntries(['albedo', 'emission', 'position', 'diffuse', 'specular', 'shadow'].map((k) => [k, (c) => { if (!wiredOf(c).length) return '  return vec4f(0.0);'; c.lib('lights'); c.lib('shading'); return together(c, lampsOf, wiredOf(c), k); }])) },
  // What lies behind the nearest see-through surface, and how much of the most haze it gets there. surfacerig.js leads
  // both through a Blur and wires what comes out into the hidden input "back", which the picture then looks through.
  parts: { room: (c) => `  return vec4f(max(${c.has('shadowRoom') ? c.u('shadowRoom') : '100.0'}, 1.0) * 0.01 * U.grid.y);`, // for pointshadow.js
    // For lineslight.js: the look of a thread, the light from all around with "diffuse", how dark the shadows are, and the light of the node itself.
    fibre: (c) => `  return ${lookOf(c)};`, air: (c) => `  return vec4f(${lightOf(c, c.u('environment'))} * ${c.u('ambient')}, ${c.u('diffuse')});`, dark: (c) => `  return vec4f(${c.has('pointShadows') ? c.u('pointShadows') : '0.0'});`,
    shadowed: (c) => `  return vec4f(${c.has('shadows') ? `clamp(${c.u('shadows')}, 0.0, 1.0)` : '1.0'});`, // how dark the shadows of the world are, for the threads
    ...Object.fromEntries(['a', 'b', 'c'].map((s, j) => ['own' + s, (c) => `  return ${lampsOf(c, '0.3')[0][j]};`])),
    rest: (c) => together(c, lampsOf, wiredOf(c), 'rest'), wide: (c) => together(c, lampsOf, wiredOf(c), 'wide'),
    glint: shadeBody(lampsOf, 'glint'), glass: shadeBody(lampsOf, 'glass'), bounced: shadeBody(lampsOf, 'bounced'), facing: shadeBody(lampsOf, 'facing'), // for lightmemory.js
    guideN: shadeBody(lampsOf, 'guideN'), guideA: shadeBody(lampsOf, 'guideA'), // for renderdenoise.js
    glintProbe: shadeBody(lampsOf, 'glintProbe'), glassProbe: shadeBody(lampsOf, 'glassProbe'), bouncedProbe: shadeBody(lampsOf, 'bouncedProbe'),
    glintMet: shadeBody(lampsOf, 'glintMet'), glassMet: shadeBody(lampsOf, 'glassMet'), facingMet: shadeBody(lampsOf, 'facingMet'),
    lampDark: shadeBody(lampsOf, 'lampDark'), // for lampSoft (lightmemory.js)
    bouncedSpot: shadeBody(lampsOf, 'bouncedSpot'), bouncedSpotN: shadeBody(lampsOf, 'bouncedSpotN'), bouncedAgain: shadeBody(lampsOf, 'bouncedAgain'), // for lightSpot and lightAgain
    sharp: shadeBody(lampsOf, 'sharp'), pane: shadeBody(lampsOf, 'pane'), // for the Render target, per pixel (pathtrace.js)
    // The rays of the first lamp through the glass, for caustics.js.
    castRays: (c) => { c.lib('lights'); const [a, , cc] = lampsOf(c, '0.3')[0]; return worldOf(c, lampsOf).cast(a, cc); },
    // The rays of every lamp through the smoke, for smokemap.js.
    smokeRays: (c) => { c.lib('lights'); return smokeRays(c, lampsOf(c, '0.3'), c.vol('smoke', 'density')); },
    castFind: (c) => { c.lib('lights'); const [a, , cc] = lampsOf(c, '0.3')[0]; return worldOf(c, lampsOf).find(a, cc); },
    quiet: (c) => `  return vec4f(clamp(${c.u('denoise')}, 0.0, 1.0));` }, // "denoise", for the filter in there,
  uses: ['glass letters that mirror', 'a photo with depth, lit again'],
}); };
const reachOf = (c) => (c.has('reach') ? c.u('reach') : '(80.0 / U.cell)');
const FAR = '100000000.0'; // in pixels: from here on there is nothing

// The lamps on a surface that faces n, at the place "at" in front of the camera, seen from "see": adds to "lit" and "shine".
// rays: of rays.js, for the shadows; null without a world.
// veiled: the points on the surfaces cast shadows here (pointshadow.js), of the first lamp.
// The shadow of the first lamp on the nearest surface, each pixel with a ray to another place on the lamp (the part
// "lampDark"): rgb what is left of the lamp (a colour behind glass), w how far the surface is (0: none, or one that
// faces away from the lamp: it has no shadow to give, and would leak into its neighbours in a corner as light). lampSoft takes
// the mean over blocks of pixels and the picture reads that (softFar in lampText) in place of a ray of its own.
const softens = (c, rays) => !!rays && c.wired('lampSoft') && rays.plainDark;
function lampDarkText(c, lampsOf, rays, far) {
  if (!softens(c, rays)) return '  return vec4f(1.0, 1.0, 1.0, 0.0);';
  c.lib('lights');
  const own = !c.wired('lamp0a'), [a, b, cc] = lampsOf(c, '0.3')[0], cam = c.wired('row0'), k = 0;
  const world = `vec4f(la${k}.xy - U.grid * 0.5, la${k}.z, 1.0)`;
  return `${cam && !own ? VIEW_PARTS.slice(1).map((r) => `  let ${r}: vec4f = ${c.in(r, 'U.grid * 0.5')};\n`).join('') : ''}  let la${k}: vec4f = ${a};
  let lb${k}: vec4f = ${b};
  let lc${k}: vec4f = ${cc};
  let hang${k}: vec3f = ${cam && !own ? `inView(row0, row1, row2, ${world})` : `${world}.xyz`};
  var l${k}: vec4f = lampAt(vec4f(hang${k}, la${k}.w), lb${k}, lc${k}, at);
${cam && !own ? `  if (la${k}.w > 0.5) { l${k} = vec4f(inView(row0, row1, row2, vec4f(l${k}.xyz, 0.0)), l${k}.w); }\n` : ''}${rays.shadow(k, true)}  return vec4f(${rays.tintedDark ? 'dark0' : 'vec3f(dark0)'}, select(0.0, max(${far}, 0.001), dot(n, l0.xyz) > 0.0));`;
}
// softFar: kernel text, how far the surface that is lit lies; given where that is a surface of the picture itself.
function lampText(c, lampsOf, rough, rays = null, veiled = false, softFar = '') {
  if (linear(c)) c.lib('linear');
  const own = !c.wired('lamp0a'), lamps = lampsOf(c, '0.3'), cam = c.wired('row0');
  let t = cam && !own ? VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('') : '';
  const smoke = c.wired('smoke') ? raysOf(c) : null;
  const veils = veiled ? Array.from({ length: SHADOW_SLOTS }, (_, k) => `veil${k}`).filter((s) => c.wired(s)) : [];
  const combs = veiled ? SURFACE_SLOTS.map((_, k) => k).filter((k) => c.wired(`comb${k}n`)) : [];
  const meshVeiled = veiled && c.wired('meshveil'); // (every lamp: meshlamps.js)
  // (where the kept shadow is of another surface than this one, behind glass for one, the ray is sent after all)
  const soft = softFar && softens(c, rays);
  if (soft) t += `  let softv: vec4f = ${c.in('lampSoft')};
  let softOk: bool = softv.w > 0.0 && (${softFar}) > 0.0 && abs(softv.w - (${softFar})) <= 1.0 + 0.02 * abs(${softFar});
`;
  const shadowOf = (k) => { const text = rays.shadow(k), head = `  if (lc${k}.y > 0.5 && dot(n, l${k}.xyz) > 0.0) {`;
    return soft && k === 0 && text.includes(head) ? text.replace(head, `  if (softOk) { dark${k} = ${rays.tintedDark ? 'softv.rgb' : 'softv.x'}; } else if (lc${k}.y > 0.5 && dot(n, l${k}.xyz) > 0.0) {`) : text; };
  lamps.forEach(([a, b, cc], k) => {
    // A Light with a stencil in front of it ("gobo", lightrig.js): its light has the colour of the stencil where it goes through.
    const gobo = !own && c.wired(`lamp${k}g`), glow = gobo ? `(lb${k}.rgb * go${k})` : `lb${k}.rgb`;
    // A lamp hangs in the world: the camera turns it along with the points. The light of the node itself does not turn.
    const world = `vec4f(la${k}.xy - U.grid * 0.5, la${k}.z, 1.0)`;
    t += `  let la${k}: vec4f = ${a};
  let lb${k}: vec4f = ${linear(c) ? `lampLit(${b})` : b};
  let lc${k}: vec4f = ${cc};
${rays ? `  let hang${k}: vec3f = ${cam && !own ? `inView(row0, row1, row2, ${world})` : `${world}.xyz`};
` : ''}  var l${k}: vec4f = lampAt(vec4f(${rays ? `hang${k}` : cam && !own ? `inView(row0, row1, row2, ${world})` : `${world}.xyz`}, la${k}.w), lb${k}, lc${k}, at);
${cam && !own ? `  if (la${k}.w > 0.5) { l${k} = vec4f(inView(row0, row1, row2, vec4f(l${k}.xyz, 0.0)), l${k}.w); }\n` : ''}${rays ? shadowOf(k) : ''}${smoke ? smoke.smoke(k) : ''}${veils.length && k === 0 ? veilText(c, veils, lamps[0], cam) : ''}${combs.length && k === 0 ? combText(c, combs, lamps[0], cam) : ''}${meshVeiled ? meshVeilText(c, k, lamps.length, lamps[k], cam) : ''}${gobo ? goboText(c, k, cam) : ''}  lit = lit + ${glow} * (max(dot(n, l${k}.xyz), 0.0) * l${k}.w${rays ? ` * dark${k}` : ''});
  shine = shine + ${glow} * (glossOf(n, l${k}.xyz, see, ${rough()}) * l${k}.w${rays ? ` * dark${k}` : ''});
`;
  });
  // Light that was gathered in a box (a Light Gather in "glow"): read where the surface is, in the world.
  if (c.wired('glow')) {
    t += `  {
    let lift: vec3f = at${cam && !own ? ' - vec3f(row0.w, row1.w, row2.w)' : ''};
    let free: vec3f = ${cam && !own ? 'row0.xyz * lift.x + row1.xyz * lift.y + row2.xyz * lift.z' : 'lift'} + vec3f(U.grid * 0.5, 0.0);
    let gl: vec3f = ${linear(c) ? `lampLit(vec4f(${c.vol('glow', 'color')}(free).rgb, 0.0)).rgb` : `${c.vol('glow', 'color')}(free).rgb`};
    let gw: vec3f = ${c.vol('glow', 'velocity')}(free).xyz;
    let gfrom: vec3f = ${cam && !own ? 'inView(row0, row1, row2, vec4f(gw, 0.0))' : 'gw'};
    // how much of it comes from one side: all of it near one point, little between many
    let gone: f32 = clamp(length(gw) / max(dot(${c.vol('glow', 'color')}(free).rgb, ${LUMA}), 0.000001), 0.0, 1.0);
    let gdir: vec3f = normalize(gfrom + n * 0.000001);
    lit = lit + gl * mix(0.5, max(dot(n, gdir), 0.0), gone);
    shine = shine + gl * (glossOf(n, gdir, see, max(${rough()}, 0.3)) * gone);
  }
`;
  }
  return t;
}
// The stencil of lamp k lies in the canvas: the line from the lamp through the place "at" meets it somewhere, and what the
// stencil shows there is the colour of the light, as "go".
const goboText = (c, k, cam) => `  var gw${k}: vec3f = at${cam ? ' - vec3f(row0.w, row1.w, row2.w)' : ''};
${cam ? `  gw${k} = row0.xyz * gw${k}.x + row1.xyz * gw${k}.y + row2.xyz * gw${k}.z;
` : ''}  gw${k} = gw${k} + vec3f(U.grid * 0.5, 0.0);
  var gd${k}: vec3f = la${k}.xyz - gw${k};
  if (la${k}.w > 0.5) { gd${k} = vec3f(cos(lc${k}.z) * cos(lc${k}.w), sin(lc${k}.z) * cos(lc${k}.w), sin(lc${k}.w)); }
  let go${k}: vec3f = ${lightOf(c, `${c.in(`lamp${k}g`, `gw${k}.xy - gd${k}.xy * (gw${k}.z / select(gd${k}.z, 0.0001, abs(gd${k}.z) < 0.0001))`)}.rgb`)};
`;
// (a little off the surface, so a ball does not stand in its own light)
const veilText = (c, veils, lamp, cam) => `  let lift: vec3f = at + n * 0.75${cam ? ' - vec3f(row0.w, row1.w, row2.w)' : ''};
  let free: vec3f = ${cam ? 'row0.xyz * lift.x + row1.xyz * lift.y + row2.xyz * lift.z' : 'lift'};
  l0.w = l0.w * mix(1.0, ${veilOf(c, veils, lamp)}(p, free), clamp(${c.u('pointShadows')}, 0.0, 1.0));
`;
// The same for the shadow of lines (lineslight.js): how much light gets through the hair.
const combText = (c, combs, lamp, cam) => `  {
    let lift: vec3f = at + n * 0.75${cam ? ' - vec3f(row0.w, row1.w, row2.w)' : ''};
    let free: vec3f = ${cam ? 'row0.xyz * lift.x + row1.xyz * lift.y + row2.xyz * lift.z' : 'lift'};
    l0.w = l0.w * mix(1.0, ${combs.map((k) => `${combOf(c, k, lamp, `max(${c.has('shadowRoom') ? c.u('shadowRoom') : '100.0'}, 1.0) * 0.01 * U.grid.y`)}(p, free)`).join(' * ')}, clamp(${c.u('pointShadows')}, 0.0, 1.0));
  }
`;
// The normal out of a depth.
export const slopeText = (place) => `  // The slope on the side where the depth changes least: across an edge it says nothing about the surface.
  let xa: vec3f = ${place}(p + vec2f(1.0, 0.0)) - at;
  let xb: vec3f = at - ${place}(p - vec2f(1.0, 0.0));
  let ya: vec3f = ${place}(p + vec2f(0.0, 1.0)) - at;
  let yb: vec3f = at - ${place}(p - vec2f(0.0, 1.0));
  let dx: vec3f = select(xb, xa, abs(xa.z) < abs(xb.z));
  let dy: vec3f = select(yb, ya, abs(ya.z) < abs(yb.z));
`;
// The normal n of a surface with a relief on it (after Mikkelsen, "Bump mapping unparametrized surfaces on the GPU"): how
// much the height changes from one cell to the next, over how far apart those places are on the surface itself. So the
// same scratch is as deep seen from the side as from the front, and a Map in front of the height needs no normal of its own.
// key: a name for it; height: a function, how high it is at a place, in cells; far: a function, how far the surface is, in cells.
const raised = (c, key, height, far) => c.fn(`raised${key}`, 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  let d: f32 = ${far}(p);
  if (d * U.cell >= ${FAR}) { return n; }
  // Where the surface goes on: past an edge lies something else, and its height says nothing about this surface.
  let xa: f32 = abs(${far}(p + vec2f(1.0, 0.0)) - d);
  let xb: f32 = abs(${far}(p - vec2f(1.0, 0.0)) - d);
  let ya: f32 = abs(${far}(p + vec2f(0.0, 1.0)) - d);
  let yb: f32 = abs(${far}(p - vec2f(0.0, 1.0)) - d);
  let on: vec4f = 0.5 * step(vec4f(xa, xb, ya, yb), 3.0 * vec4f(xb, xa, yb, ya) + vec4f(2.0));
  // (asked in a loop, so the kernel holds the height once: under WebGL2 it takes much longer to build otherwise)
  var h: vec4f = vec4f(0.0);
  let many: i32 = min(4, max(i32(U.shadow), 16));
  for (var k: i32 = 0; k < many; k++) {
    let v: f32 = ${height}(p + select(select(select(vec2f(0.0, -on.w), vec2f(0.0, on.z), k == 2), vec2f(-on.y, 0.0), k == 1), vec2f(on.x, 0.0), k == 0)).x;
    h = h + v * vec4f(f32(k == 0), f32(k == 1), f32(k == 2), f32(k == 3));
  }
  let up: vec2f = vec2f(h.x - h.y, h.z - h.w) / max(vec2f(on.x + on.y, on.z + on.w), vec2f(0.5));
  // The step on the surface that belongs to one cell on the screen, in the plane that n stands on.
  let k: f32 = 1.0 / max(lens.y * mix(1.0, lens.x / max(d, 0.01 * lens.x), lens.z), 0.0001);
  let away: vec3f = vec3f((p - U.grid * 0.5) * k * k * lens.y * lens.z * lens.x / max(d * d, 0.0001), -1.0);
  let faces: f32 = min(dot(n, away), -0.05 * length(away));
  let dx: vec3f = vec3f(k, 0.0, 0.0) - away * (n.x * k / faces);
  let dy: vec3f = vec3f(0.0, k, 0.0) - away * (n.y * k / faces);
  let a: vec3f = cross(dy, n);
  let b: vec3f = cross(n, dx);
  let size: f32 = dot(dx, a);
  return normalize(abs(size) * n - sign(size) * (a * up.x + b * up.y) + n * 0.000001);`, ', n: vec3f');
export const SLOPE = 'normalize(cross(dx, dy) + vec3f(0.0, 0.0, 0.00001))';

// The rays of this Shade, or null when nothing is wired into "world".
const worldOf = (c, lampsOf) => {
  if (!c.wired('world')) return null;
  const rays = raysOf(c, (rough, softFar = '') => lampText(c, lampsOf, () => rough, rays, false, softFar));
  return rays;
};
const matteOf = (c, rough) => (c.has('matte') ? `${rough} * clamp(${c.u('matte')}, 0.0, 1.0)` : '0.0');
// Glass with "dispersion" goes the way of matte glass (its rays by chance, kept over the pictures), also when it is sharp.
const milkyOf = (c, rough) => (c.has('dispersion') ? `max(${matteOf(c, rough)}, 0.025)` : matteOf(c, rough));
// The kept light at a place of the picture, which is finer than the grid it was kept in: of the four cells around it
// those that lie in the plane of this surface. w is below 0 when there is none.
// Through glass w says how much of the rays met something.
const keptOf = (c, input) => c.fn({ soft: 'kept', softGlass: 'keptGlass', softBounce: 'keptBounce' }[input], 'vec4f', () => `  let lens: vec4f = ${LENS(c)};
  let q: vec2f = floor(p - 0.5) + 0.5;
  let t: vec2f = p - q;
  var sum: vec4f = vec4f(0.0);
  var all: f32 = 0.0;
${linear(c) && input === 'soft' ? '  var any: vec4f = vec4f(0.0);\n  var some: f32 = 0.0;\n' : ''}  for (var k: i32 = 0; k < 4; k++) {
    let o: vec2f = vec2f(f32(k % 2), f32(k / 2));
    let far: f32 = ${c.in('face', 'q + o')}.w;
    if (far < 0.0) { continue; }
    let there: vec3f = vec3f((q + o - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(far, 0.01 * lens.x), lens.z), 0.0001), lens.x - far);
    let off: f32 = dot(n, there - at) / (1.0 + 0.002 * far);
    let w: f32 = (mix(1.0 - t.x, t.x, o.x) * mix(1.0 - t.y, t.y, o.y) + 0.001) * exp(-0.5 * off * off);
    sum = sum + ${c.in(input, 'q + o')} * w;
    all = all + w;
${linear(c) && input === 'soft' ? `    any = any + ${c.in(input, 'q + o')} * (w + 0.001);
    some = some + w + 0.001;
` : ''}  }
${linear(c) && input === 'soft' ? `  // At the edge of a shape there may be no such cell. The sharp mirror would be a bright dot there, so what is beside it.
  if (all < 0.0005 && some > 0.0) { return any / some; }
` : ''}  if (all < 0.0005) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return sum / all;`, ', at: vec3f, n: vec3f');
// For the memory: "glint" is what the scattered rays met and how far the surface is (-1: no such rays here), "facing"
// its normal and how rough its mirror is.
// "glass" is the same through it, "bounced" what comes from all around it. clear, bend: kernel text, how much is seen through it and how far it bends (cells);
// next: from how far on another surface hides the world; alone: no other surface and no haze, so the rays see "behind" too.
// A part that ends in "Probe" is one ray of that kind that goes the same way in every picture, with in w what else
// has to stay the same: where it meets something else than before, the light there changed (lightProbe).
// A part that ends in "Met" is where the middle one of those rays lands, in the space of the world (lightMet).
const chanceText = (c, rays, whole, rough, far, { clear, bend, next, alone, metal, lampsOf }) => {
  // "sharp" and "pane": what the place that a sharp mirror or clear glass shows gets from the shapes around it, with
  // in w how far the surface is (below 0: nothing to add). Only the Render target asks, per pixel (lightSum).
  if (whole === 'sharp' || whole === 'pane') {
    const nothing = 'vec4f(0.0, 0.0, 0.0, -1.0)';
    if (c.level !== 'ultra' || !c.has('bounce')) return `  return ${nothing};`;
    const paths = pathsOf(c, rays), turn = `${c.in('eye', 'vec2f(4.5, 0.5)')}.w`;
    return `  if (${whole === 'pane' ? milkyOf(c, rough) : matteOf(c, rough)} > 0.02 || ${whole === 'pane' ? clear : rays.amount(metal)} <= 0.0 || ${c.u('bounce')} <= 0.0) { return ${nothing}; }
  return vec4f(${whole === 'pane' ? paths.pane() : paths.sharp()}(p, at, n, see, ${turn}), ${far});`;
  }
  // "facingMet": the place of the surface itself on the shape of the world it is of, when that shape has a space of its
  // own (w 0; below 0 for any other surface). So the kept light of a shape that moves is found back on the shape (lightMet).
  // "bouncedSpot" and "bouncedSpotN": where the probe of bounced light goes from, and its normal, in the space of the world
  // (w 1; below 0 where there is none). "bouncedAgain": that probe of one picture ago, sent again from there with what
  // is there now (lightAgain), only when the camera moved (else w is -2 and the probe itself says what changed).
  if (whole === 'bouncedSpot' || whole === 'bouncedSpotN' || whole === 'bouncedAgain') {
    const nothing = 'vec4f(0.0, 0.0, 0.0, -1.0)', K = rays.kit;
    if (c.level === 'ultra' || !c.has('bounce')) return `  return ${nothing};`;
    if (whole !== 'bouncedAgain') return `  if (${ALONE} || ${c.u('bounce')} <= 0.0) { return ${nothing}; }
  return vec4f(${K.toWorld()}(p, vec4f(${whole === 'bouncedSpot' ? 'at, 1.0' : 'n, 0.0'})), 1.0);`;
    const eye = (x, y) => c.in('eye', `vec2f(${x}.5, ${y}.5)`);
    return `  if (${ALONE} || ${c.u('bounce')} <= 0.0) { return ${nothing}; }
${[0, 1, 2, 3].map((x) => `  let moveE${x}: vec4f = ${eye(x, 0)} - ${eye(x, 1)};\n`).join('')}  if (dot(moveE0, moveE0) + dot(moveE1, moveE1) + dot(moveE2, moveE2) + dot(moveE3, moveE3) == 0.0) { return vec4f(0.0, 0.0, 0.0, -2.0); }
  let wat: vec4f = ${c.in('spotAt')};
  let wn: vec4f = ${c.in('spotN')};
  if (wat.w < 0.0 || wn.w < 0.0) { return ${nothing}; }
  let met: vec4f = ${rays.spreadFrom()}(p, wat.xyz, wn.xyz, 1, 7919.0);
  return vec4f(met.rgb, 1.0);`;
  }
  if (whole === 'facingMet') {
    const nothing = 'vec4f(0.0, 0.0, 0.0, -1.0)', K = rays.kit;
    if (c.level === 'ultra' || !c.asked('facingMet')) return `  return ${nothing};`;
    return `  if (${ALONE}) { return ${nothing}; }
  let place: vec3f = ${K.toWorld()}(p, vec4f(at, 1.0));
  if (abs(${K.sdf('place')}) > 2.0) { return ${nothing}; }
  let own: vec4f = ${c.vol('world', 'own')}(place);
  if (own.w < 0.5) { return ${nothing}; }
  return vec4f(own.xyz + ${ownShift(c, 'place')}, 0.0);`;
  }
  const probe = whole.endsWith('Probe'), met = whole.endsWith('Met'), part = whole.replace(/(Probe|Met)$/, ''), none = probe ? 'vec4f(0.0, 0.0, 0.0, 1.0)' : 'vec4f(0.0, 0.0, 0.0, -1.0)';
  // The Render target follows whole paths of light (pathtrace.js), and keeps nothing from one step to the next: no probe asks.
  const paths = c.level === 'ultra', from = paths && !probe && !met && part !== 'facing' ? pathsOf(c, rays) : rays;
  const sent = (many, first) => (part === 'bounced' ? `${from.spread()}(p, at, n, ${many}, ${first})`
    : part === 'glass' ? `${from.milky(alone && c.wired('behind') ? pictureOf(c, c.in('behind', `p - n.xy * bend${c.has('dispersion') ? ` * (1.0 + 2.0 * max(${c.u('dispersion')}, 0.0) * (wave - 0.5))` : ''} - (h.xy - n.xy) * max(abs(bend), 60.0 / U.cell)`)) : '')}(p, at, n, see, dull, ${many}, ${next}, ${bend}, ${first})`
      : `${from.scatter()}(p, at, n, see, dull, ${many}, ${first})`);
  if (paths && (probe || met)) return `  return ${none};`;
  if (met) return `  if (${part === 'glass' ? milkyOf(c, rough) : matteOf(c, rough)} <= 0.02 || ${part === 'glass' ? clear : rays.amount(metal)} <= 0.0 || ${ALONE}) { return ${none}; }
  return ${c.asked('facingMet') ? '' : 'vec4f('}${part === 'glass' ? `${rays.lands(true, alone && c.wired('behind') ? 'p - n.xy * bend' : '')}(p, at, n, see, ${bend})` : `${rays.lands(false)}(p, at, n, see)`}${c.asked('facingMet') ? '' : ', 1.0)'};`;
  return `  let dull: f32 = ${part === 'glass' || part === 'facing' ? milkyOf(c, rough) : matteOf(c, rough)};
${c.has('bounce') ? '' : `  if (dull <= 0.02) { return ${none}; }\n`}${part === 'facing' ? `  return vec4f(n.xy, dull, ${far});` : `  if (${part === 'bounced' ? c.u('bounce') : part === 'glass' ? clear : rays.amount(metal)} <= 0.0) { return ${probe ? none : 'vec4f(0.0)'}; }
${paths ? `  // So many paths for every time this picture is drawn: the number of that time is in the eye (lightPass).
  let many: i32 = min(${PATH_RAYS}, max(i32(U.shadow), 16));
  return ${sent('many', `${c.in('eye', 'vec2f(4.5, 0.5)')}.w`)};` : probe ? `  if (${ALONE}) { return ${none}; } // nothing is kept, so nothing asks
  let met: vec4f = ${sent('1', '7919.0')};
  return vec4f(met.rgb, 1.0 + dull + 2.0 * met.w);` : `  // Few rays when there is something to add them to, many for a picture that stands on its own. (Light from other
  // shapes takes two a picture at Desktop too, as at Web: each sends a second ray on and lights both places with the
  // lamps, so it was most of the time of a lit world. What stands still sums 1024 of them instead of 2048.)
  var many: i32 = 2;
  if (U.shadow > ${part === 'bounced' ? 96 : 48}.0) { many = 4; }
  let eye: vec4f = ${c.in('eye', 'vec2f(4.5, 0.5)')};
  if (eye.z < 0.5) { many = 24; }
  if (${ALONE}) { many = ${part === 'bounced' ? 32 : 64}; }
  // Every picture goes on where the last one stopped, also one that is drawn again without a step.
  let turn: f32 = U.frame + eye.w;
  let first: f32 = select(0.0, (turn - floor(turn / ${SETTLED}.0) * ${SETTLED}.0) * f32(many), many < 5);
  return ${sent('many', 'first')};`}`}`;
};
// What the kept rays see through a surface, over or instead of "through" (a picture times its coverage). alone: as above.
const glassText = (c, rough, alone) => `    var kept: vec4f = vec4f(0.0, 0.0, 0.0, -1.0);
    if (${milkyOf(c, rough)} > 0.02) { kept = ${keptOf(c, 'softGlass')}(p, at, n); }
    if (kept.w >= 0.0) { through = ${alone && c.wired('behind') ? 'kept' : 'kept + through * (1.0 - clamp(kept.w, 0.0, 1.0))'}; } else {
`;

// The soft light from all around. With "bounce" the part of it that other shapes hide makes way for the light they throw.
// "occlusion": less of that light where the shapes of the world stand in its way: dark seams where shapes meet.
const occluded = (c) => c.has('occlusion') && c.wired('world');
// "occludes" on all: what is around is also hidden in its mirror at the rim and on a gloss, so a hollow and the floor
// under a ball do not glow (the light that is mirrored is kept out as the ambient is).
const rimShut = (c) => occluded(c) && c.choice('occludes') === 'all';
const openText = (c) => (occluded(c) ? `  let unshut: f32 = 1.0 - clamp(${c.u('occlusion')} * ${raysOf(c, () => '').occlusion(c.u('occlusionReach'))}, 0.0, 1.0);
` : '');
const skyText = (c) => (rimShut(c) ? '' : openText(c)) + (c.wired('softBounce') ? `  var sky: vec3f = ${ambientOf(c, 'n')} * ${c.u('ambient')};
  if (${c.u('bounce')} > 0.0) {
    let near: vec4f = ${keptOf(c, 'softBounce')}(p, at, n);
    if (near.w >= 0.0) { sky = sky * (1.0 - min(${c.u('bounce')}, 1.0) * clamp(near.w, 0.0, 1.0)) + near.rgb * ${c.u('bounce')}; }
  }
` : '');
// A surface of a shape that glows shines of itself, in its colour, also where no lamp reaches (rays.js "glow").
const glowOf = (c) => (c.wired('world') ? raysOf(c, () => '').glow() : null);
const skyOf = (c) => (c.wired('softBounce') ? 'sky' : `${ambientOf(c, 'n')} * ${c.u('ambient')}`) + (occluded(c) ? ' * unshut' : '') + (glowOf(c) ? ` + vec3f(${glowOf(c)})` : '');

// The same "over" and "body" with a mirror in it: what the ray meets, or the colour of what is all around.
// With "matte" the kept light of lightmemory.js, where that is of this very surface.
// metal: kernel text for how much of a metal it is, or null when nothing here is.
// What the paths of a Render add to the place a ray met (lightSum, by way of the hidden input "more" or "moreGlass"),
// as kernel text to put behind its colour. far: how far the surface is that asks, so only the one that sent the ray gets it.
const moreOf = (c, input, far) => (c.wired(input) ? ` + ${c.fn(input + 'Of', 'vec3f', () => `  let more: vec4f = ${c.in(input)};
  if (more.w < 0.0 || abs(more.w - far) > 0.002 * far + 0.01) { return vec3f(0.0); }
  return more.rgb;`, ', far: f32')}(p, ${far})` : '');
const mirrorText = (c, rays, gloss, rough, metal, far = 'lens.x - at.z') => `${rimShut(c) ? openText(c) : ''}  let mirror: f32 = ${rays.amount(metal)};
  var around: vec3f = ${aroundOf(c, 'reflect(-see, n)')}${rimShut(c) ? ' * unshut' : ''};
  if (mirror > 0.0) {
${c.wired('soft') ? `    var kept: vec4f = vec4f(0.0, 0.0, 0.0, -1.0);
    if (${matteOf(c, rough)} > 0.02) { kept = ${keptOf(c, 'soft')}(p, at, n); }
    if (kept.w >= 0.0) { around = kept.rgb; } else {
` : ''}    let met: vec4f = ${rays.mirror()};
    if (met.w > 0.0) { around = met.rgb${moreOf(c, 'more', far)}; }
${c.wired('soft') ? '    }\n' : ''}  }
${metal ? metalText(`shine * ${gloss}`, 'min(rim + mirror, 1.0 + rim)', metal) : `  let over: vec3f = shine * ${gloss} + around * min(rim + mirror, 1.0 + rim);
`}${skyText(c)}  let body: vec3f = alb * (lit * ${c.u('diffuse')} + ${skyOf(c)}) * (1.0 - mirror);
`;
// The shine and the mirror ("around", as much of it as "much") of something that may be a metal: in its own colour, and
// white where it turns away from you, as all metal is.
const metalText = (shine, much, metal) => `  let ore: f32 = ${metal};
  let edge: f32 = pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0);
  let over: vec3f = ${shine} * mix(vec3f(1.0), alb, ore) + around * mix(vec3f(${much}), alb + (vec3f(1.0) - alb) * edge, ore);
`;
// The same without a world to mirror.
const plainText = (c, gloss, metal) => `${rimShut(c) ? openText(c) : ''}${metal ? `  let around: vec3f = ${aroundOf(c, 'reflect(-see, n)')}${rimShut(c) ? ' * unshut' : ''};
${metalText(`shine * ${gloss}`, 'rim', metal)}` : `  let over: vec3f = shine * ${gloss}${rimShut(c) ? ' * mix(1.0, unshut, 0.5)' : ''} + ${aroundOf(c, 'reflect(-see, n)')}${rimShut(c) ? ' * unshut' : ''} * rim;
`}${skyText(c)}  let body: vec3f = alb * (lit * ${c.u('diffuse')} + ${skyOf(c)})${metal ? ' * (1.0 - ore)' : ''};
`;

// With "edges" on smooth. front: the name of a function, how far the nearest thing at a place is; one: that of the light
// at a place. Where something ends in a pixel, or stands in front of something else, the pixel is the mean of four places
// in it. Anywhere else one will do, so this costs next to nothing.
const smoothEdges = (c, front, one) => `  let lens: vec4f = ${LENS(c)};
  let px: vec2f = U.view / U.render / U.cell; // a pixel, in cells
  let d: f32 = ${front}(p);
  let l: f32 = abs(${front}(p - vec2f(px.x, 0.0)) - d);
  let r: f32 = abs(${front}(p + vec2f(px.x, 0.0)) - d);
  let u: f32 = abs(${front}(p - vec2f(0.0, px.y)) - d);
  let v: f32 = abs(${front}(p + vec2f(0.0, px.y)) - d);
  // As wide as a pixel is where the surface lies. A slope is no edge: there it goes as far down on one side as up on the other.
  let wide: f32 = 0.7 * px.x / max(lens.y * mix(1.0, lens.x / clamp(d, 0.01 * lens.x, 10.0 * lens.x), lens.z), 0.0001);
  var many: i32 = 1;
  if (max(l, r) > 3.0 * min(min(l, r), 20.0 * wide) + wide || max(u, v) > 3.0 * min(min(u, v), 20.0 * wide) + wide) { many = 4; }
  let apart: vec2f = select(0.0, 0.5, many > 1) * px;
  var sum: vec4f = vec4f(0.0);
  // (the light is named once here: a kernel under WebGL2 holds all of it for every time it is named, and takes as long to build)
${c.level === 'low' ? `  // On the Web target two places across the pixel, not four: half the work on every edge (weblimits.js).
  if (many > 1) { many = 2; }
  for (var k: i32 = 0; k < many; k++) { sum = sum + ${one}(p + (vec2f(f32(k), f32(k)) - 0.5) * apart); }` : `  for (var k: i32 = 0; k < many; k++) { sum = sum + ${one}(p + (vec2f(f32(k & 1), f32(k >> 1u)) - 0.5) * apart); }`}
  return sum / f32(many);`;
// The same for surfaces that say how near their rays passed a thing (the part "edge" of a Volume Surface on grid
// "picture"). Four places in a pixel only know of each whether the thing is there, so an outline had three to five steps
// between there and not there, and none where the picture is too large for four rays a pixel. A place that just missed
// a thing knows how near: within one cell, that much of it is covered by the thing. Its share goes to the places in this
// pixel that do show the thing, or else to the pixel beside it that does. So an outline runs from 0 to 1 without a step.
// near: the name of a function that gives, at a place, how far the nearest surface is, how near a ray passed something on
// its way there (in cells of its picture) and how far away that was.
const smoothPassed = (c, near, one) => `  let lens: vec4f = ${LENS(c)};
  let px: vec2f = U.view / U.render / U.cell; // a pixel, in cells
  var d: f32 = 0.0;
  var beside: vec4f = vec4f(0.0); // how far it is one pixel to the left, the right, up and down
  var ds: vec4f = vec4f(0.0); // at four places in the pixel: how far,
  var es: vec4f = vec4f(0.0); // how near a ray passed a thing,
  var ts: vec4f = vec4f(0.0); // and how far away that was
  // (one loop: the function stands once in the kernel)
  for (var j: i32 = 0; j < 9; j++) {
    let k: i32 = (j + 3) % 4;
    let pick: vec4f = vec4f(f32(k == 0), f32(k == 1), f32(k == 2), f32(k == 3));
    var off: vec2f = (vec2f(f32(k & 1), f32(k >> 1u)) - 0.5) * 0.5 * px;
    if (j == 0) { off = vec2f(0.0); }
    if (j > 0 && j < 5) { off = vec2f(f32(k < 2) * (f32(k) * 2.0 - 1.0), f32(k > 1) * (f32(k) * 2.0 - 5.0)) * px; }
    let s: vec3f = ${near}(p + off);
    if (j == 0) { d = s.x; }
    if (j > 0 && j < 5) { beside = beside + pick * s.x; }
    if (j > 4) { ds = ds + pick * s.x; es = es + pick * s.y; ts = ts + pick * s.z; }
  }
  let l: f32 = abs(beside.x - d);
  let r: f32 = abs(beside.y - d);
  let u: f32 = abs(beside.z - d);
  let v: f32 = abs(beside.w - d);
  let wide: f32 = 0.7 * px.x / max(lens.y * mix(1.0, lens.x / clamp(d, 0.01 * lens.x, 10.0 * lens.x), lens.z), 0.0001);
  // How much of each place is covered by what its ray just missed: half of it when the edge runs through its middle, none
  // from half a cell away. Further off, up to the next place, the same number goes below zero: that much of the place
  // beside it, which does show the thing, is not covered. So the outline is as wide as it was, without the steps.
  let felt: vec4f = step(es, vec4f(1.5));
  let cov: vec4f = clamp(vec4f(0.5) - es, vec4f(-0.5), vec4f(0.5)) * felt;
  var many: i32 = 1;
  if (max(l, r) > 3.0 * min(min(l, r), 20.0 * wide) + wide || max(u, v) > 3.0 * min(min(u, v), 20.0 * wide) + wide) { many = 4; }
  if (dot(felt, vec4f(1.0)) > 0.0) { many = 4; }
  var share: vec4f = vec4f(1.0, 0.0, 0.0, 0.0);
  var extra: f32 = 0.0;
  var aside: vec2f = vec2f(0.0);
  if (many > 1) {
    let on: vec4f = ${c.level === 'low' ? 'vec4f(1.0, 0.0, 0.0, 1.0)' : 'vec4f(1.0)'}; // (on the Web target two places across the pixel, not four: weblimits.js)
    share = on / dot(on, vec4f(1.0));
    // Which of the places show the thing that another just missed: those nearer than halfway to where it was missed.
    var fronts: vec4f = vec4f(0.0);
    var most: f32 = -1.0;
    var midway: f32 = 0.0;
    for (var k: i32 = 0; k < 4; k++) {
      let pick: vec4f = vec4f(f32(k == 0), f32(k == 1), f32(k == 2), f32(k == 3));
      let part: f32 = dot(cov * on, pick);
      if (dot(felt * on, pick) <= 0.0) { continue; }
      let mid: f32 = 0.5 * (dot(ds, pick) + dot(ts, pick));
      fronts = max(fronts, step(ds, vec4f(mid)) * on);
      if (part > most) { most = part; midway = mid; }
    }
    var give: vec4f = cov * share * (vec4f(1.0) - fronts);
    var moved: f32 = dot(give, vec4f(1.0));
    let takers: f32 = dot(fronts, vec4f(1.0));
    if (takers > 0.5) {
      // (what the places that show it give up is never more than they have)
      let keep: f32 = select(1.0, min(1.0, dot(fronts, share) / max(-moved, 0.0001)), moved < 0.0);
      share = share - give * keep + fronts * (moved * keep / takers);
    } else {
      give = max(give, vec4f(0.0));
      moved = dot(give, vec4f(1.0));
    }
    if (takers <= 0.5 && moved > 0.0) {
      // None of them shows it: then the pixel beside this one does, the nearest of the four.
      var best: f32 = midway;
      if (beside.x < best) { best = beside.x; aside = vec2f(-px.x, 0.0); }
      if (beside.y < best) { best = beside.y; aside = vec2f(px.x, 0.0); }
      if (beside.z < best) { best = beside.z; aside = vec2f(0.0, -px.y); }
      if (beside.w < best) { best = beside.w; aside = vec2f(0.0, px.y); }
      if (best < midway) { share = share - give; extra = moved; }
    }
  }
  let apart: vec2f = select(0.0, 0.5, many > 1) * px;
  var sum: vec4f = vec4f(0.0);
  // (the light is named once here: a kernel under WebGL2 holds all of it for every time it is named, and takes as long to build)
  for (var k: i32 = 0; k < 5; k++) {
    let pick: vec4f = vec4f(f32(k == 0), f32(k == 1), f32(k == 2), f32(k == 3));
    let part: f32 = select(dot(share, pick), extra, k == 4);
    if (part <= 0.0) { continue; }
    let at: vec2f = select(p + (vec2f(f32(k & 1), f32(k >> 1u)) - 0.5) * apart, p + aside, k == 4);
    sum = sum + ${one}(at) * part;
  }
  return sum;`;
const smooth = (c, part) => part === 'out' && c.choice('edges') === 'smooth';

const wiredOf = (c) => SURFACE_SLOTS.map((_, k) => k).filter((k) => PIECES.some((s) => c.wired(`s${k}${s}`)));
function shadeBody(lampsOf, part = 'out') { return (c) => {
  const some = wiredOf(c), apart = SURFACE_SLOTS.some((name) => c.wired(name)) && !some.length;
  if (!smooth(c, part) || apart || !(some.length || c.wired('depth'))) return shadeText(lampsOf, part)(c);
  const one = c.fn('one', 'vec4f', () => shadeText(lampsOf, part)(c));
  // The nearest of all surfaces: those on the wires, and what is wired into "depth".
  const front = c.fn('front', 'f32', () => `  var d: f32 = ${GONE};
${[...some.filter((k) => c.wired(`s${k}depth`)).map((k) => `s${k}depth`), ...(c.wired('depth') ? ['depth'] : [])].map((name) => `  d = min(d, ${c.in(name)}.x / U.cell);\n`).join('')}  return d;`);
  // Surfaces that say how near their rays passed a thing (a Volume Surface on grid "picture"): then an outline has no steps.
  const edged = some.filter((k) => c.wired(`s${k}edge`));
  if (!edged.length) return smoothEdges(c, front, one);
  const near = c.fn('near', 'vec3f', () => `  let d: f32 = ${front}(p);
  var e: f32 = 8.0;
  var far: f32 = 0.0;
${edged.map((k) => `  let e${k}: vec4f = ${c.in(`s${k}edge`)};
  if (e${k}.x < e) { e = e${k}.x; far = e${k}.y / U.cell; }
`).join('')}  if (far >= d) { e = 8.0; } // (what it passed lies behind a surface of another wire)
  return vec3f(d, e, far);`);
  return smoothPassed(c, near, one);
}; }
function shadeText(lampsOf, part) { return (c) => {
  c.lib('lights'); c.lib('shading');
  const some = wiredOf(c);
  if (some.length) return together(c, lampsOf, some, part);
  if (SURFACE_SLOTS.some((name) => c.wired(name))) return '  return vec4f(0.0);'; // wires that lead to no surface
  lampsOf(c, '0.3'); // asked for first: the order in which functions are asked for is their order in the kernels
  const depthAt = (at) => (c.wired('depth') ? `${c.in('depth', at)}.x / U.cell` : 'lens.x');
  // Where the surface is, in front of the camera: from the middle of the picture, in cells.
  const place = c.fn('place', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  var far: f32 = ${depthAt('p')};
  if (far * U.cell >= ${FAR}) { far = lens.x; }
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(far, 0.01 * lens.x), lens.z), 0.0001), lens.x - far);`);
  let t = `  let lens: vec4f = ${LENS(c)};
  let at: vec3f = ${place}(p);
`;
  if (c.wired('normal')) t += `  let nv: vec4f = ${c.in('normal')};
  var n: vec3f = vec3f(0.0, 0.0, 1.0);
  if (nv.w > 0.001 && dot(nv.xyz, nv.xyz) > 0.000001) { n = normalize(nv.xyz); }
`;
  else if (c.wired('depth')) t += `${slopeText(place)}  let n: vec3f = ${SLOPE};
`;
  else t += '  let n: vec3f = vec3f(0.0, 0.0, 1.0);\n';
  if (c.wired('reliefMap')) t = `${t.replace('  let n: vec3f', '  var n: vec3f')}  n = ${raised(c, '', c.fn('height', 'vec4f', () => `  return vec4f(${reliefOf(c)});`), c.fn('farAt', 'f32', () => `  let lens: vec4f = ${LENS(c)};\n  return ${depthAt('p')};`))}(p, n);
`;
  const cover = c.wired('normal') ? 'nv.w' : c.wired('depth') ? `select(1.0, 0.0, ${c.in('depth')}.x >= ${FAR})` : '1.0';
  t += `  let src: vec4f = ${c.wired('source') ? c.in('source') : `vec4f(0.8, 0.8, 0.8, 1.0) * ${cover}`};
${c.wired('world') ? `  if (src.a <= 0.0) { return vec4f(0.0${part === 'out' ? '' : ', 0.0, 0.0, -1.0'}); } // no rays from nothing\n` : ''}  let see: vec3f = normalize(vec3f(at.xy * -lens.z, max(lens.x - at.z, 0.01 * lens.x)));
${part === 'out' ? '  var lit: vec3f = vec3f(0.0);\n  var shine: vec3f = vec3f(0.0);\n' : ''}`;
  if (part === 'guideN') return `${t}  return vec4f(n, lens.x - at.z);`;
  if (part === 'guideA') return `${t}  return vec4f(${lightOf(c, 'src.rgb / max(src.a, 0.0001)')}, 1.0);`;
  const rays = worldOf(c, lampsOf);
  if (part === 'lampDark') return t.replace('return vec4f(0.0, 0.0, 0.0, -1.0); } // no rays', 'return vec4f(1.0, 1.0, 1.0, 0.0); } // no rays') + lampDarkText(c, lampsOf, rays, 'lens.x - at.z');
  if (part !== 'out') return t + chanceText(c, rays, part, roughOf(c), 'lens.x - at.z', { lampsOf, clear: clearOf(c), metal: c.has('metal') ? metalOf(c) : null, next: GONE, alone: true,
    bend: `${c.u('refraction')}${c.wired('thickness') ? ` * (1.0 - exp(-max(${c.in('thickness')}.x / U.cell, 0.0) / max(${reachOf(c)}, 0.0001)))` : ''}` });
  t += lampText(c, lampsOf, () => roughOf(c), rays, true, 'lens.x - at.z');
  t += `  let alb: vec3f = ${lightOf(c, 'src.rgb / max(src.a, 0.0001)')};
${rimText(c, () => `clamp(${clearOf(c)}, 0.0, 1.0)`, c.u('fresnel'))}${filmed(c, rays?.mirrors ? mirrorText(c, rays, c.u('gloss'), roughOf(c), c.has('metal') ? metalOf(c) : null) : plainText(c, c.u('gloss'), c.has('metal') ? metalOf(c) : null), c.has('film') ? filmOf(c) : null)}`;
  if (!c.wired('behind') && !rays) return `${t}  return ${onScreen(c, 'vec4f((body + over) * src.a, src.a)')};`;
  // With a thickness the surface is a body: it shows what is behind it, bent, and so covers the straight picture it is laid
  // over, also where "behind" is empty (the black of a Stripes is).
  const thick = c.wired('thickness'), body = real(c) && !!rays && !thick;
  if (real(c)) t += passText(rays?.mirrors, c.has('metal'));
  return t + `  ${rays ? 'var' : 'let'} clear: f32 = clamp(${clearOf(c)}, 0.0, 1.0);
${c.wired('thickness') ? `  let deep: f32 = max(${c.in('thickness')}.x / U.cell, 0.0) / max(${reachOf(c)}, 0.0001);
  // Every bit of the way takes away the same part of the light, so the colour deepens with the thickness.
  let tint: vec3f = pow(clamp(alb, vec3f(0.001), vec3f(1.0)), vec3f(deep));
  // A thin rim hardly bends what is behind it, so that flows in from outside without a jump.
  let bend: f32 = 1.0 - exp(-deep);
` : ''}  ${rays ? 'var' : 'let'} through: vec4f = ${!c.wired('behind') ? 'vec4f(0.0)' : behindAt(c, `p - n.xy * ${c.u('refraction')}${c.wired('thickness') ? ' * bend' : ''}`, `n.xy * ${c.u('refraction')}${c.wired('thickness') ? ' * bend' : ''}`)};
${rays ? `${body ? '  var tint: vec3f = alb;\n' : ''}  if (clear > 0.0 && src.a > 0.0) {
${real(c) ? `    let way: f32 = ${rays.inside()}(p, at, n, see);
` : ''}${body ? `    if (way >= 0.0) {
      let deep: f32 = (way + 1.5) / max(${reachOf(c)}, 0.0001); // (the ray starts 1.5 cells in)
      tint = ${tintText};
    }
` : ''}${c.wired('softGlass') ? glassText(c, roughOf(c), true) : ''}    let met: vec4f = ${rays.through(real(c))}(p, at, n, see${real(c) ? ', way' : ''});
    if (met.w > 0.0) { through = vec4f(met.rgb${moreOf(c, 'moreGlass', 'lens.x - at.z')}, 1.0); }
${c.wired('softGlass') ? '    }\n' : ''}  }
${c.wired('behind') ? '' : `  // With nothing behind it a surface is closed, like paint.
  clear = clear * through.a;
${c.wired('softGlass') ? '  through = vec4f(through.rgb / max(through.a, 0.0001), through.a);\n' : ''}`}` : ''}  return ${onScreen(c, `vec4f((mix(body, through.rgb * ${thick || body ? 'tint' : 'alb'}${real(c) ? ' * gets' : ''}, clear) + over) * src.a, src.a${thick ? '' : real(c) ? ' * (1.0 - clear * (1.0 - through.a) * gets)' : ' * mix(1.0, through.a, clear)'})`)};`;
}; }

// Several surfaces in one light (surfacerig.js says what the hidden inputs s0color ... s3thru are). From the front to
// the back: every surface is lit and covers what lies behind it, and where it covers fully nothing more is worked out.
// The first see-through one looks at all that lies behind it, drawn closed, at the place it bends the view to.
// Lines come in lit already (lineslight.js): what they give is laid in between as it is, and nothing else is asked of them.
const litOf = (c, ks, list, then) => ks.filter((k) => list[k].has('lit')).map((k) => `    if (k == ${k}) { ${then} }\n`).join('');
const PIECES = ['color', 'depth', 'normal', 'thick', 'look', 'thru', 'relief'];
// The look of a surface whose shapes have a material of their own (the row "look" of a volume, as "vlook" of its Volume
// Surface): gloss, rough, fresnel and clear as a look is, from that shape, or from this Shade where the shape has none.
const shaped = (s) => s.has('vlook') && !s.has('look');
const shapedLook = (c, s, k) => `${c.fn(`shaped${k}`, 'vec4f', () => `  let v: vec4f = ${s.get('vlook')};
  let base: vec4f = ${lookOf(c)};
  if (v.y <= 0.0) { return base; }
  return vec4f(v.x, v.y, base.z, v.w);`)}(p)`;
const GONE = '4000000000.0'; // further than nothing
// part: the picture, or for a haze what is behind it ('rest') and how wide it blurs ('wide').
function together(c, lampsOf, wired, part = 'out') {
  if (part === 'rest' || part === 'wide') { c.lib('lights'); c.lib('shading'); }
  const ores = metallic(c), films = filmy(c);
  const glows = SURFACE_SLOTS.some((_, k) => c.wired(`s${k}glow`)); // (a surface that gives light of itself)
  c.lib((films ? 'surffilm' : ores ? 'surfmetal' : 'surf') + (glows ? 'glow' : ''));
  // Every surface: how to read its parts. What is wired into source, depth and normal is one more of them.
  // xyz: where the surface is in space, for a field in space (a Falloff with in: space) that colours it or gives its look.
  const list = wired.map((k) => ({ has: (s) => c.wired(`s${k}${s}`), get: (s, xyz) => c.in(`s${k}${s}`, 'p', xyz) }));
  const port = { color: 'source', depth: 'depth', normal: 'normal', thick: 'thickness' };
  if (['source', 'depth', 'normal'].some((name) => c.wired(name))) list.push({ has: (s) => !!port[s] && c.wired(port[s]), get: (s, xyz) => c.in(port[s], 'p', xyz) });
  const many = list.length, ks = list.map((_, k) => k), rays = worldOf(c, lampsOf);
  const place = c.fn('spot', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  var away: f32 = far;
  if (far * U.cell >= ${FAR}) { away = lens.x; }
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(away, 0.01 * lens.x), lens.z), 0.0001), lens.x - away);`, ', far: f32');
  // The place in the space of the shapes (as a volume has it: xy in cells of the canvas, z towards you), of the camera when one is
  // wired; far away where no surface is.
  const world = () => `${c.fn('world', 'vec3f', () => `${c.wired('row0') ? VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('') : '  let row0: vec4f = vec4f(1.0, 0.0, 0.0, 0.0);\n  let row1: vec4f = vec4f(0.0, 1.0, 0.0, 0.0);\n  let row2: vec4f = vec4f(0.0, 0.0, 1.0, 0.0);\n'}  if (far * U.cell >= ${FAR}) { return vec3f(U.grid * 0.5, -1000000.0); } // (where no surface is, nothing is near)
  let v: vec3f = ${place}(p, far);
  return row0.xyz * (v.x - row0.w) + row1.xyz * (v.y - row1.w) + row2.xyz * (v.z - row2.w) + vec3f(U.grid * 0.5, 0.0);`, ', far: f32')}(p, far)`;
  const far = list.map((s, k) => c.fn(`far${k}`, 'f32', () => (s.has('depth') ? `  return ${s.get('depth')}.x / U.cell;` : `  let lens: vec4f = ${LENS(c)};\n  return lens.x;`)));
  const surf = list.map((s, k) => c.fn(`surf${k}`, 'Surf', () => {
    if (s.has('lit')) return `  var s: Surf;
  s.far = far;
  s.n = vec3f(0.0, 0.0, 1.0);
  s.col = ${s.get('lit')};
  s.look = vec4f(0.0);${ores ? '\n  s.metal = 0.0;' : ''}${films ? '\n  s.film = 0.0;' : ''}${glows ? '\n  s.glow = vec3f(0.0);' : ''}
  s.bend = 0.0;
  s.deep = -1.0;
  return s;`;
    let t = '  var s: Surf;\n  s.far = far;\n  s.n = vec3f(0.0, 0.0, 1.0);\n', cover = '1.0';
    if (s.has('normal')) {
      t += `  let nv: vec4f = ${s.get('normal')};\n  if (nv.w > 0.001 && dot(nv.xyz, nv.xyz) > 0.000001) { s.n = normalize(nv.xyz); }\n`;
      cover = 'nv.w';
    } else if (s.has('depth')) {
      const spot = c.fn(`place${k}`, 'vec3f', () => `  return ${c.fn('spot', 'vec3f')}(p, ${c.fn(`far${k}`, 'f32')}(p));`);
      t += `  let at: vec3f = ${c.fn('spot', 'vec3f')}(p, far);\n${slopeText(spot)}  s.n = ${SLOPE};\n`;
      cover = `select(1.0, 0.0, far * U.cell >= ${FAR})`;
    }
    // Its own relief, or that of this Shade for a surface without a look of its own.
    const height = s.has('relief') ? c.fn(`height${k}`, 'vec4f', () => `  return ${s.get('relief')};`)
      : c.wired('reliefMap') && !s.has('look') ? c.fn('height', 'vec4f', () => `  return vec4f(${reliefOf(c)});`) : null;
    if (height) t += `  s.n = ${raised(c, k, height, c.fn(`far${k}`, 'f32'))}(p, s.n);\n`;
    return t + `  s.col = ${s.has('color') ? s.get('color', world) : `vec4f(0.8, 0.8, 0.8, 1.0) * ${cover}`};
  s.look = ${s.has('look') ? s.get('look', world) : shaped(s) ? shapedLook(c, s, k) : lookOf(c, world)};${ores ? `\n  s.metal = ${s.has('metal') ? `${s.get('metal', world)}.x` : metalOf(c, world)};${shaped(s) ? `\n  let own: vec4f = ${s.get('vlook')};\n  if (own.y > 0.0) { s.metal = own.z; }` : ''}` : ''}${films ? `\n  s.film = ${s.has('film') ? `${s.get('film', world)}.x` : s.has('look') ? '0.0' : filmOf(c, world)};` : ''}
${glows ? `  s.glow = ${s.has('glow') ? `max(${s.get('glow')}.rgb, vec3f(0.0))` : 'vec3f(0.0)'};\n` : ''}${s.has('thru') ? `  let th: vec4f = ${s.get('thru')};\n` : ''}  s.bend = ${s.has('thru') ? 'th.x' : c.u('refraction')};
  s.deep = ${s.has('thick') ? `max(${s.get('thick')}.x / U.cell, 0.0) / max(${s.has('thru') ? 'th.y' : reachOf(c)}, 0.0001)` : '-1.0'};
  // A thin rim hardly bends what is behind it.
  if (s.deep >= 0.0) { s.bend = s.bend * (1.0 - exp(-s.deep)); }
  return s;`;
  }, ', far: f32'));
  // The nearest see-through surface of a place, as "which" (-1: none) and "at".
  const glassy = () => `${ks.map((k) => `  let e${k}: f32 = ${c.fn(`far${k}`, 'f32')}(p);\n`).join('')}  var which: i32 = -1;
  var at: f32 = ${GONE};
${ks.filter((k) => !list[k].has('lit')).map((k) => `  if (e${k} * U.cell < ${FAR} && e${k} < at && ${list[k].has('look') ? `${list[k].get('look')}.w` : shaped(list[k]) ? `${shapedLook(c, list[k], k)}.w` : `clamp(${clearOf(c)}, 0.0, 1.0)`} > 0.0) { which = ${k}; at = e${k}; }\n`).join('')}`;
  if (part === 'wide') return `${glassy()}  var wide: f32 = 0.0;
${ks.map((k) => `  // (beside its outline a surface is still a little thick: the blur goes on there, so it has no seam)
  if (which == ${k} || which < 0) {
    var w: f32 = ${list[k].has('thru') ? `${list[k].get('thru')}.z` : hazeOf(c)};
${list[k].has('thick') ? `    w = w * (1.0 - exp(-max(${list[k].get('thick')}.x / U.cell, 0.0) / max(${list[k].has('thru') ? `${list[k].get('thru')}.y` : reachOf(c)}, 0.0001)));\n` : `    if (which < 0) { w = 0.0; }\n`}    wide = max(wide, w);
  }
`).join('')}  return vec4f(wide * U.cell / ${HAZE_MOST}.0);`;
  // For lampSoft only where the nearest surface is and how it faces: not its colour and look, which for a world with
  // colours of its own would write that whole world into one kernel more (and WebGL2 loses the video card over it).
  if (part === 'lampDark') {
    const none = 'return vec4f(1.0, 1.0, 1.0, 0.0);';
    const face = (k) => c.fn(`face${k}`, 'vec4f', () => { const s = list[k];
      if (s.has('normal')) return `  let nv: vec4f = ${s.get('normal')};\n  if (nv.w > 0.001 && dot(nv.xyz, nv.xyz) > 0.000001) { return vec4f(normalize(nv.xyz), nv.w); }\n  return vec4f(0.0, 0.0, 1.0, nv.w);`;
      if (!s.has('depth')) return '  return vec4f(0.0, 0.0, 1.0, 1.0);';
      const spot = c.fn(`place${k}`, 'vec3f', () => `  return ${c.fn('spot', 'vec3f')}(p, ${c.fn(`far${k}`, 'f32')}(p));`);
      return `  let at: vec3f = ${c.fn('spot', 'vec3f')}(p, far);\n${slopeText(spot)}  return vec4f(${SLOPE}, select(1.0, 0.0, far * U.cell >= ${FAR}));`; }, ', far: f32');
    return `${ks.map((k) => `  let e${k}: f32 = ${c.fn(`far${k}`, 'f32')}(p);\n`).join('')}  var which: i32 = -1;
  var away: f32 = ${GONE};
${ks.map((k) => `  if (e${k} * U.cell < ${FAR} && e${k} < away) { which = ${k}; away = e${k}; }\n`).join('')}  if (which < 0) { ${none} }
${litOf(c, ks, list, none).replace(/k ==/g, 'which ==')}  var facing: vec4f = vec4f(0.0, 0.0, 1.0, 0.0);
${ks.filter((k) => !list[k].has('lit')).map((k) => `  if (which == ${k}) { facing = ${face(k)}(p, away); }\n`).join('')}  if (facing.w <= 0.0) { ${none} }
  let lens: vec4f = ${LENS(c)};
  let at: vec3f = ${c.fn('spot', 'vec3f')}(p, away);
  let n: vec3f = facing.xyz;
${lampDarkText(c, lampsOf, rays, 'away')}`;
  }
  // Layers of the nearest surface, shown by the Layer above the picture or wired on (plan/viewport-1-jan-2027.md): its
  // colour before light (albedo), the light it gives of itself (emission), and where it is in space (position: in canvas
  // heights, x to the right, y down, z towards you, as a volume has it). Only worked out when asked for.
  // And the light of its lamps alone, as the viewport mode has it (no rays through a world: those are the full light's):
  // diffuse (the colour times the light that falls on it), specular (the shine of the lamps) and shadow (how much of the
  // light of the lamps is kept off, by point and mesh shadows: 0 lit, 1 dark).
  if (part === 'diffuse' || part === 'specular' || part === 'shadow') {
    const lamps = (veiled) => c.fn(veiled ? 'vlamps' : 'vopen', 'vec4f', () => `  let lens: vec4f = ${LENS(c)};
  let at: vec3f = ${c.fn('spot', 'vec3f')}(p, s.far);
  let n: vec3f = s.n;
  let see: vec3f = normalize(vec3f(at.xy * -lens.z, max(lens.x - at.z, 0.01 * lens.x)));
  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
${lampText(c, lampsOf, () => 's.look.y', null, veiled, '')}  return vec4f(${part === 'specular' ? `shine * s.look.x` : 'lit'}, 1.0);`, ', s: Surf');
    return `${ks.map((k) => `  let e${k}: f32 = ${c.fn(`far${k}`, 'f32')}(p);\n`).join('')}  var which: i32 = -1;
  var away: f32 = ${GONE};
${ks.map((k) => `  if (e${k} * U.cell < ${FAR} && e${k} < away) { which = ${k}; away = e${k}; }\n`).join('')}  if (which < 0) { return vec4f(0.0); }
  var s: Surf;
${ks.map((k) => `  if (which == ${k}) { s = ${c.fn(`surf${k}`, 'Surf')}(p, away); }\n`).join('')}  if (s.col.a <= 0.0 || ${ks.filter((k) => list[k].has('lit')).map((k) => `which == ${k}`).join(' || ') || 'false'}) { return vec4f(0.0); }
  let got: vec4f = ${lamps(true)}(p, s);
${part === 'shadow' ? `  let open: vec4f = ${lamps(false)}(p, s);
  let all: f32 = dot(open.rgb, ${LUMA});
  if (all <= 0.0001) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let dark: f32 = clamp(1.0 - dot(got.rgb, ${LUMA}) / all, 0.0, 1.0);
  return vec4f(dark, dark, dark, 1.0);` : part === 'diffuse' ? `  return vec4f(${lightOf(c, 's.col.rgb / max(s.col.a, 0.0001)')} * got.rgb * ${c.u('diffuse')}, 1.0);` : '  return got;'}`;
  }
  if (part === 'albedo' || part === 'emission' || part === 'position') return `${ks.map((k) => `  let e${k}: f32 = ${c.fn(`far${k}`, 'f32')}(p);\n`).join('')}  var which: i32 = -1;
  var away: f32 = ${GONE};
${ks.map((k) => `  if (e${k} * U.cell < ${FAR} && e${k} < away) { which = ${k}; away = e${k}; }\n`).join('')}  if (which < 0) { return vec4f(0.0); }
${part === 'position' ? `  let far: f32 = away;
  return vec4f(${world()} / U.grid.y, 1.0);` : `  var s: Surf;
${ks.map((k) => `  if (which == ${k}) { s = ${c.fn(`surf${k}`, 'Surf')}(p, away); }\n`).join('')}  if (s.col.a <= 0.0) { return vec4f(0.0); }
  return ${part === 'albedo' ? 'vec4f(s.col.rgb / max(s.col.a, 0.0001), 1.0)' : glows ? 'vec4f(s.glow, 1.0)' : 'vec4f(0.0, 0.0, 0.0, 1.0)'};`}`;
  // The nearest surface, for a denoiser after a Render (renderdenoise.js): how it faces and how far it is, or its colour.
  if (part === 'guideN' || part === 'guideA') return `${ks.map((k) => `  let e${k}: f32 = ${c.fn(`far${k}`, 'f32')}(p);\n`).join('')}  var which: i32 = -1;
  var away: f32 = ${GONE};
${ks.map((k) => `  if (e${k} * U.cell < ${FAR} && e${k} < away) { which = ${k}; away = e${k}; }\n`).join('')}  if (which < 0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  var s: Surf;
${ks.map((k) => `  if (which == ${k}) { s = ${c.fn(`surf${k}`, 'Surf')}(p, away); }\n`).join('')}  if (s.col.a <= 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  ${part === 'guideN' ? `if (${glows ? 'dot(s.glow, vec3f(1.0)) > 0.0' : 'false'}) { return vec4f(0.0, 0.0, 0.0, -1.0); } // (giving light: what is seen is not light that falls on it)\n  return vec4f(s.n, away);` : `return vec4f(${lightOf(c, 's.col.rgb / max(s.col.a, 0.0001)')}${glows ? ' + s.glow' : ''}, 1.0);`}`;
  // The nearest surface, for the memory of light.
  if (/^(facing|facingMet|sharp|pane|bouncedSpotN?|bouncedAgain|(glint|glass|bounced)(Probe|Met)?)$/.test(part)) return `${ks.map((k) => `  let e${k}: f32 = ${c.fn(`far${k}`, 'f32')}(p);\n`).join('')}  var which: i32 = -1;
  var away: f32 = ${GONE};
${ks.map((k) => `  if (e${k} * U.cell < ${FAR} && e${k} < away) { which = ${k}; away = e${k}; }\n`).join('')}  if (which < 0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  var s: Surf;
${ks.map((k) => `  if (which == ${k}) { s = ${c.fn(`surf${k}`, 'Surf')}(p, away); }\n`).join('')}  if (s.col.a <= 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
${litOf(c, ks, list, 'return vec4f(0.0, 0.0, 0.0, -1.0);').replace(/k ==/g, 'which ==')}  let lens: vec4f = ${LENS(c)};
  let at: vec3f = ${c.fn('spot', 'vec3f')}(p, away);
  let n: vec3f = s.n;
  let see: vec3f = normalize(vec3f(at.xy * -lens.z, max(lens.x - at.z, 0.01 * lens.x)));
${/^glass(Probe)?$/.test(part) ? `  // What another surface shows nearer than the world stays in front of it.
  var next: f32 = ${GONE};
${ks.map((k) => `  if (which != ${k}) { let e: f32 = ${c.fn(`far${k}`, 'f32')}(p - n.xy * s.bend); if (e > away) { next = min(next, e + 4.0); } }\n`).join('')}` : ''}${chanceText(c, rays, part, 's.look.y', 'away', { lampsOf, clear: 's.look.w', metal: ores ? 's.metal' : null, bend: 's.bend', next: 'next', alone: many === 1 && !c.wired('back') })}`;
  // deep: how far the ray through it went in a shape of the world, against its reach; below 0 without one.
  const deepens = real(c) && !!rays;
  // The nearest of what is left, as "k" and "d"; then that surface as "s", which is taken off the list.
  const nearest = () => `    var k: i32 = 0;
    var d: f32 = d0;
${ks.slice(1).map((k) => `    if (d${k} < d) { k = ${k}; d = d${k}; }\n`).join('')}    if (d >= ${GONE} || left < 0.0001) { break; }
    var s: Surf;
${ks.map((k) => `    if (k == ${k}) { s = ${c.fn(`surf${k}`, 'Surf')}(p, d); d${k} = ${GONE}; }\n`).join('')}    if (s.col.a <= 0.0) { continue; }
${litOf(c, ks, list, 'acc = acc + s.col * left; left = left * (1.0 - clamp(s.col.a, 0.0, 1.0)); continue;')}`;
  if (part === 'out' && rays) return unlitSeen(rounds(c, { rays, list, ks, ores, films, deepens, lampsOf }));
  // One surface in the light. through: what is seen through it, clear: how much of that.
  const LIT = () => c.fn('lit', 'vec4f', () => `  let lens: vec4f = ${LENS(c)};
  let at: vec3f = ${c.fn('spot', 'vec3f')}(p, s.far);
  let n: vec3f = s.n;
  let see: vec3f = normalize(vec3f(at.xy * -lens.z, max(lens.x - at.z, 0.01 * lens.x)));
  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
${lampText(c, lampsOf, () => 's.look.y', rays, true, 's.far')}  let alb: vec3f = ${lightOf(c, 's.col.rgb / max(s.col.a, 0.0001)')};
${rimText(c, () => 'clear', 's.look.z')}${filmed(c, rays?.mirrors ? mirrorText(c, rays, 's.look.x', 's.look.y', ores ? 's.metal' : null, 's.far') : plainText(c, 's.look.x', ores ? 's.metal' : null), films ? 's.film' : null)}  if (clear <= 0.0) { return vec4f((body + over) * s.col.a${glows ? ' + s.glow' : ''}, s.col.a); }
  var tint: vec3f = alb;
${real(c) ? `${passText(rays?.mirrors, ores)}  var cover: f32 = 1.0 - clear * (1.0 - through.a) * gets;
${rays ? `  if (deep >= 0.0) { tint = ${tintText}; }
` : ''}` : `  var cover: f32 = mix(1.0, through.a, clear);
`}  if (s.deep >= 0.0) { tint = pow(clamp(alb, vec3f(0.001), vec3f(1.0)), vec3f(s.deep)); cover = 1.0; }
  return vec4f((mix(body, through.rgb * tint${real(c) ? ' * gets' : ''}, clear) + over) * s.col.a${glows ? ' + s.glow' : ''}, s.col.a * cover);`, `, s: Surf, through: vec4f, clear: f32${deepens ? ', deep: f32' : ''}`);
  LIT();
  const start = '  var acc: vec4f = vec4f(0.0);\n  var left: f32 = 1.0;\n';
  // All that lies further than "past", closed, without surface "skip".
  const under = many > 1 ? c.fn('under', 'vec4f', () => `${ks.map((k) => `  var d${k}: f32 = ${c.fn(`far${k}`, 'f32')}(p);
  if (skip == ${k} || (past > 0.0 && (d${k} <= past || d${k} * U.cell >= ${FAR}))) { d${k} = ${GONE}; }
`).join('')}${start}  for (var i: i32 = 0; i < ${many}; i++) {
${nearest()}    acc = acc + ${LIT()}(p, s, vec4f(0.0), 0.0${deepens ? ', -1.0' : ''}) * left;
    left = left * (1.0 - clamp(s.col.a, 0.0, 1.0));
  }
  return acc;`, ', past: f32, skip: i32') : null;
  if (part === 'rest') return `${glassy()}  var acc: vec4f = vec4f(0.0);
${many > 1 ? `  acc = ${under}(p, select(0.0, at, which >= 0), which);\n` : ''}${c.wired('behind') ? `  acc = acc + ${pictureOf(c, c.in('behind'))} * (1.0 - clamp(acc.a, 0.0, 1.0));\n` : ''}  return acc;`;
  void place; void far; void surf;
  return `${ks.map((k) => `  var d${k}: f32 = ${c.fn(`far${k}`, 'f32')}(p);\n`).join('')}${start}  var glass: bool = false;
  for (var i: i32 = 0; i < ${many}; i++) {
${nearest()}    var through: vec4f = vec4f(0.0);
    var clear: f32 = 0.0;
${deepens ? '    var deep: f32 = -1.0;\n' : ''}    if (!glass && s.look.w > 0.0) {
      glass = true;
      clear = s.look.w;
      let q: vec2f = p - s.n.xy * s.bend;
${c.wired('back') ? `      through = ${c.in('back', 'q')};\n` : many > 1 ? `      through = ${under}(q, select(s.far, 0.0, s.far * U.cell >= ${FAR}), k);\n` : ''}${c.wired('behind') && !c.wired('back') ? `      through = through + ${behindAt(c, 'q', 's.n.xy * s.bend')} * (1.0 - clamp(through.a, 0.0, 1.0));
` : ''}${rays ? `      // A ray that is bent into it, into the world. What another surface shows nearer than that stays.
      let lens: vec4f = ${LENS(c)};
      let place: vec3f = ${c.fn('spot', 'vec3f')}(p, s.far);
${deepens ? `      let way: f32 = ${rays.inside()}(p, place, s.n, normalize(vec3f(place.xy * -lens.z, max(lens.x - place.z, 0.01 * lens.x))));
      if (way >= 0.0) {
        var reach: f32 = ${reachOf(c)};
${ks.filter((k) => list[k].has('thru')).map((k) => `        if (k == ${k}) { reach = ${list[k].get('thru')}.y; }\n`).join('')}        deep = (way + 1.5) / max(reach, 0.0001); // (the ray starts 1.5 cells in)
      }
` : ''}${c.wired('softGlass') ? `      let at: vec3f = place;\n      let n: vec3f = s.n;\n${glassText(c, 's.look.y', many === 1 && !c.wired('back'))}` : ''}      let met: vec4f = ${rays.through(deepens)}(p, place, s.n, normalize(vec3f(place.xy * -lens.z, max(lens.x - place.z, 0.01 * lens.x)))${deepens ? ', way' : ''});
      var next: f32 = ${GONE};
${ks.map((k) => `      if (k != ${k}) { let e: f32 = ${c.fn(`far${k}`, 'f32')}(q); if (e > s.far) { next = min(next, e); } }\n`).join('')}      if (met.w > 0.0 && met.w < next + 4.0) { through = vec4f(met.rgb, 1.0); }
${c.wired('softGlass') ? '    }\n' : ''}` : ''}${c.wired('behind') ? '' : `      // With nothing behind it a surface is closed, like paint.
      clear = clear * clamp(through.a, 0.0, 1.0);
      through = vec4f(through.rgb / max(through.a, 0.0001), 1.0);
`}    }
    acc = acc + ${LIT()}(p, s, through, clear${deepens ? ', deep' : ''}) * left;
    left = left * (1.0 - clamp(s.col.a, 0.0, 1.0));
  }
  return ${onScreen(c, 'acc')};`;
}

// The same picture with a world to send rays into, written in rounds. A Shade lights every surface of a place, and the
// first clear one twice over: once for what lies under it. Each of those sends a ray off its mirror, the clear one also
// one into itself, and where a ray lands the lamps shine again, each behind a walk to see what is in the way. Written as
// one function inside the other, a compiler that writes every function out where it is named (the D3D compiler, under
// WebGL2 and under WebGPU) held the lamps five times and the walk of a ray three times, and took half a minute to build
// that. So here a surface is one turn of a loop, and in it the rays are walked in one loop and the lamps asked in one
// loop: every costly part stands in the kernel once. The sums are the ones of "lit", "under" and "look", in the same
// order, so the picture is the same to the bit. (A number of rounds the compiler does not know keeps it from writing a
// loop out: "many" is 16 at least, so min(n, many) is n.)
// The light of a Shade apart, in the full light: the layers "diffuse", "specular" and "shadow" of a Shade that sends rays
// through a world are written by the pass that lights it, beside the picture (plan/viewport-1-jan-2027.md, J): the
// hidden node shadelit below holds the picture and them in grids of their own. LAYERS: which of them that pass writes, while
// its text is made (more1, more2, …, in this order); LAID: the text set them.
// They are of the nearest surface, as the layers of the viewport light are: the colour times the light of the lamps that
// falls on it (with the shadows its rays find), the shine of the lamps, and how much of the light of the lamps is kept off.
export const LIGHT_LAYERS = ['diffuse', 'specular', 'shadow'];
let LAYERS = null, LAID = false;
const layersText = (c, lampsOf) => {
  if (!LAYERS) return '';
  LAID = true; c.lib('litparts');
  const at = (k) => LAYERS.indexOf(k) + 1;
  const open = () => c.fn('openlit', 'vec4f', () => `  let lens: vec4f = ${LENS(c)};
  let at: vec3f = ${c.fn('spot', 'vec3f')}(p, s.far);
  let n: vec3f = s.n;
  let see: vec3f = normalize(vec3f(at.xy * -lens.z, max(lens.x - at.z, 0.01 * lens.x)));
  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
${lampText(c, lampsOf, () => 's.look.y', null, false, '')}  return vec4f(lit, 1.0);`, ', s: Surf');
  return `  if (litSeen < 0.5 && litUnder < 0.5) { // (the nearest surface: the layers of its light)
    litSeen = 1.0;
${at('diffuse') ? `    more${at('diffuse')} = vec4f(alb * lit * ${c.u('diffuse')}, 1.0);\n` : ''}${at('specular') ? `    more${at('specular')} = vec4f(shine * s.look.x, 1.0);\n` : ''}${at('shadow') ? `    let unshaded: f32 = dot(${open()}(p, s).rgb, ${LUMA});
    let dark: f32 = select(0.0, clamp(1.0 - dot(lit, ${LUMA}) / max(unshaded, 0.0001), 0.0, 1.0), unshaded > 0.0001);
    more${at('shadow')} = vec4f(dark, dark, dark, 1.0);\n` : ''}  }
`;
};
// (a surface that is not lit, nearest: it has no light to take apart)
// (and what lies under a clear surface is lit before that surface is: not the nearest)
const unlitSeen = (text) => (LAYERS ? text.replace(/acc = acc \+ s\.col \* left;/g, 'litSeen = max(litSeen, 1.0 - litUnder); acc = acc + s.col * left;').replace('    if (stage == 0) {\n', '    litUnder = select(0.0, 1.0, stage == 1);\n    if (stage == 0) {\n') : text);
function rounds(c, { rays, list, ks, ores, films, deepens, lampsOf }) {
  const many = list.length, R = rays.rounds, metal = ores ? 's.metal' : null, nests = !!R.nests;
  const far = (k) => c.fn(`far${k}`, 'f32');
  // Is there a round for what lies under the clear surface, at the place it bends the view to?
  const below = many > 1 && !c.wired('back');
  const soft = c.wired('soft') && rays.mirrors, softGlass = c.wired('softGlass'), alone = many === 1 && !c.wired('back');
  const upTo = (n) => `min(${n}, many)`;
  const seesQ = c.wired('back') || (c.wired('behind') && !c.wired('back')) || many > 1; // does anything ask for the place the view is bent to
  // One surface in the light, at the place p. open: it is the clear one, and looks through; under: what lies under it.
  const turn = c.fn('turn', 'vec4f', () => {
    let b = `  let lens: vec4f = ${LENS(c)};
${R.many}  var through: vec4f = vec4f(0.0);
${nests ? '  var sunk: vec3f = vec3f(1.0); // what the shapes inside the clear one take from the ray through them\n' : ''}  var clear: f32 = 0.0;
${deepens ? '  var deep: f32 = -1.0;\n' : ''}  let at: vec3f = ${c.fn('spot', 'vec3f')}(p, s.far);
  let n: vec3f = s.n;
  let see: vec3f = normalize(vec3f(at.xy * -lens.z, max(lens.x - at.z, 0.01 * lens.x)));
${seesQ ? '  let q: vec2f = p - s.n.xy * s.bend;\n' : ''}  // The rays of this surface: one bent into it when it is the clear one${rays.mirrors ? ', and one off its mirror' : ''}.
  var o0: vec3f = vec3f(0.0);
  var w0: vec3f = vec3f(0.0);
  var ask0: bool = false;
${rays.mirrors ? '  var o1: vec3f = vec3f(0.0);\n  var w1: vec3f = vec3f(0.0);\n  var ask1: bool = false;\n' : ''}  if (open) {
    clear = s.look.w;
${c.wired('back') ? `    through = ${c.in('back', 'q')};\n` : below ? '    through = under;\n' : ''}${c.wired('behind') && !c.wired('back') ? `    through = through + ${behindAt(c, 'q', 's.n.xy * s.bend')} * (1.0 - clamp(through.a, 0.0, 1.0));
` : ''}${deepens ? `    let way: f32 = ${rays.inside()}(p, at, n, see);
    if (way >= 0.0) {
      var reach: f32 = ${reachOf(c)};
${ks.filter((k) => list[k].has('thru')).map((k) => `      if (k == ${k}) { reach = ${list[k].get('thru')}.y; }\n`).join('')}      deep = (way + 1.5) / max(reach, 0.0001); // (the ray starts 1.5 cells in)
    }
` : ''}${softGlass ? `    var kept: vec4f = vec4f(0.0, 0.0, 0.0, -1.0);
    if (${milkyOf(c, 's.look.y')} > 0.02) { kept = ${keptOf(c, 'softGlass')}(p, at, n); }
    if (kept.w >= 0.0) { through = ${alone && c.wired('behind') ? 'kept' : 'kept + through * (1.0 - clamp(kept.w, 0.0, 1.0))'}; } else {
` : '    {\n'}      // A ray that is bent into it, into the world.
      ask0 = true;
${R.bend(deepens, true).replace(/^(?=.)/gm, '    ')}      o0 = o;
      w0 = d;
    }
  }
`;
    if (rays.mirrors) {
      const [from, way] = R.aim();
      b += `  let mirror: f32 = ${rays.amount(metal)};
${soft ? '  var held: vec4f = vec4f(0.0, 0.0, 0.0, -1.0);\n' : ''}  if (mirror > 0.0) {
${soft ? `    if (${matteOf(c, 's.look.y')} > 0.02) { held = ${keptOf(c, 'soft')}(p, at, n); }
    if (held.w < 0.0) {
` : '    {\n'}      ask1 = true;
      o1 = ${from};
      w1 = ${way};
    }
  }
`;
    }
    // (with "rays" on triangles of a Mesh In: the way the triangle a ray met faces comes along, rays.js)
    const tri = R.tris, [atMet, faceMet, seeMet] = R.met('end', 'way2', tri ? 'face' : null);
    b += `  // Every ray that was asked for walks into the world: where does it land?
  var hit0: bool = false;
  var end0: vec3f = vec3f(0.0);
${rays.mirrors ? '  var hit1: bool = false;\n  var end1: vec3f = vec3f(0.0);\n' : ''}${tri ? `  var face0: vec3f = vec3f(0.0);\n${rays.mirrors ? '  var face1: vec3f = vec3f(0.0);\n' : ''}` : ''}  for (var r: i32 = 0; r < ${upTo(rays.mirrors ? 2 : 1)}; r++) {
    if (${rays.mirrors ? '(r == 0 && !ask0) || (r == 1 && !ask1)' : '!ask0'}) { continue; }
    var o: vec3f = o0;
    var d: vec3f = w0;
${rays.mirrors ? '    if (r == 1) { o = o1; d = w1; }\n' : ''}${R.walk().replace(/^(?=.)/gm, '  ')}    if (hit) {
      ${rays.mirrors ? `if (r == 0) { hit0 = true; end0 = o + d * t;${tri ? ' face0 = triFace;' : ''} } else { hit1 = true; end1 = o + d * t;${tri ? ' face1 = triFace;' : ''} }` : `hit0 = true; end0 = o + d * t;${tri ? ' face0 = triFace;' : ''}`}
    }
  }
  // The lamps: on the surface itself, and on every place a ray landed.
  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
  var met0: vec4f = vec4f(0.0);
${rays.mirrors ? '  var met1: vec4f = vec4f(0.0);\n' : ''}  for (var m: i32 = 0; m < ${upTo(rays.mirrors ? 3 : 2)}; m++) {
    if ((m == 1 && !hit0)${rays.mirrors ? ' || (m == 2 && !hit1)' : ''}) { continue; }
    var at2: vec3f = at;
    var n2: vec3f = n;
    var see2: vec3f = see;
    var rough2: f32 = s.look.y;
    var end: vec3f = end0;
    if (m > 0) {
      var way2: vec3f = w0;
${tri ? '      var face: vec3f = face0;\n' : ''}${rays.mirrors ? `      if (m == 2) { end = end1; way2 = w1;${tri ? ' face = face1;' : ''} }\n` : ''}      at2 = ${atMet};
      n2 = ${faceMet};
      see2 = ${seeMet};
      rough2 = ${R.rough('end', 'n2')};
${R.faceBent?.('n2') || ''}    }
${softens(c, rays) ? `    let got: Lit = ${R.lampsSoft()}(p, at2, n2, see2, rough2, select(-1.0, s.far, m == 0));
` : `    let got: Lit = ${R.lamps()}(p, at2, n2, see2, rough2);
`}    if (m == 0) { lit = got.lit; shine = got.shine; } else {
${c.wired('fogAir') ? `      let seen: vec4f = ${R.shown('end', 'at2', 'n2', 'see2', 'got')};\n` : ''}      let shown: vec4f = ${c.wired('fogAir') ? `vec4f(${inAir(c, 'seen.rgb', 'length(at2 - at)')}, seen.w)` : R.shown('end', 'at2', 'n2', 'see2', 'got')};
      ${rays.mirrors ? 'if (m == 1) { met0 = shown; } else { met1 = shown; }' : 'met0 = shown;'}
    }
  }
${c.wired('moreGlass') && R.mistAt && deepens ? `  // (a mist in the clear shape takes this part of what is seen through it; what it sends instead is in the sum of the paths)\n  if (open && deep >= 0.0) { met0 = vec4f(met0.rgb * exp(-4.0 * ${R.mistAt()}(p, at, n) * deep), met0.w); }\n` : ''}${c.wired('moreGlass') ? `  if (met0.w > 0.0) { met0 = vec4f(met0.rgb${moreOf(c, 'moreGlass', 's.far')}, met0.w); }\n` : ''}${nests ? '  met0 = vec4f(met0.rgb * sunk, met0.w);\n' : ''}${rays.mirrors && c.wired('more') ? `  if (met1.w > 0.0) { met1 = vec4f(met1.rgb${moreOf(c, 'more', 's.far')}, met1.w); }\n` : ''}  if (open) {
    if (ask0) {
      // What another surface shows nearer than what the ray met stays.
      var next: f32 = ${GONE};
${many > 1 ? ks.map((k) => `      if (k != ${k}) { let e: f32 = ${far(k)}(q); if (e > s.far) { next = min(next, e); } }\n`).join('') : ''}      if (met0.w > 0.0 && met0.w < next + 4.0) { through = vec4f(met0.rgb, 1.0); }
    }
${c.wired('behind') ? '' : `    // With nothing behind it a surface is closed, like paint.
    clear = clear * clamp(through.a, 0.0, 1.0);
    through = vec4f(through.rgb / max(through.a, 0.0001), 1.0);
`}  }
  let alb: vec3f = ${lightOf(c, 's.col.rgb / max(s.col.a, 0.0001)')};
${rimText(c, () => 'clear', 's.look.z')}`;
    if (rays.mirrors) b += filmed(c, `${rimShut(c) ? openText(c) : ''}  var around: vec3f = ${aroundOf(c, 'reflect(-see, n)')}${rimShut(c) ? ' * unshut' : ''};
  if (mirror > 0.0) {
    ${soft ? 'if (held.w >= 0.0) { around = held.rgb; } else ' : ''}if (met1.w > 0.0) { around = met1.rgb; }
  }
${metal ? metalText('shine * s.look.x', 'min(rim + mirror, 1.0 + rim)', metal) : `  let over: vec3f = shine * s.look.x + around * min(rim + mirror, 1.0 + rim);
`}${skyText(c)}  let body: vec3f = alb * (lit * ${c.u('diffuse')} + ${skyOf(c)}) * (1.0 - mirror);
`, films ? 's.film' : null);
    else b += filmed(c, plainText(c, 's.look.x', metal), films ? 's.film' : null);
    const glows = SURFACE_SLOTS.some((_, k) => c.wired(`s${k}glow`)); // (as together() has it)
    return b + layersText(c, lampsOf) + `  if (clear <= 0.0) { return vec4f((body + over) * s.col.a${glows ? ' + s.glow' : ''}, s.col.a); }
  var tint: vec3f = alb;
${real(c) ? `${passText(rays.mirrors, ores)}  var cover: f32 = 1.0 - clear * (1.0 - through.a) * gets;
${deepens ? `  if (deep >= 0.0) { tint = ${tintText}; }\n` : ''}` : `  var cover: f32 = mix(1.0, through.a, clear);
`}  if (s.deep >= 0.0) { tint = pow(clamp(alb, vec3f(0.001), vec3f(1.0)), vec3f(s.deep)); cover = 1.0; }
  return vec4f((mix(body, through.rgb * tint${real(c) ? ' * gets' : ''}, clear) + over) * s.col.a${glows ? ' + s.glow' : ''}, s.col.a * cover);`;
  }, `, s: Surf, k: i32, open: bool${below ? ', under: vec4f' : ''}`);

  // The surfaces of a place from the front to the back, as before. Where one of them may be clear, three stages in one
  // loop, so that a surface is read at one place in the kernel: 0 looks for the first clear one, 1 lights what lies under
  // it, at the place it bends the view to and without what lies in front, 2 lights the place itself.
  const pick = `    var k: i32 = 0;
    var d: f32 = d0;
${ks.slice(1).map((k) => `    if (d${k} < d) { k = ${k}; d = d${k}; }\n`).join('')}`;
  const take = (at) => `    var s: Surf;
${ks.map((k) => `    if (k == ${k}) { s = ${c.fn(`surf${k}`, 'Surf')}(${at}, d); d${k} = ${GONE}; }\n`).join('')}    if (s.col.a <= 0.0) { continue; }
`;
  if (!below) return `${R.many}${ks.map((k) => `  var d${k}: f32 = ${far(k)}(p);\n`).join('')}  var left: f32 = 1.0;
  var acc: vec4f = vec4f(0.0);
  var glass: bool = false;
  for (var i: i32 = 0; i < ${upTo(many)}; i++) {
${pick}    if (d >= ${GONE} || left < 0.0001) { break; }
${take('p')}${litOf(c, ks, list, 'acc = acc + s.col * left; left = left * (1.0 - clamp(s.col.a, 0.0, 1.0)); continue;')}    let open: bool = !glass && s.look.w > 0.0;
    if (open) { glass = true; }
    acc = acc + ${turn}(p, s, k, open) * left;
    left = left * (1.0 - clamp(s.col.a, 0.0, 1.0));
  }
  return ${onScreen(c, 'acc')};`;
  return `${R.many}${ks.map((k) => `  var d${k}: f32 = ${GONE};\n`).join('')}  var left: f32 = 1.0;
  var stage: i32 = 0;
  var fresh: bool = true;
  var here: vec2f = p;
  var first: i32 = -1;
  var past: f32 = 0.0;
  var under: vec4f = vec4f(0.0);
  var acc: vec4f = vec4f(0.0);
  var glass: bool = false;
  for (var i: i32 = 0; i < ${upTo(3 * many)}; i++) {
    if (fresh) {
      fresh = false;
      left = 1.0;
${ks.map((k) => `      d${k} = ${far(k)}(here);
      if (stage == 1 && (first == ${k} || (past > 0.0 && (d${k} <= past || d${k} * U.cell >= ${FAR})))) { d${k} = ${GONE}; }
`).join('')}    }
${pick}    if (d >= ${GONE} || left < 0.0001) {
      if (stage == 2) { break; }
      // No clear surface here, or that was all that lies under it: now the place itself.
      if (stage == 1) { under = acc; acc = vec4f(0.0); here = p; }
      stage = 2;
      fresh = true;
      continue;
    }
${take('here')}    if (stage == 0) {
      if (s.look.w > 0.0) {
        first = k;
        here = p - s.n.xy * s.bend;
        past = select(s.far, 0.0, s.far * U.cell >= ${FAR});
        stage = 1;
        fresh = true;
      } else { left = left * (1.0 - clamp(s.col.a, 0.0, 1.0)); }
      continue;
    }
${litOf(c, ks, list, 'acc = acc + s.col * left; left = left * (1.0 - clamp(s.col.a, 0.0, 1.0)); continue;')}    let open: bool = stage == 2 && !glass && s.look.w > 0.0;
    if (open) { glass = true; }
    acc = acc + ${turn}(here, s, k, open, under) * left;
    left = left * (1.0 - clamp(s.col.a, 0.0, 1.0));
  }
  return ${onScreen(c, 'acc')};`;
}

// Internal: a Shade on full that sends rays, of which a layer of the light is read (prepare.js puts it in the place of
// that Shade, after everything that knows a Shade by its name): one pass lights it and writes the picture and the layers
// that are asked for, each into a grid, and its outputs read those.
// (its layers are called lit_diffuse, lit_specular and lit_shadow: a Shade has functions of its own by the plain names)
export const shadeLit = (shade, lampsOf0) => { const lampsOf = lampsIn(lampsOf0); const held = (k) => (c) => { c.read(`${c.grid}_${k}`); return `  return ${c.grid}_${k}At(p);`; }; return ({
  ...shade, hidden: true, title: 'Shade', also: [], uses: undefined, topics: undefined, after: undefined, icon: undefined, fresh: undefined,
  types: { ...shade.types, ...Object.fromEntries(LIGHT_LAYERS.map((k) => ['lit_' + k, shade.types[k]])) },
  hold: { prec: 'f32', scale: () => 1, steps: (c) => { const parts = LIGHT_LAYERS.filter((k) => c.asked('lit_' + k)); return [{ to: '', full: 'one', also: parts, body: (c2) => {
    LAYERS = parts; LAID = false;
    let text; try { text = unlitSeen(shadeBody(lampsOf)(c2)); } finally { LAYERS = null; }
    // (a Shade whose light has no rounds of rays after all: the light of its lamps is its light, as together() takes it apart)
    const own = LAID ? '' : parts.map((k, j) => `  more${j + 1} = ${c2.fn('lay_' + k, 'vec4f', () => shade.out[k](c2))}(p);\n`).join('');
    return parts.map((k, j) => `  more${j + 1} = vec4f(0.0);\n`).join('') + own + text;
  } }]; } },
  out: { ...shade.out, out: (c) => `  return ${c.grid}At(p);`, ...Object.fromEntries(LIGHT_LAYERS.map((k) => ['lit_' + k, held(k)])) },
}); };

// ------------------------------------------------------------------ Depth Composite
const AWAY = `vec4f(${NOTHING})`;
export const depthComposite = {
  group: 'Combine', title: 'Depth Composite', also: ['Z Composite', 'Z Merge', 'Depth Merge', 'Deep', 'Occlusion'],
  help: 'Puts two pictures with a depth together: at every place the nearest one covers the other. Use the same Camera for both. The depth that comes out fits the next Depth Composite or a Shade.',
  in: [{ name: 'a', type: 'color', help: 'the first picture' },
    { name: 'depthA', type: 'mono', label: 'depth', default: AWAY, help: 'how far the first picture is, in pixels. Nothing wired: behind everything' },
    { name: 'b', type: 'color', help: 'the second picture' },
    { name: 'depthB', type: 'mono', label: 'depth', default: AWAY, help: 'how far the second picture is, in pixels. Nothing wired: behind everything' }],
  types: { out: 'color', depth: { type: 'mono', label: 'depth' } },
  params: {},
  out: {
    out: (c) => `  let a: vec4f = ${c.in('a')};
  let b: vec4f = ${c.in('b')};
  if (${c.in('depthA')}.x <= ${c.in('depthB')}.x) { return a + b * (1.0 - clamp(a.a, 0.0, 1.0)); }
  return b + a * (1.0 - clamp(b.a, 0.0, 1.0));`,
    depth: (c) => `  return vec4f(min(${c.in('depthA')}.x, ${c.in('depthB')}.x));`,
  },
  uses: ['letters that stand in smoke', 'two sets of balls that hide each other'],
};

// The backdrop: a panorama seen through a Camera.
export const panoramaNode = {
  group: 'Light', title: 'Panorama', also: ['Environment', 'Sky', 'Skybox', 'HDRI', 'Backdrop', 'Equirectangular', 'Surroundings', '360'], mask: false,
  help: 'Shows a panorama through a Camera: the surroundings as a backdrop. A panorama is one picture of all that is around: its width is once around, its middle row the horizon, its top straight up. ' +
    'Wire the same panorama into "around" of a Shade to mirror it, and this node into "behind" of that Shade to see it bent through what is clear. Without a Camera you look straight ahead.',
  in: [{ name: 'source', type: 'color', help: 'the panorama: an Image, a Ramp, a Kernel' },
    { name: 'camera', type: 'camera', help: 'the Camera to look through; nothing wired: the camera of the project, or straight ahead' }],
  types: { out: 'color' },
  params: {
    turn: { v: 0, min: -180, max: 180, help: 'turns the surroundings around you, in degrees. Give "around" of the Shade the same turn with a Transform that shifts the panorama sideways' },
  },
  // (without a camera: one that looks straight ahead, with the depth every camera starts with)
  out: { out: (c) => `  let lens: vec4f = ${c.wired('lens') ? LENS(c) : 'vec4f(2.0 * U.grid.y, 1.0, 1.0, 0.0)'};
  // The way a place of the canvas is looked at: from the eye, lens.x in front of it.
  let v: vec3f = normalize(vec3f((p - U.grid * 0.5) / max(lens.y, 0.0001) * lens.z, -lens.x));
${c.wired('row0') ? `${VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('')}  let d: vec3f = normalize(row0.xyz * v.x + row1.xyz * v.y + row2.xyz * v.z);` : '  let d: vec3f = v;'}
  let a: f32 = ${c.u('turn')} * 0.01745329;
  let w: vec3f = vec3f(d.x * cos(a) + d.z * sin(a), d.y, d.z * cos(a) - d.x * sin(a));
  return ${panoramaAt(c, 'source', 'w')};` },
  uses: ['a sky behind a camera that turns', 'a photo of a room that water bends and mirrors'],
};

// A light studio as a panorama: what a metal or a mirror shows when it has something to mirror. No picture needed.
const STUDIO = {
  'soft box': `  // one large soft box, high on the left, over a dark room
  let box: f32 = smoothstep(0.1 + soft, 0.1 - soft, abs(dx - 0.2)) * smoothstep(0.13 + soft, 0.13 - soft, abs(up - 0.18));
  let wall: vec3f = mix(vec3f(0.07), vec3f(0.3), smoothstep(-0.2, 0.5, up));
  return vec4f((wall + vec3f(2.0, 1.9, 1.7) * box) * tint, 1.0);`,
  'white room': `  // a room with light walls and a large soft box overhead, a little to the left: bright all around, as a photo cove
  let box: f32 = smoothstep(0.16 + soft, 0.16 - soft, abs(dx - 0.14)) * smoothstep(0.1 + soft, 0.1 - soft, abs(up - 0.34));
  let wall: vec3f = mix(vec3f(0.34, 0.33, 0.35), vec3f(0.8, 0.79, 0.82), smoothstep(-0.12, 0.42, up));
  // (a darker band low behind you, so a mirror has something to set its highlights against)
  let band: f32 = smoothstep(0.2, 0.05, abs(abs(dx) - 0.5) * 2.0) * smoothstep(0.16, 0.0, abs(up + 0.02));
  return vec4f((wall * (1.0 - 0.55 * band) + vec3f(2.6, 2.5, 2.35) * box) * tint, 1.0);`,
  'two strips': `  // two tall strips, a warm one and a cool one, on either side
  let a: f32 = smoothstep(0.03 + soft * 0.5, 0.03 - soft * 0.5, abs(dx - 0.25)) * smoothstep(0.3 + soft, 0.3 - soft, abs(up - 0.1));
  let b: f32 = smoothstep(0.03 + soft * 0.5, 0.03 - soft * 0.5, abs(dx + 0.25)) * smoothstep(0.3 + soft, 0.3 - soft, abs(up - 0.1));
  let wall: vec3f = mix(vec3f(0.05), vec3f(0.2), smoothstep(-0.2, 0.5, up));
  return vec4f((wall + vec3f(2.0, 1.6, 1.2) * a + vec3f(1.1, 1.5, 2.2) * b) * tint, 1.0);`,
  'ring light': `  // a ring of light in front of you, as on a camera, over a dark room
  let r: f32 = length(vec2f(dx * 2.0, up - 0.12));
  let ring: f32 = smoothstep(0.035 + soft * 0.5, 0.035 - soft * 0.5, abs(r - 0.1));
  let wall: vec3f = mix(vec3f(0.04), vec3f(0.16), smoothstep(-0.2, 0.5, up));
  return vec4f((wall + vec3f(2.4, 2.3, 2.2) * ring) * tint, 1.0);`,
  'sky and horizon': `  // a bright sky that warms toward the horizon, a low sun, dark ground
  let sky: vec3f = mix(vec3f(1.0, 0.82, 0.62), vec3f(0.3, 0.52, 1.0), smoothstep(0.0, 0.5, up));
  let ground: vec3f = mix(vec3f(0.16, 0.14, 0.12), vec3f(0.05, 0.05, 0.06), smoothstep(0.0, 0.5, -up));
  let sun: f32 = smoothstep(0.06 + soft * 0.3, 0.02, length(vec2f(dx * 2.0 - 0.3, up - 0.06)));
  return vec4f((mix(ground, sky, smoothstep(-0.01, 0.01, up)) + vec3f(6.0, 5.0, 3.6) * sun) * tint, 1.0);`,
};
export const studioLightNode = {
  group: 'Light', title: 'Studio Light', also: ['Environment', 'Softbox', 'Strip light', 'Ring light', 'HDRI', 'Photo studio', 'Reflection', 'Sky'], mask: false,
  help: 'A light studio as a panorama, made without a picture: a soft box, two strips, a ring of light or a sky with a low sun. ' +
    'Wire it into "around" of a Shade, or a Fluid Surface, so a metal or a mirror has something to show, and into a Panorama to see it behind. A panorama is one picture of all that is around: its width is once around, its middle row the horizon.',
  types: { out: 'color' },
  params: {
    kind: { v: 'soft box', choice: Object.keys(STUDIO), help: 'which light studio: one large soft box in a dark room, a white room with a soft box overhead, two strips (warm and cool), a ring of light, or a sky with a low sun' },
    turn: { v: 0, min: -180, max: 180, help: 'turns the studio around you, in degrees' },
    intensity: { v: 1, min: 0, max: 5, soft: [0, 3], help: 'how bright it is: 1 is as made, a higher number gives brighter highlights and shows more in the metal' },
    softness: { v: 0.3, min: 0, max: 1, help: 'how soft the edges of the lights are: 0 is sharp, 1 is a glow' },
    warmth: { v: 0, min: -1, max: 1, help: 'the colour of all of it: -1 is cool, 1 is warm' },
  },
  out: {
    out: (c) => `  let u: vec2f = p / U.grid;
  let up: f32 = 0.5 - u.y;
  let dx: f32 = fract(u.x - ${c.u('turn')} / 360.0 + 0.5) - 0.5;
  let soft: f32 = ${c.u('softness')} * 0.08 + 0.002;
  let tint: vec3f = vec3f(1.0 + ${c.u('warmth')} * 0.25, 1.0, 1.0 - ${c.u('warmth')} * 0.25) * ${c.u('intensity')};
${STUDIO[c.choice('kind')] || STUDIO['soft box']}`,
  },
  uses: ['gold or steel that mirrors a soft box', 'a glass ball with strips of light in it'],
};
