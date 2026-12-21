// bbops live — instances: a comp of the project shown by a Comp node.
//
// A comp is a definition. Every Comp node that names it is an instance: the comp is built once (one set of kernels, one
// backend beside the one of the page), and each instance has
//   its own numbers   the values of the knobs the comp puts outside, in a block of numbers of its own;
//   its own words     a colour, a text or a choice the comp puts outside: a colour is a number like any other, the
//                     words of a Text are set and drawn for every instance, and a choice that changes the kernels
//                     makes a second definition (the same choice on twelve nodes is still one);
//   its own time      it counts its own steps, from the moment it comes into view;
//   its own memory    a set of grids of its own on that one backend (enter / free in the backends);
//   its own raster    the format of the comp, or the canvas when it has none; in a block of a Layout that it fills, the block.
// One step of the page is: every instance in view takes its step and leaves its picture in a grid as large as its raster,
// then the page takes its own step and reads those pictures as textures that are lent to it.
//
// What an instance does while nothing shows it (a Scenes has another scene in view) is its memory mode:
//   restart   it stands still and gives all its grids back; in view again it starts from its first step
//   resume    it stands still and keeps what it remembers (the grids that only hold a result go back); it goes on where it was
//   continue  it goes on taking steps unseen
//   freeze    it stands still and keeps everything, its last picture as well
// Everything follows from the steps that were taken, so a second run gives the same numbers.
//
// The definition of a comp is its graph inside a Subnet node (so the knobs of an Input node at its top level are its
// knobs, as with any subnet), with its Output replaced by a node that keeps the picture (compout in nodes.js).

import { DT, P_COUNT, compile, packCommon } from '../core/dialect.js';
import { createDelays } from './delay.js';
import { createAreas, pictureIn } from './layout.js';
import { valueAt } from './tracks.js';
import { createScenes } from './scenes.js';
import { createMask } from '../core/roles.js';
import { WRAP, compFor, knobsOf, refsOf } from './project.js';
import { compParams } from './subnet.js';
import { NODES } from './nodes.js';
import { createOrders } from './orderplan.js';
import { createClocks } from './clocks.js';

export { WRAP, compFor, knobsOf };
export const PICTURE = 'compout', PICTURE_GRID = 'g_' + PICTURE;
const DETAIL = { draft: { cell: 4, scale: 0.5 }, normal: { cell: 3, scale: 0.75 }, fine: { cell: 2, scale: 1 }, finest: { cell: 1, scale: 1 } };

// The graph that is built for a comp: what its Output shows, kept as a picture.
// fixed: { name: value } for what the comp puts outside and is built into the kernels (a choice).
export function definitionOf(comp, fixed = null) {
  const g = comp.graph || {}, nodes = {}, wires = [];
  let out = null, input = false;
  for (const [id, n] of Object.entries(g.nodes || {})) {
    if (n.type === 'output' && !out) { out = id; nodes[id] = { type: 'subout', ports: [{ name: 'out' }] }; continue; }
    if (n.type === 'output') continue;
    if (n.type === 'subin') { if (input) continue; input = true; }
    nodes[id] = n;
  }
  for (const r of fixed ? refsOf(comp) : []) if (r.name in fixed && nodes[r.node]) nodes[r.node] = { ...nodes[r.node], params: { ...nodes[r.node].params, [r.param]: fixed[r.name] } };
  if (!input) nodes.compin = { type: 'subin', ports: [], knobs: [] };
  if (!out) nodes.compend = { type: 'subout', ports: [{ name: 'out' }] };
  for (const w of g.wires || []) { if (!nodes[w.from[0]] || !nodes[w.to[0]]) continue; wires.push(w.to[0] === out ? { ...w, to: [out, 'out'] } : w); }
  return {
    nodes: { [WRAP]: { type: 'subnet', params: {}, graph: { nodes, wires } }, [PICTURE]: { type: PICTURE }, compshow: { type: 'output' } },
    wires: [{ from: [WRAP, 'out'], to: [PICTURE, 'source'] }, { from: [PICTURE, 'out'], to: ['compshow', 'source'] }],
    ...(g.detail ? { detail: g.detail } : {}), ...(g.duration ? { duration: g.duration } : {}), ...(g.loop ? { loop: true } : {}),
  };
}

// What a comp that is shown as a node cannot hold yet, or '' when it can be shown.
function cannot(f) {
  const no = (what) => `it holds ${what}, and a comp that is shown by a Comp node cannot have that yet`;
  if (f.comps?.length) return no('a Comp node of its own');
  if (f.scenes?.list.some((x) => x.log)) return no('a Scenes whose "pick" comes from a click or a count (a Point Buttons, a Counter)');
  if (f.inputs?.length) return no('a Page In');
  if (f.fields) return no('a Text that people type in');
  if (f.directors?.length) return no(f.areas?.layouts.some((l) => l.flip) ? 'a Layout with a wire into "arrange"' : 'a Director');
  if (f.image) return no('an Image');
  if (f.films?.length) return no('a film or a camera');
  if (f.models?.length || f.trackers?.length) return no('a node with a model');
  if (f.type?.length || f.walks?.length || f.letters?.length) return no('points of a Text');
  if (f.says) return no('a Text that writes a number only the video card knows (of a node that remembers or looks at a picture)');
  if (f.events?.length) return no('an Event Out');
  if (f.particles) return no('particles of the page');
  return '';
}

// feature: the compiled graph of the page. comps: the comps of the project. backend: the backend of the page; create: the
// function that made it; canvas: its canvas. quality, tone: as the page has them.
// later: the Comp nodes whose comp may be built when it is asked for (prepare), not now: those in states of a Director
// that are more than one cue away. Until it is built such a node waits (waits), and shows nothing.
export async function createInstances({ feature, comps, backend, create, canvas, quality, tone, compileGraph, later = null, redraw = () => {} }) {
  const defs = new Map(), bases = new Map(), list = [], problems = [];
  const same = (a, b) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, n) => x === b[n]) : a === b);
  const hide = async (design) => { const layer = design.items[0]?.el.parentElement; if (layer) { layer.style.visibility = 'hidden'; layer.setAttribute('aria-hidden', 'true'); } await design.loaded(); await document.fonts.ready; return design; };
  const parts = { graph: 0, kernels: 0, later: 0 }, stats = { definitions: 0, built: 0, ms: 0, parts }; // parts: ms of plain code (the graph of a comp into kernels), and how much of it came after the mount
  const waiting = new Map(), building = new Set(), knobs = new Set(), queue = [];
  let dead = false;
  // The comps that are shown from the start are built now. The ones that wait are worked out meanwhile as far as plain
  // code goes (their graph into kernels), while the video card is busy with the first ones and there is no picture yet
  // to hold up. What is left for later is the part the video card does by itself, beside the picture (raise).
  for (const c of feature.comps) if (later?.has(c.id) && compFor(comps, c.comp)) waiting.set(c.id, c);
  const first = (async () => { for (const c of feature.comps) if (!waiting.has(c.id)) await add(c); })();
  if (waiting.size) await new Promise((done) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); }); // (the first one is on its way to the video card)
  for (const c of waiting.values()) define(c);
  await first;
  // The definition a Comp node asks for, as far as plain code goes: its graph into kernels. Nothing of the video card.
  function define(c) {
    const comp = compFor(comps, c.comp);
    // What the comp puts outside besides knobs, and how a value of this node reaches the instance:
    //   dom    it lives on the page (a Text): set on the letters of the instance
    //   table  the rows of a Table: worked out in plain code, so set on the curves of the instance
    //   live   a number or a colour the kernels read: in the numbers of the instance
    //   fixed  built into the kernels (a choice): a definition of its own for every value that is used
    let base = bases.get(comp.id);
    if (!base) {
      base = { f: null, bad: '', outs: [] };
      const t = performance.now();
      try {
        base.f = compileGraph(definitionOf(comp), {});
        base.outs = Object.entries(compParams({ type: 'comp', params: { comp: comp.id } }, NODES)).filter(([, p]) => p.outside).map(([param, p]) => ({ param, name: param.slice(2), key: p.key, v: p.v,
          kind: p.dom ? 'dom' : p.table ? 'table' : !p.choice && !p.code && !p.text && !p.file && typeof p.v !== 'string' && (p.key in base.f.look || base.f.curves?.has(p.key)) ? 'live' : 'fixed' }));
      } catch (e) { base.bad = e.message; }
      parts.graph += performance.now() - t;
      bases.set(comp.id, base);
    }
    const given = c.node?.params || {}, fixed = {};
    for (const o of base.outs) if (o.kind === 'fixed' && given[o.param] !== undefined && !same(given[o.param], o.v)) fixed[o.name] = given[o.param];
    const which = comp.id + (Object.keys(fixed).length ? ' ' + JSON.stringify(Object.keys(fixed).sort().map((k) => [k, fixed[k]])) : '');
    // A comp that fills a block gets that size, whatever its own format: another set of grids, that can change size.
    const fills = c.place?.fit === 'fill', name = which + (fills && comp.format ? ' block' : '');
    let d = defs.get(name);
    if (!d) {
      const t0 = performance.now();
      d = { comp, bad: '', plan: null };
      defs.set(name, d);
      try {
        if (base.bad) throw new Error(base.bad);
        const t = performance.now();
        const f = Object.keys(fixed).length ? compileGraph(definitionOf(comp, fixed), {}) : base.f;
        if (f !== base.f) parts.graph += performance.now() - t;
        d.bad = cannot(f);
        const m = fills ? null : /^(\d+)x(\d+)$/.exec(comp.format || '');
        if (!d.bad) {
          const q = f.quality[quality] ? quality : 'high';
          const opt = { ...f.quality[q], ...(DETAIL[comp.graph?.detail] || null), ...f.look, ...(tone === 'light' ? f.lookOnLight : null) };
          const t = performance.now();
          const prog = compile(f, opt);
          parts.kernels += performance.now() - t;
          d.plan = { f, opt, prog, size: m ? [+m[1], +m[2]] : null };
        }
      } catch (e) { d.bad = e.message; }
      stats.ms += performance.now() - t0;
    }
    return { comp, base, given, d, fills };
  }
  // The part of a definition the video card does: its kernels into a backend of its own. It goes on beside the picture.
  async function raise(d, base, gently) {
    const t0 = performance.now(), { f, opt, prog, size } = d.plan;
    d.plan = null;
    try {
      // A Text inside: its letters are set on the page, out of sight, and drawn into the mask the kernels of the comp read.
      // Every instance has its own (so its own words). What it cannot be yet: letters as points.
      let design = null;
      if (f.attach) {
        design = f.attach();
        if (design.items.some((t) => t.grid || t.typed)) { design.destroy(); design = null; d.bad = 'it holds the letters of a Text as points, and a comp that is shown by a Comp node cannot have that yet'; }
        else await hide(design);
      }
      if (!d.bad) {
        // WebGL2: on the canvas of the page, so in its context, where the textures can be lent. WebGPU: one device anyway.
        const own = backend.name === 'webgl2' ? canvas : document.createElement('canvas');
        const b = await create(own, prog, opt, true, false, gently);
        if (dead) { b.destroy(); throw new Error('the page went while it was built'); }
        if (size) b.exact = true; // a format of its own: grids of exactly that size
        if (design) b.ownText = true; // the letters are of the instance (enter in the backends)
        Object.assign(d, { feature: f, opt, prog, backend: b, size, knobs: knobsOf(d.comp), tracks: Object.entries(f.tracks || {}), delays: f.delays ? createDelays(f.delays, { tracks: {}, set() {}, put() {} }) : null,
          live: [...knobsOf(d.comp), ...base.outs.filter((o) => o.kind === 'live')], dom: base.outs.filter((o) => o.kind === 'dom'), tables: base.outs.filter((o) => o.kind === 'table'),
          spare: design, mask: design ? createMask() : null, fine: Object.values(prog.passes).some((p) => p.reads.includes('fine')) });
        stats.definitions++;
      }
    } catch (e) { d.bad = e.message; }
    stats.ms += performance.now() - t0;
  }
  // One Comp node: its definition (built, or shared with a node before it) and its instance.
  async function add(c, gently = false) {
    if (!compFor(comps, c.comp)) { problems.push([c.id, c.comp ? `There is no comp named "${c.comp}" in this project.` : 'Choose the comp to show.']); return; }
    const { comp, base, given, d, fills } = define(c);
    if (d.plan) await raise(d, base, gently);
    if (d.bad) { problems.push([c.id, `"${comp.name}" is not shown: ${d.bad}.`]); return; }
    const opt = { ...d.opt };
    list.push({ id: c.id, texture: c.texture, def: d, mode: c.memory, place: c.place, fills, opt, key: 'i:' + c.id,
      fresh: new Set(d.feature.blocks || []), emitted: new Map(), U: new Float32Array(P_COUNT * 4),
      age: 0, seen: 0, live: false, shown: false, size: [0, 0, 0, 0], textFor: '', design: null, dirty: false });
    // A Scenes inside the comp: every instance is at its own scene (scenes.js), on its own time.
    const me = list[list.length - 1];
    if (d.feature.areas) me.areas = createAreas(d.feature.areas); // the blocks of a Layout inside it
    if (d.mask) { // its own letters, with the words this node gives them
      me.design = d.spare || await hide(d.feature.attach()); d.spare = null;
      for (const o of d.dom) if (given[o.param] !== undefined && me.design.has(o.key)) me.design.set(o.key, given[o.param]);
    }
    if (d.feature.scenes) me.scenes = createScenes(d.feature.scenes, { backend: d.backend, opt, pure: !Object.keys(d.feature.memory || {}).length,
      keysOf: (k) => d.feature.tracks?.[k] || null, setAt: (f) => keysAt(me, f) });
    // Curves inside (../curves/run.js): every instance works out its own, with its own numbers and on its own time. The rows
    // of a Point Sort and the points that curves ask for (orderplan.js) are its own as well.
    if (d.feature.curves) {
      const run = me.curves = d.feature.curvesFor();
      for (const [k, track] of d.tracks) if ((Array.isArray(track) ? track : track?.keys)?.length) run.follow(k, track);
      run.delay(d.delays?.behind);
      for (const o of d.tables) if (given[o.param] !== undefined && run.isTable(o.key)) run.setTable(o.key, given[o.param]);
      const files = run.files().map(([id, src]) => { const got = run.load(id, src, () => { me.dirty = true; redraw(); }); return src.startsWith('data:') ? got : null; });
      await Promise.all(files); // (a file that travels inside the graph is there before the first picture)
      me.dirty = false;
    }
    if (d.feature.clocks) me.clocks = createClocks(d.feature.clocks, { put: (k, v) => put(me, k, v) });
    if (d.feature.orders?.length || d.feature.routes?.length) {
      me.orders = createOrders(d.feature.orders || [], { backend: d.backend, opt, measured: new Map(), turn: () => 0, curves: me.curves, routes: d.feature.routes, view: () => me.size.slice(0, 2) });
      me.curves?.known(me.orders.known);
    }
    for (const k of d.live) knobs.add(c.id + '_' + k.param);
  }
  // Build what is asked for, one after another, beside the picture.
  let busy = null;
  function prepare(ids) {
    for (const id of ids) if (waiting.has(id) && !queue.includes(id)) queue.push(id);
    if (busy || !queue.length) return busy || Promise.resolve();
    busy = (async () => {
      await null; // (busy is set before the first one begins)
      while (queue.length && !dead) {
        const id = queue.shift(), c = waiting.get(id);
        if (!c) continue;
        building.add(id); waiting.delete(id);
        const t0 = performance.now(), plain = parts.graph + parts.kernels;
        try { await add(c, true); } catch (e) { problems.push([id, e.message]); } // (gently: a picture runs)
        parts.later += parts.graph + parts.kernels - plain;
        building.delete(id); stats.later = (stats.later || 0) + 1; stats.laterMs = (stats.laterMs || 0) + performance.now() - t0;
      }
      busy = null;
    })();
    return busy;
  }
  stats.built = [...defs.values()].reduce((n, d) => n + (d.backend?.built() || 0), 0);

  const bounds = (d, o, k) => { const l = d.feature.limits?.[k]; return l?.within ? { min: o[l.within[0]], max: o[l.within[1]] } : l; };
  // An instance as it is before its first step.
  function begin(i) {
    i.age = 0; i.fresh = new Set(i.def.feature.blocks || []); i.emitted.clear(); i.scenes?.reset();
  }
  // A number of an instance: for its kernels, and for its curves.
  const put = (i, k, v) => { if (k in i.opt || !i.curves?.has(k)) i.opt[k] = v; if (i.curves?.has(k)) i.curves.values[k] = v; };
  // The keys inside the comp, at a step of the instance.
  function keysAt(i, at) {
    const d = i.def, f = d.feature, o = i.opt;
    for (const [k, track] of d.tracks) {
      const keys = Array.isArray(track) ? track : track?.keys, words = f.words?.[k];
      if (!keys?.length || !(k in o)) continue;
      if (words) { if (keys.every((q) => words.includes(String(q.v)))) { const t = keys.map((q) => ({ f: q.f, v: words.indexOf(String(q.v)), to: 'constant' })); o[k] = valueAt(Array.isArray(track) ? t : { ...track, keys: t }, at, bounds(d, o, k)); } continue; }
      o[k] = valueAt(track, at, bounds(d, o, k));
    }
    d.delays?.at(at, o, DT); // wires with a delay
  }
  // Its grids go back to the video card: all of them, or only the ones that hold a result.
  function release(i, all) {
    if (all) { i.def.backend.free(i.key); i.live = false; } else i.def.backend.free(i.key, i.def.feature.holds);
    i.shown = false;
    i.curves?.forget(all); i.orders?.forget(); // (what was sent went with the grids)
  }
  // The canvas of an instance: the block it fills, the format of its comp, or the page.
  const sizeOf = (i, env, opt) => (i.fills ? [Math.max(1, Math.round(opt[i.id + '_aw'])), Math.max(1, Math.round(opt[i.id + '_ah']))] : i.def.size || [env.viewW, env.viewH]);
  // One step of an instance (or, with steps 0, its picture again): the same as a step of the page in index.js.
  function run(i, env, steps, rootOpt) {
    const d = i.def, b = d.backend, f = d.feature, o = i.opt;
    const [W, H] = sizeOf(i, env, rootOpt);
    const kx = env.rw / env.viewW, ky = env.rh / env.viewH;
    const rw = Math.max(1, Math.round(W * kx * (o.scale / (rootOpt.scale || 1)))), rh = Math.max(1, Math.round(H * ky * (o.scale / (rootOpt.scale || 1))));
    const gw = Math.ceil(W / o.cell), gh = Math.ceil(H / o.cell), dt = steps ? DT : 0;
    const at = steps ? i.age : Math.max(0, i.age - 1); // (without a step: the picture of its last one again)
    // Where the picture stands on the page: the pointer is where it is in that picture.
    const n = (k) => rootOpt[`${i.id}_${k}`], A = i.place ? [n('ax'), n('ay'), n('aw'), n('ah')] : null;
    const place = !A ? { x: (env.viewW - W) / 2, y: (env.viewH - H) / 2, k: 1 } : i.fills ? { x: A[0], y: A[1], k: 1 } : pictureIn(A, W, H, { ...i.place, x: n('x'), y: n('y'), scale: n('scale'), min: n('min'), max: n('max') });
    const p = env.pointer, ownPlace = place.x || place.y || place.k !== 1;
    // A block changes size while it runs. Its grids are made as large as the page at once, so it never has to begin again for that.
    const room = i.fills ? [Math.max(gw, Math.ceil(env.viewW / o.cell)), Math.max(gh, Math.ceil(env.viewH / o.cell))] : [gw, gh];
    b.enter(i.key); b.ensureGrid(...room); b.enter(i.key);
    i.design?.view(W, H);
    if (!i.live) { i.live = true; }
    i.size = [W, H, rw, rh];
    if (i.areas && i.design) { keysAt(i, at); i.areas.apply({ frame: at, letters: i.design, still: env.still, keyed: (k) => k in (f.tracks || {}), view: [W, H], num: (k) => o[k], put: (k, v) => put(i, k, v), design: i.design }); }
    const letters = () => { // the letters, when they or the grids changed
      if (!i.design) return;
      if (i.design.open) i.design.fill({ known: i.orders?.known, value: (id, name) => i.curves?.tell(id, name) ?? null, word: env.word, time: at * DT, still: !!env.still });
      const sig = `${i.design.signature()} ${b.allocW} ${b.allocH} ${gw} ${gh}`, shaped = i.design.items.filter((t) => t.channel !== null);
      if (sig !== i.textFor && shaped.length) {
        d.mask.buildText(shaped, o.cell, b.allocW, b.allocH); b.uploadMask(d.mask.textCanvas, gw, gh, 'text');
        if (d.fine) { d.mask.buildText(shaped, 1, b.allocW * o.cell, b.allocH * o.cell, true); b.uploadMask(d.mask.fineCanvas, gw, gh, 'fine'); }
      }
      i.textFor = sig;
    };
    const pointer = ownPlace ? { ...p, x: (p.x - place.x) / place.k, y: (p.y - place.y) / place.k, vx: p.vx / place.k, vy: p.vy / place.k } : p;
    const U = packCommon(i.U, { ...env, cell: o.cell, dt, frame: at, activeN: 0, totalN: 0, viewW: W, viewH: H, rw, rh, shiftX: 0, shiftY: 0,
      pointer, inspect: -1, fine: 1 });
    const view = i.scenes?.frame(at, steps, !!env.still)[0] || null;
    for (const blk of view?.fresh || []) if (f.blocks?.includes(blk)) i.fresh.add(blk);
    for (const blk of f.blocks || []) o[blk + '_fresh'] = (!view || view.runs.has(blk)) && i.fresh.has(blk) ? 1 : 0;
    keysAt(i, at);
    i.areas?.apply({ frame: at, letters: i.design, still: env.still, keyed: (k) => k in (f.tracks || {}), view: [W, H], num: (k) => o[k], put: (k, v) => put(i, k, v), design: i.design });
    if (view) Object.assign(o, view.numbers);
    for (const k of f.counted || []) o[k.key] = k.count(o);
    for (const { end, begin: from } of f.emitters || []) {
      if (view && !view.runs.has(end)) continue;
      const rows = Math.min(65536, Math.max(1, Math.round(o[from + '_count']))), was = o[end + '_fresh'] ? 0 : i.emitted.get(end) || 0;
      const many = Math.max(0, o[from + '_rate']) * dt * Math.max(0, o[end + '_timescale']), at = Math.floor(was);
      o[from + '_turn'] = at % rows; o[from + '_part'] = was - at; o[from + '_many'] = Math.min(many, rows);
      if (steps) i.emitted.set(end, was + many);
    }
    i.clocks?.at(at * DT, { live: steps > 0, fixed: !!env.offline });
    i.curves?.update({ time: at * DT, between: false, view: [W, H], pointer, marks: env.marks, levels: env.audio, scrollVel: env.scrollVel, page: null, still: false, scenes: view?.numbers }, b, rw, rh, view?.runs || null);
    for (const [k, v] of i.curves?.counts() || []) o[k] = v;
    letters();
    i.orders?.send();
    d.prog.lay.pack(U, o, o.cell);
    b.frame({ params: [U], run: f.plan({ steps, present: true, o, views: view ? [view] : null }).filter((it) => it.pass !== 'image'), gridW: gw, gridH: gh, activeN: 0, rw, rh });
    if (steps) { i.age += 1; if (view) for (const blk of view.runs) i.fresh.delete(blk); else i.fresh.clear(); }
    i.shown = true;
  }

  const api = {
    get problems() { return [...problems, ...list.flatMap((i) => [...new Set([...(i.curves?.problems || []), ...(i.orders?.wrong || [])].map(([, m]) => m))].map((m) => [i.id, `In "${i.def.comp.name}": ${m}.`]))]; },
    stats, loaded: () => Promise.all(list.map((i) => i.curves?.loaded())),
    knobs, // the numbers of the page that are knobs of an instance
    // Comps that wait to be built: build them now (prepare), are any of these not there yet (waits), the ones that wait.
    prepare, waits: (ids) => ids.some((id) => waiting.has(id) || building.has(id)), pending: () => [...waiting.keys(), ...building],
    settle: () => busy || Promise.resolve(),
    // What lives on the page (the words of a Text of an instance), set while it runs.
    has: (key) => list.some((i) => key.startsWith(i.id + '_v_') && [...i.def.dom, ...i.def.tables].some((o) => key === i.id + '_' + o.param)),
    set(key, value) {
      for (const i of list) for (const o of i.def.tables) if (key === i.id + '_' + o.param && i.curves?.isTable(o.key)) { i.curves.setTable(o.key, value); i.dirty = true; }
      for (const i of list) for (const o of i.def.dom) if (key === i.id + '_' + o.param && i.design?.has(o.key)) { i.design.set(o.key, value); i.dirty = true; }
    },
    list: () => list.map((i) => ({ id: i.id, comp: i.def.comp.id, mode: i.mode, age: i.age, live: i.live })),
    // Before a step of the page (advance), or before a picture of it without a step. view: what the Scenes of the page
    // has in view at this step, or null without one. env: what the page gives every kernel (packCommon in dialect.js).
    step({ advance, view, env, opt, again = false }) {
      for (const i of list) {
        const b = i.def.backend;
        if (b.lost) continue;
        const inView = !view || view.runs.has('x:' + i.id);
        // Its own numbers: what the Comp node has for the knobs of the comp, now (its keys were worked out with those of the page).
        let other = i.dirty; i.dirty = false;
        for (const k of i.def.live) {
          const v = opt[i.id + '_' + k.param];
          const was = k.key in i.opt ? i.opt[k.key] : i.curves?.values[k.key];
          if (was === undefined || !(Array.isArray(v) ? v.every(Number.isFinite) : Number.isFinite(v)) || same(was, v)) continue;
          put(i, k.key, Array.isArray(v) ? [...v] : v); other = true;
        }
        const wait = Math.round(Math.max(0, +opt[i.id + '_start'] || 0) / DT);
        if (advance) {
          if (inView) {
            if (!i.on) { i.on = true; i.seen = 0; if (i.mode === 'restart' || !i.live) begin(i); }
            if (i.seen >= wait) run(i, env, 1, opt);
            i.seen++;
          } else {
            if (i.on) { i.on = false; if (i.mode === 'restart') release(i, true); else if (i.mode === 'resume') release(i, false); }
            if (i.mode === 'continue' && i.live) run(i, env, 1, opt);
          }
        } else if (inView && i.live && (again || other || !i.shown || sizeOf(i, env, opt).some((v, k) => v !== i.size[k])) && i.seen > wait) run(i, env, 0, opt);
        const show = inView && i.live && i.shown;
        backend.lend(i.texture, show ? (b.enter(i.key), b.gridTexture(PICTURE_GRID)) : null);
        const s = show ? i.size : [0, 0, 0, 0];
        opt[i.id + '_cw'] = s[0]; opt[i.id + '_ch'] = s[1]; opt[i.id + '_tw'] = s[2]; opt[i.id + '_th'] = s[3];
      }
    },
    // Everything as before the first step (the page went back to its start).
    reset() { for (const i of list) { if (i.live) release(i, true); i.on = false; i.seen = 0; begin(i); } },
    done: () => Promise.all([...defs.values()].map((d) => d.backend?.done())),
    memory: () => [...defs.values()].reduce((n, d) => n + (d.backend?.memory?.() || 0), 0),
    built: () => [...defs.values()].reduce((n, d) => n + (d.backend?.built() || 0), 0),
    // For the tests: an instance by the id of its node.
    instance(id) {
      const i = list.find((x) => x.id === id);
      if (!i) return null;
      const b = i.def.backend;
      return {
        age: () => i.age, live: () => i.live, grids: () => i.def.feature.state,
        knob: (name) => i.opt[i.def.live.find((k) => k.name === name)?.key] ?? i.curves?.values[i.def.live.find((k) => k.name === name)?.key],
        curves: () => i.curves, // (its shapes)
        read: (grid) => { b.enter(i.key); return b.readGrid(grid); },
        async checksum() {
          let h = 2166136261;
          for (const name of i.def.feature.state) { b.enter(i.key); const u = await b.readState(name); for (let k = 0; k < u.length; k++) h = Math.imul(h ^ u[k], 16777619); }
          return (h >>> 0).toString(16).padStart(8, '0');
        },
      };
    },
    destroy() { dead = true; for (const i of list) backend.lend?.(i.texture, null); for (const i of list) i.design?.destroy(); for (const d of defs.values()) { d.spare?.destroy(); d.backend?.destroy(); } },
  };
  return api;
}
