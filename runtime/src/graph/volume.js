// bbops live — volumes: the seventh type of a wire.
//
// A volume says something about every place in space. In a kernel it is a function of a place,
//
//   fn(p: vec3f) -> vec4f      p.xy in cells of the canvas, as a field; p.z in cells towards the viewer, 0 in the canvas
//
// and it has rows with a name, each a function of its own:
//
//   sdf        x: the distance to the surface in cells, below 0 inside. A true distance, or less: a ray may
//              always walk that far without passing a surface, so every kernel can march it.
//              A Volume Displace and a Volume Deform also say in y how fast that distance times y can grow at most, and in
//              z about how far it really is; only a node that knows one is there reads those (c.leans). A Volume Deform
//              and a Volume Damage may have a longer x than that, and say the one that goes with y in w (c.longer)
//   color      the colour of the shape that is nearest, and in w how much it has one of its own (0: none, so
//              whoever reads it picks one)
//   velocity   xyz, in CSS pixels per second
//   density    x: how much there is, 1 inside
//   id         x: which piece
//   heat       x: how hot it is there: 0 is cold, 1 is the heat of a source. Hot smoke rises and glows
//   id         x: the number of the shape that is nearest, from 1 (c.shapeSlot of compile.js); 0: it has none. The light
//              memory tells two shapes apart by it (lightmemory.js)
//   own        xyz: the place in the space of the shape that is nearest, its middle at 0 and along its own axes, in cells; w 1.
//              w 0: that shape has no space of its own, so whoever reads it takes the world. A Map lays a texture in it
//   ownb       the same for the other shape of a rounded join (Volume Combine "smooth"), with in w how much of its texture
//              flows over there, 0 to 0.5. Only read when there is such a join
//   frame      as own, but of the shape as it was before a Volume Deform bent it: a turn and a shift, straight all over. Only a
//              Volume Deform reads it
//
// A row only exists when a node reads it. A node says which rows it makes ("volume" in its definition); a row
// it does not make comes from the volume wired into its "through" input, or is the plain answer (density 1
// inside the surface, no colour, no speed, piece 0).
//
// Outside a block a volume is only that function: nothing is stored. Two nodes store one, as an atlas of
// slices (every layer of z a tile in one 2D texture, the same on both backends): Volume Cache (a function, worked
// out once per picture) and Points to Volume (points drawn into it). The box of a stored volume lies around the middle of
// the canvas ("width", "height" and "depth" of the node), with n x n x n cells.
// A Volume Cache stores the row "sdf", or "density" (its choice "keep"); more rows can follow under the same names.
//
// Volume Surface walks a ray through a volume for every cell (sphere tracing) and gives what a Render Points
// gives: depth, normal and a mask, by the agreement on the camera (shade.js), for a Shade or a Depth Composite.
// Volume Render looks at the row "density" instead: smoke, which has no surface.

import { outlineSdf, BEAN } from './outline.js';
import { paintColour, paintLook, paintGlowAt } from './partpaint.js';
import { LENS, NOTHING, TONE, VIEW_PARTS, lightOf, linear, litLamps, onScreen, onScreenOver } from './shade.js';
import { UNIT, boxOf } from './box.js';
import { EDGE } from './smoothedge.js';
import { mapAt } from './map.js';
import { blurPass } from './nodes.js';
import { LAMP_WALK } from './lampwalk.js';
import { volumeDeform } from './volumedeform.js';
import { FINER } from '../core/dialect.js';
import { FIELD_AT } from './fieldat.js';
import { fluid3dNode, shareOf } from './mpm.js';
import { EXACT_LIBS, joinHit, joinLamp, joinMedium, lampable, loopNear, shapeHit, shapeLamp, unionLoop } from './exact.js';

export const VOLUME_ROWS = ['sdf', 'color', 'velocity', 'density', 'id', 'heat', 'own', 'ownb', 'frame', 'layer', 'look']; // layer: the mask of the surface nodes (surfacespace.js); look: the material of a shape (MATERIAL)
export const VOLUME_LIBS = {
  volnone: `fn volNone(p: vec3f) -> vec4f { return vec4f(${NOTHING}); }\n`, // the distance to nothing
  volzero: 'fn volZero(p: vec3f) -> vec4f { return vec4f(0.0); }\n',
  ...EXACT_LIBS, // where a ray meets a shape (exact.js)
};
// What a row is when no node makes it. sdf: kernel text for the distance at p.
export const plainRow = (row, sdf) => (row === 'density' ? `  return vec4f(clamp(0.5 - ${sdf}, 0.0, 1.0));` : '  return vec4f(0.0);');

// ------------------------------------------------------------------ the atlas
// n slices of n x n cells, side by side in rows of "cols". box: kernel text that says where the box is (boxOf below).
export const atlasOf = (n) => { const cols = Math.ceil(Math.sqrt(n)); return { n, cols, size: [cols * n, Math.ceil(n / cols) * n] }; };
export const atlasReader = (g, { n, cols, box }) => /* wgsl */ `
fn ${g}Cell(c: vec2i, s: i32) -> vec4f {
  let last: i32 = ${n - 1};
  let t: i32 = clamp(s, 0, last);
  return ${g}Raw(vec2i(t % ${cols}, t / ${cols}) * ${n} + clamp(c, vec2i(0), vec2i(last)));
}
fn ${g}Slice(q: vec2f, s: i32) -> vec4f {
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(${g}Cell(c, s), ${g}Cell(c + vec2i(1, 0), s), t.x);
  let b: vec4f = mix(${g}Cell(c + vec2i(0, 1), s), ${g}Cell(c + vec2i(1, 1), s), t.x);
  return mix(a, b, t.y);
}
// Between the cells of the box; outside it, what its side holds.
fn ${g}Vol(p: vec3f) -> vec4f {
${box}  let v: vec3f = (p - lo) / size * ${n}.0 - 0.5;
  let s: f32 = floor(v.z);
  return mix(${g}Slice(v.xy, i32(s)), ${g}Slice(v.xy, i32(s) + 1), v.z - s);
}
`;
const RES = { v: '64', choice: ['32', '48', '64', '96', '128', '192', '256'], help: 'how many cells the box has each way: more is sharper, and eight times the work for twice the number' };
export const BOX = {
  width: { tab: 'Box', v: 100, min: 5, max: 400, wire: false, help: 'how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells' },
  height: { tab: 'Box', v: 100, min: 5, max: 400, wire: false, help: 'how high the box is, in % of the canvas height' },
  depth: { tab: 'Box', v: 100, min: 5, max: 400, wire: false, help: 'how deep the box is, in % of the canvas height: half in front of the canvas and half behind it' },
};
// The place of cell c of the atlas in space, and the distance from a place to the box.
export const cellPlace = (c, a) => `  let tile: vec2i = c / ${a.n};
  let layer: i32 = tile.y * ${a.cols} + tile.x;
${boxOf(c)}  let at: vec3f = lo + (vec3f(vec2f(c - tile * ${a.n}), f32(layer)) + 0.5) / ${a.n}.0 * size;
`;
export const inBox = (c) => `${boxOf(c)}  let b: vec3f = clamp(p, lo, lo + size);
`;

// ------------------------------------------------------------------ shapes
// p turned into the space of a shape: its middle at 0, its own axes.
export const turnedTo = (c, u = c.u) => `  var q: vec3f = p - vec3f(U.grid * vec2f(${u('x')}, ${u('y')}) * 0.01, ${u('z')} * ${UNIT});
  let ay: f32 = radians(${u('turn')});
  let ax: f32 = radians(${u('tilt')});
  let az: f32 = radians(${u('roll')});
  q = vec3f(q.x * cos(az) + q.y * sin(az), q.y * cos(az) - q.x * sin(az), q.z);
  q = vec3f(q.x, q.y * cos(ax) + q.z * sin(ax), q.z * cos(ax) - q.y * sin(ax));
  q = vec3f(q.x * cos(ay) - q.z * sin(ay), q.y, q.z * cos(ay) + q.x * sin(ay));
`;
const local = (c) => `${turnedTo(c)}  let h: vec3f = vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * 0.5 * ${UNIT};
`;
// ("superquadric" is added to SHAPES3D below it, so the list of kinds keeps its order)
const SUPERQUADRIC = (c) => `  // A ball that turns into a box: the sum of the sides to the power k, 2 for a ball and 16 for a box with
  // round edges (8 is the "L8" cube). Worked out against the largest side, so a far place does not overflow.
  let k: f32 = 2.0 / (1.0 - 0.875 * clamp(${c.u('square')}, 0.0, 1.0));
  let v: vec3f = abs(q) / max(h, vec3f(0.0001));
  let m: f32 = max(max(v.x, max(v.y, v.z)), 0.000001);
  let w: vec3f = v / m;
  return vec4f((m * pow(pow(w.x, k) + pow(w.y, k) + pow(w.z, k), 1.0 / k) - 1.0) * min(h.x, min(h.y, h.z)));`;
const SHAPES3D = {
  sphere: (c) => (c.choice('oval') === 'on' ? OVAL : ROUND),
  box: (c) => `  let r: f32 = clamp(${c.u('round')}, 0.0, 1.0) * min(h.x, min(h.y, h.z));
  let e: vec3f = abs(q) - h + vec3f(r);
  return vec4f(length(max(e, vec3f(0.0))) + min(max(e.x, max(e.y, e.z)), 0.0) - r);`,
  capsule: `  let r: f32 = min(h.x, h.y);
  let along: f32 = clamp(q.y, r - h.y, h.y - r);
  return vec4f(length(q - vec3f(0.0, along, 0.0)) - r);`,
  torus: `  let tube: f32 = min(h.z, h.x * 0.5);
  return vec4f(length(vec2f(length(q.xy) - (h.x - tube), q.z)) - tube);`,
  cylinder: `  let e: vec2f = vec2f(length(q.xz) - h.x, abs(q.y) - h.y);
  return vec4f(length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0));`,
  // A cylinder without what is inside it: open at the top, with a wall and a bottom.
  cup: (c) => `  let wall: f32 = min(${c.has('wall') ? c.u('wall') : '4.0'} * ${UNIT}, min(h.x, h.y));
  let side: f32 = length(q.xz);
  let e: vec2f = vec2f(side - h.x, abs(q.y) - h.y);
  let i: vec2f = vec2f(side - h.x, q.y - h.y) + vec2f(wall);
  return vec4f(max(length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0), -(length(max(i, vec2f(0.0))) + min(max(i.x, i.y), 0.0))));`,
  // (after the distance functions of Inigo Quilez, MIT: y points down on the canvas, so "up" is -q.y)
  // A cone stands on its base, "top" is how wide it is at the top: 0 is a point, 1 a cylinder.
  cone: (c) => `  let r1: f32 = h.x;
  let r2: f32 = h.x * clamp(${c.u('top')}, 0.0, 1.0);
  let d: vec2f = vec2f(length(q.xz), -q.y);
  let k1: vec2f = vec2f(r2, h.y);
  let k2: vec2f = vec2f(r2 - r1, 2.0 * h.y);
  let ca: vec2f = vec2f(d.x - min(d.x, select(r2, r1, d.y < 0.0)), abs(d.y) - h.y);
  let cb: vec2f = d - k1 + k2 * clamp(dot(k1 - d, k2) / max(dot(k2, k2), 0.0001), 0.0, 1.0);
  let inside: bool = cb.x < 0.0 && ca.y < 0.0;
  return vec4f(select(1.0, -1.0, inside) * sqrt(min(dot(ca, ca), dot(cb, cb))));`,
  // Two spheres, wide below and "top" as wide above, with the cone that holds them both.
  'round cone': (c) => `  let r1: f32 = h.x;
  let r2: f32 = h.x * clamp(${c.u('top')}, 0.05, 1.0);
  let span: f32 = max(2.0 * h.y - r1 - r2, 0.001);
  let d: vec2f = vec2f(length(q.xz), -q.y + h.y - r1);
  let b: f32 = clamp((r1 - r2) / span, -0.999, 0.999);
  let a: f32 = sqrt(1.0 - b * b);
  let k: f32 = dot(d, vec2f(-b, a));
  if (k < 0.0) { return vec4f(length(d) - r1); }
  if (k > a * span) { return vec4f(length(d - vec2f(0.0, span)) - r2); }
  return vec4f(dot(d, vec2f(a, b)) - r1);`,
  // A pyramid on a square base "width" wide, "height" high.
  pyramid: `  let base: f32 = max(2.0 * h.x, 0.001);
  let tall: f32 = h.y * 2.0 / base;
  let m2: f32 = tall * tall + 0.25;
  var o: vec3f = vec3f(abs(q.x), -q.y + h.y, abs(q.z)) / base;
  if (o.z > o.x) { o = vec3f(o.z, o.y, o.x); }
  o = vec3f(o.x - 0.5, o.y, o.z - 0.5);
  let w: vec3f = vec3f(o.z, tall * o.y - 0.5 * o.x, tall * o.x + 0.5 * o.y);
  let s: f32 = max(-w.x, 0.0);
  let t: f32 = clamp((w.y - 0.5 * o.z) / (m2 + 0.25), 0.0, 1.0);
  let a: f32 = m2 * (w.x + s) * (w.x + s) + w.y * w.y;
  let b: f32 = m2 * (w.x + 0.5 * t) * (w.x + 0.5 * t) + (w.y - m2 * t) * (w.y - m2 * t);
  let d2: f32 = select(min(a, b), 0.0, min(w.y, -w.x * m2 - w.y * 0.5) > 0.0);
  return vec4f(sqrt((d2 + w.z * w.z) / m2) * sign(max(w.z, -o.y)) * base);`,
  // Eight faces, its points "width" apart.
  octahedron: `  let o: vec3f = abs(q);
  let s: f32 = h.x;
  let m: f32 = o.x + o.y + o.z - s;
  var w: vec3f = o;
  if (3.0 * o.x < m) { w = o; } else if (3.0 * o.y < m) { w = o.yzx; } else if (3.0 * o.z < m) { w = o.zxy; } else { return vec4f(m * 0.57735027); }
  let k: f32 = clamp(0.5 * (w.z - w.y + s), 0.0, s);
  return vec4f(length(vec3f(w.x, w.y - s + k, w.z - k)));`,
  // Only the edges of a box, as bars "wall" thick.
  frame: (c) => `  let e: f32 = min(${c.has('wall') ? c.u('wall') : '4.0'} * ${UNIT}, min(h.x, min(h.y, h.z))) * 0.5;
  let o: vec3f = abs(q) - h;
  let w: vec3f = abs(o + vec3f(e)) - vec3f(e);
  let d1: f32 = length(max(vec3f(o.x, w.y, w.z), vec3f(0.0))) + min(max(o.x, max(w.y, w.z)), 0.0);
  let d2: f32 = length(max(vec3f(w.x, o.y, w.z), vec3f(0.0))) + min(max(w.x, max(o.y, w.z)), 0.0);
  let d3: f32 = length(max(vec3f(w.x, w.y, o.z), vec3f(0.0))) + min(max(w.x, max(w.y, o.z)), 0.0);
  return vec4f(min(d1, min(d2, d3)));`,
  // A link of a chain that faces you: "width" across, "height" long, "depth" the thickness of its wire.
  link: `  let tube: f32 = min(h.z, h.x * 0.5);
  let ring: f32 = h.x - tube;
  let w: vec3f = vec3f(q.x, max(abs(q.y) - max(h.y - h.x, 0.0), 0.0), q.z);
  return vec4f(length(vec2f(length(w.xy) - ring, w.z)) - tube);`,
  // A dome: a sphere cut off flat below, at "cut" (from the middle, as a part of the radius).
  'cut sphere': (c) => `  let r: f32 = h.x;
  let hc: f32 = clamp(${c.u('cut')}, -0.999, 0.999) * r;
  let w: f32 = sqrt(r * r - hc * hc);
  let d: vec2f = vec2f(length(q.xz), -q.y);
  let s: f32 = max((hc - r) * d.x * d.x + w * w * (hc + r - 2.0 * d.y), hc * d.x - w * d.y);
  if (s < 0.0) { return vec4f(length(d) - r); }
  if (d.x < w) { return vec4f(hc - d.y); }
  return vec4f(length(d - vec2f(w, hc)));`,
};
SHAPES3D.superquadric = SUPERQUADRIC;
// A flat outline blown up into a soft solid, thin where it is thin (outline.js): width and height stretch the outline, depth is how far it swells towards you.
SHAPES3D.outline = (c) => outlineSdf(c.outlined());
// A sphere with "oval" on: as wide, high and deep as its three sizes (an ellipsoid, after Inigo Quilez, MIT: a good guess of
// the distance, exact on the axes).
const OVAL = `  let r: vec3f = max(h, vec3f(0.0001));
  let k0: f32 = length(q / r);
  let k1: f32 = max(length(q / (r * r)), 0.000001);
  return vec4f(k0 * (k0 - 1.0) / k1);`;
const ROUND = '  return vec4f(length(q) - h.x);';
// The kinds a part can change to in the workspace of a Model without new kernels (the studio puts "livekind" and the kind
// "any" on the copy it draws there): each is a branch of one distance function, the kind a number. Not an outline, which
// has a file of its own, and only the kinds a body is mostly made of: every branch is in every kernel that reads the part
// (all fifteen made the kernels of a figure of seven parts twice as long). The last number is a sphere with "oval" on.
export const LIVE_KINDS = ['sphere', 'box', 'capsule', 'cylinder', 'torus', 'cone', 'round cone', 'superquadric'];
export const liveKindOf = (shape, oval) => (shape === 'sphere' && oval === 'on' ? LIVE_KINDS.length + 1 : LIVE_KINDS.indexOf(shape) + 1);
const liveSdf = (c) => {
  const body = (k) => (k === 'sphere' ? ROUND : typeof SHAPES3D[k] === 'function' ? SHAPES3D[k](c) : SHAPES3D[k]);
  return `  let kind: i32 = i32(${c.u('livekind')} + 0.5);
${LIVE_KINDS.map((k, i) => `  if (kind == ${i + 1}) {\n${body(k).replace(/^/gm, '  ')}\n  }\n`).join('')}  if (kind == ${LIVE_KINDS.length + 1}) {\n${OVAL.replace(/^/gm, '  ')}\n  }\n${ROUND}`;
};
export const PLACE = {
  x: { tab: 'Place', v: 50, min: -100, max: 200, soft: [0, 100], help: 'the middle, in % of the canvas width' },
  y: { tab: 'Place', v: 50, min: -100, max: 200, soft: [0, 100], help: 'the middle, in % of the canvas height' },
  z: { tab: 'Place', v: 0, min: -400, max: 400, soft: [-100, 100], help: 'the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas' },
};

// The colour of a shape. It only exists once the graph speaks of it; until then the shape has none (c.tinted of compile.js).
const COLOUR = { wakes: true, late: true, label: 'color', v: [0.8, 0.8, 0.8], help: 'the colour of this shape. A Volume Surface gives it in "surface" and "color", and it shows in mirrors, through glass and in bounced light' };
const ownColour = (c) => (c.has('colour') ? `  return vec4f(${c.u('colour')}, 1.0);` : '  return vec4f(0.0);');
// A part of a Model painted in the mode Paint (partpaint.js): its colour with the dabs over it, in its own space.
// A texture wired into "map" lies on it in its own space (from the front, the side and the top, each where the shape
// faces that way), so it moves and turns with the part; the paint goes over it.
const mappedColour = (c) => `  let w: vec3f = pow(abs(q / max(h, vec3f(0.0001))), vec3f(4.0));
  let ws: vec3f = w / max(w.x + w.y + w.z, 0.0001);
  let mapped: vec3f = ${c.in('map', 'q.xy + U.grid * 0.5')}.xyz * ws.z + ${c.in('map', 'q.zy + U.grid * 0.5')}.xyz * ws.x + ${c.in('map', 'q.xz + U.grid * 0.5')}.xyz * ws.y;
`;
const paintedColour = (c) => {
  if (c.wired('map')) return local(c) + mappedColour(c) + (c.has('paint') ? paintColour(c.painted(), 'mapped') : '  return vec4f(mapped, 1.0);');
  return c.has('paint') ? local(c) + paintColour(c.painted(), c.has('colour') ? c.u('colour') : 'vec3f(0.8)') : ownColour(c);
};

// The material of a shape: the row "look" holds its gloss, rough, metal and clear, with rough 0 for a shape that has none
// and takes the look of the Shade. A Volume Combine passes it on and mixes it in a rounded join; a Volume Surface gives it
// to the Shade at the place that is seen (surfacerig.js wires it in once a shape in the volume has one).
export const MATERIALS = { clay: [0.15, 0.9, 0, 0], 'soft plastic': [0.9, 0.3, 0, 0], chrome: [1.5, 0.12, 1, 0], glass: [1.4, 0.08, 0, 0.95] };
// The row "id" of a node that makes a shape: its number in the graph.
export const shapeId = (c) => `  return vec4f(${c.shapeSlot()}.0);`;
const ITS = { tab: 'Material', when: { material: ['own'] }, late: true };
// A field wired into a slider of "own" is read at every place of the shape (with "fieldat" each, as a new Shape 3D and Extrude
// start): a field of the canvas at the x and y of that place, as if seen straight from the front; a Falloff in space at its x, y
// and z. Both in the world, so a pattern stays where it is when the shape moves.
const ITS_EACH = ' A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front';
export const MATERIAL = {
  material: { tab: 'Material', v: 'none', choice: ['none', ...Object.keys(MATERIALS), 'own'], help: 'what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them' },
  gloss: { ...ITS, v: 0.6, min: 0, max: 3, port: true, perPixel: 'p.xy', help: 'for "own": how strong its highlight is.' + ITS_EACH },
  rough: { ...ITS, v: 0.4, min: 0.05, max: 1, port: true, perPixel: 'p.xy', help: 'for "own": how wide its highlight is: low is polished, high is dull.' + ITS_EACH },
  metal: { ...ITS, v: 0, min: 0, max: 1, port: true, perPixel: 'p.xy', help: 'for "own": how much of a metal it is: it mirrors what is around it in its own colour.' + ITS_EACH },
  clear: { ...ITS, v: 0, min: 0, max: 1, port: true, perPixel: 'p.xy', help: 'for "own": how far you look through it, as through glass.' + ITS_EACH },
  fieldat: FIELD_AT,
  // (as "livekind": the studio puts "own" and this on the copy it draws in the workspace of a Model, so a material is four
  // numbers there and a click builds nothing; 1 is "none", 2 the four numbers. A material is a choice: one under WebGL2
  // built nine kernels of the Shade again, a minute on the D3D compiler)
  livemat: { tab: 'Material', hidden: true, late: true, v: 0, min: 0, max: 2, only: (q) => +q('livemat') > 0, help: 'never saved: whether the shape has a material, as a number, which the studio sets on the copy it draws while a Model is open in its workspace (1: none, 2: "own" with the numbers of the material), so another material needs no new kernels' },
};
// The light a shape gives of itself, in its own colour: the row "heat" of its volume, as large as "glow" on and in the shape
// and gone two cells out. A Shade that has the shape in its "world" shows it shining, and its rays for "bounce", the mirror
// and glass take that light from it, so a glowing shape lights the shapes around it. Only once the graph speaks of "glow":
// until then nobody reads the row (glows, compile.js) and every kernel stays as it was.
export const GLOW = { tab: 'Material', wakes: true, late: true, v: 0, min: 0, max: 50, soft: [0, 8], help: 'how much light the shape gives of itself, in its own colour: it shines in the dark, and through the "bounce" of a Shade that has it in its "world" it lights the shapes around it, with soft shadow. 1 is as bright as a white wall in full light' };
// sdf: the row "sdf" of the node; every distance it returns becomes the glow at that distance.
// "mist": how cloudy the inside of the shape is, for a path of a Render that goes through it when it is clear. It rides in
// the same row, in y, and only once the graph speaks of it (misty, compile.js).
export const MIST = { tab: 'Material', wakes: true, late: true, v: 0, min: 0, max: 1, help: 'how cloudy the inside of the shape is, for a shape that is clear (glass, or "own" with "clear"): 0 is clean glass, higher is a mist in it, in the colour of the shape, that light gets lost in: a ball of smoke in glass, milk, wax, jade. Only the paths of a Render follow it (target Render, paused); live the shape is plain glass' };
export const glowRow = (sdf, mists = false) => (c) => (mists && c.has('mist') ? sdf(c).replace(/return vec4f\(([^;]*)\);/g, (_, d) => `{ let glowd: vec4f = vec4f(${d}); return vec4f(${c.has('glow') ? `max(${c.u('glow')}, 0.0) * clamp(1.0 - glowd.x / 2.0, 0.0, 1.0)` : '0.0'}, select(0.0, clamp(${c.u('mist')}, 0.0, 1.0), glowd.x < 0.5), 0.0, 0.0); }`) : c.has('glow') ? sdf(c).replace(/return vec4f\(([^;]*)\);/g, (_, d) => `{ let glowd: vec4f = vec4f(${d}); return vec4f(max(${c.u('glow')}, 0.0) * clamp(1.0 - glowd.x / 2.0, 0.0, 1.0)); }`) : '  return vec4f(0.0);');
const num = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
export const ownLook = (c) => {
  const m = c.choice('material');
  if (m === 'own' && +c.choice('livemat') > 0) return `  return select(vec4f(0.0), vec4f(${c.u('gloss')}, clamp(${c.u('rough')}, 0.05, 1.0), clamp(${c.u('metal')}, 0.0, 1.0), clamp(${c.u('clear')}, 0.0, 1.0)), ${c.u('livemat')} > 1.5);`;
  if (m === 'own') return `  return vec4f(${c.u('gloss', undefined, 'p')}, clamp(${c.u('rough', undefined, 'p')}, 0.05, 1.0), clamp(${c.u('metal', undefined, 'p')}, 0.0, 1.0), clamp(${c.u('clear', undefined, 'p')}, 0.0, 1.0));`;
  return MATERIALS[m] ? `  return vec4f(${MATERIALS[m].map(num).join(', ')});` : '  return vec4f(0.0);';
};

// What a ray gets into at the surface of this shape (exact.js): its colour, and its index (0: that of the Shade; below 0: not clear).
const shapeMedium = (c) => {
  const m = c.choice('material'), clear = m === 'own' ? `clamp(${c.u('clear')}, 0.0, 1.0)` : num(MATERIALS[m]?.[3] ?? 0);
  return `  return vec4f(${c.has('colour') ? c.u('colour') : 'vec3f(1.0)'}, select(-1.0, ${c.has('ownIndex') ? `max(${c.u('ownIndex')}, 0.0)` : '0.0'}, ${clear} > 0.01));`;
};
// The row "heat" of a shape with glow in its paint (partpaint.js paintGlowAt): the strongest of its own glow and its glow
// dabs where it is, gone two cells out as a glow is; the mist in y as glowRow has it.
const paintedHeat = (c) => {
  const L = local(c), t = shape3d.volume.sdf(c), body = t.startsWith(L) ? t.slice(L.length) : t;
  const own = c.has('glow') ? `max(${c.u('glow')}, 0.0)` : '0.0', mist = c.has('mist') ? `select(0.0, clamp(${c.u('mist')}, 0.0, 1.0), glowd.x < 0.5)` : '0.0';
  return (t.startsWith(L) ? L : '') + (t.startsWith(L) ? paintGlowAt(c.painted(), own) : '') + body.replace(/return vec4f\(([^;]*)\);/g, (_, d) => `{ let glowd: vec4f = vec4f(${d});${t.startsWith(L) ? '' : `\n${paintGlowAt(c.painted(), own)}`} return vec4f(pglow * clamp(1.0 - glowd.x / 2.0, 0.0, 1.0), ${mist}, 0.0, 0.0); }`);
};
const shape3d = {
  // gizmo.handles: the parameter that picks the handles of its size in the picture (SHAPE_HANDLES, studio/gizmo.js "sides")
  group: 'Volume', title: 'Shape 3D', gizmo: { kind: 'space', handles: 'shape' }, also: ['SDF', 'Sphere', 'Box', 'Capsule', 'Torus', 'Ring', 'Donut', 'Bagel', 'Cylinder', 'Cup', 'Glass', 'Bowl', 'Primitive', 'Solid', 'Cone', 'Pyramid', 'Octahedron', 'Diamond', 'Box frame', 'Chain link', 'Dome'],
  help: 'A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup. It is a distance to its surface at every place, so nothing is stored and it is sharp at every size. ' +
    'Look at it with a Volume Surface and a Shade, cut it with a Volume Slice, join it with a Volume Combine, or let points collide with it (Point Collide). Select it and drag the arrows in the picture to move it, also while a simulation runs.',
  in: [{ name: 'map', type: 'color', help: 'a texture on it (a Noise, Tiles, an Image): it lies on the shape in its own space, so it moves and turns with it, and takes the place of "color". Nothing wired: "color"' }], types: { out: 'volume' },
  fresh: { zero: 'nothing', fieldat: 'each' },
  params: {
    shape: { tab: 'Shape', v: 'sphere', choice: Object.keys(SHAPES3D), help: 'which solid. A sphere is as wide as "width"; a capsule, a cylinder and a cup stand upright; a cup is open at the top, to hold a Fluid 3D; a torus (a ring, a donut) faces you, with "width" across the whole ring and "depth" as the thickness of its tube, so the hole is width minus twice depth. ' +
      'A superquadric goes from a ball to a box with one slider ("square"). A cone, a round cone and a pyramid stand on their base ("top" makes a cone blunt); an octahedron and a cut sphere (a dome) are as wide as "width"; a frame is only the edges of a box; a link is a link of a chain that faces you; an outline is a flat shape ("outline") blown up into a soft solid, thin where it is thin, as in Monster Mash' },
    ...PLACE,
    width: { tab: 'Place', v: 40, min: 0, max: 400, soft: [0, 100], help: 'in % of the canvas height' },
    height: { tab: 'Place', v: 40, min: 0, max: 400, soft: [0, 100], help: 'in % of the canvas height' },
    depth: { tab: 'Place', v: 40, min: 0, max: 400, soft: [0, 100], help: 'in % of the canvas height' },
    turn: { tab: 'Place', v: 0, min: -180, max: 180, help: 'around the upright axis, in degrees' },
    tilt: { tab: 'Place', v: 0, min: -180, max: 180, help: 'forwards or backwards, in degrees' },
    roll: { tab: 'Place', v: 0, min: -180, max: 180, help: 'in the plane of the canvas, in degrees' },
    round: { show: { shape: ['box'] }, tab: 'Shape', v: 0, min: 0, max: 1, help: 'rounds the corners and edges of a box' },
    outline: { show: { shape: ['outline'] }, tab: 'Shape', v: BEAN, text: true, asset: true, help: 'for an outline: the flat shape that is blown up, as SVG path data (M, C, L, Z, as Draw keeps it), places in % of the box of the shape (x from its left side, y from its top). A thin part stays thin, a wide one gets fat; "depth" is how far it swells. Draw it in the workspace of a Model, or write it' },
    square: { show: { shape: ['superquadric'] }, when: { shape: ['superquadric'] }, tab: 'Shape', late: true, port: true, v: 0.86, min: 0, max: 1, help: 'for a superquadric: 0 is a ball, 1 a box, and in between a box whose faces bulge and whose edges are round all the way, as a pebble or the case of a phone' },
    wall: { show: { shape: ['cup', 'frame'] }, tab: 'Shape', late: true, wakes: true, v: 4, min: 0.1, max: 100, soft: [1, 20], help: 'for a cup: how thick its wall and bottom are; for a frame: how thick its bars are. In % of the canvas height' },
    top: { show: { shape: ['cone', 'round cone'] }, when: { shape: ['cone', 'round cone'] }, tab: 'Shape', late: true, port: true, v: 0, min: 0, max: 1, help: 'for a cone: how wide it is at the top, as a part of the bottom: 0 is a point, 1 as wide as below' },
    cut: { show: { shape: ['cut sphere'] }, when: { shape: ['cut sphere'] }, tab: 'Shape', late: true, port: true, v: 0.3, min: -1, max: 1, help: 'for a cut sphere, a dome: where its flat bottom lies, above the middle as a part of the radius: 0 is half a sphere, towards 1 a low cap, below 0 more than half' },
    oval: { tab: 'Shape', show: { shape: ['sphere'] }, late: true, v: 'off', choice: ['off', 'on'], help: 'for a sphere: "on" makes it as wide, high and deep as "width", "height" and "depth" (an egg, a flattened ball); "off" keeps it round, as wide as "width". In the workspace of a Model a side of its box drags one of them, and turns this on' },
    livekind: { tab: 'Shape', hidden: true, late: true, v: 0, min: 0, max: 40, only: (q) => +q('livekind') > 0, help: 'never saved: the kind of the shape as a number, which the studio sets on the copy it draws while a Model is open in its workspace, so another kind needs no new kernels' },
    colour: { tab: 'Shape', ...COLOUR },
    holewall: { tab: 'Material', late: true, v: 'off', choice: ['off', 'on'], help: 'when this shape cuts a hole (subtract in a Volume Combine): "on" gives the wall of the hole the colour of this shape, as a cut through a painted shell shows what is inside' },
    paint: { tab: 'Shape', wakes: true, late: true, hidden: true, text: true, asset: true, v: '', help: 'the paint on it, from the mode Paint of a Model: a dab a line, "x y z size red green blue soft", the place in its own space over its half sizes (-1 to 1 across it), so the paint goes along when it moves, turns or grows. Soft 0 is a hard edge, 1 soft; 2 more rubs out' },
    paintmat: { tab: 'Shape', late: true, hidden: true, v: 'off', choice: ['off', 'on'], help: 'whether the paint carries materials as well (a dab of metal, gloss, glass or matte on it): the mode Paint of a Model sets it with the first such dab, so a shape without one stays as it was built.' },
    paintglow: { tab: 'Shape', late: true, hidden: true, v: 'off', choice: ['off', 'on'], help: 'whether the paint gives light as well (a dab of glow on it, with "paintmat" on): the mode Paint of a Model sets it with the first such dab, so a shape without one stays as it was built.' },
    ...MATERIAL,
    glow: GLOW,
    mist: MIST,
    zero: { label: 'at size 0', tab: 'Place', late: true, hidden: true, fixed: true, v: 'a point', choice: ['a point', 'nothing'], help: 'what the shape is when "width", "height" and "depth" are all 0, such as a ball that grows from nothing: a point that still casts a little soft shadow, or nothing at all' },
    ownIndex: { label: 'index', tab: 'Material', wakes: true, late: true, v: 0, min: 0, max: 3, soft: [0, 2.5], help: 'for a clear shape inside or around another clear shape, as water in a glass: how strongly this one bends light (water 1.33, glass 1.5, diamond 2.4). 0: the "index" of the Shade. With it a ray through the shapes knows which one it is in: it bends at every face between two of them, and takes the colour of each by how far it goes through it. Let the water reach a little into the wall of the glass, so no air is between them. It needs a Shade with "rays" on exact and "glass" on real, and a world of Shape 3D nodes joined on union' },
  },
  out: { out: () => '' },
  // "at size 0" on nothing: a shape that is 0 wide, high and deep is far from everything, so it casts no shadow either (a
  // point is near a ray to a lamp, and the soft shadow of one ray made a blot of it).
  volume: { sdf: (c) => { const s = +c.choice('livekind') > 0 ? liveSdf : SHAPES3D[c.choice('shape')] || SHAPES3D.sphere; return local(c) + (c.choice('zero') === 'nothing' ? '  if (max(h.x, max(h.y, h.z)) <= 0.0) { return vec4f(1000000.0); }\n' : '') + (typeof s === 'function' ? s(c) : s); }, color: paintedColour, look: (c) => (c.has('paint') && c.choice('paintmat') === 'on' ? local(c) + paintLook(c.painted(), ownLook(c)) : ownLook(c)), heat: (c) => (c.has('paint') && c.choice('paintmat') === 'on' && c.choice('paintglow') === 'on' ? paintedHeat(c) : glowRow((c2) => shape3d.volume.sdf(c2), true)(c)),
    own: (c) => `${local(c)}  return vec4f(q, 1.0);`, frame: (c) => `${local(c)}  return vec4f(q, 1.0);`, id: shapeId,
    // Where a ray meets it, and a place on it when it glows (exact.js).
    hit: shapeHit, lamp: shapeLamp, medium: shapeMedium, lampable: (param) => !(+param('livekind') > 0) && !(param('shape') === 'sphere' && param('oval') === 'on') && lampable(String(param('shape'))) },
  uses: ['a solid ball in smoke', 'the glass that holds water'],
};

// An Extrude is put in space as a Shape 3D is, around the middle of the canvas its flat shape lies in. These numbers only
// exist once the graph speaks of one of them: until then the kernel is the plain one, straight behind the flat shape, and
// the solid has no space of its own (a Map on it lies in the world). A new Extrude starts with all of them, so the first drag builds nothing.
const STANDS = { tab: 'Place', wakes: true, late: true };
const MOVES = {
  x: { ...PLACE.x, ...STANDS, help: 'where the middle of the canvas of the flat shape goes, in % of the canvas width: 50 leaves it where it is' },
  y: { ...PLACE.y, ...STANDS, help: 'the same, in % of the canvas height: 50 leaves it where it is' },
};
const TURNS = {
  turn: { ...STANDS, v: 0, min: -180, max: 180, help: 'around the upright axis, in degrees. It turns around the middle of the canvas of the flat shape: keep a Text in the middle and move it with "x" and "y" here' },
  tilt: { ...STANDS, v: 0, min: -180, max: 180, help: 'forwards or backwards, in degrees' },
  roll: { ...STANDS, v: 0, min: -180, max: 180, help: 'in the plane of the canvas, in degrees' },
  scale: { ...STANDS, v: 1, min: 0.01, max: 20, soft: [0.1, 4], help: 'how large the whole solid is, with its thickness and its round edges: 2 is twice as large. Much larger than 1 shows the cells of a mask: set "grid" to fine then' },
};
const REST = Object.fromEntries(Object.entries({ ...MOVES, ...TURNS }).map(([k, p]) => [k, p.v]));
const STANDING = Object.keys(REST);
const stands = (c) => STANDING.some((k) => c.has(k));
const standing = (c) => turnedTo(c, (k) => (k === 'z' || c.has(k) ? c.u(k) : REST[k].toFixed(1)));

const extrude = {
  group: 'Volume', title: 'Extrude', gizmo: { kind: 'space' }, together: STANDING, also: ['SDF', 'Text 3D', 'Letters 3D', 'Thickness', 'Solid', 'Prism', 'Revolve', 'Lathe', 'Bottle', 'Vase', 'Typography extrude', 'Extrude text', '3D text'],
  help: 'Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume. Wire in the "distance" of a Shape, a Distance or a Mono to SDF. A Text or any other mask works too: its distance is then worked out for you (a Mono to SDF in between). ' +
    'So letters become solid letters. Move, turn and scale the solid in the tab Place, or select it and drag the arrows in the picture; the flat shape stays as it is.',
  in: [{ name: 'distance', type: 'mono', label: 'distance', help: 'the flat shape: how far each place is from its edge, in pixels, negative inside. A mask (a Text, a picture) is turned into a distance first' }],
  types: { out: 'volume' },
  fresh: { edge: 'smooth', ...REST, fieldat: 'each' },
  params: {
    depth: { v: 20, min: 0, max: 400, soft: [0, 100], help: 'how thick, in % of the canvas height' },
    as: { v: 'straight', choice: ['straight', 'around'], help: '"straight" gives the flat shape a thickness. "around" turns it around the upright line through the middle of its canvas, as on a lathe: the half of the shape to the right of that line is the profile, so half a bottle becomes a bottle and a dot beside the line a ring. "depth" and "round" do nothing then' },
    ...MOVES,
    z: { tab: 'Place', v: 0, min: -400, max: 400, soft: [-100, 100], help: 'where its middle lies, in % of the canvas height: above 0 is towards you' },
    ...TURNS,
    round: { v: 0, min: 0, max: 200, soft: [0, 30], px: true, help: 'rounds the edges between the front and the sides, in pixels' },
    grid: { tab: 'Advanced', v: 'half', choice: ['fine', 'full', 'half', 'quarter'], help: 'for a mask: the resolution its distance is worked out at; "fine" is twice as fine as the grid of the canvas' },
    edge: EDGE,
    colour: COLOUR,
    ...MATERIAL,
    glow: GLOW,
  },
  out: { out: () => '' },
  volume: { color: ownColour, look: ownLook, heat: glowRow((c) => extrude.volume.sdf(c)), sdf: (c) => (stands(c) ? `${standing(c)}  let size: f32 = max(${c.has('scale') ? c.u('scale') : '1.0'}, 0.0001);
  q = q / size;
${c.choice('as') === 'around' ? `  return vec4f(${c.wired('distance') ? `${c.in('distance', 'vec2f(length(q.xz), q.y) + U.grid * 0.5')}.x / U.cell` : NOTHING} * size);` : `  let r: f32 = max(${c.u('round')}, 0.0);
  let e: vec2f = vec2f(${c.wired('distance') ? `${c.in('distance', 'q.xy + U.grid * 0.5')}.x / U.cell` : NOTHING}, abs(q.z) - ${c.u('depth')} * 0.5 * ${UNIT}) + vec2f(r);
  return vec4f((length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - r) * size);`}` : c.choice('as') === 'around' ? `  return vec4f(${c.wired('distance') ? `${c.in('distance', `vec2f(U.grid.x * 0.5 + length(vec2f(p.x - U.grid.x * 0.5, p.z - ${c.u('z')} * ${UNIT})), p.y)`)}.x / U.cell` : NOTHING});` : `  let r: f32 = max(${c.u('round')}, 0.0);
  let e: vec2f = vec2f(${c.wired('distance') ? `${c.in('distance', 'p.xy')}.x / U.cell` : NOTHING}, abs(p.z - ${c.u('z')} * ${UNIT}) - ${c.u('depth')} * 0.5 * ${UNIT}) + vec2f(r);
  return vec4f(length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - r);`),
    // (not scaled, as the width of a Shape 3D does not scale its texture)
    own: (c) => (stands(c) ? `${standing(c)}  return vec4f(q, 1.0);` : '  return vec4f(0.0);'),
    id: shapeId,
    frame: (c) => extrude.volume.own(c) },
  uses: ['a headline with thickness', 'a logo that water runs over', 'a bottle or a vase from half its outline, turned around'],
};
// Before compiling: a mask into an Extrude gets a Mono to SDF in between.
export function resolveExtrudes(graph, types) {
  const nodes = graph?.nodes || {}, add = [];
  for (const w of graph?.wires || []) if (nodes[w.to[0]]?.type === 'extrude' && w.to[1] === 'distance' && !nodes[w.to[0]].bypass && types(graph).out(w.from[0], w.from[1]).label !== 'distance') add.push(w);
  if (!add.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: (graph.wires || []).filter((w) => !add.includes(w)) };
  for (const w of add) {
    const id = w.to[0] + '_sdf', { grid = 'half', edge = 'cells' } = nodes[w.to[0]].params || {};
    out.nodes[id] = { type: 'monosdf', x: nodes[w.to[0]].x, y: nodes[w.to[0]].y, params: { grid, edge } };
    out.wires.push({ from: w.from, to: [id, 'source'] }, { from: [id, 'out'], to: w.to });
  }
  return out;
}

// A Volume Combine takes up to twelve volumes. Before compiling, one with more than two becomes a chain of twos, each
// with the same mode and the sliders of the node itself ("like"): a and b, that with c, that with d. So a union, a
// rounded join and an intersection take them all, "subtract" takes all the others out of a, and every shape keeps its
// colour and its material. ("morph" is between a and b: the others are left out.)
//
// An input may also have an op and a blend of its own ("op c", "blend c": modelling, plan/modelling-step-1-28-dec-2026.md).
// Then its link of the chain gets that op as its mode, and its "smooth" is read from that input's blend ("alias": compile.js,
// u()), so the blend stays a plain slider that a hand on the canvas can move. "as mode" leaves the link as it was.
const MORE_VOLUMES = ['c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
export const PER_INPUT = ['b', ...MORE_VOLUMES];
export const OWN_OPS = ['union', 'subtract', 'intersect', 'push', 'avoid', 'emboss', 'groove'];
const opOf = (n, k) => { const v = n.params?.['op' + k]; return v && v !== 'as mode' && OWN_OPS.includes(v) && n.params?.mode !== 'morph' ? v : null; };
// The mode a link works with for an op of its own: a blend above 0 (or one that moves) rounds union, subtract and intersect.
// "shaping" (never saved: the studio puts it on the copy it draws while a Model is open in its workspace) keeps them
// rounded at 0 too, so a hand that takes a blend from 0 upwards changes a number and builds nothing.
const modeOf = (n, k, op) => {
  const b = n.params?.['blend' + k], soft = +(b ?? BLEND) > 0 || !!n.keys?.['blend' + k] || !!n.shaping;
  return soft ? ({ union: 'smooth', subtract: 'smooth subtract', intersect: 'smooth intersect' })[op] || op : op;
};
const BLEND = 20;
export function resolveCombines(graph) {
  const wiredTo = (id, k) => (graph.wires || []).some((w) => w.to[0] === id && w.to[1] === k);
  const nodes = graph?.nodes || {}, walls = (w) => nodes[w.from[0]]?.params?.holewall === 'on', ids = Object.keys(nodes).filter((id) => nodes[id].type === 'volumecombine' && (graph.wires || []).some((w) => w.to[0] === id && (MORE_VOLUMES.includes(w.to[1]) || (w.to[1] === 'b' && (opOf(nodes[id], 'b') || walls(w)) && wiredTo(id, 'a')))));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...graph.wires] };
  for (const id of ids) {
    const n = nodes[id], into = (k) => out.wires.find((w) => w.to[0] === id && w.to[1] === k)?.from;
    const named = ['a', 'b', ...MORE_VOLUMES].map((k) => [k, into(k)]).filter(([, from]) => from), list = named.map(([, from]) => from), driven = out.wires.filter((w) => w.to[0] === id && !['a', 'b', ...MORE_VOLUMES].includes(w.to[1]));
    out.wires = out.wires.filter((w) => !(w.to[0] === id && ['a', 'b', ...MORE_VOLUMES].includes(w.to[1])));
    if (n.bypass || (n.params?.mode === 'morph')) { list.slice(0, 2).forEach((from, i) => out.wires.push({ from, to: [id, 'ab'[i]] })); continue; }
    let last = list[0];
    list.slice(1).forEach((from, i, rest) => {
      const at = i === rest.length - 1 ? id : `${id}_j${i}`, k = named[i + 1][0], op = opOf(n, k);
      const own = op ? { params: { ...n.params, mode: modeOf(n, k, op), only: 'everywhere' }, alias: { smooth: 'blend' + k } } : { params: { ...n.params } };
      // (a cutter that colours the wall of its hole: "holewall" on its Shape 3D)
      if (walls({ from })) own.params.cutwall = 'on'; else delete own.params.cutwall;
      if (at !== id) { out.nodes[at] = { type: 'volumecombine', x: n.x || 0, y: n.y || 0, like: id, ...own }; for (const w of driven) out.wires.push({ from: w.from, to: [at, w.to[1]], ...(w.range ? { range: w.range } : null) }); }
      else if (op || own.params.cutwall) out.nodes[id] = { ...n, ...own };
      out.wires.push({ from: last, to: [at, 'a'] }, { from, to: [at, 'b'] });
      last = [at, 'out'];
    });
  }
  return out;
}

// Where a filter works: all of it inside the shape wired into "mask", and less and less over "feather" outside of it.
// Nothing of this is in the kernel while no mask is wired.
const MASK_IN = (what) => ({ name: 'mask', type: 'volume', help: `where it works: a second solid. Inside of it ${what} are whole, outside they fade over "feather", and far from it the shape is as it was. Without it they are everywhere` });
const FEATHER = { wired: 'mask', needs: 'mask', late: true, v: 40, min: 1, max: 1000, soft: [5, 200], px: true, help: 'for "mask": over how far outside the mask it fades, in pixels. Little of it is a steep rim, and costs more steps' };
const maskPart = (c, at) => { const v = c.vol('mask'); return `(1.0 - smoothstep(0.0, max(${c.u('feather')}, 0.5), ${evenly(c, `${v}(${at})`, 'mask')}))`; };
// (a smoothstep rises 1.5 times as fast as a straight line)
const maskSteep = (c, push) => (c.wired('mask') ? ` + 1.5 * ${push} / max(${c.u('feather')}, 0.5)` : '');
// The soft modes of a Volume Combine. hardMode: the plain mode that says which rows count where nothing is soft
// ("morph" counts as a union there: both are in it).
const hardMode = (m) => ({ 'smooth subtract': 'subtract', 'smooth intersect': 'intersect', morph: 'union' })[m] || m;
// The four ops of modelling (after SDF Modeler) shape the distance in their own way; for everything else (colour, material,
// space, density) they count as the plain mode they are nearest to: "push" and "groove" take away, "avoid" and "emboss" join.
const SHAPING = ['push', 'avoid', 'emboss', 'groove'];
const plainOf = (m) => ({ push: 'subtract', groove: 'subtract', avoid: 'union', emboss: 'union' })[m] || m;
const modeHere = (c) => plainOf(c.choice('mode'));
// Each is a distance a ray can walk ("push" is made smaller by as much as its rim can rise: half a step per step).
const shapingJoin = (c, mode, a, b) => {
  const k = `  let a: f32 = ${a};
  let b: f32 = ${b};
  let k: f32 = max(${c.u('smooth')}, 0.0001);
`;
  // b presses a dent into a, rounded over half the blend; what it presses away rises as a rim around the dent, as wide as the blend.
  if (mode === 'push') return `${k}  let h: f32 = clamp(b / k, 0.0, 2.0);
  let r: f32 = a - k * 0.25 * h * (2.0 - h);
  let s: f32 = k * 0.5;
  let t: f32 = clamp(0.5 - 0.5 * (-b - r) / s, 0.0, 1.0);
  return vec4f((mix(-b, r, t) + s * t * (1.0 - t)) / 1.5);`;
  // a makes way for b: around b it keeps a gap as wide as the blend.
  if (mode === 'avoid') return `${k}  return vec4f(min(b, max(a, k - b)));`;
  // where b lies on the surface of a, a rises out of it as far as the blend, in the outline of b.
  if (mode === 'emboss') return `${k}  return vec4f(min(a, max(b, a - k)));`;
  // b cuts a groove into the surface of a, as deep as the blend.
  return `${k}  return vec4f(max(a, min(-b, a + k)));`;
};
// How much of a is at a place, against b: for the colours and the materials.
// How far a morph is, at a place: "amount", and with a "mask" wired only inside that shape (a wipe through a word).
const morphAt = (c) => `clamp(${c.u('amount')}, 0.0, 1.0)${c.wired('mask') ? ` * ${maskPart(c, 'p')}` : ''}`;
const softShare = (c, mode) => {
  if (mode === 'morph') return `(1.0 - ${morphAt(c)})`;
  return `clamp(0.5 - 0.5 * (${c.vol('b')}(p).x - ${c.vol('a')}(p).x) / max(${c.u('smooth')}, 0.0001), 0.0, 1.0)`; // (smooth intersect: the one that is furthest counts)
};
// A mix of two distances never rises faster than they do, so each of these is a distance a ray can walk.
const softJoin = (c, mode, a, b) => {
  if (mode === 'morph' && c.wired('mask')) return `  let a: f32 = ${a};
  let b: f32 = ${b};
  // (along the rim of the mask the mix changes with the place, and rises faster by as much as the two differ there)
  return vec4f(mix(a, b, ${morphAt(c)}) / (1.0 + abs(a - b) * 1.5 / max(${c.u('feather')}, 0.5)));`;
  if (mode === 'morph') return `  return vec4f(mix(${a}, ${b}, clamp(${c.u('amount')}, 0.0, 1.0)));`;
  return `  let a: f32 = ${a};
  let b: f32 = ${mode === 'smooth subtract' ? `-(${b})` : b};
  let k: f32 = max(${c.u('smooth')}, 0.0001);
  let t: f32 = clamp(0.5 - 0.5 * (b - a) / k, 0.0, 1.0);
  return vec4f(mix(b, a, t) + k * t * (1.0 - t));`;
};

// A subtract that only cuts where the mask says ("only" of a Volume Combine). m is how much of b counts at a place, 0
// to 1. What is cut is b where m is above a half, and around b as far as m is above that, in steps of s: so the cut
// fades in with m and no wall stands where it begins, and where m is below a half nothing is cut at all. s is the
// shortest way over which m goes from 0 to 1, so m times s rises no faster than a distance: a ray takes steps one larger
// than for b, and outside a never smaller than a lets it (as Volume Damage did: the outline stays exact).
const limited = (c) => c.choice('only') !== 'everywhere' && c.wired('mask');
const cutShare = (c) => (c.choice('only') === 'inside the mask' ? `${maskPart(c, 'at')}` : `clamp(${c.vol('mask', 'density')}(at).x, 0.0, 1.0)`);
// (a smoothstep over "feather" goes from 0 to 1 over two thirds of it at its steepest)
const cutSpan = (c) => (c.choice('only') === 'inside the mask' ? `max(${c.u('feather')}, 0.5) / 1.5` : `max(${c.u('spread')} * ${UNIT}, 0.0001)`);
const cutDepth = (c) => c.fn('cutdepth', 'vec4f', () => `  let a: vec4f = ${c.vol('a')}(at);
  let da: f32 = ${evenly(c, 'a', 'a')};
  let la: f32 = ${c.leans('a') ? 'max(a.y, 1.0)' : '1.0'};
  let real: f32 = ${c.leans('a') ? 'select(a.x, a.z, a.y > 0.5)' : 'a.x'};
  let m: f32 = ${cutShare(c)};
  // (nothing is cut here: a as it is)
  if (m <= 0.5) { return vec4f(a.x, la, real, da); }
  let s: f32 = ${cutSpan(c)};
  let b: vec4f = ${c.vol('b')}(at);
  let cut: f32 = (0.5 - m) * s + max(${evenly(c, 'b', 'b')}, 0.0);
  let d: f32 = max(da, -cut);
  let lean: f32 = max(la, ${c.leans('b') ? 'max(b.y, 1.0)' : '1.0'} + 1.0);
  // Outside a a ray may always go as far as a lets it: a cut only takes away. (y then says what goes with that x.)
  if (da > 0.0 && a.x > d / lean) { return vec4f(a.x, d / a.x, select(real, d, d > da), d); }
  return vec4f(d / lean, lean, select(real, d, d > da), d);`, ', at: vec3f');
const cutWhere = (c) => `  return ${cutDepth(c)}(p.xy, p);`;
// The faces the cut made take the colour of b, where it has one (a Volume Noise with a "colour").
const cutColour = (c) => `  let cut: vec4f = ${cutDepth(c)}(p.xy, p);
  let a: vec4f = ${c.vol('a', 'color')}(p);
  let b: vec4f = ${c.vol('b', 'color')}(p);
  if (b.w <= 0.0) { return a; }
  return mix(a, b, clamp((cut.w - ${evenly(c, `${c.vol('a')}(p)`, 'a')}) / 0.1, 0.0, 1.0));`;
// An op and a blend per input ("Inputs"). Each shows when its input is wired; the blend is a number only while its op is not
// "as mode", so a graph without them keeps its kernels to the letter.
const NOT_MORPH = ['union', 'intersect', 'subtract', 'smooth', 'smooth subtract', 'smooth intersect', 'push', 'avoid', 'emboss', 'groove'];
const INPUT_OPS = Object.fromEntries(PER_INPUT.flatMap((k) => [
  ['op' + k, { tab: 'Inputs', label: `op ${k}`, needs: k, show: { mode: NOT_MORPH }, late: true, v: 'as mode', choice: ['as mode', ...OWN_OPS],
    help: `how "${k}" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in` }],
  ['blend' + k, { tab: 'Inputs', label: `blend ${k}`, needs: k, show: { ['op' + k]: OWN_OPS }, when: { ['op' + k]: OWN_OPS }, port: true, late: true, v: BLEND, min: 0, max: 400, soft: [0, 100], px: true,
    help: `for "op ${k}": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep` }],
]));
const volumeCombine = {
  group: 'Volume', title: 'Volume Combine', also: ['SDF', 'Union', 'Subtract', 'Intersect', 'Boolean', 'Smooth union', 'Merge', 'Carve', 'Cut out', 'Difference', 'Metaball'],
  help: 'Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the first without the second, or both with a rounded join. The density (smoke) follows, without the rounding. Each keeps its own colour, which flows over in a rounded join; the other rows come from "a".',
  in: [{ name: 'a', type: 'volume', help: 'the first volume' }, { name: 'b', type: 'volume', help: 'the second volume' },
    ...MORE_VOLUMES.map((name) => ({ name, type: 'volume', help: 'one more volume: it joins as "b" does, after the ones above it' })),
    { name: 'mask', type: 'volume', help: 'for "morph": where it is b already. Inside this shape the morph is as far as "amount" says, outside it fades back to a over "feather": move the mask through a word and it changes letter by letter. For "subtract" with "only": where b is cut out (a shape, or the density of a Volume Measure). Nothing wired: everywhere' }],
  grow: { names: ['a', 'b', ...MORE_VOLUMES], min: 2 },
  types: { out: 'volume' },
  params: {
    mode: { v: 'union', choice: ['union', 'intersect', 'subtract', 'smooth', 'smooth subtract', 'smooth intersect', 'morph', 'push', 'avoid', 'emboss', 'groove'], help: 'both shapes, only where they overlap, a without b, or both with a rounded join. "smooth subtract" and "smooth intersect" cut with a rounded edge. "morph" goes from a to b with "amount": one shape that becomes the other. ' +
      'Four ops of modelling, each with "smooth" as its size: "push" presses b into a as a dent with a rim of what it pushed away (b itself is not seen), "avoid" lets a make way around b with a gap, "emboss" raises the outline of b out of the surface of a, "groove" cuts it in. ' +
      'Every input from b on can also have an op and a blend of its own ("Inputs")' },
    amount: { when: { mode: ['morph'] }, port: true, late: true, v: 0.5, min: 0, max: 1, help: 'for "morph": 0 is a, 1 is b, in between a shape between the two. Colours and materials go along' },
    smooth: { show: { mode: ['smooth', 'smooth subtract', 'smooth intersect', 'push', 'avoid', 'emboss', 'groove'] }, v: 30, min: 0, max: 400, soft: [0, 100], px: true, help: 'for "smooth": how wide the rounded join is, in pixels. For "push" how wide the dent and its rim are, for "avoid" the gap, for "emboss" how high it rises and for "groove" how deep it cuts' },
    // (Edge Damage, 28 Dec 2026: a cut that only comes where a Volume Measure says, plan/heavy-nodes-as-recipes-28-dec-2026.md)
    only: { show: { mode: ['subtract'] }, when: { mode: ['subtract'] }, late: true, v: 'everywhere', choice: ['everywhere', 'inside the mask', 'by the density of the mask'], help: 'for "subtract": where b is cut out of a. "everywhere": as a plain subtract. "inside the mask": only inside the shape in "mask", fading out over "feather". "by the density of the mask": as deep as the density of "mask" says, 0 nothing and 1 all of b: a Volume Measure on "edges" in "mask" cuts b out of the edges only (Edge Damage)' },
    spread: { port: true, show: { mode: ['subtract'], only: ['by the density of the mask'] }, when: { mode: ['subtract'], only: ['by the density of the mask'] }, late: true, v: 1, min: 0.01, max: 100, soft: [0.05, 10], help: 'for "by the density of the mask": the shortest way, in % of the canvas height, over which that density can go from 0 to 1. A ray takes smaller steps by it: too much and the cut shows holes, too little and it costs more steps' },
    feather: FEATHER,
    cutwall: { hidden: true, late: true, v: 'off', choice: ['off', 'on'], help: 'for "subtract": the wall of the hole takes the colour of what cut it (set from "holewall" on that Shape 3D)' },
    ...INPUT_OPS,
  },
  out: { out: () => '' },
  volume: {
    through: 'a',
    // A plain union of shapes that say where a ray meets them says so too (exact.js).
    hit: joinHit, lamp: joinLamp, medium: joinMedium, exact: (param, on) => param('mode') === 'union' && on('a') !== false && on('b') !== false && (on('a') || on('b')) === true,
    sdf: (c) => {
      const a = `${c.vol('a')}(p).x`, b = `${c.vol('b')}(p).x`;
      if (c.wired('a') && c.wired('b') && SHAPING.includes(c.choice('mode'))) return shapingJoin(c, c.choice('mode'), a, b);
      const full = modeHere(c), mode = hardMode(full);
      if (c.wired('a') && c.wired('b') && full !== mode) return softJoin(c, full, a, b);
      if (c.wired('a') && c.wired('b') && c.choice('mode') === 'subtract' && limited(c)) return cutWhere(c);
      if (!c.wired('a') || !c.wired('b')) return `  return vec4f(${c.wired('b') && mode !== 'subtract' && mode !== 'intersect' ? b : mode === 'intersect' && !c.wired('b') ? NOTHING : a});`;
      if (mode === 'union' && (c.leans('a') || c.leans('b'))) return ['a', 'b'].map((k) => `  let ${k}: vec4f = ${c.vol(k)}(p)${c.leans(k) ? '' : ' * vec4f(1.0, 0.0, 0.0, 0.0)'};\n`).join('') + '  if (b.x < a.x) { return b; }\n  return a;';
      if (mode === 'intersect') return `  return vec4f(max(${a}, ${b}));`;
      if (mode === 'subtract') return `  return vec4f(max(${a}, -(${b})));`;
      if (mode === 'smooth') return `  let a: f32 = ${a};
  let b: f32 = ${b};
  let k: f32 = max(${c.u('smooth')}, 0.0001);
  let t: f32 = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return vec4f(mix(b, a, t) - k * t * (1.0 - t));`;
      return `  return vec4f(min(${a}, ${b}));`;
    },
    // The colour of the one whose surface this is; in a rounded join they flow into each other.
    color: (c) => {
      const shapes = unionLoop(c);
      if (shapes) return loopNear(c, shapes, 'color');
      if (c.wired('a') && c.wired('b') && c.choice('mode') === 'subtract' && limited(c)) return cutColour(c);
      const a = `${c.vol('a', 'color')}(p)`, b = `${c.vol('b', 'color')}(p)`, full = modeHere(c), mode = hardMode(full);
      // (the wall of the hole in the colour of what cut it: where the cutter is the nearer surface, as in its distance)
      if (c.wired('a') && c.wired('b') && mode === 'subtract' && c.choice('cutwall') === 'on') {
        const gap = `-${c.vol('b')}(p).x - ${c.vol('a')}(p).x`;
        if (full !== mode) return `  return mix(${a}, ${b}, clamp(0.5 + 0.5 * (${gap}) / max(${c.u('smooth')}, 0.0001), 0.0, 1.0));`;
        return `  if (${gap} >= 0.0) { return ${b}; }\n  return ${a};`;
      }
      if (!c.wired('b') || mode === 'subtract') return `  return ${a};`;
      if (!c.wired('a')) return `  return ${b};`;
      if (full !== mode) return `  return mix(${b}, ${a}, ${softShare(c, full)});`;
      const gap = `${c.vol('b')}(p).x - ${c.vol('a')}(p).x`;
      if (mode === 'smooth') return `  return mix(${b}, ${a}, clamp(0.5 + 0.5 * (${gap}) / max(${c.u('smooth')}, 0.0001), 0.0, 1.0));`;
      return `  if (${gap} ${mode === 'intersect' ? '<' : '>='} 0.0) { return ${a}; }\n  return ${b};`;
    },
    // How fast the one whose surface this is moves, when one of them moves by itself (a Pose, a Transform with keys:
    // c.moving); else as before, from "a". In a rounded join the two speeds flow into each other.
    velocity: (c) => {
      if (!c.wired('a') || !c.wired('b') || !(c.moving('a') || c.moving('b'))) return null;
      const a = `${c.vol('a', 'velocity')}(p)`, b = `${c.vol('b', 'velocity')}(p)`, full = modeHere(c), mode = hardMode(full);
      if (mode === 'subtract') return `  return ${a};`;
      if (full !== mode) return `  return mix(${b}, ${a}, ${softShare(c, full)});`;
      const gap = `${c.vol('b')}(p).x - ${c.vol('a')}(p).x`;
      if (mode === 'smooth') return `  return mix(${b}, ${a}, clamp(0.5 + 0.5 * (${gap}) / max(${c.u('smooth')}, 0.0001), 0.0, 1.0));`;
      return `  if (${gap} ${mode === 'intersect' ? '<' : '>='} 0.0) { return ${a}; }\n  return ${b};`;
    },
    // The material of the one whose surface this is; in a rounded join two materials flow into each other. A shape without
    // one (rough 0) takes the look of the Shade, which nobody knows here: so there the join has a seam.
    look: (c) => {
      const shapes = unionLoop(c);
      if (shapes) return loopNear(c, shapes, 'look');
      const a = `${c.vol('a', 'look')}(p)`, b = `${c.vol('b', 'look')}(p)`, full = modeHere(c), mode = hardMode(full);
      if (!c.wired('b') || mode === 'subtract') return `  return ${a};`;
      if (!c.wired('a')) return `  return ${b};`;
      if (full !== mode) return `  let a: vec4f = ${a};\n  let b: vec4f = ${b};\n  let t: f32 = ${softShare(c, full)};\n  if (a.y <= 0.0 || b.y <= 0.0) { if (t >= 0.5) { return a; } return b; }\n  return mix(b, a, t);`;
      const gap = `${c.vol('b')}(p).x - ${c.vol('a')}(p).x`;
      if (mode !== 'smooth') return `  if (${gap} ${mode === 'intersect' ? '<' : '>='} 0.0) { return ${a}; }\n  return ${b};`;
      return `  let a: vec4f = ${a};
  let b: vec4f = ${b};
  let t: f32 = clamp(0.5 + 0.5 * (${gap}) / max(${c.u('smooth')}, 0.0001), 0.0, 1.0);
  if (a.y <= 0.0 || b.y <= 0.0) { if (t >= 0.5) { return a; } return b; }
  return mix(b, a, t);`;
    },
    // The colour (k 0) and the material (k 1) in one function, as the two rows above give them: which of the two shapes
    // is there is asked once for both. On WebGL2 every place that asks it is both worlds written out again (rays.js, "worn").
    pair: (c) => {
      const full = modeHere(c), mode = hardMode(full);
      const shapes = unionLoop(c);
      if (shapes) return loopNear(c, shapes, 'pair');
      if (!c.wired('b') || mode === 'subtract') return `  return ${c.volPair('a')}(p, k);`;
      if (!c.wired('a')) return `  return ${c.volPair('b')}(p, k);`;
      const a = `${c.volPair('a')}(p, k)`, b = `${c.volPair('b')}(p, k)`, gap = `${c.vol('b')}(p).x - ${c.vol('a')}(p).x`;
      if (full === mode && mode !== 'smooth') return `  if (${gap} ${mode === 'intersect' ? '<' : '>='} 0.0) { return ${a}; }\n  return ${b};`;
      return `  let a: vec4f = ${a};
  let b: vec4f = ${b};
  let t: f32 = ${full !== mode ? softShare(c, full) : `clamp(0.5 + 0.5 * (${gap}) / max(${c.u('smooth')}, 0.0001), 0.0, 1.0)`};
  if (k == 1 && (a.y <= 0.0 || b.y <= 0.0)) { if (t >= 0.5) { return a; } return b; }
  return mix(b, a, t);`;
    },
    // The number of the one whose surface this is, chosen as its space is below.
    id: (c) => volumeCombine.volume.own(c, 'id'),
    // The space of the one whose surface this is. In a rounded join there is a seam where they meet: two places do not mix.
    own: (c, row = 'own') => {
      const a = `${c.vol('a', row)}(p)`, b = `${c.vol('b', row)}(p)`, full = modeHere(c), mode = hardMode(full);
      if (!c.wired('b') || mode === 'subtract') return `  return ${a};`;
      if (!c.wired('a')) return `  return ${b};`;
      if (full === 'morph') return `  if (${c.wired('mask') ? morphAt(c) : c.u('amount')} < 0.5) { return ${a}; }\n  return ${b};`;
      return `  if (${c.vol('b')}(p).x - ${c.vol('a')}(p).x ${mode === 'intersect' ? '<' : '>='} 0.0) { return ${a}; }\n  return ${b};`;
    },
    // In a rounded join: the space of the other one, with in w how much of its texture flows over (as its colour does).
    // Of a join further up the chain only the one that counts most is kept.
    ownb: (c) => {
      const full = modeHere(c), mode = hardMode(full), rows = (s) => [`${c.vol(s, 'own')}(p)`, `${c.vol(s, 'ownb')}(p)`];
      const [a, ab] = rows('a'), [b, bb] = rows('b');
      if (!c.wired('b') || mode === 'subtract') return `  return ${ab};`;
      if (!c.wired('a')) return `  return ${bb};`;
      if (full === 'morph') return `  if (${c.wired('mask') ? morphAt(c) : c.u('amount')} < 0.5) { return ${ab}; }\n  return ${bb};`;
      const gap = `${c.vol('b')}(p).x - ${c.vol('a')}(p).x`;
      if (mode !== 'smooth') return `  if (${gap} ${mode === 'intersect' ? '<' : '>='} 0.0) { return ${ab}; }\n  return ${bb};`;
      return `  let t: f32 = clamp(0.5 + 0.5 * (${gap}) / max(${c.u('smooth')}, 0.0001), 0.0, 1.0);
  if (t >= 0.5) {
    let other: vec4f = ${b};
    let inner: vec4f = ${ab};
    if (inner.w > (1.0 - t) * other.w) { return inner; }
    return vec4f(other.xyz, (1.0 - t) * other.w);
  }
  let other: vec4f = ${a};
  let inner: vec4f = ${bb};
  if (inner.w > t * other.w) { return inner; }
  return vec4f(other.xyz, t * other.w);`;
    },
    heat: (c) => (c.choice('mode') === 'morph' && c.wired('a') && c.wired('b') ? `  return mix(${c.vol('a', 'heat')}(p), ${c.vol('b', 'heat')}(p), ${morphAt(c)});` : modeHere(c) === 'union' || modeHere(c) === 'smooth' ? `  return max(${c.vol('a', 'heat')}(p), ${c.vol('b', 'heat')}(p));` : `  return ${c.vol('a', 'heat')}(p);`),
    density: (c) => {
      const a = `${c.vol('a', 'density')}(p).x`, b = `${c.vol('b', 'density')}(p).x`, full = modeHere(c), mode = hardMode(full);
      if (full === 'morph') return `  return vec4f(mix(${a}, ${b}, ${morphAt(c)}));`;
      return `  return vec4f(${mode === 'intersect' ? `min(${a}, ${b})` : mode === 'subtract' ? `${a} * clamp(1.0 - ${b}, 0.0, 1.0)` : `max(${a}, ${b})`});`;
    },
  },
  uses: ['two balls that melt together', 'a hole drilled through a block'],
};

// ------------------------------------------------------------------ a shape with dents
// The surface itself moves, in and out, by a noise in space: so the outline, the shadows and what is seen in a mirror go
// along. (Fine grain is a relief in the light, "reliefMap" of a Surface: that costs one look per pixel, this one per step of every ray.)
//
// Moved like this the distance is no true distance any more: where the noise rises steeply the surface is nearer than it
// says. So it is made smaller by as much as the noise can rise at most (the rule of the row "sdf": a true distance, or
// less), and a ray takes more steps. Further from the surface than the noise can reach nothing is worked out.
//
// A picture or a pattern can do the same ("height"). How steep that is nobody can say beforehand, so it is kept in a grid and
// made soft first: a height between 0 and 1 behind a blur never rises faster than one over how wide that blur is.
//
// The row "sdf" then says more than x: in y by how much the distance was made smaller, so that dents on top of dents can count
// with the real one, and in z about how far it really is, for how soft a shadow is. (0 in y: it was not made smaller.)
const STEEP = '7.1'; // how much spone (nodes.js) rises at most over one step of its lattice
// gnoise (nodes.js) as -1 to 1: a gyroid of p times pi, over 1.5. Each of its three slopes is a sum of two products of a sine
// and a cosine, at most sqrt(2) long, so it rises by pi * sqrt(6) / 1.5 at most: 5.13.
export const GYRO_STEEP = '5.2';
// Every next layer of a gyroid turned in space, so that their waves do not line up (a turn keeps distances as they are).
// Written as three dots, since the WebGL2 text has no matrices from WGSL.
export const GYRO_TURN = (q) => `vec3f(dot(vec3f(0.36, 0.48, -0.8), ${q}), dot(vec3f(-0.8, 0.6, 0.0), ${q}), dot(vec3f(0.48, 0.64, 0.6), ${q}))`;
const LAYERS = 3;
const NOISE = { free: 'height' }, HEIGHT = { needs: 'height', wired: 'height' };
const SOFTEN = { v: 8, min: 1, max: 300, soft: [1, 60], px: true, help: 'for "height": how soft its edges are, in pixels. A sharp step in a picture becomes a slope this wide. Little of it on a large "amount" is steep: that costs more steps' };
// What every dent begins with: the distance as it really is, and the end of it where no dent can reach.
const nearby = (c) => `  let base: vec4f = ${c.vol('volume')}(p);
${c.leans('volume') ? `  let lean: f32 = max(base.y, 1.0);
  let d: f32 = ${c.longer('volume') ? 'select(base.x * lean, base.w, base.w != 0.0)' : 'base.x * lean'};` : `  let lean: f32 = 1.0;
  let d: f32 = base.x;`}
  let push: f32 = abs(${c.u('amount')});
  if (abs(d) > 2.0 * push) { return vec4f((d - push * sign(d)) / lean, lean, ${c.leans('volume') ? 'select(d, base.z, base.y > 0.5)' : 'd'}, 0.0); }
`;
// The space the dents lie in: that of the shape, or the world.
const inOwn = (c) => c.choice('attach') === 'object' && c.single('volume');
// (behind a Volume Deform that space is stretched along, and the dents rise as much steeper)
const steeper = (c) => (inOwn(c) && c.warped('volume') ? ' * lean' : '');
const volumeDisplace = {
  group: 'Volume', title: 'Volume Displace', also: ['Displace', 'Displacement', 'Deform', 'Noise', 'Rock', 'Dents', 'Bump', 'Roughen', 'Melt', 'Wobble', 'Mountain', 'Height', 'Emboss', 'Engrave', 'Heightmap'],
  help: 'Pushes the surface of a solid in and out: with a noise in space a ball becomes a rock and letters start to wave, and with a picture or a pattern wired into "height" that comes out of the surface. The outline and the shadows change with it. Put it between a Shape 3D, an Extrude or a Volume Combine and a Volume Surface, and wire the same volume into "world" of a Shade for shadows and mirrors. ' +
    'For fine grain and scratches use "reliefMap" of a Surface: that is much cheaper. A Volume Surface behind it takes twice its "steps"; when you still see cracks along a rim, raise them. A Cache behind it makes it cheaper when it stands still or is seen through many rays.',
  in: [{ name: 'volume', type: 'volume', help: 'the solid that gets dents' },
    { name: 'height', type: 'mono', help: 'a picture or a pattern that pushes instead of the noise: black stays where it is, white goes out by "amount". It lies on the shape as a Map does. For both, put two of these nodes behind each other' },
    MASK_IN('the dents')],
  types: { out: 'volume' },
  params: {
    amount: { v: 30, min: -1000, max: 1000, soft: [-150, 150], px: true, help: 'how far the surface goes out and in at most, in pixels. With "height" it only goes out, and below 0 it only goes in. Much of it on a small "scale" is steep, and costs more steps' },
    scale: { ...NOISE, v: 30, min: 1, max: 400, soft: [5, 100], help: 'how large the dents are, in % of the canvas height' },
    noise: { ...NOISE, v: 'simplex', choice: ['simplex', 'gyroid'], help: '"simplex": round dents and bumps, a rock or a ball of clay. "gyroid": waves that run into each other, as the walls of a sponge or a coral' },
    layers: { ...NOISE, v: '1', choice: ['1', '2', '3'], help: 'how many noises on top of each other, each half as large and half as deep: more is rougher and costs more' },
    speed: { ...NOISE, wakes: true, late: true, v: 0, min: 0, max: 10, soft: [0, 3], help: 'how fast the dents change where they are: 0 stands still' },
    projection: { ...HEIGHT, v: 'triplanar', choice: ['triplanar', 'front', 'top', 'side'], help: 'from where the height is laid on it, as in a Map. "triplanar": from the front, the top and the side at once, each where the shape faces that way. "front", "top" and "side": straight through from one side, for a picture, a logo or letters; that is cheaper too' },
    size: { ...HEIGHT, v: 1, min: 0.01, max: 100, soft: [0.1, 4], help: 'how large the height is: at 1 as large as in the canvas, at 2 twice as large. It ends at the edge of the canvas, so make it large enough for the shape to fit in it' },
    soften: { ...HEIGHT, ...SOFTEN },
    attach: { tab: 'Place', v: 'object', choice: ['object', 'world'], help: '"object": the dents move and turn with a Shape 3D or an Extrude. "world": they stay where they are, and the shape goes through them. Behind a Volume Combine it is always the world: give each shape a Volume Displace of its own to let them go along' },
    seed: { ...NOISE, tab: 'Place', v: 0, min: 0, max: 1000, step: 1, help: 'another number is another shape' },
    feather: FEATHER,
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    sdf: (c) => {
      if (!c.wired('volume')) return `  return vec4f(${NOTHING});`;
      if (c.wired('height')) {
        const flat = c.choice('projection') !== 'triplanar', own = inOwn(c);
        // The text of a Map, with its middle in the middle of the shape.
        const lay = mapAt({ ...c, choice: (k) => (k === 'counts' ? 'middle' : k === 'as' ? 'texture' : k === 'repeat' ? 'off' : c.choice(k)), u: (k) => (k === 'size' ? c.u('size') : k === 'blend' ? '4.0' : '0.0') }, 'height');
        return `${nearby(c)}  var at: vec3f = p - vec3f(U.grid * 0.5, 0.0);
  var facing: vec3f = vec3f(0.0, 0.0, 1.0);
${flat ? '' : `  // Which way the shape faces here, looked at as wide as the dents are deep, so one side runs over into the next slowly enough.
  let wide: f32 = max(push, 1.0);
  let e: vec2f = vec2f(wide, -wide);
  facing = e.xyy * ${c.vol('volume')}(p + e.xyy).x + e.yyx * ${c.vol('volume')}(p + e.yyx).x + e.yxy * ${c.vol('volume')}(p + e.yxy).x + e.xxx * ${c.vol('volume')}(p + e.xxx).x;
  facing = facing / max(length(facing), 0.000001);
`}${own ? `  let own: vec4f = ${c.vol('volume', 'own')}(p);
  if (own.w > 0.5) {
${flat ? '' : `    facing = ${c.vol('volume', 'own')}(p + facing).xyz - own.xyz;
`}    at = own.xyz;
  }
` : ''}  let h: f32 = clamp(${lay}(p.xy, at, facing).x, 0.0, 1.0);
  let more: f32 = lean + push * min(0.95 / max(${c.u('soften')}, 0.0001), 1.5) / max(${c.u('size')}, 0.001)${steeper(c)}${flat ? '' : ' + 2.0 * push / wide'}${maskSteep(c, 'push')};
  let left: f32 = d - h * ${c.u('amount')}${c.wired('mask') ? ` * ${maskPart(c, 'p')}` : ''};
  return vec4f(left / more, more, left, 0.0);`;
      }
      const gyroid = c.choice('noise') === 'gyroid';
      if (gyroid) c.lib('gyroid'); else { c.lib('space'); c.lib('spaceone'); }
      const layers = Math.min(+c.choice('layers') || 1, LAYERS), moves = c.has('speed'), total = 2 - 2 ** (1 - layers);
      return `${nearby(c)}  let wide: f32 = max(${c.u('scale')}, 0.01) * ${UNIT};
  var q: vec3f = p - vec3f(U.grid * 0.5, 0.0);
${inOwn(c) ? `  let own: vec4f = ${c.vol('volume', 'own')}(p);
  if (own.w > 0.5) { q = own.xyz; }
` : ''}  q = q / wide + vec3f(300.0);
  var sum: f32 = 0.0;
  var w: f32 = ${(1 / total).toFixed(6)};
  // (a number of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loop out)
  let many: i32 = min(${layers}, i32(U.view.x) + ${layers});
  for (var k: i32 = 0; k < many; k++) {
${gyroid ? `    sum = sum + (gnoise(q + vec3f(f32(k) * 3.17 + ${c.u('seed')} * 0.731, 0.0, ${moves ? `U.time * ${c.u('speed')} * (1.0 + 0.5 * f32(k))` : '0.0'})) * 2.0 - 1.0) * w;
    q = ${GYRO_TURN('q')} * 2.0;` : `    sum = sum + spone(q, ${moves ? `U.time * ${c.u('speed')} * (1.0 + 0.5 * f32(k))` : '0.0'}, sph(u32(max(${c.u('seed')}, 0.0)) * 8u + u32(k)), ${moves}) * w;
    q = q * 2.0;`}
    w = w * 0.5;
  }
  let more: f32 = lean + ${gyroid ? GYRO_STEEP : STEEP} * ${(layers / total).toFixed(6)} * push / wide${steeper(c)}${maskSteep(c, 'push')};
  let left: f32 = d - sum * ${c.u('amount')}${c.wired('mask') ? ` * ${maskPart(c, 'p')}` : ''};
  return vec4f(left / more, more, left, 0.0);`;
    },
    density: (c) => plainRow('density', `${c.solid()}(p).x`),
  },
  uses: ['a ball that becomes a rock', 'solid letters that wave or melt'],
};
// ------------------------------------------------------------------ a shape with bites out of its edges
// The mean of the distance on six sides of a place is the distance itself along a flat side, and more than that near an edge
// (Surface Masks finds its edges the same way). So the solid is cut by "the mean is below a threshold": that takes nothing
// from a flat side, whatever the threshold is, and rounds an edge off the deeper the lower it is. A noise in space makes the
// threshold go up and down, and so one piece of an edge is whole and the next one is broken.
//
// A cut only takes away, so further off than it reaches the distance of the whole shape still holds, and nothing is worked out.
const BREAKS = 1.5; // how much of the threshold the noise is
const layersOf = (c) => { const n = Math.min(+c.choice('layers') || 1, LAYERS); return { n, total: 2 - 2 ** (1 - n) }; };
// The distance that goes with y of the row "sdf": what a cut or a dent may count on with.
function evenly(c, v, of = 'volume') { return !c.leans(of) ? `${v}.x` : c.longer(of) ? `select(${v}.x * max(${v}.y, 1.0), ${v}.w, ${v}.w != 0.0)` : `${v}.x * max(${v}.y, 1.0)`; }
// x: how far a place is from the cut (above 0: it is taken away), y: how fast that grows at most.
const bite = (c) => {
  c.lib('space'); c.lib('spaceone');
  const { n, total } = layersOf(c), own = inOwn(c), tap = c.fn('tap', 'f32', () => `  let v: vec4f = ${c.vol('volume')}(at);
  return ${evenly(c, 'v')};`, ', at: vec3f');
  return c.fn('bite', 'vec2f', () => `  let r: f32 = max(${c.u('reach')}, 0.05);
  // The six places around it, asked from one place in the text, in a loop with a count the compiler does not know: the
  // compiler under WebGL2 on Windows writes the source out for every place it is asked from (plan/shade-build-webgl2-26-dec-2026.md).
  // The sum is the same, in the same order.
  var mean: f32 = 0.0;
  let around: i32 = min(6, i32(U.view.x) + 6);
  for (var j: i32 = 0; j < around; j++) {
    var off: vec3f = vec3f(r, 0.0, 0.0);
    if (j / 2 == 1) { off = vec3f(0.0, r, 0.0); }
    if (j / 2 == 2) { off = vec3f(0.0, 0.0, r); }
    if (j % 2 == 1) { off = -off; }
    let near1: f32 = ${tap}(p, at + off);
    if (j == 0) { mean = near1; } else { mean = mean + near1; }
  }
  mean = mean / 6.0;
  let wide: f32 = max(${c.u('scale')}, 0.01) * ${UNIT};
  var q: vec3f = at - vec3f(U.grid * 0.5, 0.0);
${own ? `  let own: vec4f = ${c.vol('volume', 'own')}(at);
  if (own.w > 0.5) { q = own.xyz; }
` : ''}  q = q / wide + vec3f(300.0);
  var sum: f32 = 0.0;
  var w: f32 = ${(1 / total).toFixed(6)};
  // (a number of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loop out)
  let many: i32 = min(${n}, i32(U.view.x) + ${n});
  for (var k: i32 = 0; k < many; k++) {
    // (folded over at 0: scoops with a sharp crest between them, as stone breaks)
    sum = sum + (2.0 * abs(spone(q, 0.0, sph(u32(max(${c.u('seed')}, 0.0)) * 8u + u32(k)), false)) - 0.5) * w;
    q = q * 2.0;
    w = w * 0.5;
  }
  // 1 is an edge of a right angle; at "amount" 0 the highest noise leaves it whole. (never all the way to 0: there a flat side would go)
  let deep: f32 = min(3.25 * ${c.u('amount')}${c.wired('mask') ? ` * ${maskPart(c, 'at')}` : ''} - 2.25 + ${BREAKS.toFixed(1)} * sum, 0.95);
  return vec2f(mean - r / 3.0 * (1.0 - deep), lean + r / 3.0 * ${(2 * BREAKS).toFixed(1)} * ${STEEP} * ${(n / total).toFixed(6)} / wide${steeper(c)}${maskSteep(c, `r / 3.0 * 3.25 * ${c.u('amount')}`)});`, ', at: vec3f, lean: f32');
};
// Hidden since 28 Dec 2026: the recipe Edge Damage (edgedamage.js) is made of blocks and does the same. Older graphs keep
// this node, and it draws what it drew.
const volumeDamage = {
  hidden: true,
  group: 'Volume', title: 'Volume Damage', also: ['Edge Damage', 'Damage', 'Chip', 'Chipped', 'Broken Edges', 'Bites', 'Crumble', 'Erode', 'Wear', 'Bevel', 'Stone', 'Concrete'],
  help: 'Breaks pieces out of the edges of a solid: a block becomes an old stone, letters look hewn. Flat sides stay whole. The outline and the shadows change with it, and the broken faces can have a "colour" of their own. Put it between a Shape 3D, an Extrude or a Volume Combine and a Volume Surface, and wire the same volume into "world" of a Shade for shadows and mirrors. ' +
    'For paint that is worn off without a dent use Surface Masks: that is much cheaper. A Volume Displace in front of it gives the whole surface dents too.',
  in: [{ name: 'volume', type: 'volume', help: 'the solid whose edges break' }, MASK_IN('the bites')],
  types: { out: 'volume' },
  params: {
    amount: { v: 0.6, min: 0, max: 1, help: 'how much of the edges is broken: at 0 nothing, at 1 nearly all of it' },
    reach: { v: 40, min: 1, max: 1000, soft: [5, 150], px: true, help: 'how far from an edge a bite can reach at most, in pixels. Keep it below half of how thick the shape is' },
    scale: { v: 16, min: 1, max: 400, soft: [3, 60], help: 'how long the bites are, in % of the canvas height' },
    layers: { v: '3', choice: ['1', '2', '3'], help: 'how rough the broken faces are: more is rougher and costs more' },
    colour: COLOUR,
    attach: { tab: 'Place', v: 'object', choice: ['object', 'world'], help: '"object": the bites move and turn with a Shape 3D or an Extrude. "world": they stay where they are, and the shape goes through them. Behind a Volume Combine it is always the world: give each shape a Volume Damage of its own to let them go along' },
    seed: { tab: 'Place', v: 0, min: 0, max: 1000, step: 1, help: 'another number breaks other pieces' },
    feather: FEATHER,
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    sdf: (c) => (!c.wired('volume') ? `  return vec4f(${NOTHING});` : `  let base: vec4f = ${c.vol('volume')}(p);
  let lean: f32 = ${c.leans('volume') ? 'max(base.y, 1.0)' : '1.0'};
  let d: f32 = ${evenly(c, 'base')};
  let real: f32 = ${c.leans('volume') ? 'select(base.x, base.z, base.y > 0.5)' : 'base.x'};
  let r: f32 = max(${c.u('reach')}, 0.05) * lean;
  // Outside it is no nearer than the whole shape, and deep inside no bite comes.
  if (d > r) { return vec4f(base.x, lean, real, d); }
  if (d < -2.0 * r) { return vec4f((d + r) / lean, lean, d + r, d + r); }
  let cut: vec2f = ${bite(c)}(p.xy, p, lean);
  // (as far as the whole shape is always free too: beside a side a ray may not go slower for a cut that is not there)
  let far1: f32 = max(d / lean, cut.x / cut.y);
  if (cut.x <= d) { return vec4f(far1, cut.y, real, d); }
  return vec4f(far1, cut.y, cut.x, cut.x);`),
    color: (c) => (!c.wired('volume') ? '  return vec4f(0.0);' : !c.has('colour') ? `  return ${c.vol('volume', 'color')}(p);` : `  let v: vec4f = ${c.vol('volume')}(p);
  let cut: vec2f = ${bite(c)}(p.xy, p, ${c.leans('volume') ? 'max(v.y, 1.0)' : '1.0'});
  // (a face is broken where the cut is nearer than the old side)
  return mix(${c.vol('volume', 'color')}(p), vec4f(${c.u('colour')}, 1.0), clamp((cut.x - ${evenly(c, 'v')}) / 0.5, 0.0, 1.0));`),
    density: (c) => plainRow('density', `${c.solid()}(p).x`),
  },
};
// The height, kept and made soft. Never in a graph: it stands in front of a Volume Displace while building.
const heightKept = {
  hidden: true, group: 'Volume', title: 'Kept Height', help: 'The height of a Volume Displace, made soft.',
  in: [{ name: 'source', type: 'mono' }], types: { out: 'mono' },
  params: { soften: SOFTEN },
  hold: { prec: 'f32', scale: () => 1, steps: [
    { to: '', body: (c) => `  return vec4f(clamp(${c.in('source')}.x, 0.0, 1.0));` },
    { to: 'b', body: (c) => blurPass(c, c.grid, 'vec2f(1.0, 0.0)', 'soften') },
    { to: '', body: (c) => blurPass(c, c.gridB, 'vec2f(0.0, 1.0)', 'soften') },
  ] },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};
export function resolveHeights(graph) {
  const nodes = graph?.nodes || {}, list = (graph?.wires || []).filter((w) => w.to[1] === 'height' && nodes[w.to[0]]?.type === 'volumedisplace' && !nodes[w.to[0]].bypass);
  if (!list.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: graph.wires.filter((w) => !list.includes(w)) };
  for (const w of list) {
    const of = w.to[0], id = of + '_kept', { soften } = nodes[of].params || {};
    // (its twin: "soften" is one number for both)
    out.nodes[id] = { type: 'heightkept', twin: of, x: nodes[of].x, y: nodes[of].y, params: soften === undefined ? {} : { soften } };
    out.wires.push({ from: w.from, to: [id, 'source'] }, { from: [id, 'out'], to: w.to }, ...graph.wires.filter((x) => x.to[0] === of && x.to[1] === 'p:soften').map((x) => ({ from: x.from, to: [id, x.to[1]] })));
  }
  return out;
}

// ------------------------------------------------------------------ a cloud: density in a shape
const cloud = {
  group: 'Volume', title: 'Cloud', also: ['Smoke', 'Fog', 'Mist', 'Density', 'Volume noise', 'Steam', 'Pyro'],
  help: 'Fills a volume with smoke that stands still: thick inside, with a soft edge that a noise in space makes billow. Wire a Shape 3D, an Extrude or a Volume Combine into it, and a Volume Render behind it to light it. ' +
    'A Cache with "keep" on density in between makes it faster.',
  in: [{ name: 'volume', type: 'volume', help: 'the shape that is filled with smoke' }],
  types: { out: 'volume' },
  params: {
    amount: { v: 1, min: 0, max: 10, soft: [0, 3], help: 'how thick the smoke is inside' },
    soft: { v: 60, min: 1, max: 1000, soft: [5, 200], px: true, help: 'how far in from the edge the smoke reaches its full thickness, in pixels' },
    billow: { tab: 'Noise', v: 110, min: 0, max: 2000, soft: [0, 300], px: true, help: 'how far the noise pushes the edge in and out, in pixels' },
    scale: { tab: 'Noise', v: 22, min: 1, max: 400, soft: [5, 100], help: 'how large the largest billows are, in % of the canvas height' },
    layers: { tab: 'Noise', v: '4', choice: ['1', '2', '3', '4', '5', '6'], help: 'how many noises on top of each other, each half as large: more gives finer wisps and costs more' },
    seed: { tab: 'Noise', v: 0, min: 0, max: 1000, step: 1, help: 'another number is another cloud' },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    density: (c) => {
      if (!c.wired('volume')) return '  return vec4f(0.0);';
      c.lib('noises');
      return `  let d: f32 = ${c.vol('volume')}(p).x;
  let push: f32 = ${c.u('billow')};
  if (d > push) { return vec4f(0.0); }
  var q: vec3f = (p - vec3f(U.grid * 0.5, 0.0)) / max(${c.u('scale')} * ${UNIT}, 0.0001) + vec3f(500.0, 500.0, 500.0 + ${c.u('seed')} * 17.0);
  var sum: f32 = 0.0;
  var w: f32 = 0.5;
  let many: i32 = min(${+c.choice('layers')}, i32(U.view.x) + ${+c.choice('layers')});
  for (var k: i32 = 0; k < many; k++) {
    sum = sum + (pnoise(q) - 0.5) * w;
    q = q * 2.03 + vec3f(17.3, 9.1, 5.7);
    w = w * 0.5;
  }
  return vec4f(smoothstep(0.0, max(${c.u('soft')}, 0.0001), -(d + sum * 2.0 * push)) * ${c.u('amount')});`;
    },
  },
  uses: ['a sky with depth', 'mist around an object'],
};

const volumeSlice = {
  group: 'Volume', title: 'Volume Slice', also: ['Cut', 'Section', 'Cross section', 'Volume to field'],
  help: 'A flat cut through a volume, as a picture: "out" is 1 inside the volume, "distance" is how far every place of the cut is from the surface, in pixels, negative inside. Move "z" to walk through the volume.',
  in: [{ name: 'volume', type: 'volume', help: 'the volume to cut' }],
  types: { out: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' } },
  params: {
    z: { v: 0, min: -400, max: 400, soft: [-100, 100], help: 'where the cut lies, in % of the canvas height: 0 is the canvas itself, above 0 is towards you' },
    edge: { v: 1, min: 0.5, max: 200, help: 'softness of the edge of "out", in pixels' },
  },
  out: {
    out: (c) => `  return vec4f(1.0 - smoothstep(-0.5, 0.5, ${c.vol('volume')}(vec3f(p, ${c.u('z')} * ${UNIT})).x * U.cell / max(${c.u('edge')}, 0.5)));`,
    distance: (c) => `  return vec4f(${c.vol('volume')}(vec3f(p, ${c.u('z')} * ${UNIT})).x * U.cell);`,
  },
  uses: ['a scan that moves through a body', 'a flat mask from a solid, for points'],
};

const volumeCache = {
  group: 'Volume', title: 'Volume Cache', also: ['Bake', 'Voxels', 'Grid', 'Store', 'Atlas'],
  help: 'Keeps a volume in a box of cells, worked out once per picture, so what reads it often (a Volume Surface, many points that collide) does not work the whole chain out again and again. ' +
    'It is as sharp as its cells: a low "resolution" rounds corners off. Outside the box the volume is what the side of the box holds.',
  in: [{ name: 'volume', type: 'volume', help: 'the volume to keep' }],
  types: { out: 'volume' },
  params: { keep: { v: 'distance', choice: ['distance', 'density'], help: 'what is kept: the distance to the surface (for a Volume Surface, rays and points that collide), or the density (for a Volume Render). The other one is still worked out again and again' }, resolution: { ...RES, choice: [...RES.choice, '384'], live: '256', help: RES.help + '. Past 256 it is render only: the studio plays 256 on target Render, a render keeps it in full (it is kept again every step, so the proxy is the same picture, only coarser)' }, ...BOX },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')), dense = c0.choice('keep') === 'density'; return [{ to: '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }),
      body: (c) => `${cellPlace(c, a)}  return ${dense ? `vec4f(${c.vol('volume', 'density')}(at).x)` : `vec4f(clamp(${c.vol('volume')}(at).x, -60000.0, 60000.0))`};` }]; },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    sdf: (c) => (c.choice('keep') === 'density' ? `  return ${c.vol('volume')}(p);` : `${inBox(c)}  return vec4f(${c.grid}Vol(b).x + length(p - b));`),
    // (outside the box there is no smoke)
    density: (c) => (c.choice('keep') === 'density' ? `${inBox(c)}  if (distance(p, b) > 0.001) { return vec4f(0.0); }
  return ${c.grid}Vol(b);` : `  return ${c.vol('volume', 'density')}(p);`),
  },
};

const SLICES = { show: { as: ['shape', 'goop'] }, v: '8', choice: ['4', '8', '16', '32', '64'], help: 'how many layers of the box one point is drawn into. A point reaches as far in depth as these layers do: raise it when large points look cut off at the front and the back (it costs as much more)' };
// "as: goop": the balls melt into each other. Every point adds exp(-d / k) to the cells around it (d: the distance to its
// ball, k: "smooth"), and a last step turns the sum back into a distance, -k ln(sum): the smooth union of all balls
// (the exponential smooth minimum), which never grows faster than a true distance, so every ray can march it. A ball
// alone keeps its size. The sum is kept in 16 bits, so a point counts from exp(-GOOP_FAR) to exp(GOOP_DEEP): it reaches
// GOOP_FAR times "smooth" around its ball. Further out than that a ray still has to know how far it may walk, up to
// "band": the same sum with a wider k (band / GOOP_FAR) is never further than the real one, so it stands in there.
// With "color: points" a second pass adds the colour of every point times the same weight: the colours flow into each
// other as the balls do.
const GOOP_FAR = 6, GOOP_DEEP = 4, GOOP_NEAR = 3; // (GOOP_NEAR: within that many times "smooth" the sum is the distance itself)
const goopOf = (c) => c.choice('as') === 'goop';
const goopK = (c) => `  let k: f32 = max(${c.u('smooth')}, 0.05);
  let wide: f32 = max(${c.u('band')} / ${GOOP_FAR}.0, k);
`;
const pointsToVolume = {
  group: 'Volume', title: 'Points to Volume', also: ['Points to Density', 'Density', 'Dust', 'Fog', 'Smoke', 'Rasterize points', 'SDF', 'Voxels', 'Metaballs', 'Particles to volume', 'Surface', 'Splat', 'Goop', 'Blobs', 'Melt', 'Liquid', 'Clay', 'Smooth union'],
  help: 'Makes a volume out of points, kept in a box of cells. With "as: shape" every point is a ball of its own size and all together are one solid shape. With "as: goop" the balls melt into each other as soft clay, and the colours of the points flow along. With "as: density" it counts how many points are where: thick where many are close together, for a Volume Render, as dust or smoke (it also holds how fast they move there). It is worked out again every picture, so it follows points that move. ' +
    'Look at it with a Volume Surface and a Shade, or let other points collide with it. Points outside the box (the tab Box) are left out; a smaller box is sharper, and a point should be at least as large as a cell of the box.',
  in: [{ name: 'points', type: 'points', help: 'the points; z is their depth, so a Camera does not go in front of this node but into the Volume Surface behind it' }],
  types: { out: 'volume' },
  tinted: (n) => n.params?.as === 'goop' && (n.params?.tint ?? 'points') === 'points',
  params: {
    as: { v: 'shape', choice: ['shape', 'goop', 'density'], fixed: true, help: '"shape": a solid skin around the points, for a Volume Surface. "goop": the same, but the balls melt into each other. "density": dust, for a Volume Render' },
    amount: { when: { as: ['density'] }, port: true, v: 1, min: 0, max: 1000, soft: [0, 10], help: 'for "density": how much every point adds. At 1 it is as thick as full smoke where there is one point in every cube of 1% of the canvas height' },
    scale: { show: { as: ['shape', 'goop'] }, v: 1, min: 0, max: 20, help: 'makes every ball larger or smaller' },
    smooth: { when: { as: ['goop'] }, port: true, late: true, v: 8, min: 0.1, max: 200, soft: [1, 40], px: true, help: 'for "goop": how far the balls melt into each other, in pixels. Balls that lie closer together than this become one soft shape, and where many overlap the shape swells a little' },
    tint: { when: { as: ['goop'] }, label: 'color', v: 'points', choice: ['points', 'none'], help: 'for "goop": "points" gives the shape the colours of its points, flowing into each other where the balls melt. "none": it has no colour of its own, so a Surface or a Shade picks one' },
    ...MATERIAL,
    band: { show: { as: ['shape', 'goop'] }, v: 12, min: 1, max: 200, soft: [1, 50], px: true, help: 'how far around the balls the distance is known, in pixels. Further away it is this much: enough for a ray or a point that comes nearer' },
    resolution: RES, slices: SLICES, ...BOX,
  },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')), k = +c0.choice('slices'), goop = goopOf(c0);
      // One square per point and layer: the layers around the point, each cut to its own tile.
      const square = (c, band, col) => `  let q: Point = ${c.pts('points')}(i / ${k}u);
${boxOf(c)}  let reach: f32 = q.size * ${c.u('scale')} + ${band};
  let vz: f32 = (q.pos.z - lo.z) / size.z * ${a.n}.0;
  let layer: i32 = i32(floor(vz - ${k / 2}.0 + 0.5)) + i32(i % ${k}u);
  let dz: f32 = (f32(layer) + 0.5 - vz) * size.z / ${a.n}.0;
  let ok: bool = layer >= 0 && layer < ${a.n} && abs(dz) < reach && q.size > 0.0;
  let at: vec2f = clamp(q.pos.xy + corner * reach, lo.xy, lo.xy + size.xy);
  var s: Splat;
  s.pos = vec4f((vec2f(f32(layer % ${a.cols}), f32(layer / ${a.cols})) + (at - lo.xy) / size.xy) / vec2f(${a.cols}.0, ${Math.ceil(a.n / a.cols)}.0), select(0.0, 1.0, ok), 0.5);
  s.col = ${col};
  s.fw = 1.0 / max(reach, 0.0001);
  s.more = at - q.pos.xy;
  return s;`;
      if (goop) {
        const far = (c) => `max(${c.u('band')}, ${GOOP_FAR}.0 * max(${c.u('smooth')}, 0.05))`, tint = c0.choice('tint') === 'points';
        // (1 / fw: the radius of the ball and how far it reaches)
        const drawn = (to, frag) => ({ to, size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }), count: 'points', per: k, more: true, blend: () => 'add',
          splat: (c) => square(c, far(c), 'vec4f(clamp(q.col.rgb, vec3f(0.0), vec3f(4.0)), dz)'),
          // (a point is only drawn into "slices" layers: in the room between its ball and the last of them it counts
          // for less and less, all around, so its reach ends softly and not at a layer)
          frag: (c) => `${goopK(c)}${boxOf(c)}  let r: f32 = 1.0 / fw - ${far(c)};
  let d: f32 = sqrt(dot(more, more) + col.w * col.w) - r;
  let room: f32 = max(${(k - 1) / 2} * size.z / ${a.n}.0 - r, k);
  let fade: f32 = 1.0 - smoothstep(0.5, 1.0, d / room);
  let e: f32 = select(0.0, exp(clamp(-d / k, -${GOOP_FAR}.0, ${GOOP_DEEP}.0)), d < ${GOOP_FAR}.0 * k) * fade;
${frag}` });
        return [
          // The weight of this point in this cell, and the same with the wider k.
          drawn('g', `  return vec4f(e, select(0.0, exp(clamp(-d / wide, -${GOOP_FAR}.0, ${GOOP_DEEP}.0)), d < ${GOOP_FAR}.0 * wide) * fade, 0.0, 1.0);`),
          ...(tint ? [drawn('h', '  return vec4f(col.rgb * e, e);')] : []),
          { to: '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }),
            // The sum as a distance again, kept as "shape" keeps it (how far inside the band), and the colour of the mix.
            body: (c) => { c.read(c.grid + '_g'); if (tint) c.read(c.grid + '_h'); return `${goopK(c)}  let v: vec4f = min(${c.grid}_gRaw(c), vec4f(60000.0));
  var d: f32 = ${c.u('band')};
  if (v.y > 0.0) { d = max(-wide * log(v.y), min(${GOOP_NEAR}.0 * k, d)); }
  if (v.x > exp(-${GOOP_NEAR}.0)) { d = -k * log(v.x); }
  let far: f32 = clamp(${c.u('band')} - d, 0.0, 60000.0);
${tint ? `  let h: vec4f = ${c.grid}_hRaw(c);
  return vec4f(far, h.rgb / max(h.a, 0.000001));` : '  return vec4f(far);'}`; } }];
      }
      return [{ to: '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }),
      count: 'points', per: k, more: true, blend: () => 'max',
      // One square per point and layer: the layers around the point, each cut to its own tile.
      splat: (c) => `  let q: Point = ${c.pts('points')}(i / ${k}u);
${boxOf(c)}  let reach: f32 = q.size * ${c.u('scale')} + ${c.u('band')};
  let vz: f32 = (q.pos.z - lo.z) / size.z * ${a.n}.0;
  let layer: i32 = i32(floor(vz - ${k / 2}.0 + 0.5)) + i32(i % ${k}u);
  let dz: f32 = (f32(layer) + 0.5 - vz) * size.z / ${a.n}.0;
  let ok: bool = layer >= 0 && layer < ${a.n} && abs(dz) < reach && q.size > 0.0;
  let at: vec2f = clamp(q.pos.xy + corner * reach, lo.xy, lo.xy + size.xy);
  var s: Splat;
  s.pos = vec4f((vec2f(f32(layer % ${a.cols}), f32(layer / ${a.cols})) + (at - lo.xy) / size.xy) / vec2f(${a.cols}.0, ${Math.ceil(a.n / a.cols)}.0), select(0.0, 1.0, ok), 0.5);
  s.col = vec4f(reach, dz, 0.0, 1.0);
  s.fw = 1.0 / max(reach, 0.0001);
  s.more = at - q.pos.xy;
  return s;`,
      // How far inside the reach of the point this cell is; the largest of all points stays.
      frag: () => '  return vec4f(max(col.x - sqrt(dot(more, more) + col.y * col.y), 0.0));',
    }]; },
  },
  out: { out: () => '' },
  volume: {
    sdf: (c) => `${inBox(c)}  return vec4f(${c.u('band')} - ${c.grid}Vol(b).x + length(p - b));`,
    // (goop: the colours of the points, mixed by how near each one is)
    look: ownLook,
    color: (c) => (goopOf(c) && c.choice('tint') === 'points' ? `${inBox(c)}  return vec4f(${c.grid}Vol(b).yzw, 1.0);` : '  return vec4f(0.0);'),
  },
  uses: ['a swarm as one solid skin', 'dust that glows from within'],
};

// ------------------------------------------------------------------ Volume Surface
// One ray per cell. Kept as a Render Points keeps its surface: x and y of the normal, the depth in pixels, and 1 where there is something.
const rows = (c) => (c.wired('row0') ? VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('')
  : '  let row0: vec4f = vec4f(1.0, 0.0, 0.0, 0.0);\n  let row1: vec4f = vec4f(0.0, 1.0, 0.0, 0.0);\n  let row2: vec4f = vec4f(0.0, 0.0, 1.0, 0.0);\n');
// fine: for grid "picture", where an outline may not lie a third of a pixel too far out: a ray goes on until it is nearer.
// "dither": every ray takes steps a little shorter than its distance, by a part that differs from cell to cell, so where rays
// run out of steps (along a rim, through thin parts, far off) the rings and holes become a fine grain. On "settle" a picture
// that stands still is drawn again with other parts, and every cell keeps the nearest place any of its rays met: the grain
// closes and what is left is the surface as many more steps would show it (as on a Volume Render, the same probes say when
// nothing changed). While it plays, and in a Render, every picture stands on its own and is the same every time.
// probe: one of the rays that say whether anything changed; it starts the same way every time.
const SURFACE_SETTLES = 32;
// The part a ray is shifted by, per cell (without its closing bracket). "white": a hash, every cell on its own, so cells
// next to each other may get nearly the same part and the grain clumps. "blue": interleaved gradient noise, where
// neighbours always differ, so the grain is finer, a Glow or a Depth of Field takes it away sooner and settle is clean
// in fewer pictures.
const GRAIN = (c) => (c.choice('grain') === 'blue' ? 'fract(52.9829189 * fract(dot(floor(p), vec2f(0.06711056, 0.00583715)))' : 'fract(sin(dot(floor(p), vec2f(12.9898, 78.233))) * 43758.5453');
const GRAIN_PARAM = { tab: 'Quality', when: { dither: ['on', 'settle'] }, v: 'white', choice: ['white', 'blue'], help: 'the grain of "dither": "blue" spreads it evenly, so it is finer and settles in fewer pictures; "white" clumps a little, as older graphs have it' };
// "rays" on exact, and a volume of shapes that say where a ray meets them: then nothing is walked.
const exactly = (c) => c.choice('rays') === 'exact' && c.exact('volume');
const surfaceSettles = (c) => c.choice('dither') === 'settle';
// "stop" on skin: where a ray stops does not depend on the grid. On "near" it stops as soon as the value is below a
// margin, and that margin is another one on grid picture; a volume whose value is much smaller than the distance (a
// Volume Noise on carve: 40 to 130 times) then shows a fuller shape on one grid than on the other. On skin:
//   - below THIN, a hair that is the same on every grid, it has met the shape;
//   - nearer than half a cell of its grid, and the value fell as fast as the ray went (so it is a true distance): the
//     skin is that far ahead. One look there says whether it is; if not, the ray goes on;
//   - a step is never shorter than half a cell of its grid, so a ray does not creep where the value is small. A step
//     that lands inside finds the skin between it and the place before, by halving;
//   - out of steps: on in strides that grow by half, at most twenty, and the same halving. Never a hole from too few steps.
// So only the sharpness differs between grids: what is thinner than half a cell of a grid can be missed on it.
const skins = (c) => c.choice('stop') === 'skin';
const THIN = (t) => `0.00002 * (U.grid.y + ${t})`;
const skinWalk = (c, sdf, n, dither, picture) => `  let side: f32 = ${picture ? '(U.view.x / (U.render.x * U.cell))' : (+c.scale).toFixed(4)} / max(lens.y, 0.0001);
  var back: f32 = t;
  var last: f32 = 1.0;
  var gap0: f32 = 100000000.0;
  var gap: f32 = 0.0;
  for (var k: i32 = 0; k < many; k++) {
    gap = ${sdf}(o + d * t).x;
    if (gap < ${THIN('t')}) { hit = 1.0; break; }
    let foot: f32 = 0.5 * side * mix(1.0, t / max(lens.x, 1.0), lens.z);
    if (gap < foot && gap0 - gap > 0.5 * last) {
      let on: f32 = ${sdf}(o + d * (t + gap)).x;
      if (on < 0.25 * gap) { back = t; t = t + gap; gap = on; hit = 1.0; break; }
    }
    back = t;
    gap0 = gap;
    last = max(gap${dither ? ' * (0.7 + 0.3 * fract(shift + f32(k) * 0.618034))' : ''}, foot);
    t = t + last;
    if (t > far) { break; }
  }
  if (hit < 0.5 && t <= far) {
    var stride: f32 = max(last, 0.5)${dither ? ' * (0.75 + 0.5 * fract(shift))' : ''};
    let more: i32 = min(20, i32(U.view.x) + 20);
    for (var k: i32 = 0; k < more; k++) {
      stride = stride * 1.5;
      t = back + stride;
      if (t > far) { break; }
      gap = ${sdf}(o + d * t).x;
      if (gap < ${THIN('t')}) { hit = 1.0; break; }
      back = t;
    }
  }
  if (hit > 0.5 && gap < ${THIN('t')}) {
    let halves: i32 = min(6, i32(U.view.x) + 6);
    for (var k: i32 = 0; k < halves; k++) {
      let mid: f32 = 0.5 * (back + t);
      if (${sdf}(o + d * mid).x < ${THIN('mid')}) { t = mid; } else { back = mid; }
    }
    t = back;
  }
`;
// (picture: the rays of grid "picture", a function that is called for a pixel; when it settles it is told how many
// pictures stood still in "seen", and the step that calls it keeps the nearest place: see settled.)
const march = (c, picture = false, probe = false) => {
  // (dents make the distance smaller than it is, so "near enough" would be cells away: there a ray goes on for longer, and gets twice the steps)
  const dented = c.dented('volume'), fine = picture || dented, sdf = c.vol('volume'), n = +c.choice('steps') * (dented ? 2 : 1);
  const worked = exactly(c), scans = !worked && c.choice('rays') === 'scan', dither = !probe && !worked && c.choice('dither') !== 'off', settles = !probe && !worked && surfaceSettles(c), settle = settles && !picture;
  if (settle) { c.read(c.grid + '_n'); c.read(c.grid); }
  const seen = settle ? `  let seen: f32 = ${c.grid}_nRaw(vec2i(0, 0)).z;
  let before: vec4f = ${c.grid}Raw(c);
` : '';
  return `  let lens: vec4f = ${LENS(c)};
${rows(c)}  // The ray in front of the camera: from the eye through this place of the canvas, or straight ahead without a vanishing point.
  let sp: vec2f = (p - U.grid * 0.5) / max(lens.y, 0.0001);
  var ov: vec3f = vec3f(sp, lens.x);
  var dv: vec3f = vec3f(0.0, 0.0, -1.0);
  if (lens.z > 0.5) { ov = vec3f(0.0, 0.0, lens.x); dv = normalize(vec3f(sp, -lens.x)); }
  // The same ray in the space of the volume.
  let o: vec3f = row0.xyz * (ov.x - row0.w) + row1.xyz * (ov.y - row1.w) + row2.xyz * (ov.z - row2.w) + vec3f(U.grid * 0.5, 0.0);
  let d: vec3f = row0.xyz * dv.x + row1.xyz * dv.y + row2.xyz * dv.z;
  let far: f32 = 2.0 * lens.x + 4.0 * (U.grid.x + U.grid.y);
  // (a number of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loop out)
  let many: i32 = min(${n}, i32(U.view.x) + ${n});
  var t: f32 = 0.02 * lens.x * lens.z;
${worked ? `  // Shapes that say where a ray meets them (exact.js): asked once, nothing is walked.
  let met: vec4f = ${c.volRay('volume', 'hit')}(o + d * t, d);
  if (met.x < 0.0 || t + met.x > far) { return vec4f(0.0, 0.0, ${NOTHING}, 0.0); }
  t = t + met.x;
  let n: vec3f = met.yzw * select(1.0, -1.0, dot(met.yzw, d) > 0.0);
  return vec4f(dot(row0.xyz, n), dot(row1.xyz, n), (lens.x - (ov.z + dv.z * t)) * U.cell, 1.0);` : `  var hit: f32 = 0.0;
${scans ? `${settle ? seen : ''}  // "scan": the value is only trusted for its sign. Steps of a set length, short near the eye and long far off, every
  // ray started at another part of a step; where one lands inside, the skin is found between it and the one before by halving.
  // (The way of the "depth scan" shader of jt, MIT.)
  let reach: f32 = max(${c.u('scanDepth')}, 1.0) * ${UNIT};
  let first: f32 = max(t, lens.x - reach);
  let span: f32 = max(lens.x + reach - first, 1.0);
  let shift: f32 = ${probe ? '0.5' : `${GRAIN(c)}${settles ? ' + seen * 0.61803399' : ''})`};
  var back: f32 = first;
  t = first;
  for (var k: i32 = 0; k < many; k++) {
    let s: f32 = (f32(k) + shift) / f32(many);
    t = first + span * s * (0.3 + 0.7 * s);
    if (${sdf}(o + d * t).x < 0.0) { hit = 1.0; break; }
    back = t;
  }
  if (hit < 0.5) { ${settle ? 'if (seen > 0.5) { return before; } ' : ''}return vec4f(0.0, 0.0, ${NOTHING}, 0.0); }
  let halves: i32 = min(8, i32(U.view.x) + 8);
  for (var k: i32 = 0; k < halves; k++) {
    let mid: f32 = 0.5 * (back + t);
    if (${sdf}(o + d * mid).x < 0.0) { t = mid; } else { back = mid; }
  }
  t = back;
` : `${dither ? `${seen}  let shift: f32 = ${GRAIN(c)}${settles ? ' + seen * 0.61803399' : ''});
` : ''}${skins(c) ? skinWalk(c, sdf, n, dither, picture) : `  for (var k: i32 = 0; k < many; k++) {
    let gap: f32 = ${sdf}(o + d * t).x;
    if (gap < ${fine ? '0.005 + 0.00005 * t' : '0.03 + 0.0005 * t'}) { hit = 1.0; break; }
    t = t + gap${dither ? ' * (0.7 + 0.3 * fract(shift + f32(k) * 0.618034))' : ''};
    if (t > far) { break; }
  }
${fine ? `  // Out of steps along a rim: near enough is a hit too.
  if (hit < 0.5 && t <= far && ${sdf}(o + d * t).x < 0.03 + 0.0005 * t) { hit = 1.0; }
` : ''}`}  if (hit < 0.5) { ${settle ? 'if (seen > 0.5) { return before; } ' : ''}return vec4f(0.0, 0.0, ${NOTHING}, 0.0); }
  // A distance that is not exact (letters from a grid, a rounded join) lets a ray step a little into the shape: back to its skin.
  for (var k: i32 = 0; k < 3; k++) { t = t + ${sdf}(o + d * t).x; }
`}  let at: vec3f = o + d * t;
${c.choice('normals') === 'soft' ? `  // (a volume kept in cells has a fold at every cell: read wider than a cell, the folds are gone)
  let wide: f32 = max(${c.u('soften')}, 0.35);
  let e: vec2f = vec2f(wide, -wide);` : '  let e: vec2f = vec2f(0.35, -0.35);'}
  var n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(at + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(at + vec3f(e.y, e.y, e.x)).x
    + vec3f(e.y, e.x, e.y) * ${sdf}(at + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(at + vec3f(e.x, e.x, e.x)).x;
  n = n / max(length(n), 0.000001);
${settle ? `  let fresh: vec4f = vec4f(dot(row0.xyz, n), dot(row1.xyz, n), (lens.x - (ov.z + dv.z * t)) * U.cell, 1.0);
  // Still: the nearest place any of the rays of this cell met.
  if (seen > 0.5 && before.w > 0.5 && before.z < fresh.z) { return before; }
  return fresh;` : '  return vec4f(dot(row0.xyz, n), dot(row1.xyz, n), (lens.x - (ov.z + dv.z * t)) * U.cell, 1.0);'}`}`;
};
const surfaceProbe = (c) => { const g = c.grid + '_k'; c.read(g); const fn = c.fn('probeMarch', 'vec4f', () => march(c, false, true));
  return `  if (c.y > 0) { return ${g}Raw(vec2i(c.x, 0)); }
  return ${fn}((vec2f(f32(c.x % ${PROBES}), f32(c.x / ${PROBES})) + 0.5) / ${PROBES}.0 * U.grid);`; };
const surfaceCount = (c) => countBody(c).replace(`${SETTLES}.0`, `${SURFACE_SETTLES}.0`);
// On grid "picture" the rays go through the pixels of the image, and then two along each side of a pixel where the shape
// ends, where one part of it stands in front of another and on a sharp fold. Everywhere else the four pixels around a
// place lie in one plane, and what is between them is known without a ray.
// The output "glow": light gathered along the ray. Every step adds more the nearer the ray passes a shape, so a shape has
// a halo that is brightest along its outline and where shapes stand close together, in the colour of the shape it passes.
// It is a walk of its own of 72 steps at most (half the distance at a time, never shorter than an eighth of the width), and only made when the output is wired.
const glowAlong = (c) => { const sdf = c.vol('volume'), tint = c.tinted('volume');
  return `  let lens: vec4f = ${LENS(c)};
${rows(c)}  let sp: vec2f = (p - U.grid * 0.5) / max(lens.y, 0.0001);
  var ov: vec3f = vec3f(sp, lens.x);
  var dv: vec3f = vec3f(0.0, 0.0, -1.0);
  if (lens.z > 0.5) { ov = vec3f(0.0, 0.0, lens.x); dv = normalize(vec3f(sp, -lens.x)); }
  let o: vec3f = row0.xyz * (ov.x - row0.w) + row1.xyz * (ov.y - row1.w) + row2.xyz * (ov.z - row2.w) + vec3f(U.grid * 0.5, 0.0);
  let d: vec3f = row0.xyz * dv.x + row1.xyz * dv.y + row2.xyz * dv.z;
  let far: f32 = 2.0 * lens.x + 4.0 * (U.grid.x + U.grid.y);
  let wide: f32 = max(${c.u('glowWidth')}, 0.5);
  let many: i32 = min(72, i32(U.view.x) + 72);
  var t: f32 = 0.02 * lens.x * lens.z;
  var sum: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < many; k++) {
    let at: vec3f = o + d * t;
    let gap: f32 = ${sdf}(at).x;
    if (gap < 0.03 + 0.0005 * t) { break; }
    let far1: f32 = max(0.5 * gap, 0.12 * wide);
    let near: f32 = gap / wide;
    sum = sum + ${tint ? `${c.vol('volume', 'color')}(at).rgb` : 'vec3f(1.0)'} * (far1 / wide / (1.0 + near * near * near * near));
    t = t + far1;
    if (t > far) { break; }
  }
  let light: vec3f = sum * (0.12 * ${c.u('glowAmount')});
  return vec4f(light, clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0));`; };
const asPicture = (c) => c.choice('grid') === 'picture';
// On grid "picture" a surface settles too: the rays are told how many pictures stood still, and a pixel keeps the nearest
// place any of its rays met (w: whether there is one).
const pictureSettles = (c) => asPicture(c) && surfaceSettles(c) && !exactly(c);
const ray = (c) => c.fn('ray', 'vec4f', () => march(c, true), pictureSettles(c) ? ', seen: f32' : '');
const rayAt = (c) => (pictureSettles(c) ? `${ray(c)}(p, seen)` : `${ray(c)}(p)`);
const settled = (c, own) => { if (!pictureSettles(c)) return `  return ${ray(c)}(p);`;
  c.read(c.grid + '_n'); c.read(own);
  return `  let seen: f32 = ${c.grid}_nRaw(vec2i(0, 0)).z;
  let fresh: vec4f = ${ray(c)}(p, seen);
  if (seen > 0.5) {
    let before: vec4f = ${own}Raw(c);
    if (before.w > 0.5 && (fresh.w < 0.5 || before.z < fresh.z)) { return before; }
  }
  return fresh;`; };
// On the Web target the first rays go through one pixel of every two by two (halfRays): where the four around a place
// lie in one plane that is enough, and everywhere else, along every outline and fold, the rays of the finer step come
// as they always do. A part thinner than two pixels between those first rays may be missed.
const halfRays = (c) => c.level === 'low';
const between = (c) => {
  const a = c.grid + '_a', across = halfRays(c) ? '(U.render * 0.5)' : 'U.render'; c.read(a);
  return `  let q: vec2f = p * U.cell / U.view * ${across} - 0.5;
  let o: vec2f = floor(q);
  let t: vec2f = fract(q);
  let last: vec2i = vec2i(${halfRays(c) ? 'ceil(U.render * 0.5)' : 'U.render'}) - vec2i(1);
  let s0: vec4f = ${a}Raw(clamp(vec2i(o), vec2i(0), last));
  let s1: vec4f = ${a}Raw(clamp(vec2i(o) + vec2i(1, 0), vec2i(0), last));
  let s2: vec4f = ${a}Raw(clamp(vec2i(o) + vec2i(0, 1), vec2i(0), last));
  let s3: vec4f = ${a}Raw(clamp(vec2i(o) + vec2i(1, 1), vec2i(0), last));
  let all: f32 = s0.w + s1.w + s2.w + s3.w;
  if (all < 0.5) { return s0; }
  let lens: vec4f = ${LENS(c)};
  let n: vec3f = vec3f(s0.xy, sqrt(max(1.0 - dot(s0.xy, s0.xy), 0.0)));
  let step2: vec2f = U.view / ${across} / U.cell; // from pixel to pixel, in cells
  let at: vec3f = ${place(c)}(p, s0.z / U.cell);
  let wide: f32 = length(${place(c)}(p + step2, s0.z / U.cell).xy - at.xy);
  var flat2: bool = all > 3.5;
  for (var k: i32 = 1; k < 4; k++) {
    var s: vec4f = s1;
    if (k == 2) { s = s2; }
    if (k == 3) { s = s3; }
    let there: vec3f = ${place(c)}(p + step2 * vec2f(f32(k & 1), f32(k >> 1u)), s.z / U.cell);
    let m: vec3f = vec3f(s.xy, sqrt(max(1.0 - dot(s.xy, s.xy), 0.0)));
    if (dot(n, m) < 0.98 || abs(dot(n, there - at)) > 0.2 * wide) { flat2 = false; }
  }
${pictureSettles(c) ? `  if (flat2) { return mix(mix(s0, s1, t.x), mix(s2, s3, t.x), t.y); }
${settled(c, c.grid)}` : `  if (!flat2) { return ${ray(c)}(p); }
  return mix(mix(s0, s1, t.x), mix(s2, s3, t.x), t.y);`}`;
};
// For a Shade with "edges" on smooth (surfacerig.js wires the part "edge" in): how near a ray passed a thing before it
// met what it shows, in cells of this picture, and how far away that was, in pixels. A ray only says what is at one place
// of a cell; this says how much of the cell the thing it just missed covers, so an outline has no steps, however few rays.
// Only where a cell beside this one shows something nearer, and that is no slope. Anywhere else: 8, nothing near.
const passed = (c) => {
  const g = c.grid, sdf = c.vol('volume'), n = +c.choice('steps') * (c.dented('volume') ? 2 : 1); c.read(g);
  return `  let last: vec2i = ${lastOf(c)} - vec2i(1);
  let own: vec4f = ${g}Raw(clamp(c, vec2i(0), last));
  let lens: vec4f = ${LENS(c)};
  let mine: f32 = select(${NOTHING}, own.z, own.w > 0.5) / U.cell;
  // a cell of this picture, in cells of the canvas: at the canvas, and where the surface lies
  let side: f32 = U.view.x / (U.render.x * ${FINER} * U.cell) / max(lens.y, 0.0001);
  let room: f32 = side * mix(1.0, clamp(mine, 0.01 * lens.x, 10.0 * lens.x) / lens.x, lens.z);
  var edge: bool = false;
  for (var k: i32 = 0; k < 4; k++) {
    var off: vec2i = vec2i(1, 0);
    if (k == 1) { off = vec2i(0, 1); }
    if (k == 2) { off = vec2i(1, 1); }
    if (k == 3) { off = vec2i(1, -1); }
    let a: vec4f = ${g}Raw(clamp(c + off, vec2i(0), last));
    let b: vec4f = ${g}Raw(clamp(c - off, vec2i(0), last));
    let da: f32 = mine - select(${NOTHING}, a.z, a.w > 0.5) / U.cell;
    let db: f32 = select(${NOTHING}, b.z, b.w > 0.5) / U.cell - mine;
    if (da > 3.0 * abs(db) + room || -db > 3.0 * abs(da) + room) { edge = true; }
  }
  if (!edge) { return vec4f(8.0, 0.0, 0.0, 0.0); }
${rows(c)}  let sp: vec2f = (p - U.grid * 0.5) / max(lens.y, 0.0001);
  var ov: vec3f = vec3f(sp, lens.x);
  var dv: vec3f = vec3f(0.0, 0.0, -1.0);
  if (lens.z > 0.5) { ov = vec3f(0.0, 0.0, lens.x); dv = normalize(vec3f(sp, -lens.x)); }
  let o: vec3f = row0.xyz * (ov.x - row0.w) + row1.xyz * (ov.y - row1.w) + row2.xyz * (ov.z - row2.w) + vec3f(U.grid * 0.5, 0.0);
  let d: vec3f = row0.xyz * dv.x + row1.xyz * dv.y + row2.xyz * dv.z;
  let far: f32 = 2.0 * lens.x + 4.0 * (U.grid.x + U.grid.y);
  let many: i32 = min(${n}, i32(U.view.x) + ${n});
  var t: f32 = 0.02 * lens.x * lens.z;
  var g0: f32 = 100000000.0;
  var g1: f32 = 100000000.0;
  var t1: f32 = t;
  var least: f32 = 8.0;
  var met: f32 = 0.0;
  for (var k: i32 = 0; k < many; k++) {
    let gap: f32 = ${sdf}(o + d * t).x;
    if (gap < 0.005 + 0.00005 * t) { break; }
    // (the stop before this one was nearer than the ones around it: there the ray passed something)
    if (g1 < g0 && g1 <= gap) {
      let r: f32 = g1 / (side * mix(1.0, -dv.z * t1 / lens.x, lens.z));
      if (r < least) { least = r; met = t1; }
    }
    g0 = g1;
    g1 = gap;
    t1 = t;
    t = t + gap;
    if (t > far) { break; }
  }
  return vec4f(least, (lens.x - (ov.z + dv.z * met)) * U.cell, 0.0, 1.0);`;
};
// The place in front of the camera that is seen at p and lies "far" away, in cells.
const place = (c) => c.fn('place', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(far, 0.01 * lens.x), lens.z), 0.0001), lens.x - far);`, ', far: f32');
// Kernel text: the place p in texels of the kept surface, the last of those, and the surface between them.
const texelOf = (c) => (asPicture(c) ? `p * U.cell / U.view * U.render * ${FINER}` : `p / ${c.scale}`);
const lastOf = (c) => (asPicture(c) ? `vec2i(U.render * ${FINER})` : `vec2i(ceil(U.grid / ${c.scale}))`);
const keptAt = (c) => (asPicture(c) ? c.fn('keptAt', 'vec4f', () => `  let last: vec2i = ${lastOf(c)} - vec2i(1);
  let q: vec2f = ${texelOf(c)} - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(${c.grid}Raw(clamp(o, vec2i(0), last)), ${c.grid}Raw(clamp(o + vec2i(1, 0), vec2i(0), last)), t.x);
  let b: vec4f = mix(${c.grid}Raw(clamp(o + vec2i(0, 1), vec2i(0), last)), ${c.grid}Raw(clamp(o + vec2i(1, 1), vec2i(0), last)), t.x);
  return mix(a, b, t.y);`) : `${c.grid}At`);
const volumeSurface = {
  fresh: { grid: 'picture', grain: 'blue', rays: 'exact', stop: 'skin' }, // (with "edges" on smooth in a new Shade: no steps along the outline)
  group: 'Volume', title: 'Volume Surface', also: ['Raymarch', 'Sphere trace', 'Render volume', 'SDF render', '3D', 'Ray'],
  help: 'Shows the surface of a volume: one ray per cell walks to it. "out" is a plain grey look at it; Wire "surface" into a Shade to light it, with the colours of the shapes. "depth", "normal" and "mask" are its parts, and what a Depth Composite needs to put it between points. ' +
    'Wire a Camera in to look from another side; a Shade behind it uses the same camera.',
  in: [{ name: 'volume', type: 'volume', help: 'the volume to look at' },
    { name: 'camera', type: 'camera', help: 'a Camera (or a Camera Blend) to look through; without one you look straight from the front' }],
  types: { out: 'color', glow: { type: 'color', label: 'glow' }, depth: { type: 'mono', label: 'depth' }, normal: { type: 'color', label: 'normal' }, mask: { type: 'mono', label: 'mask' }, surface: 'surface', color: 'color', layer: { type: 'mono', label: 'mask' } },
  params: {
    steps: { v: '64', choice: ['32', '64', '128', '256'], help: 'how many steps a ray may take. Too few leaves holes along the rim of a shape and behind thin parts' },
    grid: { v: 'full', choice: ['picture', 'fine', 'full', 'half'], help: 'how fine the surface is worked out; "picture" goes with the pixels of the picture and looks closer along every edge, for a Shade with "edges" on smooth; "fine" is twice as fine as the grid of the canvas (four times the work)' },
    normals: { v: 'sharp', choice: ['sharp', 'soft'], help: 'how the surface finds which way it faces. "sharp" looks right at the place: best for shapes that are exact. "soft" looks a little around it: for a volume kept in cells (a Points to Volume, a Volume Cache), which otherwise shows its cells in the light' },
    rays: { tab: 'Quality', v: 'walk', choice: ['walk', 'exact', 'scan'], help: '"scan" is for a volume whose value is no true distance (a steep Volume Noise, a Volume Code, a fold): the ray does not trust how far the value says it may go, it takes "steps" steps of a set length over "scan depth", short near the eye and long far off, each ray starting at another part of a step, and where it lands inside it finds the skin between two steps. No rings or holes from steps that were too long, a part thinner than a step can be missed and shows as grain: more "steps", or "dither" on settle. For the rest: how a ray finds the surface. "walk" takes steps as long as the distance to the nearest shape, up to "steps" of them. "exact" works out in one go where the ray meets a sphere, box, rounded box, capsule, cylinder or cone, and walks only the one shape it is near for the others: sharp at any distance, never a hole along a rim, and faster the more shapes there are. It works for Shape 3D nodes joined by a Volume Combine on union; any other volume is walked as before' },
    scanDepth: { tab: 'Quality', label: 'scan depth', when: { rays: ['scan'] }, late: true, v: 120, min: 5, max: 2000, soft: [20, 400], help: 'for "scan": how far in front of and behind the middle of the scene the rays look, in % of the canvas height. As small as holds the shape: the steps are spread over it' },
    glowWidth: { tab: 'Glow', label: 'glow width', late: true, outs: ['glow'], v: 12, min: 0.5, max: 400, soft: [2, 80], px: true, help: 'for the output "glow": how far from a shape its glow reaches, in pixels' },
    glowAmount: { tab: 'Glow', label: 'glow amount', late: true, outs: ['glow'], v: 1, min: 0, max: 20, soft: [0, 4], help: 'for the output "glow": how bright it is' },
    dither: { tab: 'Quality', v: 'off', choice: ['off', 'on', 'settle'], help: '"on": every ray takes its steps a little shorter, by another part in every cell, so the rings and holes that too few steps leave (along a rim, in a shape with dents, far away) become a fine grain. "settle" does the same, and a picture that stands still (the timeline is paused) loses that grain within a second: it is drawn again, and every place keeps the nearest surface that was met. While it plays, and in a Render, it is as "on". With grid "picture" that is the sharpest picture there is: fine along every edge, and without grain when it stands still' },
    grain: GRAIN_PARAM,
    stop: { tab: 'Quality', late: true, v: 'near', choice: ['near', 'skin'], help: 'where a ray that walks stops. "near": as soon as it is near enough, and how near differs per grid, so a volume whose value is much smaller than the true distance (a Volume Noise on carve, a Volume Displace) is fuller on grid full than on grid picture, and a ray that runs out of "steps" leaves a hole; older graphs have it. "skin": it goes on to the skin itself, in steps that are never shorter than half a cell, and on in longer strides when the steps run out: the same shape on every grid and at every size of the canvas, only sharper or softer, and no holes from too few steps. A new Volume Surface has it on skin' },
    soften: { when: { normals: ['soft'] }, late: true, v: 6, min: 0.5, max: 60, soft: [1, 20], px: true, help: 'for "soft": how far around the place it looks, in pixels: about the size of a cell of the kept volume. More is smoother and rounds small detail off' },
  },
  refines: (params) => (params.dither === 'settle' ? SURFACE_SETTLES : 0), // pictures a paused graph draws again (compile.js)
  hold: {
    prec: 'f32',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c0) => (asPicture(c0) ? [...(pictureSettles(c0) ? [{ to: 'k', prec: 'f32', size: [PROBES * PROBES, 2], body: surfaceProbe }, { to: 'n', prec: 'f32', size: [1, 1], body: surfaceCount }] : []),
      { to: 'a', full: 'one', ...(halfRays(c0) ? { half: true } : null), body: (c) => settled(c, c.grid + '_a') }, { to: '', full: 'one', twice: true, body: between },
      ...(c0.asked('edge') ? [{ to: 'e', full: 'one', twice: true, body: passed }] : [])]
      : [...(surfaceSettles(c0) ? [{ to: 'k', prec: 'f32', size: [PROBES * PROBES, 2], body: surfaceProbe }, { to: 'n', prec: 'f32', size: [1, 1], body: surfaceCount }] : []), { to: '', body: (c) => march(c) }]),
  },
  out: {
    out: (c) => `  let s: vec4f = ${keptAt(c)}(p);
  let m: vec2f = s.xy / max(s.w, 0.0001);
  let n: vec3f = vec3f(m, sqrt(max(1.0 - dot(m, m), 0.0)));
  return vec4f(vec3f(0.1 + 0.9 * max(dot(n, vec3f(-0.4575, -0.5490, 0.7000)), 0.0)) * s.w, s.w);`,
    // Halfway between two depths there is nothing: of the four cells around a place the nearest one that holds something counts.
    depth: (c) => `  let last: vec2i = ${lastOf(c)} - vec2i(1);
  let q: vec2f = ${texelOf(c)} - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  var best: f32 = -1.0;
  var d: f32 = ${NOTHING};
  for (var k: i32 = 0; k < 4; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let s: vec4f = ${c.grid}Raw(clamp(o + a, vec2i(0), last));
    let w: f32 = mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y));
    if (s.w > 0.5 && w > best) { best = w; d = s.z; }
  }
  return vec4f(d);`,
    normal: (c) => `  let s: vec4f = ${keptAt(c)}(p);
  let m: vec2f = s.xy / max(s.w, 0.0001);
  return vec4f(s.xy, sqrt(max(1.0 - dot(m, m), 0.0)) * s.w, s.w);`,
    mask: (c) => `  return vec4f(${keptAt(c)}(p).w);`,
    glow: (c) => `  return ${c.fn('glowAlong', 'vec4f', () => glowAlong(c))}(p);`,
    surface: () => '  return vec4f(0.0);', // all of it on one wire: see surfacerig.js
    // The colour of the shape that is seen here, light grey where it has none.
    color: (c) => (c.tinted('volume') ? `  let lens: vec4f = ${LENS(c)};
${rows(c)}  let away: f32 = ${c.fn('seen', 'f32', () => volumeSurface.out.depth(c).replace('return vec4f(d);', 'return d / U.cell;'))}(p);
  let cover: f32 = ${keptAt(c)}(p).w;
  if (cover <= 0.0 || away * U.cell >= ${NOTHING}) { return vec4f(0.8, 0.8, 0.8, 1.0) * cover; }
  let ov: vec3f = vec3f((p - U.grid * 0.5) / max(lens.y, 0.0001) * mix(1.0, away / lens.x, lens.z), lens.x - away);
  let at: vec3f = row0.xyz * (ov.x - row0.w) + row1.xyz * (ov.y - row1.w) + row2.xyz * (ov.z - row2.w) + vec3f(U.grid * 0.5, 0.0);
  let own: vec4f = ${c.vol('volume', 'color')}(at);
  return vec4f(mix(vec3f(0.8), own.rgb, own.w), 1.0) * cover;` : `  return vec4f(0.8, 0.8, 0.8, 1.0) * ${keptAt(c)}(p).w;`),
    // The layer of the surface nodes (surfacespace.js) at the place that is seen.
    layer: (c) => `${hitAt(c)}  return vec4f(clamp(${c.vol('volume', 'layer')}(at).x, 0.0, 1.0) * ${keptAt(c)}(p).w);`,
  },
  // For a Map (surfacerig.js wires them in): at the place that is seen, where that is in the space of its shape, and which
  // way the surface faces in that space. w 0: no surface there, or a shape without a space of its own.
  parts: {
    own: (c) => `${hitAt(c)}  return ${c.vol('volume', 'own')}(at);`,
    ownnormal: (c) => turned(c, 'own'),
    // For Surface Masks: the place in the world that is seen (w 1: there is one), and which way the surface faces there.
    hit: (c) => `${hitAt(c)}  return vec4f(at, 1.0);`,
    facing: (c) => `${hitAt(c)}  let s: vec4f = ${keptAt(c)}(p);
  let m: vec2f = s.xy / max(s.w, 0.0001);
  let nv: vec3f = vec3f(m, sqrt(max(1.0 - dot(m, m), 0.0)));
  return vec4f(normalize(row0.xyz * nv.x + row1.xyz * nv.y + row2.xyz * nv.z), 1.0);`,
    // The same for the other shape of a rounded join, with in w how much of it is seen here (Volume Combine, "ownb").
    ownb: (c) => `${hitAt(c)}  return ${c.vol('volume', 'ownb')}(at);`,
    // The material of the shape that is seen (the row "look"): y 0 where it has none.
    vlook: (c) => `${hitAt(c)}  return ${c.vol('volume', 'look')}(at);`,
    // (the light the shape gives of itself at the place that is seen, for the Work Light of the workspace: worklight.js)
    vheat: (c) => `${hitAt(c)}  return ${c.vol('volume', 'heat')}(at);`,
    // What a ray passed on its way (see "passed"): x how near, in cells of this picture, y how far away that was, in pixels.
    edge: (c) => { if (!asPicture(c)) return '  return vec4f(8.0, 0.0, 0.0, 0.0);'; const e = c.grid + '_e'; c.read(e); return `  return ${e}Raw(clamp(vec2i(floor(${texelOf(c)})), vec2i(0), ${lastOf(c)} - vec2i(1)));`; },
    ownbnormal: (c) => turned(c, 'ownb'),
  },
  uses: ['solid letters under a lamp', 'a melted sculpture'],
};
// The normal of the surface turned into the space of the shape that row (own or ownb) speaks of: how that space turns
// here, from a step of one cell each way. A space only turns, so a step is one cell long there too; a longer one goes
// over a seam into another space, and then the step the other way counts.
const turned = (c, row) => {
  const own = c.vol('volume', row), axis = (k) => `vec3f(${['1.0, 0.0, 0.0', '0.0, 1.0, 0.0', '0.0, 0.0, 1.0'][k]})`;
  return `${hitAt(c)}  let o: vec4f = ${own}(at);
  if (o.w <= 0.0) { return vec4f(0.0); }
  let s: vec4f = ${keptAt(c)}(p);
  let m: vec2f = s.xy / max(s.w, 0.0001);
  let nv: vec3f = vec3f(m, sqrt(max(1.0 - dot(m, m), 0.0)));
  let n: vec3f = row0.xyz * nv.x + row1.xyz * nv.y + row2.xyz * nv.z;
${['x', 'y', 'z'].map((a, k) => `  var j${a}: vec3f = ${own}(at + ${axis(k)}).xyz - o.xyz;
  if (abs(length(j${a}) - 1.0) > 0.01) { j${a} = o.xyz - ${own}(at - ${axis(k)}).xyz; }
`).join('')}  let t: vec3f = jx * n.x + jy * n.y + jz * n.z;
  if (dot(t, t) < 0.000001) { return vec4f(0.0); }
  return vec4f(normalize(t), 1.0);`;
};
// Kernel text: "at", the place in space (from the top left of the canvas) that is seen at p, with the rows of the camera.
// Where nothing is seen it returns 0.
const hitAt = (c) => `  let lens: vec4f = ${LENS(c)};
${rows(c)}  let away: f32 = ${c.fn('seen', 'f32', () => volumeSurface.out.depth(c).replace('return vec4f(d);', 'return d / U.cell;'))}(p);
  if (${keptAt(c)}(p).w <= 0.0 || away * U.cell >= ${NOTHING}) { return vec4f(0.0); }
  let ov: vec3f = vec3f((p - U.grid * 0.5) / max(lens.y, 0.0001) * mix(1.0, away / lens.x, lens.z), lens.x - away);
  let at: vec3f = row0.xyz * (ov.x - row0.w) + row1.xyz * (ov.y - row1.w) + row2.xyz * (ov.z - row2.w) + vec3f(U.grid * 0.5, 0.0);
`;

// ------------------------------------------------------------------ Volume Render
// Smoke has no surface: light is gathered and lost all along a ray (Beer's law). First the light: for every cell of a
// coarse box how much of each lamp still gets there through the smoke, four lamps to an atlas. Then one ray per cell of
// the picture through the box, in even steps, that asks the density and that box. Nothing is left to chance.
const LAMPS = 4; // lamps in one atlas: one per channel
const VIEWED = (c) => `${rows(c)}`;
// How fast light is lost: at a density of 1 and "density" 1 a tenth of the height of the canvas lets 1/e through.
const LOSS = (c) => `max(${c.u('density')}, 0.0) / (0.1 * U.grid.y)`;
// The lamps at a place q in space (from the middle of the canvas): la, lb, lc and the way there with how much arrives, l.
const lampLines = (c, list, first) => list.map(([a, b, cc], i) => { const k = first + i; return `  let la${k}: vec4f = ${a};
  let lb${k}: vec4f = ${b};
  let lc${k}: vec4f = ${cc};
${c.wired('lamp0a') ? `  let l${k}: vec4f = lampAt(vec4f(la${k}.xy - U.grid * 0.5, la${k}.zw), lb${k}, lc${k}, q);
` : `  var l${k}: vec4f = lampAt(la${k}, lb${k}, lc${k}, q);
  l${k} = vec4f(row0.xyz * l${k}.x + row1.xyz * l${k}.y + row2.xyz * l${k}.z, l${k}.w); // the light of the node itself stays with the viewer
`}`; }).join('');
// Things in the smoke: how much of a lamp gets past the volume in "world", from a cell of the light box. The same walk as
// the shadow of a Shade (rays.js). A cell just inside a thing does not count the thing itself on the side of the lamp, or
// the smoke against its lit side would be dark.
const solid = (c) => c.fn('solid', 'f32', () => `  if (lc.y < 0.5) { return 1.0; }
  var far: f32 = 2.0 * (U.grid.x + U.grid.y);
  if (la.w < 0.5) { far = distance(vec3f(la.xy, la.z), at); }
  let wide: f32 = 0.02 + 0.5 * max(lc.x, 0.0);
  let many: i32 = max(i32(U.shadow), 16);
  let first: f32 = ${c.vol('world')}(at).x;
${LAMP_WALK.vars}  t = select(1.0, -2.0 * first + 1.0, first < 0.0);
  for (var k: i32 = 0; k < many; k++) {
    if (t >= far || open <= -1.0) { break; }
    let walking: bool = looks == 0;
    let gap: f32 = ${c.vol('world')}(at + way * t).x;
${LAMP_WALK.stop('clamp(abs(gap), 0.5, 0.1 * far)')}  }
  open = max(open, -1.0);
  return 0.25 * (1.0 + open) * (1.0 + open) * (2.0 - open);`, ', at: vec3f, way: vec3f, la: vec4f, lc: vec4f');
const lightBody = (c, lampsOf, n, first) => {
  const a = atlasOf(n), list = lampsOf(c, '0.3').slice(first, first + LAMPS), rho = c.vol('volume', 'density');
  c.lib('lights');
  return `${cellPlace(c, a)}  let q: vec3f = at - vec3f(U.grid * 0.5, 0.0);
${rows(c)}${lampLines(c, list, first)}  let loss: f32 = ${LOSS(c)} * max(${c.u('shadow')}, 0.0);
  let many: i32 = max(i32(U.shadow) / 2, 8);
  var left: vec4f = vec4f(1.0);
${list.map((_, i) => { const k = first + i; return `  {
    let way: vec3f = l${k}.xyz + vec3f(0.00000137);
    let ends: vec3f = max((lo - at) / way, (lo + size - at) / way);
    var far: f32 = min(ends.x, min(ends.y, ends.z));
    if (la${k}.w < 0.5) { far = min(far, distance(vec3f(la${k}.xy - U.grid * 0.5, la${k}.z), q)); }
    let stride: f32 = far / f32(many);
    var sum: f32 = 0.0;
    for (var j: i32 = 0; j < many; j++) { sum = sum + max(${rho}(at + way * (stride * (f32(j) + 0.5))).x, 0.0); }
    left.${'xyzw'[i]} = exp(-sum * stride * loss)${c.wired('world') ? ` * ${solid(c)}(p, at, way, la${k}, lc${k})` : ''};
  }
`; }).join('')}  return left;`;
};
// The light of what glows, in the smoke around it: a coarse box (grid "e") in which every cell gives its own glow and
// passes on the mean of its six neighbours, less what the smoke in it takes. A round carries the light one cell on, so
// after GLOW_ROUNDS rounds a flame lights the smoke within a few cells of it, and more faintly further off. Outside
// the box it is dark. first: the first pass, which has nothing to pass on yet.
const GLOW_CELLS = 32, GLOW_ROUNDS = 32;
const glowing = (c) => c.choice('show') === 'lit' && c.keeps('volume', 'heat');
const glowBody = (c, first) => { const a = atlasOf(GLOW_CELLS), g = c.grid + '_e'; if (!first) c.read(g); return `${cellPlace(c, a)}  if (layer >= ${a.n}) { return vec4f(0.0); }
  let q: vec3i = vec3i(c - tile * ${a.n}, layer);
  let wide: f32 = size.y / ${a.n}.0;
  let heat: f32 = max(${c.vol('volume', 'heat')}(at).x, 0.0);
  var own: vec3f = vec3f(0.0);
  if (heat > 0.001) { own = pow(max(${lightOf(c, c.u('glowColour'))}, vec3f(0.0001)), vec3f(1.0 / heat)) * (${c.u('glow')} * heat * wide / (0.1 * U.grid.y)); }
${first ? '  return vec4f(own, 1.0);' : `  var sum: vec3f = vec3f(0.0);
${AXES.map(([x, e]) => `  if (q.${x} > 0) { sum = sum + ${cellAt(g, `q - ${e}`)}.rgb; }
  if (q.${x} < ${a.n - 1}) { sum = sum + ${cellAt(g, `q + ${e}`)}.rgb; }
`).join('')}  let lets: f32 = exp(-max(${c.vol('volume', 'density')}(at).x, 0.0) * ${LOSS(c)} * wide * 0.5);
  return vec4f(own + sum * (lets * 0.98 / 6.0), 1.0);`}`; };
// Light that bounces on from puff to puff: a coarse box (grid "m") in which every cell holds the lamp light that the
// smoke in it scatters, and passes on the mean of its six neighbours. What a cell passes on depends on its smoke: thick
// smoke hands on as much as "scatter" says (a bright cloud nearly all, soot nearly nothing), thin air lets most of it
// go, since light there leaves and does not come back. After SPREAD_ROUNDS rounds the lit side of a cloud lights the
// smoke behind it and its own shadow side. Worked out from nothing in every picture.
const SPREAD_CELLS = 32, SPREAD_ROUNDS = 64;
const spreads = (c) => c.choice('show') === 'lit' && c.choice('bounces') === 'spread';
// "octaves": light that scattered once, twice, three and four times, each time as if the smoke were half as thick to it,
// worth "scatter" / 2 as much again, and sent on less to one side. Deep in a cloud the light that bounced a few times is
// what is left, so thick smoke stays bright inside and its edge against the lamp glows (Wrenninge, "Oz: the great and
// volumetric", 2013). No box of its own: the shadow towards each lamp is already there.
const OCTAVES = 4;
const octaves = (c) => c.choice('show') === 'lit' && c.choice('bounces') === 'octaves';
const octaveLines = (k, sun) => `    var ms${k}: f32 = 0.0;
    var tr${k}: f32 = max(${sun}, 0.0);
    var go${k}: f32 = g;
    var by${k}: f32 = 1.0;
    let cs${k}: f32 = dot(l${k}.xyz, d);
    for (var o: i32 = 0; o < ${OCTAVES}; o++) {
      ms${k} = ms${k} + by${k} * tr${k} * (1.0 - go${k} * go${k}) / pow(max(1.0 + go${k} * go${k} - 2.0 * go${k} * cs${k}, 0.0001), 1.5);
      tr${k} = sqrt(tr${k});
      go${k} = go${k} * 0.5;
      by${k} = by${k} * 0.5 * bounce;
    }
`;
const spreadBody = (c, lampsOf, first) => { const a = atlasOf(SPREAD_CELLS), g = c.grid + '_m', { first: lamps, list } = litLamps(c, lampsOf(c, '0.3')); c.lib('lights'); if (!first) c.read(g);
  for (let k = 0; k < list.length; k += LAMPS) c.read(`${c.grid}_l${k / LAMPS}`);
  return `${cellPlace(c, a)}  if (layer >= ${a.n}) { return vec4f(0.0); }
  let cq: vec3i = vec3i(c - tile * ${a.n}, layer);
  let q: vec3f = at - vec3f(U.grid * 0.5, 0.0);
${rows(c)}${lamps}  let wide: f32 = size.y / ${a.n}.0;
  let thick: f32 = 1.0 - exp(-max(${c.vol('volume', 'density')}(at).x, 0.0) * ${LOSS(c)} * wide);
  let white: f32 = clamp(${c.u('scatter')}, 0.0, 1.0);
  // (light that walks from cell to cell gets as far as the root of its number of steps, so thick smoke has to hand on
  // nearly all of it to get anywhere: 0.9 at a "scatter" of 0.6, 0.995 at 1)
  let hands: f32 = min(1.0 - 0.25 * (1.0 - white), 0.995);
  var own: vec3f = vec3f(0.0);
${list.map((l, k) => (k % LAMPS ? '' : `  let sun${k / LAMPS}: vec4f = ${c.grid}_l${k / LAMPS}Vol(at);
`) + lampLines(c, [l], k) + `  own = own + lb${k}.rgb * (l${k}.w * sun${Math.floor(k / LAMPS)}.${'xyzw'[k % LAMPS]});
`).join('')}  own = own * (thick * white);
${first ? '  return vec4f(own, 1.0);' : `  var sum: vec3f = vec3f(0.0);
${AXES.map(([x, e]) => `  if (cq.${x} > 0) { sum = sum + ${cellAt(g, `cq - ${e}`)}.rgb; }
  if (cq.${x} < ${a.n - 1}) { sum = sum + ${cellAt(g, `cq + ${e}`)}.rgb; }
`).join('')}  return vec4f(own + sum * (mix(0.6, hands, thick) / 6.0), 1.0);`}`; };
// The light from all around, in the smoke: for every cell of a coarse box (grid "s") how open it is to the outside, the
// mean of what gets out of the box along fourteen ways (the six sides and the eight corners). Deep in a cloud and in its
// folds little of the surroundings gets in, so they go dark, and the edge keeps its soft light.
const SKY_CELLS = 32, SKY_STEPS = 12;
const SKY_WAYS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? 0.57735 : -0.57735, k & 2 ? 0.57735 : -0.57735, k & 4 ? 0.57735 : -0.57735])];
const shaded = (c) => c.choice('show') === 'lit' && c.choice('sky') === 'on';
const skyWay = (c) => c.fn('skyWay', 'f32', () => `  let w: vec3f = way + vec3f(0.00000137);
  let ends: vec3f = max((lo - at) / w, (lo + size - at) / w);
  let stride: f32 = min(ends.x, min(ends.y, ends.z)) / ${SKY_STEPS}.0;
  var sum: f32 = 0.0;
  for (var j: i32 = 0; j < ${SKY_STEPS}; j++) { sum = sum + max(${c.vol('volume', 'density')}(at + w * (stride * (f32(j) + 0.5))).x, 0.0); }
  return exp(-sum * stride * loss);`, ', at: vec3f, way: vec3f, lo: vec3f, size: vec3f, loss: f32');
const skyBody = (c) => `${cellPlace(c, atlasOf(SKY_CELLS))}  let loss: f32 = ${LOSS(c)} * max(${c.u('shadow')}, 0.0);
  var open: f32 = 0.0;
${SKY_WAYS.map((w) => `  open = open + ${skyWay(c)}(p, at, vec3f(${w.map((v) => v.toFixed(5)).join(', ')}), lo, size, loss);
`).join('')}  return vec4f(open / ${SKY_WAYS.length}.0);`;
// A picture that stands still gets finer ("dither" on "settle"). A picture drawn again without a step, the timeline is
// paused, starts its rays at another part of a step and is added to the mean of the ones before, so the grain of the
// dither goes and what is left is the smoke as many more steps would show it. Two small grids say when that may:
//   k   64 rays over the picture that start the same way every time (PROBES), now and one picture ago
//   n   the step it was drawn at, and how many pictures were added since without anything changing
// A probe that meets something else (the camera, a lamp, a slider) starts it again, and so does every step: while it
// plays, and in a Render, every picture stands on its own and is the same every time. As the memory of light is
// (lightmemory.js), this is no simulation.
const PROBES = 8, SETTLES = 64; // probes each way; pictures that are added at most
const ALONE = 'U.shadow > 96.0'; // the quality of a Render: nothing is kept
const settles = (c) => c.choice('show') === 'lit' && c.choice('dither') === 'settle';
const probeBody = (c, lampsOf) => { const g = c.grid + '_k'; c.read(g); const ray = c.fn('probeRay', 'vec4f', () => through(c, lampsOf, 'lit', true));
  return `  if (c.y > 0) { return ${g}Raw(vec2i(c.x, 0)); }
  return ${ray}((vec2f(f32(c.x % ${PROBES}), f32(c.x / ${PROBES})) + 0.5) / ${PROBES}.0 * U.grid);`; };
const countBody = (c) => { const g = c.grid + '_n'; c.read(g); c.read(c.grid + '_k'); return `  let old: vec4f = ${g}Raw(vec2i(0, 0));
  var same: bool = true;
  for (var i: i32 = 0; i < ${PROBES * PROBES}; i++) {
    let a: vec4f = ${c.grid}_kRaw(vec2i(i, 0));
    let b: vec4f = ${c.grid}_kRaw(vec2i(i, 1));
    let off: vec4f = abs(a - b);
    if (max(max(off.x, off.y), max(off.z, off.w)) > 0.00001) { same = false; }
  }
  let still: bool = old.y > 0.5 && abs(U.frame - old.x) < 0.5 && same && !(${ALONE});
  return vec4f(U.frame, 1.0, select(0.0, min(old.z + 1.0, ${SETTLES}.0), still), 0.0);`; };
// what: 'lit', 'density' (how much there is, without any light) or 'depth' (where half of what is seen is smoke).
// probe: one of the rays that say whether anything changed, which starts the same way every time.
const through = (c, lampsOf, what, probe = false) => {
  const n = +c.choice('steps'), rho = c.vol('volume', 'density'), { first: lamps, list } = what === 'lit' ? litLamps(c, lampsOf(c, '0.3')) : { first: '', list: [] }, inLight = what === 'lit' && linear(c), fire = what === 'lit' && c.keeps('volume', 'heat') ? c.vol('volume', 'heat') : null, tint = what === 'lit' && c.keeps('volume', 'color') ? c.vol('volume', 'color') : null;
  if (list.length) c.lib('lights');
  for (let k = 0; k < list.length; k += LAMPS) c.read(`${c.grid}_l${k / LAMPS}`);
  const halo = what === 'lit' && glowing(c), settle = what === 'lit' && !probe && settles(c), dither = !probe && c.choice('dither') !== 'off';
  if (settle) { c.read(c.grid + '_n'); c.read(c.grid); }
  if (halo) c.read(c.grid + '_e');
  const sky = what === 'lit' && shaded(c), spread = what === 'lit' && spreads(c), octave = what === 'lit' && octaves(c);
  if (spread) c.read(c.grid + '_m');
  if (sky) c.read(c.grid + '_s');
  return `  let lens: vec4f = ${LENS(c)};
${rows(c)}  let sp: vec2f = (p - U.grid * 0.5) / max(lens.y, 0.0001);
  var ov: vec3f = vec3f(sp, lens.x);
  var dv: vec3f = vec3f(0.0, 0.0, -1.0);
  if (lens.z > 0.5) { ov = vec3f(0.0, 0.0, lens.x); dv = normalize(vec3f(sp, -lens.x)); }
  let o: vec3f = row0.xyz * (ov.x - row0.w) + row1.xyz * (ov.y - row1.w) + row2.xyz * (ov.z - row2.w) + vec3f(U.grid * 0.5, 0.0);
  let d: vec3f = row0.xyz * dv.x + row1.xyz * dv.y + row2.xyz * dv.z + vec3f(0.00000137); // (never straight along a side of the box)
${boxOf(c)}  // Where the ray goes into the box and where it leaves it, or meets what stands in the smoke.
  let ta: vec3f = (lo - o) / d;
  let tb: vec3f = (lo + size - o) / d;
  let near: vec3f = min(ta, tb);
  let away: vec3f = max(ta, tb);
  let start: f32 = max(max(near.x, max(near.y, near.z)), 0.02 * lens.x * lens.z);
  var end: f32 = min(away.x, min(away.y, away.z));
${c.wired('depth') ? `  end = min(end, ${c.in('depth')}.x / U.cell / max(-dv.z, 0.0001));
` : ''}  let none: vec4f = ${what === 'depth' ? `vec4f(${NOTHING})` : 'vec4f(0.0)'};
  if (end <= start) { return none; }
  let many: i32 = min(${n}, i32(U.view.x) + ${n});
  let stride: f32 = length(size) / ${n}.0;
  let loss: f32 = ${LOSS(c)};
${dither ? `  // Every ray starts a part of a step further, another part for every cell of the picture: the layers that even steps
  // leave in thin smoke turn into a fine grain. The same pattern in every picture, so nothing flickers.
  let shift: f32 = ${GRAIN(c)}${settle ? ` + ${c.grid}_nRaw(vec2i(0, 0)).z * 0.61803399` : ''});
` : ''}
  var left: f32 = 1.0;
${what === 'lit' ? `  var sum: vec3f = vec3f(0.0);
  let g: f32 = clamp(${c.u('forward')}, -0.95, 0.95);
  let soft: vec3f = ${lightOf(c, c.u('environment'))} * ${c.u('ambient')};
${lamps}${fire && inLight ? `  let ember: vec3f = ${lightOf(c, c.u('glowColour'))};\n` : ''}  let bounce: f32 = clamp(${c.u('scatter')}, 0.0, 1.0);
` : ''}  for (var j: i32 = 0; j < many; j++) {
    let t0: f32 = start + stride * ${dither ? '(f32(j) + shift - 0.5)' : 'f32(j)'};
    if (t0 >= end || left < 0.003) { break; }
    let piece: f32 = min(stride, end - t0)${dither ? ' - max(start - t0, 0.0)' : ''};
    let at: vec3f = o + d * (${dither ? 'max(t0, start)' : 't0'} + 0.5 * piece);
    let there: f32 = max(${rho}(at).x, 0.0);
${fire ? `    // What is hot gives light of its own, smoke or not: dark and deep in colour when it is barely warm, towards white above 1.
    let heat: f32 = max(${fire}(at).x, 0.0);
    if (heat > 0.001) { sum = sum + pow(max(${inLight ? 'ember' : c.u('glowColour')}, vec3f(0.0001)), vec3f(1.0 / heat)) * (${c.u('glow')} * heat * left * piece / (0.1 * U.grid.y)); }
` : ''}    if (there <= 0.0) { continue; }
    let lets: f32 = exp(-there * loss * piece);
${what === 'depth' ? `    if (left * lets < 0.5) { return vec4f((t0 + piece * log(left / 0.5) / max(there * loss * piece, 0.000001)) * -dv.z * U.cell); }
` : what === 'lit' ? `    let q: vec3f = at - vec3f(U.grid * 0.5, 0.0);
    var lit: vec3f = soft${sky ? ` * ${c.grid}_sVol(at).x` : ''};
${halo ? `    lit = lit + ${c.grid}_eVol(at).rgb * ${c.u('glowLight')}; // the light of what glows nearby
` : ''}${c.wired('glow') ? `    lit = lit + ${lightOf(c, `${c.vol('glow', 'color')}(at).rgb`)}; // the light of many points, gathered in a box (a Light Gather)
` : ''}${list.map((l, k) => (k % LAMPS ? '' : `    let sun${k / LAMPS}: vec4f = ${c.grid}_l${k / LAMPS}Vol(at);
    // (light that bounces on from puff to puff gets further than light that goes straight)
    let on${k / LAMPS}: vec4f = ${spread || octave ? `sun${k / LAMPS}` : `mix(sun${k / LAMPS}, sqrt(sqrt(max(sun${k / LAMPS}, vec4f(0.0)))), bounce)`};\n`) + lampLines(c, [l], k) + (octave ? `${octaveLines(k, `on${Math.floor(k / LAMPS)}.${'xyzw'[k % LAMPS]}`)}    lit = lit + lb${k}.rgb * (l${k}.w * ms${k});\n` : `    lit = lit + lb${k}.rgb * (l${k}.w * on${Math.floor(k / LAMPS)}.${'xyzw'[k % LAMPS]} * (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * dot(l${k}.xyz, d), 0.0001), 1.5));\n`)).join('')}${spread ? `    lit = lit + ${c.grid}_mVol(at).rgb * ${c.u('spread')}; // the light that came by way of other smoke
` : ''}${tint ? `    let own: vec4f = ${tint}(at);
    lit = lit * mix(vec3f(1.0), ${lightOf(c, 'own.rgb')}, clamp(own.a, 0.0, 1.0)); // the colour the smoke has there
` : ''}    sum = sum + lit * (left * (1.0 - lets));
` : ''}    left = left * lets;
  }
${settle ? `  // Still: the mean of this picture and the ones that were added before it.
  let seen: f32 = ${c.grid}_nRaw(vec2i(0, 0)).z;
  let fresh: vec4f = vec4f(sum * ${lightOf(c, c.u('colour'))}, 1.0 - left);
  if (seen < 0.5) { return fresh; }
  return mix(${c.grid}Raw(c), fresh, 1.0 / (seen + 1.0));` : `  return ${what === 'depth' ? 'none' : what === 'lit' ? `vec4f(sum * ${lightOf(c, c.u('colour'))}, 1.0 - left)` : 'vec4f(1.0 - left)'};`}`;
};
const OWN_LIGHT = { free: 'light', tab: 'Default light' };
// With "tone" the grids hold amounts of light, and only what leaves the node is a colour of the screen.
const asLight = (c) => c.choice('show') === 'lit' && linear(c);
// lampsOf: the lamps of a reader, from nodes.js.
export const volumeRenderNode = (lampsOf) => ({
  group: 'Volume', title: 'Volume Render', also: ['Smoke', 'Fog', 'Cloud', 'Raymarch', 'Density', 'Volumetric', 'Absorption', 'Pyro', '3D'], mask: false,
  help: 'Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a dark side. Wire a Cloud (or a Cache behind it) into "volume", and a Light. ' +
    'A solid volume looks like thick smoke in its shape. Only what lies in the box (the tab Box) is seen. ' +
    'Wire the depth of a Volume Surface or a Render Points into "depth" and its picture into "behind", and things stand in the smoke.',
  in: [{ name: 'volume', type: 'volume', help: 'the volume whose density is shown' },
    { name: 'behind', type: 'color', help: 'the picture behind the smoke, and of what stands in it (see "depth")' },
    { name: 'depth', type: 'mono', label: 'depth', help: 'how far what stands in the smoke is from the camera, in pixels: smoke behind it is not seen. Made with the same camera' },
    { name: 'glow', type: 'volume', help: 'the light of many points, gathered in space: a Light Gather. Sparks then light the smoke they fly through, without shadows' },
    { name: 'world', type: 'volume', help: 'solid shapes that keep the light from the smoke behind them: the volume of what stands in it. Give a Shade the same in its "world", and this smoke in its "smoke"' },
    { name: 'camera', type: 'camera', help: 'a Camera (or a Camera Blend) to look through; without one you look straight from the front' },
    { name: 'light', type: 'light', help: 'a Light, or a row of Lights. Nothing wired: the default light of this node' }],
  types: { out: 'color', smoke: 'color', depth: { type: 'mono', label: 'depth' } },
  refines: (params) => (params.dither === 'settle' && (params.show || 'lit') === 'lit' ? SETTLES : 0), // pictures a paused graph draws again (compile.js)
  // What a Volume Render made in the editor starts with: it adds up in light, as a Shade does. An older graph keeps what it had.
  fresh: { tone: 'film', dither: 'settle', grain: 'blue' }, // a new one turns the layers of thin smoke into grain that settles while paused; an older graph keeps "off"
  onAsk: ['depth'], // the depth is a pass of its own: only made when something reads it
  params: {
    show: { v: 'lit', choice: ['lit', 'density'], help: '"lit" is smoke in the light; "density" shows only how much smoke there is, in white' },
    density: { v: 3, min: 0, max: 200, soft: [0, 20], help: 'how quickly the smoke closes: at 1, a tenth of the canvas height of full smoke lets about a third of the light through' },
    colour: { v: [0.9, 0.9, 0.92], help: 'the colour of the smoke' },
    shadow: { tab: 'Light', v: 1, min: 0, max: 4, soft: [0, 2], help: 'how much the smoke keeps light from the smoke behind it: 0 is no shadow, 1 is as dense as it looks' },
    scatter: { tab: 'Light', v: 0.25, min: 0, max: 1, help: 'how much of the light bounces on inside the smoke, which softens its shadow: 0 is dark soot, 1 a bright cloud' },
    bounces: { label: 'scattering', tab: 'Light', v: 'simple', choice: ['simple', 'spread', 'octaves'], help: 'how light bounces on inside the smoke. "simple" only lifts the shadows by "scatter". "spread" lets the light really travel from puff to puff: the lit side of a cloud lights its own shadow side and the smoke behind it, as far as "scatter" lets it. "octaves" adds the light that bounced two, three and four times, each reaching deeper and less to one side: thick smoke stays bright inside and its edge glows against the lamp, as clouds do. "scatter" says how much of it there is, 0 is soot. It costs no box of its own' },
    spread: { label: 'spread light', tab: 'Light', late: true, show: { bounces: ['spread'] }, v: 1, min: 0, max: 10, soft: [0, 3], help: 'for "spread": how bright the light is that came by way of other smoke' },
    forward: { tab: 'Light', v: 0.2, min: -0.9, max: 0.9, help: 'where the smoke sends the light: above 0 it glows when the lamp is behind it, below 0 when the lamp is behind you, 0 is every way the same' },
    environment: { tab: 'Light', v: [0.55, 0.7, 1.0], help: 'the colour of what is all around' },
    ambient: { tab: 'Light', v: 0.12, min: 0, max: 3, help: 'soft light from all around, so the dark side is not black' },
    sky: { label: 'ambient shadow', tab: 'Light', v: 'off', choice: ['off', 'on'], help: '"on" lets the smoke keep the light from all around out of itself: the folds and the inside of a cloud go dark, the edge stays soft. With it "ambient" can go much higher. "off" is the same light everywhere' },
    glow: { tab: 'Glow', late: true, v: 2, min: 0, max: 200, soft: [0, 20], help: 'how bright what is hot glows. It needs a volume that is hot: a Smoke 3D with "heat" on' },
    glowLight: { label: 'glow light', tab: 'Glow', late: true, v: 1, min: 0, max: 20, soft: [0, 4], help: 'how much the glow lights the smoke around it: a flame in a cloud lights the cloud from inside. 0 is the glow alone' },
    glowColour: { label: 'glow colour', tab: 'Glow', late: true, v: [1.0, 0.42, 0.1], help: 'the colour of the glow at a heat of 1. Cooler is darker and deeper, hotter goes towards white' },
    ...TONE('Tone', { show: { show: ['lit'] } }),
    angle: { ...OWN_LIGHT, v: -150, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from above, -135 from the top left' },
    elevation: { ...OWN_LIGHT, v: 20, min: 1, max: 90, help: 'how far the light stands in front of the canvas, in degrees: 90 shines from where you look' },
    intensity: { ...OWN_LIGHT, v: 1.5, min: 0, max: 10, help: 'how bright' },
    steps: { tab: 'Quality', v: '64', choice: ['32', '64', '128', '256'], help: 'how many steps a ray takes through the box. Too few shows layers in the smoke' },
    lightGrid: { label: 'light cells', tab: 'Quality', v: '48', choice: ['32', '48', '64', '96', '128'], help: 'how many cells the box has each way for the light in the smoke: more gives sharper shadows, and eight times the work for twice the number' },
    dither: { tab: 'Quality', v: 'off', choice: ['off', 'on', 'settle'], help: '"on" starts every ray a little further than its neighbour, so the layers that too few steps leave in thin smoke become a fine grain. A Glow or a Depth of Field behind it takes the grain away. "settle" does the same, and a picture that stands still (the timeline is paused) loses that grain within a second: it is drawn again and again, and the pictures are added up. While it plays, and in a Render, it is as "on"' },
    grain: GRAIN_PARAM,
    grid: { tab: 'Quality', v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine the smoke is worked out; "fine" is twice as fine as the grid of the canvas (four times the work)' },
    ...BOX,
  },
  hold: {
    prec: 'f16',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c0) => {
      const lit = c0.choice('show') === 'lit', n = +c0.choice('lightGrid'), list = [];
      let many = lit ? 1 : 0; // (the light of the node itself, or the lamps that are wired in)
      while (lit && c0.wired(`lamp${many}a`)) many++;
      for (let k = 0; k < many; k += LAMPS) list.push({ to: 'l' + k / LAMPS, size: atlasOf(n).size, atlas: (c) => ({ ...atlasOf(n), box: boxOf(c) }), body: (c) => lightBody(c, lampsOf, n, k) });
      if (spreads(c0)) { const e = { to: 'm', size: atlasOf(SPREAD_CELLS).size, atlas: (c) => ({ ...atlasOf(SPREAD_CELLS), box: boxOf(c) }) }, k = list.length + 1; list.push({ ...e, body: (c) => spreadBody(c, lampsOf, true) }, { ...e, body: (c) => spreadBody(c, lampsOf, false) }); for (let r = 1; r < SPREAD_ROUNDS; r++) list.push({ ...e, again: k }); }
      if (shaded(c0)) list.push({ to: 's', size: atlasOf(SKY_CELLS).size, atlas: (c) => ({ ...atlasOf(SKY_CELLS), box: boxOf(c) }), body: skyBody });
      if (glowing(c0)) { const e = { to: 'e', size: atlasOf(GLOW_CELLS).size, atlas: (c) => ({ ...atlasOf(GLOW_CELLS), box: boxOf(c) }) }, k = list.length + 1; list.push({ ...e, body: (c) => glowBody(c, true) }, { ...e, body: (c) => glowBody(c, false) }); for (let r = 1; r < GLOW_ROUNDS; r++) list.push({ ...e, again: k }); }
      if (settles(c0)) list.push({ to: 'k', prec: 'f32', size: [PROBES * PROBES, 2], body: (c) => probeBody(c, lampsOf) }, { to: 'n', prec: 'f32', size: [1, 1], body: countBody });
      list.push({ to: '', body: (c) => through(c, lampsOf, lit ? 'lit' : 'density') });
      if (c0.asked('depth')) list.push({ to: 'd', prec: 'f32', body: (c) => through(c, lampsOf, 'depth') });
      return list;
    },
  },
  out: {
    out: (c) => `  let s: vec4f = ${c.grid}At(p);
  return ${asLight(c) ? (c.wired('behind') ? onScreenOver(c, 's', c.in('behind')) : onScreen(c, 's')) : c.wired('behind') ? `s + ${c.in('behind')} * (1.0 - s.a)` : 's'};`,
    smoke: (c) => `  return ${asLight(c) ? onScreen(c, `${c.grid}At(p)`) : `${c.grid}At(p)`};`,
    depth: (c) => { c.read(c.grid + '_d'); return `  return ${c.grid}_dRaw(clamp(vec2i(floor(p / ${c.scale})), vec2i(0), vec2i(ceil(U.grid / ${c.scale})) - vec2i(1)));`; },
  },
  uses: ['smoke with a lamp in it', 'a scan of a body you can look through'],
});

// ------------------------------------------------------------------ smoke that moves
// A fluid in a box of cells. Grids: "" holds the speed (xyz, in cells of the canvas per second, each on the low face of
// its cell, which keeps neighbours from drifting apart into a checkerboard) and the density (w, in the middle); "p" holds the
// pressure (x), how much the flow piles up (y) and how far the source was at the step before (z, with w 1 once it is
// known); "w" holds how the flow turns (xyz) and how hard (w). One step: move everything along the flow and add what
// is new, measure where the flow piles up, find the pressure that undoes it, take it off, and see how the flow turns.
const FLOW = {
  amount: { v: 9, min: 0, max: 100, soft: [0, 30], help: 'how much smoke the source gives, per second. 0 stops it; the smoke that is there goes on' },
  rise: { v: 1100, min: -6000, max: 6000, soft: [-1000, 3000], px: true, help: 'how hard smoke rises; below 0 it sinks, like fog' },
  curl: { v: 3, min: 0, max: 20, soft: [0, 8], help: 'how much it curls: keeps the small whirls alive that the cells would wipe out' },
  fade: { v: 5, min: 0.1, max: 600, soft: [0.5, 60], help: 'seconds before it has faded' },
  push: { tab: 'Motion', v: 1, min: 0, max: 2, help: 'how much a source that moves takes the air along with it' },
  eddies: { tab: 'Motion', v: 700, min: 0, max: 8000, soft: [0, 2500], px: true, help: 'how hard the air around the smoke is stirred; 0 is still air' },
  scale: { tab: 'Motion', v: 12, min: 1, max: 200, soft: [4, 60], help: 'how large those eddies are, in % of the canvas height' },
  drag: { tab: 'Motion', v: 0.2, min: 0, max: 10, soft: [0, 3], help: 'how quickly the flow comes to rest' },
  speed: { tab: 'Motion', v: 1, min: 0, max: 2, help: 'how fast time goes for the smoke: 0 freezes it' },
  seed: { tab: 'Motion', v: 0, min: 0, max: 1000, step: 1, help: 'another number gives other eddies' },
  layers: { tab: 'Motion', v: '1', choice: ['1', '2', '3'], help: 'how many sizes of eddies on top of each other, each half as large and half as strong: more gives finer turbulence' },
  pressure: { tab: 'Motion', v: 'plain', choice: ['plain', 'two sizes', 'pyramid'], help: 'how the pressure is found, which is most of the work. "plain": every round on the grid itself. "two sizes": most rounds on a grid twice as coarse, which reaches further for an eighth of the work, and a few on the grid itself: several times faster. "pyramid": the same on every size down to a few cells, so the whole box answers in one step: the fastest, and the one that holds large slow masses together best. Take it for 128 cells and more' },
  carry: { tab: 'Motion', v: 'soft', choice: ['soft', 'crisp'], help: 'how the smoke is carried along the flow. "soft" smears whirls and fine shapes out within seconds; "crisp" looks back at what the carrying lost and puts it back, so whirls keep rolling and edges stay sharp (one more pass and one more grid)' },
  heat: { tab: 'Heat', v: 'off', choice: ['off', 'on'], help: 'keeps how hot the smoke is, in a grid of its own: new smoke is hot, it cools as it goes, and hot smoke rises harder. A Volume Render makes hot smoke glow (its tab Glow)' },
  warmth: { tab: 'Heat', show: { heat: ['on'] }, late: true, v: 1, min: 0, max: 10, soft: [0, 3], help: 'how hot the source is. 1 glows in the "glow colour" of a Volume Render, above 1 it goes towards white' },
  cool: { tab: 'Heat', show: { heat: ['on'] }, late: true, v: 1.2, min: 0.05, max: 120, soft: [0.2, 10], help: 'seconds before the heat is gone: short keeps the glow at the source, like a flame; long lets all the smoke glow' },
  lift: { tab: 'Heat', show: { heat: ['on'] }, late: true, v: 1500, min: -6000, max: 12000, soft: [0, 5000], px: true, help: 'how hard heat rises, on top of "rise": a flame shoots up and the smoke it leaves slows down as it cools' },
  tint: { label: 'colour', tab: 'Heat', v: 'plain', choice: ['plain', 'source'], help: '"source": the smoke takes the colour of the shape it comes from (the "color" of a Shape 3D), carries it along and mixes it where two smokes meet. A Volume Render shows it' },
};
const crisp = (c) => c.choice('carry') === 'crisp';
const hot = (c) => c.choice('heat') === 'on';
const dyed = (c) => c.choice('tint') === 'source';
// The lowest and the highest of the eight cells around a place, of the number of a cell that "pick" points at: what was
// carried along may not come out below or above what was there (or a sharp edge would ring).
const spanOf = (c, a) => c.fn('span', 'vec4f', () => `${boxOf(c)}  let spot: vec3f = clamp((at - lo) / size * ${a.n}.0 - 0.5, vec3f(0.0), vec3f(${a.n - 1}.0));
  let low: vec3i = vec3i(floor(spot));
  var least: f32 = 1e30;
  var most: f32 = -1e30;
  for (var k: i32 = 0; k < 8; k++) {
    let one: vec3i = min(low + vec3i(k & 1, (k >> 1u) & 1, k >> 2u), vec3i(${a.n - 1}));
    let s: f32 = dot(${cellAt(c.grid, 'one')}, pick);
    least = min(least, s);
    most = max(most, s);
  }
  return vec4f(least, most, 0.0, 0.0);`, ', at: vec3f, pick: vec4f');
// Where the flow on the three faces of a cell and in its middle goes, from the cell o and its neighbours.
const FACES = (g) => `${AXES.map(([x, e]) => `  let ${x}1: vec4f = ${cellAt(g, `q + ${e}`)};
  let ${x}0: vec4f = ${cellAt(g, `q - ${e}`)};
`).join('')}  let fx: vec3f = vec3f(o.x, 0.25 * (o.y + y1.y + x0.y + ${cellAt(g, 'q + vec3i(-1, 1, 0)')}.y), 0.25 * (o.z + z1.z + x0.z + ${cellAt(g, 'q + vec3i(-1, 0, 1)')}.z));
  let fy: vec3f = vec3f(0.25 * (o.x + x1.x + y0.x + ${cellAt(g, 'q + vec3i(1, -1, 0)')}.x), o.y, 0.25 * (o.z + z1.z + y0.z + ${cellAt(g, 'q + vec3i(0, -1, 1)')}.z));
  let fz: vec3f = vec3f(0.25 * (o.x + x1.x + z0.x + ${cellAt(g, 'q + vec3i(1, 0, -1)')}.x), 0.25 * (o.y + y1.y + z0.y + ${cellAt(g, 'q + vec3i(0, 1, -1)')}.y), o.z);
  let mid: vec3f = 0.5 * vec3f(o.x + x1.x, o.y + y1.y, o.z + z1.z);
`;
const AXES = [['x', 'vec3i(1, 0, 0)'], ['y', 'vec3i(0, 1, 0)'], ['z', 'vec3i(0, 0, 1)']];
// The cell of the box that cell c of the atlas is, as q, and what it needs to read its neighbours.
const flowCell = (c, a) => `${cellPlace(c, a)}  if (layer >= ${a.n}) { return vec4f(0.0); }
  let q: vec3i = vec3i(c - tile * ${a.n}, layer);
  let h: vec3f = size / ${a.n}.0;
  let dt: f32 = U.dt * max(${c.u('speed')}, 0.0);
`;
const cellAt = (g, q) => `${g}Cell((${q}).xy, (${q}).z)`;
// The pressure beside a cell: outside the box it is 0, so smoke can leave.
// (edge: what a cell past the side holds instead, for the coarse sizes of "pyramid": see edgeOf.)
const pressAt = (c, a, pg = c.grid + '_p', edge = '0.0') => AXES.map(([x, e]) => `  var lo${x}: f32 = ${edge};
  var hi${x}: f32 = ${edge};
  if (q.${x} > 0) { lo${x} = ${cellAt(pg, `q - ${e}`)}.x; }
  if (q.${x} < ${a.n - 1}) { hi${x} = ${cellAt(pg, `q + ${e}`)}.x; }
`).join('');
// Walls: the volume in "world". How far a cell is from it, in widths of a cell, is kept in w of the grid of the pressure,
// with 100 added (1 there means: no walls). From the two cells on either side of a face follows how much of that face is
// open, 0 to 1, so a slanted wall is no staircase. A wall thinner than two cells lets smoke through.
const WALLED = 100;
const walled = (c) => c.wired('world');
const wallLines = (c) => `  let wide1: f32 = length(h) * 0.57735;
  let wall: f32 = ${c.vol('world')}(at).x;
`;
// Out of the wall, and how fast its surface comes that way: from how far it was a step ago (known in "w0").
const wallWay = (c) => c.fn('wallWay', 'vec4f', () => { const sdf = c.vol('world'); return `  let e: vec2f = vec2f(0.5, -0.5);
  var n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(at + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(at + vec3f(e.y, e.y, e.x)).x
    + vec3f(e.y, e.x, e.y) * ${sdf}(at + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(at + vec3f(e.x, e.x, e.x)).x;
  n = n / max(length(n), 0.000001);
${c.moving('world') ? `  // (a wall that moves by itself says how fast: a Pose, a Transform with keys; elsewhere how far it came)
  let told: vec3f = ${c.vol('world', 'velocity')}(at).xyz / U.cell;
  if (dot(told, told) > 0.0) { return vec4f(n, dot(told, n)); }
` : ''}  let came: f32 = (w0 - ${WALLED}.0) * wide1 - wall;
  if (w0 < 50.0 || dt <= 0.0 || abs(came) < 0.0001 || abs(came) > 8.0 * wide1) { return vec4f(n, 0.0); }
  return vec4f(n, came / dt);`; }, ', at: vec3f, wall: f32, wide1: f32, w0: f32, dt: f32');
// How open the faces of a cell are: ax0 the one towards lower x, ax1 the one towards higher x, and so on. own: the text
// of w of the cell itself.
const openFaces = (c, a, own, pg = c.grid + '_p') => `  let own: f32 = ${own};
${AXES.map(([x, e]) => `  var a${x}0: f32 = clamp(own - ${WALLED - 0.5}, 0.0, 1.0);
  var a${x}1: f32 = a${x}0;
  if (q.${x} > 0) { a${x}0 = clamp(0.5 * (own + ${cellAt(pg, `q - ${e}`)}.w) - ${WALLED - 0.5}, 0.0, 1.0); }
  if (q.${x} < ${a.n - 1}) { a${x}1 = clamp(0.5 * (own + ${cellAt(pg, `q + ${e}`)}.w) - ${WALLED - 0.5}, 0.0, 1.0); }
`).join('')}`;
// The finest grid takes the pressure to be 0 in the middle of the cell just past the side. A grid of cells 2, 4, 8 times
// as large has that same place nearer to its last cell than its own cell past the side: on a straight line through 0
// there, that cell holds the last one times this (below 0). With 0 out there instead, the coarse sizes hold the pressure
// less tightly at the sides than the fine one, give the outer cells too much, and the solve runs away.
const edgeOf = (level) => (level ? `(${flt2(-(2 ** level - 1) / (2 ** level + 1))} * o.x)` : '0.0');
const flt2 = (x) => (Number.isInteger(x) ? x + '.0' : String(x));
// "crisp", second half (MacCormack): carry what was carried back again; half of what that differs from where it began is
// what the carrying lost. Put back (the smoke in full, the flow for a part: all of it makes the flow grainy), and kept
// between the lowest and highest of the cells it came from.
const sharp = (c, a) => { const g = c.grid, h = g + '_a', span = spanOf(c, a); c.read(h); return `  let hat: vec4f = ${h}Raw(c);
  let lost: vec4f = o - vec4f(${h}Vol(at + fx * dt).x, ${h}Vol(at + fy * dt).y, ${h}Vol(at + fz * dt).z, ${h}Vol(at + mid * dt).w);
  let sx: vec4f = ${span}(vec2f(0.0), at - fx * dt, vec4f(1.0, 0.0, 0.0, 0.0));
  let sy: vec4f = ${span}(vec2f(0.0), at - fy * dt, vec4f(0.0, 1.0, 0.0, 0.0));
  let sz: vec4f = ${span}(vec2f(0.0), at - fz * dt, vec4f(0.0, 0.0, 1.0, 0.0));
  let sw: vec4f = ${span}(vec2f(0.0), at - mid * dt, vec4f(0.0, 0.0, 0.0, 1.0));
  let least: vec4f = vec4f(sx.x, sy.x, sz.x, sw.x);
  let most4: vec4f = vec4f(sx.y, sy.y, sz.y, sw.y);
  let more: vec4f = hat + vec4f(0.3, 0.3, 0.3, 0.5) * lost;
  // (smoke that would come out above or below what was there is carried the plain way: a hard limit there makes smoke)
  let kept: vec4f = vec4f(clamp(more.xyz, least.xyz, most4.xyz), select(hat.w, more.w, more.w >= least.w && more.w <= most4.w));
  var v: vec3f = kept.xyz * exp(-dt * max(${c.u('drag')}, 0.0));
`; };
const FLOW_STEPS = {
  // The heat (grid "t", x): carried along the flow, cooling, and set to "warmth" where the source is.
  warm: (c, a) => { const g = c.grid, t = g + '_t', rho = c.vol('source', 'density'), sdf = c.vol('source'); c.read(g); return `${flowCell(c, a)}  let was: vec4f = ${t}Raw(c);
  if (dt <= 0.0) { return was; }
  let o: vec4f = ${g}Raw(c);
  let mid: vec3f = 0.5 * vec3f(o.x + ${cellAt(g, 'q + vec3i(1, 0, 0)')}.x, o.y + ${cellAt(g, 'q + vec3i(0, 1, 0)')}.y, o.z + ${cellAt(g, 'q + vec3i(0, 0, 1)')}.z);
  let back: vec3f = at - mid * dt;
  var heat: f32 = ${t}Vol(back).x * exp(-dt / max(${c.u('cool')}, 0.01));
  if (distance(back, clamp(back, lo, lo + size)) > 0.001) { heat = 0.0; } // the air outside the box is cold
  if (${sdf}(at).x < length(h) && ${c.u('amount')} > 0.0) {
    var full: f32 = 0.0;
    for (var k: i32 = 0; k < 8; k++) {
      full = full + ${rho}(at + (vec3f(f32(k & 1), f32((k >> 1u) & 1), f32(k >> 2u)) - 0.5) * 0.5 * h).x * 0.125;
    }
    heat = max(heat, clamp(full, 0.0, 1.0) * max(${c.u('warmth')}, 0.0));
  }
${walled(c) ? `  if (${c.vol('world')}(at).x < -0.5 * length(h) * 0.57735) { heat = 0.0; } // no heat in the wall
` : ''}  return vec4f(min(heat, 100.0), 0.0, 0.0, 1.0);`; },
  // The colour (grid "u"): a smoke of its own beside the real one, w how much and xyz the colour times that, so the
  // colour of a place is xyz / w and the edge of the smoke does not go dark.
  dye: (c, a) => { const g = c.grid, u = g + '_u', rho = c.vol('source', 'density'), sdf = c.vol('source'), col = c.vol('source', 'color'); c.read(g); return `${flowCell(c, a)}  let was: vec4f = ${u}Raw(c);
  if (dt <= 0.0) { return was; }
  let o: vec4f = ${g}Raw(c);
  let mid: vec3f = 0.5 * vec3f(o.x + ${cellAt(g, 'q + vec3i(1, 0, 0)')}.x, o.y + ${cellAt(g, 'q + vec3i(0, 1, 0)')}.y, o.z + ${cellAt(g, 'q + vec3i(0, 0, 1)')}.z);
  let back: vec3f = at - mid * dt;
  var d: vec4f = max(${u}Vol(back), vec4f(0.0)) * exp(-dt / max(${c.u('fade')}, 0.01));
  if (distance(back, clamp(back, lo, lo + size)) > 0.001) { d = vec4f(0.0); }
  if (${sdf}(at).x < length(h)) {
    var full: f32 = 0.0;
    for (var k: i32 = 0; k < 8; k++) {
      full = full + ${rho}(at + (vec3f(f32(k & 1), f32((k >> 1u) & 1), f32(k >> 2u)) - 0.5) * 0.5 * h).x * 0.125;
    }
    let own: vec4f = ${col}(at);
    d = d + vec4f(mix(vec3f(1.0), own.rgb, clamp(own.a, 0.0, 1.0)), 1.0) * (full * max(${c.u('amount')}, 0.0) * dt);
  }
  return min(d, vec4f(100.0));`; },
  // "crisp", first half: everything carried along the flow once, the plain way, into a grid of its own.
  carry: (c, a) => { const g = c.grid; c.read(g); return `${flowCell(c, a)}  let o: vec4f = ${g}Raw(c);
  if (dt <= 0.0) { return o; }
${FACES(g)}  return vec4f(${g}Vol(at - fx * dt).x, ${g}Vol(at - fy * dt).y, ${g}Vol(at - fz * dt).z, ${g}Vol(at - mid * dt).w);`; },
  move: (c, a) => {
    const g = c.grid, w = g + '_w', rho = c.vol('source', 'density'), sdf = c.vol('source');
    c.read(g + '_p'); c.read(w); c.lib('noises'); if (hot(c)) c.read(g + '_t');
    return `${flowCell(c, a)}  let o: vec4f = ${g}Raw(c);
  if (dt <= 0.0) { return o; } // frozen
${AXES.map(([x, e]) => `  let ${x}1: vec4f = ${cellAt(g, `q + ${e}`)};
  let ${x}0: vec4f = ${cellAt(g, `q - ${e}`)};
`).join('')}  // The speed on each of the three faces and in the middle, and from there back to where it came from.
  let fx: vec3f = vec3f(o.x, 0.25 * (o.y + y1.y + x0.y + ${cellAt(g, 'q + vec3i(-1, 1, 0)')}.y), 0.25 * (o.z + z1.z + x0.z + ${cellAt(g, 'q + vec3i(-1, 0, 1)')}.z));
  let fy: vec3f = vec3f(0.25 * (o.x + x1.x + y0.x + ${cellAt(g, 'q + vec3i(1, -1, 0)')}.x), o.y, 0.25 * (o.z + z1.z + y0.z + ${cellAt(g, 'q + vec3i(0, -1, 1)')}.z));
  let fz: vec3f = vec3f(0.25 * (o.x + x1.x + z0.x + ${cellAt(g, 'q + vec3i(1, 0, -1)')}.x), 0.25 * (o.y + y1.y + z0.y + ${cellAt(g, 'q + vec3i(0, 1, -1)')}.y), o.z);
  let mid: vec3f = 0.5 * vec3f(o.x + x1.x, o.y + y1.y, o.z + z1.z);
${crisp(c) ? sharp(c, a) : `  var v: vec3f = vec3f(${g}Vol(at - fx * dt).x, ${g}Vol(at - fy * dt).y, ${g}Vol(at - fz * dt).z) * exp(-dt * max(${c.u('drag')}, 0.0));\n`}${walled(c) ? `  var back: vec3f = at - mid * dt;
${wallLines(c)}  var rest: f32 = -1.0; // the smoke at "back", beside a wall
  if (wall < 3.0 * wide1 + length(mid) * dt) {
    let way: vec4f = ${wallWay(c)}(vec2f(0.0), at, wall, wide1, ${cellAt(g + '_p', 'q')}.w, dt);
    // What would come out of the wall comes from its surface.
    back = back + way.xyz * max(-${c.vol('world')}(back).x, 0.0);
    // The cells in the wall are empty and say nothing about the air beside them: the mean is that of the others.
    let spot: vec3f = clamp((back - lo) / h - 0.5, vec3f(0.0), vec3f(${a.n - 1}.0));
    let low: vec3i = vec3i(floor(spot));
    let part: vec3f = spot - floor(spot);
    var some: f32 = 0.0;
    var mean: f32 = 0.0;
    for (var k: i32 = 0; k < 8; k++) {
      let up: vec3i = vec3i(k & 1, (k >> 1u) & 1, k >> 2u);
      let one: vec3i = min(low + up, vec3i(${a.n - 1}));
      let by: vec3f = mix(1.0 - part, part, vec3f(up));
      let known: f32 = ${cellAt(g + '_p', 'one')}.w;
      let count: f32 = by.x * by.y * by.z * select(1.0, 0.0, known > 50.0 && known < ${WALLED - 0.5});
      some = some + count;
      mean = mean + count * ${cellAt(g, 'one')}.w;
    }
    if (some > 0.001) { rest = mean / some; }
    // A closed face is never crossed, but the air beside it reads it: it gets the flow just outside the wall, along it.
    let face: vec3f = vec3f(wall) - 0.5 * h * way.xyz;
    let out1: vec3f = vec3f(${AXES.map(([x]) => `${g}Vol(at + way.xyz * (0.5 * wide1 - face.${x})).${x}`).join(', ')});
    let along: vec3f = out1 - way.xyz * (dot(out1, way.xyz) - way.w);
    v = vec3f(${AXES.map(([x]) => `select(v.${x}, along.${x}, face.${x} < -0.5 * wide1)`).join(', ')});
  }
` : '  let back: vec3f = at - mid * dt;\n'}  var d: f32 = max(${walled(c) ? `select(${crisp(c) ? 'kept.w' : `${g}Vol(back).w`}, rest, rest >= 0.0)` : crisp(c) ? 'kept.w' : `${g}Vol(back).w`}, 0.0) * exp(-dt / max(${c.u('fade')}, 0.01));
  let inside: vec3f = clamp(back, lo, lo + size);
  if (distance(back, inside) > 0.001) { d = 0.0; } // the air outside the box is clean
  // The source: how much of this cell it fills.
  let gap: f32 = ${sdf}(at).x;
  let wide: f32 = length(h);
  if (gap < wide) {
    var full: f32 = 0.0;
    for (var k: i32 = 0; k < 8; k++) {
      full = full + ${rho}(at + (vec3f(f32(k & 1), f32((k >> 1u) & 1), f32(k >> 2u)) - 0.5) * 0.5 * h).x * 0.125;
    }
    let turn: f32 = vnoise((at - vec3f(U.grid * 0.5, 0.0)) / (4.0 * ${UNIT}) + vec3f(500.0, 500.0 + ${c.u('seed')} * 17.0, 500.0 + U.time * 1.5));
    d = d + full * max(${c.u('amount')}, 0.0) * (0.3 + 1.4 * turn) * dt;
    // A source that moves pushes the air in front of it and draws in the air behind it: how far its surface came since
    // the step before says how fast. At rest it does nothing.
    let was: vec4f = ${cellAt(g + '_p', 'q')};
    let came: f32 = was.z - gap;
    if (was.w > 0.5 && abs(came) > 0.0001 && abs(came) < size.y * 0.2 && ${c.u('amount')} > 0.0) {
      let slope: vec3f = vec3f(${AXES.map(([x]) => { const e = `vec3f(${AXES.map(([y]) => (x === y ? '0.5' : '0.0')).join(', ')})`; return `${sdf}(at + ${e}).x - ${sdf}(at - ${e}).x`; }).join(', ')});
      let n: vec3f = slope / max(length(slope), 0.000001);
      let more: f32 = came / dt - dot(v, n);
      if (more * came > 0.0) { v = v + n * more * clamp(full, 0.0, 1.0) * min(${c.u('push')}, 2.0); }
    }
  }
${hot(c) ? `  v.y = v.y - ${c.u('lift')} * ${g}_tRaw(c).x * dt; // heat rises (y points down)
` : ''}  let thick: f32 = clamp(d * 2.0, 0.0, 1.0);
  if (thick > 0.001) {
    v.y = v.y - ${c.u('rise')} * thick * dt; // y points down
    let e: vec3f = (at - vec3f(U.grid * 0.5, 0.0)) / max(${c.u('scale')} * ${UNIT}, 0.0001) + vec3f(500.0 + ${c.u('seed')} * 17.0, 500.0, 500.0);
    let t: f32 = U.time * 0.4;
    v = v + (vec3f(vnoise(e + vec3f(0.0, t, 0.0)), vnoise(e + vec3f(31.7, 0.0, t)), vnoise(e + vec3f(t, 57.3, 0.0))) - 0.5) * 2.0 * ${c.u('eddies')} * thick * dt;
${Array.from({ length: +c.choice('layers') - 1 }, (_, k) => { const f = 2 ** (k + 1); return `    v = v + (vec3f(vnoise(e * ${f}.0 + vec3f(${k + 3}.7, t * ${f}.0, 0.0)), vnoise(e * ${f}.0 + vec3f(31.7, ${k + 5}.3, t * ${f}.0)), vnoise(e * ${f}.0 + vec3f(t * ${f}.0, 57.3, ${k + 7}.1))) - 0.5) * ${flt2(2 / f)} * ${c.u('eddies')} * thick * dt;\n`; }).join('')}    // Around a whirl the air is driven on, towards where it turns the hardest.
    let whirl: vec4f = ${cellAt(w, 'q')};
    let hill: vec3f = vec3f(${AXES.map(([x, e]) => `(${cellAt(w, `q + ${e}`)}.w - ${cellAt(w, `q - ${e}`)}.w) / h.${x}`).join(',\n      ')});
    v = v + cross(hill / max(length(hill), 0.000001), whirl.xyz) * h * ${crisp(c) ? '1.5' : '6.0'} * ${c.u('curl')} * thick * dt;
  }
${walled(c) && c.moving('world') ? `  // A wall that moves by itself (a Pose, a Transform with keys) takes the air beside it along as well, not only in
  // front of it: a hand that brushes past drags the smoke.
  if (wall < 1.5 * wide1) {
    let told: vec3f = ${c.vol('world', 'velocity')}(at).xyz / U.cell;
    if (dot(told, told) > 0.0) {
      let wn: vec3f = ${wallWay(c)}(vec2f(0.0), at, wall, wide1, ${WALLED + 1}.0, dt).xyz;
      let along: vec3f = (told - wn * dot(told, wn)) - (v - wn * dot(v, wn));
      v = v + along * clamp(1.0 - wall / (1.5 * wide1), 0.0, 1.0) * clamp(${c.u('push')}, 0.0, 2.0) * 0.5;
    }
  }
` : ''}${walled(c) ? '  if (wall < -0.5 * wide1) { d = 0.0; } // no smoke in the wall\n' : ''}  let most: vec3f = size * 4.0; // four times through the box in a second
  return vec4f(clamp(v, -most, most), min(d, 100.0));`;
  },
  // What flows out of a cell minus what flows in, over its six faces. Past the side of the box the flow goes on as it is.
  pile: (c, a) => { const g = c.grid; c.read(g); return `${flowCell(c, a)}  let o: vec3f = ${g}Raw(c).xyz;
  var on: vec3f = o;
${AXES.map(([x, e]) => `  if (q.${x} < ${a.n - 1}) { on.${x} = ${cellAt(g, `q + ${e}`)}.${x}; }
`).join('')}${walled(c) ? pileWalls(c, a) : `  return vec4f(${g}_pRaw(c).x, dot((on - o) / h, vec3f(1.0)), clamp(${c.vol('source')}(at).x, -100000.0, 100000.0), 1.0);`}`; },
  // (soft: how far a round goes towards its answer, for "pyramid". 6/7 is what wipes out the fine part of what is wrong
  // the fastest; a full round leaves a checkerboard standing.)
  // (xg: a grid of its own that holds only the pressure, one number per cell: a round then moves a quarter of the memory.)
  press: (c, a, pg = c.grid + '_p', soft = '', edge = '0.0', xg = '') => { const part = (x) => (soft ? `mix(o.x, ${x}, ${soft})` : x); if (xg) c.read(pg); return `${flowCell(c, a)}  let o: vec4f = ${xg ? `vec4f(${xg}Raw(c).x, ${pg}Raw(c).yzw)` : `${pg}Raw(c)`};
${walled(c) ? `${pressAt(c, a, pg, edge)}${openFaces(c, a, 'o.w', pg)}  let k: vec3f = 1.0 / (h * h);
  let a0: vec3f = vec3f(ax0, ay0, az0) * k;
  let a1: vec3f = vec3f(ax1, ay1, az1) * k;
  let all: f32 = dot(a0 + a1, vec3f(1.0));
  if (all < 0.001 * (k.x + k.y + k.z)) { return vec4f(0.0, o.yzw); } // closed all around
  return vec4f(${part('(dot(a0, vec3f(lox, loy, loz)) + dot(a1, vec3f(hix, hiy, hiz)) - o.y) / all')}, o.yzw);` : `${pressAt(c, a, xg || pg, edge)}  let k: vec3f = 1.0 / (h * h);
  return vec4f(${part('(dot(vec3f(lox + hix, loy + hiy, loz + hiz), k) - o.y) / (2.0 * (k.x + k.y + k.z))')}, o.yzw);`}`; },
  // "two sizes", first: what the pressure of the step before still leaves of the piling up, as the mean of the eight cells
  // that make one cell twice as large. On that coarse grid a round reaches twice as far, and it has an eighth of the cells.
  gather: (c, a, a2, pg = c.grid + '_p', edge = '0.0', xg = '') => { c.read(pg); if (xg) c.read(xg); const ng = xg || pg; return `${flowCell(c, a2)}  let k: vec3f = 4.0 / (h * h);
  var sum: f32 = 0.0;
  for (var j: i32 = 0; j < 8; j++) {
    let f: vec3i = q * 2 + vec3i(j & 1, (j >> 1u) & 1, j >> 2u);
    let o: vec4f = ${xg ? `vec4f(${cellAt(xg, 'f')}.x, ${cellAt(pg, 'f')}.yzw)` : cellAt(pg, 'f')};
    var lo: vec3f = vec3f(${edge});
    var hi: vec3f = vec3f(${edge});
${walled(c) ? `    var a0: vec3f = vec3f(clamp(o.w - ${WALLED - 0.5}, 0.0, 1.0));
    var a1: vec3f = a0;
` : ''}${AXES.map(([x, e]) => `    if (f.${x} > 0) { let s: vec4f = ${cellAt(ng, `f - ${e}`)}; lo.${x} = s.x;${walled(c) ? ` a0.${x} = clamp(0.5 * (o.w + s.w) - ${WALLED - 0.5}, 0.0, 1.0);` : ''} }
    if (f.${x} < ${a.n - 1}) { let s: vec4f = ${cellAt(ng, `f + ${e}`)}; hi.${x} = s.x;${walled(c) ? ` a1.${x} = clamp(0.5 * (o.w + s.w) - ${WALLED - 0.5}, 0.0, 1.0);` : ''} }
`).join('')}${walled(c) ? `    let all: f32 = dot((a0 + a1) * k, vec3f(1.0));
    if (all >= 0.001 * (k.x + k.y + k.z)) { sum = sum + o.y - (dot(a0 * k, lo) + dot(a1 * k, hi) - all * o.x); }` : '    sum = sum + o.y - (dot(lo + hi, k) - 2.0 * (k.x + k.y + k.z) * o.x);'}
  }
  return vec4f(0.0, sum * 0.125, 0.0, ${walled(c) ? `${WALLED}.0 + clamp(${c.vol('world')}(at).x / (length(h) * 0.57735), -40.0, 40.0)` : '1.0'});`; },
  // ... and what the coarse grid found is added to the pressure, between its cells.
  spread: (c, a, pg = c.grid + '_p', cg = c.grid + '_c') => { c.read(cg); return `${flowCell(c, a)}  let o: vec4f = ${pg}Raw(c);
  if (dt <= 0.0) { return o; }
  return vec4f(o.x + ${cg}Vol(at).x, o.yzw);`; },
  // The same for "pyramid", cell by cell: each cell takes from the eight coarse cells around it. Past the side of the box
  // the pressure is 0 on the face itself, so a coarse cell out there counts as the one inside with a minus. (Holding the
  // edge value instead gives the outer layer twice what it should get, and the few rounds after it do not undo that.)
  lift: (c, a, a2, pg, cg, edge) => { c.read(cg); return `${flowCell(c, a)}  let o: vec4f = ${pg}Raw(c);
  if (dt <= 0.0) { return o; }
  let low: vec3i = (q + vec3i(1)) / 2 - vec3i(1);
  let part: vec3f = vec3f(0.75) - 0.5 * vec3f(q - (q / 2) * 2);
  var sum: f32 = 0.0;
  for (var j: i32 = 0; j < 8; j++) {
    let up: vec3i = vec3i(j & 1, (j >> 1u) & 1, j >> 2u);
    let one: vec3i = low + up;
    let by: vec3f = mix(vec3f(1.0) - part, part, vec3f(up));
    let sx: f32 = select(1.0, ${edge}, one.x < 0 || one.x > ${a2.n - 1});
    let sy: f32 = select(1.0, ${edge}, one.y < 0 || one.y > ${a2.n - 1});
    let sz: f32 = select(1.0, ${edge}, one.z < 0 || one.z > ${a2.n - 1});
    sum = sum + by.x * by.y * by.z * sx * sy * sz * ${cellAt(cg, 'one')}.x;
  }
  return vec4f(o.x + sum, o.yzw);`; },
  // Every face loses the difference in pressure across it: then as much flows into a cell as out of it.
  even: (c, a, xg = c.grid + '_p') => { c.read(xg); return `${flowCell(c, a)}  let f: vec4f = ${c.grid}Raw(c);
  if (dt <= 0.0) { return f; }
  let o: f32 = ${xg}Raw(c).x;
${AXES.map(([x, e]) => `  var lo${x}: f32 = 0.0;
  if (q.${x} > 0) { lo${x} = ${cellAt(xg, `q - ${e}`)}.x; }
`).join('')}${walled(c) ? `${openFaces(c, a, `${c.grid}_pRaw(c).w`)}  let less: vec3f = (vec3f(o) - vec3f(lox, loy, loz)) / h;
  return vec4f(f.xyz - less * ceil(vec3f(ax0, ay0, az0)), f.w);` : '  return vec4f(f.xyz - (vec3f(o) - vec3f(lox, loy, loz)) / h, f.w);'}`; },
  whirl: (c, a) => { const g = c.grid; c.read(g); return `${flowCell(c, a)}${AXES.map(([x, e]) => `  let d${x}: vec3f = (${cellAt(g, `q + ${e}`)}.xyz - ${cellAt(g, `q - ${e}`)}.xyz) / (2.0 * h.${x});
`).join('')}  let w: vec3f = vec3f(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x);
  return vec4f(w, length(w));`; },
};
// The same beside walls: only what goes through the open part of a face counts, and a wall that moves pushes with the rest.
// Where a room is closed all around nothing holds the pressure in place, so it leaks away a little.
function pileWalls(c, a) {
  const g = c.grid;
  return `${wallLines(c)}  let last: vec4f = ${g}_pRaw(c);
  let here: f32 = ${WALLED}.0 + clamp(wall / wide1, -40.0, 40.0);
  let gaps0: vec3f = vec3f(${AXES.map(([x, e]) => `${c.vol('world')}(at - vec3f(${e}) * h).x`).join(', ')}) / wide1;
  let gaps1: vec3f = vec3f(${AXES.map(([x, e]) => `${c.vol('world')}(at + vec3f(${e}) * h).x`).join(', ')}) / wide1;
  let own: vec3f = vec3f(wall / wide1);
  let a0: vec3f = clamp(0.5 * (own + mix(own, gaps0, vec3f(min(q, vec3i(1))))) + 0.5, vec3f(0.0), vec3f(1.0));
  let a1: vec3f = clamp(0.5 * (own + mix(own, gaps1, vec3f(min(vec3i(${a.n - 1}) - q, vec3i(1))))) + 0.5, vec3f(0.0), vec3f(1.0));
  var sum: f32 = dot((on * a1 - o * a0) / h, vec3f(1.0));
  if (distance(a0, a1) > 0.0) {
    let way: vec4f = ${wallWay(c)}(vec2f(0.0), at, wall, wide1, last.w, dt);
    sum = sum + dot(way.xyz * way.w * (a0 - a1) / h, vec3f(1.0));
  }
  return vec4f(last.x * 0.995, sum, clamp(${c.vol('source')}(at).x, -100000.0, 100000.0), here);`;
}
const WEB_ROUNDS = 64; // the rounds of the Desktop quality (compile.js)
const SOFT = '0.857142857';
// Rounds that each go another distance towards their answer wipe out the fine part of what is wrong faster than the same
// number of equal rounds (Chebyshev, over the part a coarser grid cannot see: 1/3 to 2 of a full round). Three of them
// leave 15% of it, three rounds of SOFT 36%. The long ones overshoot on their own; together they do not.
const cheb = (m) => Array.from({ length: m }, (_, k) => (1 / (7 / 6 - 5 / 6 * Math.cos(Math.PI * (2 * k + 1) / (2 * m)))).toFixed(6));
const STRIDES = cheb(3);
const smoke3d = {
  moves: true,
  group: 'Volume', title: 'Smoke 3D', also: ['3D Smoke', 'Pyro', 'Fluid', 'Smoke solver', 'Simulation', 'Steam', 'Fog', 'Volume Smoke', 'Simulate'],
  help: 'Smoke that moves in space: it wells up in the volume wired into "source" (a Shape 3D, letters from an Extrude, Points to Volume), rises, curls and fades. A source that moves takes the air along. ' +
    'Wire a Volume Render behind it, with the same box (the tab Box). Give "amount" keys to stop the smoke, and "speed" keys to freeze it while a Camera moves around it. ' +
    'It is worked out step by step, so its memory grows with "resolution": 128 has eight times the cells of 64.',
  in: [{ name: 'source', type: 'volume', help: 'where smoke comes from' },
    { name: 'world', type: 'volume', help: 'solid shapes the smoke flows around. One that moves pushes the smoke along. Make them at least two cells thick (see "resolution"), or smoke leaks through. Give the Volume Render the same in its "world" for the shadows' }],
  types: { out: 'volume' },
  params: { ...FLOW, resolution: { ...RES, live: '192', help: RES.help + '. Past 192 it is render only: the studio plays 192 on target Render, a render works it out in full (another size is another smoke, so the proxy differs)' }, ...BOX },
  state: {
    // What is drawn (the smoke with its flow, its heat and its colour) may be mixed with one step ago, for a render with motion blur.
    prec: 'f32', blends: ['', 't', 'u'],
    steps: (c0) => {
      const a = atlasOf(+c0.choice('resolution')), step = (to, name, more) => ({ to, size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }), body: (c) => FLOW_STEPS[name](c, a), ...more });
      const n = +c0.choice('resolution'), a2 = atlasOf(n / 2), coarse = (name, more) => ({ to: 'c', size: a2.size, atlas: (c) => ({ ...a2, box: boxOf(c) }), body: (c) => (name === 'gather' ? FLOW_STEPS.gather(c, a, a2) : FLOW_STEPS.press(c, a2, c.grid + '_c')), ...more });
      // "two sizes": most of the rounds on a grid twice as coarse, and a quarter of them on the grid itself.
      // On the Web target as many rounds as on Desktop: with the 32 of its quality the pressure is not worked out far
      // enough, and a flame that rises on Desktop is blown to one side on a phone.
      const all = c0.level === 'low' ? { times: WEB_ROUNDS } : { repeat: true }, part = c0.level === 'low' ? { times: WEB_ROUNDS / 4 } : { repeat: 0.25 };
      // "pyramid": the same on every size down to about ten cells. What is left of the piling up is handed down from size
      // to size, the smallest box is solved in all the rounds, and on the way back up every size adds what the one below
      // found and smooths it in a few rounds (a V-cycle that starts from the pressure of the step before).
      const narrow = c0.choice('pressure') === 'pyramid' && !walled(c0);
      const pyramid = () => {
        const few = c0.level === 'low' ? { times: WEB_ROUNDS / 16 } : { repeat: 1 / 16 }, twice = c0.level === 'ultra' ? { times: 2 } : null;
        // Without walls the pressure has a grid of its own, "x", with one number per cell (beside walls a round also
        // needs how open the cells around it are, which is in "p").
        const ls = [{ a, g: narrow ? 'x' : 'p', ...(narrow ? { prec: 'r32' } : null) }];
        for (let m = n / 2, k = 1; Number.isInteger(m) && m >= 8; m /= 2, k++) ls.push({ a: atlasOf(m), g: k > 1 ? 'c' + k : 'c' });
        const on = (l, body, more) => ({ to: l.g, size: l.a.size, atlas: (c) => ({ ...l.a, box: boxOf(c) }), body, ...(l.prec ? { prec: l.prec } : null), ...more }), name = (c, l) => c.grid + '_' + l.g;
        const press = (k, soft, more) => on(ls[k], (c) => (narrow && !k ? FLOW_STEPS.press(c, a, c.grid + '_p', soft, '0.0', c.grid + '_x') : FLOW_STEPS.press(c, ls[k].a, name(c, ls[k]), soft, edgeOf(k))), more);
        // The rounds that smooth: on the grid itself, where a round costs the most, a few rounds that each go another distance
        // (STRIDES); on the coarse sizes, which cost next to nothing, plain soft rounds.
        const smooth = (k) => (k ? [press(k, SOFT, few)] : STRIDES.map((w) => press(0, w, twice)));
        const down = ls.slice(1).map((l, k) => [...smooth(k), on(l, (c) => (narrow && !k ? FLOW_STEPS.gather(c, a, l.a, c.grid + '_p', '0.0', c.grid + '_x') : FLOW_STEPS.gather(c, ls[k].a, l.a, name(c, ls[k]), edgeOf(k))))]).flat();
        const up = ls.slice(0, -1).map((l, k) => [on(l, (c) => FLOW_STEPS.lift(c, l.a, ls[k + 1].a, name(c, l), name(c, ls[k + 1]), edgeOf(k + 1).replace(' * o.x', ''))), ...smooth(k)]).reverse().flat();
        return [...down, press(ls.length - 1, SOFT, all), ...up];
      };
      const solve = c0.choice('pressure') === 'pyramid' ? pyramid() : c0.choice('pressure') === 'two sizes' ? [coarse('gather'), coarse('press', all), step('p', 'spread'), step('p', 'press', part)] : [step('p', 'press', all)];
      return [...(hot(c0) ? [step('t', 'warm')] : []), ...(dyed(c0) ? [step('u', 'dye')] : []), ...(crisp(c0) ? [step('a', 'carry')] : []), step('', 'move'), step('p', 'pile'), ...solve, narrow ? { ...step('', 'even'), body: (c) => FLOW_STEPS.even(c, a, c.grid + '_x') } : step('', 'even'), step('w', 'whirl')];
    },
  },
  out: { out: () => '' },
  volume: {
    sdf: (c) => `${inBox(c)}  return vec4f((0.5 - ${c.grid}Vol(b).w) * size.y / ${c.choice('resolution')}.0 + length(p - b));`, // (about: smoke has no surface)
    density: (c) => `${inBox(c)}  if (distance(p, b) > 0.001) { return vec4f(0.0); }
  return vec4f(${c.grid}Vol(b).w);`,
    velocity: (c) => `${inBox(c)}  return vec4f(${c.grid}Vol(b).xyz * U.cell, 0.0);`,
    color: (c) => { if (!dyed(c)) return '  return vec4f(0.0);'; c.read(c.grid + '_u'); return `${inBox(c)}  let d: vec4f = ${c.grid}_uVol(b);
  if (d.w < 0.00001) { return vec4f(0.0); }
  return vec4f(d.rgb / d.w, 1.0);`; },
    heat: (c) => { if (!hot(c)) return '  return vec4f(0.0);'; c.read(c.grid + '_t'); return `${inBox(c)}  if (distance(p, b) > 0.001) { return vec4f(0.0); }
  return vec4f(${c.grid}_tVol(b).x);`; },
  },
  keeps: (params, row) => (row === 'heat' ? params.heat === 'on' : row === 'color' ? params.tint === 'source' : true),
  uses: ['smoke around letters', 'a fire that lights a room'],
};

// ------------------------------------------------------------------ detail that travels with the smoke
// A coarse smoke gets fine structure from a noise. A noise that stands still in space would swim through the smoke, so
// the noise is looked up where the smoke came from: two grids hold, for every cell, how far what is there now has
// travelled since the grid was last renewed (xyz, in cells of the canvas), carried along by the row "velocity". Such a
// map stretches the longer it runs, so it is renewed every "hold" seconds, and there are two of them, half a turn
// apart: each fades in after it is renewed and out before the next time, and the other one covers for it. In w a map
// keeps how far it is stretched there (0: not at all, 1: twice): a noise that is pulled out too far would turn into
// fine hatching, so its finest layers are left out there. A grid of one cell, "k", keeps the clock, counted in holds
// (up to 64, then again from 0): it stands still when "speed" is 0.
const DETAIL_TURN = 64;
const detailStep = (c) => `  let dt: f32 = U.dt * max(${c.u('speed')}, 0.0);
  let turn: f32 = dt / max(${c.u('hold')}, 0.05);
`;
const detailClock = (c) => `  let o: vec4f = ${c.grid}_kRaw(vec2i(0));
${detailStep(c)}  let clock: f32 = o.x + turn;
  return vec4f(clock - ${DETAIL_TURN}.0 * floor(clock / ${DETAIL_TURN}.0), 0.0, 0.0, 1.0);`;
const travel = (c, a, half) => { const g = c.grid + (half ? '_b' : ''), vel = c.vol('volume', 'velocity'), off = half ? '0.5' : '0.0'; c.read(c.grid + '_k'); return `${cellPlace(c, a)}  if (layer >= ${a.n}) { return vec4f(0.0); }
  let q: vec3i = vec3i(c - tile * ${a.n}, layer);
  let o: vec4f = ${g}Raw(c);
${detailStep(c)}  if (dt <= 0.0) { return o; }
  let clock: f32 = ${c.grid}_kRaw(vec2i(0)).x; // (already a step on)
  if (floor(clock + ${off}) > floor(clock - turn + ${off})) { return vec4f(0.0); } // renewed
  let back: vec3f = at - ${vel}(at).xyz / U.cell * dt;
  // How far the map is pulled out here: the longest of what one cell further along each axis has become.
  let h: vec3f = size / ${a.n}.0;
${AXES.map(([x, e]) => `  let d${x}: vec3f = (${cellAt(g, `q + ${e}`)}.xyz - ${cellAt(g, `q - ${e}`)}.xyz) / (2.0 * h.${x}) + vec3f(${e});
`).join('')}  return vec4f(${g}Vol(back).xyz + back - at, max(length(dx), max(length(dy), length(dz))) - 1.0);`; };
// SKIP (speed choice E, plan/speed-e-design-27-dec-2026.md): the turbulence moves a place along each axis at most
// 0.5 * (wa + wb) * both * 4 * push (pnoise is clamped to 0..1, so each part of na and nb is within 0.5; wa + wb = 1;
// "both" is at most sqrt(2)): less than 2.83 * push. Where there is no smoke within that reach, the density there is 0
// whatever the noise says, so the six noises can be left out and the picture is the same to the bit. Derived steps of 64
// blocks each way: "m" the most smoke in each block, asked at the places of the cells of the Smoke 3D behind it (the same
// box, "skip" is its resolution), so no cell of smoke falls between two places asked (the smoke between its cells is a
// mix of its cells); then "x", "y" and "n" the most of the blocks within the reach, one axis at a time.
const SKIP_N = 64, SKIP_ATLAS = atlasOf(SKIP_N);
const skipMost = (c, res) => { const sub = Math.max(1, Math.ceil(res / SKIP_N)) + 1; return `${cellPlace(c, SKIP_ATLAS)}  if (layer >= ${SKIP_N}) { return vec4f(0.0); }
  let s: vec3f = size / ${res}.0;
  let first: vec3f = at - size / ${SKIP_N}.0 * 0.5;
  var most: f32 = 0.0;
  let many: i32 = min(${sub ** 3}, i32(U.view.x) + ${sub ** 3});
  for (var k: i32 = 0; k < many; k++) {
    let i: vec3f = vec3f(f32(k % ${sub}), f32((k / ${sub}) % ${sub}), f32(k / ${sub * sub}));
    most = max(most, ${c.vol('volume', 'density')}(min(first + i * s, first + size / ${SKIP_N}.0)).x);
  }
  return vec4f(most);`; };
const SKIP_AXES = [['m', 'x', 'x', 'vec3i(1, 0, 0)'], ['x', 'y', 'y', 'vec3i(0, 1, 0)'], ['y', 'n', 'z', 'vec3i(0, 0, 1)']];
// (the reach in blocks along one axis: the push, and as far again as a cell of the smoke reaches into its neighbours)
const skipNear = (c, res, [from, , ax, e]) => { c.read(c.grid + '_' + from); return `${cellPlace(c, SKIP_ATLAS)}  if (layer >= ${SKIP_N}) { return vec4f(0.0); }
  let q: vec3i = vec3i(c - tile * ${SKIP_N}, layer);
  let r: i32 = i32(ceil(2.83 * max(${c.u('turbulence')}, 0.0) / (size.${ax} / ${SKIP_N}.0))) + ${Math.ceil(2 * SKIP_N / res) + 1};
  if (r > 8) { return vec4f(1.0); } // (a reach this long: never skip)
  var most: f32 = 0.0;
  let many: i32 = min(17, i32(U.view.x) + 17);
  for (var k: i32 = 0; k < many; k++) {
    let o: i32 = k - 8;
    let at: vec3i = q + ${e} * o;
    if (abs(o) > r || at.${ax} < 0 || at.${ax} > ${SKIP_N - 1}) { continue; }
    most = max(most, ${c.grid}_${from}Cell(at.xy, at.z).x);
  }
  return vec4f(most);`; };
const NODES_RES = RES.v;
// A Volume Detail right behind a Smoke 3D with the same box gets "skip" (above).
export function resolveDetailSkip(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const box = (n) => ['width', 'height', 'depth'].map((k) => n.params?.[k] ?? 100).join(',');
  let out = null;
  for (const id of Object.keys(nodes)) {
    const n = nodes[id];
    if (n.type !== 'volumedetail' || n.bypass || n.params?.skip) continue;
    const from = wires.find((w) => w.to[0] === id && w.to[1] === 'volume')?.from[0], src = nodes[from];
    if (src?.type !== 'smoke3d' || src.bypass || box(src) !== box(n)) continue;
    if (wires.some((w) => w.to[0] === id && w.to[1] === 'turbulence')) continue; // (a push that changes is not known to the steps of the smoke)
    out ??= { ...graph, nodes: { ...nodes } };
    out.nodes[id] = { ...n, params: { ...n.params, skip: String(src.params?.resolution ?? NODES_RES) } };
  }
  return out || graph;
}
const volumeDetail = {
  moves: true,
  group: 'Volume', title: 'Volume Detail', also: ['Upres', 'Simulation upres', 'Wavelet', 'Turbulence', 'Erode', 'Erosion', 'Wisps', 'Detail', 'Refine', 'Pyro'],
  help: 'Gives a coarse smoke fine structure: a noise eats wisps out of its edges, puts grain in its thick parts and pushes it about. The noise travels with the smoke (it follows the row "velocity" of the volume), so it does not swim. ' +
    'Wire it between a Smoke 3D and a Volume Render, with the same box (the tab Box). It is worked out for every place that is asked: a Cache with "keep" on density behind it, at 192 or 256, makes it much faster.',
  in: [{ name: 'volume', type: 'volume', help: 'the smoke: its density is refined, and its velocity says how the detail travels' }],
  types: { out: 'volume' },
  params: {
    erosion: { v: 0.7, min: 0, max: 2, help: 'how much the noise eats away where the smoke is thin: wisps and holes at the edges. Thick smoke stays' },
    core: { v: 0.5, min: 0.001, max: 20, soft: [0.02, 2], help: 'how thick smoke has to be to count as thick, and stay. Lower it for a thin haze, or the erosion eats all of it' },
    grain: { v: 0.5, min: 0, max: 2, help: 'how much the noise makes thick smoke thicker and thinner inside' },
    turbulence: { v: 0, min: 0, max: 400, soft: [0, 60], px: true, help: 'how far the noise pushes the smoke aside, in pixels: curls on the edge that the cells of the smoke are too coarse for (it costs as much again)' },
    scale: { v: 6, min: 0.2, max: 200, soft: [1, 30], help: 'how large the largest detail is, in % of the canvas height. About two cells of the smoke is where the smoke itself stops' },
    layers: { tab: 'Noise', v: '3', choice: ['1', '2', '3', '4', '5'], help: 'how many noises on top of each other, each half as large: more gives finer wisps and costs more. Finer than a cell of what reads it (a Cache) shows as grit' },
    seed: { tab: 'Noise', v: 0, min: 0, max: 1000, step: 1, help: 'another number is another noise' },
    hold: { tab: 'Motion', v: 1, min: 0.1, max: 30, soft: [0.3, 6], help: 'seconds the detail travels with the smoke before it is renewed. Longer lets the flow stretch it into streaks; shorter keeps it round, and under half a second it starts to swim' },
    speed: { tab: 'Motion', v: 1, min: 0, max: 2, help: 'how fast time goes for the detail: give it what "speed" of the smoke has, so both freeze together' },
    resolution: { ...RES, v: '64', help: 'how many cells the map has that says where the smoke came from. It is smooth, so half the cells of the smoke is enough' }, ...BOX,
    // (put on before compiling by resolveDetailSkip, for a Detail right behind a Smoke 3D in the same box: see SKIP)
    skip: { hidden: true, late: true, port: false, v: 'off', choice: ['off', ...RES.choice], help: 'whether a place far from any smoke is told at once that it is empty, without the noise: the resolution of the Smoke 3D right before it' },
  },
  state: {
    prec: 'f32',
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')); return [{ to: 'k', size: [1, 1], body: (c) => detailClock(c) }, ...[false, true].map((half) => ({ to: half ? 'b' : '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }), body: (c) => travel(c, a, half) })),
      ...(c0.choice('skip') !== 'off' ? [{ to: 'm', derived: true, size: SKIP_ATLAS.size, atlas: (c) => ({ ...SKIP_ATLAS, box: boxOf(c) }), body: (c) => skipMost(c, +c0.choice('skip')) },
        ...SKIP_AXES.map((w) => ({ to: w[1], derived: true, size: SKIP_ATLAS.size, atlas: (c) => ({ ...SKIP_ATLAS, box: boxOf(c) }), body: (c) => skipNear(c, +c0.choice('skip'), w) }))] : [])]; },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    density: (c) => {
      if (!c.wired('volume')) return '  return vec4f(0.0);';
      const g = c.grid, rho = c.vol('volume', 'density'), L = +c.choice('layers'); c.read(g + '_b'); c.read(g + '_k'); c.lib('noises');
      // The noise at a place of one of the two maps: q is the place the smoke came from, in sizes of the detail.
      const place = (m, k) => `(p + ${m}.xyz - vec3f(U.grid * 0.5, 0.0)) / wide + vec3f(500.0 + ${c.u('seed')} * 17.0, 500.0, 500.0) + floor(clock + ${k}) * vec3f(7.31, 3.17, 5.93) + ${k} * 40.0`;
      const fbm = (name, q, m) => `  var ${name}: f32 = 0.0;
  {
    var q: vec3f = ${q};
    var w: f32 = 0.5;
    var fine: f32 = (1.0 + max(${m}.w, 0.0)) / ${flt2(2 ** (L - 1))}; // how fine this layer has become, against the finest that is wanted
    for (var k: i32 = 0; k < many; k++) {
      let some: f32 = clamp(2.0 - fine, 0.0, 1.0);
      if (some <= 0.0) { break; }
      ${name} = ${name} + (pnoise(q) - 0.5) * w * some;
      q = q * 2.03 + vec3f(17.3, 9.1, 5.7);
      w = w * 0.5;
      fine = fine * 2.0;
    }
  }
`;
      const skip = c.choice('skip') !== 'off' ? (c.read(g + '_n'), `  if (distance(p, b) <= 0.0 && ${c.u('turbulence')} > 0.0) {
    let blk: vec3i = clamp(vec3i(floor((p - lo) / size * ${SKIP_N}.0)), vec3i(0), vec3i(${SKIP_N - 1}));
    if (${g}_nCell(blk.xy, blk.z).x <= 0.0) { return vec4f(0.0); } // (no smoke within the push: what the noise would find, at no cost)
  }
`) : '';
      return `${inBox(c)}${skip}  let ma: vec4f = ${g}Vol(b);
  let mb: vec4f = ${g}_bVol(b);
  let clock: f32 = ${g}_kRaw(vec2i(0)).x;
  let wa: f32 = 1.0 - abs(2.0 * fract(clock) - 1.0);
  let wb: f32 = 1.0 - wa;
  let both: f32 = 1.0 / sqrt(wa * wa + wb * wb); // two noises mixed are flatter than one: this keeps the contrast
  let wide: f32 = max(${c.u('scale')} * ${UNIT}, 0.0001);
  var at: vec3f = p;
  let push: f32 = ${c.u('turbulence')};
  if (push > 0.0) {
    let qa: vec3f = (${place('ma', '0.0')}) * 0.5;
    let qb: vec3f = (${place('mb', '0.5')}) * 0.5;
    let na: vec3f = vec3f(pnoise(qa), pnoise(qa + vec3f(31.7, 0.0, 11.3)), pnoise(qa + vec3f(0.0, 57.3, 23.9))) - 0.5;
    let nb: vec3f = vec3f(pnoise(qb), pnoise(qb + vec3f(31.7, 0.0, 11.3)), pnoise(qb + vec3f(0.0, 57.3, 23.9))) - 0.5;
    at = p + (na * wa * clamp(2.0 - (1.0 + max(ma.w, 0.0)) / 3.0, 0.0, 1.0) + nb * wb * clamp(2.0 - (1.0 + max(mb.w, 0.0)) / 3.0, 0.0, 1.0)) * both * 4.0 * push;
  }
  let base: f32 = max(${rho}(at).x, 0.0);
  if (base <= 0.0) { return vec4f(0.0); }
  let many: i32 = min(${L}, i32(U.view.x) + ${L});
${fbm('sa', place('ma', '0.0'), 'ma')}${fbm('sb', place('mb', '0.5'), 'mb')}  let n: f32 = clamp(0.5 + (sa * wa + sb * wb) * both * ${(1.7 / (1 - 0.5 ** L)).toFixed(3)}, 0.0, 1.0);
  // Thin smoke goes where the noise is high, thick smoke stays: "full" is how thick it is, from 0 to 1.
  let full: f32 = 1.0 - exp(-base / max(${c.u('core')}, 0.0001));
  let bite: f32 = n * max(${c.u('erosion')}, 0.0);
  let kept: f32 = clamp((full - bite) / max(1.0 - bite, 0.001), 0.0, 1.0) / max(full, 0.0001);
  return vec4f(base * kept * max(1.0 + ${c.u('grain')} * (1.0 - 2.0 * n), 0.0));`;
    },
  },
  uses: ['a coarse plume with fine wisps', 'a smooth cloud with a ragged edge'],
};

// ------------------------------------------------------------------ points that add up in a volume
const pointsToDensity = {
  group: 'Volume', title: 'Points to Density', also: ['Scatter', 'Splat', 'Smoke', 'Dust', 'Particles to grid', 'Rasterize points', 'Fog'],
  help: 'Counts how many points are where, and gives that as a volume: where many points are close together it is thick, where there are few it is thin. Every point adds to the cells around it, and what it adds is always the same in total. ' +
    'Look at it with a Volume Render, as dust or smoke. It also holds how fast the points move there. For a solid shape out of points, use Points to Volume.',
  in: [{ name: 'points', type: 'points', help: 'the points; z is their depth, so a Camera does not go in front of this node but into the Volume Render behind it' }],
  types: { out: 'volume' },
  params: {
    amount: { v: 1, min: 0, max: 1000, soft: [0, 10], help: 'how much every point adds. At 1 it is as thick as full smoke where there is one point in every cube of 1% of the canvas height' },
    resolution: RES, ...BOX,
  },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')); return [{ to: '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }), count: 'points', per: 27,
      point: (c) => `  return ${c.pts('points')}(i);`,
      // In every cell: x how many points, and yzw their speeds added up.
      scatter: (c) => `${boxOf(c)}${shareOf(a)}  var s: Splat;
  s.pos = vec4f(f32(at.z % ${a.cols} * ${a.n} + at.x), f32(at.z / ${a.cols} * ${a.n} + at.y), select(0.0, 1.0, inside && q.size > 0.0 && q.age >= 0.0), 0.0);
  s.col = vec4f(1.0, q.vel) * w;
  s.fw = 0.0;
  return s;` }]; },
  },
  out: { out: () => '' },
  volume: {
    // Points per cube of 1% of the canvas height, whatever the size of the cells.
    density: (c) => `${inBox(c)}  if (distance(p, b) > 0.001) { return vec4f(0.0); }
  let cell: vec3f = size / (${c.choice('resolution')}.0 * ${UNIT});
  return vec4f(${c.grid}Vol(b).x * ${c.u('amount')} / (cell.x * cell.y * cell.z));`,
    velocity: (c) => `${inBox(c)}  let v: vec4f = ${c.grid}Vol(b);
  return vec4f(v.yzw / max(v.x, 0.00001), 0.0);`,
    sdf: (c) => `${inBox(c)}  return vec4f((0.5 - ${c.grid}Vol(b).x) * size.y / ${c.choice('resolution')}.0 + length(p - b));`, // (about: a cloud of points has no surface)
  },
};

// ------------------------------------------------------------------ points that collide with a volume
// For Point Collide with a wire into "volume". weighs: the text of nodes.js for the weight of a node.
export const collideVolume = (c, weighs, some, hit = null) => { // hit: the code that keeps how hard it hit (Point Collide "hits")
  const sdf = c.vol('volume'), sign = c.choice('keep') === 'inside' ? '-' : '';
  // A shape that moves by itself (c.moving): a point bounces off it as off a wall that moves, so what it hits is pushed
  // along, and with "carry" the points near it take its speed. Without one the kernel is as it was.
  const moves = c.moving('volume'), carry = moves && c.has('carry');
  return `  var q: Point = ${c.pts('points')}(i);
${hit ? hit.start : ''}  let at: vec3f = q.pos;
  let gap: f32 = ${sign}${sdf}(at).x - ${c.u('margin')};
${weighs(c)}${moves ? `  let wall: vec3f = ${c.vol('volume', 'velocity')}(at).xyz;
` : ''}${carry ? `  if (q.age >= 0.0) {
    let near: f32 = 1.0 - smoothstep(0.0, max(${c.u('reach')}, 0.001), max(gap, 0.0));
    q.vel = mix(q.vel, wall, clamp(${c.u('carry')}, 0.0, 1.0) * near${some ? ' * w' : ''});
  }
` : ''}  if (gap < 0.0 && q.age >= 0.0) {
    let e: vec2f = vec2f(0.5, -0.5);
    var n: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(at + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(at + vec3f(e.y, e.y, e.x)).x
      + vec3f(e.y, e.x, e.y) * ${sdf}(at + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(at + vec3f(e.x, e.x, e.x)).x;
    n = ${sign}n / max(length(n), 0.000001); // points out of where it may not be
    q.pos = at - n * gap${some ? ' * w' : ''};
    let into: f32 = dot(q.vel${moves ? ' - wall' : ''}, n);
    if (into < 0.0) {
${hit ? `      impact = -into${some ? ' * w' : ''};
` : ''}      let along: vec3f = q.vel${moves ? ' - wall' : ''} - n * into;
      q.vel = ${some ? 'mix(q.vel, ' : ''}${moves ? 'wall + ' : ''}along * ${c.u('slide')} - n * into * ${c.u('bounce')}${some ? ', vec3f(w))' : ''};
    }
  }
${hit ? hit.write : ''}  return q;`;
};

export const VOLUME_NODES = { shape3d, extrude, cloud, volumecombine: volumeCombine, volumedisplace: volumeDisplace, volumedamage: volumeDamage, volumedeform: volumeDeform, heightkept: heightKept, volumeslice: volumeSlice, volumesurface: volumeSurface, volumecache: volumeCache, pointstovolume: pointsToVolume, pointstodensity: pointsToDensity, smoke3d, volumedetail: volumeDetail, fluid3d: fluid3dNode({ atlasOf, RES, BOX }) };
