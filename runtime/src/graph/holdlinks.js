// bbops live — Hold Together on "links": pairs of points that keep their length, as rods, ropes or springs.
//
// The pairs come from a Links node: every link is a point with "from" (a), "to" (b) and "length" (c). Every point first
// finds its own links (at most eight, the lowest numbers first) and writes them down; then in a number of rounds every
// point moves for each of its links towards the length the link wants, and takes the mean of those moves (Jacobi). Each
// point only writes its own place, in a fixed order, so it is the same on WebGPU and WebGL2.
//
// A large point is heavy and a small one light: of the move a link asks for, each takes the part the other weighs. A
// point that a Point Grab holds, or that is pinned, does not move at all. The speed that is left is how far the point
// really went (position based dynamics), so it lands where it is put.
//
//   b    where every point would go by itself; w: how light it is (0 pinned, -1 no point)
//   j0   the first four of its links, as their number + 1 (0: none); one pass writes j0 and j1
//   j1   the next four
//   c    a round's result, and '' the one after it: the last round ends in ''

const ACROSS = 1024, SLOTS = 8;
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
export const LINKS = { as: ['links'] };

const rowOf = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(0.0, 0.0, 0.0, -1.0); }
`;

function goes(c) {
  const held = c.named('held'), anchor = c.choice('anchor');
  return `${rowOf(c)}  let q: Point = ${c.pts('points')}(u32(i));
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let dt: f32 = ${c.dt};
${anchor === 'none' ? '' : `  if (i == ${anchor === 'first' ? '0' : `i32(${c.many('points')}) - 1`}) { return vec4f(q.home, 0.0); }\n`}${held ? `  if (q.${held} > 0.5) { return vec4f(q.pos + q.vel / U.cell * dt * exp(-${c.ofEnd('drag')} * dt), 0.0); } // (held: where the hand takes it, and nothing pulls it back)\n` : ''}  // Light in proportion to its area: a large point hardly moves for a small one.
  let r: f32 = max(q.size, 0.01);
  return vec4f(q.pos + q.vel / U.cell * dt * exp(-${c.ofEnd('drag')} * dt), 1.0 / (r * r));`;
}

// Its links: the number + 1 of the first eight links that have this point at one end, four in j0 and four in j1 (more1),
// in one pass.
function mine(c) {
  const links = c.pts('links');
  return `  more1 = vec4f(0.0, 0.0, 0.0, -1.0);
${rowOf(c)}  var got0: vec4f = vec4f(0.0);
  var got1: vec4f = vec4f(0.0);
  var seen: i32 = 0;
  let many: u32 = ${c.many('links')};
  for (var k: u32 = 0u; k < many; k++) {
    let L: Point = ${links}(k);
    if (L.size <= 0.0) { continue; }
    if (abs(L.a - f32(i)) > 0.5 && abs(L.b - f32(i)) > 0.5) { continue; }
    if (abs(L.a - L.b) < 0.5) { continue; }
    let id: f32 = f32(k) + 1.0;
    if (seen == 0) { got0.x = id; }
    if (seen == 1) { got0.y = id; }
    if (seen == 2) { got0.z = id; }
    if (seen == 3) { got0.w = id; }
    if (seen == 4) { got1.x = id; }
    if (seen == 5) { got1.y = id; }
    if (seen == 6) { got1.z = id; }
    if (seen == 7) { got1.w = id; break; }
    seen++;
  }
  more1 = got1;
  return got0;`;
}

// One round: from the places in grid "from", towards the length of every link.
function round(c, from) {
  const g = c.grid, links = c.pts('links'), src = g + from, rope = c.choice('ties') === 'ropes';
  c.read(src); c.read(g + '_j0'); c.read(g + '_j1');
  return `${rowOf(c)}  let me: vec4f = ${at(src, 'i')};
  if (me.w <= 0.0) { return me; }
  let j0: vec4f = ${at(g + '_j0', 'i')};
  let j1: vec4f = ${at(g + '_j1', 'i')};
  let mine: f32 = dot(step(vec4f(0.5), j0), vec4f(1.0)) + dot(step(vec4f(0.5), j1), vec4f(1.0));
  // How much of what is off a link puts right in one round, so that all rounds together put right as much as "stretch" lets.
  let firm: f32 = 1.0 - pow(clamp(${c.u('stretch')}, 0.000001, 0.999), ${(2 / +c.choice('rounds')).toFixed(6)});
  var shift: vec3f = vec3f(0.0);
  for (var s: i32 = 0; s < ${SLOTS}; s++) {
    var id: f32 = 0.0;
    if (s < 4) { id = j0[s]; } else { id = j1[s - 4]; }
    if (id < 0.5) { break; }
    let L: Point = ${links}(u32(id - 0.5));
    var other: f32 = L.b;
    if (abs(L.b - f32(i)) < 0.5) { other = L.a; }
    let o: vec4f = ${at(src, 'i32(other + 0.5)')};
    if (o.w < -0.5) { continue; }
    let d: vec3f = me.xyz - o.xyz;
    let far: f32 = length(d);
    let off: f32 = far - L.c;
${rope ? '    if (off <= 0.0) { continue; }\n' : ''}    var dir: vec3f = d / max(far, 0.000001);
    if (far < 0.000001) { dir = vec3f(cos(f32(i) * 2.399963), sin(f32(i) * 2.399963), 0.0); }
    // Both ends of a link take the same part of what is off, by the one of the two with the most links: so what the one
    // gets the other gets back, and nothing drifts off by itself.
    let theirs: f32 = dot(step(vec4f(0.5), ${at(g + '_j0', 'i32(other + 0.5)')}), vec4f(1.0)) + dot(step(vec4f(0.5), ${at(g + '_j1', 'i32(other + 0.5)')}), vec4f(1.0));
    // (Towards a point that is held or pinned the whole of what is off, firmly: what a hand takes pulls the rest along.)
    let part: f32 = select(firm * min(1.0, 1.5 / max(max(mine, theirs), 1.0)), firm, o.w <= 0.0);
    shift = shift - dir * (off * me.w / (me.w + max(o.w, 0.0)) * part);
  }
  return vec4f(me.xyz + shift, me.w);`;
}

export function linkSteps(c) {
  const size = sizeOf(c), rounds = +c.choice('rounds'), list = [
    { to: 'b', size, body: goes },
    { to: 'j0', also: ['j1'], size, body: mine },
    { to: 'c', size, body: (k) => round(k, '_b') }, // 2
    { to: '', size, body: (k) => round(k, '_c') }, // 3
  ];
  if (rounds > 2) list.push({ to: 'c', size, body: (k) => round(k, '') }); // 4
  for (let k = 3; k < rounds; k += 2) list.push({ again: 3 }, ...(k + 2 < rounds ? [{ again: 4 }] : []));
  return list;
}

export function linkOut(c) {
  c.read(c.grid);
  return `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
  let to: vec4f = ${at(c.grid, 'i32(i)')};
  if (to.w < -0.5 || dt <= 0.0 || q.size <= 0.0) { return q; }
  // The speed that brings it there; the Points End takes its drag off and moves it along, so it lands on "to".
  let go: vec3f = (to.xyz - q.pos) / dt;
  q.vel = go * U.cell * exp(${c.ofEnd('drag')} * dt);
  return q;`;
}
