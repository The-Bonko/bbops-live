// bbops live — curves as ways to go along, for Follow Curve (graph/followcurve.js).
//
// Every path becomes a list of corners with the time at which it is passed. A path may bring those times itself
// ({ p, closed, times: [one per corner], soft: [one per piece, optional], walk: [from, to], optional }, as a Grid
// Route does); one that does not is walked at an even speed, and a unit of time is then 100 pixels.
//
// The table, as texels:
//   0             how many paths, the time of the longest, whether any has times of its own
//   1 + 2k        of path k: where its corners begin, how many there are, when it leaves and when it arrives
//   2 + 2k        its whole time
//   corner        x, y (CSS pixels), time, how it goes to the next: 0 even (or with a stop, "hop"), 1 always soft, -1 always even
//   corner + 1    the angle at the start and at the end of that piece, in radians

export const WAY_W = 256, WAY_ROWS = 512;
const UNIT = 100, MOST = WAY_W * WAY_ROWS;

// One path: { corners: [[x, y, time, kind, angle0, angle1]], walk }.
export function corners({ p, times, soft, walk }) {
  const list = [], bends = (p.length - 2) / 6;
  let sum = 0;
  for (let b = 0; b < bends; b++) {
    const o = b * 6, [x0, y0, ax, ay, bx, by, x1, y1] = p.slice(o, o + 8), dx = x1 - x0, dy = y1 - y0, chord = Math.hypot(dx, dy);
    const off = (x, y) => (chord > 1e-6 ? Math.abs((x - x0) * dy - (y - y0) * dx) / chord : Math.hypot(x - x0, y - y0));
    const t0 = times ? times[b] : null, t1 = times ? times[b + 1] : null, kind = soft?.[b] ? 1 : 0;
    // (straight: both handles on the line between its ends, and between them; a handle past an end turns the bend back)
    const within = (x, y) => { if (chord <= 1e-6) return true; const t = ((x - x0) * dx + (y - y0) * dy) / (chord * chord); return t >= -1e-6 && t <= 1 + 1e-6; };
    if (off(ax, ay) < 0.01 && off(bx, by) < 0.01 && within(ax, ay) && within(bx, by)) {
      list.push([x0, y0, t0 ?? sum, kind, ...(chord > 1e-6 ? [Math.atan2(dy, dx), Math.atan2(dy, dx)] : [NaN, NaN])]);
      sum += chord / UNIT;
      continue;
    }
    const at = (t) => { const u = 1 - t; return [u * u * u * x0 + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x1, u * u * u * y0 + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y1]; };
    const turn = (t) => { const u = 1 - t; let x = u * u * (ax - x0) + 2 * u * t * (bx - ax) + t * t * (x1 - bx), y = u * u * (ay - y0) + 2 * u * t * (by - ay) + t * t * (y1 - by);
      if (Math.abs(x) + Math.abs(y) < 1e-6) { x = t < 0.5 ? bx - x0 : x1 - ax; y = t < 0.5 ? by - y0 : y1 - ay; } return Math.atan2(y, x); };
    const guess = Math.hypot(ax - x0, ay - y0) + Math.hypot(bx - ax, by - ay) + Math.hypot(x1 - bx, y1 - by), n = Math.min(32, Math.max(4, Math.ceil(guess / 6)));
    const pts = Array.from({ length: n + 1 }, (_, i) => at(i / n)), far = [0];
    for (let i = 1; i <= n; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    for (let i = 0; i < n; i++) list.push([...pts[i], times ? t0 + (t1 - t0) * far[i] / Math.max(far[n], 1e-9) : sum + far[i] / UNIT, -1, turn(i / n), turn((i + 1) / n)]);
    sum += far[n] / UNIT;
  }
  list.push([p[p.length - 2], p[p.length - 1], times ? times[bends] ?? 0 : sum, 0, NaN, NaN]);
  // Where it stands still it keeps looking the way it came (or, at the start, the way it goes), and it never turns the long way round.
  let was = list.find((q) => Number.isFinite(q[4]))?.[4] ?? 0;
  for (const q of list) { if (!Number.isFinite(q[4])) q[4] = q[5] = was; const near = (a, b) => a - Math.round((a - b) / (2 * Math.PI)) * 2 * Math.PI; q[4] = near(q[4], was); q[5] = near(q[5], q[4]); was = q[5]; }
  return { corners: list, walk: walk || [list[0][2], list[list.length - 1][2]] };
}

// All of them: { rows, data, paths, left }. left: the paths there was no room for.
export function wayTable(shapes) {
  const paths = shapes.flatMap((s) => s.paths).map((q) => ({ ...corners(q), timed: !!q.times })), texels = [];
  let at = 1 + 2 * paths.length, many = 0;
  for (const q of paths) { if (at + q.corners.length * 2 > MOST) break; q.at = at; at += q.corners.length * 2; many++; }
  const rows = Math.ceil(Math.max(at, 1) / WAY_W), data = new Float32Array(rows * WAY_W * 4), put = (texel, v) => data.set(v, texel * 4), kept = paths.slice(0, many);
  const whole = (q) => q.corners[q.corners.length - 1][2];
  put(0, [many, Math.max(0, ...kept.map(whole)), kept.some((q) => q.timed) ? 1 : 0, 0]);
  kept.forEach((q, k) => {
    put(1 + 2 * k, [q.at, q.corners.length, ...q.walk]); put(2 + 2 * k, [whole(q), 0, 0, 0]);
    q.corners.forEach((v, i) => { put(q.at + 2 * i, v.slice(0, 4)); put(q.at + 2 * i + 1, [v[4], v[5], 0, 0]); });
  });
  return { rows, data, paths: many, left: paths.length - many };
}
