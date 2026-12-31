// bbops live — working out the curves of a graph, once per picture, before the GPU starts.
//
// compile.js finds which Rasterize and Curves to Points nodes take part and makes a
// runner for them; index.js calls update() before every frame. A node is only worked
// out again when one of its numbers or what comes into it changed, so curves that
// stand still cost nothing.

import { NODES } from '../graph/nodes.js';
import { PORT, portable } from '../graph/types.js';
import { limitsOf, trackAt, valueAt } from '../graph/tracks.js';
import { steps } from '../graph/choices.js';
import { LINE } from '../graph/delay.js';
import { DT } from '../core/dialect.js';
import { MEMORY } from './memory.js';
import { GIVEN, VALUES } from './values.js';
import { around, digest, draw, touched } from './geometry.js';
import { wayTable } from './ways.js';
import { createTable, fillTable } from './table.js';
import { readRows } from './far.js';
import { fillPoints, peek, POINTS_W, POINTS_MAX, TEXELS } from './nodes.js';

const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
// The nodes with a file: what it is called, and what reads it (only when there is one).
const READ = { svgin: ['SVG', (src) => import('./svgfile.js').then((m) => m.readSVG(src))],
  lottiein: ['Lottie', (src) => import('./lottie.js').then(async (m) => { const read = await m.readLottie(src); return { ...read, at: (frame) => m.frameOf(read, frame) }; })] };
const ofCurves = (n) => !!n && (!!NODES[n.type]?.curves || !!NODES[n.type]?.cook || ['null', 'rasterize', 'curvestopoints', 'table'].includes(n.type));
const KEEP = 256; // results a node keeps (the delayed copies of a Duplicate ask for many at once)
export const POINT_ROWS = POINTS_MAX / POINTS_W * TEXELS;

// Before compiling: "distance" of a Rasterize comes from a Mono to SDF behind its mask, put there when someone asks.
export function resolveDistances(graph) {
  const nodes = graph?.nodes || {}, asks = new Set();
  const isRaster = (id) => nodes[id]?.type === 'rasterize';
  for (const w of graph?.wires || []) if (w.from[1] === 'distance' && isRaster(w.from[0])) asks.add(w.from[0]);
  if (graph?.viewOut === 'distance' && isRaster(graph.view)) asks.add(graph.view);
  const soft = new Set(Object.keys(nodes).filter((id) => isRaster(id) && nodes[id].params?.edge === 'feather')); // (a feather is worked out from the distance)
  for (const id of soft) asks.add(id);
  if (!asks.size) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...(graph.wires || [])] };
  for (const id of asks) {
    out.nodes[id + '_sdf'] = { type: 'monosdf', x: nodes[id].x, y: nodes[id].y, params: { grid: nodes[id].params?.grid || 'half', ...(soft.has(id) ? { edge: 'smooth' } : {}) } };
    out.wires.push({ from: [id, 'mask'], to: [id + '_sdf', 'source'] }, { from: [id + '_sdf', 'out'], to: [id, 'sdf'] });
  }
  return out;
}

// graph: flat. sheets: the Rasterize nodes that take part, points: the Curves to Points nodes,
// seen: nodes that only need a small picture (one that cannot be worked out has none).
// ways: the Follow Curve nodes, each with the node its curves come from.
// tells: numbers for the words of a Text (graph/says.js), each { id, name, from: [node, output], range }.
// cooks: the cooked mesh nodes (graph/cook.js), whose numbers and curves are worked out here (cook()).
export function createRun(graph, types, { sheets, points, walls = [], ways = [], hits = [], tells = [], seen = [], cooks = [], fail }) {
  const nodes = graph.nodes, wired = new Map();
  for (const w of graph.wires || []) wired.set(w.to[0] + '.' + w.to[1], w);

  // Every node that has a part in some curve, with its numbers. Says at once what cannot work.
  const values = {}, tracks = new Map(), picks = new Set(), files = new Map(), held = new Map(), named = new Map(), known = new Set(), traced = new Map();
  function visit(id, isValue, path) {
    const n = nodes[id], def = n && NODES[n.type];
    if (!def) throw fail('a wire comes from a node that is gone');
    if (path.includes(id)) throw fail('curves cannot go round in a loop', ...path);
    if (isValue && !VALUES[n.type] && !MEMORY[n.type]) throw fail(`${def.title} cannot drive curves yet: use a Time, Oscillator, Wander, Envelope, Follow, Keys, Pointer, Curve Hit, Key, Scroll, Toggle, Counter, Director, Sound or Math`, id, path[path.length - 1]);
    if (!isValue && !ofCurves(n)) throw fail(`${def.title} gives no curves`, id);
    if (known.has(id)) return;
    if (n.twin) visit(n.twin, isValue, path); // (it reads the sliders of that one)
    for (const [k, p] of Object.entries(def.params || {})) {
      if (steps(def, k)) picks.add(`${id}_${k}`);
      if (typeof p.v === 'string') continue;
      const v = n.params?.[k] ?? p.v;
      values[`${id}_${k}`] = Array.isArray(p.v) ? (typeof v === 'string' ? hex(v) : [...v]) : +v;
    }
    if (n.type === 'table') { // held: what every Table holds; named: the names its rows go by, that of the recipe it is in as well
      const t = createTable(n.params?.rows ?? def.params.rows.v);
      const by = (k) => { if (!named.has(k)) named.set(k, []); named.get(k).push(t); };
      held.set(id, t); by(id + '_rows');
      files.set(id, { src: String(n.params?.address || '').trim(), part: String(n.params?.part || ''), read: null, version: 0, busy: null, asked: 0 });
      if (n.listen?.rows) for (const k of [n.listen.rows, n.listen.rows.replace(/_[^_]+_rows_value$/, '_rows')]) by(k);
    }
    if (READ[n.type]) files.set(id, { src: String(n.params?.src || ''), read: null, version: 0, busy: null });
    if (def.traces) { // (its picture comes from the video card: core/traces.js; a wire into a slider of it is worked out here)
      traced.set(id, { read: null, version: 0 });
      for (const w of graph.wires || []) if (w.to[0] === id && nodes[w.from[0]] && w.to[1].startsWith(PORT) && portable(def.params?.[w.to[1].slice(PORT.length)])) visit(w.from[0], types.out(w.from[0], w.from[1]).type !== 'curves', [...path, id]);
      known.add(id); return;
    }
    if (n.type === 'hotspot') { // (its area is a picture: only what is made of curves is known here)
      const area = areaOf(id);
      if (area === false) throw fail(`${def.title} drives curves, and then its area has to be a Shape or a Rasterize: or use a Curve Hit`, id);
      if (area) visit(area, false, [...path, id]);
      known.add(id);
      return;
    }
    if (!GIVEN.includes(n.type)) for (const w of graph.wires || []) {
      if (w.to[0] !== id || !nodes[w.from[0]]) continue;
      const port = w.to[1].startsWith(PORT);
      const p = port && def.params?.[w.to[1].slice(PORT.length)]; // (a colour only has a wire from the states of its node)
      if (!port && ['points', 'mesh', 'volume'].includes(def.in?.find((i) => i.name === w.to[1])?.type)) continue; // (known in another way: see "known" below; a mesh or a volume is cooked: core/cooks.js)
      if (port ? !portable(p) && !Array.isArray(p?.v) : !def.in?.some((i) => i.name === w.to[1])) continue;
      visit(w.from[0], types.out(w.from[0], w.from[1]).type !== 'curves', [...path, id]);
    }
    known.add(id);
  }
  // The node with the curves an area is made of: null without a wire, false when it is no curves.
  function areaOf(id) {
    let w = wired.get(id + '.source');
    while (w && nodes[w.from[0]]?.type === 'null') w = wired.get(w.from[0] + '.source');
    return !w || !nodes[w.from[0]] ? null : ['shape', 'rasterize'].includes(nodes[w.from[0]].type) && ['out', 'mask'].includes(w.from[1]) ? w.from[0] : false;
  }
  for (const id of [...sheets, ...points, ...hits, ...walls, ...ways.map((w) => w[1]), ...cooks]) visit(id, false, []);
  for (const t of tells) visit(t.from[0], true, [t.id]);
  for (const id of seen) try { visit(id, false, []); } catch { /* its tile stays empty */ }

  let env = null, tick = 0, version = 0, asks = null, behind = () => 0; // behind(id): how many steps a twin is late (graph/delay.js)
  const plain = (id, k) => values[`${nodes[id].twin && !nodes[id].keys?.[k] ? nodes[id].twin : id}_${k}`];
  const clockOf = (id, time) => { const n = nodes[id].late ? behind(id) : 0; if (!n) return time; const at = time / DT, f = Math.round(at); return (Math.abs(at - f) < 1e-4 ? f - n : at - n) * DT; };
  const notes = new Map(); // node -> what is wrong with it, though it gives curves
  // A choice, a number or a colour with keys at a time (a copy that runs behind reads them at its own time).
  // (a picture between two steps, env.between, reads them between two steps as well)
  const stepAt = (time) => { const at = time / DT, step = Math.round(at); return env.between && Math.abs(at - step) > 1e-4 ? at : step; };
  const keyed = (id, k, time) => { const track = tracks.get(`${id}_${k}`); return track ? valueAt(track, stepAt(time), bounds(id, k)) : null; };
  const bounds = (id, k) => nodes[id].limits?.[k] || limitsOf(NODES[nodes[id].type].params[k], (q) => plain(id, q));
  // A text the page changes while it runs (a param with "dom": the path of a Draw that the pen writes): id_k -> text.
  const words = new Map();
  const word = (id, k, time) => keyed(id, k, time) ?? words.get(`${id}_${k}`) ?? nodes[id].params?.[k] ?? NODES[nodes[id].type].params[k].v;
  // A Delay line (graph/delay.js) in plain code: what came into it at every step, as the kernels keep it in a grid.
  // rings: line -> { first, last: the steps it knows, cells: a ring of four numbers per step }.
  const rings = new Map(), lines = [...known].filter((id) => nodes[id].type === 'delayline');
  // The numbers that remember (memory.js): node -> { step, s: its state }.
  const memos = [...known].filter((id) => MEMORY[nodes[id].type]), memory = new Map();
  const cell = (s) => ((s % LINE) + LINE) % LINE;
  function late(id, time) {
    const w = wired.get(id + '.source'), r = rings.get(id);
    if (!r) return w ? value(w.from, time) : [0, 0, 0, 0];
    const n = Math.min(LINE - 1, Math.max(0, Math.round(number(id, 'steps', time))));
    return r.cells[cell(Math.min(r.last, Math.max(r.first, r.last - LINE + 1, Math.round(time / DT) - n)))];
  }
  // Before the curves of a picture: every line takes what comes in now, and what it missed when more than one step
  // was taken since. A line that reads another line comes after it. A step back in time starts it again.
  function remember() {
    if (env.between) return;
    const step = Math.round(env.time / DT), done = new Set();
    const fill = (id) => {
      if (done.has(id)) return;
      done.add(id);
      const w = wired.get(id + '.source'), memo = MEMORY[nodes[id].type];
      if (!memo && w) first(w.from[0], new Set(), fill);
      if (memo) {
        for (const [to, x] of wired) if (to.startsWith(id + '.')) first(x.from[0], new Set(), fill);
        let m = memory.get(id);
        if (!m || step < m.step) memory.set(id, m = { step: step - 1, s: null, first: step, past: [] });
        // (past: its state at every step of the last LINE, so a node behind it that catches up on missed steps reads it as
        // it was at each of them, and a frame of two steps gives what two frames of one give)
        for (let s = Math.max(m.step + 1, step - LINE + 1); s <= step; s++) { m.s = memo.step(valueContext(id, s * DT), m.s); m.past[cell(s)] = m.s; }
        m.step = step;
        return;
      }
      let r = rings.get(id);
      if (!r || step < r.last) rings.set(id, r = { first: step, last: step - 1, cells: [] });
      for (let s = Math.max(Math.min(r.last + 1, step), step - LINE + 1); s <= step; s++) r.cells[cell(s)] = w ? value(w.from, s * DT) : [0, 0, 0, 0];
      r.last = step;
    };
    for (const id of [...lines, ...memos]) fill(id);
  }
  // What remembers and comes before a node goes first.
  function first(at, seen, fill) { if (seen.has(at)) return; seen.add(at); if (nodes[at]?.type === 'delayline' || MEMORY[nodes[at]?.type]) return fill(at); for (const [to, x] of wired) if (to.startsWith(at + '.') && nodes[x.from[0]]) first(x.from[0], seen, fill); }
  // A Value now: four numbers.
  const colour = (id, k, time) => { const w = wired.get(id + '.' + PORT + k); return w ? value(w.from, time).slice(0, 3) : keyed(id, k, time) ?? plain(id, k); };
  function value([id, out], time) {
    const n = nodes[id], memo = MEMORY[n.type];
    if (memo) {
      if (!known.has(id)) return [0, 0, 0, 0];
      const m = memory.get(id), at = Math.round(time / DT), then = m && at < m.step && at >= m.first && at > m.step - LINE ? m.past[cell(at)] : undefined;
      const s = then ?? m?.s ?? memo.step(valueContext(id, time), null), v = memo.out(s, out); return [v, v, v, v];
    }
    return VALUES[n.type](valueContext(id, time), out);
  }
  function valueContext(id, time) {
    return { id, env: { ...env, time: clockOf(id, time) }, num: (k) => number(id, k, time),
      // A slider whose keys count on another number of seconds than the clock (Keys).
      numAt: (k, seconds) => number(id, k, time, () => { const track = tracks.get(`${id}_${k}`); return track ? trackAt(track, seconds, bounds(id, k)) : plain(id, k); }),
      choice: (k) => word(id, k, time), colour: (k) => colour(id, k, time), late: () => late(id, time),
      value: (name) => { const w = wired.get(id + '.' + name); return w ? value(w.from, time) : null; },
      area: (name) => { if (nodes[id].type !== 'hotspot') { const w = wired.get(id + '.' + name); return w ? curves(w.from[0], time).shapes : []; } const a = areaOf(id); return !a ? [] : nodes[a].type === 'rasterize' ? reaching(a, time).shapes : curves(a, time).shapes; } };
  }
  // own: the slider itself, or its keys at this time.
  function number(id, k, time, own = () => keyed(id, k, time) ?? plain(id, k)) {
    const w = wired.get(id + '.' + PORT + k);
    if (!w || !portable(NODES[nodes[id].type].params[k])) return own();
    const x = value(w.from, time)[0], v = w.range ? +w.range[0] + (w.range[1] - w.range[0]) * x : x;
    return w.add ? own() + v : v;
  }

  // The curves a node gives at a time: { v, shapes }, with v another number whenever they changed.
  const cache = new Map(), EMPTY = { v: 0, shapes: [] };
  function context(id, time) {
    const n = nodes[id], def = NODES[n.type], first = def.in?.find((i) => i.type === 'curves')?.name, nums = new Map();
    const still = (name) => (def.in?.find((i) => i.name === name)?.still ? 0 : time), into = (name, at = time) => { const w = wired.get(id + '.' + name); return w ? curves(w.from[0], at) : EMPTY; };
    const c = {
      view: env.view, env: { ...env, time }, key: () => key(), memory: memory.get(id)?.s, file: files.get(id)?.read ?? traced.get(id)?.read, back: [],
      num: (k) => { if (!nums.has(k)) nums.set(k, number(id, k, time)); return nums.get(k); },
      choice: (k) => word(id, k, time),
      colour: (k) => colour(id, k, time),
      in: (name) => into(name, still(name)).shapes,
      points: (name) => (wired.has(id + '.' + name) && asks?.(id, name)) || { v: '', list: [] },
      say: (text) => { c.said = text; },
      vec: (name) => {
        const w = wired.get(id + '.' + name);
        if (!w) return null;
        const v = value(w.from, time);
        return types.out(w.from[0], w.from[1]).type === 'vector' ? v : [v[0], v[0]];
      },
    };
    // Everything the result depends on, as one line of text.
    const key = () => {
      const k = [env.view, files.get(id)?.version || traced.get(id)?.version || 0];
      for (const [name, p] of Object.entries(def.params || {})) if (p.choice) { if (tracks.has(`${id}_${name}`)) k.push(c.choice(name)); } else if (typeof p.v === 'string') { if (p.dom && words.has(`${id}_${name}`)) k.push(JSON.stringify(words.get(`${id}_${name}`))); } else k.push(Array.isArray(p.v) ? c.colour(name) : c.num(name));
      for (const i of def.traces ? [] : def.in || []) k.push(i.type === 'curves' ? into(i.name, still(i.name)).v : i.type === 'points' ? c.points(i.name).v : i.type === 'mesh' || i.type === 'volume' ? '' : c.vec(i.name));
      if (def.clocked?.(c)) k.push(time);
      if (c.memory) k.push(c.memory.v);
      const back = (def.back?.(c) || []).map((s) => into(first, time - s));
      c.back = back.map((b) => b.shapes);
      return k.join('|') + '/' + back.map((b) => b.v).join();
    };
    return { c, key, into, first };
  }
  function curves(id, time) {
    const n = nodes[id], { c, key, into, first } = context(id, time);
    if (n.type === 'null') return into('source');
    if (n.bypass) return first ? into(first) : EMPTY;
    const k = key();
    let mine = cache.get(id);
    if (!mine) cache.set(id, mine = new Map());
    let got = mine.get(k);
    if (!got) {
      if (mine.size >= KEEP) for (const [q, r] of mine) if (r.tick < tick - 1) mine.delete(q);
      got = { v: ++version, shapes: Object.values(NODES[n.type].curves)[0](c), said: c.said };
      mine.set(k, got);
    }
    got.tick = tick;
    if (got.said) notes.set(id, got.said); else notes.delete(id);
    return got;
  }
  const tableAt = (id, foot = false) => (nodes[id].bypass ? { v: '', list: [], gap: 0 } : held.get(id).points(context(id, env.time).c, foot));
  const reaching = (id, time = env.time) => { const w = wired.get(id + '.curves'); return nodes[id].bypass || !w ? EMPTY : curves(w.from[0], time); };

  // ------------------------------------------------------------ to the GPU
  // Live, the canvas is one of the video card: sending it is then a copy on the card, 0.3 ms instead of 12 for a thousand moving
  // shapes at 1080p (tools/vectorcost.mjs). The edges may then differ in the last bit from one video card to another.
  // An offline render draws in software (willReadFrequently), so the same curves become the same pixels on every card.
  let canvas = null, ctx = null, said = '', inked = [0, 0, 0, 0]; // inked: the part of the canvas that may have something on it
  const sent = new Map(); // node -> what the GPU holds of it
  let cost = { paint: 0, send: 0, sheets: 0 }; // of the last update, in ms on the main thread: drawing on the canvas, and sending it
  const longs = new Map(); // node -> how long its paths are
  // Gives the part it drew in. Only that part is cleared and sent: most curves are small, and sending is what they cost.
  // soft: the sigma of a feather of each shape, in CSS pixels (0: sharp).
  function paint(shapes, w, h, soft = 0) {
    canvas ||= document.createElement('canvas');
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; inked = [0, 0, 0, 0]; }
    ctx ||= canvas.getContext('2d', { willReadFrequently: !env.live });
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(...inked);
    ctx.setTransform(w / env.view[0], 0, 0, h / env.view[1], 0, 0);
    draw(ctx, shapes, soft * w / env.view[0]);
    return inked = touched(shapes, w / env.view[0], h / env.view[1], w, h, soft * 3);
  }
  const rows = points.length ? new Float32Array(POINTS_W * POINT_ROWS * 4) : null;
  // A mistake in one node must not stop the picture: say it once and keep what was there.
  const stills = new Map(), full = new Set();
  const problems = new Map(); // node -> what is wrong with it now
  const safely = (id, f) => { try { const r = f(); if (!files.has(id)) problems.delete(id); return r; } catch (e) { problems.set(id, e.message); if (said !== e.message) { said = e.message; console.warn(`bbops live: curves: ${e.message}`); } return null; } };

  // A Table from an address (far.js). Its rows glide from what was there; when no answer comes, that stays.
  function far(id, src, then) {
    const f = files.get(id), t = held.get(id);
    f.src = src = src.trim(); f.then = then; f.asked = Date.now();
    if (!src) { t.set(t.typed); f.busy = null; problems.delete(id); then(); return null; }
    // (turn: only the answer to the last ask counts, also when an older one for the same address comes after it)
    const turn = f.turn = (f.turn || 0) + 1;
    const mine = f.busy = readRows(src, f.part).then((text) => { if (f.turn !== turn) return; t.set(text, true); problems.delete(id); then(); })
      .catch((e) => { if (f.turn !== turn) return; const m = `the rows at "${src.slice(0, 80)}" could not be read: ${e.message}`; if (problems.get(id) !== m) console.warn(`bbops live: ${m}`); problems.set(id, m); then(); })
      .finally(() => { if (f.busy === mine) f.busy = null; });
    return mine;
  }
  return {
    values,
    get cost() { return cost; }, // (tools/vectorcost.mjs)
    get problems() { return [...problems, ...notes]; },
    // Who tells what is known of the points wired into a node: (id, input) => { v, list, size } (a Grid Route asks).
    known(f) { asks = f; },
    // What a Trace has seen: { w, h, value, k } (k: CSS pixels for each of its pixels), from core/traces.js.
    seen(id, read) { const t = traced.get(id); if (t) { t.read = read; t.version++; } },
    traces: () => [...traced.keys()],
    has: (key) => key in values,
    // The keys of a slider (tracks.js), or null.
    follow(key, track) { if (!(key in values) && !picks.has(key)) return; if (track) tracks.set(key, track); else tracks.delete(key); },
    delay(f) { if (f) behind = f; },
    picks: (key) => picks.has(key), // a choice that can have keys
    get keyed() { return tracks.size > 0; },
    // The GPU holds nothing of it any more (the grids were made again): send everything once more.
    // all: what its Delay lines remember goes as well.
    forget(all = true) { sent.clear(); if (all) { rings.clear(); memory.clear(); for (const t of held.values()) t.rewind(); } },
    // A Table: its points now (foot: those on its axis), its rows while it runs, and how many there are.
    table: (id, foot) => (env ? safely(id, () => tableAt(id, foot)) : null) || { v: '', list: [], gap: 0 },
    // A text that changes while it runs (a param with "dom" of a curves node, such as the path of a Draw).
    isWord: (key) => { const at = key.lastIndexOf('_'), id = key.slice(0, at), n = nodes[id], p = n && NODES[n.type]?.params?.[key.slice(at + 1)]; return !!(known.has(id) && p?.dom && typeof p.v === 'string'); },
    setWord(key, text) { words.set(key, String(text)); },
    isTable: (key) => named.has(key),
    setTable(key, text) { for (const t of named.get(key)) t.set(text); },
    counts: () => [...[...held.keys()].map((id) => [id + '_n', env ? Math.max(0, tableAt(id).list.length) : -1]),
      ...memos.filter((id) => nodes[id].type === 'curvehit' && memory.get(id)?.s).flatMap((id) => ['hover', 'which', 'chosen', 'click', 'down'].map((o) => [`${id}_is_${o}`, MEMORY.curvehit.out(memory.get(id).s, o)]))],
    // How long the paths are that a node sets things along, as the GPU has them.
    lengths: (id) => longs.get(id) || [],
    isFile: (key) => (key.endsWith('_src') && files.has(key.slice(0, -4)) && !held.has(key.slice(0, -4))) || (key.endsWith('_address') && held.has(key.slice(0, -8))),
    // now: { time, view, pointer, marks, levels, scrollVel }; w, h: the size of the picture in pixels.
    // inView: with a Scenes, what is in view; the others keep what they had.
    update(now, backend, w, h, inView = null) {
      env = now; tick++; cost = { paint: 0, send: 0, sheets: 0 };
      if (env.live) for (const [id, f] of files) if (f.src && f.asked && !f.busy && held.has(id) && values[id + '_every'] > 0 && Date.now() - f.asked >= Math.max(2, values[id + '_every']) * 1000) far(id, f.src, f.then);
      if (lines.length || memos.length) remember();
      const on = (id) => !inView || inView.has('c:' + id);
      for (const id of sheets.filter(on)) safely(id, () => {
        const r = reaching(id), soft = nodes[id].params?.edge === 'feather each' ? Math.max(context(id, env.time).c.num('feather'), 0) * 0.5 : 0; // (sigma: half the feather, as in a Blur)
        const k = `${r.v} ${w} ${h} ${env.view} ${soft}`;
        const was = sent.get(id);
        if (was?.k === k) return;
        const t0 = performance.now(), box = paint(r.shapes, w, h, soft), size = `${w} ${h}`, t1 = performance.now();
        backend.uploadSheet('sheet_' + id, canvas, w, h, was?.size === size ? around(was.box, box) : null);
        cost.paint += t1 - t0; cost.send += performance.now() - t1; cost.sheets++;
        sent.set(id, { k, box, size });
      });
      for (const id of points.filter(on)) safely(id, () => {
        if (held.has(id)) {
          const { v, list } = tableAt(id), k = `${v} ${backend.allocW} ${backend.allocH}`;
          if (sent.get(id) === k) return;
          const r = fillTable(rows, list, POINTS_W, TEXELS);
          if (r.n) backend.writeRows('g_' + id, r.rows, rows.subarray(0, r.rows * POINTS_W * 4));
          sent.set(id, k);
          return;
        }
        const { c, key } = context(id, env.time), k = `${key()} ${nodes[id].bypass} ${backend.allocW} ${backend.allocH}`; // (a grid that was made again is empty)
        if (sent.get(id) === k) return;
        const n = fillPoints(rows, reaching(id).shapes, c);
        backend.writeRows('g_' + id, n, rows.subarray(0, n * POINTS_W * 4));
        sent.set(id, k);
      });
      for (const [id, from] of ways) if (on(id)) safely(id, () => {
        const r = curves(from, env.time), k = `${r.v} ${backend.allocW} ${backend.allocH}`;
        if (sent.get(id) === k && !full.has(id)) return;
        const t = wayTable(r.shapes);
        backend.writeRows('way_' + id, t.rows, t.data);
        longs.set(id, Array.from({ length: t.paths }, (_, i) => t.data[(2 + 2 * i) * 4]));
        sent.set(id, k);
        full.delete(id);
        if (t.left) full.add(id);
        if (t.left) throw new Error(`the curves have too many corners: there is no room for the last ${t.left}`);
      });
    },
    // The small picture of a node that gives curves, drawn into its tile.
    tile(into, id, x, y, w, h) {
      if (!env || !known.has(id)) return;
      const shapes = safely(id, () => curves(id, env.time).shapes) || [];
      into.save();
      into.beginPath(); into.rect(x, y, w, h); into.clip();
      into.translate(x, y); into.scale(w / env.view[0], h / env.view[1]);
      draw(into, NODES[nodes[id]?.type]?.peek ? peek(shapes, 1.2 * env.view[0] / Math.max(w, 1)) : shapes);
      into.restore();
    },
    // Read the file of an SVG In; then() is called when it is there.
    load(id, src, then = () => {}) {
      id = id.replace(/_(src|address)$/, '');
      const f = files.get(id);
      if (held.has(id)) return far(id, src, then);
      f.src = src; f.read = null; f.version++; problems.delete(id);
      const turn = f.turn = (f.turn || 0) + 1; // (only the answer to the last ask counts)
      f.busy = !src ? null : READ[nodes[id].type][1](src).then((r) => {
        if (f.turn === turn) { f.read = r; f.version++; then(); }
      }).catch((e) => { if (f.turn !== turn) return; problems.set(id, `the ${READ[nodes[id].type][0]} file "${src.slice(0, 80)}" could not be read: ${e.message}`); console.warn(`bbops live: could not read the ${READ[nodes[id].type][0]} file "${src.slice(0, 80)}" (${e.message})`); });
      return f.busy;
    },
    // A number a Text says, as it is in the picture that was made last; null when it is none of these.
    tell(id, name) {
      const t = env && tells.find((x) => x.id === id && x.name === name), x = t && safely(id, () => value(t.from, env.time)[0]);
      return !t || x === null ? null : t.range ? +t.range[0] + (t.range[1] - t.range[0]) * x : x;
    },
    // A cooked mesh node now: { key (everything its result depends on but the meshes that come in), params (every number,
    // choice and colour), curves (the shapes of each curves input) }, or null when it went wrong.
    cook(id) {
      return env && safely(id, () => {
        const { c, key } = context(id, env.time), def = NODES[nodes[id].type], params = {}, curves = {}, k = key();
        for (const [name, p] of Object.entries(def.params || {})) params[name] = p.choice || typeof p.v === 'string' ? c.choice(name) : Array.isArray(p.v) ? c.colour(name) : c.num(name);
        for (const i of def.in || []) if (i.type === 'curves') curves[i.name] = c.in(i.name);
        return { key: k, params, curves };
      });
    },
    // The walls of a Point Walk: { v, shapes } of a node as it is at second 0, null when it went wrong.
    still: (id) => (env ? safely(id, () => curves(id, 0)) : null),
    // The points of a Curves to Points as they are at second 0, for a Point Sort: { v, list }.
    stillPoints(id) {
      return env && safely(id, () => {
        const { c, key, into } = context(id, 0), v = key();
        if (stills.get(id)?.v === v) return stills.get(id);
        const n = Math.min(Math.max(1, Math.round(c.num('count'))), POINTS_MAX), data = new Float32Array(POINTS_W * POINT_ROWS * 4), list = [];
        fillPoints(data, nodes[id].bypass ? [] : into('curves').shapes, c);
        for (let i = 0; i < n; i++) { const o = ((i % POINTS_W) + Math.floor(i / POINTS_W) * TEXELS * POINTS_W) * 4, p = o + POINTS_W * 8; list.push({ x: data[o], y: data[o + 1], along: data[p], path: data[p + 1] }); }
        const got = { v, list };
        stills.set(id, got);
        return got;
      });
    },
    // The shapes a Rasterize draws in the picture that was made last.
    shapes: (id) => (env && known.has(id) ? reaching(id).shapes : []),
    files: () => [...files].filter(([id, f]) => f.src || !held.has(id)).map(([id, f]) => [id, f.src]),
    loaded: () => Promise.all([...files.values()].map((f) => f.busy)),
    // Everything that goes to the GPU, for the determinism check: the curves themselves and the drawn pixels.
    digest(h, w, hh) {
      if (!env) return h;
      for (const id of [...sheets, ...points]) if (!held.has(id)) h = digest(reaching(id).shapes, h);
      for (const [, from] of ways) h = digest(curves(from, env.time).shapes, h);
      for (const id of sheets) {
        paint(reaching(id).shapes, w, hh);
        const px = new Uint32Array(ctx.getImageData(0, 0, w, hh).data.buffer);
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619);
      }
      return h >>> 0;
    },
  };
}
