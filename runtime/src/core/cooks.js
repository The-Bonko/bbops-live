// bbops live — the cooked mesh nodes while a graph runs (graph/cook.js): each cooked in a worker (cookworker.js) when
// what it is made of changes, beside the frames, and put into its grid when it is done.
//
//   - A result is kept by everything it is made of (its kind, its numbers, the curves and meshes that come in, the size of
//     the canvas), for the whole page: moving a slider back, or a graph that is built again, finds it at once.
//   - The result before stays drawn until the next one is there; a cook that a newer one makes useless is stopped (the
//     worker is ended and started again).
//   - A mesh from a live node comes in as a still copy: its pass draws it once and the grid is read back. It is made again
//     when a number of that chain changes (its signature), not when it moves by itself; the node says so (status).
//   - live: a cook is asked for after a frame and drawn when it comes. run(), step(), between() (exact): the step waits
//     until every cook is done, so a render is the same every time.

import { digest } from '../curves/geometry.js';
import { MANIFOLD, engineBytes } from './models.js';
import { COOK_ACROSS, FIELD_ACROSS, F, cookRows } from './cookgeo.js';
import { lookOf } from '../graph/cook.js';

const KEEP = 48; // results kept for the page
const kept = new Map(); // key -> { soup, n, left, ms }
const last = new Map(); // node -> the key of its last result (a graph built again shows it while it cooks anew)
const keep = (key, r) => { kept.delete(key); kept.set(key, r); while (kept.size > KEEP) kept.delete(kept.keys().next().value); };
let engine = null; // Promise of { js, wasm }
const NEEDS = new Set(['boolean', 'bevelextrude', 'revolve', 'sweep']);
const TOL = { low: 0.35, high: 0.2, ultra: 0.08 }; // how close a flattened curve stays to its bends, in CSS pixels

const hash = (s) => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const q = s.charCodeAt(i); a = Math.imul(a ^ q, 16777619); b = (Math.imul(b, 33) + q) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

// list: "cooks" of the graph (compile.js), upstream first. run: the curves runner (its cook(id)). feed(pass, step): draw
// one pass. view(): [w, h] of the canvas in CSS pixels. level: the quality.
// work: the work the canvas shows (mount option work): what a node showed last is that work's, not that of another work
// with a node of the same id.
export function createCooks(list, { backend, opt, run, feed, view, level, changed, folders = [], busy = () => false, work = '' }) {
  const lastOf = (id) => work + '\n' + id;
  let dead = false, worker = null, running = null, jobs = 0, byHand = 0, retry = 0;
  const items = list.map((x) => ({ ...x, want: '', shown: '', busy: '', wrong: '', ms: 0, n: 0, left: 0, stills: new Map(), asked: null, at: 0 }));
  const byId = new Map(items.map((x) => [x.id, x]));
  const waiting = []; // items whose job waits for the worker
  let settle = null; // resolves when nothing cooks and nothing waits

  function start() {
    worker = new Worker(new URL('./cookworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => done(data);
    worker.onerror = (e) => { const x = running?.item; if (x) { x.wrong = e.message || 'the cook stopped'; x.busy = ''; } running = null; worker?.terminate(); worker = null; pump(); };
  }
  function done(d) {
    const r = running;
    if (!r || r.job !== d.job) return;
    running = null;
    const x = r.item;
    x.busy = ''; x.ms = d.ms;
    if (d.wrong) { x.wrong = d.wrong; x.failed = r.key; console.warn(`bbops live: ${x.title}: ${d.wrong}`); } // (not tried again until something changes)
    else { x.wrong = ''; keep(r.key, { soup: d.soup, n: d.n, left: d.left, corners: d.corners, from: d.from, ms: d.ms }); last.set(lastOf(x.id), r.key); }
    if (!dead) { put(); changed(); }
    pump();
  }
  // The next job, when the worker is free.
  async function pump() {
    if (dead || running || !waiting.length) { if (!running && !waiting.length) { settle?.(); settle = null; } return; }
    const x = waiting.shift(), job = x.asked;
    if (!job || kept.has(job.key)) { x.busy = ''; return pump(); }
    if (!worker) start();
    const j = ++jobs;
    running = { job: j, item: x, key: job.key };
    x.busy = job.key; x.at = performance.now();
    let files;
    if (NEEDS.has(x.kind)) {
      try { files = await (engine ||= Promise.all(Object.values(MANIFOLD.files).map((f) => engineBytes(f, MANIFOLD.from, folders))).then(([js, wasm]) => ({ js, wasm }))); } catch (e) { engine = null; if (running?.job === j) { running = null; x.busy = ''; x.wrong = `Manifold could not be fetched: ${e.message}`; } return pump(); }
      if (running?.job !== j) return;
    }
    worker.postMessage({ ...job.body, job: j, ...(files ? { manifold: files } : null) });
  }
  // A grid holds what is shown of its node.
  function put() {
    if (!backend.allocW) return;
    for (const x of items) {
      if (!x.grid) continue;
      // (what it was made of last stands in while it cooks anew; when that cook failed only if this build showed it
      // already: else it may be of another graph with a node of the same id, and it would stay)
      if (x.want && x.failed === x.want && !kept.has(x.want) && (x.shown === 'failed' || x.shown !== last.get(lastOf(x.id)))) {
        if (x.shown !== 'failed') { const empty = new Float32Array(COOK_ACROSS * F); backend.writeRows(x.grid, 1, empty); x.shown = 'failed'; x.n = 0; opt[`${x.id}_held`] = 1; }
        continue;
      }
      const key = kept.has(x.want) ? x.want : last.get(lastOf(x.id));
      const r = key && kept.get(key);
      if (!r || x.shown === key) continue;
      const rows = Math.min(cookRows(x.most), cookRows(r.n)), data = new Float32Array(rows * COOK_ACROSS * F);
      data.set(r.soup.subarray(0, Math.min(r.soup.length, data.length)));
      data[0] = Math.min(r.n, rows * COOK_ACROSS - 1);
      backend.writeRows(x.grid, rows, data);
      x.shown = key; x.n = r.n; x.left = r.left; x.from = r.from;
      opt[`${x.id}_held`] = Math.max(r.n, 1); // (what draws it draws as many as there are: cook.js count)
    }
  }
  // The still copy of a live mesh, made again when its chain has other numbers.
  async function still(x, i, step, sig = (i.bake || i.field).sig(opt)) {
    const b = i.bake || i.field, s = x.stills.get(i.name);
    if (s?.sig === sig) return s.busy ? null : s;
    if (s?.busy) return null;
    if (busy()) { if (!retry) retry = setTimeout(() => { retry = 0; ask(step); }, 50); return null; } // (what comes in still cooks)
    const mine = { sig, busy: true, soup: null, key: '' };
    x.stills.set(i.name, mine);
    feed(b.pass, step);
    try {
      const data = await backend.readGrid(b.grid);
      if (!data) throw new Error('the video card was let go');
      mine.soup = data.data; mine.key = sig + ':' + b.n;
      if (i.bake) mine.soup[0] = b.n; // (a field has no head)
    } catch (e) { x.wrong = `the still copy of "${b.title}" could not be read: ${e.message}`; }
    mine.busy = false;
    if (!dead) { changed(); ask(step); }
    return null;
  }
  // What every node is made of now; a job for those whose result is not there.
  function ask(step) {
    if (dead) return;
    const v = view(), keys = new Map();
    for (const x of items) {
      const c = run?.cook(x.id);
      if (!c) { x.want = ''; if (!retry) retry = setTimeout(() => { retry = 0; ask(step); }, 50); continue; } // (before the first picture the curves are not worked out yet)
      if (x.runKey !== c.key + v) { x.runKey = c.key + v; x.content = hash(JSON.stringify([x.kind, c.params, v, level, x.groups || null, Object.entries(c.curves).map(([k, s]) => [k, digest(s, 2166136261)])])); x.params = c.params; x.curves = c.curves; }
      const meshes = {}, welds = {}, corners = {}, fields = {}, parts = [x.content];
      let ready = true;
      for (const i of x.ins) {
        if (i.curves) continue;
        if (i.cook) { const k = keys.get(i.cook); if (!k || !kept.has(k)) ready = false; else { parts.push(i.name + '=' + k); meshes[i.name] = kept.get(k).soup; corners[i.name] = kept.get(k).corners; } continue; }
        // (a cooked node before the live chain of a still copy: its result first, in its grid, and the copy made again with it)
        const ups = (i.bake || i.field).ups || [], upKeys = ups.map((u) => keys.get(u));
        if (upKeys.some((k) => !k || !kept.has(k))) { ready = false; continue; }
        if (ups.some((u) => { const y = byId.get(u); return y?.grid && y.shown !== keys.get(u); })) put();
        const s = x.stills.get(i.name), sig = (i.bake || i.field).sig(opt) + (ups.length ? '|' + upKeys.join(',') : '');
        if (!s || s.busy || s.sig !== sig) { ready = false; still(x, i, step, sig); continue; }
        if (!s.soup) { ready = false; continue; }
        parts.push(i.name + '=' + s.key);
        if (i.field) { fields[i.name] = s.soup; continue; }
        meshes[i.name] = s.soup; welds[i.name] = 2e-3; // (worked out on the video card, side by side: within 0.002 % of the height they are one)
      }
      const key = hash(parts.join('|'));
      keys.set(x.id, ready ? key : null);
      if (!ready) continue;
      x.want = key;
      if (kept.has(key)) { if (x.busy && x.busy !== key) cancel(x); continue; }
      if (x.busy === key || x.failed === key) continue;
      if (x.busy) cancel(x);
      x.failed = '';
      x.asked = { key, body: { kind: x.kind, params: x.params, groups: x.groups || {}, curves: x.curves, meshes, welds, corners, fields, view: v, most: x.most, tol: TOL[level] || TOL.high, look: lookOf(x.params) } };
      if (!waiting.includes(x)) waiting.push(x);
      x.busy = key;
    }
    put();
    pump();
  }
  // A cook that is no longer wanted: its worker is ended (a call to Manifold cannot be stopped halfway).
  function cancel(x) {
    const i = waiting.indexOf(x);
    if (i >= 0) waiting.splice(i, 1);
    if (running?.item === x) { worker?.terminate(); worker = null; running = null; }
    x.busy = '';
  }
  // A still copy that is read on the video card (a baked volume, cook.js) goes in again from what was read back, after
  // the grids were made again.
  function refill() {
    for (const x of items) for (const i of x.ins) { const s = i.field && x.stills.get(i.name); if (s?.soup && !s.busy) backend.writeGrid(i.field.grid, FIELD_ACROSS, i.field.rows, s.soup); }
  }
  const pending = () => items.some((x) => x.busy || [...x.stills.values()].some((s) => s.busy));

  return {
    touch() {}, film() {}, again() { for (const x of items) x.shown = ''; refill(); put(); }, update() {},
    live(step) { if (!byHand) ask(step); },
    // Before a step that has to be exact: everything cooked for it.
    async exact(step) {
      byHand++;
      try {
        // (until it is done: a heavy Boolean, or the first one that fetches its engine, takes seconds; a minute at most)
        for (let k = 0; k < 1200 && !dead; k++) {
          ask(step);
          if (!pending()) break;
          await new Promise((r) => { settle = r; setTimeout(r, 50); });
        }
        if (!dead && pending()) console.warn('bbops live: a cook was not done after a minute; this step goes on without it');
        put();
      } finally { byHand--; }
    },
    // The grids were made again: what is shown goes in once more.
    forget() { for (const x of items) x.shown = ''; refill(); put(); },
    loaded: () => Promise.resolve(),
    saved: async () => {},
    get problems() { return items.filter((x) => x.wrong).map((x) => [x.id, x.wrong]); },
    status: () => [],
    // For the studio: per node whether it cooks now, how long the last cook took, how many triangles it gave, and which
    // meshes it takes as a still copy.
    cooks: () => items.map((x) => ({ node: x.id, cooking: !!x.busy && !kept.has(x.busy) && x.failed !== x.busy, ms: Math.round(x.ms * 10) / 10, since: x.busy ? Math.round(performance.now() - x.at) : 0, tris: x.n, left: x.left, key: x.shown, ...(x.from != null ? { from: x.from } : null), still: x.ins.filter((i) => i.bake || i.field).map((i) => (i.bake || i.field).title) })),
    destroy() { dead = true; worker?.terminate(); worker = null; },
  };
}
