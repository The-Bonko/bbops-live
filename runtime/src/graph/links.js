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

const MOST = 1048576;
const perOf = (get) => {
  const join = get('join');
  if (join === 'columns') return Math.max(1, Math.min(3, columnsOf(get('columns')).length));
  if (join === 'nearest') return +get('nearest') || 1;
  return 1;
};
const columnsOf = (text) => String(text ?? '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 3);
const ALL = ['chain', 'loop', 'hub', 'columns', 'nearest'];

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
      columns: (() => {
        const names = columnsOf(c.choice('columns'));
        return `  var v: f32 = 0.0;\n${names.map((name, k) => `  if (kk == ${k}) { v = ${c.own(name)}; }\n`).join('')}  var j: i32 = i32(floor(v + 0.5)) - 1;\n  if (j == s) { j = -1; }\n`;
      })(),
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
    return `  let n: i32 = i32(${c.many('points')});
  let s: i32 = i32(i / ${per}u);
  let kk: i32 = i32(i % ${per}u);
  if (s >= n) { return noPoint(i); }
  let q: Point = ${pts}(u32(s));
  var r: Point = noPoint(i);
  if (q.size <= 0.0 || q.life < 0.0) { return r; }
${pair}  if (j < 0 || j >= n) { return r; }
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
  } },
};

// ---------------------------------------------------------------------------------------------------------------- Link Lines

const SHAPES = ['straight', 'sag', 'wire'];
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
    shape: { v: 'wire', choice: SHAPES, help: '"straight" from point to point. "sag" hangs down in the middle, as a thread. "wire" leaves the one point and arrives at the other upright and bends in between, as a cable' },
    bend: { show: { shape: ['sag', 'wire'] }, v: 0.5, min: 0, max: 2, soft: [0, 1], help: 'how far it hangs or bends, as a part of its length' },
    way: { show: { shape: ['wire'] }, v: 'down', choice: ['down', 'across'], help: 'for "wire": whether it leaves upright (down the canvas) or sideways' },
    width: { v: 1.5, min: 0, max: 100, soft: [0.25, 10], px: true, help: 'how wide the lines are, in pixels; a Render Lines with "width" 1 draws them so' },
    tint: { v: 1, min: 0, max: 1, help: '1 lets the colour go from the one point to the other, 0 keeps the colour of the first' },
    segments: { v: '16', choice: ['4', '8', '16', '32'], help: 'how many pieces a line has; more is smoother in a bend' },
  },
  count: (get, into) => Math.min(MOST, (+get('segments') + 1) * into('links')),
  names: () => [{ name: 'path', slot: 'a' }, { name: 'along', slot: 'b' }],
  out: { out: (c) => {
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
  q.a = f32(k);
  q.b = t;
  return q;`;
  } },
};
