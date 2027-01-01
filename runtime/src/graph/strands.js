// bbops live — the Strands node: a strand of points out of every point, along the way it faces and through a field.
//
// It has no memory: every step it is worked out from the roots again, so it scrubs and gives the same picture at the
// same moment. A strand that lags behind and swings needs one: that is a Points block with a Hold Together behind it.
//
// The node keeps a grid with a cell per point: x, y, z the place (in cells of the canvas), w what the cell is: -1 not
// worked out yet, 0 no point, 1 a point. The points of a strand lie beside each other, ACROSS / "points" strands in a row.
//
// A point needs the one before it. A pass works out BLOCK points of every strand at once: each walks on by itself from
// the last point of the block before, as in route.js. So 16 points are 2 passes and no point walks more than 8 steps.

const BLOCK = 8, ACROSS = 1024, MOST_ROWS = 1024; // 1048576 points at most
const longOf = (c) => +c.choice('points');
const strandsOf = (c) => ACROSS / longOf(c); // … in a row of the grid

export const strandsNode = ({ spaceKnobs, spacePush, SPACE_KINDS }) => ({
  moves: 'nspeed',
  group: 'Points', title: 'Strands', also: ['Hair', 'Fur', 'Grass', 'Flow lines', 'Streamlines', 'Fibres', 'Threads', 'Guides', 'Tentacles', 'Field lines', 'Lines that grow', 'Grow lines'],
  help: 'Grows a strand out of every point: a row of points that starts along the way the point faces and bends with a noise in space, a direction you wire in, and gravity. Show it with Render Lines, which draws every strand as a line. ' +
    '"stiff" says how it takes them: 0 is a pure flow line that goes where the field goes, 1 is a wire that hardly bends, and hair is in between. Wire a volume into "volume" and the strands lie over it. ' +
    'It has no memory, so it can be scrubbed; for hair that swings put it in front of a Points block with a Hold Together. Every point carries "path" (which strand) and "along" (0 at the root, 1 at the tip) for a Point Style or a Ramp.',
  uses: ['hair, fur or grass on a shape', 'the lines of a wind or a current, drawn through space'],
  in: [
    { name: 'points', type: 'points', help: 'the roots: every point is a strand, with the colour of the point. A sphere or a Point Normal says which way they stand' },
    { name: 'direction', type: 'vector', label: 'direction', help: 'a direction (x, y) per place that bends the strands, for example the "flow" of a Noise or one that points away from the mouse; scaled by "strength"' },
    { name: 'volume', type: 'volume', help: 'a shape the strands stay out of: a Shape 3D, an Extrude. They lie over it' },
    { name: 'mask', type: 'mono', label: 'mask', help: 'how long a strand is, read at its root: 1 is all of "length", 0 is none' },
  ],
  types: { out: 'points' },
  mask: false, counts: 'points',
  params: {
    points: { v: '16', choice: ['8', '16', '32', '64'], help: 'how many points a strand has: more bend finer and cost as much more. All strands together have at most 1048576' },
    length: { v: 160, min: 0, max: 4000, soft: [0, 600], px: true, help: 'how long a strand is, in pixels' },
    vary: { v: 0.3, min: 0, max: 1, help: 'how much shorter some strands are: 0 gives all the same length' },
    grow: { v: 1, min: 0, max: 1, help: 'how much of a strand is there: 0 is nothing, 1 is all of it. Give it keys and they grow' },
    stiff: { v: 0.4, min: 0, max: 1, help: 'how well a strand keeps the way it came out: 0 goes where the field goes at once (flow lines), 1 hardly bends' },
    droop: { v: 0.4, min: -4, max: 4, soft: [-1, 2], help: 'how hard gravity bends it down; below 0 it rises' },
    messy: { v: 0.1, min: 0, max: 1, help: 'how far every strand starts out of line, each its own way' },
    strength: { v: 1, min: -10, max: 10, soft: [0, 3], help: 'for "direction": how hard a direction of length 1 bends them' },
    margin: { v: 0, min: -50, max: 200, soft: [0, 20], px: true, help: 'for "volume": how far they stay from it, in pixels' },
    size: { tab: 'Point', v: 1, min: 0, max: 100, soft: [0, 10], px: true, help: 'how thick a strand is: the radius of its points, in pixels' },
    seed: { tab: 'Point', v: 1, min: 0, max: 99, step: 1, help: 'another seed, other lengths and another mess' },
    noise: { tab: 'Noise', v: 'curl', choice: ['off', ...SPACE_KINDS], help: 'a noise in space that bends them: "curl" swirls, "turbulent" draws them together into locks, "vortex" is separate eddies with calm between them, "warped curl" is folded streams' },
    push: { tab: 'Noise', show: { noise: SPACE_KINDS }, late: true, v: 0.6, min: 0, max: 10, soft: [0, 3], help: 'how hard the noise bends them, against "strength" and "droop"' },
    ...spaceKnobs({ scale: 'nscale', speed: 'nspeed', layers: 'nlayers', warp: 'nwarp', stretch: 'nstretch', angle: 'nangle', evolve: 'nevolve', seed: 'nseed' }, (kinds) => ({ noise: kinds }), 'Noise'),
    web: { tab: 'Point', wakes: true, late: true, v: 0, min: 0, max: 131072, soft: [0, 8000], step: 1, help: 'how many strands there are at most on the Web target (a phone): a part of the roots then, spread evenly over all of them, and thicker. 0 is no limit' },
    n: { v: 0, hidden: true }, // how many roots come in, filled in by the runtime
  },
  count: (get, into) => +get('points') * Math.min(ACROSS * MOST_ROWS / +get('points'), into('points'), Math.floor(+get('web') + 0.5) || Infinity),
  laid: (get) => +get('points'), // a strand is a row of the grid they make together (Render Sheet)
  names: () => [{ name: 'path', slot: 'a' }, { name: 'along', slot: 'c' }], // (b counts the lives of a point in a block)
  hold: {
    prec: 'f32', scale: () => 1, // every step says its own size
    steps: (c) => {
      const size = [ACROSS, Math.min(MOST_ROWS, Math.max(1, Math.ceil(c.most('points') / strandsOf(c))))];
      return [{ to: '', size, body: (k) => first(k, spacePush) }, { to: '', size, body: (k) => further(k, spacePush) }, ...Array.from({ length: longOf(c) / BLOCK - 2 }, () => ({ again: 1 }))].slice(0, longOf(c) / BLOCK);
    },
  },
  out: { out: show },
});

// How many strands there are, and the root of strand s: with a limit (web) those are a part of the roots, evenly spread.
const keptOf = (c) => (c.has('web') ? `min(${c.u('n')}, select(${c.u('n')}, ${c.u('web')}, ${c.u('web')} > 0.5))` : c.u('n'));
const rootOf = (c) => (c.has('web') ? `u32((f32(s) + 0.5) * max(${c.u('n')} / max(${keptOf(c)}, 1.0), 1.0))` : 's');

// Which strand a cell is of (s) and which point of it (k).
const cellOf = (c) => `  let s: u32 = u32(c.y * ${strandsOf(c)} + c.x / ${longOf(c)});
  let k: i32 = c.x % ${longOf(c)};
`;
const seedOf = (c) => `(u32(max(${c.u('seed')}, 0.0) + 0.5) * 977u)`;

// How far it is to the next point of strand s, in cells.
const stepOf = (c) => c.fn('far', 'f32', () => `  let q: Point = ${c.pts('points')}(${rootOf(c)});
  if (q.size <= 0.0 && q.col.a <= 0.0) { return -1.0; }
  return ${c.u('length')} * (1.0 - ${c.u('vary')} * rnd(s, ${seedOf(c)}, 81u)) * clamp(${c.u('grow')}, 0.0, 1.0)${c.wired('mask') ? ` * clamp(${c.in('mask', 'q.pos.xy')}.x, 0.0, 1.0)` : ''} / ${longOf(c) - 1}.0;`, ', s: u32');

// From "from", going "way", "many" points on: the place there.
const walk = (c, spacePush) => c.fn('walk', 'vec3f', () => {
  const sdf = c.wired('volume') ? c.vol('volume') : null, noise = c.choice('noise') !== 'off';
  const push = noise ? spacePush(c, { kind: 'noise', evolve: 'nevolve', layers: 'nlayers', scale: 'nscale', speed: 'nspeed', stretch: 'nstretch', angle: 'nangle', warp: 'nwarp', seed: 'nseed' }) : null;
  return `  var at: vec3f = start;
  var dir: vec3f = way;
  // The part of a bend that a strand makes in one step: all of it when it is not stiff at all.
  let limp: f32 = 1.0 - exp(-far * U.cell / max(1000.0 * ${c.u('stiff')} * ${c.u('stiff')}, 0.001));
  for (var j: i32 = 0; j < ${BLOCK}; j++) {
    if (j >= many) { break; }
    var pull: vec3f = vec3f(0.0, ${c.u('droop')}, 0.0);
${c.wired('direction') ? `    pull = pull + vec3f(${c.in('direction', 'at.xy')}.xy * ${c.u('strength')}, 0.0);\n` : ''}${noise ? `    pull = pull + ${push}(at.xy, at) * ${c.u('push')};\n` : ''}    dir = dir * (1.0 - limp) + pull * limp + dir * 0.0001;
    dir = dir / max(length(dir), 0.000001);
    var to: vec3f = at + dir * far;
${sdf ? `    let gap: f32 = ${sdf}(to).x - ${c.u('margin')};
    if (gap < 0.0) {
      let e: vec2f = vec2f(0.5, -0.5);
      let g: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(to + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(to + vec3f(e.y, e.y, e.x)).x
        + vec3f(e.y, e.x, e.y) * ${sdf}(to + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(to + vec3f(e.x, e.x, e.x)).x;
      to = to - g / max(length(g), 0.000001) * gap;
      // It goes on along the shape, and stays as long as it is.
      let on: vec3f = to - at;
      if (length(on) > 0.0001) { dir = on / length(on); to = at + dir * far; }
    }
` : ''}    at = to;
  }
  return at;`;
}, ', start: vec3f, way: vec3f, far: f32, many: i32');

function first(c, spacePush) {
  return `${cellOf(c)}  if (f32(s) + 0.5 > ${keptOf(c)}) { return vec4f(0.0); }
  if (k >= ${BLOCK}) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let q: Point = ${c.pts('points')}(${rootOf(c)});
  let far: f32 = ${stepOf(c)}(vec2f(0.0), s);
  if (far <= 0.0) { return vec4f(0.0); }
  let any: vec3f = vec3f(rnd(s, ${seedOf(c)}, 82u), rnd(s, ${seedOf(c)}, 83u), rnd(s, ${seedOf(c)}, 84u)) * 2.0 - vec3f(1.0);
  let way: vec3f = normalize(q.nrm + vec3f(0.0, 0.0, 0.0000001)) + any * ${c.u('messy')};
  return vec4f(${walk(c, spacePush)}(vec2f(0.0), q.pos, way / max(length(way), 0.0001), far, k), 1.0);`;
}
function further(c, spacePush) {
  const g = c.grid;
  c.read(g);
  return `  let me: vec4f = ${g}Raw(c);
  if (me.w > -0.5) { return me; }
${cellOf(c)}  let last: i32 = c.x - k % ${BLOCK} - 1; // the end of the block before
  let a: vec4f = ${g}Raw(vec2i(last - 1, c.y));
  let b: vec4f = ${g}Raw(vec2i(last, c.y));
  if (b.w < -0.5) { return me; } // that one is not there yet
  if (b.w < 0.5) { return vec4f(0.0); }
  let way: vec3f = b.xyz - a.xyz;
  return vec4f(${walk(c, spacePush)}(vec2f(0.0), b.xyz, way / max(length(way), 0.000001), ${stepOf(c)}(vec2f(0.0), s), k % ${BLOCK} + 1), 1.0);`;
}
function show(c) {
  const n = longOf(c);
  c.read(c.grid);
  return `  let s: u32 = i / ${n}u;
  let k: i32 = i32(i % ${n}u);
  let row: i32 = i32(s) / ${strandsOf(c)};
  var q: Point = ${c.pts('points')}(${rootOf(c)});
  let at: vec4f = ${c.grid}Raw(vec2i((i32(s) % ${strandsOf(c)}) * ${n} + k, row));
  q.home = q.pos;
  q.pos = at.xyz;
  q.size = ${c.u('size')}${c.has('web') ? ` * clamp(sqrt(${c.u('n')} / max(${keptOf(c)}, 1.0)), 1.0, 2.0)` : ''};
  if (at.w < 0.5) { q.size = 0.0; }
  q.a = f32(s);
  q.c = f32(k) / ${n - 1}.0;
  return q;`;
}
