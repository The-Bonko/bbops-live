// bbops live — Optical Flow and Corner Pin: two nodes that go with the trackers (pixeltrackers.js).
//
// Optical Flow says for every place how fast, and which way, the picture moves there. It compares a small grey picture
// of now with the one of GAP steps ago (Lucas-Kanade, from coarse to fine), all on the video card:
//
//   seen      the picture as grey numbers: now, and one, two and three steps ago. The canvas fitted in a square
//   s1 … s3   the same at a half, a quarter and an eighth, with how it slopes (now, GAP steps ago, slope x, slope y)
//   w         where every place came from, in places of its own size, from the coarsest to a half
//   m         that flow times how much there is to hold on to, spread around: a bare wall follows what is beside it
//
// GAP is two steps, a thirtieth of a second: a film of 25 or 30 pictures a second then moves in every step.
import { LUMA } from '../core/colour.js';

const GAP = 2;
const SIDES = { fast: 256, normal: 384, fine: 640 };
const sideOf = (c) => SIDES[c.choice('quality')] || SIDES.normal;
const at = (n) => (n < 1 ? '' : `s${n}`);

// How many cells of the canvas a place of the small picture is.
const STEP = (c, by = 1) => `(max(U.view.x, U.view.y) / (${sideOf(c) / by}.0 * U.cell))`;
// Half the size of the picture before it, with its slope.
const half = (c, n) => { const from = n === 1 ? `${c.grid}_seen` : `${c.grid}_s${n - 1}`, last = sideOf(c) / 2 ** (n - 1) - 1; c.read(from);
  const px = (x, y) => `${from}Raw(clamp(c * 2 + vec2i(${x}, ${y}), vec2i(0), vec2i(${last}))).${n === 1 ? 'xz' : 'xy'}`;
  // (four by four places with weights 1 3 3 1; the slope from the same sixteen)
  return `  var v: vec2f = vec2f(0.0);
  var g: vec2f = vec2f(0.0);
  for (var y: i32 = -1; y < 3; y++) { for (var x: i32 = -1; x < 3; x++) {
    let wx: f32 = select(1.0, 3.0, x == 0 || x == 1) / 8.0;
    let wy: f32 = select(1.0, 3.0, y == 0 || y == 1) / 8.0;
    let s: vec2f = ${px('x', 'y')};
    v = v + s * wx * wy;
    let m: f32 = 0.5 * (s.x + s.y);
    g = g + m * vec2f((f32(x) - 0.5) * wx * wy, (f32(y) - 0.5) * wx * wy);
  } }
  return vec4f(v, g / 0.375);`; };
// One round at size n (sides / 2^n): where the place was GAP steps ago, a little better.
const better = (c, n, first) => { const s = `${c.grid}_${at(n)}`, side = sideOf(c) / 2 ** n, prev = first && n < 3 ? `${c.grid}_w${n + 1}` : null; c.read(s); if (prev) c.read(prev);
  return `  let size: i32 = ${side};
  var u: vec2f = ${first ? (prev ? `${prev}Raw(clamp(c / 2, vec2i(0), vec2i(${side / 2 - 1}))).xy * 2.0` : 'vec2f(0.0)') : `${c.grid}_w${n}Raw(c).xy`};
  var a: vec3f = vec3f(0.0);
  var b: vec2f = vec2f(0.0);
  for (var y: i32 = -2; y < 3; y++) { for (var x: i32 = -2; x < 3; x++) {
    let q: vec2i = clamp(c + vec2i(x, y), vec2i(0), vec2i(size - 1));
    let here: vec4f = ${s}Raw(q);
    let back: vec2f = clamp(vec2f(q) + u, vec2f(0.0), vec2f(f32(size - 1)));
    let i: vec2i = vec2i(floor(back));
    let t: vec2f = back - floor(back);
    let j: vec2i = min(i + vec2i(1), vec2i(size - 1));
    let was: f32 = mix(mix(${s}Raw(i).y, ${s}Raw(vec2i(j.x, i.y)).y, t.x), mix(${s}Raw(vec2i(i.x, j.y)).y, ${s}Raw(j).y, t.x), t.y);
    let w: f32 = exp(-f32(x * x + y * y) / 4.5);
    a = a + w * vec3f(here.z * here.z, here.z * here.w, here.w * here.w);
    b = b + w * here.zw * (was - here.x);
  } }
  let least: f32 = 0.00002 + 0.002 * (a.x + a.z);
  a.x = a.x + least;
  a.z = a.z + least;
  let det: f32 = a.x * a.z - a.y * a.y;
  u = u - clamp(vec2f(a.z * b.x - a.y * b.y, a.x * b.y - a.y * b.x) / max(det, 0.0000000001), vec2f(-2.0), vec2f(2.0));
  return vec4f(u, sqrt((a.x + a.z) / 11.0), 0.0);`; };
// The spread along one direction: a mean that counts a place as much as there was to hold on to.
const spread = (c, from, way, begin) => { c.read(from); const last = sideOf(c) / 2 - 1;
  return `  let wide: f32 = 0.7 + ${c.u('calm')} * 8.0;
  let reach: i32 = i32(ceil(wide * 2.0));
  var sum: vec4f = vec4f(0.0);
  var all: f32 = 0.0;
  for (var k: i32 = -reach; k <= reach; k++) {
    let w: f32 = exp(-0.5 * f32(k * k) / (wide * wide));
    let s: vec4f = ${from}Raw(clamp(c + ${way} * k, vec2i(0), vec2i(${last})));
${begin ? '    let held: f32 = smoothstep(0.004, 0.02, s.z);\n    sum = sum + w * vec4f(s.xy * held, held, 0.0);' : '    sum = sum + w * s;'}
    all = all + w;
  }
  return sum / all;`; };
// The flow at p, in pixels a second, and how much there was to hold on to.
const flowAt = (c) => c.fn('went', 'vec4f', () => { const g = c.grid, last = sideOf(c) / 2 - 1; return `  let s: vec2f = clamp(p / ${STEP(c, 2)} - 0.5, vec2f(0.0), vec2f(${last}.0));
  let i: vec2i = vec2i(floor(s));
  let t: vec2f = s - floor(s);
  let j: vec2i = min(i + vec2i(1), vec2i(${last}));
  let v: vec4f = mix(mix(${g}Raw(i), ${g}Raw(vec2i(j.x, i.y)), t.x), mix(${g}Raw(vec2i(i.x, j.y)), ${g}Raw(j), t.x), t.y);
  return vec4f(v.xy / (v.z + 0.02) * -${STEP(c, 2)} * U.cell * ${(60 / GAP).toFixed(1)}, v.z, 0.0);`; });

const opticalFlow = {
  moves: true,
  group: 'Filter', title: 'Optical Flow', mask: false, also: ['Motion vectors', 'Motion', 'Lucas Kanade', 'Velocity', 'Motion detection', 'Movement', 'Frame difference', 'BB Optical Flow'],
  help: 'Says for every place of a film or a camera which way the picture moves there and how fast, in pixels a second. "flow" pushes a Smoke or a Trail, or carries points (a Point Flow with "speed" on 1). ' +
    '"mask" is white where something moves. For one thing that has to be held on to for long, use a Point Tracker.',
  uses: ['smoke that is waved away by whoever stands in front of the camera', 'paint that is only left behind where something moves'],
  in: [{ name: 'source', type: 'color', help: 'the picture to look at: a Film In, a Camera In or anything that moves' }],
  types: { flow: { type: 'vector', label: 'flow' }, mask: { type: 'mono', label: 'mask' } },
  params: {
    gain: { v: 1, min: -20, max: 20, soft: [0, 5], help: 'makes the flow stronger. 1 is as fast as in the picture; below 0 it goes the other way' },
    calm: { v: 0.25, min: 0, max: 1, help: 'how far around a place counts along: low is precise and restless, high is smooth. A Time Filter behind it smooths over time' },
    threshold: { v: 60, min: 0, max: 2000, soft: [0, 400], help: 'for "mask": how many pixels a second something has to move' },
    quality: { v: 'normal', fixed: true, choice: Object.keys(SIDES), help: 'how large the picture is that it compares: 256, 384 or 640 places on its longest side. "fine" sees smaller things and asks more of the video card' },
  },
  state: {
    prec: 'f16',
    steps: (c) => {
      const S = sideOf(c), box = (n) => [S / 2 ** n, S / 2 ** n];
      const list = [
        { to: 'seen', size: box(0), body: (x) => `  let k: f32 = ${STEP(x)};
  let p: vec2f = min((vec2f(c) + 0.5) * k, U.view / U.cell - 0.5);
  let l: f32 = 0.25 * dot(${['-0.25, -0.25', '0.25, -0.25', '-0.25, 0.25', '0.25, 0.25'].map((o) => x.in('source', `(p + vec2f(${o}) * k)`) + '.rgb').join(' + ')}, ${LUMA});
  let s: vec4f = ${x.grid}_seenRaw(c);
  return select(vec4f(l, s.xyz), vec4f(l), U.frame < 0.5);` },
        ...[1, 2, 3].map((n) => ({ to: `s${n}`, size: box(n), body: (x) => half(x, n) })),
      ];
      for (const [n, rounds] of [[3, 3], [2, 2], [1, 2]]) for (let r = 0; r < rounds; r++) list.push({ to: `w${n}`, size: box(n), body: (x) => better(x, n, r === 0) });
      list.push({ to: 'm', size: box(1), body: (x) => spread(x, `${x.grid}_w1`, 'vec2i(1, 0)', true) }, { to: '', size: box(1), body: (x) => spread(x, `${x.grid}_m`, 'vec2i(0, 1)', false) });
      return list;
    },
  },
  out: {
    flow: (c) => `  return vec4f(${flowAt(c)}(p).xy * ${c.u('gain')}, 0.0, 0.0);`,
    mask: (c) => `  let v: vec4f = ${flowAt(c)}(p);
  return vec4f(smoothstep(0.5, 1.0, length(v.xy) / max(${c.u('threshold')}, 0.001)));`,
  },
};

// The four corners, in cells, and how much they are seen.
const corners = (c) => (c.wired('points') ? `  let q0: Point = ${c.pts('points')}(0u);
  let q1: Point = ${c.pts('points')}(1u);
  let q2: Point = ${c.pts('points')}(2u);
  let q3: Point = ${c.pts('points')}(3u);
  let a: vec2f = q0.pos.xy;
  let b: vec2f = q1.pos.xy;
  let d: vec2f = q2.pos.xy;
  let e: vec2f = q3.pos.xy;
  let there: f32 = clamp(min(min(q0.col.a, q1.col.a), min(q2.col.a, q3.col.a)), 0.0, 1.0);
` : ['a', 'b', 'd', 'e'].map((v, i) => `  let ${v}: vec2f = vec2f(${c.u(`x${i + 1}`)}, ${c.u(`y${i + 1}`)}) * 0.01 * full;\n`).join('') + '  let there: f32 = 1.0;\n');
const cross = (a, b) => `(${a}.x * ${b}.y - ${a}.y * ${b}.x)`;
// The picture that goes in: a part around the middle of the canvas.
const PART = (c) => `vec2f(${c.u('width')}, ${c.u('height')}) * 0.01`;
const cornerPin = {
  group: 'Filter', title: 'Corner Pin', gizmo: { kind: 'corners' }, also: ['Pin', 'Perspective', 'Four points', 'Quad', 'Distort', 'Screen replacement', 'Homography', 'Rectify', 'Flatten', 'Keystone', 'Projection mapping'],
  help: 'Puts a picture in perspective, with its corners on four points: a poster on a wall, a screen in a film. Drag the corners, or wire in the points of a Point Tracker with four points, clicked from the top left with the clock. The picture then fades when a point is lost. ' +
    '"flatten" does the opposite: what lies between the four points fills the canvas, seen from straight ahead.',
  uses: ['your own picture on a screen that moves in a film', 'a picture that has to fit on a wall when the projector stands askew', 'a painting photographed from the side, made straight'],
  in: [{ name: 'source', help: 'the picture that goes on the four points' }, { name: 'points', type: 'points', aside: true, help: 'the first four points are the corners: top left, top right, bottom right, bottom left. Without it the corners below' }],
  types: { out: { from: 'source' } },
  params: {
    way: { v: 'onto the points', choice: ['onto the points', 'flatten'], help: '"onto the points" puts the picture on them, "flatten" makes what lies between them fill the canvas' },
    width: { v: 100, min: 1, max: 100, help: 'how much of the canvas goes on the points, around its middle, in % of its width. Lower for a picture that does not fill the canvas' },
    height: { v: 100, min: 1, max: 100, help: 'the same for its height' },
    smooth: { v: 'on', choice: ['on', 'off'], help: '"on" looks at four places for every pixel, so a picture that becomes small stays calm. "off" is faster' },
    ...Object.fromEntries([['top left', 25, 25], ['top right', 75, 25], ['bottom right', 75, 75], ['bottom left', 25, 75]].flatMap(([name, x, y], i) => [
      [`x${i + 1}`, { tab: 'Corners', row: 'c' + i, v: x, min: -100, max: 200, soft: [0, 100], help: `the ${name} corner, in % of the canvas width` }], [`y${i + 1}`, { tab: 'Corners', row: 'c' + i, v: y, min: -100, max: 200, soft: [0, 100], help: `the ${name} corner, in % of the canvas height` }]])),
  },
  tabs: { Corners: false },
  out: { out: (c) => { const four = c.choice('smooth') === 'on', spots = four ? ['-0.25, -0.25', '0.25, -0.25', '-0.25, 0.25', '0.25, 0.25'] : ['0.0, 0.0'], flat = c.choice('way') === 'flatten';
    // From the unit square to the four points: (g u + h v + 1) (x, y) = a + u A + v B.
    return `  let full: vec2f = U.view / U.cell;
${corners(c)}  let d1: vec2f = b - d;
  let d2: vec2f = e - d;
  let ds: vec2f = a - b + d - e;
  let den: f32 = ${cross('d1', 'd2')};
  if (abs(den) < 0.000001 || there <= 0.0) { return vec4f(0.0); }
  let g: f32 = ${cross('ds', 'd2')} / den;
  let h: f32 = ${cross('d1', 'ds')} / den;
  let ab: vec2f = b - a + g * b;
  let ae: vec2f = e - a + h * e;
  let part: vec2f = ${PART(c)};
  var sum: vec4f = vec4f(0.0);
${spots.map((o) => (flat ? `  {
    let t: vec2f = ((p + vec2f(${o})) / full - 0.5) * part + 0.5;
    let w: f32 = g * t.x + h * t.y + 1.0;
    if (w > 0.0001) { let q: vec2f = (a + ab * t.x + ae * t.y) / w; sum = sum + ${c.in('source', 'q')}; }
  }
` : `  {
    let q: vec2f = p + vec2f(${o});
    let l: vec2f = ab - g * q;
    let m: vec2f = ae - h * q;
    let r: vec2f = q - a;
    let det: f32 = ${cross('l', 'm')};
    if (abs(det) > 0.000001) {
      let t: vec2f = vec2f(${cross('r', 'm')}, ${cross('l', 'r')}) / det;
      if (g * t.x + h * t.y + 1.0 > 0.0001) {
        // how far inside, in pixels, as steep as the picture lies here: a soft edge of one pixel
        let slope: vec2f = vec2f(length(vec2f(m.y, -m.x)), length(vec2f(l.y, -l.x))) / abs(det) / U.cell;
        let into: vec2f = min(t, 1.0 - t) / max(slope, vec2f(0.0000001));
        let k: f32 = clamp(min(into.x, into.y) + 0.5, 0.0, 1.0);
        if (k > 0.0) { let s: vec2f = ((clamp(t, vec2f(0.0), vec2f(1.0)) - 0.5) * part + 0.5) * full; sum = sum + ${c.in('source', 's')} * k; }
      }
    }
  }
`)).join('')}  return sum * ${(1 / spots.length).toFixed(2)} * there;`; } },
};

export const FLOW_NODES = { opticalflow: opticalFlow, cornerpin: cornerPin };
