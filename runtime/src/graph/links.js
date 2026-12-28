// bbops live — Links and Link Lines: points joined in pairs, as the threads of a graph, a net or a mobile.
//
// A link is a point of its own: "from" and "to" are the rows of the two points it joins (a and b), "length" how far apart
// they belong (c, in cells). So a link goes over a points wire as a table does, and no new kind of wire is needed. Which
// pairs there are is said by "join": every point to the next one, to one hub, to the rows a column of a Table names, or
// to its nearest neighbours where they were born.
//
// Links says which points belong together. A Hold Together on "links" keeps them together in a Points block, and a
// Link Lines draws them: for every link a row of points along a curve between the two points as they are now, which a
// Render Lines makes a line of (with its dashes, pulses and light).
//
// Everything is worked out on the graphics card for every point by itself, in a fixed order, so it is the same on WebGPU
// and WebGL2.

import { nearGrid, sideFor } from './near.js';

const MOST = 1048576;
const perOf = (get) => {
  const join = get('join');
  if (join === 'columns') return Math.max(1, Math.min(3, columnsOf(get('columns')).length));
  if (join === 'nearest') return +get('nearest') || 1;
  return 1;
};
const columnsOf = (text) => String(text ?? '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 3);
const ALL = ['chain', 'loop', 'hub', 'columns', 'nearest'];

// The link from row s to row j, once j is known: the same for links found where the points were born and found again live.
const joined = (c, pts) => `  if (j < 0 || j >= n) { return r; }
  let o: Point = ${pts}(u32(j));
  if (o.size <= 0.0 || o.life < 0.0) { return r; }
  var far: f32 = ${c.u('length')}; // (in cells already, as every length in pixels)
  if (far <= 0.0) { far = length(o.pos - q.pos); }
  far = max(far, (q.size + o.size) * ${c.u('room')});
  r = q;
  r.pos = (q.pos + o.pos) * 0.5;
  r.vel = vec3f(0.0);
  r.size = 1.0 / U.cell;
  r.a = f32(s);
  r.b = f32(j);
  r.c = far * max(${c.u('scale')}, 0.0);
  return r;`;

export const linksNode = {
  group: 'Points', title: 'Links', also: ['Pairs', 'Edges', 'Connections', 'Graph', 'Network', 'Springs', 'Constraints', 'Wires', 'Threads', 'Bonds', 'Joints', 'Mobile', 'Net', 'Web'],
  help: 'Joins points in pairs: every point to the next one, to one hub, to the rows a column of a Table names, or to its nearest neighbours. Every link is a point of its own that carries "from" and "to" (the rows it joins) and "length" (how far apart they belong). ' +
    'Wire the points as they are born, in front of the Points Begin. Wire the links into a Hold Together on "links", which keeps the pairs together in the block, and into a Link Lines, which draws them.',
  uses: ['the threads between the swatches of a falling graph', 'a mobile of shapes on threads', 'a net that holds together'],
  in: [{ name: 'points', type: 'points', help: 'the points to join, as they are born: a Table, a Point Pattern, the points of a Text' }],
  types: { out: 'points' },
  params: {
    join: { v: 'chain', choice: ALL, fixed: true, help: '"chain": every point to the next one (points with another "path" are not joined). "loop": the same, and the last back to the first. "hub": every point to the point of row "hub". "columns": every point to the rows that its numbers in "columns" name, counted from 1 (0 is none), as a Table gives them. "nearest": every point to the nearest points around it where they were born' },
    hub: { show: { join: ['hub'] }, v: 1, min: 1, max: MOST, step: 1, help: 'for "hub": the row of the point all others hang on, counted from 1' },
    columns: { show: { join: ['columns'] }, v: 'to', code: true, line: true, help: 'for "columns": the names of up to three columns of a Table, with commas between them, that each say which row this row is joined to' },
    nearest: { show: { join: ['nearest'] }, v: '2', choice: ['1', '2', '3', '4'], help: 'for "nearest": to how many of its nearest points every point is joined' },
    reach: { show: { join: ['nearest'] }, v: 0, min: 0, max: 4000, soft: [0, 400], px: true, help: 'for "nearest": no link is longer than this, in pixels; 0 has no limit' },
    live: { show: { join: ['nearest'] }, late: true, v: 'off', choice: ['off', 'on'], fixed: true, help: 'for "nearest": "on" finds the nearest points again in every step, as the points are now, so links come and go as points move: a plexus. Wire the points that move (out of a Points End) and set a "reach": it looks only that far, through a grid of cells of "reach" wide that counts eight points a cell. A pair is joined once, also when both are among the nearest of the other' },
    length: { v: 0, min: 0, max: 4000, soft: [0, 400], px: true, help: 'how far apart a pair belongs, in pixels. 0: as far as they are apart where they are born, and never closer than "room" says' },
    room: { v: 1.2, min: 0, max: 10, soft: [0, 3], help: 'a pair is never closer than their two sizes together, times this: so discs on a link do not lie in each other. 0 lets them' },
    scale: { v: 1, min: 0, max: 4, soft: [0.2, 2], help: 'makes every length that much longer or shorter' },
  },
  count: (get, into) => Math.min(MOST, perOf(get) * into('points')),
  names: () => [{ name: 'from', slot: 'a' }, { name: 'to', slot: 'b' }, { name: 'length', slot: 'c' }],
  out: { out: (c) => {
    const per = perOf((k) => c.choice(k)), join = c.choice('join'), pts = c.pts('points'), path = c.given('path');
    c.lib('nopoint');
    const pair = {
      chain: `  var j: i32 = s + 1;
  if (j >= n) { j = -1; }
${path ? `  if (j >= 0) { let o: Point = ${pts}(u32(j)); if (abs(o.${path} - q.${path}) > 0.5) { j = -1; } }\n` : ''}`,
      loop: '  var j: i32 = (s + 1) % n;\n  if (n < 2) { j = -1; }\n',
      hub: `  var j: i32 = i32(${c.u('hub')} + 0.5) - 1;\n  if (j == s) { j = -1; }\n`,
      // (worked out only when chosen: it asks the points for the names of the columns)
      columns: () => {
        const names = columnsOf(c.choice('columns'));
        return `  var v: f32 = 0.0;\n${names.map((name, k) => `  if (kk == ${k}) { v = ${c.own(name)}; }\n`).join('')}  var j: i32 = i32(floor(v + 0.5)) - 1;\n  if (j == s) { j = -1; }\n`;
      },
      // The kk-th nearest: each round the nearest that comes after the one before, by distance and then by row.
      nearest: `  var j: i32 = -1;
  var lastD: f32 = -1.0;
  var lastJ: i32 = -1;
  for (var r: i32 = 0; r <= kk; r++) {
    var bestD: f32 = 1e30;
    var bestJ: i32 = -1;
    for (var t: i32 = 0; t < n; t++) {
      if (t == s) { continue; }
      let o: Point = ${pts}(u32(t));
      if (o.size <= 0.0 || o.life < 0.0) { continue; }
      let d: f32 = length(o.pos - q.pos);
      let after: bool = d > lastD || (d == lastD && t > lastJ);
      let before: bool = d < bestD || (d == bestD && t < bestJ);
      if (after && before) { bestD = d; bestJ = t; }
    }
    lastD = bestD;
    lastJ = bestJ;
  }
  j = lastJ;
  if (j >= 0 && ${c.u('reach')} > 0.0 && lastD > ${c.u('reach')}) { j = -1; }
`,
    }[join];
    const pairText = typeof pair === 'function' ? pair() : pair;
    return `  let n: i32 = i32(${c.many('points')});
  let s: i32 = i32(i / ${per}u);
  let kk: i32 = i32(i % ${per}u);
  if (s >= n) { return noPoint(i); }
  let q: Point = ${pts}(u32(s));
  var r: Point = noPoint(i);
  if (q.size <= 0.0 || q.life < 0.0) { return r; }
${pairText}${joined(c, pts)}`;
  } },
};

// ------------------------------------------------------------------------------------------------------- Links, live
// The engine of a Links on "nearest" with "live" on (fronts.js): the nearest points are looked for again in every step, as
// the points are now. Three kinds of grid: where every point is (p), the neighbour grid (near.js), and for every link the
// row it goes to, plus one (0: none). A point looks at the cells around it, keeps its "nearest" best by distance and then
// by row, and the kk-th is its link. A pair that both ways are among the nearest is kept by the lower row only: the higher
// one asks where it stands among the nearest of the lower one. All of it is the same in whatever order it is worked out.

const ACROSS = 1024;
const rowsOf = (many) => [ACROSS, Math.max(1, Math.ceil(many / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const reachOf = (c) => `max(${c.u('reach')}, 0.01)`;
const nearLive = nearGrid({ key: 'n', count: 'points', slots: 8, side: (c) => sideFor(c.room('points')), size: reachOf, place: (c, i) => { c.read(c.grid + '_p'); return at(c.grid + '_p', i); } });
const perLive = (c) => +c.choice('nearest') || 1;

export const linksLiveNode = {
  ...linksNode, hidden: true, also: [], uses: undefined, topics: undefined, after: undefined,
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => {
      const P = perLive(c);
      return [
        { to: 'p', size: rowsOf(c.room('points')), body: (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let q: Point = ${c.pts('points')}(u32(i));
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(q.pos, 1.0);` },
        ...nearLive.steps(c),
        { to: '', size: rowsOf(c.room('points') * P), body: (c) => { const p = c.grid + '_p'; c.read(p); const ks = Array.from({ length: P }, (_, m) => m); return `  let i: i32 = c.y * ${ACROSS} + c.x;
  let n: i32 = i32(${c.many('points')});
  let s: i32 = i / ${P};
  let kk: i32 = i % ${P};
  if (s >= n) { return vec4f(0.0); }
  let here: vec4f = ${at(p, 's')};
  if (here.w < -0.5) { return vec4f(0.0); }
  let me: vec3f = here.xyz;
  let far: f32 = ${reachOf(c)};
${ks.map((m) => `  var bestD${m}: f32 = 1e30;
  var bestJ${m}: i32 = 2147483647;
`).join('')}${nearLive.each(c, 'me', (t) => `      if (${t} == s) { continue; }
      let b: vec4f = ${at(p, t)};
      if (b.w < -0.5) { continue; }
      var d: f32 = length(b.xyz - me);
      if (d > far) { continue; }
      var t2: i32 = ${t};
${ks.map((m) => `      if (d < bestD${m} || (d == bestD${m} && t2 < bestJ${m})) { let od: f32 = bestD${m}; let oj: i32 = bestJ${m}; bestD${m} = d; bestJ${m} = t2; d = od; t2 = oj; }
`).join('')}`, 't')}  var j: i32 = -1;
  var dj: f32 = 0.0;
${ks.map((m) => `  if (kk == ${m} && bestD${m} < 1e29) { j = bestJ${m}; dj = bestD${m}; }
`).join('')}  if (j < 0) { return vec4f(0.0); }
  if (j < s) {
    // Does s stand among the nearest of j? Then j has this link already.
    let them: vec3f = ${at(p, 'j')}.xyz;
    let dsj: f32 = length(me - them);
    var before: i32 = 0;
    var seen: bool = false;
${nearLive.each(c, 'them', (t) => `      if (${t} == j) { continue; }
      if (${t} == s) { seen = true; continue; }
      let b: vec4f = ${at(p, t)};
      if (b.w < -0.5) { continue; }
      let d: f32 = length(b.xyz - them);
      if (d > far) { continue; }
      if (d < dsj || (d == dsj && ${t} < s)) { before = before + 1; }`, 't')}    if (seen && before < ${P}) { return vec4f(0.0); }
  }
  return vec4f(f32(j) + 1.0, dj, 0.0, 1.0);`; } },
      ];
    },
  },
  out: { out: (c) => {
    const P = perLive(c), pts = c.pts('points');
    c.lib('nopoint');
    c.read(c.grid);
    return `  let n: i32 = i32(${c.many('points')});
  let s: i32 = i32(i / ${P}u);
  if (s >= n) { return noPoint(i); }
  let q: Point = ${pts}(u32(s));
  var r: Point = noPoint(i);
  if (q.size <= 0.0 || q.life < 0.0) { return r; }
  let j: i32 = i32(${at(c.grid, 'i32(i)')}.x + 0.5) - 1;
${joined(c, pts)}`;
  } },
};

// ---------------------------------------------------------------------------------------------------------------- Link Lines

const SHAPES = ['straight', 'sag', 'wire'];
const LINES = { draw: ['lines'] }, TRIANGLES = { draw: ['triangles'] }, FADES = { fade: ['on'] }, FADES_LINES = { fade: ['on'], draw: ['lines'] };
export const linkLinesNode = {
  group: 'Points', title: 'Link Lines', also: ['Draw links', 'Wires', 'Threads', 'Edges', 'Graph lines', 'Connections', 'Cables', 'Noodles', 'Strings', 'Network lines', 'Plexus'],
  help: 'Draws the links of a Links node between points as they are now: for every link a row of points along a curve from one point to the other, which a Render Lines makes a line of. ' +
    'Wire the points the links join (out of a Points block, so the lines follow them) into "points", and the Links into "links". "shape" is a straight line, a thread that hangs, or a wire that leaves and arrives upright, as the cables in a node editor. ' +
    'Every point of a line carries "path" (which link) and "along" (0 at the first point, 1 at the other), and the colour goes from the one point to the other.',
  uses: ['soft threads between the swatches of a graph', 'the strings of a mobile', 'a constellation of points that move'],
  in: [{ name: 'points', type: 'points', help: 'the points the links join, as they are now' },
    { name: 'links', type: 'points', help: 'the pairs: a Links' }],
  types: { out: 'points' },
  params: {
    shape: { show: LINES, v: 'wire', choice: SHAPES, help: '"straight" from point to point. "sag" hangs down in the middle, as a thread. "wire" leaves the one point and arrives at the other upright and bends in between, as a cable' },
    bend: { show: { shape: ['sag', 'wire'] }, v: 0.5, min: 0, max: 2, soft: [0, 1], help: 'how far it hangs or bends, as a part of its length' },
    way: { show: { shape: ['wire'] }, v: 'down', choice: ['down', 'across'], help: 'for "wire": whether it leaves upright (down the canvas) or sideways' },
    width: { show: LINES, v: 1.5, min: 0, max: 100, soft: [0.25, 10], px: true, help: 'how wide the lines are, in pixels; a Render Lines with "width" 1 draws them so' },
    tint: { show: LINES, v: 1, min: 0, max: 1, help: '1 lets the colour go from the one point to the other, 0 keeps the colour of the first' },
    segments: { show: LINES, v: '16', choice: ['4', '8', '16', '32'], help: 'how many pieces a line has; more is smoother in a bend' },
    draw: { late: true, v: 'lines', choice: ['lines', 'triangles'], fixed: true, help: '"lines": a line for every link, for a Render Lines. "triangles": a filled triangle wherever three points are linked to each other, for a Render Sheet (its "out" added over the lines): the faces of a plexus. A triangle takes the colours of its three points' },
    fill: { when: TRIANGLES, show: TRIANGLES, late: true, v: 0.25, min: 0, max: 1, help: 'for "triangles": how strong their colour is, from 0 (none) to 1 (that of the points)' },
    fade: { late: true, v: 'off', choice: ['off', 'on'], fixed: true, help: '"on": a link grows fainter as it grows longer, and is gone at "far": so links of a plexus come and go softly. A triangle fades by its longest side' },
    far: { when: FADES, show: FADES, late: true, v: 120, min: 0, max: 4000, soft: [10, 400], px: true, help: 'for "fade": at this length a link is gone, in pixels. Set it to the "reach" of the Links' },
    whole: { when: FADES, show: FADES, late: true, v: 0.4, min: 0, max: 1, help: 'for "fade": the part of "far" up to which a link is whole; from there on it fades' },
    thin: { when: FADES_LINES, show: FADES_LINES, late: true, v: 0.5, min: 0, max: 1, help: 'for "fade": how much it grows thinner too, from 0 (as wide as ever) to 1 (as thin as it is faint)' },
  },
  laid: (get) => (get('draw') === 'triangles' ? 2 : 0), // a triangle is a square of a sheet with one corner left out
  // (a triangle needs 6 rows for every path of two links, 6 * per * per for a point: at most 24 for a link, as "into" can count
  // only one of the two wires that come from the same points)
  count: (get, into) => (get('draw') === 'triangles' ? Math.min(MOST, 24 * into('links')) : Math.min(MOST, (+get('segments') + 1) * into('links'))),
  names: () => [{ name: 'path', slot: 'a' }, { name: 'along', slot: 'b' }],
  out: { out: (c) => {
    if (c.choice('draw') === 'triangles') return triangles(c);
    const n = +c.choice('segments') + 1, shape = c.choice('shape'), pts = c.pts('points'), links = c.pts('links');
    c.lib('nopoint');
    const curve = {
      straight: '  let p: vec3f = mix(A.pos, B.pos, t);\n',
      sag: `  let p: vec3f = mix(A.pos, B.pos, t) + vec3f(0.0, 4.0 * t * (1.0 - t) * ${c.u('bend')} * length(B.pos - A.pos), 0.0);\n`,
      wire: `  let d: vec3f = B.pos - A.pos;
  let up: vec3f = ${c.choice('way') === 'down' ? 'vec3f(0.0, sign(d.y) + select(0.0, 1.0, d.y == 0.0), 0.0) * max(abs(d.y), 0.3 * abs(d.x))' : 'vec3f(sign(d.x) + select(0.0, 1.0, d.x == 0.0), 0.0, 0.0) * max(abs(d.x), 0.3 * abs(d.y))'} * ${c.u('bend')};
  let u: f32 = 1.0 - t;
  let p: vec3f = A.pos * (u * u * u) + (A.pos + up) * (3.0 * u * u * t) + (B.pos - up) * (3.0 * u * t * t) + B.pos * (t * t * t);
`,
    }[shape];
    return `  let k: u32 = i / ${n}u;
  let t: f32 = f32(i % ${n}u) / ${n - 1}.0;
  var q: Point = noPoint(i);
  if (k >= ${c.many('links')}) { return q; }
  let L: Point = ${links}(k);
  if (L.size <= 0.0) { return q; }
  let many: f32 = f32(${c.many('points')});
  if (L.a < 0.0 || L.b < 0.0 || L.a + 0.5 > many || L.b + 0.5 > many) { return q; }
  let A: Point = ${pts}(u32(L.a + 0.5));
  let B: Point = ${pts}(u32(L.b + 0.5));
  if (A.size <= 0.0 || B.size <= 0.0 || A.life < 0.0 || B.life < 0.0) { return q; }
${curve}  q = A;
  q.pos = p;
  q.vel = mix(A.vel, B.vel, t);
  q.col = mix(A.col, B.col, t * clamp(${c.u('tint')}, 0.0, 1.0));
  q.size = ${c.u('width')};
${c.choice('fade') === 'on' ? `  let faint: f32 = ${fadeOf(c)}(vec2f(0.0), length(B.pos - A.pos));
  if (faint <= 0.0) { return noPoint(i); }
  q.col = q.col * faint; // (a colour of a point carries its opacity in all four)
  q.size = q.size * mix(1.0, faint, clamp(${c.u('thin')}, 0.0, 1.0));
` : ''}  q.a = f32(k);
  q.b = t;
  return q;`;
  } },
};

// How much of a link is left at this length (in cells), with "fade" on: 1 up to "whole" of "far", 0 at "far".
const fadeOf = (c) => c.fn('faint', 'f32', () => `  let far: f32 = max(${c.u('far')}, 0.0001);
  let whole: f32 = clamp(${c.u('whole')}, 0.0, 0.999) * far;
  return 1.0 - smoothstep(whole, far, d);`, ', d: f32');

// How many links a point has in a Links: it makes as many for every point.
const perOfLinks = (links, points) => Math.max(1, Math.min(4, Math.round(links / Math.max(points, 1))));

// "triangles": for every point x, every link x -> y and every link y -> z of its own, a triangle when x and z are linked as
// well (either way). Every triangle has such a path of two links, whichever point holds which link, and is drawn from one
// of them only: from the lowest row that starts such a path, and of its two paths the one through the lower row. A
// triangle is six points of a sheet two wide: x and y, then z and none, then two none, so the square of the first two rows
// is the triangle and every other square misses two corners and is not drawn.
function triangles(c) {
  const P = perOfLinks(c.room('links'), c.room('points')), pts = c.pts('points'), links = c.pts('links');
  c.lib('nopoint');
  // the row link m of point v goes to, or -1
  const to = c.fn('linkTo', 'i32', () => `  if (v < 0 || m >= ${P}) { return -1; }
  let k: u32 = u32(v) * ${P}u + u32(m);
  if (k >= ${c.many('links')}) { return -1; }
  let L: Point = ${links}(k);
  if (L.size <= 0.0 || L.b < 0.0) { return -1; }
  return i32(L.b + 0.5);`, ', v: i32, m: i32');
  // All the links of v at once, -1 where there is none (for P below 4 too), and which of them goes to w first, or -1.
  // Each point's links are asked once: x, y and z each ask theirs, and every question after that is about those numbers.
  // (27 Dec 2026: asked one by one, twenty times for every corner, and a Render Sheet asks for fifteen corners, the
  // compiler of Direct3D took a minute over the Render Sheet of the example Plexus.)
  const all = c.fn('linksOf', 'vec4i', () => `  return vec4i(${[0, 1, 2, 3].map((m) => (m < P ? `${to}(vec2f(0.0), v, ${m})` : '-1')).join(', ')});`, ', v: i32');
  const first = c.fn('slotOf', 'i32', () => `${['x', 'y', 'z', 'w'].slice(0, P).map((k, m) => `  if (l.${k} == w) { return ${m}; }
`).join('')}  return -1;`, ', l: vec4i, w: i32');
  const nth = c.fn('nth', 'i32', () => `  if (m == 0) { return l.x; }
  if (m == 1) { return l.y; }
  if (m == 2) { return l.z; }
  return l.w;`, ', l: vec4i, m: i32');
  const has = (l, w) => `(${first}(vec2f(0.0), ${l}, ${w}) >= 0)`;
  return `  var q: Point = noPoint(i);
  let slot: u32 = i / 6u;
  let corner: u32 = i % 6u;
  if (corner >= 3u) { return q; }
  let x: i32 = i32(slot / ${P * P}u);
  let km: i32 = i32(slot % ${P * P}u);
  let n: i32 = i32(${c.many('points')});
  if (x >= n) { return q; }
  let lx: vec4i = ${all}(vec2f(0.0), x);
  let y: i32 = ${nth}(vec2f(0.0), lx, km / ${P});
  if (y < 0 || y == x || y >= n) { return q; }
  let ly: vec4i = ${all}(vec2f(0.0), y);
  let z: i32 = ${nth}(vec2f(0.0), ly, km % ${P});
  if (z < 0 || z == x || z == y || z >= n) { return q; }
  if (${first}(vec2f(0.0), lx, y) != km / ${P} || ${first}(vec2f(0.0), ly, z) != km % ${P}) { return q; }
  let lz: vec4i = ${all}(vec2f(0.0), z);
  let xz: bool = ${has('lx', 'z')};
  let zx: bool = ${has('lz', 'x')};
  if (!xz && !zx) { return q; }
  let xy: bool = true;
  let yx: bool = ${has('ly', 'x')};
  let zy: bool = ${has('lz', 'y')};
  // (does y, or z, start a path of two links as well, and is it a lower row?)
  if (y < x && ((yx && xz) || zx)) { return q; }
  if (z < x && ((zx && xy) || (zy && yx))) { return q; }
  if (z < y && xz && zy) { return q; }
  let A: Point = ${pts}(u32(x));
  let B: Point = ${pts}(u32(y));
  let C: Point = ${pts}(u32(z));
  if (A.size <= 0.0 || B.size <= 0.0 || C.size <= 0.0 || A.life < 0.0 || B.life < 0.0 || C.life < 0.0) { return q; }
  var strength: f32 = clamp(${c.u('fill')}, 0.0, 1.0);
${c.choice('fade') === 'on' ? `  strength = strength * ${fadeOf(c)}(vec2f(0.0), max(length(B.pos - A.pos), max(length(C.pos - B.pos), length(A.pos - C.pos))));
` : ''}  if (strength <= 0.0) { return q; }
  q = A;
  if (corner == 1u) { q = B; }
  if (corner == 2u) { q = C; }
  // (a Render Sheet draws it opaque: so the colour is as strong as the triangle, for a sheet added over what is behind it)
  q.col = vec4f(q.col.rgb * strength, 1.0);
  q.size = 1.0;
  q.a = f32(slot);
  q.b = f32(corner);
  return q;`;
}
