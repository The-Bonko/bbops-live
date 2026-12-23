// bbops live — Hold Together with "as" on sheet: a grid of points that holds together as cloth.
//
// Every point has moved by itself in the Points block (weight, wind, a hand). This works out where the cloth lets it go: one
// step of the block is cut into 10, 20 or 40 small ones, and in each of those every point goes on with the speed it had and
// moves to the mean of where its twelve neighbours want it (two each way, and the four across). That is position based
// dynamics with the velocity in the places themselves (Verlet), so one small step is one pass: a cell reads where its
// neighbours are and where they were, and writes only itself. No order of points comes into it, so it is the same each time.
//
//   ''  where every point is, b where it was a small step before (and the other way round in the next one);
//       w: 1 free, 0 it goes its own way (a pin, a point in a hand), -1 no point
//   r   where it is in the sheet at rest; w: 1 for a pin that holds
//   g   one cell: which point is in the hand of a Point Grab, plus 1 (the first of them)
//   h, i  for "self": which point is in a cell of space, hashed into a sheet. When two are there, h has the first and i the last
//   l, m  for "pieces": which loose piece of the skin a point of the front is of: the lowest number of a point in that piece.
//         Every point starts as its own number, takes the lowest of its eight neighbours, and then the one that point has
//         (so the lowest number runs through a letter in a few passes, however long its way is)
//   n0 … n3  for "pieces": the neighbour grid (near.js) of all points
//   o   for "pieces": the four nearest points of another piece, per point (their numbers plus 1). The small steps read this
//       list and not the grid: most points have nobody near, and that is then one look
//   d   for "pieces": one cell with how far two points of the skin are apart at rest (the first two of a Shape to Sheet are no part of it)
//
// A sum of neighbours hands a pull on only one point per small step, so a large cloth would sag like rubber. Against that no
// point gets further from a pin, or from the hand that holds it, than the cloth between them is long. A hand that pulls further
// than that stretches the cloth by as much as "breaks" says, and there the pin lets go.

import { nearGrid, sideFor } from './near.js';

export const ACROSS = 1024;
const LABELS = 4; // pairs of passes that hand on the number of a piece
const HASH = 512;
export const SHEET = { as: ['sheet'] };
const two = (c) => c.choice('sides') === 'two';
const selfOf = (c) => !two(c) && c.choice('self') === 'on';
// "auto" collides on Desktop and in a Render, and not on Web: there it costs more than a phone has (S24: 20 ms a picture).
const touchOf = (c) => two(c) && (c.choice('pieces') === 'collide' || (c.choice('pieces') === 'auto' && c.level !== 'low'));
// "meet" on "in the picture": pieces keep out of each other as seen from the front, and how deep they lie does not count.
const flatOf = (c) => touchOf(c) && c.choice('meet') === 'in the picture';
const seen = (c, v) => (flatOf(c) ? `(${v}) * vec3f(1.0, 1.0, 0.0)` : v);
const areaOf = (c) => two(c) && c.choice('push') === 'by area';
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const wideOf = (c) => `max(i32(${c.u('wide')} + 0.5), 1)`;
const roundsOf = (c) => +c.choice('rounds');
const pinned = (c) => c.choice('pins') !== 'none';
const held = (c) => c.given('held');

const row = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  let many: i32 = i32(${c.many('points')});
  let wide: i32 = ${wideOf(c)};
  if (i >= many) { return vec4f(0.0, 0.0, 0.0, -1.0); }
`;
// The corners that hold: a small patch goes with each, or all of the weight would hang on one point.
const CORNERS = { corners: 4, 'top corners': 2 };
const cornerOf = (k) => `vec2i(${k % 2 ? 'wide - 1' : '0'}, ${k > 1 ? 'tall - 1' : '0'})`;
// Kernel text: is point (x, y) of the sheet a pin by its place? q: the point.
const pinText = (c) => {
  const pins = c.choice('pins');
  if (CORNERS[pins]) return Array.from({ length: CORNERS[pins] }, (_, k) => `length(vec2f(vec2i(x, y) - ${cornerOf(k)})) < 1.6`).join(' || ');
  if (pins === 'mask') return c.wired('mask') ? `${c.in('mask', 'q.home.xy')}.x > 0.5` : 'false';
  return { top: 'y == 0', left: 'x == 0' }[pins] || 'false';
};

export function sheetSteps(c) {
  const size = sizeOf(c), self = selfOf(c), list = [
    { to: 'r', size, body: rests }, { to: '', size, body: (k) => begins(k, false) }, { to: 'b', size, body: (k) => begins(k, true) },
    ...(self ? [false, true].map((last) => ({ to: last ? 'i' : 'h', size: [HASH, HASH], count: 'points', blend: () => 'nearest', splat: (k) => placed(k, last), frag: () => '  return col;' })) : []),
  ];
  let layers = [], first = 0;
  if (areaOf(c) && !touchOf(c)) list.push({ to: 'd', size: [1, 1], body: apart });
  if (touchOf(c)) {
    const from = list.length;
    list.push({ to: 'd', size: [1, 1], body: apart }, { to: 'l', size, body: (k) => pieceOf(k, '') }, { to: 'm', size, body: (k) => pieceOf(k, '_l') }, { to: 'l', size, body: (k) => pieceOf(k, '_m') });
    for (let k = 1; k < LABELS; k++) list.push({ again: from + 2 }, { again: from + 3 });
    first = list.length; layers = [...near.steps(c), { to: 'o', size, body: others }]; list.push(...layers);
  }
  if (held(c)) list.push({ to: 'g', size: [1, 1], count: 'points', blend: () => 'nearest', splat: inHand, frag: () => '  return col;' });
  const n = list.length;
  list.push({ to: 'b', size, body: (k) => moves(k, '', '_b') }, { to: '', size, body: (k) => moves(k, '_b', '') });
  for (let k = 1; k < roundsOf(c) / 2; k++) {
    if (self && k % 3 === 0) list.push({ again: 3 }, { again: 4 });
    if (layers.length && k % 5 === 0) list.push(...layers.map((_, n) => ({ again: first + n })));
    list.push({ again: n }, { again: n + 1 });
  }
  if (c.asked('hangs') && pinned(c)) list.push({ to: 'k', size: [1, 1], body: hanging });
  return list;
}

function rests(c) {
  const breaks = c.has('breaks');
  return `${row(c)}  let q: Point = ${c.pts('points')}(u32(i));
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let x: i32 = i % wide;
  let y: i32 = i / wide;
  let tall: i32 = (many + wide - 1) / wide;
  var pin: f32 = 0.0;
  if (${pinText(c)}) { pin = 1.0; }
${breaks ? `  let loose: f32 = q.${c.slot('loose')} * min(q.age * 1000.0, 1.0); // (new: what stands there is of the point it was made from)
  pin = pin * (1.0 - step(0.5, loose));
` : ''}  return vec4f(q.home, pin);`;
}
function begins(c, before) {
  const g = c.grid;
  c.read(g + '_r');
  return `${row(c)}  let rest: vec4f = ${at(g + '_r', 'i')};
  if (rest.w < -0.5) { return rest; }
  let q: Point = ${c.pts('points')}(u32(i));
  let own: f32 = select(1.0, 0.0, rest.w > 0.5${held(c) ? ` || q.${held(c)} > 0.5` : ''});
${before ? `  let dt: f32 = max(${c.dt}, 0.000001);
  var v: vec3f = q.vel / U.cell * exp(-${c.ofEnd('drag')} * dt);
  if (rest.w > 0.5) { v = (${c.wired('shape') ? `${c.pts('shape')}(u32(i)).pos` : 'rest.xyz'} - q.pos) / dt; }
  return vec4f(q.pos - v * (dt / ${roundsOf(c)}.0), own);` : '  return vec4f(q.pos, own);'}`;
}

// Where point j goes when nothing holds it. No faster than five times the height of the canvas in a second.
const goesOn = (c, now, was) => c.fn('on' + now, 'vec4f', () => { c.read(c.grid + now); c.read(c.grid + was); return `  let a: vec4f = ${at(c.grid + now, 'j')};
  if (a.w < -0.5) { return a; }
  let v: vec3f = a.xyz - ${at(c.grid + was, 'j')}.xyz;
  let most: f32 = ${c.dt} / ${roundsOf(c)}.0 * 5.0 * U.grid.y;
  let l: f32 = length(v);
  return vec4f(a.xyz + v * select(1.0, most / max(l, 0.000001), l > most && a.w > 0.5), a.w);`; }, ', j: i32');
const linkOf = (c) => `max(length(${at(c.grid + '_r', '1')}.xyz - ${at(c.grid + '_r', '0')}.xyz), 0.001)`;
const hashOf = (c) => c.fn('cell', 'vec2i', () => `  let k: u32 = pcg(u32(v.x + 32768) ^ pcg(u32(v.y + 32768) ^ pcg(u32(v.z + 32768)))) % ${HASH * HASH}u;
  return vec2i(i32(k % ${HASH}u), i32(k / ${HASH}u));`, ', v: vec3i');

// For "pieces": the points near a place, no further than a link and a bit. Two skins that are stretched a little do not slip
// through each other's points then.
const REACH = 1.25;
const reachOf = (c) => { c.read(c.grid + '_d'); return `(${c.grid}_dRaw(vec2i(0)).x * ${REACH})`; };
const near = nearGrid({ key: 'n', count: 'points', side: (c) => sideFor(c.room('points')), size: reachOf, place: (c, i) => { c.read(c.grid); return flatOf(c) ? `(${at(c.grid, i)} * vec4f(1.0, 1.0, 0.0, 1.0))` : at(c.grid, i); }, flat: flatOf });
// How far two points beside each other are apart at rest: the mean of 4096 pairs all over the front.
function apart(c) {
  const g = c.grid;
  c.read(g + '_r');
  return `  let many: i32 = i32(${c.many('points')});
  let wide: i32 = ${wideOf(c)};
  let side2: i32 = many / wide / 2 * wide;
  var sum: f32 = 0.0;
  var pairs: f32 = 0.0;
  for (var k: i32 = 0; k < 4096; k++) {
    let i: i32 = i32(f32(k) * f32(side2) / 4096.0);
    if (i + 1 >= side2 || (i + 1) % wide == 0) { continue; }
    let a: vec4f = ${at(g + '_r', 'i')};
    let b: vec4f = ${at(g + '_r', 'i + 1')};
    if (a.w > -0.5 && b.w > -0.5) { sum = sum + length(b.xyz - a.xyz); pairs = pairs + 1.0; }
  }
  return vec4f(max(sum / max(pairs, 1.0), 0.001));`;
}
// The four nearest points of another piece of the skin, for every point: looked up in the neighbour grid once in a few small steps.
function others(c) {
  const g = c.grid;
  c.read(g); c.read(g + '_l'); c.read(g + '_r');
  return `${row(c)}  let here: vec4f = ${at(g, 'i')};
  if (here.w < -0.5) { return vec4f(0.0); }
  let side2: i32 = many / wide / 2 * wide;
  let mine: f32 = ${at(g + '_l', 'i % side2')}.x;
  // Points that lie close together at rest are of one piece, whatever their numbers say: on a large letter the
  // numbers are not the same everywhere yet, and a letter that pushes at itself crumples.
  let rest: vec3f = ${at(g + '_r', 'i % side2')}.xyz;
  let own: f32 = ${reachOf(c)} * 3.0;
  var who: vec4f = vec4f(0.0);
  var far: vec4f = vec4f(1000000000.0);
${near.each(c, seen(c, 'here.xyz'), (j) => `      if (${at(g + '_l', `${j} % side2`)}.x == mine) { continue; }
      if (length(${at(g + '_r', `${j} % side2`)}.xyz - rest) < own) { continue; }
      let b: vec4f = ${at(g, j)};
      if (b.w < -0.5) { continue; }
      var l: f32 = length(${seen(c, 'here.xyz - b.xyz')});
      var n: f32 = f32(${j}) + 1.0;
      // (into the list of four, the nearest first)
      for (var t: i32 = 0; t < 4; t++) {
        if (l < far[t]) { let l2: f32 = far[t]; let n2: f32 = who[t]; far[t] = l; who[t] = n; l = l2; n = n2; }
      }`)}  return who;`;
}
// Which piece every point of the front is of. from: the grid of the pass before, or none for the first one.
function pieceOf(c, from) {
  const g = c.grid;
  c.read(g + '_r'); if (from) c.read(g + from);
  const there = `${row(c)}  let side2: i32 = many / wide / 2 * wide;
  if (i >= side2 || ${at(g + '_r', 'i')}.w < -0.5) { return vec4f(-1.0, 0.0, 0.0, 1.0); }
`;
  if (!from) return `${there}  return vec4f(f32(i), 0.0, 0.0, 1.0);`;
  return `${there}  var best: f32 = ${at(g + from, 'i')}.x;
  let x: i32 = i % wide;
  for (var k: i32 = 0; k < 9; k++) {
    let dx: i32 = k % 3 - 1;
    let j: i32 = i + dx + (k / 3 - 1) * wide;
    if (x + dx < 0 || x + dx >= wide || j < 0 || j >= side2) { continue; }
    let n: f32 = ${at(g + from, 'j')}.x;
    if (n > -0.5) { best = min(best, n); }
  }
  let on: f32 = ${at(g + from, 'i32(best + 0.5)')}.x;
  if (on > -0.5) { best = min(best, on); }
  return vec4f(best, 0.0, 0.0, 1.0);`;
}

// The first point that is held writes its number.
function inHand(c) {
  c.read(c.grid + '_r');
  return `  var s: Splat;
  s.col = vec4f(f32(i) + 1.0, 0.0, 0.0, 1.0);
  s.fw = 1.0;
  let q: Point = ${c.pts('points')}(i);
  s.pos = vec4f(corner * 0.5 + 0.5, select(0.0, 1.0, q.${held(c)} > 0.5 && ${at(c.grid + '_r', 'i32(i)')}.w > -0.5 && ${at(c.grid + '_r', 'i32(i)')}.w < 0.5), (f32(i) + 0.5) / f32(${c.many('points')}));
  return s;`;
}
// How far a pull may stretch the cloth before its pins let go.
const pullOf = (c) => (pinned(c) && c.has('breaks') ? `select(0.03, ${c.u('breaks')} * 1.05, ${c.u('breaks')} > 0.0)` : '0.03');

// Every point writes its number in the cell of space where it is.
function placed(c, last) {
  const g = c.grid;
  c.read(g); c.read(g + '_r');
  return `  var s: Splat;
  s.col = vec4f(f32(i) + 1.0, 0.0, 0.0, 1.0);
  s.fw = 1.0;
  let here: vec4f = ${at(g, 'i32(i)')};
  let spot: vec2i = ${hashOf(c)}(vec2f(0.0), vec3i(floor(here.xyz / ${linkOf(c)})));
  let part: f32 = (f32(i) + 0.5) / f32(${c.many('points')});
  s.pos = vec4f((vec2f(spot) + 0.5 + corner * 0.4999) / ${HASH}.0, select(0.0, 1.0, here.w > -0.5), ${last ? '1.0 - part' : 'part'});
  return s;`;
}

// One small step. now, was: the grids with where it is and where it was; the new place goes into "was".
function moves(c, now, was) {
  const g = c.grid, on = goesOn(c, now, was), sdf = c.wired('volume') ? c.vol('volume') : null, self = selfOf(c), pins = c.choice('pins'), both = two(c), me0 = both ? 'who' : 'i';
  c.read(g + '_r'); c.read(g + now); c.read(g + was);
  // What the point dx, dy further on in the sheet asks of this one, and how much that counts.
  const link = c.fn('link' + now, 'vec4f', () => { c.read(g + '_r'); return `  let j: i32 = i + dx + dy * wide;
  let x: i32 = i % wide + dx;
  if (x < 0 || x >= wide || j < 0 || j >= many) { return vec4f(0.0); }
  let b: vec4f = ${on}(vec2f(0.0), j);
  if (b.w < -0.5) { return vec4f(0.0); }
  let far: f32 = length(${at(g + '_r', 'j')}.xyz - ${at(g + '_r', 'i')}.xyz);
  let v: vec3f = me - b.xyz;
  let l: f32 = max(length(v), 0.000001);
  return vec4f(v / l * ((far - l) * hard * select(0.5, 1.0, b.w < 0.5)), hard);`; }, ', i: i32, wide: i32, many: i32, dx: i32, dy: i32, me: vec3f, hard: f32');
  const linksOf = (from) => [[1, 0, 'firm'], [0, 1, 'firm'], [1, 1, 'firm * 0.35'], [1, -1, 'firm * 0.35'], [2, 0, 'fold'], [0, 2, 'fold']]
    .flatMap(([x, y, hard]) => [1, -1].map((s) => `  sum = sum + ${link}(vec2f(0.0), ${from}, wide, many, ${x * s}, ${y * s}, me, ${hard});\n`)).join('');
  const sum = linksOf(me0);
  // "brace": the same pull from further on, six and twelve points away, where the sheet between them is there and it is one piece (so not across
  // the gap between two letters) and it is the same side of a skin. Folds as large as a piece then cost as much as small ones.
  const braced = c.choice('brace') === 'on';
  const pieces = braced && touchOf(c);
  const far2 = braced && c.fn('brace' + now, 'vec4f', () => { c.read(g + '_r'); if (pieces) c.read(g + '_l'); return `  let x: i32 = i % wide + dx;
  let j: i32 = i + dx + dy * wide;
  let mid: i32 = i + dx / 2 + dy / 2 * wide;
  if (x < 0 || x >= wide || j < 0 || j >= many || (j < side1) != (i < side1) || ${at(g + '_r', 'mid')}.w < -0.5) { return vec4f(0.0); }
${pieces ? `  if (${at(g + '_l', 'i % side1')}.x != ${at(g + '_l', 'j % side1')}.x) { return vec4f(0.0); } // another piece
` : `  if (${at(g + '_r', 'i + dx / 4 + dy / 4 * wide')}.w < -0.5 || ${at(g + '_r', 'j - dx / 4 - dy / 4 * wide')}.w < -0.5) { return vec4f(0.0); }
`}  let b: vec4f = ${on}(vec2f(0.0), j);
  if (b.w < -0.5) { return vec4f(0.0); }
  let far: f32 = length(${at(g + '_r', 'j')}.xyz - ${at(g + '_r', 'i')}.xyz);
  let v: vec3f = me - b.xyz;
  let l: f32 = max(length(v), 0.000001);
  return vec4f(v / l * ((far - l) * hard * select(0.5, 1.0, b.w < 0.5)), hard);`; }, ', i: i32, wide: i32, many: i32, side1: i32, dx: i32, dy: i32, me: vec3f, hard: f32');
  const bracesOf = (from) => !braced ? '' : [[6, 0], [0, 6], [4, 4], [4, -4], [12, 0], [0, 12]]
    .flatMap(([x, y]) => [1, -1].map((k) => `  sum = sum + ${far2}(vec2f(0.0), ${from}, wide, many, ${both ? 'many / wide / 2 * wide' : 'many'}, ${x * k}, ${y * k}, me, firm * s);\n`)).join('');
  // Which way the skin faces there; a neighbour that is not there does not count.
  // ("by area": as long as the piece of skin around the point is large now, against what it was at rest. Over a closed
  // skin that adds up to nothing, so a balloon that nothing holds stays where it is. "each point" pushes every point as
  // hard as the next, and a skin with folds, where points lie close, then pushes itself along.)
  const byArea = areaOf(c);
  // (by area: every square of skin between four points pushes along its own face, as hard as it is large, and hands a
  // quarter of that to each of its corners. The squares of a closed skin add up to nothing, to the last bit, so a balloon
  // that nothing holds does not push itself along. It is in parts of a square of the sheet at rest: the same number for
  // every point (the mean link, squared), or the sum would no longer be nothing where the points lie closer, at an edge.)
  const faces = both && (byArea ? c.fn('pushed' + now, 'vec3f', () => { c.read(g + now); c.read(g + '_d'); return `  let side1: i32 = many / wide / 2 * wide;
  var sum: vec3f = vec3f(0.0);
  let size: f32 = ${g}_dRaw(vec2i(0)).x;
  for (var k: i32 = 0; k < 4; k++) {
    let x: i32 = i % wide + k % 2 - 1;
    let j: i32 = i + k % 2 - 1 + (k / 2 - 1) * wide;
    if (x < 0 || x + 1 >= wide || j < 0 || j + wide + 1 >= many || (j < side1) != (i < side1) || (j + wide + 1 < side1) != (i < side1)) { continue; }
    let a: vec4f = ${at(g + now, 'j')};
    let b: vec4f = ${at(g + now, 'j + 1')};
    let d: vec4f = ${at(g + now, 'j + wide')};
    let e: vec4f = ${at(g + now, 'j + wide + 1')};
    if (min(min(a.w, b.w), min(d.w, e.w)) < -0.5) { continue; }
    sum = sum + cross(e.xyz - a.xyz, d.xyz - b.xyz) * 0.125;
  }
  return sum / (size * size);`; }, ', i: i32, wide: i32, many: i32')
    : c.fn('facing' + now, 'vec3f', () => { c.read(g + now); return `  let me: vec4f = ${at(g + now, 'i')};
${[['r', 'i + 1'], ['l', 'i - 1'], ['d', 'i + wide'], ['u', 'i - wide']].map(([k, j]) => `  var ${k}: vec4f = ${at(g + now, j)};
  if (${k}.w < -0.5) { ${k} = me; }
`).join('')}  let n: vec3f = cross(r.xyz - l.xyz, d.xyz - u.xyz);
  return n / max(length(n), 0.0000001);`; }, ', i: i32, wide: i32'));
  const facing = (i) => `${faces}(vec2f(0.0), ${i}, wide${byArea ? ', many' : ''})`;
  // No further from this pin than the cloth between them is long.
  const tie = (j, slack = '1.005 + 2.0 * give', from = '0.5') => `  { let j: i32 = ${j};
    let r: vec4f = ${at(g + '_r', 'j')};
    if (r.w > ${from}) {
      let to: vec3f = ${on}(vec2f(0.0), j).xyz;
      let far: f32 = length(r.xyz - rest.xyz) * (${slack});
      let v: vec3f = me - to;
      let l: f32 = length(v);
      if (l > far) { me = to + v * (far / l); }
    } }
`;
  const ties = CORNERS[pins] ? Array.from({ length: CORNERS[pins] }, (_, k) => tie(`${k > 1 ? '(tall - 1) * wide' : '0'}${k % 2 ? ' + wide - 1' : ''}`)).join('') : pins === 'top' ? tie('i % wide') : pins === 'left' ? tie('i - i % wide') : '';
  if (held(c)) c.read(g + '_g');
  const far = CORNERS[pins] ? ties.replaceAll('1.005 + 2.0 * give', 'much') : { top: tie('i % wide', 'much') + tie('0', 'much') + tie('wide - 1', 'much'), left: tie('i - i % wide', 'much') + tie('0', 'much') + tie('(tall - 1) * wide', 'much') }[pins] || '';
  return `${row(c)}${both ? `  // Front and back in the same place at rest: a seam. Both work out the front one, with what pulls at either, and so stay one.
  let side2: i32 = many / wide / 2 * wide;
  let front: i32 = i % side2;
  let sewn: bool = ${at(g + '_r', 'front')}.w > -0.5 && length(${at(g + '_r', 'front')}.xyz - ${at(g + '_r', 'front + side2')}.xyz) < 0.0001;
  var who: i32 = i;
  if (sewn) { who = front; }
` : ''}  let here: vec4f = ${at(g + now, me0)};
  if (here.w < -0.5) { return here; }
  var me: vec3f = ${on}(vec2f(0.0), ${me0}).xyz;
  let rest: vec4f = ${at(g + '_r', me0)};
  let tall: i32 = (many + wide - 1) / wide;
  let give: f32 = clamp(${c.u('stretch')}, 0.0, 1.0);
${held(c) && far ? `  if (here.w < 0.5 && rest.w < 0.5) { // in a hand: as far as the pins let it
    let much: f32 = 1.0 + 2.0 * give + ${pullOf(c)};
${far}  }
` : ''}  if (here.w < 0.5) { return vec4f(me, 0.0); }
  let firm: f32 = pow(0.002, give);
  let s: f32 = clamp(${c.u('stiff')}, 0.0, 1.0);
  let fold: f32 = mix(0.004, 0.6, s * s) * firm;
  var sum: vec4f = vec4f(0.0);
${both ? `  var blow: vec3f = ${facing('who')} * select(1.0, -1.0, who >= side2);
  if (sewn) { blow = blow - ${facing('front + side2')}; }
  let small: f32 = ${c.dt} / ${roundsOf(c)}.0;
${byArea ? '' : `  me = me + blow / max(length(blow), 1.0) * (${c.u('pressure')} * 6000.0 / U.cell * small * small);
`}` : ''}${sum}${bracesOf(me0)}${both ? `  if (sewn) {
${linksOf('front + side2')}${bracesOf('front + side2')}  }
` : ''}${braced ? `  // (Every point shares by the same number, that of a point with all its ties: a pull between two points then moves both
  // as much, and a piece does not push itself along where its edge has fewer ties than its middle.)
  me = me + sum.xyz / max(firm * 5.4 + fold * 4.0 + firm * s * 12.0, 1.0) * 1.5;` : '  me = me + sum.xyz / max(sum.w, 1.0) * 1.5;'}${byArea ? `
  // (by area the push comes after the links: they then see every point where it was, and take nothing off the push of a
  // point with many ties that they leave to one with few. So the pushes still add up to nothing, and to no turn.)
  me = me + blow / max(length(blow) * 0.25, 1.0) * (${c.u('pressure')} * 6000.0 / U.cell * small * small);` : ''}
${ties}${held(c) && !both ? `  let hand: i32 = i32(${g}_gRaw(vec2i(0)).x + 0.5) - 1;
  if (hand >= 0) {
${tie('hand', '1.005 + 2.0 * give', '-0.5')}  }
` : ''}${self ? `  // Of the points around it in space, those of another part of the sheet: not closer than a link.
  let size: f32 = ${linkOf(c)};
  let base: vec3i = vec3i(floor(me / size));
  var away: vec3f = vec3f(0.0);
  var met: f32 = 0.0;
  for (var k: i32 = 0; k < 54; k++) {
    let o: vec3i = vec3i((k / 2) % 3 - 1, (k / 6) % 3 - 1, k / 18 - 1);
    let spot: vec2i = ${hashOf(c)}(vec2f(0.0), base + o);
    var who: f32 = 0.0;
    if (k % 2 == 0) { who = ${(c.read(g + '_h'), g)}_hRaw(spot).x; } else { who = ${(c.read(g + '_i'), g)}_iRaw(spot).x; }
    let j: i32 = i32(who + 0.5) - 1;
    if (j < 0 || j == i || j >= many) { continue; }
    let b: vec4f = ${on}(vec2f(0.0), j);
    let v: vec3f = me - b.xyz;
    let l: f32 = length(v);
    if (b.w < -0.5 || l > 0.9 * size || l < 0.00001 || length(${at(g + '_r', 'j')}.xyz - rest.xyz) < 1.9 * size) { continue; }
    away = away + v / l * ((0.9 * size - l) * select(0.5, 1.0, b.w < 0.5));
    met = met + 1.0;
  }
  me = me + away / max(met, 1.0);
` : ''}${touchOf(c) ? `  // The points of another piece of the skin that were near it: not closer than a link and a bit.
  let reach: f32 = ${reachOf(c)};
  let others: vec4f = ${(c.read(g + '_o'), at(g + '_o', 'who'))};
  var away: vec3f = vec3f(0.0);
  var met: f32 = 0.0;
  for (var t: i32 = 0; t < 4; t++) {
    let j: i32 = i32(others[t] + 0.5) - 1;
    if (j < 0) { break; }
    let b: vec4f = ${on}(vec2f(0.0), j);
    let v: vec3f = ${seen(c, 'me - b.xyz')};
    let l: f32 = length(v);
    if (b.w < -0.5 || l > reach || l < 0.00001) { continue; }
    away = away + v / l * ((reach - l) * select(0.5, 1.0, b.w < 0.5));
    met = met + 1.0;
  }
  me = me + away / max(met, 1.0);
` : ''}${sdf ? `  let gap: f32 = ${sdf}(me).x - ${c.u('margin')};
  if (gap < 0.0) {
    let e: vec2f = vec2f(0.5, -0.5);
    let g3: vec3f = vec3f(e.x, e.y, e.y) * ${sdf}(me + vec3f(e.x, e.y, e.y)).x + vec3f(e.y, e.y, e.x) * ${sdf}(me + vec3f(e.y, e.y, e.x)).x
      + vec3f(e.y, e.x, e.y) * ${sdf}(me + vec3f(e.y, e.x, e.y)).x + vec3f(e.x, e.x, e.x) * ${sdf}(me + vec3f(e.x, e.x, e.x)).x;
    let n: vec3f = g3 / max(length(g3), 0.000001);
    me = me - n * gap;
    let slip: vec3f = me - here.xyz;
    me = me - (slip - n * dot(slip, n)) * clamp(${c.u('grip')}, 0.0, 1.0);
  }
` : ''}  return vec4f(me, 1.0);`;
}

// Which part of the pins still holds. A hand counts as well: what you hold has not fallen yet.
function hanging(c) {
  const g = c.grid, pins = c.choice('pins');
  c.read(g + '_r'); if (held(c)) c.read(g + '_g');
  const row = CORNERS[pins] ? `(k % 2) * (wide - 1) + (k / 2) * (tall - 1) * wide` : pins === 'left' ? 'k * wide' : 'k';
  return `  let many: i32 = i32(${c.many('points')});
  let wide: i32 = ${wideOf(c)};
  let tall: i32 = (many + wide - 1) / wide;
  let all: i32 = min(${CORNERS[pins] || { left: 'tall', top: 'wide' }[pins] || 'many'}, 4096);
  var sum: f32 = 0.0;
  var there: f32 = 0.0;
  for (var k: i32 = 0; k < 4096; k++) {
    if (k >= all) { break; }
    let r: f32 = ${at(g + '_r', row)}.w;
    there = there + select(0.0, 1.0, r > -0.5);
    sum = sum + select(0.0, 1.0, r > 0.5);
  }
  let part: f32 = select(sum / ${pins === 'mask' ? 'max(there, 1.0)' : 'f32(max(all, 1))'}, 1.0, there < 0.5);
  return vec4f(${held(c) ? `max(part, select(0.0, 0.5, ${g}_gRaw(vec2i(0)).x > 0.5))` : 'part'});`;
}

export function sheetOut(c) {
  const g = c.grid, pins = c.choice('pins'), breaks = pinned(c) && c.has('breaks');
  c.read(g); c.read(g + '_b'); if (breaks) c.read(g + '_r');
  if (breaks && held(c)) c.read(g + '_g');
  // How far the cloth next to a pin is stretched. All points of a corner look at the same two places, so they let go together.
  const pull = c.fn('pulled', 'f32', () => { c.read(g); c.read(g + '_r'); return `  if (a < 0 || b < 0 || a >= many || b >= many) { return 0.0; }
  let far: f32 = length(${at(g + '_r', 'a')}.xyz - ${at(g + '_r', 'b')}.xyz);
  return length(${at(g, 'a')}.xyz - ${at(g, 'b')}.xyz) / max(far, 0.000001) - 1.0;`; }, ', a: i32, b: i32, many: i32');
  const pulls = !breaks ? '' : CORNERS[pins] ? Array.from({ length: CORNERS[pins] }, (_, k) => `  if (length(vec2f(vec2i(x, y) - ${cornerOf(k)})) < 1.6) { let from0: vec2i = ${cornerOf(k)}; let to2: vec2i = from0 + vec2i(${k % 2 ? -3 : 3}, ${k > 1 ? -3 : 3}); strain = ${pull}(vec2f(0.0), from0.y * wide + from0.x, to2.y * wide + to2.x, many); }\n`).join('')
    : pins === 'left' ? `  strain = ${pull}(vec2f(0.0), j, j + 3, many);\n` : `  strain = ${pull}(vec2f(0.0), j, j + 3 * wide, many);\n`;
  return `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
  let j: i32 = i32(i);
  let to: vec4f = ${at(g, 'j')};
  if (to.w < -0.5 || dt <= 0.0) { return q; }
  let many: i32 = i32(${c.many('points')});
  let wide: i32 = ${wideOf(c)};
  let tall: i32 = (many + wide - 1) / wide;
  let x: i32 = j % wide;
  let y: i32 = j / wide;
  var v: vec3f = (to.xyz - ${at(g + '_b', 'j')}.xyz) * (${roundsOf(c)}.0 / dt);
  let l: f32 = length(v);
  if (l > 5.0 * U.grid.y) { v = v * (5.0 * U.grid.y / l); }
  var right: i32 = j;
  var left: i32 = j;
  var down: i32 = j;
  var up: i32 = j;
  if (x + 1 < wide && j + 1 < many) { right = j + 1; }
  if (x > 0) { left = j - 1; }
  if (j + wide < many) { down = j + wide; }
  if (y > 0) { up = j - wide; }
  let ax: vec4f = ${at(g, 'right')};
  let bx: vec4f = ${at(g, 'left')};
  let ay: vec4f = ${at(g, 'down')};
  let by: vec4f = ${at(g, 'up')};
  ${two(c) ? 'var' : 'let'} n: vec3f = cross(ax.xyz - bx.xyz, ay.xyz - by.xyz);
${two(c) ? '  if (min(min(ax.w, bx.w), min(ay.w, by.w)) < -0.5) { n = vec3f(0.0); }\n  if (j >= many / wide / 2 * wide) { n = n * -1.0; }\n' : ''}  if (length(n) > 0.0000001) { q.nrm = n / length(n); }
${breaks ? `  if (q.age <= 0.0) { q.${c.slot('loose')} = 0.0; } // (new: what stands there is of the point it was made from)
  if (${at(g + '_r', 'j')}.w > 0.5) {
    var strain: f32 = 0.0;
  ${pulls}    strain = strain * 0.3; // (so close to it the weight of all of the cloth hangs on a few links)
${held(c) ? `    let hand: i32 = i32(${g}_gRaw(vec2i(0)).x + 0.5) - 1;
    ${CORNERS[pins] ? 'var pin: i32 = 0;\n    if (x > wide / 2) { pin = wide - 1; }\n    if (y > tall / 2) { pin = pin + (tall - 1) * wide; }' : 'let pin: i32 = j;'}
    if (hand >= 0) { strain = max(strain, ${pull}(vec2f(0.0), pin, hand, many) - 2.0 * clamp(${c.u('stretch')}, 0.0, 1.0)); }
` : ''}  if (${c.u('breaks')} > 0.0 && strain > ${c.u('breaks')}) { q.${c.slot('loose')} = 1.0; }
  }
` : ''}  // The Points End takes its drag off this speed and moves the point along it: it then lands on "to".
  q.pos = to.xyz - v * dt;
  q.vel = v * U.cell * exp(${c.ofEnd('drag')} * dt);
  return q;`;
}
export const sheetHangs = (c) => { if (!pinned(c)) return '  return vec4f(1.0);'; c.read(c.grid + '_k'); return `  return vec4f(${c.grid}_kRaw(vec2i(0)).x);`; };
