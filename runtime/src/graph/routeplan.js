// bbops live — Grid Route (curves/nodes.js): from two lists of points to a way for each of them, over a grid.
//
// The ways themselves come from walkplan.js, which keeps everybody apart. This file puts the points on the grid, and
// makes a curve with a time for each corner of every way (see curves/ways.js), counted in steps of the grid:
//
//   gather   from where the point is set out to the middle of its cell   ("snap" steps)
//   the way  one cell per step, or a wait
//   settle   from the last cell to its target, all at the same moment    ("snap" steps)

import { WALK_ROWS, WALK_W, behind, chance, gridOf, turns, wallCells, ways } from './walkplan.js';

export const ROUTE_MOST = 1000; // points
const CELLS = 20000; // of the grid, at most
const BUDGET = 1.5e8; // cells looked at for all ways together: about a second at most

// How large a cell of 100% is: that of the letters, or for other points the space between them.
function cellSize(points, em) {
  if (points.some((q) => q.advance > 0)) return { wide: Math.max(1, ...points.map((q) => q.advance || 0)), high: Math.max(em, 1) };
  const near = points.map((a, i) => { let d = Infinity; points.forEach((b, j) => { if (i !== j) { const e = Math.hypot(a.x - b.x, a.y - b.y); if (e > 0.5 && e < d) d = e; } }); return d; }).filter(Number.isFinite).sort((a, b) => a - b);
  const size = Math.max(near.length ? near[near.length >> 1] : 40, 4);
  return { wide: size, high: size };
}

// A cell for every point ([column, row], null for nobody). Letters stay in order on their line with one empty cell for
// a space; other points take the nearest cell, and when somebody has that one already, the nearest that is free.
function seats(list, g) {
  const cells = list.map(() => null), lines = new Map(), taken = new Set(), key = (c) => c.join();
  const put = (i, [x, y]) => {
    const size = (g.x[1] - g.x[0] + 1) + (g.y[1] - g.y[0] + 1);
    for (let r = 0; r <= size; r++) {
      let best = null, far = Infinity;
      for (let b = -r; b <= r; b++) for (const a of Math.abs(b) === r ? Array.from({ length: 2 * r + 1 }, (_, k) => k - r) : [-r, r]) {
        const c = [x + a, y + b], d = Math.hypot(g.ox + c[0] * g.w - list[i].x, g.oy + c[1] * g.h - list[i].y);
        if (d < far && !taken.has(key(c)) && (!r || (c[0] >= g.x[0] && c[0] <= g.x[1] && c[1] >= g.y[0] && c[1] <= g.y[1]))) { best = c; far = d; }
      }
      if (best) { taken.add(key(best)); cells[i] = best; return; }
    }
  };
  list.forEach((q, i) => { if (q && q.line !== undefined) { if (!lines.has(q.line)) lines.set(q.line, []); lines.get(q.line).push(i); } });
  let row = -Infinity;
  for (const [, ids] of [...lines].sort((a, b) => a[0] - b[0])) {
    ids.sort((a, b) => (list[a].place ?? 0) - (list[b].place ?? 0) || list[a].x - list[b].x || a - b);
    row = Math.max(row + 1, Math.round((list[ids[0]].y - g.oy) / g.h));
    let k = 0;
    const at = ids.map((i, j) => (j ? k += 1 + (list[i].gap > 0 ? 1 : 0) : 0)), last = at[at.length - 1];
    let col = Math.round(ids.reduce((s, i, j) => s + (list[i].x - g.ox) / g.w - at[j], 0) / ids.length);
    if (last <= g.x[1] - g.x[0]) col = Math.min(Math.max(col, g.x[0]), g.x[1] - last); // keep it on the canvas
    ids.forEach((i, j) => put(i, [col + at[j], row]));
  }
  list.forEach((q, i) => { if (q && q.line === undefined) put(i, [Math.round((q.x - g.ox) / g.w), Math.round((q.y - g.oy) / g.h)]); });
  return cells;
}

// The rows of the first and the last point, as they were set out: of letters the first and the last of the text, whoever goes first.
const ends = (l) => { const at = l.map((q, i) => (q ? [q.place ?? i, i] : null)).filter(Boolean).sort((p, q) => p[0] - q[0]); return [at[0][1], at[at.length - 1][1]]; };

// from, to: the points, row to row; null for a point that is not there, and "to" may be shorter. Places in CSS pixels.
// missing: 'stay' (a point without a target stays, one without a start waits on its target) or 'come and go' (the first
// makes room when it is its turn, the second starts in a free cell behind the last one).
// Gives { paths, lost, … }: a path for every row, and the rows that found no way. (size: of a cell, grid: the cells, path: the cells of each way.)
export function planRoutes({ from, to, em = 0, view, walls = [], cell = 100, shape = 'letter', apart = 1, patience = 0.5, first = 'across', missing = 'stay', snap = 2, seed = 1 }) {
  const comes = missing === 'come and go', n = comes ? Math.max(from.length, to.length) : from.length, all = Array.from({ length: n }, (_, i) => i);
  const a = all.map((i) => from[i] || null), b = all.map((i) => to[i] || null), there = [...a, ...b].filter(Boolean), still = (x, y, end = 0) => ({ p: [x, y, x, y, x, y, x, y], closed: false, times: [0, end], walk: [0, 1] });
  if (!there.length || !a.some(Boolean) || !b.some(Boolean)) return { paths: all.map((i) => { const q = a[i] || b[i]; return still(q?.x ?? 0, q?.y ?? 0); }), lost: [], beats: 0 };
  const { wide, high } = cellSize([...there, ...to.slice(n).filter(Boolean)], em), k = Math.max(cell, 10, 100 * Math.sqrt(view[0] * view[1] / (wide * high) / CELLS));
  const g = gridOf([{ ...a[ends(a)[0]], advance: wide }], [], { em: high, view, cell: k, shape }), s = seats(a, g), t = seats(to, g); // (all of a text: the letters nobody goes to still say where its line is)
  t.length = n; for (let i = 0; i < n; i++) t[i] ||= null;
  const cells = [...s, ...t].filter(Boolean), lo = (q, v) => Math.min(v, ...cells.map((c) => c[q])), hi = (q, v) => Math.max(v, ...cells.map((c) => c[q]));
  const area = { x0: lo(0, g.x[0]), y0: lo(1, g.y[0]) }; area.w = hi(0, g.x[1]) - area.x0 + 1; area.h = hi(1, g.y[1]) - area.y0 + 1;
  const num = (c) => (c ? (c[1] - area.y0) * area.w + c[0] - area.x0 : -1), start = s.map(num), goal = t.map(num);
  const blocked = wallCells(walls, g, area); for (const c of [...start, ...goal]) blocked.delete(c); // where a point stands is never a wall
  const fresh = all.filter((i) => !a[i] && b[i]), lost = [];
  if (comes && fresh.length) {
    const last = s[ends(a)[1]], free = behind([last[0] - area.x0, last[1] - area.y0], fresh.length, area, blocked, new Set([...start, ...goal].filter((c) => c >= 0)));
    fresh.forEach((i, j) => { start[i] = free[j]; if (free[j] < 0) lost.push(i); });
  }
  // Who takes part, in the numbers of the planner.
  const who = all.filter((i) => start[i] >= 0), gone = new Set(comes ? who.flatMap((i, j) => (b[i] ? [] : [j])) : []);
  const got = ways({ w: area.w, h: area.h, walls: blocked, start: who.map((i) => start[i]), goal: who.map((i) => goal[i]), order: turns(who.length, 'forward', seed), gone, apart, patience, first, seed, most: Math.floor(WALK_W * WALK_ROWS / n) - 3, budget: BUDGET });
  got.lost.forEach((j) => lost.push(who[j]));
  const beats = Math.max(0, ...got.path.map((p) => p.length - 1)), pad = Math.max(snap, 0), whole = beats + 2 * pad, paths = all.map(() => null), path = all.map(() => null);
  got.path.forEach((p, j) => {
    const i = who[j], at = (c) => [g.ox + (c % area.w + area.x0) * g.w, g.oy + (Math.floor(c / area.w) + area.y0) * g.h], out = [], times = [], soft = [];
    const go = ([x, y], time, gentle = false) => { if (out.length) { const [u, v] = out.slice(-2); out.push(u + (x - u) / 3, v + (y - v) / 3, x - (x - u) / 3, y - (y - v) / 3, x, y); soft.push(gentle); } else out.push(x, y); times.push(time); };
    let leave = 0; if (gone.has(j)) leave = p.length - 2; else while (leave < p.length - 1 && p[leave + 1] === p[0]) leave++;
    if (a[i]) { go([a[i].x, a[i].y], 0); go(at(p[0]), pad, true); } else { go(at(p[0]), 0); go(at(p[0]), pad); }
    for (let e = 1; e < p.length; e++) if (p[e] !== p[e - 1]) { if (p[e - 1] === p[e - 2] || times[times.length - 1] < pad + e - 1) go(at(p[e - 1]), pad + e - 1); go(at(p[e]), pad + e); }
    if (times[times.length - 1] < pad + beats) go(at(p[p.length - 1]), pad + beats);
    const end = goal[i] >= 0 && !got.lost.includes(j) ? b[i] : a[i];
    go(end ? [end.x, end.y] : at(p[p.length - 1]), whole, true);
    paths[i] = { p: out, closed: false, times, soft, walk: end === b[i] && end || gone.has(j) ? [pad + leave, pad + Math.max(p.length - 1, leave + 1)] : [whole, whole + 1] };
    path[i] = p;
  });
  for (const i of all) paths[i] ||= still((a[i] || b[i])?.x ?? 0, (a[i] || b[i])?.y ?? 0, whole);
  return { paths, lost, beats, path, spent: !!got.spent, gone: new Set([...gone].map((j) => who[j])), size: [g.w, g.h], grid: { ...area, walls: blocked } };
}
