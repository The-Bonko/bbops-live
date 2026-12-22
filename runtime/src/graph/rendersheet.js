// bbops live — Render Sheet: a grid of points as a closed surface, with a picture on it.
//
// Every point draws the square between itself and the points beside, below and across from it, sorted by depth. Which points
// those are follows from how many are beside each other ("wide"): the runtime finds that where the points are made (laid in
// compile.js). It gives what a Render Points gives a Shade, its colour, depth and normal, so a sheet stands in the same light
// as everything else. Its shadow is that of the first Light, drawn as the lamp sees it: sheetshadow, put in by
// resolvePointShadows() (pointshadow.js), which the Shade reads as it does the shadow of points.

import { LENS, cellOf, extOf, sheetOf, surfaceOut } from './shade.js';

const MID = 'U.grid * 0.5';
const PLAIN = { back: ['plain'] };

// The point at this corner of the square as q, its place in the sheet as uv, and "there": 0 when a corner is missing.
const corner = (c) => {
  const pts = c.pts('points');
  return `  var s: Splat;
  s.pos = vec4f(0.0);
  s.col = vec4f(0.0);
  s.fw = 1.0;
  s.more = vec4f(0.0);
  let many: i32 = i32(${c.u('n')} + 0.5);
  let wide: i32 = i32(${c.u('wide')} + 0.5);
  let i0: i32 = i32(i);
  if (wide < 2 || i0 + wide + 1 >= many || i0 % wide + 1 >= wide) { return s; }
  // A square of which one point is not there is a triangle: that corner goes to the one beside it.
  let has: vec4f = step(vec4f(0.0000001), vec4f(${pts}(i).size, ${pts}(i + 1u).size, ${pts}(i + u32(wide)).size, ${pts}(i + u32(wide) + 1u).size));
  if (has.x + has.y + has.z + has.w < 2.5) { return s; }
  let right: f32 = step(0.0, corner.x);
  let mine: f32 = mix(mix(has.x, has.y, right), mix(has.z, has.w, right), step(0.0, corner.y));
  let x: i32 = i0 % wide + i32(mix(1.0 - right, right, mine) + 0.5);
  let y: i32 = i0 / wide + i32(step(0.0, corner.y));
  let j: i32 = y * wide + x;
  let tall: i32 = many / wide${c.choice('sides') === 'two' ? ' / 2' : ''};
  let q: Point = ${pts}(u32(j));
  let uv: vec2f = vec2f(f32(x) / f32(wide - 1), f32(y${c.choice('sides') === 'two' ? ' % tall' : ''}) / f32(max(tall - 1, 1)));
`;
};
// Where a point is in front of the camera. (Behind a Camera its x and y are those on the screen.)
const spotOf = (c) => c.fn('spot', 'vec3f', () => `  let q: Point = ${c.pts('points')}(u32(j));
  let lens: vec4f = ${LENS(c)};
  return vec3f((q.pos.xy - ${MID}) / max(lens.y * mix(1.0, lens.x / max(lens.x - q.pos.z, 0.01 * lens.x), lens.z), 0.0001), q.pos.z);`, ', j: i32');
// Which way the sheet faces there; a neighbour that is not there does not count.
const facing = (c, spot) => (c.choice('sides') === 'two' ? c.fn('faces', 'vec3f', () => {
  // On the seam the skin goes on at the other side.
  const pts = c.pts('points'), next = (k, dx, dy) => `  var ${k}: vec3f = me;
  if (${pts}(u32((y + ${dy}) * wide + x + ${dx})).size > 0.0) { ${k} = ${spot}(vec2f(0.0), (y + ${dy}) * wide + x + ${dx}); }
  else if (${pts}(u32((over - ${dy}) * wide + x - ${dx})).size > 0.0) { ${k} = ${spot}(vec2f(0.0), (over - ${dy}) * wide + x - ${dx}); }
`;
  return `  let me: vec3f = ${spot}(vec2f(0.0), y * wide + x);
  var over: i32 = y + tall;
  if (y >= tall) { over = y - tall; }
${next('l', -1, 0)}${next('r', 1, 0)}${next('u', 0, -1)}${next('d', 0, 1)}  let n: vec3f = cross(r - l, d - u);
  if (length(n) < 0.0000001) { return vec3f(0.0, 0.0, 1.0); }
  return n / length(n);`;
}, ', x: i32, y: i32, wide: i32, tall: i32') : c.fn('faces', 'vec3f', () => `  let me: vec3f = ${spot}(vec2f(0.0), y * wide + x);
  let l: vec3f = mix(me, ${spot}(vec2f(0.0), y * wide + max(x - 1, 0)), select(0.0, 1.0, ${c.pts('points')}(u32(y * wide + max(x - 1, 0))).size > 0.0));
  let r: vec3f = mix(me, ${spot}(vec2f(0.0), y * wide + min(x + 1, wide - 1)), select(0.0, 1.0, ${c.pts('points')}(u32(y * wide + min(x + 1, wide - 1))).size > 0.0));
  let u: vec3f = mix(me, ${spot}(vec2f(0.0), max(y - 1, 0) * wide + x), select(0.0, 1.0, ${c.pts('points')}(u32(max(y - 1, 0) * wide + x)).size > 0.0));
  let d: vec3f = mix(me, ${spot}(vec2f(0.0), min(y + 1, tall - 1) * wide + x), select(0.0, 1.0, ${c.pts('points')}(u32(min(y + 1, tall - 1) * wide + x)).size > 0.0));
  let n: vec3f = cross(r - l, d - u);
  if (length(n) < 0.0000001) { return vec3f(0.0, 0.0, 1.0); }
  return n / length(n);`, ', x: i32, y: i32, wide: i32, tall: i32'));

// The picture that lies on the sheet, at this place of it.
const printed = (c) => {
  if (!c.wired('picture')) return 'vec4f(1.0)';
  if (c.choice('fit') === 'whole canvas') return c.in('picture', 'at * U.grid');
  return c.in('picture', `U.grid * 0.5 + (at - 0.5) * ${c.fn('part', 'vec2f', () => `  let shape: f32 = max(${c.u('wide')} - 1.0, 1.0) / max(floor(${c.u('n')} / max(${c.u('wide')}, 1.0)${c.choice('sides') === 'two' ? ' * 0.5' : ''}) - 1.0, 1.0);
  let tall: f32 = min(U.grid.y, U.grid.x / shape);
  return vec2f(tall * shape, tall);`)}(vec2f(0.0))`);
};
const gone = '  if (print.a * see < 0.5) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n';

const PARAMS = {
  sides: { v: 'one', choice: ['one', 'two'], help: '"two" is a closed skin, as a Shape to Sheet makes: a front and a back, each with the whole picture on it' },
  fit: { v: 'middle', choice: ['middle', 'whole canvas'], help: 'which part of "picture" lies on the sheet: "middle" is the largest part of it with the shape of the grid, so squares stay squares; "whole canvas" pulls all of it over the sheet' },
  back: { v: 'the same', choice: ['the same', 'plain'], help: 'what the back looks like: the picture showing through, or one colour as the paper of a poster' },
  backcolour: { when: PLAIN, late: true, v: [0.85, 0.85, 0.82], help: 'for "plain": the colour of the back' },
  gain: { v: 1, min: 0, max: 10, help: 'brightness' },
  grid: { v: 'picture', choice: ['picture', 'fine', 'full', 'half'], help: 'how fine it is drawn: "picture" goes with the pixels of the picture, two cells along each side of one; "fine" is twice as fine as the grid of the canvas' },
  columns: { v: 0, min: 0, max: 4096, step: 1, port: false, help: 'how many points are beside each other in a row. 0 finds it by itself: the columns of a Point Pattern, or the points of a strand' },
  n: { v: 0, hidden: true }, // how many points come in, and how many of them are beside each other: filled in by the runtime
  wide: { v: 0, hidden: true },
};
const laid = (get) => get('columns');
const IN = [{ name: 'points', type: 'points', help: 'a grid of points, row by row: a Point Pattern on "grid", also after nodes that move it or a Points block. The strands of a Strands become one sheet, strand beside strand' },
  { name: 'picture', type: 'color', help: 'what is on it: a Text, a film, any picture. Where that is clear there is a hole' }];

export const renderSheetNode = {
  counts: 'points', laid,
  group: 'Points', title: 'Render Sheet', also: ['Cloth', 'Fabric', 'Mesh', 'Surface', 'Grid', 'Plane', 'Poster', 'Flag', 'Terrain', 'Landscape', 'Heightfield', 'Skin', 'Paper', 'Ribbon', 'Points to surface'],
  help: 'Draws a grid of points as one closed surface with a picture on it. Wire its "surface" into a Shade for light, folds and shadow; "out" is the plain picture, without light. ' +
    'It is for points that lie in rows, such as a Point Pattern on "grid": whatever moves those points bends the sheet. A point of size 0 leaves a hole. Points carry their own colour, which is laid over the picture. ' +
    'With "point shadows" on the Shade it throws its shadow on itself and on what is behind it.',
  uses: ['a poster of cloth on a wall', 'a landscape made of a noise or of sound'],
  in: [...IN, { name: 'camera', type: 'camera', help: 'a Camera (or a Camera Blend) to look through; without one you look straight from the front' }],
  types: { out: 'color', surface: 'surface', depth: { type: 'mono', label: 'depth' }, normal: { type: 'color', label: 'normal' } },
  params: PARAMS,
  hold: {
    prec: 'f16',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c) => [{ to: '', ...sheetOf(c), count: 'points', blend: () => 'depth', more: 4, splat: drawn, frag: (k) => `  let at: vec2f = more.xy;
  let see: f32 = more.w;
  var print: vec4f = ${printed(k)};
${gone}${k.choice('back') === 'plain' ? `  if (more.z < 0.0) { return vec4f(${k.u('backcolour')} * ${k.u('gain')}, 1.0); }\n` : ''}  return vec4f(print.rgb / max(print.a, 0.0001) * col.rgb / max(see, 0.0001) * ${k.u('gain')}, 1.0);` },
    ...(c.asked('depth') || c.asked('normal') ? [{ to: 's', ...sheetOf(c), prec: 'f32', count: 'points', blend: () => 'nearest', more: 4, splat: (k) => drawn(k, true), frag: (k) => `  let at: vec2f = more.xy;
  let see: f32 = more.w;
  let print: vec4f = ${printed(k)};
${gone}  // It faces the one who looks, on both sides.
  var n: vec3f = col.xyz * select(1.0, -1.0, more.z < 0.0);
  n = n / max(length(n), 0.00001);
  if (n.z < 0.0) { n = vec3f(n.xy / max(length(n.xy), 0.00001), 0.0); }
  return vec4f(n.xy, col.w * U.cell, 1.0);` }] : [])],
  },
  out: { out: (c) => `  return ${c.grid}At(p);`, surface: surfaceOut.surface, depth: surfaceOut.depth, normal: surfaceOut.normal },
};

function drawn(c, light = false) {
  light = light === true;
  const spot = spotOf(c);
  return `${corner(c)}  let cellsz: f32 = ${cellOf(c)};
  let ext: vec2f = ${extOf(c)};
  let lens: vec4f = ${LENS(c)};
  let here: vec3f = ${spot}(vec2f(0.0), j);
  let n: vec3f = ${facing(c, spot)}(vec2f(0.0), x, y, wide, tall);
  s.pos = vec4f(q.pos.xy / ext, 1.0, 0.5 - atan(q.pos.z / U.grid.y) * 0.3183099);
  s.col = ${light ? 'vec4f(n, lens.x - q.pos.z)' : 'q.col'};
  s.more = vec4f(uv, dot(n, normalize(vec3f(here.xy * -lens.z, max(lens.x - here.z, 0.01 * lens.x)))), q.col.a);
  return s;`;
}

// The sheet as the first lamp sees it (see pointshadow.js: the same map, so the Shade reads both in the same way).
export const sheetShadow = (mapOf) => ({
  hidden: true, group: 'Utility', counts: 'points', laid, title: 'Sheet Shadow', help: 'A sheet as the lamp sees it.',
  in: [...IN, { name: 'room' }, { name: 'la' }, { name: 'lb' }, { name: 'lc' }], types: { out: 'value' }, params: PARAMS,
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c0) => [{ to: '', size: [mapOf(c0), mapOf(c0)], count: 'points', blend: () => 'nearest', more: 4,
      splat: (c) => { c.lib('lights'); c.lib('seenbylamp'); const spot = c.fn('spot', 'vec3f', () => `  let q: Point = ${c.pts('points')}(u32(j));\n  return vec3f(q.pos.xy - ${MID}, q.pos.z);`, ', j: i32'); return `${corner(c)}  let la: vec4f = ${c.in('la', MID)};
  let lb: vec4f = ${c.in('lb', MID)};
  let lc: vec4f = ${c.in('lc', MID)};
  let m: vec4f = seenByLamp(la, lb, lc, ${c.in('room', MID)}.x, vec3f(q.pos.xy - ${MID}, q.pos.z));
  // Further from the lamp the more it is seen from its side, or a slope would lie in its own shadow.
  let l: vec3f = lampAt(la, lb, lc, vec3f(q.pos.xy, q.pos.z)).xyz;
  let side: f32 = clamp(abs(dot(${facing(c, spot)}(vec2f(0.0), x, y, wide, tall), l)), 0.12, 1.0);
  let slope: f32 = sqrt(1.0 - side * side) / side;
  s.pos = vec4f(m.xy * 0.5 + 0.5, select(0.0, 1.0, max(abs(m.x), abs(m.y)) < 1.2), (m.z + slope) / (m.z + slope + U.grid.y));
  s.more = vec4f(uv, m.z + slope * min(4.0 / (m.w * ${mapOf(c)}.0) + 0.3, 1.5), q.col.a);
  return s;`; },
      frag: (c) => `  let at: vec2f = more.xy;
  let see: f32 = more.w;
  let print: vec4f = ${printed(c)};
${gone}  return vec4f(more.z, 0.0, 0.0, 1.0);`,
    }],
  },
  out: { out: (c) => `  return ${c.grid}Raw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${mapOf(c) - 1})));` },
});

