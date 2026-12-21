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
// The triangles are worked out when the graph is built (a change of "points" builds the kernel again); the weights
// are worked out in the kernel, so a "pos" that only the video card knows (the pointer, a Follow) costs no wait.
// weightsAt() is the same sum in plain code, for the tests and the studio.

export const MOST_POINTS = 8;

// The points a text gives, and what it did not understand.
export function readPoints(text) {
  const points = [], wrong = [];
  for (const raw of String(text ?? '').split(/[\n;]/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const m = line.match(/^(.*?)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)$/);
    const name = m?.[1].trim(), x = +m?.[2], y = +m?.[3];
    if (!m || !name || !Number.isFinite(x) || !Number.isFinite(y)) { wrong.push(line); continue; }
    if (points.length >= MOST_POINTS) { wrong.push(line + ' (at most ' + MOST_POINTS + ' points)'); continue; }
    points.push({ name, x, y });
  }
  return { points, wrong };
}
export const pointsOf = (text) => readPoints(text).points;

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
