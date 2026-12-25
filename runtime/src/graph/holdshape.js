// bbops live — Hold Shape: the points of a piece keep the shape they were born in, so a box of points falls as a box.
//
// Shape matching (Müller, Heidelberger, Teschner, Gross 2005), in the plane of the canvas. Every piece is a run of rows
// that carry the same "piece": first all points of piece 0, then those of piece 1, and so on. The first row of a piece
// works out for all of it where its middle has gone and how far it has turned: the best fit of the shape at rest (the
// homes of its points) on where the points would go now. Every point then goes to its place in that fitted shape. Each
// point writes only its own place, in a fixed order, so it is the same on WebGPU and WebGL2.
//
// Point Relax before it keeps the points of different pieces apart; this node keeps a piece whole. A point that a Point
// Grab holds weighs fifty times as much, so the piece follows the hand.
//
//   b   where every point would go by itself; w: how heavy it is (-1 no point)
//   r   at the first row of a piece: the middle of the shape at rest, and how many points it has
//   ''  at the first row of a piece: the middle of the piece now, and how far it turned (radians)

const ACROSS = 1024;
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const pieceOf = (c) => c.named('piece') || c.named('id');
const rowOf = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  let n: i32 = i32(${c.many('points')});
  if (i >= n) { return vec4f(0.0, 0.0, 0.0, -1.0); }
`;
const pieceAt = (c, row) => { const p = pieceOf(c); return p ? `floor(${c.pts('points')}(u32(${row})).${p} + 0.5)` : '0.0'; };

function goes(c) {
  const held = c.named('held');
  return `${rowOf(c)}  let q: Point = ${c.pts('points')}(u32(i));
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let dt: f32 = ${c.dt};
  return vec4f(q.pos + q.vel / U.cell * dt * exp(-${c.ofEnd('drag')} * dt), ${held ? `select(1.0, 50.0, q.${held} > 0.5)` : '1.0'});`;
}

// The rows of the piece that starts at row i: "body" runs for every one of them that is a point, with k its row.
function each(c, body) {
  return `  for (var k: i32 = i; k < min(n, i + ${+c.choice('most')}); k++) {
    if (k > i && ${pieceAt(c, 'k')} != mine) { break; }
    let p: vec4f = ${at(c.grid + '_b', 'k')};
    if (p.w <= 0.0) { continue; }
${body}
  }`;
}
const first = (c) => `  let mine: f32 = ${pieceAt(c, 'i')};
  if (i > 0 && ${pieceAt(c, 'i - 1')} == mine) { return vec4f(0.0); }
`;

// The middle of the shape at rest, by weight, and how many points it has.
function rests(c) {
  c.read(c.grid + '_b');
  return `${rowOf(c)}${first(c)}  var sum: vec3f = vec3f(0.0);
  var weight: f32 = 0.0;
  var many: f32 = 0.0;
${each(c, `    sum = sum + ${c.pts('points')}(u32(k)).home * p.w;
    weight = weight + p.w;
    many = many + 1.0;`)}
  return vec4f(sum / max(weight, 0.000001), many);`;
}

// The middle of the piece now, and the turn that lays the shape at rest best over where its points would go.
function fits(c) {
  c.read(c.grid + '_b'); c.read(c.grid + '_r');
  return `${rowOf(c)}${first(c)}  let rest: vec4f = ${at(c.grid + '_r', 'i')};
  var sum: vec3f = vec3f(0.0);
  var weight: f32 = 0.0;
${each(c, `    sum = sum + p.xyz * p.w;
    weight = weight + p.w;`)}
  let mid: vec3f = sum / max(weight, 0.000001);
  var along: f32 = 0.0;
  var across: f32 = 0.0;
${each(c, `    let h: vec2f = ${c.pts('points')}(u32(k)).home.xy - rest.xy;
    let d: vec2f = p.xy - mid.xy;
    along = along + dot(h, d) * p.w;
    across = across + (h.x * d.y - h.y * d.x) * p.w;`)}
  return vec4f(mid, atan2(across, along + 0.0000001));`;
}

// Since 25 December it is in the library as a Hold Together on "shape" (fronts.js): this is its engine, hidden.
export const holdShapeNode = {
  hidden: true,
  restarts: () => true,
  group: 'Points', title: 'Hold Shape', also: ['Rigid body', 'RBD', 'Shape matching', 'Box', 'Boxes', 'Crates', 'Blocks', 'Bricks', 'Letters that fall', 'Polygons', 'Pieces', 'Soft body', 'Jelly', 'Dynamics', '2D dynamics', 'Physics', 'Box2D'],
  help: 'Keeps the points of a piece in the shape they were born in, between Points Begin and Points End, so a box, a brick or a letter made of points falls, tumbles and lies on others as one thing. Put it last in the block, behind the Point Forces and the Point Relax that keeps the pieces apart. ' +
    'The points of one piece follow each other and carry the same number "piece" (or "id"), counted up: the recipe Falling Boxes makes such points with a Point Code. ' +
    '"stiff" at 1 is a rigid body, lower is jelly. Every point gets the turn of its piece, so a Render Points with "shape" on "square" draws it as one block.',
  uses: ['boxes and bricks that fall and pile up', 'letters that tumble down and lie on each other', 'a wobbling block of jelly'],
  in: [{ name: 'points', type: 'points', help: 'the points of the pieces, after everything that pulls at them and keeps them apart' }],
  types: { out: 'points' }, mask: false,
  params: {
    stiff: { v: 1, min: 0, max: 1, help: 'how fully a piece goes back to its shape in a step: 1 is a rigid body, 0.2 a jelly' },
    most: { v: '64', choice: ['16', '64', '256', '1024'], help: 'how many points the largest piece has; more costs more. Behind that many a piece is cut off' },
  },
  reads: () => ['home', 'held', 'piece', 'id'],
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => { const size = sizeOf(c); return [{ to: 'b', size, body: goes }, { to: 'r', size, body: rests }, { to: '', size, body: fits }]; },
  },
  out: { out: (c) => {
    const g = c.grid;
    c.read(g); c.read(g + '_r'); c.read(g + '_b');
    return `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
  let me: vec4f = ${at(g + '_b', 'i32(i)')};
  if (me.w <= 0.0 || dt <= 0.0) { return q; }
  // The first row of its piece: the rows before it with a lower number are found by halving.
  let mine: f32 = ${pieceAt(c, 'i')};
  var lo: i32 = max(i32(i) - ${+c.choice('most')} + 1, 0);
  var hi: i32 = i32(i);
  for (var s: i32 = 0; s < 12; s++) {
    if (lo >= hi) { break; }
    let m: i32 = (lo + hi) / 2;
    if (${pieceAt(c, 'm')} < mine) { lo = m + 1; } else { hi = m; }
  }
  let rest: vec4f = ${at(g + '_r', 'lo')};
  let now: vec4f = ${at(g, 'lo')};
  let h: vec3f = q.home - rest.xyz;
  let cs: f32 = cos(now.w);
  let sn: f32 = sin(now.w);
  let goal: vec3f = now.xyz + vec3f(cs * h.x - sn * h.y, sn * h.x + cs * h.y, h.z);
  let to: vec3f = mix(me.xyz, goal, clamp(${c.u('stiff')}, 0.0, 1.0));
  // The speed that brings it there; the Points End takes its drag off and moves it along, so it lands on "to".
  q.vel = (to - q.pos) / dt * U.cell * exp(${c.ofEnd('drag')} * dt);
  q.turn = now.w;
  return q;`;
  } },
};
