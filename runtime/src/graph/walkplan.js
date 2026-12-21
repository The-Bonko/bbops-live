// bbops live — who walks where: a way over a grid for every letter, so that no two of them ever touch.
//
// Plain code without a page or a GPU, and without chance: the same letters give the same ways on every computer.
// It runs once, when the text, the canvas or a rule changes. What comes out is a table (a cell per letter per beat)
// and the kernel of Point Walk only looks up where a letter is at a moment, so it scrubs exactly.
//
// All letters move on one beat: in a beat a letter goes one cell across or down, or it waits. The rules:
//
//   a cell belongs to one letter at every beat
//   a letter may step into a cell that is left in the same beat only when it goes the same way as the one that leaves
//   (a train). From the side it would cut the corner, and from the front they would pass through each other
//
// The letters are planned one by one (prioritised planning). A letter that has no plan yet stands still and is a wall
// to the others, so every letter can always wait where it is, and a way exists as soon as there is one on the standing
// grid. A letter that is locked in lets others go first; when letters want each other's place, one steps aside first.

import { measure, along } from '../curves/geometry.js';

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const MOVE = 100, TURN = 30; // what a step and a corner cost; a wait on the way costs 10 to 250 ("patience"), before it leaves far less
const LOOKS = 6000, TRIES = 10; // places a letter looks at before it tries again and leaves later; the last resort is to wait until the grid is still
export const WALK_W = 256, WALK_ROWS = 512; // the table on the GPU

// The same chance everywhere: whole numbers only.
export function chance(a, b) {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Who goes first: the letters in the order in which they leave, and the turn of each (two can share one).
export function turns(n, order, seed) {
  const all = Array.from({ length: n }, (_, i) => i), mid = (n - 1) / 2;
  const at = { forward: (i) => i, backward: (i) => n - 1 - i, centre: (i) => Math.abs(i - mid), edges: (i) => mid - Math.abs(i - mid), random: (i) => chance(i, seed) }[order] || ((i) => i);
  const list = all.sort((a, b) => at(a) - at(b) || a - b);
  let turn = -1, last = null;
  return list.map((i) => { if (at(i) !== last) { turn++; last = at(i); } return { i, turn }; });
}

// Which place every letter goes to: the same number, or (for other words of the same letters) the same letter.
export function pair(from, to, match) {
  const goes = from.map(() => -1);
  if (match !== 'same letter') return goes.map((_, i) => (i < to.length ? i : -1));
  const open = new Set(to.keys());
  from.forEach((q, i) => { for (const j of open) if (to[j].text === q.text) { goes[i] = j; open.delete(j); break; } });
  const rest = [...open];
  from.forEach((_, i) => { if (goes[i] < 0 && rest.length) goes[i] = rest.shift(); });
  return goes;
}

// Where letters start that the first text does not have: the free cells behind its last letter, and then around it, as
// far as one can walk there. cells: the letters that are there; busy: cells to keep clear. Says -1 when it is full.
export function behind(last, many, area, walls, busy) {
  const { w, h } = area, from = last[1] * w + last[0], seen = new Uint8Array(w * h), todo = [from], free = [];
  seen[from] = 1;
  for (let k = 0; k < todo.length; k++) {
    const c = todo[k], x = c % w, y = (c - x) / w;
    if (!busy.has(c)) free.push({ c, far: y === last[1] && x > last[0] ? x - last[0] : w + Math.abs(y - last[1]) * 2 + Math.abs(x - last[0]) });
    for (const [a, b] of SIDES) { const e = (y + b) * w + x + a; if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && !seen[e] && !walls.has(e)) { seen[e] = 1; todo.push(e); } }
  }
  free.sort((a, b) => a.far - b.far || a.c - b.c);
  return Array.from({ length: many }, (_, i) => free[i]?.c ?? -1);
}

// The grid: cells of one size, with the first letter of "from" in the middle of one.
export function gridOf(from, to, { em, view, cell, shape }) {
  const k = Math.max(cell, 10) / 100, wide = Math.max(1, ...from.map((q) => q.advance), ...to.map((q) => q.advance)) * k, h = Math.max(1, em * k);
  const w = shape === 'square' ? Math.max(wide, h) : wide, high = shape === 'square' ? w : h;
  const ox = from[0].x - Math.floor(from[0].x / w) * w, oy = from[0].y - Math.floor(from[0].y / high) * high;
  // The cells that lie on the canvas (a small part of one may stick out).
  const range = (o, s, size) => { const a = Math.ceil((s * 0.4 - o) / s), b = Math.floor((size - s * 0.4 - o) / s); return [a, Math.max(a, b)]; };
  return { w, h: high, ox, oy, x: range(ox, w, view[0]), y: range(oy, high, view[1]) };
}

// A cell for every letter of a text as it is set: in order on its line, one empty cell for a space.
function seat(list, g) {
  const cells = [], lines = new Map();
  list.forEach((q, i) => { if (!lines.has(q.line)) lines.set(q.line, []); lines.get(q.line).push(i); });
  let row = -Infinity;
  for (const ids of lines.values()) {
    row = Math.max(row + 1, Math.round((list[ids[0]].y - g.oy) / g.h));
    let k = 0;
    const at = ids.map((i, j) => (j ? k += 1 + (list[i].gap > 0 ? 1 : 0) : 0)), last = at[at.length - 1];
    let col = Math.round(ids.reduce((s, i, j) => s + (list[i].x - g.ox) / g.w - at[j], 0) / ids.length);
    if (last <= g.x[1] - g.x[0]) col = Math.min(Math.max(col, g.x[0]), g.x[1] - last); // keep it on the canvas
    ids.forEach((i, j) => { cells[i] = [col + at[j], row]; });
  }
  return cells;
}

// The cells a shape of Curves covers: something of it lies inside the cell.
export function wallCells(shapes, g, area) {
  const out = new Set(), key = (c, r) => (c < area.x0 || r < area.y0 || c >= area.x0 + area.w || r >= area.y0 + area.h ? -1 : (r - area.y0) * area.w + c - area.x0);
  const put = (x, y) => { const k = key(Math.round((x - g.ox) / g.w), Math.round((y - g.oy) / g.h)); if (k >= 0) out.add(k); };
  for (const s of shapes) {
    const rings = s.paths.map((path) => {
      const n = Math.min(4096, Math.max(2, Math.ceil(measure(path).total / (Math.min(g.w, g.h) * 0.2))));
      return Array.from({ length: n + 1 }, (_, i) => { const [x, y] = along(path, i / n); put(x, y); return [x, y]; });
    });
    if (!s.fill || !(s.fill[3] > 0)) continue;
    for (let r = area.y0; r < area.y0 + area.h; r++) for (const part of [-0.4, 0, 0.4]) {
      const y = g.oy + (r + part) * g.h, hits = [];
      for (const q of rings) for (let i = 0; i < q.length; i++) {
        const a = q[i], b = q[(i + 1) % q.length];
        if ((a[1] <= y) !== (b[1] <= y)) hits.push([a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), a[1] <= y ? 1 : -1]);
      }
      hits.sort((a, b) => a[0] - b[0]);
      let wind = 0;
      for (let i = 0; i + 1 < hits.length; i++) {
        wind += hits[i][1];
        if (s.rule === 'evenodd' ? i % 2 === 1 : wind === 0) continue;
        for (let c = Math.max(area.x0, Math.round((hits[i][0] - g.ox) / g.w)); c <= Math.min(area.x0 + area.w - 1, Math.round((hits[i + 1][0] - g.ox) / g.w)); c++) out.add(key(c, r));
      }
    }
  }
  return out;
}

// The ways themselves, on whole cells. start, goal: cell numbers; order: [{ i, turn }]; returns a list of cells per letter
// (one per beat, the last one is where it stays) and the letters that found no way. gone: letters that go up in smoke
// where they stand when it is their turn; from then on their cell is free.
export function ways({ w, h, walls, start, goal, order, gone = new Set(), apart = 1, patience = 0.5, first = 'across', seed = 1, most = 2000, budget = Infinity }) {
  const size = w * h, WAIT = Math.round(250 - 240 * Math.min(1, Math.max(0, patience))), QUEUE = Math.max(1, Math.round(WAIT * 0.15));
  const step = (c, d) => { const x = c % w + SIDES[d][0], y = (c - c % w) / w + SIDES[d][1]; return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x; };
  const wall = new Uint8Array(size); for (const c of walls) wall[c] = 1;
  const at = [...start], path = start.map((c) => [c]), ready = new Set(); // ready: has its whole plan
  const stands = new Int32Array(size).fill(-1); start.forEach((c, i) => { stands[c] = i; }); // who stays in a cell for good (or until it has a plan)
  const table = []; // beat -> Int32Array(cell -> letter) of the letters on their way
  const beat = (t) => { while (table.length <= t) table.push(new Int32Array(size).fill(-1)); return table[t]; };
  const lastUse = new Int32Array(size).fill(-1), restsFrom = new Int32Array(size); // until when a cell is walked through, and since when somebody stays in it
  const whoAt = (c, t) => { const s = stands[c]; return s >= 0 && t >= restsFrom[c] ? s : t < table.length ? table[t][c] : -1; };
  const cellOf = (i, t) => path[i][Math.min(t, path[i].length - 1)];

  // Parts of the grid that hang together, without the cells that are taken.
  let work = 0; // cells looked at: who is not planned within the budget stays (counted, not timed, so it is the same everywhere)
  const labels = (taken) => {
    work += size;
    const mark = new Int32Array(size), todo = new Int32Array(size); // -2: free, and not seen yet
    for (let c = 0; c < size; c++) mark[c] = taken(c) ? -1 : -2;
    for (let c = 0, n = 0; c < size; c++) if (mark[c] === -2) {
      let a = 0, b = 1; todo[0] = c; mark[c] = n;
      while (a < b) {
        const q = todo[a++], x = q % w;
        if (x + 1 < w && mark[q + 1] === -2) { mark[q + 1] = n; todo[b++] = q + 1; }
        if (q + w < size && mark[q + w] === -2) { mark[q + w] = n; todo[b++] = q + w; }
        if (x && mark[q - 1] === -2) { mark[q - 1] = n; todo[b++] = q - 1; }
        if (q >= w && mark[q - w] === -2) { mark[q - w] = n; todo[b++] = q - w; }
      }
      n++;
    }
    return mark;
  };
  // How many steps it is to a cell, around what stands still.
  const stepsTo = (goalCell, taken) => {
    work += size;
    const far = new Int32Array(size).fill(-1), todo = new Int32Array(size); let a = 0, b = 1; todo[0] = goalCell; far[goalCell] = 0;
    while (a < b) { const q = todo[a++]; for (let d = 0; d < 4; d++) { const e = step(q, d); if (e >= 0 && far[e] < 0 && !taken(e)) { far[e] = far[q] + 1; todo[b++] = e; } } }
    return far;
  };

  // Can letter i go from a to b (or stay) between the beats t and t + 1?
  const free = (i, a, b, d, t) => {
    const other = (c, q) => { const j = whoAt(c, q); return j === i ? -1 : j; };
    if (other(b, t + 1) >= 0) return false;
    if (a === b) return true;
    const ahead = other(b, t), behind = other(a, t + 1);
    if (ahead >= 0 && cellOf(ahead, t + 1) !== step(b, d)) return false;
    return behind < 0 || step(cellOf(behind, t), d) === a;
  };

  // The cheapest way for one letter from where it stands now to a cell (A* over place, beat and direction).
  function search(i, to, leave) {
    const from = at[i], begin = path[i].length - 1, taken = (c) => wall[c] || (stands[c] >= 0 && stands[c] !== i);
    const far = stepsTo(to, taken); // (somebody who arrives later is a wall already: slipping past in time is rare, and looking for it is slow)
    if (far[from] < 0) return null;
    const across = first === 'by chance' ? chance(i, seed + 7) < 0.5 : first !== 'down';
    let list = [], heap = [], seen = new Set();
    const less = (a, b) => list[a].f - list[b].f || list[b].g - list[a].g || a - b;
    const push = (n) => { list.push(n); let k = heap.length; heap.push(list.length - 1); while (k) { const p = (k - 1) >> 1; if (less(heap[k], heap[p]) >= 0) break; [heap[k], heap[p]] = [heap[p], heap[k]]; k = p; } };
    const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let k = 0; for (;;) { let m = k; for (const q of [2 * k + 1, 2 * k + 2]) if (q < heap.length && less(heap[q], heap[m]) < 0) m = q; if (m === k) break; [heap[k], heap[m]] = [heap[m], heap[k]]; k = m; } } return top; };
    const rest = (c, d) => { // what is left at least
      const dx = to % w - c % w, dy = Math.floor(to / w) - Math.floor(c / w), along = d === 4 ? dx !== 0 && dy !== 0 : !((dx === 0 || Math.sign(dx) === SIDES[d][0]) && (dy === 0 || Math.sign(dy) === SIDES[d][1]));
      return far[c] * MOVE + (along ? TURN : 0);
    };
    // Others may walk over its place after this: it waits for them at home, not in their way.
    const soon = Math.max(begin, leave, lastUse[to] + 1 - far[from]), still = Math.max(soon, table.length);
    let t0 = soon, found = -1;
    for (let n = 0; n <= TRIES && found < 0; n++) {
      const t = soon + Math.ceil((still - soon) * n / TRIES);
      if (n && t === t0) continue;
      t0 = t; found = look(t);
    }
    function look(t0) {
      list = []; heap = []; seen = new Set();
      push({ c: from, t: t0, d: 4, g: 0, f: rest(from, 4), was: -1 });
      let looks = 0;
      while (heap.length && looks++ < LOOKS) {
        work += 200; // (a look takes as long as so many cells)
        const n = pop(), q = list[n], key = (q.t * size + q.c) * 5 + q.d;
        if (seen.has(key)) continue;
        seen.add(key);
        if (q.c === to && lastUse[to] < q.t) return n;
        if (q.t >= most) continue;
        if (free(i, q.c, q.c, 0, q.t)) { const g = q.g + (q.d === 4 ? QUEUE : WAIT); push({ c: q.c, t: q.t + 1, d: q.d, g, f: g + rest(q.c, q.d), was: n }); }
        for (let d = 0; d < 4; d++) {
          const c = step(q.c, d);
          if (c < 0 || far[c] < 0 || !free(i, q.c, c, d, q.t)) continue;
          const g = q.g + MOVE + (q.d === 4 ? ((d % 2 === 0) === across ? 0 : 1) : q.d === d ? 0 : TURN);
          push({ c, t: q.t + 1, d, g, f: g + rest(c, d), was: n });
        }
      }
      return -1;
    }
    const way = path[i].slice();
    if (found >= 0) {
      const tail = []; for (let n = found; n >= 0; n = list[n].was) tail.push(list[n].c);
      tail.reverse();
      while (way.length < t0) way.push(from);
      way.length = t0;
      return way.concat(tail);
    }
    // Too much to look at: wait until everybody stands still, and take the plain way.
    const plain = far;
    if (plain[from] < 0 || still + plain[from] > most) return null;
    while (way.length <= still) way.push(from);
    for (let c = from; c !== to;) { for (let d = 0; d < 4; d++) { const e = step(c, d); if (e >= 0 && plain[e] === plain[c] - 1) { c = e; break; } } way.push(c); }
    return way;
  }
  // Write a way down: from now on the others keep clear of it.
  function take(i, way) {
    stands[at[i]] = -1;
    for (let t = path[i].length - 1; t < way.length; t++) { beat(t)[way[t]] = i; if (t > lastUse[way[t]]) lastUse[way[t]] = t; }
    // (the beats before it had a plan count as well: it stood there)
    const was = path[i]; for (let t = 0; t < was.length; t++) { beat(t)[was[t]] = i; if (t > lastUse[was[t]]) lastUse[was[t]] = t; }
    path[i] = way; at[i] = way[way.length - 1];
    stands[at[i]] = i; restsFrom[at[i]] = way.length - 1;
  }

  for (const { i, turn } of order) if (gone.has(i)) {
    const end = Math.min(Math.round(turn * apart), most - 2) + 1, c = at[i]; // it takes one beat
    path[i] = Array(end + 1).fill(c); stands[c] = -1; lastUse[c] = end;
    for (let t = 0; t <= end; t++) beat(t)[c] = i;
  }
  const todo = order.filter(({ i }) => goal[i] >= 0).map((q) => ({ ...q, leave: Math.round(q.turn * apart) }));
  let aside = 0;
  while (todo.length && work < budget) {
    let pick = -1;
    // The first in line that can get there and does not lock another one out.
    for (let k = 0; k < todo.length && pick < 0 && work < budget; k++) {
      const { i } = todo[k], now = labels((c) => wall[c] || (stands[c] >= 0 && stands[c] !== i));
      if (now[at[i]] < 0 || now[at[i]] !== now[goal[i]]) continue;
      const later = labels((c) => wall[c] || c === goal[i] || (stands[c] >= 0 && stands[c] !== i && ready.has(stands[c])));
      if (todo.some((q) => q.i !== i && (later[goal[q.i]] < 0 || later[goal[q.i]] !== later[at[q.i]]))) continue;
      const way = search(i, goal[i], todo[k].leave);
      if (way) { take(i, way); ready.add(i); pick = k; }
    }
    if (pick >= 0) { todo.splice(pick, 1); continue; }
    // They stand in each other's place: one steps aside, to the nearest cell nobody needs.
    let moved = false;
    if (aside++ < start.length * 2) for (const { i, leave } of todo) {
      if (work >= budget) break;
      work += size * 9;
      const taken = (c) => wall[c] || (stands[c] >= 0 && stands[c] !== i), near = stepsTo(at[i], taken), needed = new Set(todo.map((q) => goal[q.i]));
      // (with room around it when there is such a cell, so that it does not lock the others in)
      const loose = (c) => [-1, 0, 1].every((y) => [-1, 0, 1].every((x) => { const a = c % w + x, b = Math.floor(c / w) + y, e = b * w + a; return a < 0 || b < 0 || a >= w || b >= h || !needed.has(e) && (stands[e] < 0 || stands[e] === i); }));
      let best = -1, room = false;
      for (let c = 0; c < size; c++) if (near[c] > 0 && !needed.has(c)) { const l = loose(c); if (best < 0 || (l && !room) || (l === room && near[c] < near[best])) { best = c; room = l; } }
      const way = best >= 0 && needed.has(at[i]) ? search(i, best, leave) : null;
      if (way) { take(i, way); moved = true; break; }
    }
    if (!moved) break;
  }
  return { path, lost: todo.map((q) => q.i), spent: work >= budget };
}

// From two measured texts to the table. from, to: what letters.js measured. Places in CSS pixels. become: the letters turn
// into those of the other text, so there are as many as the longer one has: the ones too many go, the missing ones come.
export function planWalk({ from, to, em, view, become = false, glyph = (j) => j, walls = [], cell = 100, shape = 'letter', order = 'forward', apart = 1, patience = 0.5, first = 'across', match = 'order', seed = 1 }) {
  const own = from.length, n = become && own && to.length ? Math.max(own, to.length) : own;
  if (!own || !to.length) return { n, beats: 0, stride: 1, rows: 1, data: new Float32Array(WALK_W * 4), lost: [], path: [] };
  const g = gridOf(from, to, { em, view, cell, shape }), goes = pair(Array.from({ length: n }, (_, i) => from[i] || {}), to, match), a = seat(from, g), b = seat(to, g);
  const all = [...a, ...b], lo = (k, v) => Math.min(v, ...all.map((c) => c[k])), hi = (k, v) => Math.max(v, ...all.map((c) => c[k]));
  const area = { x0: lo(0, g.x[0]), y0: lo(1, g.y[0]) }; area.w = hi(0, g.x[1]) - area.x0 + 1; area.h = hi(1, g.y[1]) - area.y0 + 1;
  const num = ([c, r]) => (r - area.y0) * area.w + c - area.x0, start = a.map(num), goal = goes.map((j) => (j < 0 ? -1 : num(b[j])));
  const blocked = wallCells(walls, g, area); for (const c of [...start, ...goal]) blocked.delete(c); // where a letter stands is never a wall
  const none = []; // new letters there is no room for
  if (n > own) {
    const last = a[own - 1], free = behind([last[0] - area.x0, last[1] - area.y0], n - own, area, blocked, new Set([...start, ...goal]));
    free.forEach((c, k) => { start.push(c); if (c < 0) none.push(own + k); });
  }
  const gone = new Set(become ? goes.flatMap((j, i) => (j < 0 ? [i] : [])) : []);
  const rule = { w: area.w, h: area.h, walls: blocked, start, goal: goal.map((c, i) => (start[i] < 0 ? -1 : c)), gone, apart, patience, first, seed, most: Math.floor(WALK_W * WALK_ROWS / n) - 3 };
  let got = ways({ ...rule, order: turns(n, order, seed) });
  if (got.lost.length && order !== 'forward') { const plain = ways({ ...rule, order: turns(n, 'forward', seed) }); if (plain.lost.length < got.lost.length) got = plain; } // in reading order a full page always comes apart
  const beats = Math.max(0, ...got.path.map((p) => p.length - 1)), stride = beats + 2, rows = Math.max(1, Math.ceil(n * stride / WALK_W)), data = new Float32Array(rows * WALK_W * 4);
  got.lost.push(...none);
  const lost = new Set(got.lost);
  got.path.forEach((p, i) => {
    const where = (t) => { const c = p[Math.min(Math.max(t, 0), p.length - 1)]; return [g.ox + (c % area.w + area.x0) * g.w - (from[i]?.x ?? 0), g.oy + (Math.floor(c / area.w) + area.y0) * g.h - (from[i]?.y ?? 0)]; }; // (a new letter has no place of its own)
    let leave = 0; if (gone.has(i)) leave = p.length - 2; else while (leave < p.length - 1 && p[leave + 1] === p[0]) leave++;
    // First who it is: its place in the other text (-1: it has none and stays), and the beats between which it walks.
    // Last which letter it becomes: 0 its own, -1 none at all, or a number for Render Type (SWAP in walk.js).
    data.set([lost.has(i) ? -1 : goes[i], leave, p.length - 1, !become || lost.has(i) ? 0 : goes[i] < 0 ? -1 : glyph(goes[i])], i * stride * 4);
    for (let t = 0; t <= beats; t++) data.set([...where(t), ...where(t + 1)], (i * stride + 1 + t) * 4);
  });
  return { n, beats, stride, rows, data, lost: got.lost, gone, path: got.path, grid: { ...g, ...area, walls: blocked } };
}
