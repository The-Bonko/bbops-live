// bbops live — depth out of a picture, and what you do with a depth.
//
//   Live Depth         a model looks at any picture and says what is near and what is far (core/depths.js runs it)
//   Height to Normal   where a flat relief faces
//   Depth to Normal    where the surface faces, for a Shade; also turns a nearness into a depth in pixels
//   Depth to Points    a point for every place, in space
//   Depth of Field     what is out of focus gets blurry
//
// There are two kinds of depth, and a label on the wire says which one it is:
//
//   nearness   0 is the furthest place and 1 the nearest. What a model gives: it knows the order and the proportions,
//              not the distance. It goes evenly with one over the distance, as the sharpness of a lens does.
//   depth      how far something is from the camera, in CSS pixels, and 1e9 where nothing is (see shade.js)
//
// "near" and "far" lead from one to the other. They count in distances to the canvas: 1 lies in the canvas itself, so
// the same numbers do at every size. The last three nodes are plain kernels, and work on the depth of our own renders too.

import { LENS, NOTHING, VIEW_PARTS } from './shade.js';

const FAR = '100000000.0'; // in pixels: from here on there is nothing

const READS = { v: 'auto', choice: ['auto', 'nearness', 'depth'], help: 'what comes in: a nearness (0 is far, 1 is near: a Live Depth, or any picture as a height) or a depth in pixels (a Render Points, a Fluid Surface). "auto" goes by what the wire says it is' };
const NEAR = { v: 0.7, min: 0.05, max: 4, soft: [0.1, 1], help: 'how far away a nearness of 1 is: 1 is in the canvas, 0.5 is halfway between you and the canvas' };
const BACK = { v: 1.6, min: 0.1, max: 20, soft: [1, 5], help: 'how far away a nearness of 0 is: 1 is in the canvas, 2 is as far behind it as you are in front' };
const IN = { name: 'depth', type: 'mono', label: 'depth', default: `vec4f(${NOTHING})`, help: 'a nearness (a Live Depth) or a depth in pixels (a Render Points); see "reads"' };

const isDepth = (c) => (c.choice('reads') === 'auto' ? c.labelOf('depth') === 'depth' : c.choice('reads') === 'depth');
const ends = (c) => `  let nearBy: f32 = 1.0 / max(${c.u('near')}, 0.01);
  let farOff: f32 = 1.0 / max(${c.u('far')}, 0.01);
`;
// How far a place is from the camera, in cells.
const away = (c) => c.fn('away', 'f32', () => (isDepth(c) ? `  return ${c.in('depth')}.x / U.cell;` : `${ends(c)}  let lens: vec4f = ${LENS(c)};
  return lens.x / max(mix(farOff, nearBy, clamp(${c.in('depth')}.x, 0.0, 1.0)), 0.0001);`));
// Where that is, in front of the camera: from the middle of the picture, in cells.
const spot = (c, fan = `lens.z`) => { const far = away(c); return c.fn('spot', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  var gone: f32 = ${far}(p);
  if (gone * U.cell >= ${FAR}) { gone = lens.x; }
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(gone, 0.01 * lens.x), ${fan}), 0.0001), lens.x - gone);`); };
// Which way the surface faces. Across an edge the steep side says nothing about it, so the flatter side counts most.
const facing = (c, strength, reach, fan) => { const at = spot(c, fan); return c.fn('facing', 'vec3f', () => `  let e: f32 = max(${reach}, 0.5);
  let mid: vec3f = ${at}(p);
  let xa: vec3f = ${at}(p + vec2f(e, 0.0)) - mid;
  let xb: vec3f = mid - ${at}(p - vec2f(e, 0.0));
  let ya: vec3f = ${at}(p + vec2f(0.0, e)) - mid;
  let yb: vec3f = mid - ${at}(p - vec2f(0.0, e));
  // (nor does a place outside the canvas)
  let here: vec4f = vec4f(step(p.x + e, U.cells.x), step(0.0, p.x - e), step(p.y + e, U.cells.y), step(0.0, p.y - e)) + vec4f(0.000001);
  let w: vec4f = here / (vec4f(xa.z * xa.z, xb.z * xb.z, ya.z * ya.z, yb.z * yb.z) + 0.0001 * e * e);
  let bend: vec3f = vec3f(1.0, 1.0, ${strength});
  let dx: vec3f = (xa * w.x + xb * w.y) / (w.x + w.y) * bend;
  let dy: vec3f = (ya * w.z + yb * w.w) / (w.z + w.w) * bend;
  return normalize(cross(dx, dy) + vec3f(0.0, 0.0, 0.00001));`); };

const liveDepth = {
  group: 'Filter', title: 'Live Depth', also: ['Depth Anything', 'Depth estimation', 'AI', 'Model', 'Monocular depth', 'Z', 'Nearness'], mask: false, model: 'depth', panel: 'model',
  help: 'Sees depth in a flat picture: an Image, a Film In, a Camera In or anything else. "out" is a nearness: 1 is the nearest place and 0 the furthest. It knows the proportions and not the real distance. ' +
    'An AI model does it (Depth Anything V2 Small), on your own video card: no picture leaves this computer. It is downloaded once, after you press the button below. It needs WebGPU. ' +
    'Live it runs at its own pace and shows the newest depth it has; a render waits for the depth of every picture. The depths of a film are kept in this browser, so every picture of it is worked out once.',
  in: [{ name: 'source', type: 'color', help: 'the picture to look at' }],
  types: { out: { type: 'mono', label: 'nearness' }, picture: 'color' },
  params: {
    quality: { v: 'auto', fixed: true, choice: ['auto', 'fast', 'small', 'normal', 'fine'], help: 'how large the picture is that the model sees; larger shows finer shapes and takes longer. "auto" starts at normal and goes down when the computer cannot keep up; in a render it is always normal' },
    weights: { v: 'full', fixed: true, choice: ['full', 'light'], help: 'which file of the model: "full" is 50 MB, "light" is 19 MB and a little less precise, for a web page' },
    range: { v: 'steady', fixed: true, choice: ['steady', 'each picture'], help: 'what counts as the nearest and the furthest. "steady" keeps the same measure for the whole film, so the depth does not pump; "each picture" always uses all of 0 to 1' },
    rate: { v: 30, min: 1, max: 60, step: 1, wire: false, port: false, help: 'how many times per second at most, live; the rest of the video card is for the picture. A render does every picture' },
    smooth: { v: 0, min: 0, max: 2, soft: [0, 0.5], wire: false, port: false, help: 'lets the depth glide, in seconds: less flicker, and it lags behind what moves' },
    sync: { v: 'no', fixed: true, choice: ['no', 'yes'], help: 'for "picture": wait for the depth, so both are of the same moment. Live the picture then runs as fast as the depth does' },
    dw: { v: 0, hidden: true }, dh: { v: 0, hidden: true }, // the size of the depth, filled in when it is there
  },
  out: {
    out: (c) => { const at = c.depthMap(); return `  return vec4f(${at}(clamp(p / U.grid, vec2f(0.0), vec2f(1.0)), vec2f(${c.u('dw')}, ${c.u('dh')})).x);`; },
    picture: (c) => (c.choice('sync') === 'yes' ? `  return ${c.seenPicture()}(p);` : `  return ${c.in('source')};`),
  },
  uses: ['new light on a photo', 'a text that goes behind a person'],
};

const depthToNormal = {
  group: 'Filter', title: 'Depth to Normal', also: ['Normal map', 'Relief', 'Bump', 'Relight'], mask: false,
  help: 'Works out where a surface faces from how far away it is, so a Shade can light it. Wire a Live Depth into it and a photo gets new light. A nearness also becomes a "depth" in pixels here, for a Shade, a Surface or a Depth Composite. For a flat height, such as a Noise, there is Height to Normal.',
  in: [IN],
  types: { out: { type: 'color', label: 'normal' }, depth: { type: 'mono', label: 'depth' } },
  params: {
    reads: READS, near: NEAR, far: BACK,
    strength: { v: 1, min: 0, max: 10, soft: [0, 4], help: 'how strong the relief is in the normal: 1 is as the depth says, 0 is flat' },
    reach: { v: 6, min: 1, max: 60, soft: [1, 20], px: true, help: 'how far apart it compares, in pixels: more is smoother, and loses small shapes' },
  },
  out: {
    out: (c) => `  if (${away(c)}(p) * U.cell >= ${FAR}) { return vec4f(0.0); }
  return vec4f(${facing(c, c.u('strength'), c.u('reach'))}(p), 1.0);`,
    depth: (c) => `  let far: f32 = ${away(c)}(p) * U.cell;
  return vec4f(select(far, ${NOTHING}, far >= ${FAR}));`,
  },
  uses: ['a photo that a Shade can light', 'the slopes of a height map, for points that slide off'],
};

// The same for a height that lies in the canvas: no camera and no distance, so only how high and how far apart.
const heightToNormal = {
  group: 'Filter', title: 'Height to Normal', also: ['Normal map', 'Mono to normal', 'Bump', 'Relief', 'Emboss', 'Bump to normal', 'Curvature', 'Cavity', 'Edge wear', 'Height to curvature', 'Convexity', 'Dirt mask', 'Worn edges'], mask: false,
  help: 'Turns a height into a normal: which way every place of a relief faces. White is high. Wire a Noise, a Shape with a Blur or any grey picture into it, and what comes out into "normal" of a Shade, a Surface or a Light Cast. ' +
    'That is for a flat picture. To put a relief on a shape in space, wire the height itself into "reliefMap" of a Surface or a Shade: a normal takes the place of that of the shape. ' +
    'The outputs "edges" and "cavities" are masks of the relief itself, as a painter takes them from the maps of a mesh (Curvature, Cavity): where it bends out, as the rims of embossed letters whose paint wears off first, and where it lies low between higher ground, where dirt stays. ' +
    'For a solid in space the Surface Masks does the same.',
  in: [{ name: 'height', type: 'mono', help: 'how high every place stands, from 0 to 1' }],
  types: { out: { type: 'color', label: 'normal' }, edges: { type: 'mono', label: 'mask' }, cavities: { type: 'mono', label: 'mask' } },
  params: {
    relief: { v: 30, min: -1000, max: 1000, soft: [-100, 100], px: true, help: 'how high white stands above black, in pixels: more is steeper. Below 0 white goes in' },
    reach: { outs: ['out'], v: 3, min: 0.5, max: 60, soft: [1, 20], px: true, help: 'how far apart it compares, in pixels: more is smoother, and loses small shapes' },
    // (only while "edges" or "cavities" is read, so an older graph keeps its numbers)
    width: { late: true, outs: ['edges'], tab: 'Edges', v: 6, min: 0.5, max: 200, soft: [1, 40], px: true, help: 'edges: how far an edge reaches onto the flat next to it, in pixels. Bumps smaller than this do not count' },
    edge: { late: true, outs: ['edges'], tab: 'Edges', label: 'strength', v: 1, min: 0, max: 20, soft: [0, 4], help: 'edges: how quickly a rim is white. Higher also shows soft and rounded rims' },
    around: { late: true, outs: ['cavities'], tab: 'Cavities', v: 30, min: 1, max: 500, soft: [4, 120], px: true, help: 'cavities: how far around a place it looks for higher ground, in pixels: low finds cracks and grooves, high whole hollows' },
    cavity: { late: true, outs: ['cavities'], tab: 'Cavities', label: 'strength', v: 1.5, min: 0, max: 20, soft: [0, 4], help: 'cavities: how quickly a hollow is white' },
  },
  out: {
    out: (c) => `  let e: f32 = max(${c.u('reach')}, 0.25);
  let up: vec2f = vec2f(${c.in('height', 'p + vec2f(e, 0.0)')}.x - ${c.in('height', 'p - vec2f(e, 0.0)')}.x, ${c.in('height', 'p + vec2f(0.0, e)')}.x - ${c.in('height', 'p - vec2f(0.0, e)')}.x) * ${c.u('relief')} / (2.0 * e);
  return vec4f(normalize(vec3f(-up, 1.0)), 1.0);`,
    // Over a rim the place stands higher than the mean of the eight around it, on a flat side the two are the same.
    edges: (c) => `  let w: f32 = max(${c.u('width')}, 0.25);
  let here: f32 = ${c.in('height')}.x;
  let d: f32 = w * 0.70710678;
  let ring: f32 = ${['w, 0.0', '-w, 0.0', '0.0, w', '0.0, -w', 'd, d', '-d, d', 'd, -d', '-d, -d'].map((o) => `${c.in('height', `p + vec2f(${o})`)}.x`).join(' + ')};
  return vec4f(clamp((here - ring * 0.125) * abs(${c.u('relief')}) / w * 2.0 * ${c.u('edge')}, 0.0, 1.0));`,
    // How far the ground around rises above the place, as a slope towards it, in eight ways and at three distances. Each
    // ring is turned a little against the one before, so a sharp shape does not leave copies of itself in the mask.
    cavities: (c) => `  let r: f32 = max(${c.u('around')}, 0.5);
  let here: f32 = ${c.in('height')}.x;
  var shut: f32 = 0.0;
  // (a number of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loop out)
  let rounds: i32 = min(3, i32(U.view.x) + 3);
  for (var k: i32 = 1; k <= rounds; k++) {
    let far: f32 = r * f32(k) / 3.0;
    let a: f32 = f32(k) * 0.2617994;
    let e: vec2f = vec2f(cos(a), sin(a)) * far;
    let f: vec2f = vec2f(-e.y, e.x);
    let g: vec2f = (e + f) * 0.70710678;
    let h: vec2f = (f - e) * 0.70710678;
    let ring: f32 = ${['e', '-e', 'f', '-f', 'g', '-g', 'h', '-h'].map((o) => `max(${c.in('height', `p + ${o}`)}.x - here, 0.0)`).join(' + ')};
    shut = shut + clamp(ring * 0.125 * abs(${c.u('relief')}) / far, 0.0, 1.0) / 3.0;
  }
  return vec4f(clamp(shut * ${c.u('cavity')}, 0.0, 1.0));`,
  },
  uses: ['a Noise as hammered metal in a Shade', 'letters with a raised edge in the light'],
};

const MOST = 65536; // as many as a block of points holds
const depthToPoints = {
  group: 'Points', title: 'Depth to Points', also: ['Point cloud', 'Pointcloud', 'Unproject', 'Scan', 'Lidar', 'Depth to 3D', 'Photo in 3D', 'Points from a photo'],
  help: 'Puts a point at every place of a depth, so a flat picture stands in space: look at it through a Camera. Wire the picture into "source" for its colours. The points face the way the surface does. ' +
    'With the depth of a Render Points the points land where those stood, whatever Camera it was seen through.',
  in: [IN, { name: 'source', type: 'color', help: 'the colours of the points; a place that is empty gets no point. Nothing wired: white' },
    { name: 'mask', type: 'mono', label: 'mask', help: 'where points may come: none where it is below 0.5' }],
  types: { out: 'points' },
  params: {
    count: { v: 20000, min: 1, max: MOST, step: 1, port: false, help: 'how many points at most, in even rows over the canvas' },
    size: { v: 3, min: 0.5, max: 100, soft: [0.5, 20], px: true, help: 'radius of a point, in pixels' },
    reads: READS, near: NEAR, far: BACK,
    spread: { v: 'straight', choice: ['straight', 'as a lens'], help: '"straight" puts every point right behind its place in the picture, a relief. "as a lens" spreads what is far, as it was in front of the camera that took the picture: through a Camera that looks straight ahead you then see the picture itself. The depth of a Render Points through a Camera always goes back to where it was' },
  },
  count: (get) => Math.min(MOST, Math.max(1, Math.round(get('count')))),
  out: { out: (c) => {
    const cam = c.wired('row0'), fan = !cam && c.choice('spread') === 'as a lens' ? '1.0' : 'lens.z';
    const far = away(c), at = spot(c, fan), face = facing(c, '1.0', '2.0', fan);
    return `  let n: f32 = clamp(floor(${c.u('count')} + 0.5), 1.0, ${MOST}.0);
  let cols: f32 = clamp(floor(sqrt(n * U.grid.x / U.grid.y)), 1.0, n);
  let rows: f32 = max(floor(n / cols), 1.0);
  let k: f32 = f32(i);
  let cy: f32 = floor((k + 0.5) / cols);
  let place: vec2f = (vec2f(k - cy * cols, cy) + 0.5) / vec2f(cols, rows) * U.grid;
  let col: vec4f = ${c.wired('source') ? c.in('source', 'place') : 'vec4f(1.0)'};
  let there: bool = cy < rows - 0.5 && ${far}(place) * U.cell < ${FAR} && col.a > 0.001${c.wired('mask') ? ` && ${c.in('mask', 'place')}.x >= 0.5` : ''};
  var at: vec3f = ${at}(place);
  var nrm: vec3f = ${face}(place);
${cam ? `${VIEW_PARTS.slice(1).map((r) => `  let ${r}: vec4f = ${c.in(r, 'U.grid * 0.5')};\n`).join('')}  // Back out of the camera, into the world.
  let v: vec3f = at - vec3f(row0.w, row1.w, row2.w);
  at = row0.xyz * v.x + row1.xyz * v.y + row2.xyz * v.z;
  nrm = row0.xyz * nrm.x + row1.xyz * nrm.y + row2.xyz * nrm.z;
` : ''}  var q: Point = mkPoint(vec3f(U.grid * 0.5 + at.xy, at.z), 0.0, vec3f(0.0), 0.0, col, select(0.0, ${c.u('size')}, there), 0.0, k, 0.0);
  q.nrm = nrm;
  return q;`;
  } },
  uses: ['a portrait made of dots in space', 'a relief of a height map'],
};

// The blur of a lens goes evenly with the difference in nearness to what is sharp.
const nearness = (c, at) => (isDepth(c) ? `${ends(c)}  let lens: vec4f = ${LENS(c)};
  let n: f32 = clamp((lens.x * U.cell / max(${c.in('depth', at)}.x, 0.001) - farOff) / max(nearBy - farOff, 0.0001), 0.0, 1.0);
` : `  let n: f32 = clamp(${c.in('depth', at)}.x, 0.0, 1.0);\n`);
// What is sharp: the slider "focus", or with "focus on" on centre the nearness of what is in the middle of the picture, as
// a camera that focuses by itself. (worked out in every cell: one look at the depth, and no step of its own to keep it)
const focusOf = (c) => (c.choice('focusOn') === 'centre' ? `${c.fn('focusAt', 'f32', () => `${nearness(c, 'U.grid * 0.5')}  return n;`)}(p)` : c.u('focus'));
const bright = (c, s) => `(1.0 + ${c.u('highlights')} * 8.0 * pow(clamp(max(${s}.r, max(${s}.g, ${s}.b)), 0.0, 1.0), 6.0))`;
const TILE = 8, PART = 2; // the side of a tile, and of the small tiles in it, in cells
const depthOfField = {
  group: 'Filter', title: 'Depth of Field', also: ['DoF', 'Bokeh', 'Focus', 'Lens blur', 'Tilt shift', 'Defocus'],
  help: 'Blurs what is out of focus, as a camera lens does: "focus" says which distance is sharp. What is blurry in front runs over what is sharp behind it, and what is blurry behind stays behind. ' +
    'Wire a Live Depth into "depth" for a photo or a film, or the depth of a Render Points for points.',
  in: [{ name: 'source', type: 'color', help: 'the picture to blur' }, IN],
  types: { out: 'color', sharp: { type: 'mono', label: 'mask' } },
  params: {
    focus: { v: 0.8, min: 0, max: 1, help: 'what is sharp: 1 is the nearest place, 0 the furthest' },
    focusOn: { label: 'focus on', v: 'value', choice: ['value', 'centre'], help: '"value": what "focus" says. "centre": what is in the middle of the picture is sharp, as a camera that focuses by itself: turn the camera and the focus follows what you look at. "focus" does nothing then' },
    blur: { v: 60, min: 0, max: 300, soft: [0, 150], px: true, help: 'how wide the blur is, in pixels, at a place as far out of focus as near and far are apart' },
    sharp: { v: 0.05, min: 0, max: 1, soft: [0, 0.5], help: 'how deep the part is that stays sharp around the focus' },
    highlights: { v: 0, min: 0, max: 2, help: 'lets bright spots grow into discs of light' },
    reads: READS,
    near: { ...NEAR, help: 'only for a depth in pixels: the distance that counts as nearness 1. 1 is in the canvas' }, far: { ...BACK, help: 'only for a depth in pixels: the distance that counts as nearness 0. 1 is in the canvas' },
    samples: { v: '48', choice: ['24', '48', '96'], help: 'how many places it looks at for every pixel. The gaps between them are filled in afterwards; more gives rounder discs with a sharper rim, and costs more' },
  },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: [
      { to: 'c', full: 'one', body: (c) => `  return ${c.in('source')};` },
      // How blurry a place is, as a radius in pixels of the picture, and its nearness.
      { to: 'd', full: 'one', body: (c) => `${nearness(c)}  let off: f32 = max(abs(n - ${focusOf(c)}) - ${c.u('sharp')} * 0.5, 0.0);
  return vec4f(off * ${c.u('blur')} * U.cell * U.render.y / U.view.y, n, 0.0, 0.0);` },
      // The widest blur that reaches a tile of the picture. Nothing is looked for further away than that.
      // (first in small tiles, then those together: few large tiles that each look at a thousand pixels keep a video card waiting)
      { to: 'a', scale: PART, body: (c) => widestOf(c) }, { to: 't', scale: TILE, body: (c) => widestIn(c) }, { to: 'w', scale: TILE, body: (c) => reachOf(c) },
      { to: 'b', scale: PART, prec: 'f32', body: (c) => sharpOf(c) }, { to: 'u', scale: TILE, prec: 'f32', body: (c) => sharpIn(c) },
      { to: 'e', full: 'one', prec: 'f32', body: (c) => gather(c) },
      // The places it looked at lie apart, so a small bright spot comes out as a ring of copies. Three times over the gaps
      // between them, every time with a smaller disc: 48 x 12 x 12 x 12 places for the price of 84.
      { to: 'f', full: 'one', prec: 'f32', body: (c) => fill(c, 'e', 0) },
      { to: 'e', full: 'one', prec: 'f32', body: (c) => fill(c, 'f', 1) },
      { to: '', full: 'one', body: (c) => fill(c, 'e', 2) },
    ],
  },
  out: { out: (c) => `  return ${c.grid}At(p);`,
    sharp: (c) => `${nearness(c)}  return vec4f(1.0 - smoothstep(0.0, 0.1, abs(n - ${focusOf(c)}) - ${c.u('sharp')} * 0.5));` },
  uses: ['a macro look on small balls', 'a portrait with a soft background'],
};
const widest = (c) => `max(${focusOf(c)}, 1.0 - ${focusOf(c)}) * ${c.u('blur')} * U.cell * U.render.y / U.view.y`;
// How large a tile is in pixels of the picture, and how many there are.
const TILES = `  let tile: vec2f = U.render / U.grid * ${TILE}.0;
  let tiles: vec2i = vec2i(ceil(U.grid / ${TILE}.0));
`;
// The pixels of a small tile.
const PARTS = `  let part: vec2f = U.render / U.grid * ${PART}.0;
  let lo: vec2i = vec2i(floor(vec2f(c) * part));
  let hi: vec2i = min(vec2i(ceil((vec2f(c) + 1.0) * part)), vec2i(U.render));
`;
// The small tiles of a tile.
const INSIDE = `  let first: vec2i = c * ${TILE / PART};
  let last: vec2i = min(first + vec2i(${TILE / PART}), vec2i(ceil(U.grid / ${PART}.0)));
`;
// The largest radius in every small tile, and then in every tile. No place is skipped: a spot of one pixel counts.
const widestOf = (c) => { c.read(`${c.grid}_d`); return `${PARTS}  var most: f32 = 0.0;
  for (var y: i32 = lo.y; y < hi.y; y++) { for (var x: i32 = lo.x; x < hi.x; x++) { most = max(most, ${c.grid}_dRaw(vec2i(x, y)).x); } }
  return vec4f(most, 0.0, 0.0, 0.0);`; };
const widestIn = (c) => { c.read(`${c.grid}_a`); return `${INSIDE}  var most: f32 = 0.0;
  for (var y: i32 = first.y; y < last.y; y++) { for (var x: i32 = first.x; x < last.x; x++) { most = max(most, ${c.grid}_aRaw(vec2i(x, y)).x); } }
  return vec4f(most, 0.0, 0.0, 0.0);`; };
// The mean colour of what is sharp in a tile. The fourth number holds the alpha (whole) and how much is sharp (behind the point).
const sharpOf = (c) => { c.read(`${c.grid}_d`); c.read(`${c.grid}_c`); return `${PARTS}  var seen: vec4f = vec4f(0.0);
  var much: f32 = 0.0;
  var many: f32 = 0.0;
  for (var y: i32 = lo.y; y < hi.y; y++) { for (var x: i32 = lo.x; x < hi.x; x++) {
    let w: f32 = 1.0 - smoothstep(0.5, 2.0, ${c.grid}_dRaw(vec2i(x, y)).x);
    seen = seen + ${c.grid}_cRaw(vec2i(x, y)) * w;
    much = much + w;
    many = many + 1.0;
  } }
  seen = seen / max(much, 0.00001);
  return vec4f(seen.rgb, floor(clamp(seen.a, 0.0, 1.0) * 255.0 + 0.5) + min(much / max(many, 1.0), 0.99));`; };
const sharpIn = (c) => { c.read(`${c.grid}_b`); return `${INSIDE}  var seen: vec4f = vec4f(0.0);
  var much: f32 = 0.0;
  var many: f32 = 0.0;
  for (var y: i32 = first.y; y < last.y; y++) { for (var x: i32 = first.x; x < last.x; x++) {
    let s: vec4f = ${c.grid}_bRaw(vec2i(x, y));
    let w: f32 = fract(s.w);
    seen = seen + vec4f(s.rgb, floor(s.w) / 255.0) * w;
    much = much + w;
    many = many + 1.0;
  } }
  seen = seen / max(much, 0.00001);
  return vec4f(seen.rgb, floor(clamp(seen.a, 0.0, 1.0) * 255.0 + 0.5) + min(much / max(many, 1.0), 0.99));`; };
// The largest radius that comes as far as this tile, or the one next to it (so it can be blended between tiles).
const reachOf = (c) => { c.read(`${c.grid}_t`); return `${TILES}  let side: f32 = min(tile.x, tile.y);
  let far: i32 = min(i32(ceil((${widest(c)}) / side)) + 1, 40);
  var most: f32 = 0.0;
  for (var y: i32 = max(c.y - far, 0); y <= min(c.y + far, tiles.y - 1); y++) { for (var x: i32 = max(c.x - far, 0); x <= min(c.x + far, tiles.x - 1); x++) {
    let r: f32 = ${c.grid}_tRaw(vec2i(x, y)).x;
    let away: vec2f = max(vec2f(abs(vec2i(x, y) - c)) - 2.0, vec2f(0.0));
    if (length(away) * side <= r) { most = max(most, r); }
  } }
  return vec4f(most, 0.0, 0.0, 0.0);`; };
const reachAt = (c) => { c.read(`${c.grid}_w`); const g = `${c.grid}_wRaw`; return `${TILES}  let tq: vec2f = (vec2f(c) + 0.5) / tile - 0.5;
  let t0: vec2i = vec2i(floor(tq));
  let tf: vec2f = fract(tq);
  let tl: vec2i = tiles - vec2i(1);
  let most: f32 = mix(mix(${g}(clamp(t0, vec2i(0), tl)).x, ${g}(clamp(t0 + vec2i(1, 0), vec2i(0), tl)).x, tf.x), mix(${g}(clamp(t0 + vec2i(0, 1), vec2i(0), tl)).x, ${g}(clamp(t0 + vec2i(1, 1), vec2i(0), tl)).x, tf.x), tf.y);
`; };
const AROUND = `  way = vec2f(way.x * -0.7373688 - way.y * 0.6754903, way.x * 0.6754903 - way.y * 0.7373688); // on by the golden angle
    let at: vec2i = clamp(c + vec2i(floor(way * r + 0.5)), vec2i(0), last);`;
// What was gathered stays apart from what is sharp at the pixel itself until the end. Otherwise the gaps in a blurry
// spot in front of something sharp could only be filled by blurring what is sharp too. The colour is in rgb. The fourth
// number holds three: the alpha (8 bits), how much of the pixel is covered (10) and how wide the blur of that is (6).
const PACK = (a, cover, wide) => `(floor(clamp(${a}, 0.0, 1.0) * 255.0 + 0.5) * 65536.0 + floor(clamp(${cover}, 0.0, 1.0) * 1023.0 + 0.5) * 64.0 + floor(sqrt(clamp(${wide}, 0.0, 1.0)) * 63.0 + 0.5))`;
// -> name: the colour times its cover, name_m: (cover, cover x radius)
const UNPACK = (name, v) => `let ${name}_h: f32 = floor(${v}.w / 65536.0);
    let ${name}_l: f32 = ${v}.w - ${name}_h * 65536.0;
    let ${name}_c: f32 = floor(${name}_l / 64.0);
    let ${name}_s: f32 = (${name}_l - ${name}_c * 64.0) / 63.0;
    let ${name}: vec4f = vec4f(${v}.rgb, ${name}_h / 255.0 * ${name}_c / 1023.0);
    let ${name}_m: vec2f = vec2f(${name}_c / 1023.0, ${name}_c / 1023.0 * ${name}_s * ${name}_s * scale);`;
// A disc of places around a pixel, on a spiral. Each gives its colour where its own blur reaches this pixel (after
// Dennis Gustafsson, 2018); one that lies further back never blurs over what is in front of it.
const gather = (c) => {
  const many = c.choice('samples'); c.read(`${c.grid}_c`); c.read(`${c.grid}_d`);
  return `${reachAt(c)}  let here: vec4f = ${c.grid}_dRaw(c);
  let mid: vec4f = ${c.grid}_cRaw(c);
  let scale: f32 = max(${widest(c)}, 0.001);
  let blurry: f32 = smoothstep(0.5, 2.0, here.x); // what is sharp stays out of it
  let last: vec2i = vec2i(U.render) - vec2i(1);
  var total: f32 = ${bright(c, 'mid')};
  var acc: vec4f = mid * total * blurry;
  var more: vec2f = vec2f(1.0, here.x) * total * blurry; // the cover, and the cover times the radius
  var way: vec2f = vec2f(1.0, 0.0);
  let gap: f32 = max(most * ${(0.9 / Math.sqrt(+many)).toFixed(4)}, 0.5);
  if (most >= 0.5) { for (var k: i32 = 0; k < ${many}; k++) {
    let r: f32 = sqrt((f32(k) + 0.5) / ${many}.0) * most;
  ${AROUND}
    let s: vec4f = ${c.grid}_cRaw(at);
    let d: vec4f = ${c.grid}_dRaw(at);
    var wide: f32 = d.x;
    if (d.y < here.y) { wide = min(wide, here.x * 2.0); }
    let edge: f32 = clamp(wide * 0.5, 0.5, gap);
    let m: f32 = smoothstep(r - edge, r + edge, wide) * step(0.5, wide);
    let w: f32 = ${bright(c, 's')};
    // Something sharp behind what is blurry shows through it: there the blur covers nothing, as far as it reaches.
    let part: f32 = more.y / max(more.x, 0.00001);
    let through: f32 = (1.0 - smoothstep(0.5, 2.0, d.x)) * max(1.0 - blurry, step(d.y, here.y - 0.0001)) * (1.0 - smoothstep(part - gap, part + gap, r));
    acc = acc + mix(acc / total * (1.0 - through), s, m) * w;
    more = more + mix(more / total * (1.0 - through), vec2f(1.0, d.x), m) * w;
    total = total + w;
  } }
  acc = acc / total;
  more = more / total;
  return vec4f(acc.rgb, ${PACK('acc.a / max(more.x, 0.00001)', 'more.x', 'more.y / max(more.x, 0.00001) / scale')});`;
};
// Over the gaps of the pass before, over what was gathered only; the last one puts what is sharp under it.
const FILL = 12;
const fill = (c, from, k) => {
  const apart = 1.77 / Math.sqrt(+c.choice('samples')) * 0.47 ** k, part = (apart * 0.92).toFixed(4); c.read(`${c.grid}_${from}`); c.read(`${c.grid}_d`); if (k === 2) { c.read(`${c.grid}_c`); c.read(`${c.grid}_u`); }
  return `${reachAt(c)}  let here: vec4f = ${c.grid}_dRaw(c);
  let scale: f32 = max(${widest(c)}, 0.001);
  let raw: vec4f = ${c.grid}_${from}Raw(c);
  ${UNPACK('mid', 'raw')}
  let last: vec2i = vec2i(U.render) - vec2i(1);
  let reach: f32 = most * ${part};
  let own: f32 = mid_m.y / max(mid_m.x, 0.00001);
  let gap: f32 = max(reach * ${(0.9 / Math.sqrt(FILL)).toFixed(4)}, 0.5);
  var acc: vec4f = mid;
  var more: vec2f = mid_m;
  var total: f32 = 1.0;
  var way: vec2f = vec2f(${Math.cos(k * 2 + 1).toFixed(4)}, ${Math.sin(k * 2 + 1).toFixed(4)});
  if (reach >= 0.5) { for (var k: i32 = 0; k < ${FILL}; k++) {
    let r: f32 = sqrt((f32(k) + 0.5) / ${FILL}.0) * reach;
  ${AROUND}
    let v: vec4f = ${c.grid}_${from}Raw(at);
    ${UNPACK('s', 'v')}
    var wide: f32 = max(s_m.y / max(s_m.x, 0.00001), own * (1.0 - s_m.x)); // what is empty there comes as far as our own blur
    if (${c.grid}_dRaw(at).y < here.y) { wide = min(wide, max(here.x * 2.0, own)); }
    wide = wide * ${[0.6, 0.4, 0.25][k]}; // a small blur next to a large one keeps its size
    let edge: f32 = clamp(wide * 0.5, 0.5, gap);
    let m: f32 = smoothstep(r - edge, r + edge, wide);
    acc = acc + mix(acc / total, s, m);
    more = more + mix(more / total, s_m, m);
    total = total + 1.0;
  } }
  acc = acc / total;
  more = more / total;
${k < 2 ? `  return vec4f(acc.rgb, ${PACK('acc.a / max(more.x, 0.00001)', 'more.x', 'more.y / max(more.x, 0.00001) / scale')});`
    : `  let clear: f32 = 1.0 - smoothstep(0.5, 2.0, here.x);
  var under: vec4f = ${c.grid}_cRaw(c) * clear;
  if (clear < 1.0 && more.x < 0.998) {
    // Behind a blurry spot nothing is known. What is sharp around it stands in for that, the nearest the most; if
    // nothing is near, or it lies in front, the blur itself goes on.
    var seen: vec4f = acc / max(more.x, 0.00001) * 0.0001;
    var much: f32 = 0.0001;
    if (here.y > ${focusOf(c)}) { for (var y: i32 = -4; y <= 4; y++) { for (var x: i32 = -4; x <= 4; x++) {
      let at: vec2i = t0 + vec2i(x, y);
      if (at.x < 0 || at.y < 0 || at.x > tl.x || at.y > tl.y) { continue; }
      let v: vec4f = ${c.grid}_uRaw(at);
      let away: f32 = length(vec2f(at) - tq);
      let edge: f32 = max(1.0 - away / 4.0, 0.0);
      let w: f32 = fract(v.w) * edge * edge / (away * away + 0.25);
      seen = seen + vec4f(v.rgb, floor(v.w) / 255.0) * w;
      much = much + w;
    } } }
    under = under + (1.0 - clear) * seen / much;
  }
  return under * (1.0 - more.x) + acc;`}`;
};

// A place on the screen as a place in space. The ray of that place is a + b * far, with far the depth along the way the
// camera looks: with a vanishing point it starts in the eye, without one it runs straight ahead.
const screenTo3d = {
  group: 'Points', title: 'Screen to 3D', also: ['Pointer in 3D', 'Mouse in 3D', 'Touch in 3D', 'Screen space', 'Unproject', 'Raycast', 'Ray', 'Pick', 'Cursor'], mask: false,
  help: 'Where a place on the screen lies in space: a ray from the Camera through "pos", and where it lands. Wire the "pos" of a Pointer or a Hand Tracker into it, and "x", "y" and "z" into the sliders of the same name of a Light, a Shape 3D or a Point Target (px, py and pz of a Point Force): that then stays under the pointer, however the Camera stands. ' +
    '"on" says where it lands: on a plane that faces the camera, on a level floor, or on what is seen there.',
  in: [{ name: 'pos', type: 'vector', help: 'the place on the screen, 0 to 1 (y downwards: the "pos" of a Pointer). Nothing wired: the middle' },
    { name: 'camera', type: 'camera', help: 'the Camera you look through; nothing wired: the one the depth was made with, or the camera of the project, or straight from the front' },
    { name: 'depth', type: 'mono', label: 'depth', help: 'for "what is there": the "depth" of a Render Points or a Volume Render. What follows the pointer must not be in it itself, or it climbs towards the camera' }],
  types: { x: 'value', y: 'value', z: 'value', hit: 'value' },
  params: {
    on: { v: 'facing plane', choice: ['facing plane', 'floor', 'what is there'], help: '"facing plane": a plane through the middle of the space that faces the camera. "floor": a level plane, for a Camera that looks down on it. "what is there": the surface that is seen at that place, from "depth"' },
    nearer: { show: { on: ['facing plane'] }, v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'moves the plane towards the camera, in % of the canvas height' },
    height: { show: { on: ['floor'] }, v: 100, min: -1000, max: 1000, soft: [0, 100], help: 'where the floor lies, in % of the canvas height, like the y of a shape: 100 is the bottom of the canvas, 50 the middle' },
  },
  out: (() => {
    // From the middle of the canvas, in cells; w is 1 where the ray lands.
    const land = (c) => c.fn('land', 'vec4f', () => {
      const on = c.choice('on'), cam = c.wired('row0'), q = c.wired('pos') ? `${c.in('pos', 'U.grid * 0.5')}.xy` : 'vec2f(0.5)';
      return `  let lens: vec4f = ${LENS(c)};
${VIEW_PARTS.slice(1).map((k, i) => `  let ${k}: vec4f = ${cam ? c.in(k, 'U.grid * 0.5') : `vec4f(${[0, 1, 2, 3].map((j) => (i === j ? '1.0' : '0.0')).join(', ')})`};\n`).join('')}  let at: vec2f = ${q};
  let s: vec2f = (at - 0.5) * U.grid / max(lens.y, 0.0001);
  let a: vec3f = vec3f(s * (1.0 - lens.z), lens.x) - vec3f(row0.w, row1.w, row2.w);
  let b: vec3f = vec3f(s * lens.z / lens.x, -1.0);
  let level: f32 = lens.x - row2.w; // how far the plane through the middle of the space is
  let close: f32 = 0.01 * lens.x;
  var far: f32 = level;
  var hit: f32 = 1.0;
${on === 'floor' ? `  let ground: f32 = (${c.u('height')} - 50.0) * 0.01 * U.grid.y;
  let slope: f32 = row0.y * b.x + row1.y * b.y + row2.y * b.z;
  let rest: f32 = ground - (row0.y * a.x + row1.y * a.y + row2.y * a.z);
  // Past the horizon there is no floor: then a place far away on it.
  far = 10.0 * lens.x;
  hit = 0.0;
  if (abs(slope) > 0.000001) { if (rest / slope > close && rest / slope < far) { far = rest / slope; hit = 1.0; } }
` : on === 'what is there' ? `${c.wired('depth') ? `  let there: f32 = ${c.in('depth', 'at * U.grid')}.x;
  if (there > 0.0 && there < ${FAR}) { far = there / U.cell; } else { hit = 0.0; }
` : '  hit = 0.0;\n'}` : `  far = level - ${c.u('nearer')} * 0.01 * U.grid.y;
`}  if (far < close) { far = close; hit = 0.0; }
  let v: vec3f = a + b * far;
  var w: vec3f = row0.xyz * v.x + row1.xyz * v.y + row2.xyz * v.z;
${on === 'floor' ? '  w.y = ground;\n' : ''}  return vec4f(w, hit);`;
    });
    return {
      x: (c) => `  return vec4f(50.0 + ${land(c)}(p).x / U.grid.x * 100.0);`,
      y: (c) => `  return vec4f(50.0 + ${land(c)}(p).y / U.grid.y * 100.0);`,
      z: (c) => `  return vec4f(${land(c)}(p).z / U.grid.y * 100.0);`,
      hit: (c) => `  return vec4f(${land(c)}(p).w);`,
    };
  })(),
  uses: ['a lamp that hangs under the pointer in a scene that turns', 'points in space drawn to a finger'],
};

export const DEPTH_NODES = { screento3d: screenTo3d, livedepth: liveDepth, depthtonormal: depthToNormal, heighttonormal: heightToNormal, depthtopoints: depthToPoints, depthoffield: depthOfField };
