// bbops live — the strokes of the Sculpt nodes of a graph (graph/sculpt.js): their dabs are put in the grid of each
// node, once when the graph is there and again when its strokes change. A change of the strokes needs no new kernels:
// the Sculpt reads how many dabs there are from a number, and its passes run again because their grid was written.
//
// A Sculpt on "cook: bricks" (graph/sculptbricks.js, plan/modelling-step-3-28-dec-2026.md part 3) is cooked from here:
// its grid "w" holds the clay after the strokes before the last one ("done" of them), what it shows is that with the
// last stroke on it. At every picture this says how many strokes the passes put on "w" (pace a picture, all at once in
// a render or when the grids are new), and when to put the last one on what is shown. A change before the last stroke,
// or of what goes in, starts again from the first stroke while the old clay stays in sight.

import { packDabs } from '../graph/sculptstrokes.js';
import { planBricksOn, firstChange, boxIn, ROW, FAR, TILE } from '../graph/sculptbricks.js';
import { FEATURE_BASE } from './dialect.js';

const COOK_PASSES = 256; // (graph/sculpt.js)
const OWN = ['width', 'height', 'depth', 'lump']; // the sliders of the Sculpt that count as what goes in: its box

// list: [{ id, grid, most, strokes, bricks? }]. opt: the numbers of the kernels. changed(): draw again.
// still: core/still.js (how often a texture was written), prog: the built graph, aspect(): the canvas width over its height.
export function createSculpts(list, { backend, opt, changed, still = null, prog = null, offline = false, aspect = () => 1 }) {
  const items = list.map((m) => ({ ...m, sentAt: '' }));
  const put = (m) => {
    const { data, count, rows, groups } = packDabs(m.strokes, m.most);
    opt[m.id + '_dabs'] = count; opt[m.id + '_groups'] = groups;
    if (backend.allocW) { backend.writeRowsAt(m.grid, 0, rows, data); m.sentAt = `${backend.allocW} ${backend.allocH}`; }
  };
  for (const m of items) if (!m.bricks) { const p = packDabs(m.strokes, m.most); opt[m.id + '_dabs'] = p.count; opt[m.id + '_groups'] = p.groups; }

  // ---------------------------------------------------------------- bricks
  // The places of the numbers the stroke pass reads, and the names behind them (for the signature of what goes in).
  const names = new Map();
  if (prog?.lay?.names) for (const [k, ref] of Object.entries(prog.lay.names)) {
    const m = /^P\[(\d+)\]\.([xyzw]+)$/.exec(ref);
    if (m) for (const ch of m[2]) names.set(+m[1] * 4 + 'xyzw'.indexOf(ch), k);
  }
  const readsOf = (m) => {
    if (m.reads) return m.reads;
    const p = prog?.passes?.[`h_${m.id}_0`], places = new Set();
    for (const r of (p?.code || '').matchAll(/P\[(\d+)\]\.([xyzw]+)/g)) for (const ch of r[2]) places.add(+r[1] * 4 + 'xyzw'.indexOf(ch));
    const mine = (k) => k?.startsWith(m.id + '_') && !OWN.includes(k.slice(m.id.length + 1));
    m.reads = { places: [...places].filter((i) => !mine(names.get(i))).sort((a, b) => a - b), grids: (p?.reads || []).filter((g) => ![m.grid, `g_${m.id}`, `g_${m.id}_w`].includes(g)) };
    return m.reads;
  };
  const sigOf = (m, U) => {
    const { places, grids } = readsOf(m);
    return places.map((i) => (i < FEATURE_BASE * 4 ? U?.[i] : opt[names.get(i)])).join(',') + '|' + grids.map((g) => still?.versionOf?.(g) ?? 0).join(',');
  };
  const empty = (L) => { const d = new Float32Array(Math.max(1, Math.ceil((L.B ** 3) / ROW)) * ROW * 4); for (let i = 0; i < d.length; i += 4) d.set([0, FAR, -1, 0], i); return d; };
  const send = (m, p) => {
    const L = m.bricks, rows = (a) => a.length / (ROW * 4);
    backend.writeRowsAt(m.grid, 0, rows(p.dabs), p.dabs);
    backend.writeRowsAt(m.grid, L.strokes, rows(p.strokeTable), p.strokeTable);
    backend.writeRowsAt(m.grid, L.pieces, rows(p.pieces), p.pieces);
    backend.writeRowsAt(m.grid, L.slot, rows(p.slots), p.slots);
    backend.writeRowsAt(m.grid, L.work, rows(p.index), p.index);
  };
  const show = (m, index) => backend.writeRowsAt(m.grid, m.bricks.shown, index.length / (ROW * 4), index);
  // One picture of a Sculpt on bricks; U: the numbers of its first step, as far as they are packed.
  const cook = (m, U) => {
    const id = m.id, L = m.bricks, alloc = `${backend.allocW} ${backend.allocH}`;
    for (const k of ['cookFrom', 'cookUpto', 'cookShow']) opt[`${id}_${k}`] = 0;
    if (!backend.allocW) return;
    if (m.sentAt !== alloc) { // the grids are new (or were made again): empty, so all of it again, at once
      m.sentAt = alloc; m.done = 0; m.plan = null; m.key = ''; m.fresh = true; m.dirty = true; show(m, empty(L)); opt[id + '_cookAny'] = 0;
    }
    const box = OWN.slice(0, 3).map((k) => +opt[`${id}_${k}`] || 100), played = opt[id + '_played'] ?? 1, a = aspect();
    const key = `${played} ${a} ${box.join(' ')}\n${m.strokes}`;
    if (key !== m.key) {
      const plan = planBricksOn(m.plan, m.strokes, { layout: L, played, aspect: a, box }); // (from the plan before: an update of the last stroke works out that stroke alone)
      if (firstChange(m.plan, plan) < m.done) m.done = 0;
      m.plan = plan; m.key = key; m.dirty = true; send(m, plan);
      m.full = plan.full;
    }
    const sig = sigOf(m, U);
    if (m.sig !== undefined && sig !== m.sig) { m.done = 0; m.dirty = true; }
    m.sig = sig;
    if (!m.dirty) return;
    const total = m.plan.strokes.length, target = Math.max(0, total - 1);
    if (m.done > total) m.done = 0; // (with "done" all strokes, the last is on "w" already: what is shown is a copy of it)
    const many = Math.min(target - m.done, m.fresh || offline ? COOK_PASSES : L.pace);
    if (many > 0) {
      m.tick = (m.tick || 0) % 999 + 1;
      Object.assign(opt, { [`${id}_cookFrom`]: m.done, [`${id}_cookUpto`]: m.done + many, [`${id}_cookTick`]: m.tick });
      m.done += many; m.passed = (m.passed || 0) + many;
    }
    if (m.done >= target) { // the last stroke on what is shown, and the index that goes with it
      if (total) { opt[`${id}_cookLast`] = m.done; opt[`${id}_cookShow`] = 1; }
      show(m, total ? m.plan.index : empty(L)); opt[id + '_cookAny'] = total && m.plan.used > 1 ? 1 : 0;
      m.dirty = false; m.fresh = false;
    } else changed(); // (more of it in the next picture)
  };

  return {
    has: (k) => items.some((m) => k === m.id + '_strokes'),
    // (the strokes go in opt as well: the sig of a baked chain that the Sculpt is part of asks for them there, compile.js signer)
    load(k, v) { const m = items.find((x) => k === x.id + '_strokes'); if (!m || m.strokes === v) return; m.strokes = v; opt[k] = v; if (!m.bricks) m.sentAt = ''; changed(); },
    // Before the steps of a frame: a grid that is new (or was made again, so it is empty) gets its dabs.
    send() { for (const m of items) if (!m.bricks && m.sentAt !== `${backend.allocW} ${backend.allocH}`) put(m); },
    // At the first step of a picture, once its numbers are set: what the passes of a Sculpt on bricks do in it.
    cook(U) { for (const m of items) if (m.bricks) cook(m, U); },
    // Which Sculpts on bricks are still working strokes out: [{ id, done, of }] (the workspace says "cooking").
    cooking() { return items.filter((m) => m.bricks && m.dirty && m.plan).map((m) => ({ id: m.id, done: m.done, of: m.plan.strokes.length, full: !!m.full })); },
    // The clay of a Sculpt on bricks as it is shown, read back once (the workspace puts its brush ring on it after a stroke
    // that only the page can work out: smooth, pinch, flatten, drag). Null while it cooks. id: the node, or the end of its
    // id (a Sculpt inside a Model). { strokes, n, B, cols, lo, size (in % of the height, x as wide as the canvas is),
    // unit (cells in 1 %), index (B³ entries of 4: slot, …), atlas: { w, h, data } (the slots in use) } — sculptread.js reads it.
    async readClay(id) {
      const m = items.find((x) => x.bricks && (x.id === id || x.id.endsWith('_' + id)));
      if (!m || !m.plan || m.dirty || !backend.allocW) return null;
      const L = m.bricks, strokes = m.strokes, box = OWN.slice(0, 3).map((k) => +opt[`${m.id}_${k}`] || 100), a = aspect();
      const tables = await backend.readGrid(m.grid, L.rows);
      const used = Math.max(1, m.plan.used + 1), rows = Math.min(L.atlas[1], Math.ceil(used / L.cols) * TILE);
      const atlas = await backend.readGrid(`g_${m.id}`, rows);
      if (!tables || !atlas || m.strokes !== strokes) return null;
      const count = L.B ** 3, index = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) { const at = ((L.shown + Math.floor(i / ROW)) * tables.w + (i % ROW)) * 4; index.set(tables.data.subarray(at, at + 4), i * 4); }
      const { lo, size } = boxIn(a, box, L.n);
      return { strokes, n: L.n, B: L.B, cols: L.cols, lo, size, aspect: a, unit: backend.allocH * 0.01, index, atlas };
    },
    // How many strokes a Sculpt on bricks worked out since it was made (for the tests: a loop works none out again).
    passed(id) { return items.find((m) => m.id === id)?.passed || 0; },
    // Did the bricks of a Sculpt run out (strokes left out)?
    full(id) { return !!items.find((m) => m.id === id)?.full; },
    // The grids of the Sculpts on bricks, which a rewind keeps: their clay is worked out from the strokes, what goes in and
    // "played", never from the time itself, so after a loop they hold what a build would (and what changed since, such as
    // fewer strokes played at the start, is cooked as any change is).
    kept() { return new Set(items.filter((m) => m.bricks).flatMap((m) => [m.grid, `g_${m.id}`, `g_${m.id}_w`])); },
    // The grids were made again: all of it again. With "rewound", those of kept() were not.
    forget(rewound = false) { for (const m of items) if (!(rewound && m.bricks)) m.sentAt = ''; },
  };
}
