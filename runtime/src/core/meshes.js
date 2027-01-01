// bbops live — the models of the Mesh In nodes of a graph: each read and turned into a volume once (in a worker,
// meshworker.js), and put in the grid of its node before a picture is drawn.
//
// A model and its number of cells are worked out once per page: a graph that is built again, or a second node with
// the same model, finds it here, and the next visit finds it in the storage of this browser (meshstore.js).
// Until it is there the node gives nothing.

import { readFile, isLocal, localName } from './files.js';
import { meshKey, keptMesh, keepMesh } from './meshstore.js';
import { TEX_SLOT, TEX_SIDE, TEX_SLOTS, MAT_CELLS, MAT_SLOTS, glowGrid } from './meshtris.js';
import { noteMeshLook } from './meshlooks.js';

const KEEP = 4; // models kept between graphs
const done = new Map(); // "n src" -> Promise of { data, n, cols, size, extent, triangles }
let worker = null, jobs = 0;
const waiting = new Map();
function work(bytes, base, n, kind, bvh = false) {
  if (!worker) {
    worker = new Worker(new URL('./meshworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const w = waiting.get(data.job); waiting.delete(data.job); if (data.wrong) w.no(new Error(data.wrong)); else w.yes(data); };
    worker.onerror = (e) => { for (const w of waiting.values()) w.no(new Error(e.message || 'the model could not be read')); waiting.clear(); worker = null; };
  }
  const job = ++jobs;
  return new Promise((yes, no) => { waiting.set(job, { yes, no }); worker.postMessage({ job, bytes, base, n, kind, bvh }, [bytes]); });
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
// A model as triangles (the wire "mesh" of a Mesh In): read in the worker, once per page, file and how many triangles the grid holds.
// bvh: with the tree of boxes over them too (meshbvh.js).
function trisOf(src, n, bvh = false) {
  const key = `tris ${n} ${bvh ? 'bvh ' : ''}${src}`;
  if (!done.has(key)) {
    const base = isLocal(src) ? '' : new URL(src, location.href).href;
    done.set(key, (async () => {
      const name = isLocal(src) ? localName(src) : src;
      let blob;
      try { blob = await readFile(src); } catch (e) { throw new Error(String(e.message).replace('the film', 'the model')); }
      if (blob.size > 256e6) throw new Error(`the model "${name.slice(0, 60)}" is larger than 256 MB`);
      const t = await work(await blob.arrayBuffer(), base, n, 'tris', bvh);
      if (t.kept < t.stored) console.warn(`bbops live: the model "${name.slice(0, 60)}" has ${t.stored} triangles; this target holds ${t.kept} (Mesh In, "triangles")`);
      return t;
    })());
    done.get(key).catch(() => done.delete(key));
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

// The materials of a Mesh In with the slots of their pictures counted from where its pictures start among those of every
// Mesh In ("meshtex"): texel 1 of each material is rough, metal, slot (-1 is none).
function matsFrom(mat, base) {
  if (!base) return mat;
  const out = mat.slice();
  for (let m = 0; m < out.length; m += MAT_CELLS * 4) for (const j of MAT_SLOTS) if (out[m + j] > -0.5) out[m + j] = out[m + j] + base < TEX_SLOTS ? out[m + j] + base : -1;
  return out;
}

// list: [{ id, grid, src, n, kind ('splat' for a Splat In, 'tris' for the triangles of a Mesh In: grid, objs, mats, pics, cdf, glows, bvh),
// keep, sh, bands (the grid of its colour by the angle) }]. changed(): a model is there (or could not be read).
// picks: [{ id, mesh, key, object }], the Object Picks (and the Scatter on Surface nodes, key "on") of the graph: the Mesh In whose objects they feel, and the name asked
// for. Each gets the numbers of the objects that name stands for ("from", "to", counted from 1; see objectpick.js).
// relook: the file of a Mesh In whose rays meet its triangles has a metal or a normal map the graph was built without.
export function createMeshes(list, { backend, opt, changed, picks = [], relook = () => {} }) {
  let dead = false;
  const asked = picks.map((p) => ({ ...p, done: null }));
  // The objects a name stands for: the first one whose path holds it, and those after it that do too (what a group holds
  // lies one after another). An empty name is every object; a name that is not there is none.
  function resolve(p) {
    const m = items.find((x) => x.id === p.mesh && x.kind === 'tris' && x.got), want = String(p.object || '').trim().toLowerCase();
    if (p.done && p.done.got === m?.got && p.done.want === want) return;
    p.done = { got: m?.got, want };
    let from = 1, to = 1e6;
    if (want) {
      from = -5; to = -5;
      const paths = m?.got.paths || [];
      const first = paths.findIndex((path) => path.some((n) => n.toLowerCase() === want));
      if (first >= 0) { let last = first; while (last + 1 < paths.length && paths[last + 1].some((n) => n.toLowerCase() === want)) last++; from = first + 1; to = last + 1; }
      else if (m) console.warn(`bbops live: ${p.id}: no object is called "${p.object}" (${m.got.names.slice(0, 8).join(', ')}${m.got.names.length > 8 ? ', …' : ''})`);
    }
    opt[p.id + '_from'] = from; opt[p.id + '_to'] = to;
  }
  const items = list.map((m) => ({ ...m, got: null, wrong: '', sent: false, ready: null }));
  // (relook: also when the file has a metal or a normal map that this graph was built without (knew false), though another
  // page of the same graph noted it first, while this one was built)
  function load(m, src) {
    m.src = src; m.got = null; m.wrong = ''; m.sent = false;
    if (m.kind === 'tris') { opt[m.id + '_tris'] = 0; opt[m.id + '_objs'] = 0; } else opt[m.id + '_ready'] = 0;
    if (!src) { m.ready = Promise.resolve(); return; }
    m.ready = (m.kind === 'splat' ? splatsOf(src, m.n, m.keep, m.sh) : m.kind === 'tris' ? trisOf(src, m.n, !!m.bvh) : volumeOf(src, m.n)).then((v) => { if (dead || m.src !== src) return; m.got = v; m.sent = false; changed(); if (m.bvh && (noteMeshLook(src, v.looks) || ((v.looks?.metal || v.looks?.maps) && m.knew === false && src === list.find((x) => x.id === m.id)?.src))) relook(); },
      (e) => { if (dead || m.src !== src) return; m.wrong = e.message; console.warn('bbops live: ' + e.message); changed(); });
  }
  for (const m of items) load(m, m.src);
  // The pictures of the triangles of every Mesh In together, in the slots of one grid ("meshtex"): each model from where
  // the one before it ends (the slots of its materials are counted from there: matsFrom).
  // After those of the models: the pictures of the frozen meshes (core/cooks.js claims them: tex holds its pictures one
  // after another, moved() is called when they get other slots).
  let pictured = true;
  const extras = new Map();
  const firstFree = () => items.reduce((s, m) => s + (m.kind === 'tris' && m.got ? m.got.pictures || 0 : 0), 0);
  function place(tell) { let base = firstFree(); for (const e of extras.values()) { if (e.base !== base) { const was = e.base; e.base = base; if (tell && was >= 0) e.moved(); } base += e.pictures; } }
  function sendPictures() {
    const side = TEX_SLOT * TEX_SIDE, all = new Uint16Array(side * side * 4);
    let base = 0, grid = extras.size ? 'meshtex' : '';
    for (const m of items) {
      if (m.kind !== 'tris' || !m.got) continue;
      grid = m.pics; if (m.base !== base) { m.base = base; if (m.sent) backend.writeRows(m.mats, 1, matsFrom(m.got.mat, base)); }
      const own = m.got.pictures || 0;
      for (let k = 0; k < own && base + k < TEX_SLOTS; k++) {
        const from = [(k % TEX_SIDE) * TEX_SLOT, (k / TEX_SIDE | 0) * TEX_SLOT], to = [((base + k) % TEX_SIDE) * TEX_SLOT, ((base + k) / TEX_SIDE | 0) * TEX_SLOT];
        for (let y = 0; y < TEX_SLOT; y++) all.set(m.got.tex.subarray(((from[1] + y) * side + from[0]) * 4, ((from[1] + y) * side + from[0] + TEX_SLOT) * 4), ((to[1] + y) * side + to[0]) * 4);
      }
      base += own;
    }
    place(true);
    for (const e of extras.values()) for (let k = 0; k < e.pictures && e.base + k < TEX_SLOTS; k++) {
      const to = [((e.base + k) % TEX_SIDE) * TEX_SLOT, ((e.base + k) / TEX_SIDE | 0) * TEX_SLOT];
      for (let y = 0; y < TEX_SLOT; y++) all.set(e.tex.subarray((k * TEX_SLOT + y) * TEX_SLOT * 4, (k * TEX_SLOT + y + 1) * TEX_SLOT * 4), ((to[1] + y) * side + to[0]) * 4);
    }
    if (grid) backend.writeRows(grid, side, all);
    pictured = true;
  }
  return {
    // The pictures of a frozen mesh: where they start among all pictures.
    claim(id, tex, pictures, moved) { const e = extras.get(id); if (!e || e.tex !== tex) { extras.set(id, { tex, pictures, base: -1, moved }); pictured = false; } else e.moved = moved; place(false); return extras.get(id).base; },
    has: (k) => items.some((m) => k === m.id + '_src') || asked.some((p) => k === p.id + '_' + (p.key || 'object')),
    load(k, src) { for (const p of asked) if (k === p.id + '_' + (p.key || 'object')) { p.object = src; resolve(p); } for (const m of items) if (k === m.id + '_src' && src !== m.src) load(m, src); }, // (a Mesh In can give its volume and its triangles)
    // Before a picture: a model that is there goes into its grid (again, after the grids were emptied).
    send() {
      for (const m of items) {
        // (a model that went, its file cleared or not read: the parts that glowed light nothing any more)
        if (!m.got) { if (m.glowSent && backend.allocW) { backend.writeRows(m.glows, 1, new Float32Array(glowGrid()[0] * 4)); m.glowSent = false; } continue; }
        if (m.kind === 'tris') {
          if (!m.sent && backend.allocW) {
            backend.writeRows(m.grid, m.got.triRows, m.got.tri); backend.writeRows(m.objs, m.got.objRows, m.got.obj); backend.writeRows(m.mats, 1, matsFrom(m.got.mat, m.base || 0)); if (m.cdf) backend.writeRows(m.cdf, m.got.cdfRows, m.got.cdf); if (m.bvh && m.got.bvh) backend.writeRows(m.bvh, m.got.bvhRows, m.got.bvh); if (m.glows && m.got.glow) { backend.writeRows(m.glows, 1, m.got.glow); m.glowSent = true; }
            if (m.got.tex) pictured = false;
            m.sent = true;
          }
          if (m.sent) { opt[m.id + '_tris'] = m.got.drawn; opt[m.id + '_objs'] = m.got.objects; }
          continue;
        }
        if (!m.sent && backend.allocW) { backend.writeRows(m.grid, m.got.size[1], m.got.data); if (m.bands && m.got.bands) backend.writeRows(m.bands, m.got.size[1], m.got.bands); m.sent = true; }
        if (m.sent) opt[m.id + '_ready'] = 1;
      }
      // (after the triangles: a model that came in this picture brings its pictures along, not one picture later)
      if (!pictured && backend.allocW) sendPictures();
      for (const p of asked) resolve(p);
    },
    forget() { for (const m of items) { m.sent = false; m.glowSent = false; } pictured = !items.some((m) => m.kind === 'tris' && m.got?.tex) && !extras.size; },
    // The names of the objects of a Mesh In, and of their parents, once its model is read (Object Pick, the studio).
    objectsOf: (id) => { const m = items.find((x) => x.id === id && x.kind === 'tris' && x.got); return m ? { names: m.got.names, parents: m.got.parents, paths: m.got.paths } : null; },
    get problems() { return items.filter((m) => m.wrong).map((m) => [m.id, m.wrong]); },
    loaded: () => Promise.all(items.map((m) => m.ready)),
    destroy() { dead = true; },
  };
}
