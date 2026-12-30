// bbops live — the Route node: the shortest ways of a Distance, as points.
//
// A distance field knows for every place how far the goal is, so a route is a walk downhill. The node keeps
// a grid with a row per route and a cell per point: x, y the place (in cells of the canvas), z the distance
// that is left (CSS pixels), w what the cell is: -1 not worked out yet, 0 no point, 1 on the way, 2 the last one.
//
// A point needs the one before it. A pass works out BLOCK points of every route at once: each walks on by
// itself from the last point of the block before. So a route of 256 points is 16 runs of one small kernel, and a
// point never walks more than 16 steps.
//
// How it walks:
//   "free"     downhill by the slope, where each axis only looks at its lower neighbour: a wall beside the way
//              then does not push it aside. A step is never longer than a cell.
//   "8", "4"   from cell to cell, along the steepest way; of two that are as good, straight on.
// Where nothing around is nearer (a field solved at any angle has small pits like that in rough ground, see
// arrival.js), it looks further and further around, up to 8 cells, and goes on from the nearest place it finds.

const BLOCK = 16;
export const MOST_ROUTES = 512; // the height of the grid: more starts than this are left out

const FROM_GOAL = 'from the goal', AT_SPEED = 'at one speed';
const longOf = (c) => +c.choice('points');
const free = (c) => c.choice('directions') === 'free';
const blocksOf = (c) => longOf(c) / BLOCK;

// The distance at a place.
const far = (c, at) => `${c.in('distance', at)}.x`;
// Near enough to be there, in CSS pixels.
const THERE = '(0.75 * U.cell)';

export const routeNode = (unreached) => ({
  group: 'Points', title: 'Route', also: ['Shortest path', 'Pathfinding', 'Find path', 'Path', 'Roots', 'Wires'],
  help: 'The shortest way from every start point to the goal, as a row of points. Wire the "distance" of a Distance into it (method "fast" follows a goal that moves at once) and points into "starts", for example a Scatter; show it with Render Points. ' +
    'The goal is the "seed" of that Distance, and its "cost" is the ground the ways go around. "progress" makes the routes grow: give it keys, a Drive or a wire. ' +
    `Every point carries numbers of its own, for a Point Style: "id" (which route, the first is 0), "u" (0 at the start, 1 at the goal) and "cost" (the distance that is left). At most ${MOST_ROUTES} routes; more starts are left out.`,
  in: [
    { name: 'distance', type: 'mono', label: 'distance', help: 'how far the goal is, at every place: the "distance" of a Distance. The routes run to where it is 0' },
    { name: 'starts', type: 'points', help: 'where the routes start: every point is a route' },
    { name: 'direction', type: 'vector', label: 'direction', help: 'the way to go at every place, for example the "direction" of the same Distance. Without it the node finds the way downhill by itself. Only with directions "free"' },
  ],
  types: { out: 'points' },
  mask: false, counts: 'starts',
  params: {
    progress: { v: 1, min: 0, max: 1, help: 'how much of the routes is there: 0 is nothing, 1 is all of it' },
    grow: { v: 'together', choice: ['together', AT_SPEED, FROM_GOAL], help: 'what "progress" counts. "together": every route arrives at the same moment. "at one speed": all run equally fast, so short ones arrive first. "from the goal": the routes grow out of the goal, like a tree' },
    directions: { v: 'free', choice: ['free', '8', '4'], help: '"free" runs at any angle; "8" (straight and diagonal) and "4" (only across and up and down) run from cell to cell, with corners. Set the same on the Distance' },
    gap: { v: 6, min: 1, max: 60, px: true, help: 'the distance between two points, in pixels' },
    points: { v: '256', choice: ['64', '128', '256', '512', '1024'], help: 'the most points a route can have. A route that is longer than this many times "gap" stops on the way' },
    smooth: { v: 0, min: 0, max: 1, help: 'rounds the corners; a lot of it cuts them off' },
    size: { tab: 'Point', v: 2, min: 0, max: 100, px: true, help: 'radius of a point, in pixels', soft: [0.5, 20] },
    paint: { tab: 'Point', v: 'one colour', choice: ['one colour', 'of the start'], help: 'the colour of a point: your own, or that of the start of its route' },
    colour: { show: { paint: ['one colour'] }, tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
    n: { v: 0, hidden: true }, // how many starts come in, filled in by the runtime
  },
  count: (get, into) => +get('points') * Math.min(MOST_ROUTES, into('starts')),
  names: () => [{ name: 'id', slot: 'a' }, { name: 'u', slot: 'b' }, { name: 'cost', slot: 'c' }],
  hold: {
    prec: 'f32', scale: () => 1, // every step says its own size
    steps: (c) => {
      const size = [longOf(c), MOST_ROUTES];
      return [
        { to: '', size, body: (k) => begin(k, unreached) },
        { to: '', size, body: walk },
        ...Array.from({ length: blocksOf(c) - 1 }, () => ({ again: 1 })),
        ...(c.choice('grow') === 'together' ? [] : [{ to: 'm', size: [1, 1], body: longest }]),
      ];
    },
  },
  out: { out: show },
  uses: ['lines of light from dots to a button', 'the way through a floor plan'],
});

function begin(c, unreached) {
  return `  if (c.x > 0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  if (f32(c.y) + 0.5 > ${c.u('n')}) { return vec4f(0.0); }
  let q: Point = ${c.pts('starts')}(u32(c.y));
  let at: vec2f = ${free(c) ? 'q.pos.xy' : 'floor(q.pos.xy) + 0.5'};
  if (q.size <= 0.0 || at.x < 0.0 || at.y < 0.0 || at.x > U.grid.x || at.y > U.grid.y) { return vec4f(0.0); }
  let d: f32 = ${far(c, 'at')};
  if (d >= ${unreached} * 0.5) { return vec4f(0.0); }
  return vec4f(at, max(d, 0.0), select(1.0, 2.0, d <= ${THERE}));`;
}

// Out of a pit: the nearest place on rings around p that is nearer than "here". z: its distance, w: 1 when there is one.
const climb = (c) => c.fn('climb', 'vec4f', () => `  var best: vec4f = vec4f(p, here, 0.0);
  var r: f32 = 1.0;
  for (var ring: i32 = 0; ring < 4; ring++) {
    if (best.w < 0.5) {
      for (var k: i32 = 0; k < 16; k++) {
        let t: f32 = f32(k) * 0.39269908;
        let q: vec2f = ${free(c) ? 'p + vec2f(cos(t), sin(t)) * r' : 'floor(p + vec2f(cos(t), sin(t)) * r) + 0.5'};
        if (q.x < 0.0 || q.y < 0.0 || q.x > U.cells.x || q.y > U.cells.y) { continue; }
        let e: f32 = ${far(c, 'q')};
        if (e < best.z) { best = vec4f(q, e, 1.0); }
      }
    }
    r = r * 2.0;
  }
  return best;`, ', here: f32');

// One step, never longer than a cell.
const stepFree = (c) => `    let l: f32 = ${far(c, 'at - vec2f(1.0, 0.0)')};
    let r: f32 = ${far(c, 'at + vec2f(1.0, 0.0)')};
    let u: f32 = ${far(c, 'at - vec2f(0.0, 1.0)')};
    let b: f32 = ${far(c, 'at + vec2f(0.0, 1.0)')};
    var g: vec2f = vec2f(max(d - min(l, r), 0.0), max(d - min(u, b), 0.0));
    if (l < r) { g.x = -g.x; }
    if (u < b) { g.y = -g.y; }
${c.wired('direction') ? `    let own: vec2f = ${c.in('direction', 'at')}.xy;
    if (length(own) > 0.0001) { g = own; }
` : ''}    var e: f32 = d;
    var q: vec2f = at;
    if (length(g) > 0.0) {
      q = clamp(at + g / length(g) * one, vec2f(0.0), U.grid);
      e = ${far(c, 'q')};
    }`;
const stepGrid = (c) => `    var most: f32 = 0.0;
    var e: f32 = d;
    var q: vec2f = at;
    for (var k: i32 = 0; k < 9; k++) {
      let o: vec2f = vec2f(f32(k % 3 - 1), f32(k / 3 - 1));
      if (k == 4${c.choice('directions') === '4' ? ' || k % 2 == 0' : ''}) { continue; }
      let there: vec2f = at + o;
      if (there.x < 0.0 || there.y < 0.0 || there.x > U.cells.x || there.y > U.cells.y) { continue; }
      let f: f32 = ${far(c, 'there')};
      var steep: f32 = (d - f) / length(o);
      if (dot(o / length(o), way) > 0.99) { steep = steep * 1.01; } // as good: straight on
      if (steep > most) { most = steep; e = f; q = there; }
    }`;

// The next point after the one at p, with "here" left to go, that was reached along "before".
const nextPoint = (c) => c.fn('next', 'vec4f', () => `  var at: vec2f = p;
  var d: f32 = here;
  var way: vec2f = before;
  let span: f32 = max(${c.u('gap')}, 0.25);
  let many: i32 = clamp(i32(${free(c) ? 'ceil(span)' : 'floor(span + 0.5)'}), 1, 64);
${free(c) ? '  let one: f32 = min(span / f32(many), 1.0);\n' : ''}  for (var j: i32 = 0; j < many; j++) {
${free(c) ? stepFree(c) : stepGrid(c)}
    if (e >= d) {
      let o: vec4f = ${climb(c)}(at, d);
      if (o.w < 0.5) { return vec4f(0.0); }
      q = o.xy;
      e = o.z;
    }
    way = (q - at) / max(length(q - at), 0.0001);
    at = q;
    d = e;
    if (d <= ${THERE}) { return vec4f(at, 0.0, 2.0); }
  }
  return vec4f(at, d, 1.0);`, ', here: f32, before: vec2f');

function walk(c) {
  const g = c.grid;
  c.read(g);
  return `  let me: vec4f = ${g}Raw(c);
  if (me.w > -0.5) { return me; }
  let first: i32 = max(c.x / ${BLOCK} * ${BLOCK} - 1, 0);
  var s: vec4f = ${g}Raw(vec2i(first, c.y));
  if (s.w < -0.5) { return me; } // the block before is not there yet
  var way: vec2f = vec2f(0.0);
  if (first > 0) { way = s.xy - ${g}Raw(vec2i(first - 1, c.y)).xy; way = way / max(length(way), 0.0001); }
  for (var k: i32 = 0; k < ${BLOCK}; k++) {
    if (first + k >= c.x) { break; }
    if (s.w < 0.5 || s.w > 1.5) { return vec4f(0.0); } // it ended before this point
    let t: vec4f = ${nextPoint(c)}(s.xy, s.z, way);
    way = (t.xy - s.xy) / max(length(t.xy - s.xy), 0.0001);
    s = t;
  }
  return s;`;
}

// The longest route, for what grows at one speed.
function longest(c) {
  c.read(c.grid);
  return `  var most: f32 = 0.0;
  for (var r: i32 = 0; r < ${MOST_ROUTES}; r++) {
    let s: vec4f = ${c.grid}Raw(vec2i(0, r));
    if (s.w > 0.5) { most = max(most, s.z); }
  }
  return vec4f(most);`;
}

function show(c) {
  const g = c.grid, n = longOf(c), grow = c.choice('grow'), start = c.choice('paint') === 'of the start';
  if (grow !== 'together') c.read(g + '_m');
  return `  let k: i32 = i32(i % ${n}u);
  let r: i32 = i32(i / ${n}u);
  if (r >= ${MOST_ROUTES}) { return mkPoint(vec3f(0.0), 0.0, vec3f(0.0), 0.0, vec4f(0.0), 0.0, 0.0, 0.0, 0.0); }
  let s: vec4f = ${g}Raw(vec2i(k, r));
  if (s.w < 0.5) { return mkPoint(vec3f(0.0), 0.0, vec3f(0.0), 0.0, vec4f(0.0), 0.0, 0.0, f32(r), 0.0); }
  let all: f32 = ${g}Raw(vec2i(0, r)).z;
  // The mean of as many points before as after it, so the two ends stay where they are. The same points give the way it runs.
  let wide: f32 = clamp(${c.u('smooth')}, 0.0, 1.0) * 8.0;
  var sum: vec3f = vec3f(s.xy, 1.0);
  var way: vec2f = vec2f(0.0);
  for (var j: i32 = 1; j < 9; j++) {
    if (j > 1 && f32(j) >= wide + 1.0) { break; }
    var a: vec4f = vec4f(0.0);
    var b: vec4f = vec4f(0.0);
    if (k >= j) { a = ${g}Raw(vec2i(k - j, r)); }
    if (k + j < ${n}) { b = ${g}Raw(vec2i(k + j, r)); }
    if (a.w < 0.5 || b.w < 0.5) {
      if (j == 1) { if (a.w > 0.5) { way = s.xy - a.xy; } if (b.w > 0.5) { way = b.xy - s.xy; } }
      break;
    }
    let part: f32 = clamp(wide - f32(j) + 1.0, 0.0, 1.0);
    sum = sum + vec3f(a.xy + b.xy, 2.0) * part;
    way = way + (b.xy - a.xy) * max(part, 0.001);
  }
  // How far it has grown: "progress" runs a little past the end, so the last point is whole at 1.
  let gone: f32 = ${{ together: 'all - s.z', [AT_SPEED]: 'all - s.z', [FROM_GOAL]: 's.z' }[grow]};
  let total: f32 = ${grow === 'together' ? 'all' : `${g}_mRaw(vec2i(0, 0)).x`};
  let edge: f32 = max(${c.u('gap')} * U.cell, 0.001);
  let there: f32 = clamp((${c.u('progress')} * (total + edge) - gone) / edge, 0.0, 1.0);
${start ? `  let col: vec4f = ${c.pts('starts')}(u32(r)).col;\n` : `  let col: vec4f = vec4f(${c.u('colour')}, 1.0);\n`}  let turn: f32 = atan2(way.y, way.x + 0.0000001);
  var q: Point = mkPoint(vec3f(sum.xy / sum.z, 0.0), 0.0, vec3f(0.0), 0.0, col, ${c.u('size')} * there, turn, f32(r), clamp(1.0 - s.z / max(all, 0.0001), 0.0, 1.0));
  q.c = s.z;
  q.nrm = vec3f(sin(turn), -cos(turn), 0.0); // across the way
  return q;`;
}
