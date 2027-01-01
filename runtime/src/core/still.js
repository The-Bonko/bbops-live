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

import { layerName, layersOf } from './letterlayers.js';

export function createStill(backend, prog) {
  const version = new Map(); // texture -> how often it was written
  let epoch = 0; // everything at once: a reset, grids put back, a picture in between
  // (what was there before this was made: the grids of the graph, the page and the picture, all as they are now)
  for (const g of [...Object.keys(prog.grids || {}), 'mask', 'text', 'fine', 'image', 'keytable', ...Array.from({ length: layersOf(prog) - 1 }, (_, i) => [layerName('text', i + 1), layerName('fine', i + 1)]).flat()]) version.set(g, 0);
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
  // A grid as large as the picture is made anew, empty, when the size inside changes (the half picture of the Work Light
  // while a hand paints, index.js work): what wrote it has to write it again, also when the size comes back to the one it
  // was last worked out at. A writer that slept meanwhile (worklight.js) kept an empty grid, and the picture after the
  // work light showed the background alone for a moment (B, 30 Dec: a flash after Fill in Paint).
  backend.refitted = (name) => { bump(name); for (const [id, to] of writes) if (to.has(name)) kept.delete(id); };

  // A number a function puts in a name it never uses (the time of a Kernel whose code does not ask for it: "let t: f32 =
  // P[1].y;") is not read: those lines are left out before the places are counted.
  const unread = (code) => code.split(/(?=^(?:fn |vec4 |float |vec2 |vec3 ))/m).map((fn) => fn.replace(/^\s*(?:let (\w+): f32|float (\w+)) = P\[\d+\]\.[xyzw];\n/gm, (line, a, b) => ((fn.match(new RegExp(`\\b${a || b}\\b`, 'g')) || []).length > 1 ? line : ''))).join('');
  // The numbers of the uniforms a pass reads, as places in the Float32Array of a step.
  const places = new Map();
  const placesOf = (pass) => {
    let got = places.get(pass);
    if (!got) {
      const seen = new Set(), code = unread(prog.passes[pass]?.code || '');
      for (const m of code.matchAll(/P\[(\d+)\]\.([xyzw]+)/g)) for (const ch of m[2]) seen.add(+m[1] * 4 + 'xyzw'.indexOf(ch));
      got = [...seen].sort((a, b) => a - b); places.set(pass, got);
    }
    return got;
  };
  // The time (place 5) where it is only ever a factor beside a number that is 0 now (a Noise with a speed and a drift of
  // 0: "U.time * U.speed", "vec2f(U.driftX, U.driftY) * U.time") is not read: what the pass gives does not change with
  // it. Every place the time is read has to be such a product, else it counts. A factor after a "/" is not one
  // (a / b * time is (a / b) * time), nor is a time that is divided.
  const TIME = 'P[1].y', ONE = String.raw`P\[(\d+)\]\.([xyzw])`, TWO = String.raw`vec2f?\(\s*${ONE}\s*,\s*${ONE}\s*\)`;
  const LEFT = new RegExp(String.raw`(?:^|[^\w./%\]\s])\s*(?:${ONE}|${TWO})\s*\*\s*$`), RIGHT = new RegExp(String.raw`^\s*\*\s*(?:${ONE}|${TWO})`);
  const timed = new Map();
  const factorsOf = (pass) => {
    let got = timed.get(pass);
    if (got === undefined) {
      const code = unread(prog.passes[pass]?.code || ''), each = [];
      for (let i = code.indexOf(TIME); i >= 0 && got !== null; i = code.indexOf(TIME, i + 1)) {
        const before = code.slice(Math.max(0, i - 120), i), after = code.slice(i + TIME.length, i + TIME.length + 120), sides = [];
        for (const m of [before.match(LEFT), /[/%]\s*$/.test(before) ? null : after.match(RIGHT)]) {
          if (!m) continue;
          const g = m.slice(1).filter(Boolean), at = [];
          for (let k = 0; k < g.length; k += 2) at.push(+g[k] * 4 + 'xyzw'.indexOf(g[k + 1]));
          sides.push(at);
        }
        if (!sides.length) got = null; else each.push(sides);
      }
      if (got === undefined) got = each;
      timed.set(pass, got);
    }
    return got;
  };
  // (true where every place the time is read is beside a 0 now)
  const still0 = (pass, u) => { const f = factorsOf(pass); return !!f && f.every((sides) => sides.some((at) => at.every((i) => u[i] === 0))); };
  const valuesOf = (pass, u, frame) => { const no = still0(pass, u); return placesOf(pass).filter((i) => (frame || i !== 4) && !(no && i === 5)).map((i) => u[i]); };
  const kept = new Map(); // node -> what it read when it was last worked out
  const writes = new Map(); // node -> the grids it writes
  let left = 0, ran = 0, pictures = 0; // (pictures: the times the picture itself was left as the canvas shows it)
  let writers = null, order = null; // (reads(): texture -> the passes that write it; pass -> its place in the run)
  const why = {}; // node -> why it was worked out the last time (for tools: a grid of its own, a texture, a number)

  return {
    get stats() {
      const told = {};
      for (const [id, w] of Object.entries(why)) {
        if (typeof w === 'string') { told[id] = w; continue; }
        const [was, now] = w.map((x) => x?.split(','));
        told[id] = !was ? 'first' : 'changed ' + now.map((x, i) => (x !== was[i] ? `${now[i - 1] ?? ''}=${x}` : '')).filter(Boolean).slice(0, 3).join(' ');
      }
      return { left, ran, pictures, why: told };
    },
    // How often a texture was written (with the times everything was put back), for what keeps a signature of its own (core/sculpts.js).
    versionOf: (name) => `${epoch}.${version.get(name) ?? -1}`,
    clear() { epoch++; },
    // The passes of a node have been put in the run: the grids they write are other ones now.
    // A grid put back as it was before the first step (a Scenes, when a scene comes into view or one is empty) is changed
    // too.
    // by: the node they are of. A grid that another node writes as well (or a Scenes clears) is no longer what that
    // node kept, so it has to write it again.
    wrote(items, by) {
      const gone = (g) => { for (const [id, to] of writes) if (id !== by && to.has(g)) kept.delete(id); };
      for (const it of items) {
        if (it.clear) { bump(it.clear); gone(it.clear); continue; }
        const p = prog.passes[it.pass]; if (!p) continue;
        for (const g of [it.to || p.to, ...(p.also || [])]) { bump(g); gone(g); }
      }
    },
    // What a set of passes reads from outside it (light that settles, compile.js): the textures that "own" does not hold
    // and the numbers, without the step number, which only picks the rays left to chance. The time does count: where a
    // pass reads it, it comes from what the Shade lights (a noise that drifts, a shape that swings), so that moves.
    outside(items, own, U, extra) {
      const parts = [epoch, extra];
      for (const it of items) {
        const p = prog.passes[it.pass]; if (!p) continue;
        for (const r of p.reads || []) if (!own.has(r)) parts.push(r, version.get(r) ?? 'x' + epoch + '.' + Math.random());
        const u = U(it.slot || 0);
        parts.push(...valuesOf(it.pass, u, false));
      }
      return parts.join(',');
    },
    // Everything one pass is made of now, as a text: its numbers (not the step number), and for each texture it reads
    // either the same of the passes that write it, in the order of the run, or how often it was written when no pass does
    // (a picture, the letters, the result of a cook). Not how often a pass wrote a grid: the studio draws a grid again
    // for the picture on a node, and that changes nothing. Null when nobody can say it stands still: it reads a texture
    // this does not know the changes of, or one of those passes reads a grid from the step before (a memory, as in same()).
    // (a smart bake, core/cooks.js: its still copy is made again when this changes)
    reads(pass, u) {
      if (!prog.passes[pass]) return null;
      if (!writers) {
        writers = new Map(); order = new Map();
        Object.entries(prog.passes).forEach(([name, p], i) => { order.set(name, i); for (const g of [p.to, ...(p.also || [])]) if (g) writers.set(g, [...(writers.get(g) || []), name]); });
      }
      const all = new Set([pass]), todo = [pass];
      while (todo.length) for (const r of prog.passes[todo.pop()].reads || []) for (const w of writers.get(r) || []) if (!all.has(w)) { all.add(w); todo.push(w); }
      all.delete(pass);
      const run = [...all].sort((a, b) => order.get(a) - order.get(b)), own = new Set(), made = new Set(run.flatMap((n) => [prog.passes[n].to, ...(prog.passes[n].also || [])])), parts = [epoch];
      for (const name of [...run, pass]) {
        const q = prog.passes[name];
        for (const r of q.reads || []) {
          if (own.has(r)) continue;
          if (made.has(r)) return null;
          const v = version.get(r); if (v === undefined) return null;
          parts.push(r, v);
        }
        for (const g of [q.to, ...(q.also || [])]) own.add(g);
        parts.push(name, ...valuesOf(name, u, false));
      }
      return parts.join(',');
    },
    // May the passes of this node be left out? items: what the plan was going to run for it; U(slot): the numbers of a step;
    // extra: what else decides how it is worked out (the size of the picture, how many rounds).
    same(id, items, U, extra, waits) {
      const own = new Set(), parts = [epoch, extra], mine = new Set();
      for (const it of items) { const p = prog.passes[it.pass]; if (!p || it.clear) { kept.delete(id); why[id] = 'clear'; return false; } mine.add(it.to || p.to); for (const g of p.also || []) mine.add(g); }
      writes.set(id, mine);
      for (const it of items) {
        const p = prog.passes[it.pass], to = [it.to || p.to, ...(p.also || [])];
        for (const r of p.reads || []) {
          if (own.has(r)) continue; // written before, in this same run
          if (mine.has(r)) { kept.delete(id); why[id] = 'memory ' + r; return false; } // a grid of its own, from the time before: a memory
          const v = version.get(r);
          if (v === undefined) { kept.delete(id); why[id] = 'unknown ' + r; return false; } // a texture that changes in a way unknown here
          parts.push(r, v);
        }
        for (const g of to) own.add(g);
        const u = U(it.slot || 0);
        parts.push(it.pass, it.to ?? '', it.repeat ?? 1, it.count ?? -1, ...valuesOf(it.pass, u, true)); // (to: a Scenes puts a scene into another picture)
      }
      const sig = parts.join(',');
      if (kept.get(id) === sig) { left++; if (id === '#image') pictures++; delete why[id]; return true; }
      why[id] = [kept.get(id), sig]; // (what changed is only worked out when asked: stats)
      // (a pass that is not built yet does not run: then there is nothing to keep)
      if (items.some((it) => waits(it.pass))) kept.delete(id); else kept.set(id, sig);
      ran++;
      return false;
    },
  };
}
