// bbops live — the outlines of the Shape node with corners: polygon, star, cross and gear.
//
// Every one of them is here twice, and the two must agree: as a distance in a kernel (CORNERS, WGSL) and as a path for
// the Curves nodes (cornered, JavaScript).
//
// A polygon, a star and a gear are one wedge that comes back all around: a place is folded into half of it, from the
// middle of a point (angle 0) to halfway the next one. The sizes are parts of the size of the shape, so a shape that is
// wider than high is that shape drawn out, and its distance is then a good guess instead of exact (as with the circle).
//
// "round" makes the outline smaller and lets it grow back by as much, so the points get round and the notches stay sharp.

const PI = 3.14159265;
// A gear: how wide a tooth is at its top and at its foot, as parts of half a wedge, and how much of "depth" it is high.
const TOP = 0.36, FOOT = 0.62, TOOTH = 0.5;

const fold = (c) => `  let many: f32 = max(floor(${c.u('points')} + 0.5), 3.0);
  let an: f32 = ${PI} / many;
  let un: vec2f = q / max(h, vec2f(0.01));
  let tn: f32 = atan2(un.x, -un.y);
  let bn: f32 = abs(tn - 2.0 * an * floor(tn / (2.0 * an) + 0.5));
  let w: vec2f = length(un) * vec2f(cos(bn), sin(bn));
`;
const pointed = (c, inner) => `${fold(c)}  let ri: f32 = ${inner};
  let rd: f32 = clamp(${c.u('round')}, 0.0, 1.0);
  let small: f32 = max(1.0 - rd, 0.001);
  let e: vec2f = vec2f(ri * cos(an) - 1.0, ri * sin(an));
  let v1: vec2f = w - vec2f(small, 0.0);
  let along: f32 = clamp(dot(v1, e) / (dot(e, e) * small), 0.0, 1.0);
  let far: f32 = length(v1 - e * small * along);
  let d: f32 = (select(far, -far, e.x * v1.y - e.y * v1.x > 0.0) - rd * ri * sin(an) / length(e)) * min(h.x, h.y);`;

export const CORNERS = {
  polygon: (c) => pointed(c, 'cos(an)'),
  star: (c) => pointed(c, `clamp(1.0 - ${c.u('depth')}, 0.02, cos(an))`),
  cross: (c) => `  let arm: f32 = clamp(1.0 - ${c.u('depth')}, 0.02, 1.0) * min(h.x, h.y);
  let r: f32 = clamp(${c.u('round')}, 0.0, 1.0) * arm;
  let e1: vec2f = abs(q) - vec2f(h.x, arm) + r;
  let e2: vec2f = abs(q) - vec2f(arm, h.y) + r;
  let d: f32 = min(length(max(e1, vec2f(0.0))) + min(max(e1.x, e1.y), 0.0), length(max(e2, vec2f(0.0))) + min(max(e2.x, e2.y), 0.0)) - r;`,
  gear: (c) => {
    const seg = c.fn('seg', 'f32', () => `  let e: vec2f = to - at;
  return length(p - at - e * clamp(dot(p - at, e) / dot(e, e), 0.0, 1.0));`, ', at: vec2f, to: vec2f');
    return `${fold(c)}  let ri: f32 = 1.0 - clamp(${c.u('depth')}, 0.02, 1.0) * ${TOOTH};
  let p1: vec2f = vec2f(cos(an * ${TOP}), sin(an * ${TOP}));
  let p2: vec2f = vec2f(cos(an * ${FOOT}), sin(an * ${FOOT})) * ri;
  let p3: vec2f = vec2f(cos(an), sin(an)) * ri;
  let far: f32 = min(${seg}(w, vec2f(p1.x, 0.0), p1), min(${seg}(w, p1, p2), ${seg}(w, p2, p3)));
  // which of the three is seen from the middle at this angle, and on which side of it the place lies
  let flank: bool = bn > an * ${TOP};
  let foot: bool = bn > an * ${FOOT};
  let from1: vec2f = select(select(vec2f(p1.x, 0.0), p1, flank), p2, foot);
  let to1: vec2f = select(select(p1, p2, flank), p3, foot);
  let inside: bool = (to1.x - from1.x) * (w.y - from1.y) - (to1.y - from1.y) * (w.x - from1.x) > 0.0;
  let d: f32 = max(select(far, -far, inside), clamp(${c.u('hole')}, 0.0, 0.95) * ri - length(un) - select(9.0, 0.0, ${c.u('hole')} > 0.0)) * min(h.x, h.y);`;
  },
};

// ---------------------------------------------------------------- as paths
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const line = (p, x, y) => { const n = p.length, a = p[n - 2], b = p[n - 1]; p.push(a + (x - a) / 3, b + (y - b) / 3, a + (x - a) * 2 / 3, b + (y - b) * 2 / 3, x, y); };
// An arc around (x, y) from angle a to b; angle 0 is up, clockwise. The path is already at its start, or goes there.
const arc = (p, x, y, r, a, b) => {
  const k = 4 / 3 * Math.tan((b - a) / 4) * r, at = (t) => [x + r * Math.sin(t), y - r * Math.cos(t)], [x0, y0] = at(a), [x1, y1] = at(b);
  if (p.length) line(p, x0, y0); else p.push(x0, y0);
  p.push(x0 + k * Math.cos(a), y0 + k * Math.sin(a), x1 - k * Math.cos(b), y1 - k * Math.sin(b), x1, y1);
};
const close = (p) => { if (Math.hypot(p[p.length - 2] - p[0], p[p.length - 1] - p[1]) > 1e-9) line(p, p[0], p[1]); return { p, closed: true }; };

// a, b: half the width and the height. get(k): a parameter of the node. Gives the paths around (0, 0), to fill even-odd.
export function cornered(kind, a, b, get) {
  const depth = get('depth'), round = clamp(get('round'), 0, 1), p = [];
  if (kind === 'cross') {
    const m = clamp(1 - depth, 0.02, 1) * Math.min(a, b), r = round * m, H = Math.PI / 2;
    for (let k = 0; k < 4; k++) { // the end of the arm that points up, then right, down and left
      const long = (k % 2 ? a : b) - r, side = m - r, t = k * H, put = (x, y) => [x * Math.cos(t) + y * Math.sin(t), x * Math.sin(t) - y * Math.cos(t)];
      const [x0, y0] = put(-side, long), [x1, y1] = put(side, long), [x2, y2] = put(m, m);
      if (r > 1e-6) { arc(p, x0, y0, r, t - H, t); arc(p, x1, y1, r, t, t + H); } else if (p.length) { line(p, x0, y0); line(p, x1, y1); } else { p.push(x0, y0); line(p, x1, y1); }
      line(p, x2, y2);
    }
    return [close(p)];
  }
  const n = Math.max(Math.floor(get('points') + 0.5), 3), an = Math.PI / n, on = (r, t) => [r * Math.sin(t), -r * Math.cos(t)], go = (r, t) => { const q = on(r, t); if (p.length) line(p, ...q); else p.push(...q); };
  if (kind === 'gear') {
    const ri = 1 - clamp(depth, 0.02, 1) * TOOTH, hole = clamp(get('hole'), 0, 0.95) * ri, inner = [];
    for (let k = 0; k < n; k++) { const t = 2 * an * k; go(ri, t - an * FOOT); go(1, t - an * TOP); go(1, t + an * TOP); go(ri, t + an * FOOT); go(ri, t + an); }
    if (hole > 0) for (let k = 0; k < 4; k++) arc(inner, 0, 0, hole, k * Math.PI / 2, (k + 1) * Math.PI / 2);
    return [close(p), ...(hole > 0 ? [close(inner)] : [])].map((q) => stretch(q, a, b));
  }
  const ri = kind === 'polygon' ? Math.cos(an) : clamp(1 - depth, 0.02, Math.cos(an)), ex = ri * Math.cos(an) - 1, ey = ri * Math.sin(an);
  const small = Math.max(1 - round, 0.001), r = round * ri * Math.sin(an) / Math.hypot(ex, ey), open = Math.atan2(-ex, ey);
  for (let k = 0; k < n; k++) {
    const t = 2 * an * k;
    if (r > 1e-6) arc(p, ...on(small, t), r, t - open, t + open); else go(1, t);
    if (kind === 'star') go(ri, t + an);
  }
  return [stretch(close(p), a, b)];
}
const stretch = (path, a, b) => ({ ...path, p: path.p.map((v, i) => v * (i % 2 ? b : a)) });
