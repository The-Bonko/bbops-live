// bbops live — the islands of any mask (Flood Fill of Substance Designer).
//
// The patterns (Tile Pattern, Cellular Noise, Point Cells) know their cells from a formula or from points. This node
// finds them in a picture: every patch of the mask that hangs together (across and up and down, not by a corner only)
// is an island, and every place of an island learns the box around the whole island. Out of that box come a number per
// island, a gradient across it, its size, its middle and where you are in it; and the "cells" wire, so a Cell Transform,
// a Cell Stagger and a Cells to Points work on the islands of a title, of a thresholded noise or of a photo.
//
// How, on a grid of cells, in passes that each read a few cells (no pass walks along a line):
//   m  the mask: 1 or 0 per cell.
//   r  the four ends of the run a cell lies in: how far left and right its row of mask goes without a gap, and how far up
//      and down its column. Pointer jumping: a cell points at its neighbour, then at what that one points at, and so on,
//      so after n passes it sees 2^n cells far.
//   '' the box (x0, y0, x1, y1), in cells. It starts as the cell itself. A round merges the boxes along every row run and
//      every column run at once (window doubling: jumps of 1, 2, 4 ... that never leave the run, so along one run it is
//      exact), then two passes of pointer jumping (below). Letters take two or three rounds, the winding islands of a noise six, a
//      spiral more. "rounds" says how many; an island that is not done shows as pieces with numbers of their own.
// The number of an island comes from its box, so two islands with the very same box share it (an island never does
// with one inside its hole: that box is smaller). The box follows the island as it moves; the number changes with it.

const NONE = '-1.0';
const scaleOf = (c) => ({ full: 1, half: 2, quarter: 4 })[c.choice('grid')] || 2;
// Jumps that cover a run as long as the canvas at the finest grid of 4K: 1 + 2 + ... + 2^k >= 4096 / scale
const jumpsOf = (c) => { const out = []; for (let j = 1; j * 2 <= 4096 / c.scale; j *= 2) out.push(j); return out; };
const lastOf = (c) => `vec2i(ceil(U.grid / ${c.scale})) - vec2i(1)`;
const four = (c, line) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => line(`p + vec2f(${x}.0, ${y}.0) * 0.25 * ${c.scale}`)).join('\n');

// m: 1 where the mask counts. A coarse cell takes the mean of four places in it.
const maskCells = (c) => (+c.scale > 1 ? `  var s: f32 = 0.0;
${four(c, (at) => `  s = s + ${c.in('source', at)}.x;`)}
  return vec4f(select(0.0, 1.0, s * 0.25 >= ${c.u('level')}));` : `  return vec4f(select(0.0, 1.0, ${c.in('source')}.x >= ${c.u('level')}));`);

// r: the neighbour a cell points at (left, right, up, down), or itself at the end of its run; -1 outside the mask.
function runFirst(c) {
  const m = c.grid + '_m';
  c.read(m);
  return `  let last: vec2i = ${lastOf(c)};
  if (${m}Raw(c).x < 0.5) { return vec4f(${NONE}); }
  var r: vec4f = vec4f(f32(c.x), f32(c.x), f32(c.y), f32(c.y));
  if (c.x > 0 && ${m}Raw(c - vec2i(1, 0)).x > 0.5) { r.x = f32(c.x - 1); }
  if (c.x < last.x && ${m}Raw(c + vec2i(1, 0)).x > 0.5) { r.y = f32(c.x + 1); }
  if (c.y > 0 && ${m}Raw(c - vec2i(0, 1)).x > 0.5) { r.z = f32(c.y - 1); }
  if (c.y < last.y && ${m}Raw(c + vec2i(0, 1)).x > 0.5) { r.w = f32(c.y + 1); }
  return r;`;
}
function runJump(c, from) {
  c.read(from);
  return `  let r: vec4f = ${from}Raw(c);
  if (r.x < 0.0) { return r; }
  return vec4f(${from}Raw(vec2i(i32(r.x), c.y)).x, ${from}Raw(vec2i(i32(r.y), c.y)).y,
    ${from}Raw(vec2i(c.x, i32(r.z))).z, ${from}Raw(vec2i(c.x, i32(r.w))).w);`;
}

// The box is kept as four places, each a cell packed in one number: the leftmost cell known (x * 4096 + y), the topmost
// (y * 4096 + x), the rightmost and the lowest, so the smallest and largest numbers are the ends of the box and every
// number is also the address of a cell of the same island.
const PACK = '4096.0';
function boxFirst(c) {
  const m = c.grid + '_m';
  c.read(m);
  return `  if (${m}Raw(c).x < 0.5) { return vec4f(${NONE}); }
  let a: f32 = f32(c.x) * ${PACK} + f32(c.y);
  let b: f32 = f32(c.y) * ${PACK} + f32(c.x);
  return vec4f(a, b, a, b);`;
}
// Pointer jumping: ask the cell that is the leftmost known what it knows of the left, and so on for the four ends.
// What is far gets around many bends in a few passes, as the labels of connected components on a GPU.
function boxJump(c, from) {
  c.read(from);
  const cell = (v, xFirst) => xFirst ? `vec2i(i32(floor(${v} / ${PACK})), i32(${v} - floor(${v} / ${PACK}) * ${PACK}))` : `vec2i(i32(${v} - floor(${v} / ${PACK}) * ${PACK}), i32(floor(${v} / ${PACK})))`;
  return `  let b: vec4f = ${from}Raw(c);
  if (b.x < 0.0) { return b; }
  return vec4f(min(b.x, ${from}Raw(${cell('b.x', true)}).x), min(b.y, ${from}Raw(${cell('b.y', false)}).y),
    max(b.z, ${from}Raw(${cell('b.z', true)}).z), max(b.w, ${from}Raw(${cell('b.w', false)}).w));`;
}

// One pass of a round: merge the boxes "jump" cells away along the row run and along the column run, where they lie in it.
function boxMerge(c, from, jump) {
  const r = c.grid + '_r';
  c.read(from); c.read(r);
  const take = (cond, at) => `  if (${cond}) { let o: vec4f = ${from}Raw(${at}); b = vec4f(min(b.xy, o.xy), max(b.zw, o.zw)); }\n`;
  return `  var b: vec4f = ${from}Raw(c);
  if (b.x < 0.0) { return b; }
  let run: vec4f = ${r}Raw(c);
${take(`c.x - ${jump} >= i32(run.x)`, `c - vec2i(${jump}, 0)`)}${take(`c.x + ${jump} <= i32(run.y)`, `c + vec2i(${jump}, 0)`)}${take(`c.y - ${jump} >= i32(run.z)`, `c - vec2i(0, ${jump})`)}${take(`c.y + ${jump} <= i32(run.w)`, `c + vec2i(0, ${jump})`)}  return b;`;
}

// The box of the island at a place, in cells; x below 0: none. Where the coarse cell of a place misses the island at its
// edge, a neighbouring cell that has one stands in, so a coarse grid does not leave a rim without a number.
const boxAt = (c) => c.fn('box', 'vec4f', () => {
  c.read(c.grid);
  return `  let last: vec2i = ${lastOf(c)};
  let at: vec2i = clamp(vec2i(floor(p / ${c.scale})), vec2i(0), last);
  var b: vec4f = ${c.grid}Raw(at);
${+c.scale > 1 ? `  if (b.x < 0.0) {
    // the nearest of the eight around that has one: the sides first, then the corners
    let f: vec2f = p / ${c.scale} - vec2f(at) - vec2f(0.5);
    var s: vec2i = vec2i(-1, -1);
    if (f.x > 0.0) { s.x = 1; }
    if (f.y > 0.0) { s.y = 1; }
    if (b.x < 0.0) { b = ${c.grid}Raw(clamp(at + vec2i(s.x, 0), vec2i(0), last)); }
    if (b.x < 0.0) { b = ${c.grid}Raw(clamp(at + vec2i(0, s.y), vec2i(0), last)); }
    if (b.x < 0.0) { b = ${c.grid}Raw(clamp(at + s, vec2i(0), last)); }
    if (b.x < 0.0) { b = ${c.grid}Raw(clamp(at + vec2i(-s.x, 0), vec2i(0), last)); }
    if (b.x < 0.0) { b = ${c.grid}Raw(clamp(at + vec2i(0, -s.y), vec2i(0), last)); }
    if (b.x < 0.0) { b = ${c.grid}Raw(clamp(at + vec2i(-s.x, s.y), vec2i(0), last)); }
    if (b.x < 0.0) { b = ${c.grid}Raw(clamp(at + vec2i(s.x, -s.y), vec2i(0), last)); }
    if (b.x < 0.0) { b = ${c.grid}Raw(clamp(at + -s, vec2i(0), last)); }
  }
` : ''}  if (b.x < 0.0) { return b; }
  return floor(b / ${PACK});`;
});
// The number of the island at a place, from 0 to 1 (0 outside the mask).
const idAt = (c) => c.fn('island', 'f32', () => `  let b: vec4f = ${boxAt(c)}(p);
  if (b.x < 0.0) { return 0.0; }
  let k: u32 = u32(b.x) + u32(b.y) * 4099u + u32(b.z) * 16769023u + u32(b.w) * 1103515245u;
  return max(rnd(k, 11u, u32(${c.u('seed')}) + 5u), 0.001);`);
// The box in pixels of the grid of the canvas: (left, top, right, bottom).
const pixelBox = (c) => `${boxAt(c)}(p) * ${c.scale} + vec4f(0.0, 0.0, ${c.scale}, ${c.scale})`;
// How far the edge of the island is, in grid cells of the canvas, negative inside: the nearest end of its row or its
// column. Exact across and up and down; at a slant it is somewhat more than the true distance.
const edgeAt = (c) => c.fn('edge', 'f32', () => {
  c.read(c.grid + '_r');
  return `  let last: vec2i = ${lastOf(c)};
  let at: vec2i = clamp(vec2i(floor(p / ${c.scale})), vec2i(0), last);
  let r: vec4f = ${c.grid}_rRaw(at);
  if (r.x < 0.0) { return ${c.scale}; }
  let s: f32 = ${c.scale};
  return -min(min(p.x - r.x * s, (r.y + 1.0) * s - p.x), min(p.y - r.z * s, (r.w + 1.0) * s - p.y));`;
});

export const floodFillNode = {
  // Its place in the library, said here and not in the shared lists (catalogue.js, studio/follow.js, studio/icons.js).
  topics: ['Patterns>cellular', 'Text'], after: ['celltransform', 'cellstagger', 'rampgen', 'blend'],
  added: '2026-12-28', rule: 'verb',
  icon: '<path d="M4 5h6v6H4zM14 4c3 0 6 2 6 5s-3 4-6 4-3-9 0-9zM5 15l5 0 0 5-5 0zM14 16h6v4h-6z"/><path d="M6 8h2M16 8h2M7 17v1"/>',
  group: 'Filter', title: 'Flood Fill',
  also: ['Flood Fill to Random Color', 'Flood Fill to Random Grayscale', 'Flood Fill to Gradient', 'Flood Fill to BBox Size', 'Flood Fill Mapper',
    'Islands', 'Connected components', 'Labels', 'Regions', 'Colour per shape', 'Number per letter', 'Blobs', 'Segment'],
  help: 'Finds the islands of a mask: every patch that hangs together, across and up and down, is one, as every letter of a title, every blob of a thresholded noise or every stone of a photo. ' +
    '"out" gives each island a colour of its own, "id" a number from 0 to 1, "gradient" a slope across its box at the angle you choose. "size" is how wide and high the box of the island is in pixels, ' +
    '"centre" where its middle is (0 to 1, as the "pos" of a Pointer), "place" where you are inside the box (0 to 1), "distance" how far its edge is (pixels, negative inside). ' +
    '"cells" is all of that on one wire: into a Cell Transform every island gets its own picture, or turns and falls by itself; into a Cell Stagger each starts at its own moment. ' +
    'A shape that winds a lot (a spiral) needs more "rounds"; one that is not done shows as pieces.',
  uses: ['a colour and a moment of its own for every letter of a title, through a Cell Stagger', 'a picture in every stone of a thresholded noise (Cell Transform), or a gradient per plank for a wood floor'],
  in: [{ name: 'source', type: 'mono', help: 'the mask whose islands it finds: a Text, a Shape, a thresholded Noise, a Tile Pattern' }],
  types: { out: 'color', id: { type: 'mono', label: 'id' }, gradient: 'mono', size: 'vector', centre: 'vector', place: 'vector', distance: { type: 'mono', label: 'distance' }, cells: 'cells' },
  mask: false,
  params: {
    level: { v: 0.5, min: 0.01, max: 1, help: 'from what brightness the mask counts: lower takes in more of soft edges, higher splits islands that touch softly' },
    angle: { v: 0, min: -180, max: 180, help: '"gradient": the direction it rises in, in degrees (0 is from left to right)' },
    vary: { v: 0, min: 0, max: 1, help: '"gradient": how much the direction differs per island: 1 is any direction' },
    seed: { v: 0, min: 0, max: 99, step: 1, help: 'another seed gives every island another "id", colour and direction' },
    rounds: { tab: 'Advanced', v: '6', choice: ['1', '2', '3', '4', '6', '8', '12'], help: 'how often it goes over the islands: each round reaches around one more bend of a shape. 6 is enough for letters and the islands of a noise, a spiral or a maze needs more' },
    grid: { tab: 'Advanced', v: 'half', choice: ['full', 'half', 'quarter'], help: 'how fine it looks: "half" has a cell for every 2 by 2 pixels of the grid. Islands that are closer than a cell may join; the edges of "out" stay as sharp as the mask' },
  },
  hold: {
    prec: 'f32',
    scale: scaleOf,
    steps: (c0) => {
      if (!c0.wired('source')) return [{ to: '', body: () => `  return vec4f(${NONE});` }];
      const list = [{ to: 'm', body: maskCells }, { to: 'r', body: runFirst }];
      // Pointer jumping, from r to q and back; an even count leaves the ends in r (one jump more changes nothing).
      // The list is long enough for a canvas of 4K; "within" leaves out what reaches beyond the canvas it runs on, always an
      // even number of passes one after another, so every pass that runs still reads the grid it was made for. What is
      // left out would change nothing: the picture is the same to the bit.
      const scale = scaleOf(c0), jumps = jumpsOf({ scale }), cells = (size) => Math.ceil(Math.max(size[0], size[1]) / scale);
      const ends = jumps.length + 1, endsAll = ends + (ends % 2);
      const endsNeeded = (size) => { const n = Math.ceil(Math.log2(Math.max(cells(size) - 1, 1))) + 1; return Math.min(endsAll, n + (n % 2)); };
      for (let k = 0; k < endsAll; k++) list.push({ to: k % 2 === 0 ? 'q' : 'r', body: (c) => runJump(c, k % 2 === 0 ? c.grid + '_r' : c.grid + '_q'), within: (size) => k >= endsNeeded(size) });
      // In a round, a jump as far as the canvas is wide finds nothing in its run: of those an even number is left out.
      const jumpsNeeded = (size) => { const n = cells(size), m = jumps.filter((j) => j < n).length; return (jumps.length - m) % 2 ? m + 1 : m; };
      const merges = [];
      for (let r = +c0.choice('rounds') || 6; r > 0; r--) merges.push(...jumps.map((jump, i) => ({ jump, i })), { jump: 0 }, { jump: 0 });
      if (merges.length % 2 === 0) merges.push({ jump: 0 }); // an odd count: the first pass writes b, the last the grid of the node
      list.push({ to: 'b', body: boxFirst });
      merges.forEach(({ jump, i }, k) => list.push({ to: k % 2 === 0 ? '' : 'b', body: (c) => (jump ? boxMerge : boxJump)(c, k % 2 === 0 ? c.gridB : c.grid, jump),
        ...(jump ? { within: (size) => i >= jumpsNeeded(size) } : null) }));
      return list;
    },
  },
  out: {
    out: (c) => `  let id: f32 = ${idAt(c)}(p);
  if (id <= 0.0) { return vec4f(0.0); }
  let k: u32 = u32(id * 16777215.0);
  let a: f32 = clamp((${c.in('source')}.x - ${c.u('level')}) * 8.0 + 0.5, 0.0, 1.0);
  return vec4f(vec3f(rnd(k, 1u, 3u), rnd(k, 2u, 3u), rnd(k, 3u, 3u)) * a, a);`,
    id: (c) => `  return vec4f(${idAt(c)}(p));`,
    gradient: (c) => `  let id: f32 = ${idAt(c)}(p);
  if (id <= 0.0) { return vec4f(0.0); }
  let b: vec4f = ${pixelBox(c)};
  let ang: f32 = (${c.u('angle')} + (rnd(u32(id * 16777215.0), 4u, 3u) - 0.5) * 360.0 * ${c.u('vary')}) * 0.01745329;
  let d: vec2f = vec2f(cos(ang), sin(ang));
  let h: vec2f = (b.zw - b.xy) * 0.5;
  let reach: f32 = max(abs(h.x * d.x) + abs(h.y * d.y), 0.0001);
  return vec4f(clamp(0.5 + dot(p - (b.xy + h), d) / (2.0 * reach), 0.0, 1.0));`,
    size: (c) => `  if (${idAt(c)}(p) <= 0.0) { return vec4f(0.0); }
  let b: vec4f = ${pixelBox(c)};
  return vec4f((b.zw - b.xy) * U.cell, 0.0, 0.0);`,
    centre: (c) => `  if (${idAt(c)}(p) <= 0.0) { return vec4f(0.5, 0.5, 0.0, 0.0); }
  let b: vec4f = ${pixelBox(c)};
  return vec4f((b.xy + b.zw) * 0.5 / U.grid, 0.0, 0.0);`,
    place: (c) => `  if (${idAt(c)}(p) <= 0.0) { return vec4f(0.0); }
  let b: vec4f = ${pixelBox(c)};
  return vec4f(clamp((p - b.xy) / max(b.zw - b.xy, vec2f(0.0001)), vec2f(0.0), vec2f(1.0)), 0.0, 0.0);`,
    distance: (c) => `  return vec4f(${edgeAt(c)}(p) * U.cell);`,
    cells: (c) => `  return vec4f(${idAt(c)}(p));`, // all of it on one wire (cells.js); seen by itself it is the id
  },
};
