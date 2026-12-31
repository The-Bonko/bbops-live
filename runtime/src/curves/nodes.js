// bbops live — the nodes of Curves.
//
// They are written like the nodes in graph/nodes.js (title, help, in, params, types), with
// one difference: instead of kernel text, an output of type "curves" has a function in
// "curves" that gives the shapes (see geometry.js), worked out in plain code:
//
//   curves  { out: (c) => shapes }
//           c.num(name)      a number: its slider, or the Value wired into it
//           c.choice(name)   c.colour(name) -> [r, g, b]
//           c.in(name)       the shapes wired into an input ([] when nothing is)
//           c.vec(name)      a vector input as [x, y], or null
//           c.back[i]        the first input as it was (see "back")
//           c.points(name)   the points wired into an input, as far as plain code knows them: { v, list, size }
//           c.say(text)      something is wrong, but there are curves: the node says so
//           c.file           what was read from the file of this node (SVG In)
//           c.view           [width, height] of the canvas in CSS pixels       c.env.time
//   back    (c) => [seconds]   also give the first input as it was that long ago
//   clocked (c) => true when the result changes by itself with the time
//
// Two nodes are bridges to the GPU: Rasterize (a picture) and Curves to Points. They have
// ordinary kernel text, which reads what run.js uploaded for them.

import { CORNERS, cornered } from '../graph/shapes.js';
import { along, bounds, cut, divide, ellipse, measure, morph, move, placing, polyline, rect, smooth, spread, transform, trim } from './geometry.js';
import { planRoutes, ROUTE_MOST } from '../graph/routeplan.js';
import { hitNode } from './hit.js';
import { inBlock, middleIn, within } from '../graph/layout.js';
import { vnoise } from './values.js';
import { fewer, outlines } from './trace.js';

const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const CURVES = { name: 'curves', type: 'curves', help: 'the curves to work on' };
const mixed = (a, b, t) => a + (b - a) * t;
// The shapes of a file in its place: in a block of a Layout, or at x and y with "size" as its height.
function inFrame(c, shapes, w, h) {
  if (c.choice('in')) { // in a block of a Layout
    const A = ['ax', 'ay', 'aw', 'ah'].map((q) => c.num(q)), high = c.choice('fit') === 'size' ? c.num('size') * 0.01 * A[3] : Math.min(A[3], A[2] * h / w), k = within(high, c.num('min'), c.num('max')) / h;
    const [x, y] = middleIn(A, k * w, k * h, c.choice('pin'), c.num('x'), c.num('y'));
    return transform(shapes, [k, 0, 0, k, x - k * w / 2, y - k * h / 2]);
  }
  const k = c.num('size') * 0.01 * c.view[1] / h;
  return transform(shapes, [k, 0, 0, k, c.num('x') * 0.01 * c.view[0] - k * w / 2, c.num('y') * 0.01 * c.view[1] - k * h / 2]);
}
export const TRACE_SIDE = { small: 160, normal: 320, large: 640 }; // the longest side of the picture a Trace looks at
const none = { out: () => '  return vec4f(0.0);' }; // never asked for: curves do not reach a kernel
// How the studio shows curves that lie on each other (the copies of a Curve Duplicate): every shape with a faint fill of its
// own colour and its outline, so each one can be read. width: of the outline, in the units of the shapes.
export function peek(shapes, width) {
  const solid = (q) => (q ? [q[0], q[1], q[2], 1] : [1, 1, 1, 1]);
  return shapes.map((s) => ({ ...s, fill: s.fill && [s.fill[0], s.fill[1], s.fill[2], (s.fill[3] ?? 1) * 0.08],
    line: { colour: solid(s.line?.colour || s.fill), width, cap: 'round', join: 'round' } }));
}
// The soft edge of a Rasterize ("edge": feather), learnt from the Rive Renderer: the edge is not blurred, its cover is worked
// out from the distance to the path. Across a straight edge a Gaussian blur of the shape is the normal distribution, Phi(-d / sigma),
// half covered on the edge; here it is that for every place, so it costs the same for every width. The colour outside the shape
// is the one on its nearest edge: a step back along the slope of the distance to just inside and a little
// further, in a fan of thirteen, so that where two edges are as near (the ridges of the distance) both are found and mixed. Corners round off a little
// more, and lines thinner than the feather stay brighter, than under a true blur. It is the outline of all shapes together that
// is feathered: where two shapes touch, the line between them stays sharp. "mask" stays the sharp shape: the distance is worked out from it.
function feathered(c) {
  const sheet = c.sheet();
  if (!c.wired('sdf')) return `  return ${sheet}At(p);`;
  const d = (o) => `${c.in('sdf', o)}.x`;
  return `  let sigma: f32 = max(${c.u('feather')} * 0.5, 0.5);
  let dt: f32 = ${d('p')} / U.cell;
  let g: vec2f = vec2f(${d('p + vec2f(1.5, 0.0)')} - ${d('p - vec2f(1.5, 0.0)')}, ${d('p + vec2f(0.0, 1.5)')} - ${d('p - vec2f(0.0, 1.5)')});
  let glen: f32 = length(g);
  let n: vec2f = select(vec2f(0.0), g / max(glen, 0.000001), glen > 0.000001);
  let r: f32 = select(0.0, dt * 1.2 + 1.5, dt > -1.5);
  var sum: vec4f = vec4f(0.0);
  var most: f32 = 0.0;
  for (var k: i32 = -6; k <= 6; k++) {
    let t: f32 = f32(k) * 0.15;
    let m: vec2f = vec2f(n.x * cos(t) - n.y * sin(t), n.x * sin(t) + n.y * cos(t));
    let s: vec4f = ${sheet}At(p - m * r);
    sum = sum + s;
    most = max(most, s.a);
  }
  let x: f32 = clamp(-dt / sigma, -8.0, 8.0);
  let cover: f32 = 0.5 + 0.5 * tanh(0.7978846 * (x + 0.044715 * x * x * x));
  let a: f32 = most * cover;
  return vec4f(sum.rgb / max(sum.a, 0.0001) * a, a);`;
}
const onPaths = (shapes, f) => shapes.map((s) => ({ ...s, paths: s.paths.flatMap(f) }));

// The Shape node as lines: its second output. A ring and a line are a single line with a thickness.
export function shapeCurves(c) {
  const [w, h] = c.view, at = c.vec('pos'), A = c.choice('in') ? ['ax', 'ay', 'aw', 'ah'].map((k) => c.num(k)) : null; // (A: the block of a Layout it stands in)
  let x = at ? at[0] * w : c.num('x') * 0.01 * w, y = at ? at[1] * h : c.num('y') * 0.01 * h, a = c.num('width') * 0.005 * h, b = c.num('height') * 0.005 * h;
  if (A) {
    const fill = c.choice('fit') === 'fill', W = fill ? A[2] : c.num('width') * 0.01 * A[3], H = fill ? A[3] : c.num('height') * 0.01 * A[3], k = within(H, c.num('min'), c.num('max')) / Math.max(H, 0.001);
    a = W * k / 2; b = H * k / 2;
    if (!at) [x, y] = middleIn(A, 2 * a, 2 * b, c.choice('pin'), c.num('x'), c.num('y'));
  }
  const kind = c.choice('shape'), white = [1, 1, 1, 1], lined = kind === 'ring' || kind === 'line';
  const path = kind === 'box' ? rect(-a, -b, 2 * a, 2 * b, clamp(c.num('round'), 0, 1) * Math.min(a, b)) : kind === 'line' ? polyline([-a, 0, a, 0], false) : ellipse(0, 0, a, b);
  return transform([{ paths: CORNERS[kind] ? cornered(kind, a, b, c.num) : [path], rule: CORNERS[kind] ? 'evenodd' : 'nonzero', fill: lined ? null : white, line: lined ? { colour: white, width: c.num('line'), cap: 'butt', join: 'miter' } : null }],
    placing(0, 0, c.num('turn'), 1, x, y));
}

// The place of every copy of a Duplicate: [x, y, angle], from the middle of the canvas.
const MOST = 5000; // copies
const POINTS_JOIN = 2000; // points a Points to Curves joins (a web looks at every pair)
function copies(c) {
  const [w, h] = c.view, kind = c.choice('pattern'), whole = (k) => Math.max(1, Math.round(c.num(k))), list = [];
  const gx = c.num('gapx') * 0.01 * h, gy = c.num('gapy') * 0.01 * h;
  if (kind === 'grid') {
    const nx = Math.min(whole('columns'), MOST), ny = Math.min(whole('rows'), Math.floor(MOST / nx));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) list.push([(i - (nx - 1) / 2) * gx, (j - (ny - 1) / 2) * gy, 0]);
    return list;
  }
  if (kind === 'points') return c.points('points').list.slice(0, MOST).flatMap((q, i) => (q ? [[q.x - w / 2, q.y - h / 2, (q.turn || 0) * 180 / Math.PI, i]] : []));
  const n = Math.min(whole('count'), MOST);
  if (kind === 'line') for (let i = 0; i < n; i++) list.push([(i - (n - 1) / 2) * gx, (i - (n - 1) / 2) * gy, 0]);
  else if (kind === 'ring') {
    const r = c.num('radius') * 0.01 * h, arc = c.num('arc'), step = arc / (Math.abs(arc) >= 360 ? n : Math.max(n - 1, 1));
    for (let i = 0; i < n; i++) { const a = i * step * Math.PI / 180; list.push([Math.sin(a) * r, -Math.cos(a) * r, i * step]); }
  } else {
    const path = c.in('along').flatMap((s) => s.paths)[0];
    if (path) for (let i = 0; i < n; i++) {
      const q = along(path, i / Math.max(path.closed ? n : n - 1, 1));
      list.push([q[0] - w / 2, q[1] - h / 2, q[2] * 180 / Math.PI]);
    }
  }
  return list;
}

// The number of a point by its name. "value" is the first column of numbers of a Table when none is called that.
const nameIn = (pts, name) => { const q = pts.find(Boolean); return name === 'value' && q && !(name in q) ? q.names?.[0] ?? name : name; };
// The copies on points: every one stands on its point, as large as a number of that point says.
const SIDES = { 'bottom or left': -1, middle: 0, 'top or right': 1 };
function onPoints(c, shapes, list) {
  const got = c.points('points'), pts = got.list, by = nameIn(pts, c.choice('by').trim()), way = c.choice('way'), side = SIDES[c.choice('stands')], corners = c.choice('corners') === 'keep', o = bounds(shapes);
  const num = (q) => (Number.isFinite(q?.[by]) ? q[by] : 0);
  if (by && pts.length && !pts.some((q) => q && Number.isFinite(q[by]))) c.say(`the points have no number "${by}"`);
  const full = c.num('full') || Math.max(...pts.map((q) => Math.abs(num(q))), 0) || 1;
  const room = c.num('room'), gap = got.gap ?? Math.min(...pts.slice(1).map((q, i) => (q && pts[i] ? Math.hypot(q.x - pts[i].x, q.y - pts[i].y) : Infinity))), tall = way === 'sideways' ? o.h : o.w;
  const k0 = room > 0 && tall > 0 && Number.isFinite(gap) ? room * gap / tall : 1;
  // Two ways that take their size from the point itself: a box around a block or a blob, and a bar from the axis of a Table to its point.
  if (way === 'their size') {
    if (pts.length && !pts.some((q) => q && Number.isFinite(q.width) && Number.isFinite(q.height))) c.say('the points have no numbers "width" and "height"');
    return list.map(([, , turn, i]) => { const q = pts[i], w = q.width || 0, h = q.height || 0, a = turn * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), kx = o.w ? w / o.w : 0, ky = o.h ? h / o.h : 0, m = corners ? Math.min(1, w / (o.w || 1), h / (o.h || 1)) : 0;
      const to = (d, all, had) => (corners ? Math.sign(d) * Math.max(0, all / 2 - (had / 2 - Math.abs(d)) * m) : 0);
      return shapes.map((z) => ({ ...z, paths: w > 0 && h > 0 ? z.paths.map((p) => move(p, (x, y) => { const dx = x - o.x, dy = y - o.y, u = corners ? to(dx, w, o.w) : dx * kx, v = corners ? to(dy, h, o.h) : dy * ky; return [q.x + u * ca - v * sa, q.y + u * sa + v * ca]; })) : [] })); });
  }
  if (way === 'from the axis') {
    if (pts.length && !pts.some((q) => q?.foot)) c.say('only the points of a Table have an axis');
    return list.map(([, , turn, i]) => { const { at, foot } = pts[i], dx = at && foot ? at[0] - foot[0] : 0, dy = at && foot ? at[1] - foot[1] : 0, long = Math.hypot(dx, dy), had = o.h * k0, a = Math.atan2(dx, -dy) + turn * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      const reach = (d) => (corners ? Math.sign(d) * Math.max(0, long / 2 - (had / 2 - Math.abs(d))) : had ? d * long / had : 0);
      return shapes.map((z) => ({ ...z, line: z.line && { ...z.line, width: z.line.width * k0 }, paths: long > 0.01 ? z.paths.map((p) => move(p, (x, y) => { const u = (x - o.x) * k0, v = reach((y - o.y) * k0); return [(at[0] + foot[0]) / 2 + u * ca - v * sa, (at[1] + foot[1]) / 2 + u * sa + v * ca]; })) : [] })); });
  }
  return list.map(([, , turn, i]) => {
    const q = pts[i], s = by ? num(q) / full : 1, k = way === 'both' ? k0 * Math.abs(s) : k0, up = way === 'up', long = (up ? o.h : o.w) * (way === 'both' ? k : Math.abs(s)), had = (up ? o.h : o.w) * k, flip = s < 0 && way !== 'both' ? -1 : 1;
    // Along the way it grows: "keep" leaves both ends as they are and only makes the middle longer.
    const reach = (d) => { const e = Math.abs(d); return Math.sign(d) * (way === 'both' || !had ? e : corners ? Math.max(0, long / 2 - (had / 2 - e)) : e * long / had); };
    // Its middle: on the point, or half its length away from it. (y runs downwards)
    const off = (up ? side : way === 'both' ? 0 : -side) * long / 2 * flip;
    const f = (x, y) => { const dx = (x - o.x) * k, dy = (y - o.y) * k; return way === 'both' ? [dx, dy] : up ? [dx, reach(dy) * flip + off] : [reach(dx) * flip + off, dy]; };
    const a = turn * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    return shapes.map((z) => ({ ...z, line: z.line && { ...z.line, width: z.line.width * k }, paths: long > 0 ? z.paths.map((p) => move(p, (x, y) => { const [u, v] = f(x, y); return [q.x + u * ca - v * sa, q.y + u * sa + v * ca]; })) : [] }));
  });
}
const inkOf = (q, colour) => q && [...colour, q[3]];

// What Curves to Points hands to the GPU: 3 texels per point, 256 points next to each other.
export const POINTS_W = 256, POINTS_MAX = 65536, TEXELS = 3;
// Fills data and says how many rows of texels hold something.
export function fillPoints(data, shapes, c) {
  const n = Math.min(Math.max(1, Math.round(c.num('count'))), POINTS_MAX), one = c.choice('paint') === 'one colour' ? [...c.colour('colour'), 1] : null;
  const paths = shapes.flatMap((s, shape) => s.paths.map((path) => ({ path, shape, total: measure(path).total, col: one || s.line?.colour || s.fill || [1, 1, 1, 1] })));
  const sum = paths.reduce((a, q) => a + q.total, 0), same = c.choice('divide') === 'same for every path', size = c.num('size'), shift = c.num('shift'), turns = c.choice('turn') === 'along';
  const row = POINTS_W * 4, at = (i) => ((i % POINTS_W) + Math.floor(i / POINTS_W) * TEXELS * POINTS_W) * 4;
  let i = 0, share = 0;
  paths.forEach((q, k) => {
    share += same ? 1 / paths.length : sum > 0 ? q.total / sum : 0;
    const till = k === paths.length - 1 ? n : Math.round(share * n), many = till - i;
    for (let j = 0; i < till; i++, j++) {
      let u = j / Math.max(q.path.closed ? many : many - 1, 1) + shift;
      if (u > 1 || u < 0) u -= Math.floor(u);
      const [x, y, a] = along(q.path, u), o = at(i), [r, g, b, cover] = q.col;
      data[o] = x; data[o + 1] = y; data[o + 2] = turns ? a : 0; data[o + 3] = size;
      data[o + row] = r * cover; data[o + row + 1] = g * cover; data[o + row + 2] = b * cover; data[o + row + 3] = cover;
      data[o + row * 2] = u; data[o + row * 2 + 1] = k; data[o + row * 2 + 2] = q.shape; data[o + row * 2 + 3] = a;
    }
  });
  for (; i < n; i++) { const o = at(i); data.fill(0, o, o + 4); data.fill(0, o + row, o + row + 4); data.fill(0, o + row * 2, o + row * 2 + 4); } // no curves: points of no size, no colour, nothing along (the buffer is shared)
  return Math.ceil(n / POINTS_W) * TEXELS;
}

const COPY = 'Copies'; // the section of a Duplicate with what changes from copy to copy
export const CURVE_NODES = {
  svgin: {
    group: 'Curves', title: 'SVG In', also: ['Import', 'Logo', 'Vector', 'Illustrator', 'File', 'Path'],
    help: 'An SVG file as curves, with its own fills and lines: a logo, an icon, a drawing. Text in the file has to be turned into outlines first; pictures, masks and filters are left out and a gradient becomes its first colour.',
    types: { out: 'curves' },
    params: {
      src: { v: '', text: true, file: '.svg,image/svg+xml', asset: true, help: 'the address of an SVG file, or choose a file' },
      x: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      size: { v: 60, min: 0, max: 400, soft: [0, 100], help: 'height of the drawing, in % of the canvas height' },
      ...inBlock(),
      fit: { placed: true, v: 'fill', choice: ['fill', 'size'], fixed: true, tab: 'Place', help: '"fill" is as large as fits in the mask. "size" uses "size", in % of the height of the mask' },
    },
    curves: { out: (c) => {
      if (!c.file) return [];
      return inFrame(c, c.file.shapes, c.file.w, c.file.h);
    } },
    out: none,
    uses: ['a logo that draws itself', 'a map whose roads are walls'],
  },
  trace: {
    traces: true,
    group: 'Curves', title: 'Trace', also: ['Outline', 'Contour', 'Vectorize', 'Image trace', 'Mask to curves', 'Picture to curves', 'Silhouette', 'Edge', 'Autotrace'],
    help: 'The outlines in a picture, as curves: everything brighter than "level" gets a closed line around it, holes too. So a Text on Curve writes along the edge of a blob or of a person cut out of a film, a Curve Trim draws a logo from a PNG, and an SVG of it can be saved. ' +
      'It looks at a small copy of the picture ("detail"), and the curves are those of the picture it has seen last: while it plays they can be a picture behind, in a render they are exact. A soft edge gives a smoother outline than a hard one.',
    uses: ['words along the outline of a moving blob', 'a logo from a PNG as curves, to draw on or to morph'],
    in: [{ name: 'source', type: 'mono', help: 'the picture: its first channel is looked at, as of a mask' }],
    types: { out: 'curves' },
    params: {
      level: { v: 0.5, min: 0.01, max: 0.99, help: 'how bright a place has to be to lie inside' },
      detail: { v: 'normal', choice: Object.keys(TRACE_SIDE), fixed: true, help: 'how large the copy is that it looks at: 160, 320 or 640 pixels on its longest side. More follows small shapes, and costs more' },
      smallest: { v: 2, min: 0, max: 100, soft: [0, 20], help: 'outlines narrower than this are left out, in % of the canvas height: the specks' },
      most: { v: 32, min: 1, max: 512, soft: [1, 64], step: 1, help: 'how many outlines at most, the largest first' },
      simplify: { v: 1, min: 0, max: 50, soft: [0, 10], help: 'how far the line may lie from the edge it found, in pixels: more gives fewer corners' },
      between: { v: 'smooth', choice: ['smooth', 'straight'], help: 'the line from corner to corner' },
      colour: { v: [1.0, 1.0, 1.0], help: 'what the shapes are filled with (a Curve Style after this gives a line)' },
    },
    curves: { out: (c) => {
      const f = c.file;
      if (!f) return [];
      const least = (c.num('smallest') / 100 * c.view[1] / f.k) ** 2, by = c.num('simplify') / f.k, line = c.choice('between') === 'smooth' ? smooth : polyline;
      const paths = outlines(f.value, f.w, f.h, c.num('level')).filter((o) => o.area >= least).slice(0, Math.max(1, Math.round(c.num('most'))))
        .map((o) => line(fewer(o.pts, by).map((q) => q * f.k), true));
      return paths.length ? [{ paths, fill: [...c.colour('colour'), 1], line: null, rule: 'evenodd' }] : [];
    } },
    out: none,
  },
  lottiein: {
    moves: true,
    group: 'Curves', title: 'Lottie In', also: ['Import', 'After Effects', 'Bodymovin', 'LottieFiles', 'Animated icon', 'Vector animation', 'Rive', 'JSON', 'dotLottie'],
    help: 'A Lottie animation as curves: what After Effects, Figma and LottieFiles write, as .json or .lottie. It moves by itself, or you say where it is: with "play: by hand" the slider "at" goes through it, so a hover, a scroll or a spring can drive it. ' +
      'Wire the "click" of a Button or a Curve Hit into "time" and it plays from its start at every click. Pictures, text, masks, mattes and effects in the file are left out, and this node says which.',
    uses: ['an animated icon that plays when you point at it', 'a logo from After Effects that turns into smoke'],
    in: [{ name: 'time', help: 'the seconds it has played: the "click" of a Button plays it from the start at every click. The clock when nothing is wired in' }],
    types: { out: 'curves' },
    params: {
      src: { v: '', text: true, file: '.json,.lottie,application/json', asset: true, help: 'the address of a Lottie file, or choose a file' },
      play: { v: 'loop', choice: ['loop', 'once', 'back and forth', 'by hand'], fixed: true, help: 'what it does at its end. "by hand": the slider "at" says where it is' },
      at: { when: { play: ['by hand'] }, port: true, v: 0, min: 0, max: 1, help: 'where in the animation: 0 is its start and 1 its end' },
      speed: { show: { play: ['loop', 'once', 'back and forth'] }, v: 1, min: 0, max: 20, soft: [0, 3], help: '1 is as fast as it was made' },
      x: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      size: { v: 60, min: 0, max: 400, soft: [0, 100], help: 'height of the frame of the animation, in % of the canvas height' },
      from: { tab: 'Part', v: 0, min: 0, max: 1, help: 'where the part that plays starts: 0 is the start of the file' },
      to: { tab: 'Part', v: 1, min: 0, max: 1, help: 'where the part that plays ends: 1 is the end of the file' },
      ...inBlock(),
      fit: { placed: true, v: 'fill', choice: ['fill', 'size'], fixed: true, tab: 'Place', help: '"fill" is as large as fits in the mask. "size" uses "size", in % of the height of the mask' },
    },
    clocked: (c) => !!c.file && c.choice('play') !== 'by hand' && !c.vec('time'),
    curves: { out: (c) => {
      if (!c.file) return [];
      const q = c.file, play = c.choice('play'), a = mixed(q.from, q.to, c.num('from')), b = mixed(q.from, q.to, c.num('to')), long = Math.abs(b - a), t = c.vec('time')?.[0] ?? c.env.time;
      const s = (t > 1e5 ? 0 : Math.max(0, t)) * c.num('speed') * q.fps / Math.max(long, 1e-6); // (a click that has not come yet: it waits at its start)
      const u = play === 'by hand' ? c.num('at') : play === 'once' ? Math.min(s, 1) : play === 'loop' ? s % 1 : 1 - Math.abs(1 - s % 2);
      if (q.left.length) c.say(`left out of the Lottie file: ${q.left.join(', ')}`);
      return inFrame(c, q.at(mixed(a, b, u)), q.w, q.h);
    } },
    out: none,
  },
  // Internal: the curves of a node and of its copy in a block that is there more than once (graph/layout.js).
  // Internal: what the studio shows of a node that has "peek" (see peek above), behind it when it is displayed.
  curvepeek: {
    hidden: true, group: 'Curves', title: 'Outlines', help: 'Curves as their outlines, to read them.', in: [CURVES], types: { out: 'curves' }, params: {},
    curves: { out: (c) => peek(c.in('curves'), Math.max(1.5, c.view[1] * 0.0025)) },
    out: none,
  },
  curvejoin: {
    hidden: true, group: 'Curves', title: 'Curves together', help: 'Two sets of curves as one.', in: [{ name: 'a', type: 'curves' }, { name: 'b', type: 'curves' }], types: { out: 'curves' }, params: {},
    curves: { out: (c) => [...c.in('a'), ...c.in('b')] },
    out: none,
  },
  curvestyle: {
    group: 'Curves', title: 'Curve Style', also: ['Fill', 'Stroke', 'Line', 'Outline', 'Colour'],
    help: 'How curves are painted: a fill, a line along them, or both. "keep" leaves what they had.',
    in: [CURVES], types: { out: 'curves' },
    params: {
      fill: { tab: 'Fill', v: 'colour', choice: ['keep', 'colour', 'off'], help: 'keep the fill there was, give it a colour, or take it off' },
      fillcolour: { show: { fill: ['colour'] }, tab: 'Fill', v: [1.0, 0.62, 0.3], help: 'the colour inside' },
      fillalpha: { show: { fill: ['colour'] }, tab: 'Fill', v: 1, min: 0, max: 1, help: 'how much the fill covers' },
      line: { tab: 'Line', v: 'keep', choice: ['keep', 'colour', 'off'], help: 'keep the line there was, give it a colour and a width, or take it off' },
      linecolour: { show: { line: ['colour'] }, tab: 'Line', v: [1.0, 1.0, 1.0], help: 'the colour of the line' },
      linealpha: { show: { line: ['colour'] }, tab: 'Line', v: 1, min: 0, max: 1, help: 'how much the line covers' },
      width: { show: { line: ['colour'] }, tab: 'Line', v: 4, min: 0, max: 500, soft: [0, 40], help: 'thickness of the line, in pixels' },
      ends: { show: { line: ['colour'] }, tab: 'Line', v: 'round', choice: ['round', 'butt', 'square'], help: 'how an open line ends' },
      corners: { show: { line: ['colour'] }, tab: 'Line', v: 'round', choice: ['round', 'miter', 'bevel'], help: 'how two pieces of a line meet' },
    },
    curves: { out: (c) => c.in('curves').map((s) => ({ ...s,
      fill: { keep: s.fill, colour: [...c.colour('fillcolour'), c.num('fillalpha')] }[c.choice('fill')] || null,
      line: { keep: s.line, colour: { colour: [...c.colour('linecolour'), c.num('linealpha')], width: c.num('width'), cap: c.choice('ends'), join: c.choice('corners') } }[c.choice('line')] || null })) },
    out: none,
    uses: ['an icon as an outline', 'a drawing with other colours per version'],
  },
  // Since 25 December it is in the library as a Transform with curves in it (fronts.js): this is its engine, hidden.
  curvetransform: {
    hidden: true,
    group: 'Curves', title: 'Curve Transform', also: ['Move', 'Rotate', 'Scale'], gizmo: { kind: 'transform' },
    help: 'Moves, turns and scales curves. They stay lines, so nothing gets soft. "around" says which middle they turn around: that of the canvas, of everything together, or each shape its own.',
    in: [CURVES], types: { out: 'curves' },
    params: {
      around: { v: 'canvas', choice: ['canvas', 'all', 'each shape'], help: 'the middle it turns and scales around' },
      x: { v: 0, min: -100, max: 100, help: 'move, in % of the canvas width' },
      y: { v: 0, min: -100, max: 100, help: 'move, in % of the canvas height' },
      turn: { v: 0, min: -3600, max: 3600, soft: [-180, 180], help: 'degrees' },
      scale: { v: 1, min: 0, max: 20, soft: [0, 5], help: '2 is twice as large' },
      stretch: { late: true, v: 1, min: 0.05, max: 5, soft: [0.25, 4], help: 'how much taller than wide, on top of "scale": 2 makes it twice as high and no wider' },
    },
    curves: { out: (c) => {
      const s = c.in('curves'), [w, h] = c.view, how = c.choice('around');
      const go = (list, m) => transform(list, placing(m.x, m.y, c.num('turn'), c.num('scale'), c.num('x') * 0.01 * w, c.num('y') * 0.01 * h, c.num('stretch') ?? 1));
      return how === 'each shape' ? s.flatMap((q) => go([q], bounds([q]))) : go(s, how === 'all' ? bounds(s) : { x: w / 2, y: h / 2 });
    } },
    out: none,
  },
  curveduplicate: {
    group: 'Curves', title: 'Curve Duplicate', also: ['Copy', 'Repeat', 'Array', 'Duplicator', 'Cloner', 'Ring', 'Grid'],
    help: 'Copies curves in a grid, a ring, a line, or along another curve. The middle of the canvas is the middle of a copy, so keep the original there. ' +
      'Under Copies the copies change one after the other: with "change" on "per copy" every copy differs that much from the one before it, so a higher count gives more of them and the others stay as they are. "delay" lets every copy run behind the one before it. ' +
      'With "points" the copies stand on the points of a Table, a Text, a Layout or a Point Pattern, wherever the original is, and a number of each point can say how large its copy is: a box becomes bars, an icon a pin on a map.',
    asks: ['points'], asksMaybe: true, peek: true, // (shown as outlines: copies lie on each other)
    in: [CURVES, { name: 'along', type: 'curves', help: 'for the pattern "curve": the copies stand on the first path in here' },
      { name: 'points', type: 'points', help: 'for the pattern "points": a copy on each of these. They have to be known before the picture is made: those of a Table, a Text, a Layout, a Point Pattern, a tracker or a Curves to Points' }],
    types: { out: 'curves' },
    fresh: { change: 'per copy' }, // an older graph keeps "at the last"
    params: {
      pattern: { v: 'ring', choice: ['grid', 'ring', 'line', 'curve', 'points'], help: 'where the copies stand' },
      columns: { show: { pattern: ['grid'] }, v: 5, min: 1, max: 200, soft: [1, 30], step: 1, help: 'copies next to each other' },
      rows: { show: { pattern: ['grid'] }, v: 3, min: 1, max: 200, soft: [1, 30], step: 1, help: 'copies below each other' },
      count: { show: { pattern: ['ring', 'line', 'curve'] }, v: 12, min: 1, max: MOST, soft: [1, 100], step: 1, help: 'how many copies' },
      gapx: { show: { pattern: ['grid', 'line'] }, v: 20, min: -200, max: 200, soft: [0, 50], help: 'from one copy to the next, sideways, in % of the canvas height' },
      gapy: { show: { pattern: ['grid', 'line'] }, v: 20, min: -200, max: 200, soft: [0, 50], help: 'from one copy to the next, downwards, in % of the canvas height' },
      radius: { show: { pattern: ['ring'] }, v: 30, min: -300, max: 300, soft: [0, 60], help: 'of the ring, in % of the canvas height' },
      arc: { show: { pattern: ['ring'] }, v: 360, min: -360, max: 360, help: 'the part of the ring that is used, in degrees' },
      follow: { show: { pattern: ['ring', 'curve'] }, v: 'on', choice: ['on', 'off'], help: '"on" turns every copy along with the ring or the curve' },
      by: { show: { pattern: ['points'], way: ['both', 'up', 'sideways'] }, v: '', code: true, line: true, help: 'the number of a point that says how large its copy is, such as the "value" of a Table. Empty: as large as the original' },
      way: { show: { pattern: ['points'] }, v: 'both', choice: ['both', 'up', 'sideways', 'from the axis', 'their size'], help: 'which way a copy grows with that number: as a whole, only in height, or only in width. "from the axis" makes it as long as the way from the axis of a Table to its point: bars. "their size" gives it the "width" and "height" of its point: a box around every block of a Layout' },
      stands: { show: { pattern: ['points'], way: ['up', 'sideways'] }, v: 'bottom or left', choice: ['bottom or left', 'middle', 'top or right'], help: 'which side of the copy stands on the point. A number below 0 grows the other way' },
      corners: { show: { pattern: ['points'], way: ['up', 'sideways', 'from the axis', 'their size'] }, v: 'keep', choice: ['keep', 'stretch'], help: '"keep" leaves the ends as they are and only makes the middle longer, so a round bar stays round. "stretch" pulls everything along' },
      full: { show: { pattern: ['points'], way: ['both', 'up', 'sideways'] }, v: 0, min: 0, max: 1000000, soft: [0, 100], help: 'the number at which a copy is as large as the original. 0: the largest there is' },
      room: { show: { pattern: ['points'], way: ['both', 'up', 'sideways', 'from the axis'] }, v: 0, min: 0, max: 2, help: 'how much of the space between two points a copy takes, so it fits however many there are. 0 leaves it as it is' },
      ink: { show: { pattern: ['points'] }, v: 'their own', choice: ['their own', 'of the points'], help: 'the colour of the copies: that of the original, or that of its point' },
      change: { tab: COPY, v: 'at the last', choice: ['per copy', 'at the last'], help: '"per copy": what you set below is the step from one copy to the next, so more copies go on from there. "at the last": it is reached at the last copy, so more copies lie closer together' },
      turn: { tab: COPY, v: 0, min: -3600, max: 3600, soft: [-360, 360], help: 'degrees a copy is turned from the one before it (or the last copy as a whole)' },
      size: { tab: COPY, v: 1, min: 0, max: 20, soft: [0, 3], help: 'the size of the second copy (or of the last): 1 is like the first. Above 1 every next copy grows by as much, below 1 it is that part of the one before it' },
      opacity: { tab: COPY, v: 1, min: 0, max: 1, help: 'the opacity of a copy next to the one before it (or of the last copy)' },
      tint: { tab: COPY, v: 0, min: 0, max: 1, help: 'how far a copy goes to the colour below from the one before it (or the last copy as a whole)' },
      colour: { tab: COPY, v: [0.3, 0.6, 1.0], help: 'the colour the copies go to' },
      delay: { tab: COPY, v: 0, min: -10, max: 10, soft: [0, 0.5], help: 'seconds every copy runs behind the one before it (for an original that moves)' },
    },
    back: (c) => (c.num('delay') ? copies(c).map((_, i) => i * c.num('delay')) : []),
    curves: { out: (c) => {
      const list = copies(c), [w, h] = c.view, follow = c.choice('follow') === 'on' && ['ring', 'curve'].includes(c.choice('pattern')), to = c.colour('colour');
      const placed = c.choice('pattern') === 'points' ? onPoints(c, c.in('curves'), list) : null, pts = placed && c.points('points').list, ink = placed && c.choice('ink') === 'of the points';
      const per = c.choice('change') === 'per copy';
      return list.flatMap(([x, y, a, row], i) => {
        const u = per ? i : list.length > 1 ? i / (list.length - 1) : 0, size = c.num('size'), fade = per ? c.num('opacity') ** i : 1 + (c.num('opacity') - 1) * u, t = per ? 1 - (1 - c.num('tint')) ** i : c.num('tint') * u;
        const seen = placed && pts[row]?.seen !== undefined ? pts[row].seen : 1; // (a tracker that lost something lets it fade)
        const paint = (q) => q && [q[0] + (to[0] - q[0]) * t, q[1] + (to[1] - q[1]) * t, q[2] + (to[2] - q[2]) * t, q[3] * fade * seen];
        if (placed) return (c.back.length ? onPoints(c, c.back[i], [list[i]])[0] : placed[i]).map((s) => { const own = ink && pts[row].colour; return { ...s, of: row, fill: paint(own ? inkOf(s.fill, own) : s.fill), line: s.line && { ...s.line, colour: paint(own ? inkOf(s.line.colour, own) : s.line.colour) } }; });
        return transform(c.back.length ? c.back[i] : c.in('curves'), placing(w / 2, h / 2, (follow ? a : 0) + c.num('turn') * u, per && size < 1 ? size ** i : 1 + (size - 1) * u, x, y))
          .map((s) => (t || fade !== 1 ? { ...s, of: i, fill: paint(s.fill), line: s.line && { ...s.line, colour: paint(s.line.colour) } } : { ...s, of: i })); // (of: the number of its copy, for a Curve Hit)
      });
    } },
    out: none,
    uses: ['a rosette from one petal', 'a grid of icons'],
  },
  curvehit: hitNode,
  curvetrim: {
    group: 'Curves', title: 'Curve Trim', also: ['Draw on', 'Reveal', 'Write on', 'Path offset', 'Grow', 'Line that grows', 'Draws itself', 'Stroke animation'],
    help: 'Keeps a part of every path, measured along its length: wire an Oscillator into "end" and a line draws itself. "shift" moves that part along; on a closed path it goes round and round. ' +
      'Trim works on lines: give the curves a line with Curve Style (a fill closes the part straight across). ' +
      'With points in "points" that part is divided: every point gets a piece of it, as long as its number says and in its colour. A circle becomes a ring chart, a road on a map its stages.',
    asks: ['points'], asksMaybe: true,
    in: [CURVES, { name: 'points', type: 'points', help: 'divides every path in pieces, one for each point: those of a Table, or others that are known before the picture is made' }], types: { out: 'curves' },
    params: {
      start: { v: 0, min: 0, max: 1, help: 'where the part begins: 0 is the start of the path' },
      end: { v: 0.5, min: 0, max: 1, help: 'where it ends: 1 is the end of the path' },
      shift: { v: 0, min: -100, max: 100, soft: [-1, 1], help: 'moves the part along the path; 1 is once around' },
      measure: { v: 'each path', choice: ['each path', 'all together'], help: '"all together" takes the paths one after the other, as if they were one long line' },
      by: { needs: 'points', v: 'value', code: true, line: true, help: 'the number of a point that says how long its piece is, as a part of all of them together. A name they do not have: all as long' },
      gap: { needs: 'points', v: 0, min: 0, max: 200, soft: [0, 20], help: 'the space between two pieces, in pixels' },
      ink: { needs: 'points', v: 'of the points', choice: ['of the points', 'their own'], help: 'the colour of the pieces: that of their point, or that of the curve' },
    },
    curves: { out: (c) => {
      const a = clamp(c.num('start'), 0, 1), b = clamp(c.num('end'), 0, 1), shift = c.num('shift'), s = c.in('curves'), pts = c.points('points').list.filter(Boolean);
      if (pts.length) {
        const by = nameIn(pts, c.choice('by').trim()), own = pts.some((q) => Number.isFinite(q[by])), long = pts.map((q) => (own ? Math.max(0, q[by] || 0) : 1)), sum = long.reduce((t, v) => t + v, 0), ink = c.choice('ink') === 'of the points';
        // (numbers that are still growing leave a part open: the pieces are of what they will be)
        const whole = Math.max(sum, own && Number.isFinite(pts[0].share) && pts[0].share > 0 && by === pts[0].part ? long[0] / pts[0].share : 0) || 1;
        return s.flatMap((q) => { let at = 0; return pts.map((pt, i) => {
          const f = at / whole, t = (at += long[i]) / whole, colour = ink && pt.colour;
          const paths = q.paths.flatMap((p) => { const e = pts.length > 1 ? Math.min(c.num('gap') / 2 / Math.max(measure(p).total, 0.001), (t - f) * (b - a) / 2) : 0; return trim(p, a + (b - a) * f + e, a + (b - a) * t - e, shift); });
          return { ...q, of: i, paths, fill: colour ? inkOf(q.fill, colour) : q.fill, line: q.line && { ...q.line, colour: colour ? inkOf(q.line.colour, colour) : q.line.colour } };
        }); });
      }
      if (c.choice('measure') === 'each path') return onPaths(s, (q) => trim(q, a, b, shift));
      if (b - a >= 1 - 1e-9) return s;
      const total = s.reduce((t, q) => t + q.paths.reduce((l, p) => l + measure(p).total, 0), 0), from = a + shift - Math.floor(a + shift), to = from + b - a;
      let sum = 0;
      return onPaths(s, (q) => {
        const len = measure(q).total, at = sum; sum += len;
        if (!(len > 0) || !(b > a)) return [];
        // The part, and the piece of it that went past the end and comes in again at the start.
        return [[from, to], [from - 1, to - 1]].flatMap(([f, t]) => {
          const u = clamp((f * total - at) / len, 0, 1), v = clamp((t * total - at) / len, 0, 1);
          return u <= 0 && v >= 1 ? [q] : cut(q, u, v) || [];
        });
      });
    } },
    out: none,
    uses: ['a signature that writes itself', 'a progress ring'],
  },
  curveresample: {
    group: 'Curves', title: 'Curve Resample', also: ['Points', 'Simplify', 'Polygon', 'Smooth'],
    help: 'Draws every path again through a number of points at equal distances. Few points and "straight" make a polygon of a circle; "smooth" bends through them.',
    in: [CURVES], types: { out: 'curves' },
    params: {
      count: { v: 8, min: 2, max: 2000, soft: [2, 100], step: 1, help: 'points on every path' },
      between: { v: 'straight', choice: ['straight', 'smooth'], help: 'the line from point to point' },
    },
    curves: { out: (c) => onPaths(c.in('curves'), (q) => {
      const pts = spread(q, Math.max(q.closed ? 3 : 2, Math.round(c.num('count'))));
      return [c.choice('between') === 'smooth' ? smooth(pts, q.closed) : polyline(pts, q.closed)];
    }) },
    out: none,
    uses: ['even points along a logo', 'a smooth line made angular'],
  },
  curvemorph: {
    group: 'Curves', title: 'Curve Morph', also: ['Blend', 'Interpolate', 'Tween', 'Shape to shape'],
    help: 'Turns the curves of a into those of b, with their colours and lines. Shapes are paired in their order; one without a partner grows out of its own middle.',
    in: [{ name: 'a', type: 'curves', help: 'the curves at 0' }, { name: 'b', type: 'curves', help: 'the curves at 1' }],
    types: { out: 'curves' },
    params: {
      by: { v: 0.5, min: 0, max: 1, help: '0 is a, 1 is b' },
      points: { tab: 'Advanced', v: 128, min: 8, max: 1024, soft: [16, 256], step: 1, help: 'how many points each path is followed with in between: more keeps corners sharper and costs more' },
    },
    curves: { out: (c) => morph(c.in('a'), c.in('b'), c.num('by'), Math.max(3, Math.round(c.num('points')))) },
    out: none,
    uses: ['one icon that becomes another', 'a blob that keeps changing'],
  },
  curvedeform: {
    group: 'Curves', title: 'Curve Deform', also: ['Noise', 'Wave', 'Wiggle', 'Twist', 'Bulge', 'Distort'],
    help: 'Pushes the lines out of shape: "noise" wobbles them, "wave" runs a wave through them, "twist" turns them more the further they are from the middle of the canvas, "bulge" pushes them away from that middle.',
    in: [CURVES], types: { out: 'curves' },
    params: {
      type: { v: 'noise', choice: ['noise', 'wave', 'twist', 'bulge'], help: 'the way the lines are pushed' },
      amount: { show: { type: ['noise', 'wave'] }, v: 20, min: -1000, max: 1000, soft: [0, 100], help: 'how far, in pixels' },
      degrees: { show: { type: ['twist'] }, v: 90, min: -3600, max: 3600, soft: [-360, 360], help: 'how far it is turned at the distance "scale"' },
      strength: { show: { type: ['bulge'] }, v: 0.5, min: -1, max: 5, soft: [-1, 2], help: 'above 0 pushes out, below 0 pulls in' },
      scale: { v: 150, min: 1, max: 4000, soft: [10, 600], help: 'the size of the noise or the wave, or how far a twist or a bulge reaches, in pixels' },
      angle: { show: { type: ['wave'] }, v: 0, min: -360, max: 360, soft: [-180, 180], help: 'the way the wave runs, in degrees' },
      speed: { show: { type: ['noise', 'wave'] }, v: 0.3, min: -20, max: 20, soft: [0, 3], help: 'how fast it changes' },
      seed: { show: { type: ['noise'] }, v: 0, min: 0, max: 99, step: 1, help: 'another seed, another wobble' },
      detail: { tab: 'Advanced', v: 12, min: 1, max: 200, soft: [2, 50], help: 'the longest stretch, in pixels, that is moved as one' },
    },
    clocked: (c) => ['noise', 'wave'].includes(c.choice('type')) && c.num('speed') !== 0,
    curves: { out: (c) => {
      const k = c.num('scale'), t = c.env.time * c.num('speed'), n = c.num('amount'), mx = c.view[0] / 2, my = c.view[1] / 2, sd = Math.round(c.num('seed')) * 31.7;
      const a = c.num('angle') * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), twist = c.num('degrees') * Math.PI / 180, push = c.num('strength');
      const f = {
        noise: (x, y) => [x + (vnoise(x / k + sd, y / k, t) - 0.5) * 2 * n, y + (vnoise(x / k + sd + 57.1, y / k + 13.7, t) - 0.5) * 2 * n],
        wave: (x, y) => { const s = Math.sin(((x * ca + y * sa) / k - t) * 2 * Math.PI) * n; return [x - sa * s, y + ca * s]; },
        twist: (x, y) => { const dx = x - mx, dy = y - my, r = twist * Math.hypot(dx, dy) / k, p = Math.cos(r), q = Math.sin(r); return [mx + dx * p - dy * q, my + dx * q + dy * p]; },
        bulge: (x, y) => { const dx = x - mx, dy = y - my, s = 1 + push * Math.exp(-(dx * dx + dy * dy) / (k * k)); return [mx + dx * s, my + dy * s]; },
      }[c.choice('type')];
      return onPaths(c.in('curves'), (q) => [move(divide(q, c.num('detail')), f)]);
    } },
    out: none,
    uses: ['a flag that waves', 'a hand drawn look for straight lines'],
  },
  rasterize: {
    group: 'Curves', title: 'Rasterize', also: ['Curves to picture', 'Draw curves', 'Vector to raster', 'Curves to SDF', 'Feather', 'Soft edge', 'Feathered edge', 'Ink bleed', 'Wet edge', 'Paper cut', 'Flat shapes'],
    help: 'Draws curves as a picture, at the full sharpness of the canvas or of the render: from here on every other node works on them. "out" is the picture with its colours, "mask" is where it is, ' +
      '"distance" is how far every place is from the edge, in pixels, negative inside. Do moving and scaling before this node: curves stay sharp, a picture does not.',
    in: [CURVES],
    types: { out: 'color', mask: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' } },
    params: {
      grid: { tab: 'Advanced', v: 'half', choice: ['full', 'half', 'quarter'], help: 'for "distance" and "feather": how fine the distance to the edge is worked out' },
      edge: { late: true, v: 'sharp', choice: ['sharp', 'feather', 'feather each'], fixed: true,
        help: '"sharp" draws the edge as it is. "feather" makes the outline of all shapes together soft, from the distance to the path itself, not by blurring the picture: ' +
          'as wide as you like for the same cost, half covered on the edge, and the colours of the shapes stay theirs to the end; where two shapes touch, that line stays sharp, and "mask" stays the sharp shape. ' +
          '"feather each" makes every shape soft by itself, also where it lies over another one, as the Rive Renderer does: a Gaussian of each shape, drawn on the canvas, so a wide feather over many shapes costs more. "mask" is soft too' },
      feather: { late: true, when: { edge: ['feather', 'feather each'] }, port: true, v: 12, min: 0, max: 300, soft: [0, 60], px: true,
        help: 'feather: how soft the edge is, in pixels. On a straight edge it is the same as a Blur with this radius; thin lines and points stay brighter than under a Blur' },
    },
    out: {
      out: (c) => (c.choice('edge') === 'feather' ? feathered(c) : `  return ${c.sheet()}At(p);`),
      mask: (c) => `  return vec4f(${c.sheet()}At(p).a);`,
      // A Mono to SDF of its own does the work (put there by resolveDistances in run.js, when someone asks).
      distance: (c) => `  return ${c.wired('sdf') ? c.in('sdf') : 'vec4f(1000000.0)'};`,
    },
    uses: ['flat cut-paper shapes, razor sharp, whose edges go soft and feathered like ink in wet paper', 'a drawing as a mask'],
  },
  gridroute: {
    asks: ['starts', 'targets'],
    group: 'Points', title: 'Grid Route', also: ['Pathfinding', 'Multi-agent', 'Grid', 'Snake', 'Queue', 'Traffic', 'Crowd', 'Maze', 'Walk', 'Without touching'],
    help: 'Finds a way over a grid for every point, from its start to its target, in straight lines and without ever touching: a cell belongs to one point at a time, so a point waits or goes around. ' +
      'It gives curves with their own times, one path for each point. Wire them into "curves" of a Follow Curve, with the same points as in "starts", and they go; or draw them with a Rasterize. ' +
      'Who is in the first row leaves first (a Point Sort changes that), and row 5 goes to the target in row 5 (a Point Match changes that). ' +
      'It works for points that are known before the picture is made: those of a Text, a Point Pattern or a Curves to Points, where they are set out. For a second walk after the first, wire the targets of the first into "starts".',
    in: [{ name: 'starts', type: 'points', help: 'where they start: the points of a Text, a Point Pattern or a Curves to Points' },
      { name: 'targets', type: 'points', help: 'where they go, row to row' },
      { name: 'walls', type: 'curves', still: true, help: 'cells nobody may enter: the "curves" of a Shape, an SVG In. They count as they are at second 0' }],
    types: { out: 'curves' },
    params: {
      apart: { v: 1, min: 0, max: 20, soft: [0, 6], help: 'how many steps there are between one point that leaves and the next (0: all at once, as far as there is room)' },
      patience: { v: 0.5, min: 0, max: 1, help: 'what a point does when another is in its way: 0 walks around, 1 waits' },
      first: { v: 'across', choice: ['across', 'down', 'by chance'], fixed: true, help: 'which way a point goes first when both are as far' },
      cell: { v: 100, min: 10, max: 400, soft: [50, 200], help: 'the size of a cell: 100 is as wide as the widest letter and as high as the font, or for other points as large as the space between them. Below that letters can touch' },
      shape: { v: 'letter', choice: ['letter', 'square'], fixed: true, help: 'cells as wide as a letter, or as wide as they are high' },
      missing: { tab: 'More', v: 'stay', choice: ['stay', 'come and go'], fixed: true, help: 'for a point without a target or without a start: "stay" leaves it where it is. With "come and go" one without a target makes room when it is its turn, and one without a start begins in a free cell behind the last one' },
      snap: { tab: 'More', v: 2, min: 0, max: 60, soft: [0, 6], help: 'how many steps they take to line up on the grid before they go, and to close up at the end' },
      seed: { tab: 'More', show: { first: ['by chance'] }, v: 1, min: 0, max: 99, step: 1, port: false, help: 'for "by chance": another seed, other chances' },
    },
    curves: { out: (c) => {
      const from = c.points('starts'), to = c.points('targets');
      if (!from.list.length) return [];
      const cut = (l) => l.slice(0, ROUTE_MOST), many = Math.max(from.list.length, to.list.length);
      const got = planRoutes({ from: cut(from.list), to: cut(to.list), em: Math.max(from.size || 0, to.size || 0), view: c.view, walls: c.in('walls'), ...Object.fromEntries(['apart', 'patience', 'cell', 'snap', 'seed'].map((k) => [k, c.num(k)])), ...Object.fromEntries(['first', 'shape', 'missing'].map((k) => [k, c.choice(k)])) });
      if (many > ROUTE_MOST) c.say(`it finds a way for ${ROUTE_MOST} points at most, and these are ${many}`);
      else if (got.lost.length) c.say(`${got.lost.length} of ${got.paths.length} points found no way and stay: ${got.spent ? 'it is too crowded to work out; use fewer points, or let them go to places that are free' : 'make the cells smaller, or leave an opening in the walls'}`);
      return [{ paths: got.paths, rule: 'nonzero', fill: null, line: { colour: [1, 1, 1, 1], width: 2, cap: 'round', join: 'round' } }];
    } },
    out: none,
    uses: ['letters that march to another sentence without bumping', 'lines like the tracks on a circuit board'],
  },
  pointstocurves: {
    group: 'Curves', title: 'Points to Curves', also: ['Connect points', 'Join the dots', 'Constellation', 'Points to lines', 'Web', 'Network', 'Polyline'],
    asks: ['points'],
    help: 'Draws lines between points, as curves: a line through them in row order, a line for every path of a Curves to Points, pairs, or a web in which every point is joined to its nearest neighbours. ' +
      'The curves stay sharp: style them with a Curve Style, or draw them with a Rasterize. ' +
      'It works for points that are known before the picture is made: those of a Text, a Point Pattern or a Curves to Points, where they are set out. Points that a simulation moved are on the graphics card, and are not read back (that would make the picture depend on the card).',
    in: [{ name: 'points', type: 'points', help: 'the points to join: those of a Text, a Point Pattern or a Curves to Points' }],
    types: { out: 'curves' },
    params: {
      join: { v: 'in a row', choice: ['in a row', 'by path', 'pairs', 'web'], help: '"in a row": one line through all points, in the order of their rows (a Point Sort changes that). "by path": one line for every path number of a Curves to Points. "pairs": row 1 to row 2, row 3 to row 4. "web": every point to the ones nearest to it' },
      between: { show: { join: ['in a row', 'by path'] }, v: 'straight', choice: ['straight', 'smooth'], help: 'the line from point to point' },
      close: { show: { join: ['in a row', 'by path'] }, v: 'open', choice: ['open', 'closed'], help: '"closed" joins the last point to the first' },
      links: { show: { join: ['web'] }, v: 3, min: 1, max: 8, step: 1, help: 'how many neighbours every point is joined to, at most' },
      reach: { show: { join: ['web'] }, v: 120, min: 1, max: 2000, soft: [10, 400], help: 'no line is longer than this, in pixels' },
    },
    curves: { out: (c) => {
      const got = c.points('points'), list = got.list.slice(0, POINTS_JOIN);
      if (got.list.length > POINTS_JOIN) c.say(`it joins ${POINTS_JOIN} points at most, and these are ${got.list.length}`);
      const seen = list.map((p, i) => (p ? [i, p] : null)).filter(Boolean);
      if (!seen.length) return [];
      const join = c.choice('join'), line = { colour: [1, 1, 1, 1], width: 2, cap: 'round', join: 'round' };
      const make = (rows) => {
        if (rows.length < 2) return [];
        const xy = rows.flatMap(([, p]) => [p.x, p.y]);
        return [c.choice('between') === 'smooth' && rows.length > 2 ? smooth(xy, c.choice('close') === 'closed') : polyline(xy, c.choice('close') === 'closed')];
      };
      let paths = [];
      if (join === 'in a row') paths = make(seen);
      else if (join === 'by path') {
        if (seen.some(([, p]) => p.path === undefined)) c.say('these points have no path number (only a Curves to Points gives them): all are joined in one line');
        const groups = new Map();
        for (const r of seen) { const k = r[1].path ?? 0; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
        paths = [...groups.keys()].sort((a, b) => a - b).flatMap((k) => make(groups.get(k)));
      } else if (join === 'pairs') {
        for (let i = 0; i + 1 < list.length; i += 2) if (list[i] && list[i + 1]) paths.push(polyline([list[i].x, list[i].y, list[i + 1].x, list[i + 1].y], false));
      } else {
        const most = Math.round(c.num('links')), reach = c.num('reach'), done = new Set();
        for (const [i, a] of seen) {
          const near = seen.filter(([j]) => j !== i).map(([j, b]) => [Math.hypot(a.x - b.x, a.y - b.y), j, b]).filter(([d]) => d <= reach).sort((p, q) => p[0] - q[0] || p[1] - q[1]).slice(0, most);
          for (const [, j, b] of near) { const key = i < j ? i + ',' + j : j + ',' + i; if (done.has(key)) continue; done.add(key); paths.push(polyline([a.x, a.y, b.x, b.y], false)); }
        }
      }
      return [{ paths, rule: 'nonzero', fill: null, line }];
    } },
    out: none,
    uses: ['a constellation web between stars', 'a sharp line through the letters of a headline'],
  },
  curvestopoints: {
    group: 'Curves', title: 'Curves to Points', also: ['Points on Curve', 'Scatter along', 'Path to points', 'Outline to points'],
    help: 'Puts points on curves at equal distances, in order: the first point is at the start of the first path, the last one at the end of the last. Wire them into Render Points, a Points block or Point Buttons. ' +
      'Each point carries two numbers of its own: "along" is how far along its path it is (0 to 1), "path" is the number of that path (Point Style reads them). Its normal points out of the shape.',
    in: [CURVES], types: { out: 'points' },
    params: {
      count: { v: 200, min: 1, max: POINTS_MAX, soft: [1, 2000], step: 1, port: false, help: 'how many points in all' },
      divide: { v: 'by length', choice: ['by length', 'same for every path'], help: 'how the points are divided over the paths' },
      shift: { v: 0, min: -100, max: 100, soft: [-1, 1], help: 'moves the points along their path; 1 is once around' },
      turn: { v: 'along', choice: ['along', 'none'], help: '"along" turns every point the way its path runs (you see it with a stamp)' },
      size: { tab: 'Point', v: 4, min: 0, max: 200, soft: [0.5, 20], help: 'radius of a point, in pixels' },
      paint: { tab: 'Point', v: 'of the curve', choice: ['of the curve', 'one colour'], help: 'the colour of a point' },
      colour: { show: { paint: ['one colour'] }, tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of the points' },
    },
    count: (get) => Math.min(Math.max(1, Math.round(get('count'))), POINTS_MAX),
    names: () => [{ name: 'along', slot: 'a' }, { name: 'path', slot: 'b' }],
    out: { out: (c) => {
      const g = c.rows();
      return `  let at: vec2i = vec2i(i32(i % ${POINTS_W}u), i32(i / ${POINTS_W}u) * ${TEXELS});
  let q: vec4f = ${g}Raw(at);
  let own: vec4f = ${g}Raw(at + vec2i(0, 2));
  var r: Point = mkPoint(vec3f(q.xy / U.cell, 0.0), 0.0, vec3f(0.0), 0.0, ${g}Raw(at + vec2i(0, 1)), q.w / U.cell, q.z, own.x, own.y);
  r.nrm = vec3f(sin(own.w), -cos(own.w), 0.0); // across the path, out of a shape that is drawn clockwise
  return r;`;
    } },
    uses: ['sparks along a logo', 'letters that stand on a path'],
  },
};
