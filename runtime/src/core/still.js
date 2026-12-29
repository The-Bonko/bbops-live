// bbops live — results that stand still are kept.
//
// A node that holds its result (a Circle Packing, a Volume Surface, a Shade, a Rasterize, a Blur on "full") is worked out
// again before every picture. When nothing it reads has changed since the last time, that gives the same texels: the
// numbers its kernels read (each slider, the time, the pointer, the size of the canvas) and the textures (the grids of
// other nodes, the mask of the page, a picture, the curves). Then its passes are left out, and so are those of the nodes
// after it that only read it. It changes nothing a picture shows: what a kernel would have written is what is there.
//
// Only a node whose result is made fresh from what it reads takes part. One whose steps read a grid of its own before
// they write it (a simulation, a picture that settles over pictures, light that adds up) has a memory, and always runs.
// A texture this does not know how it changes (one written outside the passes and the uploads below) means the node
// always runs as well.
//
// The backend says when a texture changes: every upload and every grid another part takes in its hand counts, and so
// does everything that puts grids back (a rebuild that keeps them, a cache, the pictures in between of a render).

export function createStill(backend, prog) {
  const version = new Map(); // texture -> how often it was written
  let epoch = 0; // everything at once: a reset, grids put back, a picture in between
  // (what was there before this was made: the grids of the graph, the page and the picture, all as they are now)
  for (const g of [...Object.keys(prog.grids || {}), 'mask', 'text', 'fine', 'image', 'keytable']) version.set(g, 0);
  const bump = (name) => version.set(name, (version.get(name) || 0) + 1);
  const wrap = (key, name) => { const f = backend[key]; if (typeof f !== 'function') return; backend[key] = function (...a) { const r = f.apply(this, a); bump(name(a)); return r; }; };
  const whole = (key) => { const f = backend[key]; if (typeof f !== 'function') return; backend[key] = function (...a) { epoch++; return f.apply(this, a); }; };
  wrap('uploadMask', (a) => a[3] || 'mask');
  wrap('uploadImage', () => 'image');
  for (const k of ['keepPicture', 'usePicture', 'dropPicture']) wrap(k, () => 'image');
  wrap('uploadSheet', (a) => a[0]);
  for (const k of ['writeRows', 'writeRowsAt', 'writeSpan', 'writeGrid', 'lend']) wrap(k, (a) => a[0]);
  // (a grid handed out may be written by whoever has it: Live Depth, a comp)
  { const f = backend.gridTexture; if (typeof f === 'function') backend.gridTexture = (name) => { bump(name); return f(name); }; }
  for (const k of ['reset', 'again', 'restore', 'ensureGrid', 'enter', 'free', 'between', 'writeIn', 'forget']) whole(k);

  // The numbers of the uniforms a pass reads, as places in the Float32Array of a step.
  const places = new Map();
  const placesOf = (pass) => {
    let got = places.get(pass);
    if (!got) {
      const seen = new Set(), code = prog.passes[pass]?.code || '';
      for (const m of code.matchAll(/P\[(\d+)\]\.([xyzw]+)/g)) for (const ch of m[2]) seen.add(+m[1] * 4 + 'xyzw'.indexOf(ch));
      got = [...seen].sort((a, b) => a - b); places.set(pass, got);
    }
    return got;
  };
  const kept = new Map(); // node -> what it read when it was last worked out
  let left = 0, ran = 0;

  return {
    get stats() { return { left, ran }; },
    // How often a texture was written (with the times everything was put back), for what keeps a signature of its own (core/sculpts.js).
    versionOf: (name) => `${epoch}.${version.get(name) ?? -1}`,
    clear() { epoch++; },
    // The passes of a node have been put in the run: the grids they write are other ones now.
    wrote(items) { for (const it of items) { const p = prog.passes[it.pass]; if (!p) continue; bump(it.to || p.to); for (const g of p.also || []) bump(g); } },
    // May the passes of this node be left out? items: what the plan was going to run for it; U(slot): the numbers of a step;
    // extra: what else decides how it is worked out (the size of the picture, how many rounds).
    same(id, items, U, extra, waits) {
      const own = new Set(), parts = [epoch, extra], mine = new Set();
      for (const it of items) { const p = prog.passes[it.pass]; if (!p || it.clear) { kept.delete(id); return false; } mine.add(it.to || p.to); for (const g of p.also || []) mine.add(g); }
      for (const it of items) {
        const p = prog.passes[it.pass], to = [it.to || p.to, ...(p.also || [])];
        for (const r of p.reads || []) {
          if (own.has(r)) continue; // written before, in this same run
          if (mine.has(r)) { kept.delete(id); return false; } // a grid of its own, from the time before: a memory
          const v = version.get(r);
          if (v === undefined) { kept.delete(id); return false; } // a texture that changes in a way unknown here
          parts.push(r, v);
        }
        for (const g of to) own.add(g);
        const u = U(it.slot || 0);
        parts.push(it.pass, it.repeat ?? 1, it.count ?? -1, ...placesOf(it.pass).map((i) => u[i]));
      }
      const sig = parts.join(',');
      if (kept.get(id) === sig) { left++; return true; }
      // (a pass that is not built yet does not run: then there is nothing to keep)
      if (items.some((it) => waits(it.pass))) kept.delete(id); else kept.set(id, sig);
      ran++;
      return false;
    },
  };
}
