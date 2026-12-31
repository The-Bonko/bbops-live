// bbops live — the caches of the Cache In nodes of a graph: a simulation from a file (.bbcache, cachefile.js), played
// back on the fixed step.
//
// The file stays in memory as it is. The grid of a node holds a few pictures of it at a time (SLOTS of them, each
// "rows" rows high): before the steps of a frame are worked out, the pictures those steps look at are put there, and
// every step is told in which slots its two pictures are and how far it is between them. So a step always shows the
// same, whatever came before it: it scrubs, jumps and renders exactly, and the length of a cache does not count.

import { readFile, isLocal, localName } from './files.js';
import { readCache, cacheMoment, CACHE_ACROSS, CACHE_SLOTS } from './cachefile.js';

const KEEP = 3; // files kept between graphs
const done = new Map(); // src -> Promise of what readCache gives
function cacheOf(src) {
  if (!done.has(src)) {
    done.set(src, (async () => {
      const name = isLocal(src) ? localName(src) : src;
      let blob;
      try { blob = await readFile(src); } catch (e) { throw new Error(String(e.message).replace('the film', 'the cache')); }
      if (blob.size > 1.5e9) throw new Error(`the cache "${name.slice(0, 60)}" is larger than 1.5 GB: write fewer points or fewer pictures`);
      try { return await readCache(await blob.arrayBuffer()); } catch (e) { throw new Error(`the cache "${name.slice(0, 60)}": ${e.message}`); }
    })());
    done.get(src).catch(() => done.delete(src));
    while (done.size > KEEP) done.delete(done.keys().next().value);
  }
  return done.get(src);
}

// list: [{ id, grid, n, src, end }]. changed(): a cache is there (or could not be read).
// value(key, step): what a slider is at a step (its keys count). DT: seconds per step.
export function createCaches(list, { backend, opt, changed, value, DT }) {
  let dead = false;
  const items = list.map((m) => ({ ...m, rows: Math.ceil(m.n / CACHE_ACROSS), got: null, wrong: '', ready: null, slots: new Array(CACHE_SLOTS).fill(-1), sentAt: '', buf: null }));
  function load(m, src) {
    m.src = src; m.got = null; m.wrong = ''; m.slots.fill(-1); opt[m.id + '_ready'] = 0;
    if (!src) { m.ready = Promise.resolve(); return; }
    m.ready = cacheOf(src).then((v) => { if (dead || m.src !== src) return; m.got = v.points; m.slots.fill(-1); changed(); },
      (e) => { if (dead || m.src !== src) return; m.wrong = e.message; console.warn('bbops live: ' + e.message); changed(); });
  }
  for (const m of items) load(m, m.src);
  const moment = (m, step) => cacheMoment(step * DT - value(m.id + '_start', step), m.got, value(m.id + '_speed', step), m.end);
  function put(m, slot, frame) {
    const wide = CACHE_ACROSS * 8;
    if (!m.buf) m.buf = new Float32Array(m.rows * wide);
    m.got.into(frame, m.n, m.buf);
    backend.writeRowsAt(m.grid, slot * m.rows, m.rows, m.buf);
    m.slots[slot] = frame;
  }
  return {
    has: (k) => items.some((m) => k === m.id + '_src'),
    load(k, src) { const m = items.find((x) => k === x.id + '_src'); if (m && src !== m.src) load(m, src); },
    // Before the steps of a frame: the pictures those steps look at go into the grid.
    send(steps) {
      for (const m of items) {
        if (!m.got || !backend.allocW) continue;
        const at = `${backend.allocW} ${backend.allocH}`; // (a grid that was made again is empty)
        if (m.sentAt !== at) { m.slots.fill(-1); m.sentAt = at; }
        const need = [];
        // (the last step first: it is the one that is drawn, and it is exact; a frame of more steps than the slots hold
        // gives the steps before it the nearest picture there is, see at)
        for (const s of [...steps].reverse()) { const { a, b } = moment(m, s); for (const f of [a, b]) if (!need.includes(f) && need.length < CACHE_SLOTS) need.push(f); }
        for (const f of need) {
          if (m.slots.includes(f)) continue;
          let slot = m.slots.findIndex((x) => x < 0);
          if (slot < 0) slot = m.slots.findIndex((x) => !need.includes(x));
          if (slot >= 0) put(m, slot, f);
        }
      }
    },
    // For one step: in which slots its two pictures are, how far it is between them, and how fast the pictures go.
    at(step) {
      for (const m of items) {
        if (!m.got) { opt[m.id + '_ready'] = 0; continue; }
        const { a, b, mix, way } = moment(m, step);
        let sa = m.slots.indexOf(a), sb = m.slots.indexOf(b);
        if (sa < 0 && sb < 0) { let best = Infinity; m.slots.forEach((f, i) => { if (f >= 0 && Math.abs(f - a) < best) { best = Math.abs(f - a); sa = i; } }); }
        // (a frame with more steps than the slots hold: the picture that is there, without a blend)
        opt[m.id + '_a'] = sa >= 0 ? sa : Math.max(sb, 0); opt[m.id + '_b'] = sb >= 0 ? sb : Math.max(sa, 0); opt[m.id + '_mix'] = sa >= 0 && sb >= 0 ? mix : 0;
        opt[m.id + '_rate'] = sa >= 0 && sb >= 0 && a !== b ? m.got.fps * Math.abs(value(m.id + '_speed', step)) * way : 0;
        opt[m.id + '_ready'] = sa >= 0 || sb >= 0 ? 1 : 0;
      }
    },
    forget() { for (const m of items) m.slots.fill(-1); },
    // What a cache holds, for the panel: { count, frames, fps, seconds }.
    about: (id) => { const m = items.find((x) => x.id === id); return m?.got ? { count: m.got.count, frames: m.got.frames, fps: m.got.fps, seconds: m.got.frames / m.got.fps, colour: m.got.colour } : null; },
    get problems() { return items.filter((m) => m.wrong).map((m) => [m.id, m.wrong]); },
    loaded: () => Promise.all(items.map((m) => m.ready)),
    destroy() { dead = true; },
  };
}
