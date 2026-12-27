// bbops live — Point Insert: a new point wherever a piece of a line grows too long, while the block runs.
//
// The points of a line lie in the order of their rows (as a Point Pattern, a Text or Points on Edge lays them), and a
// piece is two rows after each other with the same "path". Between Points Begin and Points End this node cuts every
// piece that is longer than "longest" in two: the new point lies in the middle, in the row right after the first one,
// and every row after it moves on by one for every cut before it. So the line stays in the order of its rows, and what
// works by rows works on it as before: Point Smooth, a Links on "chain" behind it, a Render Lines.
//
// Where every row goes is a sum of the cuts before it, worked out in three passes without anything that depends on the
// order in which the video card works (no atomics, no sums of floats): for every row whether it is cut (f), for every
// block of 256 rows how many of them are and how far the rows in use go (b), and for every row the cuts before it (the grid of the node itself).
// A row of the result looks for the row it comes from by halving (16 looks for 65536 rows). The rows of the block are
// the room: when they are full, the cuts nearest the start go first. Points Begin on "as source" with "spare" rows behind
// the source makes that room.
//
//   f  x: 1 when the piece after this row is cut, y: 1 when this row holds a point
//   b  x: the cuts in this block, y: one past the last row in it that holds a point
//   '' x: the cuts before this row that are made, y: 1 when this row itself is cut

const ACROSS = 1024, BLOCK = 256, MOST = 1048576;
const rowsOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const blocksOf = (c) => [ACROSS, Math.max(1, Math.ceil(Math.ceil(c.room('points') / BLOCK) / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const there = (q) => `(${q}.size > 0.0 && ${q}.life >= 0.0)`;

export const pointInsertNode = {
  // Its place in the library, said here and not in the shared lists.
  topics: ['Dynamics>pointneighbours', 'Hair and lines'], after: ['pointneighbours', 'pointsmooth', 'links', 'renderlines'],
  added: '2026-12-27',
  icon: '<path d="M3 17c3-1 4-6 7-6s3 4 6 4 3-5 5-6"/><circle cx="10" cy="11" r="1.6"/><circle cx="16" cy="15" r="1.6"/><path d="M13 5v4M11 7h4"/>',
  group: 'Points', title: 'Point Insert', mask: false,
  also: ['Differential growth', 'Subdivide', 'Resample', 'Refine', 'Split segments', 'Insert points', 'Grow a line', 'Meander', 'Coral line', 'Cracks that grow', 'Add points', 'Edge split'],
  help: 'Between Points Begin and Points End: wherever two points after each other on a line are further apart than "longest", a new point comes in the middle, in the row right after the first. So a line that is pushed apart grows longer and finer as it goes: put a Point Neighbours behind it that keeps the points apart, and a Point Smooth that keeps the line smooth, and it folds up as a coral or a brain (differential growth). ' +
    'The points stay in the order of their rows, so Point Smooth, Links on "chain" and Render Lines work on them as they do on any line. It needs room: a Points Begin on "as source" with "spare" rows behind the source; when they are full it stops.',
  uses: ['differential growth: a line that folds up as a coral', 'a crack or a root that grows finer as it goes'],
  in: [{ name: 'points', type: 'points', help: 'the points of a line, in their order, as the Points Begin gives them' }],
  types: { out: 'points' },
  params: {
    longest: { v: 12, min: 0.5, max: 400, soft: [2, 60], px: true, help: 'a piece of the line that is longer than this, in pixels, is cut in two' },
    ends: { late: true, v: 'open', choice: ['open', 'closed'], help: '"closed" for a ring (a Circle, a Shape): the last point that is there and the first are a piece of the line as well, and it is cut when it grows too long; the new point comes right after the last one. One ring: a path does not close each of its parts' },
  },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => {
      const path = c.given('path');
      return [
        { to: 'f', size: rowsOf(c), body: (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  let n: i32 = i32(${c.many('points')});
  if (i >= n) { return vec4f(0.0); }
  let q: Point = ${c.pts('points')}(u32(i));
  if (!${there('q')}) { return vec4f(0.0); }
  if (i + 1 >= n) { return vec4f(0.0, 1.0, 0.0, 0.0); }
  let o: Point = ${c.pts('points')}(u32(i + 1));
  var cut: f32 = select(0.0, 1.0, ${there('o')} && length(o.pos - q.pos) > ${c.u('longest')});
${path ? `  if (abs(o.${path} - q.${path}) > 0.5) { cut = 0.0; }\n` : ''}  return vec4f(cut, 1.0, 0.0, 0.0);` },
        { to: 'b', size: blocksOf(c), body: (c) => { const f = c.grid + '_f'; c.read(f); return `  let k: i32 = c.y * ${ACROSS} + c.x;
  let n: i32 = i32(${c.many('points')});
  var cuts: f32 = 0.0;
  var used: f32 = 0.0;
  for (var t: i32 = 0; t < ${BLOCK}; t++) {
    let row: i32 = k * ${BLOCK} + t;
    if (row >= n) { break; }
    let v: vec4f = ${at(f, 'row')};
    cuts = cuts + v.x;
    if (v.y > 0.5) { used = f32(row + 1); }
  }
  return vec4f(cuts, used, 0.0, 0.0);`; } },
        { to: '', size: rowsOf(c), body: (c) => { const f = c.grid + '_f', b = c.grid + '_b'; c.read(f); c.read(b); return `  let i: i32 = c.y * ${ACROSS} + c.x;
  let n: i32 = i32(${c.many('points')});
  if (i >= n) { return vec4f(0.0); }
  let mine: i32 = i / ${BLOCK};
  let blocks: i32 = (n + ${BLOCK - 1}) / ${BLOCK};
  var before: f32 = 0.0;
  var used: f32 = 0.0;
  for (var k: i32 = 0; k < blocks; k++) {
    let v: vec4f = ${at(b, 'k')};
    if (k < mine) { before = before + v.x; }
    used = max(used, v.y);
  }
  for (var row: i32 = mine * ${BLOCK}; row < i; row++) { before = before + ${at(f, 'row')}.x; }
  // (room for as many cuts as there are rows behind the last one in use; the first ones get it)
  let room: f32 = max(f32(n) - used, 0.0);
  ${c.choice('ends') === 'closed' ? 'var' : 'let'} cut: f32 = select(0.0, 1.0, ${at(f, 'i')}.x > 0.5 && before < room);
${c.choice('ends') === 'closed' ? `  // A ring: the piece from the last point in use back to the first. Its new point comes right after the last one, so the
  // rows behind it move on by one as well.
  let last: i32 = i32(used + 0.5) - 1;
  if (last > 0 && i >= last) {
    let a: Point = ${c.pts('points')}(u32(last));
    let z: Point = ${c.pts('points')}(0u);
    let closes: bool = ${there('a')} && ${there('z')} && length(z.pos - a.pos) > ${c.u('longest')} && before < room;
    if (closes && i == last) { cut = 1.0; }
    if (closes && i > last) { before = before + 1.0; }
  }
` : ''}  return vec4f(min(before, room), cut, 0.0, 0.0);`; } },
      ];
    },
  },
  out: { out: (c) => {
    const o = c.grid, pts = c.pts('points');
    c.read(o);
    c.lib('nopoint');
    return `  let r: i32 = i32(i);
  let n: i32 = i32(${c.many('points')});
  // The last row that lands at r or before it: a row lands at its own row plus the cuts before it.
  var lo: i32 = 0;
  var hi: i32 = n - 1;
  for (var k: i32 = 0; k < 24; k++) {
    if (lo >= hi) { break; }
    let mid: i32 = (lo + hi + 1) / 2;
    if (mid + i32(${at(o, 'mid')}.x + 0.5) <= r) { lo = mid; } else { hi = mid - 1; }
  }
  let landing: vec4f = ${at(o, 'lo')};
  let lands: i32 = lo + i32(landing.x + 0.5);
  if (lands == r) { return ${pts}(u32(lo)); }
${c.choice('ends') === 'closed' ? `  if (lands + 1 == r && landing.y > 0.5) {
    // The new point, in the middle of the piece that was cut (of the last point in use: the piece back to the first).
    let a: Point = ${pts}(u32(lo));
    var b: Point = ${pts}(0u);
    if (lo + 1 < n) {
      let next: Point = ${pts}(u32(lo + 1));
      if (${there('next')}) { b = next; }
    }` : `  if (lands + 1 == r && landing.y > 0.5 && lo + 1 < n) {
    // The new point, in the middle of the piece that was cut.
    let a: Point = ${pts}(u32(lo));
    let b: Point = ${pts}(u32(lo + 1));`}
    var q: Point = a;
    q.pos = (a.pos + b.pos) * 0.5;
    q.vel = (a.vel + b.vel) * 0.5;
    q.home = (a.home + b.home) * 0.5;
    q.size = (a.size + b.size) * 0.5;
    q.col = (a.col + b.col) * 0.5;
    return q;
  }
  // (a row past all that is in use: it waits, as a Points Begin leaves a row that has no point)
  return mkPoint(vec3f(0.0), 0.0, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, -1.0);`;
  } },
};
