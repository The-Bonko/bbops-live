// bbops live — the strokes of a Sculpt (modelling step 3): what a hand or an agent did to the clay, as data.
//
// A stroke is what one drag of a brush did: the brush, its radius and strength, and the places it went over, each with
// the pressure of the pen and the time since the stroke began. The brushes:
//
//   add       clay grows out of the surface, a soft ball at every dab       (invert: carve)
//   carve     clay is taken out                                              (invert: add)
//   smooth    the surface goes towards the mean around it
//   inflate   the surface swells out along itself, as if blown up           (invert: it shrinks in)
//   pinch     the clay around the path is pulled in towards it, a crease    (invert: pushed away)
//   flatten   the surface goes towards the plane that it has at each dab
//   groove    a thin sharp cut along the path                               (invert: a thin ridge)
//   drag      the clay at the first place goes along to the last, as a hand pulls it
//
// "invert" (Ctrl in the workspace) turns a brush round; "mirror": "x" makes every dab twice, the second on the other side
// of the middle of the canvas (the mirror plane of a Model). The places lie on the
// surface, in the space of the object (a Model counts 1 unit as 1 cm), so a stroke stays where it was made when the clay
// moves, and an agent can write one as a curve. Nothing here knows of pixels or of the screen.
//
// The clay is kept as bricks of 8 x 8 x 8 distances around its surface (tools/phone/sculpt.html measures what they cost):
// a stroke becomes dabs, balls along its path, and only the bricks the dabs reach are worked out again. A change upstream
// (the volume that goes in) replays every stroke, in order. The sums here are the same as in the kernels, so a test in Node
// can check what a brick should hold.
//
//   strokeOf(s)                    a stroke as it is kept: checked, rounded, with defaults
//   dabsOf(stroke, spacing?)       its dabs: [x, y, z, radius, strength], one every quarter radius along the path
//   strokeFromCurve(points, brush) a stroke from a list of places (what an agent writes): pressure 1, a time per place
//   bricksOf(dabs, brick, at?)     the bricks the dabs reach: "x,y,z" of every brick of size brick (at: the corner of brick 0)
//   brushed(d, p, dabs, brush, near?)   the distance at p after the dabs, from d before them (near: the distance there for "smooth")
//   sculptAt(p, base, strokes)     the distance at p of the clay after every stroke (for tests: a brute-force reference)

export const BRUSHES = ['add', 'carve', 'smooth', 'inflate', 'pinch', 'flatten', 'groove', 'drag'];
// The brushes that read the clay around a place, not only at it: they come after the others of their group (packDabs).
export const NEAR_BRUSHES = ['smooth', 'pinch', 'flatten', 'drag'];
const round = (v, k = 1000) => Math.round(v * k) / k;

export function strokeOf(s = {}) {
  const brush = BRUSHES.includes(s.brush) ? s.brush : 'add';
  const radius = Math.max(0.05, +s.radius || 2), strength = Math.min(1, Math.max(0, s.strength ?? 0.5));
  const points = (s.points || []).filter((q) => Array.isArray(q) && q.length >= 3 && q.slice(0, 3).every(Number.isFinite))
    .map((q, i) => [round(q[0]), round(q[1]), round(q[2]), round(Math.min(1, Math.max(0, q[3] ?? 1)), 100), round(Number.isFinite(q[4]) ? q[4] : i / 60, 1000)]);
  return { brush, radius: round(radius, 100), strength: round(strength, 100), points, ...(s.invert ? { invert: true } : null), ...(s.mirror === 'x' ? { mirror: 'x' } : null) };
}

// One dab every quarter of a radius along the path, its radius and strength times the pressure there. A stroke of one
// place is one dab. A drag is two: where it took hold and where it let go. With mirror, the dabs on the other side come
// after them (x in % of the canvas width: 100 - x).
export function dabsOf(stroke, spacing = 0.25) {
  const s = strokeOf(stroke), out = [];
  const dab = (q) => out.push([q[0], q[1], q[2], s.radius * (0.35 + 0.65 * q[3]), s.strength * q[3]]);
  if (s.points.length && s.brush === 'drag') { dab(s.points[0]); dab([...s.points[s.points.length - 1].slice(0, 3), s.points[0][3]]); }
  else alongPath(s, spacing, dab);
  return s.mirror === 'x' ? [...out, ...out.map(([x, ...rest]) => [round(100 - x), ...rest])] : out;
}
function alongPath(s, spacing, dab) {
  const out = [], step = Math.max(0.01, s.radius * spacing);
  if (!s.points.length) return out;
  dab(s.points[0]);
  let left = step;
  for (let i = 1; i < s.points.length; i++) {
    const a = s.points[i - 1], b = s.points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    let t = 0;
    while (len > 0 && t + left <= len) {
      t += left; left = step;
      const f = t / len; dab(a.map((v, k) => v + (b[k] - v) * f));
    }
    left -= len - t;
  }
  return out;
}

export function strokeFromCurve(points, brush = {}) {
  return strokeOf({ ...brush, points: (points || []).map((q, i) => [q[0], q[1], q[2], q[3] ?? 1, i / 60]) });
}

// The bricks within reach of the dabs: every brick whose box comes nearer to a dab than its radius.
export function bricksOf(dabs, brick, at = [0, 0, 0]) {
  const out = new Set();
  for (const [x, y, z, r] of dabs) {
    const lo = [x - r, y - r, z - r].map((v, k) => Math.floor((v - at[k]) / brick)), hi = [x + r, y + r, z + r].map((v, k) => Math.floor((v - at[k]) / brick));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
      const box = [[i, x], [j, y], [k, z]].map(([n, v], a) => Math.max(at[a] + n * brick - v, 0, v - (at[a] + (n + 1) * brick)));
      if (Math.hypot(...box) <= r) out.add(`${i},${j},${k}`);
    }
  }
  return out;
}

const smin = (a, b, k) => { const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
// The distance at p after the dabs. add: the clay grows a smooth ball out of the surface; carve: it takes one out;
// smooth: the distance goes towards the mean around it (near, worked out by the caller from the distances beside p).
// (inflate, groove: as the kernels; pinch, flatten and drag read the clay around p, which only the kernels have)
const fall = (far, r) => { const f = Math.min(1, Math.max(0, 1 - far / r)); return f * f * (3 - 2 * f); };
export function brushed(d, p, dabs, brush, near = d, invert = false) {
  let e = d;
  for (const [x, y, z, r, s] of dabs) {
    const far = Math.hypot(p[0] - x, p[1] - y, p[2] - z), ball = far - r * s, k = r * 0.5;
    if (s <= 0) continue;
    if (brush === 'add' || brush === 'carve') e = (brush === 'carve') !== invert ? -smin(-e, ball, k) : smin(e, ball, k);
    else if (brush === 'inflate') e -= (invert ? -1 : 1) * s * fall(far, r) * r * 0.25;
    else if (brush === 'groove') { const thin = far - r * 0.3 * s, k2 = r * 0.12; e = invert ? smin(e, thin, k2) : -smin(-e, thin, k2); }
    else if (brush === 'smooth') { const w = Math.max(0, 1 - far / r) * s; e += (near - e) * w; }
  }
  return e;
}

// The clay at p after every stroke, worked out from scratch: base(p) is the distance of the volume that goes in. Smooth
// takes the mean of the six places one step (a tenth of its radius) beside p, each after the strokes before it.
export function sculptAt(p, base, strokes) {
  const at = (q, n) => {
    let d = base(q);
    for (let i = 0; i < n; i++) {
      const s = strokeOf(strokes[i]), dabs = dabsOf(s);
      if (!NEAR_BRUSHES.includes(s.brush)) { d = brushed(d, q, dabs, s.brush, d, !!s.invert); continue; }
      if (s.brush !== 'smooth') continue; // (pinch, flatten, drag: only in the kernels)
      const h = s.radius * 0.1, six = [[h, 0, 0], [-h, 0, 0], [0, h, 0], [0, -h, 0], [0, 0, h], [0, 0, -h]];
      const near = six.reduce((sum, o) => sum + at(q.map((v, k) => v + o[k]), i), 0) / 6;
      d = brushed(d, q, dabs, 'smooth', near);
    }
    return d;
  };
  return at(p, strokes.length);
}

// ------------------------------------------------------------------ as the kernels read them
// The strokes of a Sculpt are kept in its slider "strokes", one stroke a line as JSON. The runtime (core/sculpts.js) puts
// their dabs in the grid "sculpt_<id>": DAB_ACROSS dabs a row, two cells each: (x, y, z, radius) and (strength, brush,
// stroke, invert), with the brush as its place in BRUSHES and the stroke counted from 0.
//
// The strokes go in their order: a smooth works on the clay as the strokes before it left it. So the dabs come in groups,
// each a run of brushes that work at a place (add, carve, inflate, groove) and then the run of those that read around it
// (NEAR_BRUSHES: smooth, pinch, flatten, drag) after it, and the kernels work a group out at a time: first the ones at a
// place, then the others on that (sculpt.js). Below, "smooth" stands for all of NEAR_BRUSHES. The last row of the grid holds where each group begins and
// ends, (first dab, dab after the last, 0, 0) a cell. There is room for GROUPS: the strokes after that all go in the last
// group (its adds and carves first, then its smooths). Two smooths in a row are one group: they read the same clay.
export const DAB_ACROSS = 512;
export const GROUPS = 16;
export const dabGrid = (most) => [DAB_ACROSS * 2, Math.max(1, Math.ceil(most / DAB_ACROSS)) + 1];
export const strokesOf = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { try { return strokeOf(JSON.parse(l)); } catch { return null; } }).filter((s) => s && s.points.length);
export const strokesText = (strokes) => strokes.map((s) => JSON.stringify(strokeOf(s))).join('\n');
// The dabs of every stroke, in order, as the grid holds them; count: how many there are (at most "most"); groups: how
// many groups there are (at least 1, at most GROUPS).
export function packDabs(text, most) {
  const [w, rows] = dabGrid(most), data = new Float32Array(w * rows * 4), table = [];
  let n = 0, was = 'smooth';
  strokesOf(text).forEach((s, k) => {
    const smooth = NEAR_BRUSHES.includes(s.brush), from = n;
    for (const [x, y, z, r, f] of dabsOf(s)) {
      if (n >= most) break;
      data.set([x, y, z, r, f, BRUSHES.indexOf(s.brush), k, s.invert ? 1 : 0], n * 8); n++;
    }
    if (n === from) return;
    // (a new group where an add or a carve comes after a smooth, while there is room)
    if (!smooth && was === 'smooth' && table.length < GROUPS) table.push([from, n]);
    else if (table.length) table[table.length - 1][1] = n;
    else table.push([from, n]);
    was = smooth ? 'smooth' : 'add';
  });
  if (!table.length) table.push([0, 0]);
  table.forEach(([lo, hi], j) => data.set([lo, hi, 0, 0], ((rows - 1) * w + j) * 4));
  return { data, count: n, rows, groups: table.length };
}

// ------------------------------------------------------------------ the clay on the processor, for the hand
// Where the surface of the clay is, for the ring of the brush in the workspace (studio/modelspace.js): the dabs of every
// stroke in the space of the Model (studio/modelparts.js: x and y from the middle, all in % of the canvas height, wh the
// width over the height), and the distance at Q with every add, carve, inflate and groove on base(Q). Smooth, pinch,
// flatten and drag are left out: they read the clay around a place, and mostly move the surface by little.
export const clayDabs = (text, wh) => strokesOf(text).flatMap((s) => (NEAR_BRUSHES.includes(s.brush) ? [] : dabsOf(s).map(([x, y, z, r, f]) => [(x - 50) * wh, y - 50, z, r, f, s.brush, !!s.invert])));
export function clayAt(Q, base, dabs) {
  let d = base(Q);
  for (const [x, y, z, r, f, brush, invert] of dabs) {
    const far = Math.hypot(Q[0] - x, Q[1] - y, Q[2] - z);
    if (far - r > Math.abs(d) + r) continue; // (too far to change it)
    d = brushed(d, Q, [[x, y, z, r, f]], brush, d, invert);
  }
  return d;
}
// The first place along a ray (o, a direction d of length 1) where the clay is, between t0 and t1: { t, Q, N } or null.
export function clayHit(o, d, base, dabs, t0, t1) {
  let t = Math.max(0, t0);
  for (let i = 0; i < 160 && t < t1; i++) {
    const Q = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], s = clayAt(Q, base, dabs);
    if (s < 0.02) {
      const e = 0.05, g = [0, 1, 2].map((k) => { const a = [...Q], b = [...Q]; a[k] += e; b[k] -= e; return clayAt(a, base, dabs) - clayAt(b, base, dabs); }), l = Math.hypot(...g) || 1;
      return { t, Q, N: g.map((v) => v / l) };
    }
    t += Math.max(s * 0.8, 0.02);
  }
  return null;
}
