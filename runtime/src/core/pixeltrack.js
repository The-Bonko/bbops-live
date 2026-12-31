// bbops live — following details and shapes in a picture, without a model: the sums of the Point Tracker and the Blob
// Tracker (graph/pixeltrackers.js). No page and no video card here, so tools/pixeltrack.mjs can test it by itself.
//
// Both work on a small picture (some hundreds of pixels wide) and go from one picture to the next. They are plain sums
// on the processor, so the same pictures always give the same answer, on every computer and on both backends.
//
//   points   Lucas and Kanade: where did the 15 by 15 pixels around this place go? First on a coarse copy of the
//            picture and then on finer ones. Then the same sum back again: who does not end where it began is lost, and
//            so is a place that no longer looks like itself. What it looked like at first is kept, and how that lies in the
//            picture now (turned, larger, slanted): so an error does not add up. A lost one goes along with the others,
//            and is looked for.
//   blobs    what is over a threshold and hangs together, and which one of the picture before each of them was
//
// A place in here is counted in pixels of the small picture: 0 is the middle of the first one.

const R = 7, N = (2 * R + 1) ** 2; // half of the window of a point, and the pixels in it
export const MOST = 256; // points or blobs of one node

// ------------------------------------------------------------- pictures
export const levelsOf = (w, h) => Math.max(1, Math.min(6, Math.floor(Math.log2(Math.max(w, h) / 80)) + 1));
function half(a) {
  const w = a.w >> 1, h = a.h >> 1, d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, k = 2 * y * a.w; x < w; x++, k += 2) d[y * w + x] = (a.d[k] + a.d[k + 1] + a.d[k + a.w] + a.d[k + a.w + 1]) / 4;
  return { w, h, d };
}
// grey: 0 to 255, w x h of them.
export function pyramid(grey, w, h) {
  const p = [{ w, h, d: grey }];
  for (let i = 1, n = levelsOf(w, h); i < n && p[i - 1].w > 30 && p[i - 1].h > 30; i++) p.push(half(p[i - 1]));
  return p;
}
function at(a, x, y) {
  x = x < 0 ? 0 : x > a.w - 1.001 ? a.w - 1.001 : x; y = y < 0 ? 0 : y > a.h - 1.001 ? a.h - 1.001 : y;
  const i = x | 0, j = y | 0, f = x - i, g = y - j, k = j * a.w + i, d = a.d;
  return (d[k] * (1 - f) + d[k + 1] * f) * (1 - g) + (d[k + a.w] * (1 - f) + d[k + a.w + 1] * f) * g;
}
function patch(a, x, y, out = new Float32Array(N)) {
  for (let j = -R, k = 0; j <= R; j++) for (let i = -R; i <= R; i++) out[k++] = at(a, x + i, y + j);
  return out;
}
// 1: the same up to its brightness and contrast, 0: nothing alike.
function alike(p, q) {
  let a = 0, b = 0, s = 0, u = 0, v = 0;
  for (let i = 0; i < N; i++) { a += p[i]; b += q[i]; }
  a /= N; b /= N;
  for (let i = 0; i < N; i++) { const c = p[i] - a, d = q[i] - b; s += c * d; u += c * c; v += d * d; }
  return s / Math.sqrt((u + N) * (v + N)); // (N: a flat place is like nothing, whatever its noise)
}

// Where the place x, y of picture A went in picture B: into got, as x, y. False when there is no detail to hold on to.
const I = new Float32Array(N), DX = new Float32Array(N), DY = new Float32Array(N), got = [0, 0], back = [0, 0], T = new Float32Array(N);
function flow(A, B, x, y, out) {
  let u = 0, v = 0, ok = true;
  for (let l = A.length - 1; l >= 0; l--) {
    const a = A[l], b = B[l], s = 1 / (1 << l), px = (x + 0.5) * s - 0.5, py = (y + 0.5) * s - 0.5;
    let xx = 0, xy = 0, yy = 0, k = 0;
    if (l < A.length - 1) { u *= 2; v *= 2; }
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++, k++) {
      const cx = px + i, cy = py + j; I[k] = at(a, cx, cy);
      const gx = DX[k] = (at(a, cx + 1, cy) - at(a, cx - 1, cy)) / 2, gy = DY[k] = (at(a, cx, cy + 1) - at(a, cx, cy - 1)) / 2;
      xx += gx * gx; xy += gx * gy; yy += gy * gy;
    }
    const det = xx * yy - xy * xy, weak = (xx + yy - Math.sqrt((xx - yy) ** 2 + 4 * xy * xy)) / 2 / N;
    if (weak < 1.5) { if (l === 0) ok = false; continue; }
    for (let r = 0; r < 12; r++) {
      let p = 0, q = 0; k = 0;
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++, k++) { const e = at(b, px + i + u, py + j + v) - I[k]; p += e * DX[k]; q += e * DY[k]; }
      const du = -(yy * p - xy * q) / det, dv = -(xx * q - xy * p) / det;
      u += du; v += dv;
      if (du * du + dv * dv < 1e-4) break;
    }
  }
  out[0] = x + u; out[1] = y + v;
  return ok && Number.isFinite(u + v);
}

// What a place looks like, to find it back in later pictures however it is turned: its pixels, and which way each of them
// changes when it moves or is pulled out of shape. (The sums are those of "inverse compositional" Lucas and Kanade.)
function lookOf(a, x, y) {
  const d = patch(a, x, y), J = new Float32Array(N * 6), H = Array.from({ length: 6 }, () => new Float64Array(12));
  let mean = 0, dev = 0;
  for (const v of d) mean += v / N;
  for (const v of d) dev += (v - mean) ** 2;
  for (let j = -R, k = 0; j <= R; j++) for (let i = -R; i <= R; i++, k++) {
    const gx = (at(a, x + i + 1, y + j) - at(a, x + i - 1, y + j)) / 2, gy = (at(a, x + i, y + j + 1) - at(a, x + i, y + j - 1)) / 2;
    const row = [gx * i, gx * j, gy * i, gy * j, gx, gy]; J.set(row, k * 6);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) H[r][c] += row[r] * row[c];
  }
  // The other way round (Gauss and Jordan), or null when the place holds too little for it.
  let good = true;
  for (let r = 0; r < 6; r++) { H[r][r] += r < 4 ? 50 : 1; H[r][6 + r] = 1; }
  for (let c = 0; c < 6 && good; c++) {
    let p = c; for (let r = c + 1; r < 6; r++) if (Math.abs(H[r][c]) > Math.abs(H[p][c])) p = r;
    if (Math.abs(H[p][c]) < 1e-6) { good = false; break; }
    [H[c], H[p]] = [H[p], H[c]];
    const v = H[c][c]; for (let q = 0; q < 12; q++) H[c][q] /= v;
    for (let r = 0; r < 6; r++) if (r !== c) { const f = H[r][c]; if (f) for (let q = 0; q < 12; q++) H[r][q] -= f * H[c][q]; }
  }
  return { d, J, H: good ? Float64Array.from(H.flatMap((r) => [...r.slice(6)])) : null, mean, dev: Math.sqrt(dev) };
}
// The pixels around x, y, taken through m: [a, b, c, d], how the first look lies in the picture now.
function through(a, x, y, m, out) {
  for (let j = -R, k = 0; j <= R; j++) for (let i = -R; i <= R; i++) out[k++] = at(a, x + m[0] * i + m[1] * j, y + m[2] * i + m[3] * j);
  return out;
}
const STRAIGHT = [1, 0, 0, 1];
// The place of a look in this picture, exactly, from about x, y: { x, y, m, like } or null when it runs away.
function settle(a, look, x, y, m) {
  if (!look.H) return null;
  let [p, q, r, s] = m, u = x, v = y;
  const g = new Float64Array(6), W = T;
  for (let n = 0; n < 12; n++) {
    through(a, u, v, [p, q, r, s], W);
    let mean = 0, dev = 0; for (let i = 0; i < N; i++) mean += W[i]; mean /= N; for (let i = 0; i < N; i++) dev += (W[i] - mean) ** 2;
    const k = look.dev / Math.max(Math.sqrt(dev), 1e-3);
    g.fill(0);
    for (let i = 0; i < N; i++) { const e = (W[i] - mean) * k + look.mean - look.d[i], o = i * 6; for (let c = 0; c < 6; c++) g[c] += e * look.J[o + c]; }
    const z = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 6; i++) for (let c = 0; c < 6; c++) z[i] += look.H[i * 6 + c] * g[c];
    // What was found is a step of the look; the way back of it is one of the picture.
    const A = 1 + z[0], B = z[1], C = z[2], D = 1 + z[3], det = A * D - B * C; if (!(det > 0.2 && det < 5)) return null;
    const ia = D / det, ib = -B / det, ic = -C / det, id = A / det, ix = -(ia * z[4] + ib * z[5]), iy = -(ic * z[4] + id * z[5]);
    u += p * ix + q * iy; v += r * ix + s * iy;
    [p, q, r, s] = [p * ia + q * ic, p * ib + q * id, r * ia + s * ic, r * ib + s * id];
    if (ix * ix + iy * iy < 1e-4 && Math.abs(z[0]) + Math.abs(z[1]) + Math.abs(z[2]) + Math.abs(z[3]) < 4e-3) break;
  }
  const size = p * s - q * r;
  if (!(size > 0.15 && size < 7) || Math.hypot(u - x, v - y) > 2.5) return null;
  return { x: u, y: v, m: [p, q, r, s], like: alike(through(a, u, v, [p, q, r, s], W), look.d) };
}

// How well a place can be followed: a corner well, an edge or a flat wall not. At a coarse size, for every pixel.
function corners(a) {
  const { w, h, d } = a, n = w * h, W1 = w + 1, ix = new Float64Array(W1 * (h + 1)), iy = new Float64Array(W1 * (h + 1)), im = new Float64Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) { let sx = 0, sy = 0, sm = 0; for (let x = 0; x < w; x++) {
    const k = y * w + x, gx = x > 0 && x < w - 1 ? d[k + 1] - d[k - 1] : 0, gy = y > 0 && y < h - 1 ? d[k + w] - d[k - w] : 0, o = (y + 1) * W1 + x + 1;
    sx += gx * gx; sy += gy * gy; sm += gx * gy; ix[o] = ix[o - W1] + sx; iy[o] = iy[o - W1] + sy; im[o] = im[o - W1] + sm;
  } }
  const out = new Float32Array(n), r = 3, box = (t, x, y) => t[(y + r + 1) * W1 + x + r + 1] - t[(y - r) * W1 + x + r + 1] - t[(y + r + 1) * W1 + x - r] + t[(y - r) * W1 + x - r];
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) { const a1 = box(ix, x, y), b1 = box(iy, x, y), c1 = box(im, x, y); out[y * w + x] = (a1 + b1 - Math.sqrt((a1 - b1) ** 2 + 4 * c1 * c1)) / 2; }
  return { w, h, d: out };
}
// The best places in a picture: details, at least "apart" pixels from each other and from "taken".
export function findCorners(A, { many, apart, mask = null, taken = [] }) {
  const l = A.length > 1 && A[0].w > 400 ? 1 : 0, s = 1 << l, c = corners(A[l]), edge = Math.ceil((R + 2) / s), list = [];
  let top = 0;
  for (const v of c.d) if (v > top) top = v;
  const least = Math.max(top * 0.01, 600);
  for (let y = edge; y < c.h - edge; y++) for (let x = edge; x < c.w - edge; x++) {
    const k = y * c.w + x, v = c.d[k];
    if (v < least || v < c.d[k - 1] || v < c.d[k + 1] || v < c.d[k - c.w] || v < c.d[k + c.w]) continue;
    const fx = (x + 0.5) * s - 0.5, fy = (y + 0.5) * s - 0.5;
    if (mask && mask[Math.round(fy) * A[0].w + Math.round(fx)] < 0.5) continue;
    list.push([v, fx, fy]);
  }
  list.sort((p, q) => q[0] - p[0] || p[2] - q[2] || p[1] - q[1]);
  const near = [...taken], out = [], d2 = apart * apart;
  for (const [, x, y] of list) {
    if (out.length >= many) break;
    if (near.some((t) => (t[0] - x) ** 2 + (t[1] - y) ** 2 < d2)) continue;
    near.push([x, y]); out.push([x, y]);
  }
  return out;
}
// The detail nearest to where someone clicked: the strongest corner within a few pixels.
export function snap(A, x, y, reach = 4) {
  const a = A[0]; let best = -1, bx = x, by = y;
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
    let xx = 0, xy = 0, yy = 0;
    for (let q = -4; q <= 4; q++) for (let p = -4; p <= 4; p++) { const cx = x + i + p, cy = y + j + q, u = at(a, cx + 1, cy) - at(a, cx - 1, cy), v = at(a, cx, cy + 1) - at(a, cx, cy - 1); xx += u * u; xy += u * v; yy += v * v; }
    const s = (xx + yy - Math.sqrt((xx - yy) ** 2 + 4 * xy * xy)) * (1 - Math.hypot(i, j) / (3 * reach + 1));
    if (s > best) { best = s; bx = x + i; by = y + j; }
  }
  return [bx, by];
}

// ------------------------------------------------------------- points
// How a group moved: the turn, the size and the way that brings the places [x, y] on to [u, v] best. list: [x, y, u, v].
// As { a, b, x, y }: u = a x - b y + x', v = b x + a y + y'. One place only gives a way.
export function similar(list) {
  const n = list.length;
  if (!n) return null;
  let mx = 0, my = 0, mu = 0, mv = 0, c = 0, s = 0, q = 0;
  for (const [x, y, u, v] of list) { mx += x / n; my += y / n; mu += u / n; mv += v / n; }
  for (const [x, y, u, v] of list) { const ax = x - mx, ay = y - my, bx = u - mu, by = v - mv; c += ax * bx + ay * by; s += ax * by - ay * bx; q += ax * ax + ay * ay; }
  const a = q > 1e-9 ? c / q : 1, b = q > 1e-9 ? s / q : 0;
  return { a, b, x: mu - a * mx + b * my, y: mv - b * mx - a * my };
}
const put = (m, x, y) => [m.a * x - m.b * y + m.x, m.b * x + m.a * y + m.y];
export function backwards(m) { const d = m.a * m.a + m.b * m.b || 1e-9, a = m.a / d, b = -m.b / d; return { a, b, x: -(a * m.x - b * m.y), y: -(b * m.x + a * m.y) }; }
export const SAME = { a: 1, b: 0, x: 0, y: 0 };

// The movement of all points together since the first picture. Every point remembers where it was in that picture (or
// would have been), so an error does not add up. points: [{ on, id, x, y }] around the middle, in any unit.
export function createMotion() {
  const homes = new Map(); let m = SAME;
  return (points, look = false) => { // look: say how they moved, and remember nothing
    const now = points.filter((p) => p.on), known = now.filter((p) => homes.has(p.id));
    let list = known.map((p) => [...homes.get(p.id), p.x, p.y]);
    let m2 = m;
    if (list.length) {
      let fit = similar(list);
      // Who goes its own way (someone who walks through the picture) does not count.
      for (let r = 0; r < 3 && list.length > 4; r++) {
        const off = list.map(([x, y, u, v]) => { const [p, q] = put(fit, x, y); return Math.hypot(p - u, q - v); }), mid = [...off].sort((a, b) => a - b)[off.length >> 1];
        const rest = list.filter((_, i) => off[i] <= Math.max(mid * 3, 1e-6));
        if (rest.length === list.length || rest.length < 3) break;
        list = rest; fit = similar(list);
      }
      m2 = fit;
    }
    if (look) return m2;
    m = m2;
    const to = backwards(m);
    for (const p of now) if (!homes.has(p.id)) homes.set(p.id, put(to, p.x, p.y));
    return m;
  };
}

// How the others moved, for one that is lost. Who does not go along with the rest does not count, and a turn or a size only
// does when they lie far enough apart: from two places side by side a hair of an error would throw it out of the picture.
function together(list, w) {
  for (let n = 0; n < 3 && list.length > 2; n++) {
    const mid = (i) => list.map((q) => q[i + 2] - q[i]).sort((a, b) => a - b)[list.length >> 1], mx = mid(0), my = mid(1);
    let m = similar(list); if (n === 0) m = { a: 1, b: 0, x: mx, y: my };
    const off = list.map(([x, y, u, v]) => { const [p, q] = put(m, x, y); return Math.hypot(p - u, q - v); }), most = Math.max([...off].sort((a, b) => a - b)[off.length >> 1] * 4, w / 200);
    const rest = list.filter((_, i) => off[i] <= most);
    if (rest.length === list.length && n) break;
    if (rest.length < 2) break;
    list = rest;
  }
  const n = list.length, mean = (i) => list.reduce((t, q) => t + q[i], 0) / n, cx = mean(0), cy = mean(1), wide = Math.sqrt(list.reduce((t, q) => t + (q[0] - cx) ** 2 + (q[1] - cy) ** 2, 0) / n);
  return n > 2 && wide > w / 16 ? similar(list) : { a: 1, b: 0, x: mean(2) - cx, y: mean(3) - cy };
}
// Something that is lost goes on a little as it went, slower and slower, never far, and not out of the picture. One wild step
// right before it was lost says nothing: it goes no faster than it did in the last quarter of a second.
const pace = (t, dx, dy, dt) => { if (!(dt > 0)) return; /* (the same step read again: nothing moved) */ const part = 1 - Math.exp(-dt / 0.25); t.sx += (dx / dt - t.sx) * part; t.sy += (dy / dt - t.sy) * part; };
function coast(t, dt, w, h) {
  const most = Math.hypot(t.sx, t.sy) * dt * 1.25, now = Math.hypot(t.vx, t.vy), part = now > most ? most / now : 1, slow = Math.exp(-dt / 0.3);
  t.vx *= part; t.vy *= part;
  const x = t.x + t.vx, y = t.y + t.vy; t.gone += Math.hypot(t.vx, t.vy); t.vx *= slow; t.vy *= slow;
  if (t.gone > w * 0.1 || x < 0 || y < 0 || x > w - 1 || y > h - 1) { t.vx = t.vy = 0; return; }
  t.x = x; t.y = y;
}

// The state of a Point Tracker. A slot: { id, x, y, vx, vy, on: it is held, begun, look, recent, lost: seconds, seen: 0 to 1, age }.
export const noPoints = (n) => ({ prev: null, w: 0, h: 0, next: 1, turn: 0, slots: Array.from({ length: n }, () => empty()) });
const empty = () => ({ id: 0, x: 0, y: 0, vx: 0, vy: 0, on: false, begun: false, look: null, recent: null, m: STRAIGHT, since: 0, lost: 0, seen: 0, age: 0, apart: 0, sx: 0, sy: 0, gone: 0 });
export const copyPoints = (s) => ({ ...s, slots: s.slots.map((t) => ({ ...t })) });

function begin(s, i, A, x, y, id) {
  const look = lookOf(A[0], x, y);
  s.slots[i] = { ...empty(), id, x, y, on: true, begun: true, look, recent: look.d, seen: 1 };
}

// One picture further. A: its pyramid. o: { dt: seconds since the picture before, hold, fade, match, how: 'by hand', 'found' or
// 'wired in', seeds: per slot [x, y] or null (not yet), again: slots that begin at their seed whatever they do, mask, apart }
export function nextPoints(s, A, o) {
  const [w, h] = [A[0].w, A[0].h], k = w / 320, B = s.prev;
  s.turn++;
  // Another size of picture: every place goes along, and looks new.
  if (B && (s.w !== w || s.h !== h)) { for (const t of s.slots) if (t.begun) { t.x = (t.x + 0.5) / s.w * w - 0.5; t.y = (t.y + 0.5) / s.h * h - 0.5; t.look = lookOf(A[0], t.x, t.y); t.recent = t.look.d; t.m = STRAIGHT; } }
  const same = B && s.w === w && s.h === h;
  const was = s.slots.map((t) => [t.x, t.y]), inside = (x, y) => x > 3 && y > 3 && x < w - 4 && y < h - 4;
  if (same) for (const t of s.slots) {
    if (!t.on) continue;
    let good = flow(B, A, t.x, t.y, got) && inside(got[0], got[1]);
    if (good) { flow(A, B, got[0], got[1], back); good = Math.hypot(back[0] - t.x, back[1] - t.y) < 0.7 * Math.max(1, k); }
    if (good) {
      const own = settle(A[0], t.look, got[0], got[1], t.m);
      if (own && own.like > 0.8) { got[0] = own.x; got[1] = own.y; t.m = own.m; }
      // What bends (a face, a flag) is not its first look turned: then it has to look like itself a moment ago.
      const last = alike(patch(A[0], got[0], got[1], T), t.recent);
      good = (own?.like || 0) > o.match || last > 0.5 + o.match / 2;
      // A step quite unlike the one before: then it has to be the very same detail, and not one that looks a bit like it.
      if (good && Math.hypot(got[0] - t.x - t.vx, got[1] - t.y - t.vy) > 12 * Math.max(1, k)) good = (own?.like || 0) > Math.max(0.85, o.match);
      if (good && ++t.since >= 8 && last > 0.85) { t.recent = T.slice(); t.since = 0; }
      // Much larger or smaller than at first: from here on this is what it looks like.
      if (good && own && own.like > 0.85 && inside(got[0], got[1])) { const size = own.m[0] * own.m[3] - own.m[1] * own.m[2]; if (size > 2.2 || size < 0.45) { t.look = lookOf(A[0], got[0], got[1]); t.m = STRAIGHT; } }
    }
    if (good) { pace(t, got[0] - t.x, got[1] - t.y, o.dt); t.gone = 0; t.vx = got[0] - t.x; t.vy = got[1] - t.y; t.x = got[0]; t.y = got[1]; t.age += o.dt; }
    else { t.on = false; t.lost = 0; }
  }
  // How the others moved, for a point that is lost: only when it moved with them while it was there.
  const pairs = s.slots.map((t, i) => (t.on && same ? [...was[i], t.x, t.y] : null)), all = pairs.filter(Boolean);
  const others = (i) => together(pairs[i] ? all.filter((p) => p !== pairs[i]) : all, w);
  const crowd = all.length > 24 ? together(all, w) : null; // (with this many one point more or less says nothing)
  let looks = 6; // how many lost ones are looked for in one picture
  for (let n = 0; n < s.slots.length; n++) {
    const i = (n + s.turn) % s.slots.length, t = s.slots[i];
    if (!t.begun) continue;
    if (t.on) {
      if (all.length > 2) { const m = crowd || others(i), [x, y] = put(m, ...was[i]); t.apart += (Math.hypot(x - t.x, y - t.y) - t.apart) * 0.1; }
      continue;
    }
    t.lost += o.dt;
    const inTime = t.lost <= o.hold + 1e-6;
    const along = all.length > 1 && t.apart < 1.2 * k;
    if (along) { const g = crowd || others(i), m = t.m; [t.x, t.y] = put(g, t.x, t.y); if (all.length > 2) t.m = [g.a * m[0] - g.b * m[2], g.a * m[1] - g.b * m[3], g.b * m[0] + g.a * m[2], g.b * m[1] + g.a * m[3]]; }
    else if (inTime) coast(t, o.dt, w, h);
    if (looks <= 0) continue;
    const seed = o.seeds?.[i], home = t.seen <= 0 && seed && s.turn % 8 === i % 8; // later also where it began: the film is at its start again
    const [cx, cy] = home ? seed : [t.x, t.y];
    if (cx < 1 || cy < 1 || cx > w - 2 || cy > h - 2) continue;
    looks--;
    const reach = Math.round((along ? 5 : 9) * Math.max(1, k)), step = k > 1.5 ? 2 : 1;
    let best = 0, bx = 0, by = 0;
    const m = home ? STRAIGHT : t.m, see = (x, y) => { const v = alike(through(A[0], x, y, m, T), t.look.d); if (v > best) { best = v; bx = x; by = y; } };
    for (let y = -reach; y <= reach; y += step) for (let x = -reach; x <= reach; x += step) see(cx + x, cy + y);
    if (step > 1) { const [mx, my] = [bx, by]; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y) see(mx + x, my + y); }
    if (best < 0.75 || !inside(bx, by)) continue;
    const own = settle(A[0], t.look, bx, by, m);
    // (the longer it was away, the surer it has to be)
    if (own && own.like > (inTime ? 0.86 : 0.92) && inside(own.x, own.y)) { t.x = own.x; t.y = own.y; t.m = own.m; t.vx = t.vy = t.sx = t.sy = 0; t.on = true; t.lost = 0; t.since = 0; t.recent = patch(A[0], t.x, t.y); }
  }
  // Who begins now.
  if (o.how === 'found') {
    s.slots.forEach((t, i) => { if (t.begun && !t.on && t.lost > o.hold + o.fade) s.slots[i] = empty(); });
    const free = s.slots.flatMap((t, i) => (t.begun ? [] : [i]));
    if (free.length && (!same || s.turn % 6 === 0)) {
      const places = findCorners(A, { many: free.length, apart: o.apart, mask: o.mask, taken: s.slots.filter((t) => t.begun).map((t) => [t.x, t.y]) });
      places.forEach(([x, y], n) => { begin(s, free[n], A, x, y, s.next++); if (same) s.slots[free[n]].seen = 0; });
    }
  } else (o.seeds || []).forEach((q, i) => {
    const t = s.slots[i];
    if (!t || !q) return;
    const over = o.how === 'wired in' && t.begun && !t.on && t.lost > o.hold + o.fade; // lost for good: back to the point that is wired in
    if ((!t.begun || over || o.again?.has(i)) && inside(...q)) begin(s, i, A, q[0], q[1], i + 1);
  });
  for (const t of s.slots) {
    if (!t.begun) { t.seen = 0; continue; }
    const up = t.on || t.lost <= o.hold + 1e-6, by = o.dt / Math.max(up ? Math.min(o.fade, 0.15) : o.fade, 1e-3);
    t.seen = Math.min(1, Math.max(0, t.seen + (up ? by : -by)));
  }
  s.prev = A; s.w = w; s.h = h;
  return s;
}

// ------------------------------------------------------------- blobs
// What hangs together in a picture of numbers. value: 0 to 1, w x h of them. As boxes [{ x, y (middle), w, h, area }].
export function blobsIn(value, w, h, { threshold, least = 0, most = Infinity, join = 0 }) {
  const label = new Int32Array(w * h), up = [0], find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    if (!(value[k] >= threshold)) continue;
    let l = 0;
    for (const n of [x ? label[k - 1] : 0, y && x ? label[k - w - 1] : 0, y ? label[k - w] : 0, y && x < w - 1 ? label[k - w + 1] : 0]) if (n) { const r = find(n); if (!l) l = r; else if (r !== l) { const a = Math.min(l, r), b = Math.max(l, r); up[b] = a; l = a; } }
    if (!l) { l = up.length; up.push(l); }
    label[k] = l;
  }
  const all = new Map();
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) if (label[k]) {
    const r = find(label[k]), b = all.get(r);
    if (!b) all.set(r, { x0: x, x1: x, y0: y, y1: y, area: 1 });
    else { b.area++; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y > b.y1) b.y1 = y; }
  }
  let list = [...all.values()];
  if (join > 0) { // parts that lie near each other are one thing
    list = list.filter((b) => b.area > 2);
    for (let again = true; again && list.length < 2000;) {
      again = false;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) - 1 > join || Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) - 1 > join) continue;
        list[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), area: a.area + b.area };
        list.splice(j--, 1); again = true;
      }
    }
  }
  return list.filter((b) => b.area >= least && b.area <= most).map((b) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1, area: b.area }))
    .sort((a, b) => b.area - a.area || a.y - b.y || a.x - b.x);
}

// The state of a Blob Tracker. A slot: { id, x, y, w, h, area, vx, vy, on, lost, seen, age }.
const nobody = () => ({ id: 0, x: 0, y: 0, w: 0, h: 0, area: 0, vx: 0, vy: 0, on: false, begun: false, lost: 0, seen: 0, age: 0, sx: 0, sy: 0, gone: 0 });
export const noBlobs = (n) => ({ next: 1, w: 0, h: 0, ground: null, slots: Array.from({ length: n }, nobody) });
export const copyBlobs = (s) => ({ ...s, ground: s.ground, slots: s.slots.map((t) => ({ ...t })) });

// What moves: how much every place differs from what it mostly is. forget: how many seconds until what stands still is a part of that.
export function against(s, value, dt, forget) {
  const n = value.length, out = new Float32Array(n), old = s.ground, part = 1 - Math.exp(-dt / Math.max(forget, 1e-3));
  if (!old || old.length !== n) { s.ground = Float32Array.from(value); return out; }
  const ground = new Float32Array(n); // (a new one: a copy of the state keeps its own)
  let other = 0;
  for (let i = 0; i < n; i++) { const d = value[i] - old[i]; out[i] = d < 0 ? -d : d; if (out[i] > 0.1) other++; ground[i] = old[i] + d * part; }
  // Nearly all of it at once: a camera that begins, a light that goes on, a cut. That is another background, and nothing moved.
  if (other > n * 0.7) { s.ground = Float32Array.from(value); return out.fill(0); }
  s.ground = ground;
  return out;
}

// One picture further. found: the boxes of blobsIn. o: { dt, hold, fade, far: how far one can go in a picture, smooth }
export function nextBlobs(s, found, w, h, o) {
  if (s.w && (s.w !== w || s.h !== h)) for (const t of s.slots) { t.x = (t.x + 0.5) / s.w * w - 0.5; t.w *= w / s.w; t.y = (t.y + 0.5) / s.h * h - 0.5; t.h *= h / s.h; }
  s.w = w; s.h = h;
  // Speeds are per picture, and live the one picture comes sooner than the other.
  const more = s.dt ? Math.min(4, o.dt / s.dt) : 1; s.dt = o.dt;
  if (more !== 1) for (const t of s.slots) { t.vx *= more; t.vy *= more; }
  // First who is who, the nearest pair before the others, and only then who still fits: so nobody loses its number to a larger one.
  const pairs = [];
  s.slots.forEach((t, i) => { if (t.begun) found.forEach((b, j) => {
    const off = Math.hypot(b.x - t.x - t.vx, b.y - t.y - t.vy), size = Math.min(b.area, t.area) / Math.max(b.area, t.area, 1e-9), far = o.far + Math.max(t.w, t.h) * 0.25 + (t.on ? 0 : o.far * Math.min(2, t.lost * 4));
    if (off <= far && size > 0.12) pairs.push([off / far + (1 - size) * 0.35, i, j]);
  }); });
  pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const mine = new Map(), used = new Set();
  for (const [, i, j] of pairs) if (!mine.has(i) && !used.has(j)) { mine.set(i, j); used.add(j); }
  s.slots.forEach((t, i) => {
    if (!t.begun) return;
    const b = found[mine.get(i)];
    if (b) {
      // Calm at rest, and it goes on as it went, so what moves evenly is not behind (an alpha-beta filter).
      const ax = t.x + t.vx, ay = t.y + t.vy, dx = b.x - ax, dy = b.y - ay, off = Math.hypot(dx, dy) / h, glide = (sm) => (o.smooth > 0 ? 1 - Math.exp(-o.dt * (1 + off * 60) / (sm * 0.25)) : 1), p = glide(o.smooth), q = glide(o.smooth * 1.5), turn = Math.min(0.4, p * p / (2 - p));
      pace(t, ax + dx * p - t.x, ay + dy * p - t.y, o.dt); t.gone = 0;
      t.x = ax + dx * p; t.y = ay + dy * p; t.vx += dx * turn; t.vy += dy * turn;
      t.w += (b.w - t.w) * q; t.h += (b.h - t.h) * q; t.area += (b.area - t.area) * q; t.on = true; t.lost = 0; t.age += o.dt;
    } else {
      t.on = false; t.lost += o.dt;
      if (t.lost <= o.hold + 1e-6) coast(t, o.dt, w, h);
      if (t.lost > o.hold + o.fade) s.slots[i] = nobody();
    }
  });
  const rest = found.filter((_, j) => !used.has(j));
  s.slots.forEach((t, i) => { if (!t.begun && rest.length) { const b = rest.shift(); s.slots[i] = { ...nobody(), ...b, id: s.next++, on: true, begun: true }; } });
  for (const t of s.slots) if (t.begun) { const up = t.on || t.lost <= o.hold + 1e-6; t.seen = Math.min(1, Math.max(0, t.seen + (up ? 1 : -1) * o.dt / Math.max(o.fade, 1e-3))); }
  return s;
}
