// bbops live — the fast solver of the Distance node.
//
// The whole distance field, worked out afresh every picture: the any-angle jump
// flood of BB Spread (bb_spread/pass.cl in bbops). Every cell remembers an anchor,
// the last place the way to it bends, and how far that anchor is from the seed:
//   x, y  the anchor (a cell)   z  the distance of the anchor   w  the distance here
// A pass looks at 8 neighbours "jump" cells away (and 8 knight moves at jump 1) and
// keeps the shortest of two ways:
//   A  straight from the anchor of the neighbour. The large jumps carry an anchor
//      over the whole canvas in a few passes, so a way is a straight line, whatever
//      its angle, and not a row of steps in eight directions.
//   B  from the neighbour itself, as a new anchor: the way bends there (small jumps
//      only). One round makes anchors around the corners, the next one carries them on.
// What a piece of the way costs is the mean of "cost" along it times its length.
// Each cell on the way counts once and the first one does not, so pieces add up and
// "8" gives what the steady solver settles on.
// No pass walks along a long line. With directions "8" and "4" a piece is the difference
// of two sums that were made beforehand. At any angle only the last 16 cells are looked
// at; the cell before those knows its own way already, and where it does not yet, the
// rest is guessed from the highest costs near the line. A guess may be too long (the next
// passes find better) but never too short, because too short would stay.
// With nothing wired into "cost" a way never bends: the length is a formula and one
// round is enough.
//
// In the graph this is the node "distance" with method "fast". A solver with memory and
// a result that is held are two kinds of node for the compiler, so resolveArrivals gives
// such a node the type below while building. The graph itself is left as it was.

export const DISTANCE_CHOICES = {
  method: { v: 'steady', choice: ['steady', 'fast'], help: 'how the distances are worked out. Neither is a simulation: both give how far each place is, and it is Wave that moves. "fast" works out the whole canvas afresh in every picture, so it follows a seed that moves at once, with straight ways at any angle. "steady" does one step of the grid at a time and keeps what it had: light, but after a change it takes many pictures before far places know' },
  directions: { show: { method: ['fast'] }, v: 'free', choice: ['free', '8', '4'], help: 'how a way may run: "free" at any angle, "8" straight and diagonal, "4" only across and up and down' },
  snap: { show: { method: ['fast'] }, v: 'off', choice: ['off', 'on'], help: '"direction" points exactly at the next cell of the grid on the way back (one of 8, or of 4 with directions "4"), so what follows it runs in straight pieces with corners. Directions "free" is then solved as "8"' },
  grid: { show: { method: ['fast'] }, v: 'full', choice: ['fine', 'full', 'half', 'quarter', 'eighth'], help: 'the resolution it solves at: "fine" is twice as fine as the grid of the canvas (four times the work); coarser is cheaper, and gives a coarser maze with "snap"' },
  rounds: { show: { method: ['fast'] }, tab: 'Advanced', v: '3', choice: ['1', '2', '3', '4'], help: 'how often it goes over the whole canvas when a "cost" is wired in: more finds better ways through ground with many corners, fewer is faster' },
};

// With "snap" a way goes from cell to cell, so it is solved that way too: at any angle a cell can be nearer than
// all its neighbours, and what walks over the cells would stop there.
const dirsOf = (c) => (c.choice('snap') === 'on' && c.choice('directions') === 'free' ? '8' : c.choice('directions'));
const FAR = 'INF * 0.5';
const BEND = 32; // a new anchor only over jumps up to this
const NEAR = 16; // cells of a free way that are looked at one by one

export const arrivalNode = ({ unreached, ports }) => ({
  ...ports,
  hidden: true, // never in a graph: what a Distance with method "fast" is while building
  mask: false,
  params: DISTANCE_CHOICES,
  hold: {
    prec: 'f32',
    scale: (c) => ({ fine: 0.5, half: 2, quarter: 4, eighth: 8 })[c.choice('grid')] || 1,
    steps: (c) => {
      const costs = c.wired('cost');
      const jumps = [...(c.choice('grid') === 'fine' ? [2048] : []), 1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 1];
      const list = [];
      if (costs) list.push({ to: 'c', body: costCells });
      if (costs && dirsOf(c) === 'free') list.push({ to: 'm', scale: 8, body: costMost });
      // Sums of the cost along rows, columns and both diagonals: a straight piece is then two reads, however long.
      if (costs && dirsOf(c) !== 'free') list.push({ to: 's', body: sumsFirst }, ...[...jumps].reverse().map((jump) => ({ to: 's', body: (k) => sumsMore(k, jump) })));
      list.push({ to: '', body: seedCells });
      const first = list.length;
      for (const jump of jumps) list.push({ to: '', body: (k) => relax(k, jump) });
      const one = list.length - 1;
      list.push({ again: one });
      // The next rounds are the same passes again.
      for (let r = costs ? +c.choice('rounds') : 1; r > 1; r--) { for (let k = first; k <= one; k++) list.push({ again: k }); list.push({ again: one }); }
      return list;
    },
  },
  out: {
    distance: (c) => `  let d: f32 = ${c.grid}At(p).w;
  if (d >= ${FAR}) { return vec4f(${unreached}); }
  return vec4f(d * ${c.scale} * U.cell);`,
    direction: (c) => (c.choice('snap') === 'on' ? snapped(c) : `  let x1: f32 = ${c.grid}At(p + vec2f(${c.scale}, 0.0)).w;
  let x0: f32 = ${c.grid}At(p - vec2f(${c.scale}, 0.0)).w;
  let y1: f32 = ${c.grid}At(p + vec2f(0.0, ${c.scale})).w;
  let y0: f32 = ${c.grid}At(p - vec2f(0.0, ${c.scale})).w;
  if (max(max(x0, x1), max(y0, y1)) >= ${FAR}) { return vec4f(0.0); }
  let g: vec2f = vec2f(x0 - x1, y0 - y1);
  return vec4f(g / max(length(g), 0.0001), 0.0, 0.0);`),
  },
});

// The graph with every fast Distance as the node above; the same graph when there is none.
export function resolveArrivals(graph) {
  const fast = Object.entries(graph?.nodes || {}).filter(([, n]) => n.type === 'distance' && n.params?.method === 'fast');
  if (!fast.length) return graph;
  return { ...graph, nodes: { ...graph.nodes, ...Object.fromEntries(fast.map(([id, n]) => [id, { ...n, type: 'arrival' }])) } };
}

const lastCell = (c, k = 1) => `vec2i(ceil(U.grid / (${c.scale} * ${k}.0))) - vec2i(1)`;

// A coarse cell covers several cells of the page: it looks at four places in it.
const four = (c, line) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => line(`p + vec2f(${x}.0, ${y}.0) * 0.25 * ${c.scale}`)).join('\n');
const coarse = (c) => +c.scale > 1;

const costCells = (c) => (coarse(c) ? `  var acc: f32 = 0.0;
${four(c, (at) => `  acc = acc + max(${c.in('cost', at)}.x, 0.05);`)}
  return vec4f(acc * 0.25);` : `  return vec4f(max(${c.in('cost')}.x, 0.05));`);

// The highest cost in 8 x 8 cells and the 5 around them, so a look every 8 cells misses nothing. A long way over ground that is not known yet is guessed with it: too long, never
// too short, because only a shorter way takes the place of what a cell has.
function costMost(c) {
  const g = c.grid + '_c';
  c.read(g);
  return `  let last: vec2i = ${lastCell(c)};
  var most: f32 = 0.0;
  for (var j: i32 = -5; j < 13; j++) {
    for (var i: i32 = -5; i < 13; i++) { most = max(most, ${g}Raw(clamp(c * 8 + vec2i(i, j), vec2i(0), last)).x); }
  }
  return vec4f(most);`;
}

// x along the row, y down the column, z down to the right, w up to the right: the sum of every cell up to this one.
function sumsFirst(c) {
  c.read(c.grid + '_c');
  return `  return vec4f(${c.grid}_cRaw(c).x);`;
}
function sumsMore(c, jump) {
  const g = c.grid + '_s';
  c.read(g);
  return `  let last: vec2i = ${lastCell(c)};
  var s: vec4f = ${g}Raw(c);
  if (c.x >= ${jump}) {
    s.x = s.x + ${g}Raw(c - vec2i(${jump}, 0)).x;
    if (c.y >= ${jump}) { s.z = s.z + ${g}Raw(c - vec2i(${jump}, ${jump})).z; }
    if (c.y + ${jump} <= last.y) { s.w = s.w + ${g}Raw(c + vec2i(-${jump}, ${jump})).w; }
  }
  if (c.y >= ${jump}) { s.y = s.y + ${g}Raw(c - vec2i(0, ${jump})).y; }
  return s;`;
}

const seedCells = (c) => (coarse(c) ? `  var s: f32 = 0.0;
${four(c, (at) => `  s = max(s, ${c.in('seed', at)}.x);`)}
` : `  let s: f32 = ${c.in('seed')}.x;
`) + `  if (s > 0.5) { return vec4f(vec2f(c), 0.0, 0.0); }
  return vec4f(-1.0, -1.0, INF, INF);`;

// What the way from cell p to cell b costs, for the directions it may take.
function way(c) {
  const dirs = dirsOf(c), costs = c.wired('cost');
  if (!costs) {
    return c.fn('way', 'f32', () => ({
      free: '  return length(b - p);',
      8: '  let d: vec2f = abs(b - p);\n  return max(d.x, d.y) + 0.41421356 * min(d.x, d.y);',
      4: '  let d: vec2f = abs(b - p);\n  return d.x + d.y;',
    })[dirs], ', b: vec2f');
  }
  const g = c.grid + '_c', sums = c.grid + '_s';
  const leg = () => c.fn('leg', 'f32', () => {
    c.read(g);
    if (dirs !== 'free') c.read(sums);
    return dirs === 'free' ? `  let d: vec2f = b - p;
  let len: f32 = length(d);
  if (len < 0.001) { return 0.0; }
  let cells: i32 = i32(ceil(len - 0.001));
  var acc: f32 = 0.0;
  for (var i: i32 = 1; i <= cells; i++) {
    acc = acc + ${g}Raw(vec2i(floor(p + d * (f32(i) / f32(cells)) + 0.5))).x;
  }
  return len * acc / f32(cells);` : `  let d: vec2f = b - p;
  let s: vec4f = ${sums}Raw(vec2i(b)) - ${sums}Raw(vec2i(p));
  let ends: f32 = ${g}Raw(vec2i(b)).x - ${g}Raw(vec2i(p)).x; // the other way round the last cell counts, not the first
  if (abs(d.y) < 0.5) { return select(ends - s.x, s.x, d.x >= 0.0); }
  if (abs(d.x) < 0.5) { return select(ends - s.y, s.y, d.y >= 0.0); }
  let t: f32 = select(s.w, s.z, d.x * d.y > 0.0);
  return 1.41421356 * select(ends - t, t, d.x >= 0.0);`;
  }, ', b: vec2f');
  if (dirs === 'free') return leg();
  // Two straight pieces: the diagonal (or the one across) first, or last. The cheaper of the two.
  return c.fn('way', 'f32', () => {
    const l = leg();
    return `  let d: vec2f = b - p;
  let m: f32 = min(abs(d.x), abs(d.y));
  if (m < 0.5) { return ${l}(p, b); }
${dirs === '4' ? `  let k: vec2f = vec2f(d.x, 0.0);` : `  if (abs(abs(d.x) - abs(d.y)) < 0.5) { return ${l}(p, b); }
  let k: vec2f = vec2f(sign(d.x), sign(d.y)) * m;`}
  return min(${l}(p, p + k) + ${l}(p + k, b), ${l}(p, b - k) + ${l}(b - k, b));`;
  }, ', b: vec2f');
}

// A long straight piece over ground nobody knows yet, never too short.
const guess = (c) => c.fn('guess', 'f32', () => {
  c.read(c.grid + '_m');
  return `  let d: vec2f = b - p;
  let len: f32 = length(d);
  let n: i32 = i32(ceil(len / 8.0));
  var acc: f32 = 0.0;
  for (var i: i32 = 0; i < n; i++) {
    acc = acc + ${c.grid}_mRaw(vec2i(floor((p + d * ((f32(i) + 0.5) / f32(n)) + 0.5) / 8.0))).x;
  }
  return len * acc / f32(n);`;
}, ', b: vec2f');

function relax(c, jump) {
  const free = dirsOf(c) === 'free', costs = c.wired('cost'), knights = jump === 1 && free;
  const fn = way(c), g = c.grid;
  c.read(g);
  return `  let me: vec2f = vec2f(c);
  let last: vec2i = ${lastCell(c)};
  var best: vec4f = ${g}Raw(c);
  if (best.w <= 0.0 || ${jump} > max(last.x, last.y)) { return best; }
  var seen: vec2f = vec2f(-9.0);
  for (var k: i32 = 0; k < ${knights ? 17 : 9}; k++) {
    if (k == 4) { continue; }
    var o: vec2i = vec2i(k % 3 - 1, k / 3 - 1);
${knights ? `    if (k > 8) {
      let m: i32 = k - 9;
      var u: i32 = 1;
      if (m > 3) { u = 2; }
      o = vec2i(u * ((m & 1) * 2 - 1), (3 - u) * (((m >> 1u) & 1) * 2 - 1));
    }
` : ''}    let n: vec2i = c + o * ${jump};
    if (n.x < 0 || n.y < 0 || n.x > last.x || n.y > last.y) { continue; }
    let v: vec4f = ${g}Raw(n);
    if (v.w >= ${FAR}) { continue; }
    if (length(v.xy - best.xy) > 0.5 && length(v.xy - seen) > 0.5) {
      seen = v.xy;
${costs && free ? `      let d: vec2f = me - v.xy;
      let len: f32 = length(d);
      if (len <= ${NEAR}.0) {
        let a: f32 = v.z + ${fn}(v.xy, me);
        if (a < best.w) { best = vec4f(v.xy, v.z, a); }
      } else {
        // A long way: what the cell ${NEAR} before this one on that line knows already, and the last piece.
        let x: vec2f = floor(v.xy + d * (1.0 - ${NEAR}.0 / len) + 0.5);
        let w: vec4f = ${g}Raw(vec2i(x));
        if (w.w < ${FAR}) {
          let a: f32 = w.w + ${fn}(x, me);
          if (a < best.w) {
            if (length(w.xy - v.xy) < 0.5) { best = vec4f(v.xy, v.z, a); } else { best = vec4f(x, w.w, a); }
          }
        } else {
          let a: f32 = v.z + ${guess(c)}(v.xy, me);
          if (a < best.w) { best = vec4f(v.xy, v.z, a); }
        }
      }
` : `      let a: f32 = v.z + ${fn}(v.xy, me);
      if (a < best.w) { best = vec4f(v.xy, v.z, a); }
`}    }
${costs && jump <= BEND ? `    let b: f32 = v.w + ${fn}(vec2f(n), me);
    if (b < best.w * 0.99999) { best = vec4f(vec2f(n), v.w, b); } // not for a rounding error: the way stays straight
` : ''}  }
  return best;`;
}

// The way back as one step of the grid: the neighbour this cell was reached from. Always one that is nearer, so
// what follows it never goes round in circles.
function snapped(c) {
  const costs = c.wired('cost'), g = c.grid;
  if (costs) c.read(g + '_c');
  return `  let last: vec2i = ${lastCell(c)};
  let me: vec2i = clamp(vec2i(floor(p / ${c.scale})), vec2i(0), last);
  let here: f32 = ${g}Raw(me).w;
  if (here <= 0.0 || here >= ${FAR}) { return vec4f(0.0); }
  let cost: f32 = ${costs ? `${g}_cRaw(me).x` : '1.0'};
  var best: f32 = INF;
  var way: vec2f = vec2f(0.0);
  for (var k: i32 = 0; k < 9; k++) {
    let o: vec2i = vec2i(k % 3 - 1, k / 3 - 1);
    if (k == 4${dirsOf(c) === '4' ? ' || (o.x != 0 && o.y != 0)' : ''}) { continue; }
    let n: vec2i = me + o;
    if (n.x < 0 || n.y < 0 || n.x > last.x || n.y > last.y) { continue; }
    let there: f32 = ${g}Raw(n).w;
    let d: f32 = there + length(vec2f(o)) * cost;
    if (there < here && d < best) { best = d; way = vec2f(o); }
  }
  return vec4f(way / max(length(way), 0.0001), 0.0, 0.0);`;
}
