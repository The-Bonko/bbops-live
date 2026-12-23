// bbops live — the models of the Mesh In nodes of a graph: each read and turned into a volume once (in a worker,
// meshworker.js), and put in the grid of its node before a picture is drawn.
//
// A model and its number of cells are worked out once per page: a graph that is built again, or a second node with
// the same model, finds it here, and the next visit finds it in the storage of this browser (meshstore.js).
// Until it is there the node gives nothing.

import { readFile, isLocal, localName } from './files.js';
import { meshKey, keptMesh, keepMesh } from './meshstore.js';

const KEEP = 4; // models kept between graphs
const done = new Map(); // "n src" -> Promise of { data, n, cols, size, extent, triangles }
let worker = null, jobs = 0;
const waiting = new Map();
function work(bytes, base, n) {
  if (!worker) {
    worker = new Worker(new URL('./meshworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const w = waiting.get(data.job); waiting.delete(data.job); if (data.wrong) w.no(new Error(data.wrong)); else w.yes(data); };
    worker.onerror = (e) => { for (const w of waiting.values()) w.no(new Error(e.message || 'the model could not be read')); waiting.clear(); worker = null; };
  }
  const job = ++jobs;
  return new Promise((yes, no) => { waiting.set(job, { yes, no }); worker.postMessage({ job, bytes, base, n }, [bytes]); });
}
function volumeOf(src, n) {
  const key = `${n} ${src}`;
  if (!done.has(key)) {
    const base = isLocal(src) ? '' : new URL(src, location.href).href;
    done.set(key, (async () => {
      const name = isLocal(src) ? localName(src) : src;
      let blob;
      try { blob = await readFile(src); } catch (e) { throw new Error(String(e.message).replace('the film', 'the model')); }
      if (blob.size > 256e6) throw new Error(`the model "${name.slice(0, 60)}" is larger than 256 MB`);
      const bytes = await blob.arrayBuffer();
      const key = await meshKey(bytes, base, n).catch(() => '');
      const kept = key && await keptMesh(key);
      if (kept) return kept;
      const v = await work(bytes, base, n);
      if (key) keepMesh(key, name.slice(0, 200), v);
      return v;
    })());
    done.get(key).catch(() => done.delete(key)); // (chosen again, it is tried again)
    while (done.size > KEEP) done.delete(done.keys().next().value);
  }
  return done.get(key);
}
// A splat capture (Splat In): read and tidied in plain code (splats.js), once per page, file, count and tidiness.
function splatsOf(src, n, keep, sh) {
  const key = `splat ${n} ${keep} ${sh ? 'sh' : ''} ${src}`;
  if (!done.has(key)) {
    done.set(key, (async () => {
      const name = isLocal(src) ? localName(src) : src;
      let blob;
      try { blob = await readFile(src); } catch (e) { throw new Error(String(e.message).replace('the film', 'the capture')); }
      if (blob.size > 1e9) throw new Error(`the capture "${name.slice(0, 60)}" is larger than 1 GB`);
      const { splatGridOf } = await import('./splats.js');
      try { const g = await splatGridOf(await blob.arrayBuffer(), name, n, keep, sh); return { data: g.data, bands: g.bands, size: [0, g.rows], kept: g.kept, read: g.read }; } catch (e) { throw new Error(`the capture "${name.slice(0, 60)}": ${e.message}`); }
    })());
    done.get(key).catch(() => done.delete(key));
    while (done.size > KEEP) done.delete(done.keys().next().value);
  }
  return done.get(key);
}

// list: [{ id, grid, src, n, kind ('splat' for a Splat In), keep, sh, bands (the grid of its colour by the angle) }]. changed(): a model is there (or could not be read).
export function createMeshes(list, { backend, opt, changed }) {
  let dead = false;
  const items = list.map((m) => ({ ...m, got: null, wrong: '', sent: false, ready: null }));
  function load(m, src) {
    m.src = src; m.got = null; m.wrong = ''; m.sent = false; opt[m.id + '_ready'] = 0;
    if (!src) { m.ready = Promise.resolve(); return; }
    m.ready = (m.kind === 'splat' ? splatsOf(src, m.n, m.keep, m.sh) : volumeOf(src, m.n)).then((v) => { if (dead || m.src !== src) return; m.got = v; m.sent = false; changed(); },
      (e) => { if (dead || m.src !== src) return; m.wrong = e.message; console.warn('bbops live: ' + e.message); changed(); });
  }
  for (const m of items) load(m, m.src);
  return {
    has: (k) => items.some((m) => k === m.id + '_src'),
    load(k, src) { const m = items.find((x) => k === x.id + '_src'); if (m && src !== m.src) load(m, src); },
    // Before a picture: a model that is there goes into its grid (again, after the grids were emptied).
    send() {
      for (const m of items) {
        if (!m.got) continue;
        if (!m.sent && backend.allocW) { backend.writeRows(m.grid, m.got.size[1], m.got.data); if (m.bands && m.got.bands) backend.writeRows(m.bands, m.got.size[1], m.got.bands); m.sent = true; }
        if (m.sent) opt[m.id + '_ready'] = 1;
      }
    },
    forget() { for (const m of items) m.sent = false; },
    get problems() { return items.filter((m) => m.wrong).map((m) => [m.id, m.wrong]); },
    loaded: () => Promise.all(items.map((m) => m.ready)),
    destroy() { dead = true; },
  };
}
