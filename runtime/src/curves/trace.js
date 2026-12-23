// bbops live — the outlines in a picture, in plain code: what a Trace node makes its curves of.
//
// outlines() goes over the picture square by square (marching squares): where one corner is above the level and its
// neighbour below, the outline crosses between them, as far along as the two numbers say. Every crossing belongs to two
// squares, so the pieces hang together as closed rounds. Around the picture lies a border of nothing, so what touches the
// edge is closed along it. No page and no video card here: tools/trace.mjs tests it by itself.

// v: w * h numbers, row by row. Gives rounds of [x, y, x, y, …] in pixels of that picture (the middle of the first pixel
// is 0.5, 0.5), the largest first, each from its highest point and clockwise on the screen. area: in pixels.
export function outlines(v, w, h, level = 0.5) {
  const W = w + 2, H = h + 2, at = (x, y) => (x < 1 || y < 1 || x > w || y > h ? 0 : v[(y - 1) * w + x - 1]);
  // An edge of the padded picture by a number: 2 * corner for the one to the right of a corner, + 1 for the one below it.
  const across = (x, y) => 2 * (y * W + x), down = (x, y) => 2 * (y * W + x) + 1;
  const links = new Map(); // edge -> the (two) edges its crossing is joined to
  const join = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { const l = links.get(p); if (l) l.push(q); else links.set(p, [q]); } };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1);
    const n = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
    if (n === 0 || n === 15) continue;
    const T = across(x, y), B = across(x, y + 1), L = down(x, y), R = down(x + 1, y);
    // Two corners across from each other: the middle says whether they hang together.
    const mid = (n === 5 || n === 10) && (a + b + c + d) / 4 > level;
    if (n === 1 || n === 14 || (n === 5 && !mid) || (n === 10 && mid)) join(L, T);
    if (n === 2 || n === 13 || (n === 5 && mid) || (n === 10 && !mid)) join(T, R);
    if (n === 4 || n === 11 || (n === 5 && !mid) || (n === 10 && mid)) join(R, B);
    if (n === 8 || n === 7 || (n === 5 && mid) || (n === 10 && !mid)) join(B, L);
    if (n === 3 || n === 12) join(L, R);
    if (n === 6 || n === 9) join(T, B);
  }
  // Where the outline crosses an edge, in pixels of the picture itself.
  const place = (e) => {
    const k = e >> 1, x = k % W, y = (k - x) / W, side = e & 1, p = at(x, y), q = side ? at(x, y + 1) : at(x + 1, y), t = p === q ? 0.5 : Math.min(1, Math.max(0, (level - p) / (q - p)));
    return side ? [x - 0.5, y - 0.5 + t] : [x - 0.5 + t, y - 0.5];
  };
  const seen = new Set(), out = [];
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const pts = [];
    for (let e = start, from = -1; e !== undefined && !seen.has(e);) {
      seen.add(e); pts.push(place(e));
      const l = links.get(e), next = l[0] !== from && !seen.has(l[0]) ? l[0] : l[1];
      from = e; e = seen.has(next) ? undefined : next;
    }
    if (pts.length < 3) continue;
    let area = 0, top = 0;
    for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; area += x0 * y1 - x1 * y0; if (y0 < pts[top][1] || (y0 === pts[top][1] && x0 < pts[top][0])) top = i; }
    const round = [...pts.slice(top), ...pts.slice(0, top)];
    if (area < 0) round.push(...round.splice(1).reverse()); // (clockwise on a screen, where y runs down)
    out.push({ area: Math.abs(area) / 2, pts: round.flat() });
  }
  return out.sort((a, b) => b.area - a.area);
}

// Fewer corners: every corner that lies less than "by" from the line between the ones that stay is left out
// (Douglas-Peucker, on a round: it is cut at its first corner and at the one furthest from it).
export function fewer(pts, by) {
  const n = pts.length / 2;
  if (!(by > 0) || n < 5) return pts;
  let far = 0, most = -1;
  for (let i = 1; i < n; i++) { const d = (pts[i * 2] - pts[0]) ** 2 + (pts[i * 2 + 1] - pts[1]) ** 2; if (d > most) { most = d; far = i; } }
  const keep = new Uint8Array(n + 1); keep[0] = keep[far] = keep[n] = 1;
  const X = (i) => pts[(i % n) * 2], Y = (i) => pts[(i % n) * 2 + 1], stack = [[0, far], [far, n]];
  while (stack.length) {
    const [a, b] = stack.pop(), dx = X(b) - X(a), dy = Y(b) - Y(a), long = Math.hypot(dx, dy) || 1;
    let at = -1, worst = by;
    for (let i = a + 1; i < b; i++) { const d = long > 1e-9 && (dx || dy) ? Math.abs((X(i) - X(a)) * dy - (Y(i) - Y(a)) * dx) / long : Math.hypot(X(i) - X(a), Y(i) - Y(a)); if (d > worst) { worst = d; at = i; } }
    if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out.length >= 6 ? out : pts;
}
