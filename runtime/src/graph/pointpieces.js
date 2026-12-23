// bbops live — points that belong to a piece: Point Release (wait, then let go) and Piece Points (one point per piece).
//
// A piece is a run of rows that carry the same number "piece" (or another name), counted up: the letters of a Letter
// Points, the boxes of a Falling Boxes, the strands of a Strands (which carry "path"). Hold Shape keeps such a piece
// whole; these two read it as one thing as well.
//
// Point Release holds every point at its home, without speed, until its moment comes: a time (the same for all, or one
// after another from the bottom, the top, a side, or by chance) or a touch: a point of its piece is held by a Point Grab,
// or the piece was knocked further than "nudge" from its place. A piece waits and goes as a whole: its first row says
// when. Without a number for pieces every point is a piece of its own.
//
// Piece Points keeps one point of every piece, its first, middle or last row, so a letter can be drawn on one point, a
// lamp hung at the end of every cord. Point k is piece k: as many points come out as go in, and those that are no piece
// have no size.

const PIECE = { v: 'piece', code: true, line: true, help: 'the number that says which piece a point is of, as the node that made them calls it: "piece" for a Letter Points or a Falling Boxes, "path" for a Strands. A name no point carries makes every point a piece of its own' };
const MOST = { v: '64', choice: ['16', '64', '256', '1024'], help: 'how many points the largest piece has; more costs more' };
const ORDER = ['bottom first', 'top first', 'left first', 'right first', 'random'];

// The number of the piece at row k (an expression), or null when no point carries that name.
const pieceAt = (c, k) => { const s = c.named(c.choice('by')); return s ? `floor(${c.pts('points')}(u32(${k})).${s} + 0.5)` : null; };

// The first row of the piece of row i ("lead"): the rows before it with a lower number are found by halving.
function leadOf(c) {
  const at = pieceAt(c, 'm');
  if (!at) return '';
  return `  let mine: f32 = ${pieceAt(c, 'i')};
  var lo: i32 = max(i32(i) - ${+c.choice('most')} + 1, 0);
  var hi: i32 = i32(i);
  for (var s: i32 = 0; s < 12; s++) {
    if (lo >= hi) { break; }
    let m: i32 = (lo + hi) / 2;
    if (${at} < mine) { lo = m + 1; } else { hi = m; }
  }
  let lead: u32 = u32(lo);
`;
}

export const pointReleaseNode = {
  group: 'Points', title: 'Point Release', also: ['Release', 'Let go', 'Wait', 'Hold', 'Pin', 'Freeze', 'Sleep', 'Wake', 'Activate', 'Trigger', 'Start', 'Delay', 'Fall apart', 'Shatter'],
  help: 'Holds points at their home, without speed, between Points Begin and Points End, until their moment comes: "time" after "after" seconds, one after another over "spread" seconds when that is more than 0 ("order"); "touch" once the piece is held by a Point Grab or knocked further than "nudge" from its place. ' +
    'A piece (a letter of a Letter Points, a box of a Falling Boxes) waits and goes as a whole. Put it behind what pushes and keeps apart, so a picture stands whole first and then falls apart.',
  uses: ['a picture that stays whole, then cracks and falls from below', 'letters that stand until you take one'],
  in: [{ name: 'points', type: 'points', help: 'the points that wait' }],
  types: { out: 'points' }, mask: false,
  params: {
    until: { v: 'time', choice: ['time', 'touch', 'time or touch'], help: 'what lets them go: a time, a touch (held, or knocked from its place), or whichever comes first' },
    after: { show: { until: ['time', 'time or touch'] }, v: 1, min: 0, max: 120, soft: [0, 10], help: 'for a time: how many seconds they wait' },
    spread: { show: { until: ['time', 'time or touch'] }, v: 0, min: 0, max: 60, soft: [0, 5], help: 'for a time: over how many seconds more they go, one after another; 0 is all at once' },
    order: { show: { until: ['time', 'time or touch'] }, v: 'bottom first', choice: ORDER, help: 'for "spread": who goes first, by where its home is, or by chance' },
    nudge: { show: { until: ['touch', 'time or touch'] }, v: 6, min: 0, max: 400, soft: [0, 40], px: true, help: 'for a touch: how far a piece must be pushed from its place to go, in pixels' },
    by: PIECE,
    most: MOST,
    seed: { show: { order: ['random'] }, v: 1, min: 0, max: 99, step: 1, help: 'for "random": another seed, another order' },
    stays: { show: { until: ['touch', 'time or touch'] }, v: 'back', choice: ['back', 'loose'], help: 'once let go: "back" holds a piece again when it comes to rest near its home (within "nudge"); "loose" never holds it again, it keeps that in a number of the point, "released"' },
  },
  reads: (get) => ['home', 'held', get('by'), ...(get('stays') === 'loose' ? ['released'] : [])],
  names: (get) => (get('stays') === 'loose' && get('until') !== 'time' ? ['released'] : []),
  out: { out: (c) => {
    const until = c.choice('until'), timed = until !== 'touch', touched = until !== 'time', held = touched && c.named('held');
    const f = { 'bottom first': '1.0 - h.home.y / U.grid.y', 'top first': 'h.home.y / U.grid.y', 'left first': 'h.home.x / U.grid.x', 'right first': '1.0 - h.home.x / U.grid.x' }[c.choice('order')]
      || `rnd(lead, u32(max(${c.u('seed')}, 0.0) + 0.5) * 131u, 71u)`;
    const slot = c.named(c.choice('by')), lead = leadOf(c), loose = touched && c.choice('stays') === 'loose' && c.named('released');
    return `  var q: Point = ${c.pts('points')}(i);
${lead ? `${lead}  let h: Point = ${c.pts('points')}(lead);` : '  let lead: u32 = i;\n  let h: Point = q;'}
  var go: bool = false;
${timed ? `  if (q.age >= ${c.u('after')} + ${c.u('spread')} * (${f})) { go = true; }
` : ''}${touched ? `  if (distance(h.pos.xy, h.home.xy) > ${c.u('nudge')}) { go = true; }
` : ''}${held && !lead ? `  if (q.${held} > 0.5) { go = true; }
` : held ? `  for (var k: u32 = lead; k < min(lead + ${+c.choice('most')}u, ${c.many('points')}); k++) {
    let p: Point = ${c.pts('points')}(k);
    if (k > lead && floor(p.${slot} + 0.5) != floor(h.${slot} + 0.5)) { break; }
    if (p.${held} > 0.5) { go = true; }
  }
` : ''}${loose ? `  if (h.${loose} > 0.5 || q.${loose} > 0.5) { go = true; }
  if (go) { q.${loose} = 1.0; }
` : ''}  if (!go) { q.pos = q.home; q.vel = vec3f(0.0); }
  return q;`;
  } },
};

export const piecePointsNode = {
  group: 'Points', title: 'Piece Points', also: ['One per piece', 'First point', 'Last point', 'Tip', 'Ends', 'Pick', 'Centre point', 'Representative', 'Strand ends', 'Letter middles'],
  help: 'One point for every piece: its first, middle or last row, so you can draw a letter on one point of a Letter Points, or hang something at the end of every strand of a Strands. Point k is piece k; as many points come out as go in, and the ones that are no piece have no size. ' +
    '"turn" can turn each point the way its piece runs there (0 is straight down), and "size" makes it that many times as large. The number of the piece goes along as it is.',
  uses: ['a real letter on every letter of a Letter Points', 'lamps or letters at the end of hanging cords'],
  in: [{ name: 'points', type: 'points', help: 'points in pieces: runs of rows with the same number, counted up' }],
  types: { out: 'points' }, mask: false,
  params: {
    keep: { v: 'first', choice: ['first', 'middle', 'last'], help: 'which row of every piece: the first (a Letter Points puts it in the middle of the letter), the middle one, or the last (the tip of a strand)' },
    turn: { v: 'keep', choice: ['keep', 'along'], help: '"along": every point is turned the way its piece runs there, from its first row to its last; 0 is straight down. "keep": the turn it had' },
    size: { v: 1, min: 0, max: 400, soft: [0, 100], help: 'times as large as the point was' },
    by: PIECE,
  },
  reads: (get) => [get('by')],
  out: { out: (c) => {
    const at = pieceAt(c, 'm'), slot = c.named(c.choice('by')), n = c.many('points'), keep = c.choice('keep');
    if (!at) return `  var q: Point = ${c.pts('points')}(i);
  q.size = q.size * max(${c.u('size')}, 0.0);
  return q;`;
    // The first row with a number of at least "want", found by halving (pieces are counted up).
    const find = (want, v) => `  var ${v}: i32 = 0;
  {
    var hi: i32 = i32(${n});
    for (var s: i32 = 0; s < 22; s++) {
      if (${v} >= hi) { break; }
      let m: i32 = (${v} + hi) / 2;
      if (${at} < ${want}) { ${v} = m + 1; } else { hi = m; }
    }
  }
`;
    const row = { first: 'first', middle: '(first + last) / 2', last: 'last' }[keep] || 'first';
    const way = { first: ['r', 'min(r + 2, last)'], middle: ['max(r - 1, first)', 'min(r + 1, last)'], last: ['max(r - 2, first)', 'r'] }[keep] || ['r', 'min(r + 2, last)'];
    return `  let want: f32 = f32(i);
${find('want', 'first')}${find('want + 1.0', 'next')}  let last: i32 = next - 1;
  var q: Point = ${c.pts('points')}(u32(min(first, i32(${n}) - 1)));
  if (first >= i32(${n}) || last < first || floor(q.${slot} + 0.5) != want) {
    q.size = 0.0;
    q.col = vec4f(0.0);
    q.${slot} = -1.0;
    return q;
  }
  let r: i32 = ${row};
  q = ${c.pts('points')}(u32(r));
${c.choice('turn') === 'along' ? `  let way: vec2f = ${c.pts('points')}(u32(${way[1]})).pos.xy - ${c.pts('points')}(u32(${way[0]})).pos.xy;
  if (length(way) > 0.000001) { q.turn = atan2(-way.x, way.y); }
` : ''}  q.size = q.size * max(${c.u('size')}, 0.0);
  q.${slot} = want;
  return q;`;
  } },
};
