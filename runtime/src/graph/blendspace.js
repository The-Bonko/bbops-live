// bbops live — the Blend Space: states as points on a plane, and a weight for each of them where "pos" is.
//
//   points: 'bb 0.5 0.5
//            one 0.5 0
//            two 1 0.5'        a name and a place (0 to 1, y downwards: the "pos" of a Pointer) a line
//
// The plane is cut into triangles between the points (Delaunay), as in the blend space of a game engine. Where
// "pos" is, the three corners of its triangle have a weight (barycentric, together 1) and every other point has
// none, so at most three states are ever mixed. Outside the points "pos" is taken to the nearest place on their
// edge. Points in one line give pieces of line instead of triangles, and one point has all the weight.
//
// A point in the middle of four others (the neutral centre of a homepage with four worlds) gives four triangles
// from the middle to every two neighbours: there it alone has weight, on the way out it hands over to the two
// worlds of that side.
//
// The weights are worked out by the video card, so a "pos" that only it knows (the pointer, a Follow) costs no wait.
// There are two ways, the choice "places" of the node:
//
//   built   as it was made first: the places stand in the kernel, so another place builds it again. Graphs of before
//           keep it, and with it their kernels.
//   live    the places and the triangles are numbers, so a point can be dragged while it runs. The weights are worked
//           out once per picture into two cells, and everything that reads them only looks there. Only this way has
//           the choice "method", "soft", numbers of its own and points that wander. (resolveSpaces below.)
//
// weightsAt() and mixOf() are the same sums in plain code, for the runtime (a Scenes, a Text) and the studio.

import { outsOf as phaseOuts } from './phases.js';

export const MOST_POINTS = 8;

// The points a text gives, and what it did not understand.
export function readPoints(text) {
  const points = [], wrong = [];
  for (const raw of String(text ?? '').split(/[\n;]/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const m = line.match(/^(.*?)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)((?:\s+(?:reach\s+[\d.]+|rest))*)$/);
    const name = m?.[1].trim(), x = +m?.[2], y = +m?.[3];
    if (!m || !name || !Number.isFinite(x) || !Number.isFinite(y)) { wrong.push(line); continue; }
    if (points.length >= MOST_POINTS) { wrong.push(line + ' (at most ' + MOST_POINTS + ' points)'); continue; }
    const reach = /reach\s+([\d.]+)/.exec(m[4])?.[1];
    points.push({ name, x, y, ...(reach > 0 ? { reach: +reach } : null), ...(/\brest\b/.test(m[4]) ? { rest: true } : null) });
  }
  return { points, wrong };
}
export const pointsOf = (text) => readPoints(text).points;
// … and the text of points. A name takes no signs that mean something in it.
const short = (v) => String(Math.round(v * 1e4) / 1e4);
export const cleanName = (s) => String(s ?? '').replace(/[\n;#]/g, ' ').replace(/\s+/g, ' ').trim();
export const writePoints = (points) => points.map((p) => `${p.name} ${short(p.x)} ${short(p.y)}${p.reach ? ' reach ' + short(p.reach) : ''}${p.rest ? ' rest' : ''}`).join('\n');

// Numbers the points hold themselves: a name and a value for every point a line, "glow 0 0.2 1 0 0.5".
export const MOST_NUMBERS = 4;
export function readNumbers(text, count) {
  return String(text ?? '').split(/[\n;]/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean).slice(0, MOST_NUMBERS).map((l) => {
    const m = /^(.*?)((?:[\s,]+-?[\d.]+(?:e-?\d+)?)*)$/i.exec(l), v = m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
    return { name: m[1].trim() || 'number', values: Array.from({ length: count }, (_, i) => (Number.isFinite(v[i]) ? v[i] : 0)) };
  });
}
export const writeNumbers = (list) => list.map((n) => [n.name, ...n.values.map(short)].join(' ')).join('\n');

// The pieces of the plane: triangles [i, j, k], or pieces of line [i, j] when the points lie in one line, or [0]
// for one point. Always in the same order for the same points, so a kernel is the same letter for letter.
export function piecesOf(points) {
  const n = points.length;
  if (n === 0) return [];
  if (n === 1) return [[0]];
  const tris = delaunay(points);
  if (tris.length) return tris;
  // In one line: along it, from neighbour to neighbour.
  const [a] = points, far = points.reduce((f, p) => (dist2(p, a) > dist2(f, a) ? p : f), a);
  const dx = far.x - a.x, dy = far.y - a.y, along = points.map((p, i) => [(p.x - a.x) * dx + (p.y - a.y) * dy, i]).sort((u, v) => u[0] - v[0] || u[1] - v[1]);
  const out = [];
  for (let i = 0; i + 1 < along.length; i++) if (dist2(points[along[i][1]], points[along[i + 1][1]]) > 1e-12) out.push([along[i][1], along[i + 1][1]]);
  return out.length ? out : [[0]];
}
const dist2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

// Bowyer-Watson. A point on the circle of a triangle (the four corners of a square) is taken as outside, so a
// square with its middle gives the four triangles from the middle and not two halves.
function delaunay(points) {
  const n = points.length, big = 1e3;
  const all = [...points, { x: -big, y: -big }, { x: big * 2, y: -big }, { x: 0.5, y: big * 2 }];
  let tris = [[n, n + 1, n + 2]];
  const inCircle = ([i, j, k], p) => {
    let a = all[i], b = all[j], c = all[k];
    if (cross(a, b, c) < 0) [b, c] = [c, b];
    const ax = a.x - p.x, ay = a.y - p.y, bx = b.x - p.x, by = b.y - p.y, cx = c.x - p.x, cy = c.y - p.y;
    return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay) > 1e-9;
  };
  for (let i = 0; i < n; i++) {
    if (points.slice(0, i).some((q) => dist2(q, points[i]) < 1e-12)) continue; // the same place twice
    const bad = tris.filter((t) => inCircle(t, points[i]));
    const edges = [];
    for (const t of bad) for (const [u, v] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const at = edges.findIndex(([p, q]) => (p === v && q === u) || (p === u && q === v));
      if (at >= 0) edges.splice(at, 1); else edges.push([u, v]);
    }
    tris = tris.filter((t) => !bad.includes(t)).concat(edges.map(([u, v]) => [u, v, i]));
  }
  return tris.filter((t) => t.every((i) => i < n) && Math.abs(cross(points[t[0]], points[t[1]], points[t[2]])) > 1e-9)
    .map((t) => [...t].sort((u, v) => u - v))
    .sort((s, t) => s[0] - t[0] || s[1] - t[1] || s[2] - t[2]);
}

// The weight of every point at pos, in plain code: the sum the kernel does (blendKernel below).
export function weightsAt(points, pieces, pos) {
  const w = points.map(() => 0);
  let best = Infinity, pick = null;
  for (const piece of pieces) {
    const r = piece.length === 3 ? onTriangle(pos, ...piece.map((i) => points[i])) : piece.length === 2 ? onLine(pos, points[piece[0]], points[piece[1]]) : [1, 0, 0, Math.sqrt(dist2(pos, points[piece[0]]))];
    if (r[3] < best) { best = r[3]; pick = [piece, r]; }
  }
  if (pick) pick[0].forEach((i, k) => { w[i] = pick[1][k]; });
  return w;
}
function onLine(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / Math.max(dx * dx + dy * dy, 1e-12)));
  return [1 - t, t, 0, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)];
}
function onTriangle(p, a, b, c) {
  const d = cross(a, b, c), u = cross(p, b, c) / d, v = cross(a, p, c) / d, w = 1 - u - v;
  if (u >= 0 && v >= 0 && w >= 0) return [u, v, w, 0];
  const ab = onLine(p, a, b), bc = onLine(p, b, c), ca = onLine(p, c, a);
  if (ab[3] <= bc[3] && ab[3] <= ca[3]) return [ab[0], ab[1], 0, ab[3]];
  if (bc[3] <= ca[3]) return [0, bc[0], bc[1], bc[3]];
  return [ca[1], 0, ca[0], ca[3]];
}

// ------------------------------------------------------------------ the kernel
const f = (v) => { const s = String(Math.round(v * 1e6) / 1e6); return s.includes('.') || s.includes('e') ? s : s + '.0'; };
const at = (p) => `vec2f(${f(p.x)}, ${f(p.y)})`;
// The body of a function of the node that gives the weights of points 4 * half to 4 * half + 3, at "q" (the pos).
// tri: the name of the helper below (the weights of a, b, c and how far q is from the triangle).
export function blendKernel(points, pieces, q, half, tri, seg) {
  const slot = (piece, r) => [0, 1, 2, 3].map((k) => { const j = piece.indexOf(4 * half + k); return j < 0 ? '0.0' : `${r}.${'xyz'[j]}`; });
  let t = `  let q: vec2f = ${q};\n  var best: f32 = 1e9;\n  var w: vec4f = vec4f(0.0);\n`;
  pieces.forEach((piece, i) => {
    const r = `r${i}`;
    if (piece.length === 3) t += `  let ${r}: vec4f = ${tri}(p, q, ${piece.map((j) => at(points[j])).join(', ')});\n`;
    else if (piece.length === 2) t += `  let ${r}: vec4f = ${seg}(p, q, ${piece.map((j) => at(points[j])).join(', ')});\n`;
    else t += `  let ${r}: vec4f = vec4f(1.0, 0.0, 0.0, length(q - ${at(points[piece[0]])}));\n`;
    t += `  if (${r}.w < best) { best = ${r}.w; w = vec4f(${slot(piece, r).join(', ')}); }\n`;
  });
  return t + '  return w;';
}
// Where q is on the line from pa to pb: the weights of pa and pb, and how far it is from the line.
export const SEG = `  let d: vec2f = pb - pa;
  let t: f32 = clamp(dot(q - pa, d) / max(dot(d, d), 1e-12), 0.0, 1.0);
  return vec4f(1.0 - t, t, 0.0, length(q - pa - d * t));`;
// The same for a triangle: inside, its three barycentric weights; outside, those of the nearest edge.
export const TRI = (seg) => `  let d: f32 = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x);
  let u: f32 = ((pb.x - q.x) * (pc.y - q.y) - (pb.y - q.y) * (pc.x - q.x)) / d;
  let v: f32 = ((q.x - pa.x) * (pc.y - pa.y) - (q.y - pa.y) * (pc.x - pa.x)) / d;
  let w: f32 = 1.0 - u - v;
  if (u >= 0.0 && v >= 0.0 && w >= 0.0) { return vec4f(u, v, w, 0.0); }
  let ab: vec4f = ${seg}(p, q, pa, pb);
  let bc: vec4f = ${seg}(p, q, pb, pc);
  let ca: vec4f = ${seg}(p, q, pc, pa);
  if (ab.w <= bc.w && ab.w <= ca.w) { return vec4f(ab.x, ab.y, 0.0, ab.w); }
  if (bc.w <= ca.w) { return vec4f(0.0, bc.x, bc.y, bc.w); }
  return vec4f(ca.y, 0.0, ca.x, ca.w);`;

// Which point gives each state of a node its weight: the point with the same name (case and spaces aside), or,
// when no name is the same, the point with the same number.
export function matchStates(stateNames, pointNames) {
  const key = (s) => String(s).trim().toLowerCase();
  const by = stateNames.map((s) => pointNames.findIndex((p) => key(p) === key(s)));
  return by.some((i) => i >= 0) ? by : stateNames.map((_, i) => (i < pointNames.length ? i : -1));
}

// ------------------------------------------------------------------ live
export const METHODS = ['triangles', 'reach', 'nearest'];
// Does this node work with places that are numbers? What only that way has asks for it by itself.
export const isLive = (params = {}, more = () => false) => params.places === 'live' || (params.method ?? 'triangles') !== 'triangles' || params.soft !== undefined && +params.soft !== 1
  || ['wander', 'push'].some((k) => +params[k]) || !!String(params.numbers ?? '').trim() || ['soft', 'wander', 'speed', 'push'].some(more);
export const TRIANGLES = 2 * MOST_POINTS - 5; // the most there can be between so many points
const triangles = (n) => Math.max(2 * n - 5, n - 1); // (points in one line give n - 1 pieces)
export const restOf = (points) => Math.max(0, points.findIndex((p) => p.rest));
// How far a point reaches: what it says, or nearly to the point next to it.
export const reachOf = (points, i) => points[i].reach ?? Math.min(0.7, Math.max(0.08, 0.95 * Math.min(...points.map((q, j) => (j === i ? Infinity : Math.sqrt(dist2(points[i], q)))))));
// How much room a point has to wander in: to the point next to it, and never through a side of its triangles.
export function roomsOf(points, pieces = piecesOf(points)) {
  return points.map((p, i) => {
    let room = Math.min(1, ...points.map((q, j) => (j === i ? 1 : Math.sqrt(dist2(p, q)))));
    for (const t of pieces) if (t.length === 3 && t.includes(i)) { const [a, b, c] = t.map((j) => points[j]); room = Math.min(room, Math.abs(cross(a, b, c)) / Math.sqrt(Math.max(dist2(a, b), dist2(b, c), dist2(c, a)))); }
    return room * 0.42;
  });
}
// Where the points are when they wander: each on a path of its own. phase: how far along, a number with a memory.
export const wandered = (points, rooms, amount, phase) => (!(amount > 0) ? points : points.map((p, i) => {
  const k = rooms[i] * amount, u = phase * (1 + i * 0.07);
  return { ...p, x: p.x + k * (0.6 * Math.sin(u + i * 2.1) + 0.4 * Math.sin(u * 1.7 + i * 4.7)), y: p.y + k * (0.6 * Math.cos(u * 0.9 + i * 3.3) + 0.4 * Math.sin(u * 1.5 + i * 1.3)) };
}));
// The weight of every point at pos, for every method. points: where they are now; pieces: those of the places at rest.
export function mixOf({ points, pieces, method = 'triangles', soft = 1, reach = points.map((_, i) => reachOf(points, i)) }, pos) {
  const n = points.length, even = (w) => { const all = w.reduce((a, v) => a + v, 0); return all > 0 ? w.map((v) => v / all) : w; };
  if (n < 2) return points.map(() => 1);
  if (method === 'reach') {
    const rest = restOf(points), w = points.map((p, i) => { if (i === rest) return 0; const t = Math.min(1, Math.max(0, (1 - Math.sqrt(dist2(p, pos)) / Math.max(reach[i], 1e-4)) / Math.max(soft, 0.02))); return t * t * (3 - 2 * t); });
    const all = w.reduce((a, v) => a + v, 0);
    if (all > 1) return w.map((v) => v / all);
    w[rest] = 1 - all; return w;
  }
  if (method === 'nearest') { const d = points.map((p) => Math.sqrt(dist2(p, pos))), least = Math.min(...d); return even(d.map((x) => Math.exp(-(x - least) / Math.max(soft * 0.2, 1e-4)))); }
  const w = weightsAt(points, pieces, pos);
  return soft >= 0.9999 ? w : even(w.map((v) => (v > 0 ? v ** (1 / Math.max(soft, 0.04)) : 0)));
}

// The numbers of the kernel that follow from the texts "points" and "numbers": { p0x: 0.5, … }.
export function numbersOf(points, numbers = []) {
  const out = {}, pieces = piecesOf(points), rooms = roomsOf(points, pieces);
  points.forEach((p, i) => { out[`p${i}x`] = p.x; out[`p${i}y`] = p.y; out[`p${i}r`] = reachOf(points, i); out[`p${i}w`] = rooms[i]; });
  // A triangle is one number, i + 8 j + 64 k; a piece of line has its last point twice, and nothing is -1.
  for (let t = 0; t < triangles(points.length); t++) { const q = pieces[t]; out['t' + t] = q ? q[0] + 8 * (q[1] ?? q[0]) + 64 * (q[2] ?? q[1] ?? q[0]) : -1; }
  numbers.forEach((n, j) => n.values.forEach((v, i) => { out[`n${j}v${i}`] = v; }));
  return out;
}
// The outputs a Blend Space has now, with their names: the point with the most weight, a weight for every point, and its own numbers.
export function outsOf(params = {}) {
  const points = pointsOf(params.points ?? DEFAULT_POINTS);
  return [['state', 'state'], ...points.map((p, i) => ['w' + i, p.name]), ...readNumbers(params.numbers, points.length).map((n, j) => ['n' + j, n.name])];
}
// How an output of a node is called where people see it: that of a Blend Space by its point. The wire keeps "w2", so another name moves nothing.
// (and that of a Phases by its phase)
export const outName = (n, out) => (n?.type === 'blendspace' ? outsOf(n.params).find(([o]) => o === out)?.[1] ?? out : n?.type === 'phases' ? phaseOuts(n.params).find(([o]) => o === out)?.[1] ?? out : out);
const eachPoint = Array.from({ length: MOST_POINTS }, (_, i) => i);
const count = (get) => pointsOf(get('points')).length, filled = (only) => ({ v: 0, hidden: true, port: false, wire: false, only });
export const PLACE_PARAMS = {
  ...Object.fromEntries(eachPoint.flatMap((i) => ['x', 'y'].map((k) => [`p${i}${k}`, filled((get) => i < count(get))]))),
  ...Object.fromEntries(eachPoint.map((i) => [`p${i}r`, filled((get) => i < count(get) && get('method') === 'reach')])),
  ...Object.fromEntries(eachPoint.map((i) => [`p${i}w`, filled((get) => i < count(get) && get('clock') === 'on')])),
  ...Object.fromEntries(Array.from({ length: TRIANGLES }, (_, i) => ['t' + i, filled((get) => i < triangles(count(get)) && get('method') === 'triangles')])),
  ...Object.fromEntries(Array.from({ length: MOST_NUMBERS }, (_, j) => eachPoint.map((i) => [`n${j}v${i}`, filled((get) => i < count(get) && j < readNumbers(get('numbers'), 1).length)])).flat()),
};
// Where on the plane it is: x and y, or what is wired into "pos" as long as that is not held.
export const placeOf = (c) => (c.wired('pos') ? `mix(${c.in('pos', 'U.grid * 0.5')}.xy, vec2f(${c.u('x')}, ${c.u('y')}), ${c.u('held')})` : `vec2f(${c.u('x')}, ${c.u('y')})`);
// The two cells with the weights: points 0 to 3 in the first, 4 to 7 in the second.
export function liveKernel(c) {
  const n = pointsOf(c.choice('points')).length, method = c.choice('method'), walks = c.wired('phase');
  const slot = (v, i) => `vec4f(${[0, 1, 2, 3].map((k) => `select(0.0, ${v}, abs(${i} - first - ${k}.0) < 0.5)`).join(', ')})`;
  if (n < 2) return `  return vec4f(select(0.0, 1.0, c.x == 0), 0.0, 0.0, 0.0);`;
  const at = c.fn('pointat', 'vec2f', () => eachPoint.slice(0, n).map((i) => {
    const here = `vec2f(${c.u(`p${i}x`)}, ${c.u(`p${i}y`)})`, k = `${c.u(`p${i}w`)} * ${c.u('wander')} * (1.0 - ${c.u('held')})`; // (held: it stands still while you work on a point)
    return `  if (i < ${i}.5) { ` + (walks ? `let u: f32 = phase * ${f(1 + i * 0.07)}; return ${here} + max(${k}, 0.0) * vec2f(0.6 * sin(u + ${f(i * 2.1)}) + 0.4 * sin(u * 1.7 + ${f(i * 4.7)}), 0.6 * cos(u * 0.9 + ${f(i * 3.3)}) + 0.4 * sin(u * 1.5 + ${f(i * 1.3)}));` : `return ${here};`) + ' }\n';
  }).join('') + '  return vec2f(0.5);', ', i: f32, phase: f32');
  let t = `  let q: vec2f = ${placeOf(c)};\n  let soft: f32 = ${c.u('soft')};\n  let first: f32 = f32(c.x) * 4.0;\n  let phase: f32 = ${walks ? `${c.in('phase', 'U.grid * 0.5')}.x` : '0.0'};\n`;
  if (method === 'triangles') {
    const seg = c.fn('onseg', 'vec4f', () => SEG, ', q: vec2f, pa: vec2f, pb: vec2f'), tri = c.fn('ontri', 'vec4f', () => TRI(seg), ', q: vec2f, pa: vec2f, pb: vec2f, pc: vec2f');
    // (once per triangle in a function, so the driver writes the points out only there)
    const piece = c.fn('piece', 'vec4f', () => `  if (code < 0.0) { return vec4f(0.0, 0.0, 0.0, 1e9); }
  let k: f32 = floor(code / 64.0);
  let j: f32 = floor((code - k * 64.0) / 8.0);
  let a: vec2f = ${at}(p, code - k * 64.0 - j * 8.0, phase);
  let b: vec2f = ${at}(p, j, phase);
  if (abs(k - j) < 0.5) { return ${seg}(p, q, a, b); }
  return ${tri}(p, q, a, b, ${at}(p, k, phase));`, ', q: vec2f, code: f32, phase: f32');
    t += '  var best: vec4f = vec4f(1.0, 0.0, 0.0, 1e9);\n  var pick: f32 = 0.0;\n';
    for (let i = 0; i < triangles(n); i++) t += `  let r${i}: vec4f = ${piece}(p, q, ${c.u('t' + i)}, phase);\n  if (r${i}.w < best.w) { best = r${i}; pick = ${c.u('t' + i)}; }\n`;
    t += `  var w: vec3f = max(best.xyz, vec3f(0.0));
  if (soft < 0.9999) {
    w = pow(max(w, vec3f(1e-9)), vec3f(1.0 / max(soft, 0.04)));
    w = w / max(w.x + w.y + w.z, 1e-20);
  }
  let k: f32 = floor(pick / 64.0);
  let j: f32 = floor((pick - k * 64.0) / 8.0);
  return ${slot('w.x', '(pick - k * 64.0 - j * 8.0)')} + ${slot('w.y', 'j')} + ${slot('w.z', 'k')};`;
    return t;
  }
  const list = eachPoint.slice(0, n), dist = list.map((i) => `  let d${i}: f32 = length(q - ${at}(p, ${i}.0, phase));\n`).join('');
  const cells = (h) => `vec4f(${[0, 1, 2, 3].map((k) => (4 * h + k < n ? 'w' + (4 * h + k) : '0.0')).join(', ')})`, give = `  return select(${cells(1)}, ${cells(0)}, c.x == 0) `;
  if (method === 'reach') {
    const rest = restOf(pointsOf(c.choice('points')));
    t += dist + list.map((i) => (i === rest ? `  var w${i}: f32 = 0.0;\n` : `  var w${i}: f32 = smoothstep(0.0, 1.0, clamp((1.0 - d${i} / max(${c.u(`p${i}r`)}, 1e-4)) / max(soft, 0.02), 0.0, 1.0));\n`)).join('');
    return t + `  let all: f32 = ${list.map((i) => 'w' + i).join(' + ')};\n  w${rest} = max(1.0 - all, 0.0);\n${give}/ max(all, 1.0);`;
  }
  t += dist + `  let least: f32 = ${list.slice(1).reduce((a, i) => `min(${a}, d${i})`, 'd0')};\n` + list.map((i) => `  let w${i}: f32 = exp((least - d${i}) / max(soft * 0.2, 1e-4));\n`).join('');
  return t + `${give}/ (${list.map((i) => 'w' + i).join(' + ')});`;
}

// Right before a flat graph is compiled: every Blend Space with live places becomes the node that does it, with the
// numbers its texts stand for, and with a clock behind it when its points may wander. The clock adds up how far along
// they are, so another speed (or a push of the pointer) never makes them jump.
export const CLOCK = 'Clock';
// Does only the video card know the weights of this Blend Space?
export const isLogged = (wires, id) => ['pos', 'phase', 'p:x', 'p:y', 'p:soft'].some((k) => wires.some((w) => w.to[0] === id && w.to[1] === k));
// A Text lives on the page: its states are mixed there (index.js), so its wire goes out of the graph and it remembers
// which Blend Space it was (spaceFrom, as a Scenes does), and which node writes the weights down when only the card knows them.
export function resolveSpaces(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [], texts = wires.filter((w) => w.to[1] === 'p:state' && nodes[w.to[0]]?.type === 'text' && nodes[w.from[0]]?.type === 'blendspace' && w.from[1] === 'state' && !nodes[w.from[0]].bypass);
  const port = (id, k) => wires.some((w) => w.to[0] === id && w.to[1] === 'p:' + k);
  const moved = (id, n) => (k) => port(id, k) || !!n.keys?.[k]?.length || !!n.drives?.[k];
  const ids = Object.keys(nodes).filter((id) => nodes[id].type === 'blendspace' && !nodes[id].bypass && (isLive(nodes[id].params, moved(id, nodes[id])) || texts.some((w) => w.from[0] === id)));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of ids) {
    const n = nodes[id], params = n.params || {}, by = moved(id, n), points = pointsOf(params.points ?? DEFAULT_POINTS);
    const walks = points.length > 1 && (+params.wander > 0 || by('wander'));
    out.nodes[id] = { ...n, type: 'blendlive', params: { ...params, places: 'live', clock: walks ? 'on' : 'off', points: params.points ?? DEFAULT_POINTS, ...numbersOf(points, readNumbers(params.numbers, points.length)) } };
    if (walks) {
      out.nodes[id + CLOCK] = { type: 'blendclock', like: id };
      out.wires.push({ from: [id, 'place'], to: [id + CLOCK, 'place'] }, { from: [id + CLOCK, 'out'], to: [id, 'phase'] });
    }
  }
  if (texts.length) out.wires = out.wires.filter((w) => !texts.includes(w));
  for (const w of texts) {
    const [id] = w.to, src = w.from[0], n = nodes[id], log = isLogged(out.wires, src) ? src + 'Weights' : null;
    if (log && !out.nodes[log]) { out.nodes[log] = { type: 'spaceweights', like: src }; out.wires.push({ from: [src, 'cells'], to: [log, 'cells'] }); }
    if (!n.mute?.state) out.nodes[id] = { ...n, spaceFrom: { node: src, log } };
  }
  return out;
}
export const DEFAULT_POINTS = 'bb 0.5 0.5\none 0.5 0\ntwo 1 0.5\nthree 0.5 1\nfour 0 0.5';
