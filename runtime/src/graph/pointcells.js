// bbops live — cells from your own points (BB Voronoi in bbops).
//
// Every point grows into a cell: each place joins the point that is nearest. The patterns (Tile Pattern, Cellular Noise,
// Cracks) make their cells from a formula; this node makes them from points that come in on a wire, so the cells follow a
// tracker, the pointer, letters or a simulation. It gives the same "cells" wire, so a Cell Stagger, a Cell Transform, a
// Cells to Points and a Render Cells work on it as on any pattern.
//
// How. The points are drawn into a grid "s", one cell each: the place of the point (exact, not rounded to the cell) and
// its row number. Then jump flooding: every cell keeps the nearest point it has heard of, A, and the point B whose border
// with A is the nearest, and in each pass asks 8 neighbours "jump" cells away for theirs; the jumps halve from 1024 to 1. The picture works out the
// border itself at each place from A and B (the line halfway between them), so borders are as sharp as the picture,
// whatever the grid of the flood. Only where three cells meet the grid shows, within one of its cells.
//
// The number of a cell comes from the row of its point, so a cell keeps its number and its colour while the points move.

const NONE = '-1000000.0';
const JUMPS = [1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 1, 2, 1, 1]; // an even count: the last pass fills the node's own grid
const scaleOf = (c) => ({ full: 1, half: 2, quarter: 4 })[c.choice('grid')] || 2;

// A pass of the flood. First the nearest point of all that this cell and its eight neighbours know; then, of the others,
// the one whose border with it is the nearest (the line halfway between the two). That one is kept, and not the second
// nearest point: deep inside a cell the second nearest is often not the neighbour across the nearest border.
const near1 = (v) => `      if (${v}.x > -100000.0 && length(${v} - me) < da) { a = ${v}; da = length(${v} - me); }
`;
const near2 = (v) => `      if (${v}.x > -100000.0 && !(${v}.x == a.x && ${v}.y == a.y)) {
        let db: f32 = length(${v} - me);
        let e: f32 = (db * db - da * da) / (2.0 * max(length(${v} - a), 0.0001));
        if (e < best) { best = e; b = ${v}; }
      }
`;
const around = (from, jump, each) => `  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) {
      let n: vec2i = c + vec2i(i, j) * ${jump};
      if (n.x < 0 || n.y < 0 || n.x > last.x || n.y > last.y) { continue; }
      let v: vec4f = ${from}Raw(n);
      let v1: vec2f = v.xy;
      let v2: vec2f = v.zw;
${each('v1')}${each('v2')}    }
  }
`;
function flood(c, from, jump) {
  c.read(from);
  return `  let me: vec2f = (vec2f(c) + vec2f(0.5)) * ${c.scale};
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  var a: vec2f = vec2f(${NONE});
  var da: f32 = 1000000000.0;
${around(from, jump, near1)}  var b: vec2f = vec2f(${NONE});
  var best: f32 = 1000000000.0;
${around(from, jump, near2)}  return vec4f(a, b);`;
}

// The two points that matter at a place of the picture: the nearest (x, y), and the one whose border with it is the
// nearest (z, w); x below -100000: there is none. The flood is sure of the nearest point of a cell and less sure of the
// second, so the nearest points of the four cells around count too: within a cell of a border one of them is across it.
const nearer = (v) => `  if (${v}.x > -100000.0 && length(p - ${v}) < da) { a = ${v}; da = length(p - ${v}); }
`;
const across = (v) => `  if (${v}.x > -100000.0 && !(${v}.x == a.x && ${v}.y == a.y)) {
    let db: f32 = length(p - ${v});
    let e: f32 = (db * db - da * da) / (2.0 * max(length(${v} - a), 0.0001));
    if (e < best) { best = e; b = ${v}; }
  }
`;
const pair = (c) => c.fn('pair', 'vec4f', () => {
  c.read(c.grid);
  const all = ['v0', 'v1', 'v2', 'v3', 'v4', 'v5'];
  return `  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let at: vec2i = clamp(vec2i(floor(p / ${c.scale})), vec2i(0), last);
  let v: vec4f = ${c.grid}Raw(at);
  if (v.x < -100000.0) { return v; }
  let v0: vec2f = v.xy;
  let v1: vec2f = v.zw;
  let v2: vec2f = ${c.grid}Raw(clamp(at + vec2i(1, 0), vec2i(0), last)).xy;
  let v3: vec2f = ${c.grid}Raw(clamp(at - vec2i(1, 0), vec2i(0), last)).xy;
  let v4: vec2f = ${c.grid}Raw(clamp(at + vec2i(0, 1), vec2i(0), last)).xy;
  let v5: vec2f = ${c.grid}Raw(clamp(at - vec2i(0, 1), vec2i(0), last)).xy;
  var a: vec2f = v0;
  var da: f32 = length(p - a);
${all.slice(1).map(nearer).join('')}  var b: vec2f = vec2f(${NONE});
  var best: f32 = 1000000000.0;
${all.map(across).join('')}  return vec4f(a, b);`;
});
// How far the border of the cell is, in grid cells, negative inside. Without a second point the cell is the canvas.
const border = (c) => c.fn('border', 'f32', () => `  let v: vec4f = ${pair(c)}(p);
  var d: f32 = max(abs(p.x - U.grid.x * 0.5) - U.grid.x * 0.5, abs(p.y - U.grid.y * 0.5) - U.grid.y * 0.5);
  if (v.x < -100000.0) { return d; }
  let da: f32 = length(p - v.xy);
  if (v.z > -100000.0) {
    let db: f32 = length(p - v.zw);
    d = (da * da - db * db) / (2.0 * max(length(v.zw - v.xy), 0.0001));
  }
  let reach: f32 = ${c.u('reach')};
  if (reach > 0.0) { d = max(d, da - reach); }
  return d;`);
// The row of the point of the cell at a place, plus one; 0: none.
const rowAt = (c) => c.fn('row', 'f32', () => {
  c.read(c.grid + '_s');
  return `  let v: vec4f = ${pair(c)}(p);
  if (v.x < -100000.0) { return 0.0; }
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  return ${c.grid}_sRaw(clamp(vec2i(floor(v.xy / ${c.scale})), vec2i(0), last)).z;`;
});

export const pointCellsNode = {
  // Its place in the library, said here and not in the shared lists (catalogue.js, studio/follow.js, studio/icons.js).
  topics: ['Patterns>cellular', 'Particles>cellpoints'], after: ['celltransform', 'cellstagger', 'rampgen', 'rendercells'],
  icon: '<path d="M3 3h18v18H3z"/><path d="M3 10l7 2 3-9M10 12l2 9M10 12l11 3"/><circle cx="6.5" cy="6.5" r="1"/><circle cx="16" cy="8" r="1"/><circle cx="6" cy="16.5" r="1"/><circle cx="16.5" cy="18" r="1"/>',
  group: 'Points', title: 'Point Cells', also: ['Voronoi', 'Cells from points', 'Stained glass', 'Territory', 'Nearest point', 'Jump flood', 'Worley from points'],
  help: 'Cells from your own points: every place joins the point that is nearest, so each point gets a piece of the canvas, and the pieces move with the points. ' +
    'Wire in the points of a tracker, a Pointer, a Text, a Scatter or a simulation. It gives what a Cellular Noise gives, so the same nodes go behind it: "cells" into a Cell Transform or a Cell Stagger, ' +
    '"distance" (how far the border is, in pixels, negative inside) for lines that are equally wide everywhere, "id" a number per cell that stays with its point, "centre" where the point is (0 to 1, as the "pos" of a Pointer) ' +
    'and "colour", the colour of the point over its whole cell. "out" runs from 0 at the point to 1 at the border. Points are seen flat, as they lie on the canvas; a point of size 0 has no cell.',
  uses: ['panes of glass that follow tracked things or the pointer', 'a piece of ground for every letter, that a Cell Transform tips over one by one'],
  in: [{ name: 'points', type: 'points', help: 'the points that each get a cell' }],
  types: { out: 'mono', id: { type: 'mono', label: 'id' }, distance: { type: 'mono', label: 'distance' }, centre: 'vector', colour: 'color', cells: 'cells' },
  mask: false,
  params: {
    reach: { v: 0, min: 0, max: 2000, px: true, help: 'how far a cell reaches from its point, in pixels: lower gives round cells with room between them, as bubbles. 0 is no end: the cells fill the canvas' },
    seed: { v: 0, min: 0, max: 99, step: 1, help: 'another seed gives every cell another "id"' },
    grid: { tab: 'Advanced', v: 'half', choice: ['full', 'half', 'quarter'], help: 'how fine it looks for the nearest point. The borders are sharp at any choice; a coarser grid only shows where three cells meet, and joins points that lie in one of its cells' },
  },
  hold: {
    prec: 'f32',
    scale: scaleOf,
    steps: (c0) => (!c0.wired('points') ? [{ to: '', body: () => `  return vec4f(${NONE});` }] : [
      // One cell per point: its exact place and its row. The lowest row wins a cell that two points share.
      { to: 's', count: 'points', blend: () => 'nearest',
        splat: (c) => `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${c.scale};
  let ext: vec2f = ceil(U.grid / cellsz) * cellsz;
  let mid: vec2f = (floor(q.pos.xy / cellsz) + vec2f(0.5)) * cellsz;
  let seen: bool = q.size > 0.0 && q.pos.x >= 0.0 && q.pos.y >= 0.0 && q.pos.x < U.grid.x && q.pos.y < U.grid.y;
  var s: Splat;
  s.pos = vec4f((mid + corner * 0.6 * cellsz) / ext, select(0.0, 1.0, seen), f32(i) / 2097152.0);
  s.col = vec4f(q.pos.xy, f32(i) + 1.0, 1.0);
  s.fw = 1.0;
  return s;`,
        frag: () => '  return col;' },
      { to: '', body: (c) => { c.read(c.grid + '_s'); return `  let v: vec4f = ${c.grid}_sRaw(c);
  if (v.w > 0.5) { return vec4f(v.xy, ${NONE}, ${NONE}); }
  return vec4f(${NONE});`; } },
      ...JUMPS.map((jump, k) => ({ to: k % 2 === 0 ? 'b' : '', body: (c) => flood(c, k % 2 === 0 ? c.grid : c.gridB, jump) })),
    ]),
  },
  out: {
    out: (c) => `  let v: vec4f = ${pair(c)}(p);
  if (v.x < -100000.0) { return vec4f(0.0); }
  let da: f32 = length(p - v.xy);
  var o: f32 = da / (0.5 * U.grid.y);
  if (v.z > -100000.0) { o = 2.0 * da / max(da + length(p - v.zw), 0.0001); }
  let reach: f32 = ${c.u('reach')};
  if (reach > 0.0) { o = max(o, da / reach); }
  return vec4f(clamp(o, 0.0, 1.0));`,
    id: (c) => `  let r: f32 = ${rowAt(c)}(p);
  if (r < 0.5) { return vec4f(0.0); }
  return vec4f(rnd(u32(r), 7u, u32(${c.u('seed')}) + 3u));`,
    distance: (c) => `  return vec4f(${border(c)}(p) * U.cell);`,
    centre: (c) => `  let v: vec4f = ${pair(c)}(p);
  if (v.x < -100000.0) { return vec4f(0.5, 0.5, 0.0, 0.0); }
  return vec4f(v.xy / U.grid, 0.0, 0.0);`,
    colour: (c) => (!c.wired('points') ? '  return vec4f(0.0);' : `  let r: f32 = ${rowAt(c)}(p);
  if (r < 0.5 || ${border(c)}(p) > 0.0) { return vec4f(0.0); }
  return ${c.pts('points')}(u32(r) - 1u).col;`),
    cells: (c) => `  let r: f32 = ${rowAt(c)}(p);
  if (r < 0.5) { return vec4f(0.0); }
  return vec4f(rnd(u32(r), 7u, u32(${c.u('seed')}) + 3u));`, // all of it on one wire (cells.js); seen by itself it is the id
  },
};
