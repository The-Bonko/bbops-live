// bbops live — the geometry of Curves, in plain code.
//
// Curves are the one family that does not live on the GPU: lines and bends that
// stay exact until they are drawn. Everything here is a function from curves to
// new curves; nothing is ever changed in place, so a result can be kept and shared.
//
//   curves   a list of shapes, drawn in this order
//   shape    { paths, fill, line, rule }
//            fill  [r, g, b, a] or null            line  { colour: [r, g, b, a], width, cap, join } or null
//            rule  'nonzero' | 'evenodd'
//   path     { p, closed }   p: x0 y0, then c1x c1y c2x c2y x y per bend (cubic
//            Béziers; a straight line is one too). A closed path ends where it began.
//           times: when each corner is passed, only on ways that bring them (see ways.js)
//
// Places and widths are CSS pixels of the canvas, (0, 0) top left, y downwards.

const K = 0.5522847498307936; // a quarter circle as one cubic
const mix = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------- making paths
export function ellipse(cx, cy, rx, ry) { // starts at the top, clockwise
  const a = rx * K, b = ry * K;
  return { closed: true, p: [cx, cy - ry, cx + a, cy - ry, cx + rx, cy - b, cx + rx, cy, cx + rx, cy + b, cx + a, cy + ry, cx, cy + ry,
    cx - a, cy + ry, cx - rx, cy + b, cx - rx, cy, cx - rx, cy - b, cx - a, cy - ry, cx, cy - ry] };
}
const lineTo = (p, x, y) => {
  const n = p.length, x0 = p[n - 2], y0 = p[n - 1];
  p.push(mix(x0, x, 1 / 3), mix(y0, y, 1 / 3), mix(x0, x, 2 / 3), mix(y0, y, 2 / 3), x, y);
};
export function polyline(pts, closed) { // pts: [x, y, x, y, …]
  const p = [pts[0], pts[1]];
  for (let i = 2; i < pts.length; i += 2) lineTo(p, pts[i], pts[i + 1]);
  if (closed && (p[p.length - 2] !== p[0] || p[p.length - 1] !== p[1])) lineTo(p, p[0], p[1]);
  return { p, closed: !!closed };
}
export function rect(x, y, w, h, rx = 0, ry = rx) { // starts at the top left, clockwise
  rx = Math.min(Math.max(rx, 0), w / 2); ry = Math.min(Math.max(ry, 0), h / 2);
  if (!(rx > 0 && ry > 0)) return polyline([x, y, x + w, y, x + w, y + h, x, y + h], true);
  const p = [x + rx, y], a = rx * (1 - K), b = ry * (1 - K), r = x + w, d = y + h;
  lineTo(p, r - rx, y); p.push(r - a, y, r, y + b, r, y + ry);
  lineTo(p, r, d - ry); p.push(r, d - b, r - a, d, r - rx, d);
  lineTo(p, x + rx, d); p.push(x + a, d, x, d - b, x, d - ry);
  lineTo(p, x, y + ry); p.push(x, y + b, x + a, y, x + rx, y);
  return { p, closed: true };
}
// A smooth path through points (Catmull-Rom).
export function smooth(pts, closed) {
  const n = pts.length / 2;
  if (n < 3) return polyline(pts, false);
  const at = (i) => (closed ? ((i % n) + n) % n : Math.min(Math.max(i, 0), n - 1)) * 2;
  const p = [pts[0], pts[1]];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    p.push(pts[b] + (pts[c] - pts[a]) / 6, pts[b + 1] + (pts[c + 1] - pts[a + 1]) / 6,
      pts[c] - (pts[d] - pts[b]) / 6, pts[c + 1] - (pts[d + 1] - pts[b + 1]) / 6, pts[c], pts[c + 1]);
  }
  return { p, closed: !!closed };
}

// The "d" of an SVG path, as paths. What follows a mistake in it is left out, as browsers do.
export function parsePath(d) {
  const out = [], tok = String(d).match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, last = '', p = null;
  const end = (closed) => { if (p && p.length > 2) out.push({ p, closed }); p = null; };
  const ok = () => i < tok.length && !/^[a-zA-Z]$/.test(tok[i]);
  const num = () => (ok() ? +tok[i++] : NaN);
  // The flags of an arc may be written with nothing between them ("a1 1 0 01 5 5").
  const flag = () => { const t = tok[i] || ''; if (/^[01]./.test(t)) { tok[i] = t.slice(1); return +t[0]; } return num(); };
  const COUNT = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2 };
  while (i < tok.length) {
    if (!ok()) cmd = tok[i++]; else if (!cmd || /[zZ]/.test(cmd)) break;
    const c = cmd.toUpperCase(), rel = cmd !== c, ox = rel ? x : 0, oy = rel ? y : 0;
    if (c === 'Z') {
      if (p) { if (x !== sx || y !== sy) lineTo(p, sx, sy); x = sx; y = sy; end(true); }
      last = c; continue;
    }
    const v = c === 'A' ? [num(), num(), num(), flag(), flag(), num(), num()] : Array.from({ length: COUNT[c] || 0 }, num);
    if (!v.length || v.some((q) => !Number.isFinite(q))) break;
    if (c === 'M') { end(false); x = ox + v[0]; y = oy + v[1]; sx = x; sy = y; cmd = rel ? 'l' : 'L'; last = c; continue; }
    if (!p) { p = [x, y]; sx = x; sy = y; }
    const x0 = x, y0 = y;
    if (c === 'L') { x = ox + v[0]; y = oy + v[1]; lineTo(p, x, y); }
    else if (c === 'H') { x = ox + v[0]; lineTo(p, x, y); }
    else if (c === 'V') { y = oy + v[0]; lineTo(p, x, y); }
    else if (c === 'C') { cx = ox + v[2]; cy = oy + v[3]; x = ox + v[4]; y = oy + v[5]; p.push(ox + v[0], oy + v[1], cx, cy, x, y); }
    else if (c === 'S') {
      const on = last === 'C' || last === 'S', ax = on ? 2 * x - cx : x, ay = on ? 2 * y - cy : y;
      cx = ox + v[0]; cy = oy + v[1]; x = ox + v[2]; y = oy + v[3]; p.push(ax, ay, cx, cy, x, y);
    } else if (c === 'Q' || c === 'T') {
      const on = last === 'Q' || last === 'T';
      if (c === 'Q') { cx = ox + v[0]; cy = oy + v[1]; x = ox + v[2]; y = oy + v[3]; }
      else { cx = on ? 2 * x - cx : x; cy = on ? 2 * y - cy : y; x = ox + v[0]; y = oy + v[1]; }
      p.push(mix(x0, cx, 2 / 3), mix(y0, cy, 2 / 3), mix(x, cx, 2 / 3), mix(y, cy, 2 / 3), x, y);
    } else { x = ox + v[5]; y = oy + v[6]; arc(p, x0, y0, Math.abs(v[0]), Math.abs(v[1]), v[2] * Math.PI / 180, !!v[3], !!v[4], x, y); }
    last = c;
  }
  end(false);
  return out;
}
function arc(p, x0, y0, rx, ry, phi, large, sweep, x, y) { // from the SVG specification, F.6.5
  if (x0 === x && y0 === y) return;
  if (!rx || !ry) { lineTo(p, x, y); return; }
  const cs = Math.cos(phi), sn = Math.sin(phi), dx = (x0 - x) / 2, dy = (y0 - y) / 2, a = cs * dx + sn * dy, b = cs * dy - sn * dx;
  const l = (a * a) / (rx * rx) + (b * b) / (ry * ry);
  if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
  const q = Math.max(0, (rx * rx * ry * ry - rx * rx * b * b - ry * ry * a * a) / (rx * rx * b * b + ry * ry * a * a));
  const k = (large === sweep ? -1 : 1) * Math.sqrt(q), u = k * rx * b / ry, v = -k * ry * a / rx;
  const mx = cs * u - sn * v + (x0 + x) / 2, my = sn * u + cs * v + (y0 + y) / 2;
  const t0 = Math.atan2((b - v) / ry, (a - u) / rx);
  let dt = Math.atan2((-b - v) / ry, (-a - u) / rx) - t0;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9)), st = dt / n, h = 4 / 3 * Math.tan(st / 4);
  const at = (c, s) => [mx + cs * rx * c - sn * ry * s, my + sn * rx * c + cs * ry * s];
  for (let i = 0; i < n; i++) {
    const A = t0 + st * i, B = A + st, ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B);
    p.push(...at(ca - h * sa, sa + h * ca), ...at(cb + h * sb, sb - h * cb), ...(i === n - 1 ? [x, y] : at(cb, sb)));
  }
}

// ---------------------------------------------------------------- measuring
// Where a path is after a part of its length: a table of STEPS samples per bend.
const STEPS = 16, measures = new WeakMap();
function bendAt(p, b, t) {
  const o = b * 6, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t;
  return [A * p[o] + B * p[o + 2] + C * p[o + 4] + D * p[o + 6], A * p[o + 1] + B * p[o + 3] + C * p[o + 5] + D * p[o + 7]];
}
export function measure(path) {
  let m = measures.get(path);
  if (m) return m;
  const { p } = path, bends = (p.length - 2) / 6, len = new Float64Array(bends * STEPS + 1);
  let x = p[0], y = p[1], sum = 0;
  for (let b = 0; b < bends; b++) for (let k = 1; k <= STEPS; k++) {
    const q = bendAt(p, b, k / STEPS);
    sum += Math.hypot(q[0] - x, q[1] - y); x = q[0]; y = q[1];
    len[b * STEPS + k] = sum;
  }
  measures.set(path, m = { bends, len, total: sum });
  return m;
}
// The bend, and the place in it, at a part (0 to 1) of the length.
function locate(path, part) {
  const { len, total, bends } = measure(path), want = Math.min(Math.max(part, 0), 1) * total;
  let lo = 0, hi = len.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (len[mid] <= want) lo = mid; else hi = mid; }
  const span = len[hi] - len[lo], at = (lo + (span > 0 ? Math.min((want - len[lo]) / span, 1) : 0)) / STEPS, b = Math.min(Math.floor(at), bends - 1);
  return [b, at - b];
}
// [x, y, angle] at a part of the length.
export function along(path, part) {
  const { p } = path, [b, t] = locate(path, part), [x, y] = bendAt(p, b, t), o = b * 6, u = 1 - t;
  let dx = u * u * (p[o + 2] - p[o]) + 2 * u * t * (p[o + 4] - p[o + 2]) + t * t * (p[o + 6] - p[o + 4]);
  let dy = u * u * (p[o + 3] - p[o + 1]) + 2 * u * t * (p[o + 5] - p[o + 3]) + t * t * (p[o + 7] - p[o + 5]);
  if (Math.abs(dx) + Math.abs(dy) < 1e-9) { dx = p[o + 6] - p[o]; dy = p[o + 7] - p[o + 1]; } // a control point on its end
  return [x, y, Math.atan2(dy, dx)];
}
// n points at equal distances, as [x, y, x, y, …]. Of a closed path the last one is not the first again.
export function spread(path, n) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = along(path, i / Math.max(path.closed ? n : n - 1, 1)); pts.push(a[0], a[1]); }
  return pts;
}
export function bounds(shapes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of shapes) for (const { p } of s.paths) for (let b = 0; b < (p.length - 2) / 6; b++) for (let k = 0; k <= 8; k++) {
    const [x, y] = bendAt(p, b, k / 8);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return x1 >= x0 ? { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 0, h: 0 };
}

// ----------------------------------------------------------------- changing
// Every point of a path moved by f(x, y) -> [x, y].
export function move(path, f) {
  const p = new Array(path.p.length);
  for (let i = 0; i < p.length; i += 2) { const q = f(path.p[i], path.p[i + 1]); p[i] = q[0]; p[i + 1] = q[1]; }
  return path.times ? { ...path, p } : { p, closed: path.closed }; // (the times at its corners stay)
}
// m: a b c d e f as in SVG and the canvas (x' = a x + c y + e).
export function transform(shapes, m) {
  const k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), f = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  return shapes.map((s) => ({ ...s, line: s.line && { ...s.line, width: s.line.width * k }, paths: s.paths.map((q) => move(q, f)) }));
}
// Turn and scale around (px, py), then move by (dx, dy). k: up and down k times as much (a stretch).
export function placing(px, py, deg, scale, dx, dy, k = 1) {
  const a = deg * Math.PI / 180, c = Math.cos(a) * scale, s = Math.sin(a) * scale;
  return [c, s * k, -s, c * k, px + dx - c * px + s * py, py + dy - k * (s * px + c * py)];
}
// The two halves of one bend (eight numbers).
function split(q, t) {
  const m = (a, b) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], P = [0, 2, 4, 6].map((i) => [q[i], q[i + 1]]);
  const a = m(P[0], P[1]), k = m(P[1], P[2]), c = m(P[2], P[3]), d = m(a, k), e = m(k, c), f = m(d, e);
  return [[...P[0], ...a, ...d, ...f], [...f, ...e, ...c, ...P[3]]];
}
function cutBend(p, b, t0, t1) {
  const q = p.slice(b * 6, b * 6 + 8), left = t1 < 1 ? split(q, t1)[0] : q;
  return t0 > 0 ? split(left, t1 > 0 ? Math.min(t0 / t1, 1) : 0)[1] : left;
}
// The stretch of a path from one part of its length to another (0 to 1), or null when there is none.
export function cut(path, from, to) {
  if (!(to > from)) return null;
  const [b0, t0] = locate(path, from), [b1, t1] = locate(path, to), out = [];
  for (let b = b0; b <= b1; b++) {
    const a = b === b0 ? t0 : 0, z = b === b1 ? t1 : 1;
    if (z - a < 1e-9) continue;
    out.push(...cutBend(path.p, b, a, z).slice(out.length ? 2 : 0));
  }
  return out.length > 2 ? { p: out, closed: false } : null;
}
// Keep a part of a path, moved along by shift; a closed path carries on through its start.
export function trim(path, from, to, shift) {
  if (to - from >= 1 - 1e-9) return [path];
  if (!(to > from)) return [];
  const a = from + shift - Math.floor(from + shift), b = a + to - from;
  if (b <= 1 + 1e-9) return [cut(path, a, b)].filter(Boolean);
  const one = cut(path, a, 1), two = cut(path, 0, b - 1);
  return path.closed && one && two ? [{ p: [...one.p, ...two.p.slice(2)], closed: false }] : [one, two].filter(Boolean);
}
// The same line with more bends, none longer than "size".
export function divide(path, size) {
  const { len, bends } = measure(path), p = [path.p[0], path.p[1]];
  for (let b = 0; b < bends; b++) {
    const n = Math.min(256, Math.max(1, Math.ceil((len[(b + 1) * STEPS] - len[b * STEPS]) / Math.max(size, 0.5))));
    for (let k = 0; k < n; k++) p.push(...cutBend(path.p, b, k / n, (k + 1) / n).slice(2));
  }
  return { p, closed: path.closed };
}

// ----------------------------------------------------------------- morphing
const area = (pts) => { let a = 0; for (let i = 0, n = pts.length; i < n; i += 2) a += pts[i] * pts[(i + 3) % n] - pts[(i + 2) % n] * pts[i + 1]; return a; };
const middle = (q) => { let x = 0, y = 0; for (let i = 0; i < q.length; i += 2) { x += q[i]; y += q[i + 1]; } return [x / q.length * 2, y / q.length * 2]; };
// The points of b put in the order that fits a best: the same way round, and started where the least has to move.
function align(a, b) {
  const n = a.length / 2;
  if (area(a) * area(b) < 0) { const r = []; for (let i = n - 1; i >= 0; i--) r.push(b[i * 2], b[i * 2 + 1]); b = r; }
  const [ax, ay] = middle(a), [bx, by] = middle(b);
  let best = 0, least = Infinity;
  for (let s = 0; s < n; s++) {
    let d = 0;
    for (let i = 0; i < n && d < least; i++) {
      const j = ((i + s) % n) * 2;
      d += (a[i * 2] - ax - b[j] + bx) ** 2 + (a[i * 2 + 1] - ay - b[j + 1] + by) ** 2;
    }
    if (d < least - 1e-6) { least = d; best = s; }
  }
  return [...b.slice(best * 2), ...b.slice(0, best * 2)];
}
// Lining two paths up is the costly part and does not depend on how far the morph is, so it is kept.
const pairs = new WeakMap();
function pair(a, b, n) {
  const was = pairs.get(a);
  if (was && was.b === b && was.n === n) return was.pts;
  const A = spread(a, n), B = spread(b, n), pts = [A, a.closed && b.closed ? align(A, B) : B];
  pairs.set(a, { b, n, pts });
  return pts;
}
// From the shapes a to the shapes b. Shapes and paths are paired in their order; one without a
// partner grows out of (or shrinks into) its own middle.
export function morph(a, b, t, n) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out = [], none = { paths: [], fill: null, line: null };
  const colour = (x, y) => (!x && !y ? null : !x ? [y[0], y[1], y[2], y[3] * t] : !y ? [x[0], x[1], x[2], x[3] * (1 - t)] : x.map((v, i) => mix(v, y[i], t)));
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const s = a[i] || none, r = b[i] || none, paths = [];
    for (let k = 0; k < Math.max(s.paths.length, r.paths.length); k++) {
      const p = s.paths[k], q = r.paths[k];
      let A, B;
      if (p && q) [A, B] = pair(p, q, n);
      else { const own = spread(p || q, n), m = middle(own), dot = own.map((_, j) => m[j % 2]); A = p ? own : dot; B = p ? dot : own; }
      paths.push(polyline(A.map((v, j) => mix(v, B[j], t)), (p || q).closed && (q || p).closed));
    }
    const l = s.line || r.line;
    out.push({ paths, rule: (a[i] || b[i]).rule, fill: colour(s.fill, r.fill),
      line: l && { ...l, colour: colour(s.line?.colour, r.line?.colour), width: mix(s.line?.width ?? l.width, r.line?.width ?? l.width, t) } });
  }
  return out;
}

// ----------------------------------------------------------------- drawing
const css = (c) => `rgba(${c.slice(0, 3).map((v) => Math.round(Math.min(Math.max(v, 0), 1) * 255)).join(',')},${Math.min(Math.max(c[3], 0), 1).toFixed(4)})`;
// The one place where curves become a picture. ctx: a 2D canvas, with the transform
// from CSS pixels already set. (Without a browser this is the function to replace.)
// soft: a Gaussian of every shape by itself, its sigma in pixels of the picture (the feather of a Rasterize, "feather each").
// A blur is a pass of its own on the canvas (about 0.3 ms each), so shapes of the same style that follow each other (the
// copies of a Duplicate) are drawn sharp on a layer first and blurred together, once: where they overlap they are one shape.
const layers = new WeakMap(); // canvas -> a canvas of the same size beside it
function path(ctx, s) {
  ctx.beginPath();
  for (const { p, closed } of s.paths) {
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 6) ctx.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]);
    if (closed) ctx.closePath();
  }
  if (s.fill && s.fill[3] > 0) { ctx.fillStyle = css(s.fill); ctx.fill(s.rule || 'nonzero'); }
  if (s.line && s.line.width > 0 && s.line.colour[3] > 0) {
    ctx.strokeStyle = css(s.line.colour); ctx.lineWidth = s.line.width; ctx.lineCap = s.line.cap || 'butt'; ctx.lineJoin = s.line.join || 'miter';
    ctx.stroke();
  }
}
const styleOf = (s) => [s.fill?.[3] > 0 ? css(s.fill) : '', s.rule || '', s.line?.width > 0 && s.line.colour[3] > 0 ? [css(s.line.colour), s.line.width.toFixed(2), s.line.cap, s.line.join].join(' ') : ''].join('|');
export function draw(ctx, shapes, soft = 0) {
  if (!(soft > 0.05)) { for (const s of shapes) path(ctx, s); return; }
  const c = ctx.canvas, m = ctx.getTransform(), kx = Math.hypot(m.a, m.b), ky = Math.hypot(m.c, m.d);
  for (let a = 0; a < shapes.length;) {
    const k = styleOf(shapes[a]);
    let b = a + 1;
    while (b < shapes.length && styleOf(shapes[b]) === k) b++;
    if (b - a === 1) { ctx.filter = `blur(${soft}px)`; path(ctx, shapes[a]); ctx.filter = 'none'; a = b; continue; }
    let l = layers.get(c);
    if (!l || l.canvas.width !== c.width || l.canvas.height !== c.height) {
      const n = document.createElement('canvas'); n.width = c.width; n.height = c.height;
      l = n.getContext('2d', { willReadFrequently: ctx.getContextAttributes?.().willReadFrequently }); layers.set(c, l);
    }
    const run = shapes.slice(a, b), [x, y, w, h] = touched(run, kx, ky, c.width, c.height, 3 * soft / Math.max(kx, 0.0001));
    if (w && h) {
      l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(x, y, w, h); l.setTransform(m);
      for (const s of run) path(l, s);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = `blur(${soft}px)`;
      ctx.drawImage(l.canvas, x, y, w, h, x, y, w, h); ctx.restore();
    }
    a = b;
  }
}
// The part of a picture of w by h pixels that draw() can touch, as whole pixels [x, y, w, h]: a little too large, never too
// small. kx, ky: pixels of the picture for one of the curves. more: how far a feather reaches beyond them, in their units.
export function touched(shapes, kx, ky, w, h, more = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of shapes) {
    const m = more + (s.line ? s.line.width * (!s.line.join || s.line.join === 'miter' ? 5 : 0.75) : 0); // (a miter reaches up to ten times half the width)
    for (const { p } of s.paths) for (let i = 0; i < p.length; i += 2) { // (a bend stays between its four points)
      const x = p[i], y = p[i + 1];
      if (x - m < x0) x0 = x - m;
      if (x + m > x1) x1 = x + m;
      if (y - m < y0) y0 = y - m;
      if (y + m > y1) y1 = y + m;
    }
  }
  const a = Math.min(w, Math.max(0, Math.floor(x0 * kx) - 2)), b = Math.min(h, Math.max(0, Math.floor(y0 * ky) - 2)), c = Math.min(w, Math.ceil(x1 * kx) + 2), d = Math.min(h, Math.ceil(y1 * ky) + 2);
  return c > a && d > b ? [a, b, c - a, d - b] : [0, 0, 0, 0];
}
export const around = (a, b) => { // the smallest that holds both
  if (!a[2]) return b;
  if (!b[2]) return a;
  const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
  return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
};
// One number over everything curves hold, for the determinism check.
export function digest(shapes, h = 2166136261) {
  const f = new Float32Array(1), u = new Uint32Array(f.buffer), add = (v) => { f[0] = v; h = Math.imul(h ^ u[0], 16777619); };
  for (const s of shapes) {
    for (const q of s.paths) { add(q.closed ? 1 : 0); q.p.forEach(add); }
    s.fill?.forEach(add);
    if (s.line) { s.line.colour.forEach(add); add(s.line.width); }
  }
  return h >>> 0;
}
