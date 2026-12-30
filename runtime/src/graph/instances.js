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

import { linesAgain } from './textoncurve.js';
import { DT, P_COUNT, compile, packCommon } from '../core/dialect.js';
import { createDelays } from './delay.js';
import { createRenewal } from './flowing.js';
import { createPhotos } from './photos.js';
import { createFilms } from '../core/films.js';
import { createMeshes } from '../core/meshes.js';
import { createAreas, pictureIn } from './layout.js';
import { valueAt } from './tracks.js';
import { createScenes } from './scenes.js';
import { createMask } from '../core/roles.js';
import { PER_LAYER, layerName, layerOf } from '../core/letterlayers.js';
import { WRAP, compDirector, compFor, knobsOf, ownName, refsOf } from './project.js';
import { compParams, SEP } from './subnet.js';
import { NODES } from './nodes.js';
import { createOrders } from './orderplan.js';
import { createClocks } from './clocks.js';
import { createDirectors } from './director.js';
import { mixAt, springStep } from './states.js';
import { pane } from '../core/pane.js';
import { createPics } from '../core/pics.js';
import { createSfx } from '../core/sfx.js';

export { WRAP, compFor, knobsOf };
const INNER = WRAP + SEP; // (what is inside a comp is in the Subnet node WRAP)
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
  // (a Page In is heard: it hears the page and the Event Outs of the project, on the time of the instance)
  if (f.inputs?.some((e) => e.midi || e.osc || !('name' in e) || e.key !== e.id + '_name')) return no(f.inputs.some((e) => e.midi) ? 'a MIDI In' : f.inputs.some((e) => e.osc) ? 'an OSC In' : 'a View');
  if (f.fields) return no('a Text that people type in');
  // (an Event and a Director run on the clock of the instance: createInstances)
  if (f.directors?.length && f.areas?.layouts.some((l) => l.flip)) return no('a Layout with a wire into "arrange"');
  if (f.menus) return no('a Menu');
  if (f.models?.length || f.trackers?.length || f.pixels?.length) return no('a node with a model');
  if (f.type?.length || f.walks?.length || f.letters?.length) return no('points of a Text');
  if (f.says) return no('a Text or a Layout with a number that only the video card knows (of a node that remembers or looks at a picture)');
  if (f.events?.some((e) => e.osc)) return no('an OSC Out');
  if (f.particles) return no('particles of the page');
  return '';
}

// feature: the compiled graph of the page. comps: the comps of the project. backend: the backend of the page; create: the
// function that made it; canvas: its canvas. quality, tone: as the page has them.
// later: the Comp nodes whose comp may be built when it is asked for (prepare), not now: those in states of a Director
// that are more than one cue away. Until it is built such a node waits (waits), and shows nothing.
// listen: the names a Page In of the project listens to (an Event Out inside a comp with one of those names is heard).
// each: the names of the values of the project that every instance has for itself (project.js eachNames).
export async function createInstances({ feature, comps, backend, create, canvas, quality, tone, compileGraph, later = null, offline = false, redraw = () => {}, listen = null, each = new Set() }) {
  const defs = new Map(), bases = new Map(), list = [], problems = [];
  const same = (a, b) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, n) => x === b[n]) : a === b);
  const hide = async (design) => { const layer = design.items[0]?.el.parentElement; if (layer) { layer.style.visibility = 'hidden'; layer.setAttribute('aria-hidden', 'true'); } await design.loaded(); await document.fonts.ready; return design; };
  const parts = { graph: 0, kernels: 0, later: 0 }, stats = { definitions: 0, built: 0, ms: 0, parts }; // parts: ms of plain code (the graph of a comp into kernels), and how much of it came after the mount
  const given = new Map(); // comp -> what was changed in it since the mount (give): { name in the built comp: value }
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
    //   photo, pic, film, mesh  the file of an Image (the first one; pic: every other one), a Film In or a Mesh In: every
    //                           instance shows its own (photos.js, ../core/pics.js, ../core/films.js, ../core/meshes.js)
    //   fixed  built into the kernels (a choice): a definition of its own for every value that is used
    let base = bases.get(comp.id);
    if (!base) {
      base = { f: null, bad: '', outs: [] };
      const t = performance.now();
      try {
        base.f = compileGraph(definitionOf(comp), { level: quality, listen });
        base.outs = Object.entries(compParams({ type: 'comp', params: { comp: comp.id } }, NODES)).filter(([, p]) => p.outside).map(([param, p]) => ({ param, name: param.slice(2), key: p.key, v: p.v,
          kind: p.file && p.key === base.f.image?.id + '_src' ? 'photo' : p.file && base.f.pics?.some((x) => p.key === x.id + '_src') ? 'pic' : p.file && base.f.films?.some((x) => p.key === x.id + '_src') ? 'film' : p.file && base.f.meshes?.some((x) => p.key === x.id + '_src') ? 'mesh' : p.dom ? 'dom' : p.table ? 'table' : !p.choice && !p.code && !p.text && !p.file && typeof p.v !== 'string' && (p.key in base.f.look || base.f.curves?.has(p.key)) ? 'live' : 'fixed' }));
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
        const f = Object.keys(fixed).length ? compileGraph(definitionOf(comp, fixed), { level: quality, listen }) : base.f;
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
          live: [...knobsOf(d.comp), ...base.outs.filter((o) => o.kind === 'live'), ...stateKnob(d.comp)], dom: base.outs.filter((o) => o.kind === 'dom'), tables: base.outs.filter((o) => o.kind === 'table'), files: base.outs.filter((o) => o.kind === 'photo' || o.kind === 'pic' || o.kind === 'film' || o.kind === 'mesh'),
          spare: design, mask: design ? createMask() : null, fine: Object.values(prog.passes).some((p) => p.reads.some((r) => layerOf(r, 'fine') >= 0)) });
        if (f.image) d.photos = createPhotos(b, { count: () => coming(d).size, changed: (src) => { for (const i of list) if (i.def === d && i.photo === src) { i.dirty = true; redraw(); } } });
        stats.definitions++;
      }
    } catch (e) { d.bad = e.message; }
    stats.ms += performance.now() - t0;
  }
  // The slider "state" of a Comp node: the Director at the top of its comp goes there (director.js, "outside").
  function stateKnob(comp) { const dir = compDirector(comp); return dir && dir.names.length > 1 ? [{ name: 'state', param: 'state', key: dir.key, director: INNER + dir.id }] : []; }
  // One Comp node: its definition (built, or shared with a node before it) and its instance.
  async function add(c, gently = false) {
    if (!compFor(comps, c.comp)) { problems.push([c.id, c.comp ? `There is no comp named "${c.comp}" in this project.` : 'Choose the comp to show.']); return; }
    const { comp, base, given: given_, d, fills } = define(c);
    if (d.plan) await raise(d, base, gently);
    if (d.bad) { problems.push([c.id, `"${comp.name}" is not shown: ${d.bad}.`]); return; }
    const opt = { ...d.opt };
    list.push({ id: c.id, inPlace: !!c.inPlace, own: given_, says: c.node?.says || null, stateLink: c.stateLink || null, texture: c.texture, def: d, mode: c.memory, place: c.place, fills, opt, key: 'i:' + c.id,
      fresh: new Set(d.feature.blocks || []), emitted: new Map(), sfxHigh: new Map(), restartDue: false, U: new Float32Array(P_COUNT * 4),
      age: 0, seen: 0, live: false, shown: false, size: [0, 0, 0, 0], textFor: '', design: null, dirty: false });
    // A Scenes inside the comp: every instance is at its own scene (scenes.js), on its own time.
    const me = list[list.length - 1];
    if (d.feature.areas) { me.areas = createAreas(d.feature.areas); me.renew = createRenewal(d.feature, me.areas, (more) => { for (const [k, v] of Object.entries(more)) if (me.design?.has(k)) me.design.set(k, v); else put(me, k, v); }); } // the blocks of a Layout inside it
    if (d.mask) { // its own letters, with the words this node gives them
      me.design = d.spare || await hide(d.feature.attach()); d.spare = null;
      for (const o of d.dom) if (given_[o.param] !== undefined && me.design.has(o.key)) me.design.set(o.key, given_[o.param]);
    }
    // Its Events, Directors and the Event Outs the project listens to: worked out on the clock of the instance, with readings of
    // its own grids (director.js). What an Event Out lets through is given to the page at the page step after the one its step
    // ran at (pages: instance step -> page step). The page waits for the readings (ready), so it plays back to the step.
    // A value of the project that every instance has for itself goes by a name of its own (ownName), and so does what the
    // Comp node tells through its own event outputs.
    const outside = d.live.find((k) => k.param === 'state');
    if (outside) opt[outside.key] = -1;
    const timed = [...(d.feature.eventNodes || []), ...(d.feature.heard || []), ...(d.feature.directors || []).map((x) => (outside && x.id === outside.director ? { ...x, outside: outside.key } : x))];
    if (timed.length) {
      me.pages = new Map();
      me.clock = createDirectors(timed, { opt, backend: { readLater: (g) => { d.backend.enter(me.key); return d.backend.readLater(g); } }, inputsAt: (f) => keysAt(me, f),
        told: (h, count, step) => {
          const p = me.pages.get(step); if (p === undefined) return;
          // A Restart inside starts this instance again from its first step, at the step that comes (not in a render); a
          // Play Sound inside plays at a step of the instance that was not heard before (restart.js, as on the page).
          if (h.does === 'restart') { if (!offline) me.restartDue = true; return; }
          if (h.does === 'sound') { if (step > (me.sfxHigh.get(h.id) ?? -1)) { me.sfxHigh.set(h.id, step); (me.sfx ||= createSfx({ opt, silent: () => !playing })).fire(h, count, step); } return; }
          if (!each.has(h.heard)) say?.(h.heard, count, (p + 1) * DT); say?.(ownName(c.id, h.heard), count, (p + 1) * DT);
        } });
    }
    if (d.feature.scenes) me.scenes = createScenes(d.feature.scenes, { backend: d.backend, opt, pure: !Object.keys(d.feature.memory || {}).length,
      keysOf: (k) => d.feature.tracks?.[k] || null, setAt: (f) => { keysAt(me, f); me.clock?.at(f); }, cutOf: (id, f) => me.clock?.cutAt(id, f) || null });
    // Curves inside (../curves/run.js): every instance works out its own, with its own numbers and on its own time. The rows
    // of a Point Sort and the points that curves ask for (orderplan.js) are its own as well.
    if (d.feature.curves) {
      const run = me.curves = d.feature.curvesFor();
      for (const [k, track] of d.tracks) if ((Array.isArray(track) ? track : track?.keys)?.length) run.follow(k, track);
      run.delay(d.delays?.behind);
      for (const o of d.tables) if (given_[o.param] !== undefined && run.isTable(o.key)) run.setTable(o.key, given_[o.param]);
      const files = run.files().map(([id, src]) => { const got = run.load(id, src, () => { me.dirty = true; redraw(); }); return src.startsWith('data:') ? got : null; });
      await Promise.all(files); // (a file that travels inside the graph is there before the first picture)
      me.dirty = false;
    }
    // Its photo and its films. What a rule can still give it (Vary) is loaded as well, so a card that comes in has it.
    if (d.photos) {
      me.photo = given_[d.files.find((o) => o.kind === 'photo')?.param] ?? d.feature.image.src;
      const srcs = coming(d), ready = [...srcs].map((src) => d.photos.load(src));
      await Promise.all([...srcs].map((src, n) => (src.startsWith('data:') ? ready[n] : null))); // (one that travels inside the graph is there before the first picture)
    }
    // The pictures of its other Image nodes: a picture of its own in every instance, as a film (../core/pics.js reads a file
    // once for every instance that shows it, and on the video card once for all that show the same file).
    if (d.feature.pics?.length) {
      const own = (x) => given_[d.files.find((o) => o.key === x.id + '_src')?.param];
      me.pics = createPics(d.feature.pics.map((x) => (own(x) === undefined ? x : { ...x, src: String(own(x)) })), { opt,
        backend: { shareSheet: (...a) => { d.backend.enter(me.key); d.backend.shareSheet(...a); } }, changed: () => { me.dirty = true; redraw(); } }); // (one texture per file, ../core/pics.js)
    }
    if (d.feature.films?.length) {
      const own = (x) => given_[d.files.find((o) => o.key === x.id + '_src')?.param];
      me.films = createFilms(d.feature.films.map((x) => (own(x) === undefined ? x : { ...x, src: own(x) })), { opt, offline, who: c.id,
        backend: { uploadSheet: (...a) => { d.backend.enter(me.key); d.backend.uploadSheet(...a); } }, changed: () => { me.dirty = true; redraw(); },
        room: () => [me.size[2] || 1, me.size[3] || 1] });
      for (const o of d.files) if (o.kind === 'film') me.films.hold(o.key.slice(0, -4), laterOf(c.id, o.param));
    }
    // Its models: a volume is worked out once per page (../core/meshes.js), and goes into the grids of every instance.
    if (d.feature.meshes?.length) {
      const own = (x) => given_[d.files.find((o) => o.key === x.id + '_src')?.param];
      me.meshes = createMeshes(d.feature.meshes.map((x) => (own(x) === undefined ? x : { ...x, src: String(own(x)) })), { opt,
        backend: { get allocW() { return d.backend.allocW; }, writeRows: (...a) => { d.backend.enter(me.key); d.backend.writeRows(...a); } },
        picks: d.feature.picks || [], changed: () => { me.dirty = true; redraw(); } }); // (the Object Picks and Scatter on Surface nodes in it, by the names of its model)
    }
    if (d.feature.clocks) me.clocks = createClocks(d.feature.clocks, { put: (k, v) => put(me, k, v) });
    if (d.feature.orders?.length || d.feature.routes?.length) {
      me.orders = createOrders(d.feature.orders || [], { backend: d.backend, opt, measured: new Map(), turn: () => 0, curves: me.curves, routes: d.feature.routes, view: () => me.size.slice(0, 2) });
      me.curves?.known(me.orders.known);
    }
    for (const k of d.live) knobs.add(c.id + '_' + k.param);
    for (const [k, v] of given.get(comp.id) || []) change(me, k, v);
  }
  // What a rule can give a copy while it runs: the list of a Vary, for the ones that are renewed (flowing.js).
  function laterOf(id, param) {
    const r = (feature.repeats || []).find((x) => x.fresh && x.ids.includes(id)), l = r?.fresh.node.vary?.[param]?.list;
    return r && !r.own[r.ids.indexOf(id)].includes(param) && Array.isArray(l) ? l.filter((s) => typeof s === 'string') : [];
  }
  // The photos a definition shows, now and later.
  function coming(d) {
    const all = new Set(), o = d.files.find((x) => x.kind === 'photo');
    for (const c of feature.comps) if (compFor(comps, c.comp) === d.comp) { all.add((o && c.node?.params?.[o.param]) ?? d.feature.image.src); if (o) for (const s of laterOf(c.id, o.param)) all.add(s); }
    for (const i of list) if (i.def === d && i.photo) all.add(i.photo);
    all.delete(''); all.delete(undefined);
    return all;
  }
  function setPhoto(i, src) { i.photo = src; i.dirty = true; i.def.photos.load(src).then(() => { if (!dead) i.def.photos.keep(coming(i.def)); }); }
  // A number, a colour or words of the comp itself, for every node that shows it but the ones with a value of their own.
  function change(i, k, v) {
    if ([...i.def.dom, ...i.def.live, ...i.def.files].some((o) => o.key === k && (i.own || {})[o.param] !== undefined)) return;
    if (i.def.photos && k === i.def.feature.image.id + '_src') setPhoto(i, String(v)); else if (i.pics?.has(k)) i.pics.load(k, String(v)); else if (i.films?.has(k)) i.films.load(k, String(v)); else if (i.meshes?.has(k)) i.meshes.load(k, String(v));
    else if (i.design?.has(k)) i.design.set(k, v); else if (k in i.opt || i.curves?.has(k)) put(i, k, Array.isArray(v) ? [...v] : v); else return;
    i.dirty = true;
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
    i.age = 0; i.fresh = new Set(i.def.feature.blocks || []); i.emitted.clear(); i.scenes?.reset(); i.clock?.reset(); i.pages?.clear(); i.springs = null; i.sfxHigh.clear(); i.restartDue = false;
  }
  // A Text with states inside (graph/states.js): the sliders that differ, for where it is along them now, as on the page
  // (index.js, moveDesign). A Director inside leads it on the clock of the instance, on its spring step by step.
  function mixesAt(i, at) {
    const all = i.def.feature.mixes, tracks = i.def.feature.tracks || {};
    if (!all || !i.design) return;
    for (const [k, m] of Object.entries(all)) {
      if (m.space || k in tracks) continue;
      const v = mixAt(m.list, m.director ? ledAt(i, m, at) : i.design.get(m.by), m);
      if (v !== null && String(i.design.get(k)) !== String(v)) i.design.set(k, v);
    }
  }
  function ledAt(i, m, at) {
    if (!i.clock) return 0;
    if (!m.spring) return i.clock.stateAt(m.director, at);
    const key = m.director + ' ' + m.spring.time + ' ' + m.spring.bounce, springs = (i.springs ||= new Map());
    let s = springs.get(key);
    if (!s || s.step > at) s = { step: -1, at: null };
    for (let f = s.step + 1; f <= at; f++) s.at = springStep(s.at, i.clock.stateAt(m.director, f), m.spring, DT);
    s.step = Math.max(s.step, at); springs.set(key, s);
    return s.at ? s.at.x : 0;
  }
  // Its letters as real text on the page, over the place of its picture, when the comp is shown in place (nothing on the
  // way to the picture of the page moves its places: compile.js, inPlace) and is in view; else out of sight. The letters
  // it measures and draws into the mask its kernels read stay where they were, out of sight (so the mask is the same to
  // the bit); a copy of them is what shows, made again when they change. The real ones lie over the drawn ones, as on the
  // page. (A Text people type in does not take typing in a comp.)
  function htmlAt(i, show) {
    const layer = i.design?.items[0]?.el.parentElement;
    if (!layer) return;
    const on = show && i.inPlace && !!i.where;
    if (!on) { if (i.html?.dataset.shown === '1') { i.html.style.visibility = 'hidden'; i.html.dataset.shown = '0'; } return; }
    if (!i.html) {
      i.html = document.createElement('div');
      i.html.className = 'bbops-live-design bbops-live-instance';
      i.html.dataset.instance = i.id;
      Object.assign(i.html.style, { position: pane.position(), left: '0', top: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '0', transformOrigin: '0 0' });
      pane.host().append(i.html);
    }
    const html = layer.innerHTML.replace(/data-live-text=/g, 'data-live-shown=');
    if (html !== i.htmlWas) { i.html.innerHTML = html; i.htmlWas = html; }
    const { x, y, k } = i.where, K = pane.k, at = `${x} ${y} ${k} ${K} ${layer.style.width} ${layer.style.height}`;
    if (at !== i.html.dataset.at) { Object.assign(i.html.style, { left: x * K + 'px', top: y * K + 'px', width: layer.style.width || pane.w + 'px', height: layer.style.height || pane.h + 'px', transform: `scale(${k * K})` }); i.html.dataset.at = at; }
    if (i.html.dataset.shown !== '1') { i.html.style.visibility = ''; i.html.dataset.shown = '1'; }
  }
  // A number of an instance: for its kernels, and for its curves.
  const put = (i, k, v) => { if (k in i.opt || !i.curves?.has(k)) i.opt[k] = v; if (i.curves?.has(k)) i.curves.values[k] = v; };
  // Its own numbers: what the Comp node has for the knobs of the comp, now (its keys were worked out with those of the page).
  function numbers(i, opt, said) {
    let other = false;
    for (const k of i.def.live) {
      let v = opt[i.id + '_' + k.param];
      const says = i.says?.[k.param], told = says ? said(i.id, k.param) : null;
      if (Number.isFinite(told)) v = says.add ? v + told : told;
      if (k.param === 'state' && i.stateLink && Number.isFinite(v)) v = i.stateLink[Math.min(i.stateLink.length - 1, Math.max(0, Math.round(v)))]; // (a Director outside: by name)
      const was = k.key in i.opt ? i.opt[k.key] : i.curves?.values[k.key];
      if (was === undefined || !(Array.isArray(v) ? v.every(Number.isFinite) : Number.isFinite(v)) || same(was, v)) continue;
      put(i, k.key, Array.isArray(v) ? [...v] : v); other = true;
    }
    return other;
  }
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
    i.shown = false; i.films?.forget(); i.films?.rest(); if (all) { i.meshes?.forget(); i.pics?.forget(); }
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
    i.size = [W, H, rw, rh]; i.where = { x: place.x, y: place.y, k: place.k };
    if (i.areas && i.design) { keysAt(i, at); i.areas.apply({ frame: at, letters: i.design, still: env.still, keyed: (k) => k in (f.tracks || {}), view: [W, H], num: (k) => o[k], said: (id, name) => i.curves?.tell(id, name) ?? null, put: (k, v) => put(i, k, v), design: i.design }); }
    const letters = () => { // the letters, when they or the grids changed
      if (!i.design) return;
      mixesAt(i, at);
      // ({name} of a value that every instance has for itself: the one of this instance)
      if (i.design.open) i.design.fill({ known: i.orders?.known, value: (id, name) => i.curves?.tell(id, name) ?? null, word: (name) => (each.has(name) ? env.word?.(ownName(i.id, name)) ?? env.word?.(name) : env.word?.(name)), time: at * DT, still: !!env.still });
      const sig = `${i.design.signature()} ${b.allocW} ${b.allocH} ${gw} ${gh}`, shaped = i.design.items.filter((t) => t.channel !== null);
      if (sig !== i.textFor && shaped.length) {
        // The grids can be as large as the page while this one is a small block of it: only the corner it uses is drawn and
        // sent, and what it used before (it may have been larger), so nothing of that stays behind.
        const all = `${b.allocW} ${b.allocH}`, was = i.wrote?.all === all ? i.wrote : { w: 0, h: 0 }, k = o.cell;
        const part = [Math.min(b.allocW, Math.max(gw + 2, was.w)), Math.min(b.allocH, Math.max(gh + 2, was.h))];
        i.wrote = { all, w: gw + 2, h: gh + 2 };
        const layers = Math.floor(Math.max(...shaped.map((t) => t.channel)) / PER_LAYER) + 1; // (three Texts a picture, letterlayers.js)
        for (let L = 0; L < layers; L++) {
          d.mask.buildText(shaped, k, b.allocW, b.allocH, false, part, 0, L); b.uploadMask(d.mask.canvasOf(false, L), gw, gh, layerName('text', L), part);
          if (d.fine) { const sharp = part.map((v) => v * k); d.mask.buildText(shaped, 1, b.allocW * k, b.allocH * k, true, sharp, d.feature?.textDistance || 0, L); b.uploadMask(d.mask.canvasOf(true, L), gw, gh, layerName('fine', L), sharp); }
        }
      }
      i.textFor = sig;
    };
    const pointer = ownPlace ? { ...p, x: (p.x - place.x) / place.k, y: (p.y - place.y) / place.k, vx: p.vx / place.k, vy: p.vy / place.k } : p;
    const U = packCommon(i.U, { ...env, cell: o.cell, dt, frame: at, activeN: 0, totalN: 0, viewW: W, viewH: H, rw, rh, shiftX: 0, shiftY: 0,
      pointer, inspect: -1, fine: 1 });
    keysAt(i, at); heardAt(i, at, steps); // (before the Scenes: a Director inside may give its pick)
    const view = i.scenes?.frame(at, steps, !!env.still)[0] || null;
    for (const blk of view?.fresh || []) if (f.blocks?.includes(blk)) i.fresh.add(blk);
    for (const blk of f.blocks || []) o[blk + '_fresh'] = (!view || view.runs.has(blk)) && i.fresh.has(blk) ? 1 : 0;
    keysAt(i, at);
    const spread = () => { i.areas?.apply({ frame: at, letters: i.design, still: env.still, keyed: (k) => k in (f.tracks || {}), view: [W, H], num: (k) => o[k], said: (id, name) => i.curves?.tell(id, name) ?? null, put: (k, v) => put(i, k, v), design: i.design }); i.renew?.(); };
    spread();
    if (view) Object.assign(o, view.numbers);
    for (const k of f.counted || []) o[k.key] = k.count(o);
    for (const { end, begin: from, room, share } of f.emitters || []) {
      if (view && !view.runs.has(end)) continue;
      const rows = Math.min(room, Math.max(1, Math.round(o[from + '_count'] * share))), was = o[end + '_fresh'] ? 0 : i.emitted.get(end) || 0;
      const many = Math.max(0, o[from + '_rate'] * share) * dt * Math.max(0, o[end + '_timescale']), at = Math.floor(was);
      o[from + '_turn'] = at % rows; o[from + '_part'] = was - at; o[from + '_many'] = Math.min(many, rows);
      if (steps) i.emitted.set(end, was + many);
    }
    i.clocks?.at(at * DT, { live: steps > 0, fixed: !!env.offline });
    i.curves?.update({ live: !env.offline, time: at * DT, between: false, view: [W, H], pointer, marks: env.marks, levels: env.audio, scrollVel: env.scrollVel, page: null, still: false, scenes: view?.numbers }, b, rw, rh, view?.runs || null);
    if (f.areas?.layouts.some((l) => l.says)) spread(); // (what a wire gives a Layout is known now)
    for (const [k, v] of i.curves?.counts() || []) o[k] = v;
    if (f.linesAgain?.length && linesAgain(f.linesAgain, i.curves, o)) for (const k of f.counted || []) o[k.key] = k.count(o);
    letters();
    if (d.photos) { const id = f.image.id, s = d.photos.use(i.photo, rw * (o[id + '_scale'] ?? 1), rh * (o[id + '_scale'] ?? 1)); o[id + '_iw'] = s ? s[0] : 1; o[id + '_ih'] = s ? s[1] : 1; }
    i.films?.update(at, !!env.playing, view?.runs || null, env.turn);
    i.orders?.send(); i.meshes?.send();
    d.prog.lay.pack(U, o, o.cell);
    b.frame({ params: [U], run: f.plan({ steps, present: true, o, views: view ? [view] : null, size: [gw, gh], at: steps ? at : null }).filter((it) => it.pass !== 'image'), gridW: gw, gridH: gh, activeN: 0, rw, rh });
    if (steps && i.clock) { i.clock.read(); for (const k of i.pages.keys()) if (k < at - 600) i.pages.delete(k); }
    if (steps) { i.age += 1; if (view) for (const blk of view.runs) i.fresh.delete(blk); else i.fresh.clear(); }
    i.shown = true;
  }
  // What the page and the project gave its Page In nodes, at a step of the instance: an age on its own time. A comp that
  // was out of view (and stood still) keeps only the last message that came meanwhile, and hears it the step it is back.
  function heardAt(i, at, steps) {
    const f = i.def.feature, o = i.opt;
    if (pageStep !== null && i.pages && steps) i.pages.set(at, pageStep);
    if (pageStep !== null && f.inputs?.length) pageInAt(i, f, o, at);
    i.clock?.at(at);
    // "stop here" on a Director or an Event inside (the studio): it stops after the page step this step ran at
    if (steps && i.clock && ownStops.length && !stoppedNow) for (const s of ownStops) {
      if (s.comp !== i.id) continue;
      const c = i.clock.firedAt(INNER + s.node, at, s.kind === 'fire' ? s.input : undefined);
      if (c && (s.kind !== 'cue' || s.cue < 0 || s.cue === c[2])) { stoppedNow = { ...s, frame: pageStep ?? at, inner: at, ...(s.kind === 'cue' ? { state: c[1] } : null) }; break; }
    }
  }
  function pageInAt(i, f, o, at) {
    const T = pageStep * DT, t = at * DT;
    for (const e of f.inputs) {
      const got = each.has(e.name) ? pageOf?.(ownName(i.id, e.name), T) ?? pageOf?.(e.name, -DT / 2) : pageOf?.(e.name, T); // (a value of its own, from the start value of the project)
      o[e.id + '_now'] = got?.v ?? o[e.id + '_value'];
      if (e.id + '_letters' in o) o[e.id + '_letters'] = got?.length ?? 0;
      if (!got) { o[e.id + '_at'] = -1e6; continue; }
      const when = i.away !== undefined && got.at > i.away && got.at < i.back ? i.back : got.at;
      o[e.id + '_at'] = Math.min(t, t - (T - when));
    }
  }

  let ownStops = [], stoppedNow = null; // (stop here inside an instance)
  let playing = false; // (may a Play Sound inside sound now: the page plays by itself, not in a render)
  let pageStep = null, pageOf = null, say = null; // (the page step that runs now, its Page In, how to tell it)
  const api = {
    get problems() { return [...problems, ...list.flatMap((i) => [...new Set([...(i.curves?.problems || []), ...(i.orders?.wrong || []), ...(i.films?.problems || []), ...(i.meshes?.problems || []), ...(i.def.photos?.wrong(i.photo) ? [['', i.def.photos.wrong(i.photo)]] : [])].map(([, m]) => m))].map((m) => [i.id, `In "${i.def.comp.name}": ${m}.`]))]; },
    stats, loaded: () => Promise.all(list.flatMap((i) => [i.curves?.loaded(), i.def.photos?.loaded(), i.films?.loaded(), i.films?.holding(), i.meshes?.loaded(), i.pics?.loaded()])),
    // The films of every instance at the picture of the step that comes, and there before this is done (a render, steps by
    // hand). again: that of the last one. filmed: is there one?
    get filmed() { return list.some((i) => i.films); },
    async exact(turn, opt, said, again = false) { for (const i of list) if (i.films && !i.def.backend.lost) { const at = again ? Math.max(0, i.age - 1) : i.on || (i.live && i.mode !== 'restart') ? i.age : 0; if (numbers(i, opt, said)) i.dirty = true; keysAt(i, at); await i.films.exact(at, turn); } },
    // The clock of the page stands still: so do they.
    rest() { for (const i of list) i.films?.rest(); },
    onSig() { return list.map((i) => (i.on ? 1 : 0)).join(''); }, // which comps are on (the anti-alias starts again when that changes)
    knobs, // the numbers of the page that are knobs of an instance
    // Comps that wait to be built: build them now (prepare), are any of these not there yet (waits), the ones that wait.
    prepare, waits: (ids) => ids.some((id) => waiting.has(id) || building.has(id)), pending: () => [...waiting.keys(), ...building],
    settle: () => busy || Promise.resolve(),
    // What lives on the page (the words of a Text of an instance), set while it runs.
    has: (key) => list.some((i) => key.startsWith(i.id + '_v_') && [...i.def.dom, ...i.def.tables, ...i.def.files].some((o) => key === i.id + '_' + o.param)),
    set(key, value) {
      for (const i of list) for (const o of i.def.files) if (key === i.id + '_' + o.param) { if (o.kind === 'photo') setPhoto(i, String(value)); else if (o.kind === 'pic') { i.pics?.load(o.key, String(value)); i.dirty = true; } else if (o.kind === 'mesh') i.meshes?.load(o.key, String(value)); else i.films?.load(o.key, String(value)); }
      for (const i of list) for (const o of i.def.tables) if (key === i.id + '_' + o.param && i.curves?.isTable(o.key)) { i.curves.setTable(o.key, value); i.dirty = true; }
      for (const i of list) for (const o of i.def.dom) if (key === i.id + '_' + o.param && i.design?.has(o.key)) { i.design.set(o.key, value); i.dirty = true; }
    },
    give(comp, key, value) {
      const k = WRAP + '_' + key;
      if (!given.has(comp)) given.set(comp, new Map());
      given.get(comp).set(k, value);
      for (const i of list) if (i.def.comp.id === comp) change(i, k, value);
    },
    list: () => list.map((i) => ({ id: i.id, comp: i.def.comp.id, mode: i.mode, age: i.age, live: i.live })),
    played: () => list.flatMap((i) => (i.sfx?.played || []).map((q) => ({ ...q, in: i.id }))), // (what a Play Sound inside played, for a test)
    // Before a step of the page (advance), or before a picture of it without a step. view: what the Scenes of the page
    // has in view at this step, or null without one. env: what the page gives every kernel (packCommon in dialect.js).
    // said: (id, parameter) => the number a wire or a Drive gives that knob now, null as long as nobody knows it (says.js).
    step({ advance, view, env, opt, again = false, said = () => null, frame = null, page = null, tell = null }) {
      pageStep = frame; pageOf = page; say = tell;
      playing = !!env?.playing;
      for (const i of list) {
        const b = i.def.backend;
        if (b.lost) continue;
        const inView = !view || view.runs.has('x:' + i.id);
        let other = i.dirty; i.dirty = false;
        if (numbers(i, opt, said)) other = true;
        const wait = Math.round(Math.max(0, +opt[i.id + '_start'] || 0) / DT);
        if (advance) {
          if (inView) {
            if (i.restartDue && i.on) { if (i.live) release(i, true); begin(i); }
            if (!i.on) { i.on = true; i.seen = 0; if (i.mode === 'restart' || !i.live) begin(i); if (i.mode !== 'continue' && i.left !== undefined) { i.away = i.left; i.back = (frame ?? 0) * DT; } }
            if (i.seen >= wait) run(i, env, 1, opt);
            i.seen++;
          } else {
            if (i.on) { i.on = false; i.left = (frame ?? 0) * DT; i.films?.rest(); if (i.mode === 'restart') release(i, true); else if (i.mode === 'resume') release(i, false); }
            if (i.mode === 'continue' && i.live) run(i, env, 1, opt);
          }
        } else if (inView && i.live && (again || other || !i.shown || sizeOf(i, env, opt).some((v, k) => v !== i.size[k])) && i.seen > wait) run(i, env, 0, opt);
        else if (inView && i.live && !env.playing) i.films?.rest();
        const show = inView && i.live && i.shown;
        htmlAt(i, show);
        backend.lend(i.texture, show ? (b.enter(i.key), b.gridTexture(PICTURE_GRID)) : null);
        const s = show ? i.size : [0, 0, 0, 0];
        opt[i.id + '_cw'] = s[0]; opt[i.id + '_ch'] = s[1]; opt[i.id + '_tw'] = s[2]; opt[i.id + '_th'] = s[3];
      }
    },
    // Everything as before the first step (the page went back to its start).
    reset() { for (const i of list) { if (i.live) release(i, true); i.on = false; i.seen = 0; i.left = i.away = i.back = undefined; begin(i); } },
    // How many steps the page can take now: an instance that tells the project something waits for its readings.
    ready() { let n = Infinity; for (const i of list) if (i.clock && (i.on || i.mode === 'continue')) n = Math.min(n, i.clock.ready(i.age)); return n; },
    settleHeard: () => Promise.all(list.map((i) => i.clock?.settle())),
    // For the studio: what the Directors and Events of every instance did, by the id of its Comp node, on its own time
    // (frame: its last step), with the ids as they are in the graph of the comp.
    signals() {
      const out = {};
      for (const i of list) {
        if (!i.clock || !i.live) continue;
        const frame = Math.max(0, i.age - 1), nodes = {};
        for (const [k, v] of Object.entries(i.clock.signals(frame))) nodes[k.startsWith(INNER) ? k.slice(INNER.length) : k] = v;
        out[i.id] = { frame, nodes };
      }
      return out;
    },
    // "Stop here" on what is inside an instance: [{ comp: id of the Comp node, kind, node (its id in the comp), … }].
    // stopped(): the one that fired in the last step, once.
    setStops(list) { ownStops = list; },
    stopped() { const s = stoppedNow; stoppedNow = null; return s; },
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
        numbers: () => i.opt, // (its numbers: what its Page In nodes heard)
        clock: () => i.clock, // (its Events and Directors, director.js)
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
    destroy() { dead = true; for (const i of list) backend.lend?.(i.texture, null); for (const i of list) { i.design?.destroy(); i.html?.remove(); i.films?.destroy(); i.meshes?.destroy(); } for (const d of defs.values()) { d.spare?.destroy(); d.photos?.destroy(); d.backend?.destroy(); } },
  };
  return api;
}
