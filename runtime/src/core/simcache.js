// bbops live — the sim cache: the state of a simulation at steps along the way, so going back, a part that plays
// again and a render from a later frame start at the nearest of them instead of at step 0 (index.js).
//
//   const cache = createSimCache({ backend, grids, budget });   grids: the names of the grids that are its memory
//   cache.passed(from, to, cpu)   steps from..to were just taken: keep a copy when one is due (cpu: what index.js keeps)
//   cache.near(frame)             the kept step nearest at or before frame, or null
//   cache.restore(entry)          put its grids back; false when they no longer fit (the canvas changed size)
//   cache.clear()                 something that steers the simulation changed: no copy is right any more
//   cache.steps                   the kept steps, in order (for the line under the timeline)
//
// A copy every `every` steps (30: half a second). Over the budget every other copy goes and the distance doubles, so a
// long simulation keeps copies over its whole length, further apart.
//
// On disk. A simulation whose one copy is larger than the budget (the coral of a Volume Grow at 384 cells: 1.9 GB) keeps
// its copies on disk instead, in the storage of the browser (OPFS), when the backend can read its grids back (WebGPU):
// every `disk.every` steps (120: two seconds), within `disk.budget`, thinned out in the same way. Writing one takes a moment
// (one at a time; a copy that is due while the last one is still on its way is left out). Going back to one is async:
//   cache.nearFar(frame)          the nearest copy in memory or on disk
//   await cache.load(entry)       what to give backend.writeIn, or null
// The files go when the copies do, and a new cache takes away what an older one of this page left.
const DIR = 'bbops-live-simcache';
let lastDir = null, wiped = false;
async function root() {
  const top = await navigator.storage.getDirectory();
  if (!wiped) { wiped = true; await top.removeEntry(DIR, { recursive: true }).catch(() => {}); } // (left by an earlier visit)
  return top.getDirectoryHandle(DIR, { create: true });
}

// What earlier visits left on disk, away (not the copies this page uses now): for when the storage of the site is full.
export async function freeLeftovers() {
  try {
    const top = await navigator.storage.getDirectory(), d = await top.getDirectoryHandle(DIR).catch(() => null);
    if (!d) return;
    if (!lastDir) { await top.removeEntry(DIR, { recursive: true }); wiped = true; return; }
    for await (const [n] of d.entries()) if (n !== lastDir[1]) await d.removeEntry(n, { recursive: true }).catch(() => {});
  } catch { /* nothing to free */ }
}

export function createSimCache({ backend, grids, budget = 512 * 2 ** 20, every = 30, disk = null }) {
  const kept = new Map(); // step -> { step, k, cpu }
  let bytes = 0, gap = every;
  // On disk: only when one copy does not fit in memory, and the backend can read back.
  const can = !!(disk && backend.readOut && backend.sizeOf && typeof navigator !== 'undefined' && navigator.storage?.getDirectory);
  let big = false; // (decided at the first copy: the grids are made after the cache)
  const onDisk = new Map(); // step -> { step, disk: true, meta, cpu, bytes }
  let diskBytes = 0, diskGap = disk?.every || 120, busy = false, gen = 0, dir = null;
  const name = 'c' + Math.random().toString(36).slice(2);
  const folder = () => (dir ||= (async () => {
    const r = await root();
    if (lastDir) { const [rr, n] = lastDir; rr.removeEntry(n, { recursive: true }).catch(() => {}); }
    lastDir = [r, name];
    return r.getDirectoryHandle(name, { create: true });
  })());
  const unlink = (e) => folder().then((d) => d.removeEntry('s' + e.step, { recursive: true })).catch(() => {});
  const dropDisk = (step) => { const e = onDisk.get(step); if (!e) return; diskBytes -= e.bytes; onDisk.delete(step); unlink(e); };
  // Over the room: every other copy goes and the distance doubles, the oldest last of all (keep: the copy just made).
  const thin = (room, keep) => {
    while (diskBytes > room && onDisk.size > (onDisk.has(keep) ? 1 : 0)) {
      diskGap *= 2;
      let last = -1;
      for (const s of [...onDisk.keys()].sort((a, b) => a - b)) { const b = Math.floor(s / diskGap); if (b === last && s !== keep) dropDisk(s); else last = b; }
      const old = [...onDisk.keys()].filter((s) => s !== keep);
      if (diskBytes > room && old.length) dropDisk(Math.min(...old)); else if (diskBytes > room) break;
    }
  };
  async function spill(step, reading, cpu, g) {
    try {
      const got = await reading;
      // Never more than half of what the browser gives this site, less what else is kept there: the work itself is kept
      // in the same storage (keep.js), and a full one would leave it no room.
      const est = await navigator.storage.estimate?.().catch(() => null), cap = Math.min(disk.budget, est?.quota ? est.quota * 0.5 - Math.max(0, est.usage - diskBytes) : Infinity);
      thin(cap - got.size, step);
      if (diskBytes + got.size > cap) return; // (no room for one more copy: this one is left out)
      const d = await (await folder()).getDirectoryHandle('s' + step, { create: true });
      const meta = {};
      let i = 0;
      for (const [n, c] of Object.entries(got.grids)) {
        meta[n] = { cur: c.cur, w: c.w, h: c.h, row: c.row, was: c.was, files: [] };
        for (const part of c.parts) {
          const f = 'p' + i++, w = await (await d.getFileHandle(f, { create: true })).createWritable();
          await w.write(part); await w.close();
          meta[n].files.push(f);
        }
      }
      if (g !== gen) { (await folder()).removeEntry('s' + step, { recursive: true }).catch(() => {}); return; } // cleared meanwhile
      dropDisk(step);
      onDisk.set(step, { step, disk: true, meta, cpu, bytes: got.size });
      diskBytes += got.size;
      thin(cap, step);
    } catch { /* no room, or the page went: this copy is not there */ }
    finally { busy = false; }
  }
  const drop = (step) => { const e = kept.get(step); if (!e) return; backend.forget(e.k); bytes -= e.k.bytes; kept.delete(step); };
  const api = {
    get steps() { return [...new Set([...kept.keys(), ...onDisk.keys()])].sort((a, b) => a - b); },
    get bytes() { return bytes; },
    get disk() { return big ? { steps: [...onDisk.keys()].sort((a, b) => a - b), bytes: diskBytes } : null; },
    get every() { return big ? diskGap : gap; },
    passed(from, to, cpu) {
      if (can && !big && !kept.size && to > 0) big = backend.sizeOf(grids) > budget;
      if (big) {
        // (a copy of this step is on disk already: the same, since a change empties the cache; writing it again in its folder
        // and then dropping the old one would take the new files away)
        if (to <= 0 || busy || onDisk.has(to) || Math.floor(from / diskGap) === Math.floor(to / diskGap)) return false;
        busy = true;
        spill(to, backend.readOut(grids), cpu, gen);
        return true;
      }
      if (to <= 0 || Math.floor(from / gap) === Math.floor(to / gap)) return false;
      const k = backend.keep?.(grids);
      if (!k) return false;
      if (k.bytes > budget) { backend.forget(k); return false; } // (one copy alone is more than there is room for)
      drop(to);
      kept.set(to, { step: to, k, cpu });
      bytes += k.bytes;
      // Too much: one copy per stretch of a raster twice as wide, the newest one stays.
      while (bytes > budget && kept.size > 1) {
        gap *= 2;
        let last = -1;
        for (const s of api.steps) { const b = Math.floor(s / gap); if (b === last && s !== to) drop(s); else last = b; }
        if (bytes > budget && kept.size > 1) drop(Math.min(...kept.keys()));
      }
      return true;
    },
    near(frame) {
      let best = null;
      for (const e of kept.values()) if (e.step <= frame && (!best || e.step > best.step)) best = e;
      return best;
    },
    nearFar(frame) {
      let best = api.near(frame);
      for (const e of onDisk.values()) if (e.step <= frame && (!best || e.step > best.step)) best = e;
      return best;
    },
    async load(e) {
      try {
        const d = await (await folder()).getDirectoryHandle('s' + e.step), out = { grids: {} };
        for (const [n, m] of Object.entries(e.meta)) {
          const parts = [];
          for (const f of m.files) parts.push(new Uint8Array(await (await (await d.getFileHandle(f)).getFile()).arrayBuffer()));
          out.grids[n] = { ...m, parts };
        }
        return onDisk.get(e.step) === e ? out : null;
      } catch { return null; }
    },
    restore(e) { return !!e && !e.disk && backend.restore(e.k); },
    clear() { for (const s of [...kept.keys()]) drop(s); gap = every; gen++; for (const s of [...onDisk.keys()]) dropDisk(s); diskGap = disk?.every || 120; },
  };
  return api;
}
