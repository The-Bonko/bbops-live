// bbops live — the load: a guess of where the work of a graph is, from the text of its kernels, and what runs lower
// than it could. build() (compile.js) hands over what it made; the feature carries load() and lower() to the page, the
// studio (the Perf panel) and the agent, and often() and keepable() say where a Cache or "kept" would help.
// (Until 30 Dec 2026 this was a part of build() in compile.js. QUALITY, MOST_TEXTURES, byOuts and partOf come along
// from there, so this file does not import compile.js back.)

import { NODES } from './nodes.js';
import { GRAINS } from './grains.js';
import { KEPT_READS, KEEPABLE_FROM } from './prepare.js';

export function costOf({ graph, nodes, fns, used, solvers, held, grid, grids, passes, runs, lead, again, unneeded, sink, cuts, countOf, partsOf, wideOf, writtenOf, sizeOf, passesOf, stepsOf, stateScale, isBlock, inRounds, roundsOf, rounds, QUALITY, MOST_TEXTURES, byOuts, partOf }) {
  // A guess of where the work is, from the text of the kernels (no timer, so
  // it works on both backends and costs nothing while it runs). A node that
  // asks its input N times makes the whole chain in front of it N times as
  // heavy, until a node that holds its result (Cache, Blur, a solver) cuts the
  // chain: that one reads a grid instead. For every function: how often it
  // calls each function it needs (a call inside a loop counts once per round),
  // and what it costs itself (lines, again times the rounds, a texture read
  // costs more than a sum). From that, for every node: how many times per
  // pixel it is worked out in each pass, times the pixels of that pass.
  const LOOP = /\bfor\s*\(\s*(?:var|let)\s+(\w+)\s*:\s*i32\s*=\s*(-?\w+)\s*;\s*\1\s*(<=|<)\s*(-?\w+)/;
  const LOOP_CONST = { PULSES: 2 };
  const num = (t) => (/^-?\d+$/.test(t) ? +t : LOOP_CONST[t] ?? 4);
  const shape = new Map(); // function -> { calls: Map(name -> times per call), own }
  function analyse(name) {
    if (shape.has(name)) return shape.get(name);
    const rec = fns.get(name), calls = new Map();
    let own = 1, depth = 0;
    const loops = [];
    for (const line of rec.text.split('\n').slice(1)) {
      const m = line.match(LOOP);
      let rounds = loops.reduce((a, l) => a * l.trips, 1);
      const opens = (line.match(/\{/g) || []).length, closes = (line.match(/\}/g) || []).length;
      if (m) {
        const trips = Math.max(1, num(m[4]) - num(m[2]) + (m[3] === '<=' ? 1 : 0));
        if (opens > closes) loops.push({ trips, depth: depth + opens - closes }); else rounds *= trips; // a loop on one line
      }
      if (/^\s*[{}]*\s*$/.test(line)) { depth += opens - closes; while (loops.length && depth < loops[loops.length - 1].depth) loops.pop(); continue; }
      own += rounds * (/\b(g_\w+|\w+Raw|\w*[sS]ample\w*|bilinear\w*|textureLoad)\(|\btext\b|\bimage\b/.test(line) ? 1 : 0.25);
      for (const dep of rec.deps) {
        const n = line.split(dep + '(').length - 1;
        if (n) calls.set(dep, (calls.get(dep) || 0) + n * rounds);
      }
      depth += opens - closes;
      while (loops.length && depth < loops[loops.length - 1].depth) loops.pop();
    }
    const r = { calls, own };
    shape.set(name, r);
    return r;
  }
  const ids = Object.keys(nodes).sort((a, b) => b.length - a.length);
  const ownerOf = (fn) => ids.find((id) => fn.startsWith(`n_${id}_`) || fn.startsWith(`h_${id}_`) || fn === `s_${id}`);
  // How often each function is worked out for one pixel of a pass.
  function evaluations(root) {
    const order = [], seenFn = new Set();
    (function walk(f) {
      if (seenFn.has(f) || !fns.has(f)) return;
      seenFn.add(f);
      for (const d of analyse(f).calls.keys()) walk(d);
      order.push(f);
    })(root);
    const times = new Map([[root, 1]]);
    for (const f of order.reverse()) for (const [d, n] of analyse(f).calls) times.set(d, (times.get(d) || 0) + (times.get(f) || 0) * n);
    return times;
  }
  // A chain that is asked for many times at every place: a Blur, a Warp or a Slope reads what is before it at many places,
  // and all of that is worked out again for each of them. [{ node, times, by }] for what is worked out OFTEN times or more
  // for every place of a kernel, and is a chain of its own (it reads further nodes), with the node that asks: a Cache
  // between the two keeps it once. Only what the agent and the studio say; the kernels stay as they are.
  const OFTEN = 24;
  function often() {
    const found = new Map();
    for (const [g] of fns) {
      const by = ownerOf(g);
      if (!by) continue;
      for (const [f, n] of analyse(g).calls) {
        const id = ownerOf(f);
        if (!id || id === by || n < OFTEN || !fns.has(f) || ![...analyse(f).calls.keys()].some((d) => ownerOf(d) && ownerOf(d) !== id)) continue;
        const name = namedOf(id), was = found.get(name);
        if (!was || was.times < n) found.set(name, { node: name, times: Math.round(n), by: namedOf(by) });
      }
    }
    // (a shape in space is asked at every step of every ray by design: that is how it is seen, and no Cache helps there)
    const flat = (id) => { const d = nodes[id] && NODES[nodes[id].type]; return d && id in (graph.nodes || {}) && !d.volume && !['Volume', '3D', 'Light', 'Points'].includes(d.group); };
    return [...found.values()].filter((x) => x.by && x.by !== x.node && flat(x.node) && flat(x.by));
  }
  // A Slope or an Edge Detect with "kept" off whose kernel text, with the chain in front written out at each of its reads,
  // is KEEPABLE_FROM characters or more (writtenOf, as for the pairs and the shared chain): slow to build on WebGL2, where
  // Direct3D writes every read out. [{ node, size, reads }]; the studio and the agent offer "kept" on fine for it. Only
  // what they say: the kernels stay as they are.
  function keepable() {
    const list = [];
    for (const [id, n] of Object.entries(nodes)) {
      const reads = KEPT_READS[n.type], f = `n_${id}_out`;
      if (!reads || n.bypass || (n.params?.kept && n.params.kept !== 'off') || !fns.has(f)) continue;
      const size = writtenOf(f);
      if (size >= KEEPABLE_FROM) list.push({ node: namedOf(id), size, reads });
    }
    return list;
  }
  // What runs lower than the best it can do, for these values: [{ node, what, asked, runs, why, message }]. Here only
  // what the target (the quality) and a limit of every device do; what the backend and the device do comes from index.js.
  const most = QUALITY.ultra, shadowed = new Set(), repeated = new Set();
  const namedOf = (id) => nodes[id].like || nodes[id].owner || id;
  for (const [f, rec] of fns) if (/\bU\.shadow\b/.test(rec.text)) { const id = ownerOf(f); if (id) shadowed.add(namedOf(id)); }
  for (const id of used) if (nodes[id] && (NODES[nodes[id].type].state?.repeat || runs[id]?.some((p) => again.has(p)))) repeated.add(namedOf(id));
  function lower(o) {
    const list = [];
    const target = (node, what, asked, runs, message) => { if (runs < asked) list.push({ node, what, asked, runs, why: 'target', message }); };
    for (const id of shadowed) target(id, 'light steps', most.shadow, o.shadow, `Its light takes ${o.shadow} of the ${most.shadow} steps that the Render target takes.`);
    for (const id of used) if (nodes[id].share < GRAINS.ultra.share) { const n = countOf(id, o, new Set()), most = Math.round(n / nodes[id].share * GRAINS.ultra.share); target(namedOf(id), 'points', most, n, `It makes ${n} points for this target; the Render target makes ${most}, and smaller.`); }
    for (const id of repeated) target(id, 'rounds', most.iters, o.iters, `It solves in ${o.iters} of the ${most.iters} rounds that the Render target takes.`);
    for (const id of new Set([...used].flatMap((k) => nodes[k]?.sharp || []))) if (nodes[id]) list.push({ node: namedOf(id), what: 'haze', asked: 'blurred', runs: 'sharp', why: 'limit',
      message: `The four surfaces in this light leave no texture for haze, so what is seen through them stays sharp. With one surface less it works.` });
    for (const u of graph.delays?.undone || []) list.push({ node: u.node, what: 'delay', asked: `${u.seconds} s`, runs: 'no delay', why: 'limit',
      message: `A wire into it has a delay of ${u.seconds} s, but carries no number: points, curves, a camera or a lamp. It arrives without that delay.` });
    for (const [id, out] of cuts) list.push({ node: namedOf(id), what: 'textures', asked: 'one kernel', runs: 'two kernels', why: 'limit',
      message: `What comes together after it reads more than ${MOST_TEXTURES} textures, the most one kernel may read. So its "${out}" is kept as a picture of its own.` });
    return list;
  }

  // The load for a quality: o = { cell, scale, iters, dpr, w, h }; units of one
  // simple sum per pixel of the picture. Only the shares mean something.
  // With o.view (what a Scenes has in view, see scenes.js) what does not run costs nothing.
  // With times (what the video card took per pass, in ms per picture) the units are those ms: the time of a pass is
  // shared out over the nodes in it by the same guess, because one kernel holds many nodes.
  // The parts of a node that the graph does not show, as the Perf panel says them (passes named h_<node>_<part>_<k>).
  const PART_SAID = { raysB: 'bounce light', rays: 'light rays', probeB: 'probes of bounce light', probe: 'light probes', probeG: 'probes of glow',
    lampsoft: 'soft shadow of the lamp', whole: 'mean of the still picture', softB: 'bounce light, smoothed', keptB: 'bounce light, kept', own: 'own light',
    sdf: 'distance field', front: 'front', face: 'faces', moved: 'what moved', still: 'still count', eye: 'eye', press: 'pressure', worldcache: 'cached world' };
  function load(o, times = null) {
    const picture = (o.w * o.dpr * o.scale) * (o.h * o.dpr * o.scale), cells = (o.w / o.cell) * (o.h / o.cell);
    // sizes: how many places a node works out each time it runs, as a part of the pixels of the picture (1: one for every
    // pixel; 0.25: one for every four, so softer than the screen when it keeps a picture). The finest pass of the node counts.
    const units = {}, done = new Set(), sizes = {}, inside = {}; // (inside: what each measured pass holds, by the guess)
    const add = (root, pixels, names = [root]) => {
      const at = pixels / picture;
      if (times) { if (done.has(root)) return; done.add(root); } // a pass that runs more than once has one time, for all of them
      const mine = {};
      for (const [f, n] of evaluations(root)) {
        const id = ownerOf(f), to = id && (nodes[id].like || nodes[id].owner || id);
        if (id) { mine[to] = (mine[to] || 0) + n * analyse(f).own * pixels; sizes[to] = Math.max(sizes[to] || 0, at); }
      }
      const all = Object.values(mine).reduce((a, b) => a + b, 0), ms = times && names.reduce((a, n) => a + (times[n] || 0), 0);
      if (times) for (const n of names) inside[n] = { mine, all };
      if (times && !all) { if (sink && ms) units[sink] = (units[sink] || 0) + ms; return; } // a picture of nothing still has to be drawn
      for (const [id, u] of Object.entries(mine)) units[id] = (units[id] || 0) + (times ? ms * u / all : u);
    };
    add('compose', picture, ['image']);
    for (const id of solvers) {
      const def = NODES[nodes[id].type];
      if (o.view && !o.view.runs.has(id)) continue;
      if (def.scenes) stepsOf(id).forEach((st, k) => { if (!o.view || o.view.show[id].some(([i]) => i === st.scene)) add(`h_${id}_${k}`, picture); });
      else if (def.hold) { for (const p of runs[id].slice(0, lead[id] || 0)) add(p, grids[passes[p].to].pairs ? cells * 4 / (grids[passes[p].to].pairs ** 2) : grids[passes[p].to].size[0] * grids[passes[p].to].size[1] * (1 + (passes[p].also?.length || 0))); stepsOf(id).forEach((st, k, all) => { if (unneeded[id]?.(k, o)) return; const fixed = (all[st.again] || st).size; if (fixed) return add(`h_${id}_${st.again ?? k}`, fixed[0] * fixed[1]); const sc = held.get(grid(id) + (st.to ? '_' + st.to : '')) || 1; add(`h_${id}_${st.again ?? k}`, sc === 'half' ? picture / 4 : sc === 'full' || sc === 'finer' ? picture * (st.twice ? 4 : 1) : cells / (sc * sc)); }); }
      else if (def.pool) add(`s_${id}`, wideOf(id) ** 2 * partsOf(id).length * rounds(id), byOuts(partsOf(id)).map((g) => `s_${id}_${g[0]}`));
      else if (passesOf(id)) passesOf(id).forEach((st, k) => add(`s_${id}_${k}`, (st.size ? st.size[0] * st.size[1] : cells / stateScale(id) ** 2) * (st.times ? st.times : st.repeat ? partOf(st.repeat, o) : 1) * (def.state.turns ? rounds(id, o) : 1)));
      else if (def.state.size) { const s = sizeOf(id); add(`s_${id}`, s[0] * s[1]); }
      else add(`s_${id}`, cells / (stateScale(id) ** 2) * (def.state.repeat ? o.iters : inRounds(id) ? roundsOf(id, o) : isBlock(id) ? rounds(id) : 1));
    }
    const total = Object.values(units).reduce((a, b) => a + b, 0) || 1;
    return { nodes: units, total, sizes, ...(times ? { measured: true, passes: measuredPasses(times, inside) } : null) };
  }
  // What the video card took per pass, with the node it is a part of and what it does there: [{ node, part, ms, passes }],
  // the heaviest first. A Shade spends most of its time in parts the graph does not show (bounce light, probes, the soft
  // shadow of a lamp), and a share of a kernel by guess can blame another node; these are measured, nothing is shared out.
  // The passes of one part (the rounds of a distance field, two halves of a soft shadow) are one line. One kernel may hold a
  // chain of nodes: inside names the others in it with a part of the time by the guess (5 % of it or more, the largest first).
  function measuredPasses(times, inside = {}, most = 8) {
    const found = new Map();
    for (const [name, ms] of Object.entries(times)) {
      if (!(ms > 0)) continue;
      let node = sink || null, part = 'the picture';
      if (name !== 'image') {
        const rest = name.replace(/^[sh]_/, ''), id = ids.find((i) => rest === i || rest.startsWith(i + '_'));
        if (!id) continue;
        const owner = nodes[id].owner && nodes[nodes[id].owner] ? nodes[id].owner : null;
        const word = (owner ? id.slice(owner.length).replace(/^_/, '') : rest.slice(id.length + 1)).split('_').find((w) => w && !/^\d+$/.test(w)) || '';
        node = namedOf(owner || id); part = PART_SAID[word] ?? word;
      }
      const key = node + '|' + part, was = found.get(key);
      const x = was || { node, part, ms: 0, passes: 0, with: {} };
      x.ms += ms; x.passes += 1; if (!was) found.set(key, x);
      const held = inside[name];
      if (held?.all) for (const [id, u] of Object.entries(held.mine)) if (id !== node) x.with[id] = (x.with[id] || 0) + ms * u / held.all;
    }
    return [...found.values()].sort((a, b) => b.ms - a.ms).slice(0, most).map(({ with: w, ...x }) => ({ ...x, ms: Math.round(x.ms * 1e4) / 1e4,
      inside: Object.entries(w).filter(([, v]) => v >= x.ms * 0.05).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id) }));
  }
  // How long the kernels took to build, per node: spans = { pass: { at, done, kept?, ms? } } as the backends give them
  // (buildSpan; a pass that WebGL2 splits per grid comes as pass/0, pass/1). The browser builds several side by side, so a
  // kernel counts for what it added to the wait: from when it was handed over, or when the one done before it was done,
  // until it was done itself. So the times add up to the whole wait, and the one that holds everything up is the largest.
  // A pipeline kept from a graph before (WebGPU) is there at once, and counts for what it took when it was made. One kernel
  // may hold a chain of nodes: as the load does, its time is shared over them by the guess of their work, and the list of
  // kernels names the others in it. Only the passes of the graph: the small pictures of the studio are left out.
  // { nodes: { id: ms }, total, wait, kept, count, top: [{ node, part, ms, passes, inside }] }, or null before any is there.
  function built(spans) {
    const pass = (n) => (n === 'image' ? 'image' : n.split('/')[0]);
    const list = Object.entries(spans || {}).filter(([n]) => n === 'image' || (passes[pass(n)] && !passes[pass(n)].extra));
    if (!list.length) return null;
    const own = {};
    let last = -Infinity, from = Infinity, to = -Infinity, kept = 0;
    for (const [n, x] of list.filter(([, x]) => !x.kept && x.done >= x.at).sort((a, b) => a[1].done - b[1].done)) { // (a span that ends before it began says nothing)
      own[pass(n)] = (own[pass(n)] || 0) + Math.max(0, x.done - Math.max(x.at, last));
      last = Math.max(last, x.done); from = Math.min(from, x.at); to = Math.max(to, x.done);
    }
    for (const [n, x] of list.filter(([, x]) => x.kept)) { own[pass(n)] = (own[pass(n)] || 0) + (x.ms || 0); kept++; }
    // What each kernel holds, by the guess of the load (the same as a measured time is shared out by).
    const inside = {};
    for (const n of Object.keys(own)) {
      const root = n === 'image' ? 'compose' : n;
      if (!fns.has(root)) continue;
      const mine = {};
      for (const [f, k] of evaluations(root)) { const id = ownerOf(f); if (id) { const to = namedOf(id); mine[to] = (mine[to] || 0) + k * analyse(f).own; } }
      inside[n] = { mine, all: Object.values(mine).reduce((a, b) => a + b, 0) };
    }
    const nodes = {};
    for (const [n, ms] of Object.entries(own)) {
      const held = inside[n];
      if (held?.all) for (const [id, u] of Object.entries(held.mine)) nodes[id] = (nodes[id] || 0) + ms * u / held.all;
      else { const top = measuredPasses({ [n]: ms }, {}, 1)[0]; if (top?.node) nodes[top.node] = (nodes[top.node] || 0) + ms; }
    }
    const total = Object.values(own).reduce((a, b) => a + b, 0);
    return { nodes, total, wait: to > from ? to - from : 0, kept, count: list.length, top: measuredPasses(own, inside, 5) };
  }
  return { built, ids, keepable, load, lower, most, namedOf, often, ownerOf };
}
