// bbops live — the type of every wire.
//
// A wire carries one type:
//
//   mono     one number at every place          (a mask, a distance, an id)
//   vector   two numbers at every place         (a flow, a direction, a uv)
//   color    colour times coverage, and the coverage (always four channels)
//   value    one number for the whole canvas    (time, a level of the sound)
//   points   points: 16 numbers each, by row     (only fits an input that asks for points, or takes them besides)
//   curves   lines and bends, in plain code      (only fits an input that asks for curves; see ../curves)
//   camera, light, surface   no numbers at a place: they say what a reader works with, and are gone
//            before the kernels are written (camerarig.js, lightrig.js, surfacerig.js)
//   cells    what a pattern knows of its cells (only fits an input that asks for cells); gone before the kernels too (cells.js)
//   volume   something at every place in space   (only fits an input that asks for a volume; see volume.js)
//   mesh     triangles by number              (only fits an input that asks for a mesh; see mesh.js)
//   audio    the sound of an Audio In             (only fits an input that asks for audio, a Band: see audio.js)
//
// On top of that an output can carry a label that says what the numbers mean
// (mask, distance, flow, direction, uv, depth, normal, thickness). A label that does not fit is allowed.
//
// Types are known when the graph is built and cost nothing while it runs. In
// a kernel every field still is a vec4f: a mono is the same number four times
// (so it is white with that coverage, and a mask times a colour just works),
// a vector lives in x and y.
//
// Between mono, vector and color everything fits, always with the same
// conversion:
//
//   color  -> mono     brightness            vector -> mono     x
//   mono   -> vector   (x, x)                mono   -> color    white with that coverage
//   vector -> color    (x, y, 0), opaque     color  -> vector   (red, green)
//
// This file is shared by the compiler and by the studio, so the editor draws
// exactly the types the kernels are built with. It only reads plain data: the
// library as describe() in nodes.js gives it.
//
//   in    [{ name, type }]            type: 'mono' | 'vector' | 'color', or
//                                     'any' for an input that takes what comes
//                                     takes: 'points' on one that takes those besides: the node
//                                     then works on every point and gives points (perpoint.js)
//   outs  { name: { type, label } }   type: one of the names above, or
//                                     { from: 'input' }       what is wired into that input
//                                     { widest: ['a', 'b'] }  the widest of those inputs
//                                     { param: 'name' }       the value of that choice
//                                     { block: true }         what the Block End of this
//                                                             Block Begin holds (node.block)

import { anyMerged, mergeFronts } from './fronts.js';

// A number parameter can be driven by a wire: a slider that became a port. Such
// a wire goes to an input named "p:" + the name of the parameter, and gives
// one number (of a field: the number at the middle of the canvas). The node
// lists the parameters it shows as a port in node.ports, for the editor.
export const PORT = 'p:';
// Does an input take this type besides its own? ("takes": one type, or a list of them.)
export const takesIt = (takes, t) => (Array.isArray(takes) ? takes.includes(t) : !!takes && takes === t);
// "onType": a parameter of an engine that a node stands for (fronts.js), there only while the first input of the node carries
// that type; "offType": not there while it does. A list of types, or { type: { choice: [values] } } for "and while it is set so".
export function seenFor(p, type, val) {
  const hit = (spec) => !!spec && (Array.isArray(spec) ? spec.includes(type) : Object.hasOwn(spec, type) && Object.entries(spec[type]).every(([k, vs]) => vs.includes(String(val(k)))));
  return (!p.onType || hit(p.onType)) && !hit(p.offType);
}
export const portable = (p) => !!p && typeof p.v === 'number' && !p.choice && !p.code && (!p.dom || p.says) && !p.text && !p.out && !p.hidden && !p.file && p.wire !== false && (!p.when || p.port === true) && p.port !== false;

// The Output of a graph that is shown and rendered: the one graph.output names, else the first.
export function sinkOf(graph, library) {
  const nodes = graph?.nodes || {}, is = (id) => !!library[nodes[id]?.type]?.sink;
  return graph?.output && is(graph.output) ? graph.output : Object.keys(nodes).find(is);
}
// The parameter a port name stands for, when the node has it and it can be driven.
export const paramOf = (d, name) => {
  const k = typeof name === 'string' && name.startsWith(PORT) ? name.slice(PORT.length) : null;
  return k && portable(d?.params?.[k]) ? k : null;
};

const RANK = { value: 0, mono: 1, vector: 2, color: 3 };
const field = (t) => (t === 'value' ? 'mono' : t); // a value into a field is that number everywhere

// Port names of older graphs.
export const ALIASES = { in: 'source', colour: 'source' };

// The format a graph is saved in. 2: the Output only shows what comes in; what
// it did before ("light" with a gain) is a Light node in front of it.
export const FORMAT = 2;

// Does this graph need migrate() before it is read?
// A Ramp had eight stops at most, and the alpha of the last one was called alpha7.
const oldRamp = (n) => n?.type === 'rampgen' && n.params?.alpha7 !== undefined && n.params.alphaHigh === undefined && +(n.params.stops ?? 2) <= 8;

// The choice of a Distance between steady and fast was called "solver". Also in the subnets.
const oldDistance = (n) => n?.type === 'distance' && n.params?.solver !== undefined;
// A Noise had a choice "animation" (off, on, loop), and its seed, its drift and "evolve" only counted with it on.
// Now they count as soon as they hold a value, and "loop" is a choice of its own.
const oldNoise = (n) => n?.type === 'noise' && (n.version || 1) < 2;
const NOISE_MOVES = ['seed', 'driftX', 'driftY', 'evolve'];
function migrateNoise(g, id) {
  const n = g.nodes[id], words = (n.keys?.animation || []).map((q) => String(q.v)), was = String(n.params?.animation ?? 'off');
  const all = words.length && !n.mute?.animation ? words : [was];
  n.version = 2;
  if (all.every((v) => v === 'off')) { // none of them did anything: the picture stays as it is
    for (const k of NOISE_MOVES) {
      for (const list of [n.params, n.keys, n.after, n.drives, n.mute, n.was, ...(n.states || []).map((s) => s.params)]) if (list) delete list[k];
      if (g.wires) g.wires = g.wires.filter((w) => !(w.to[0] === id && w.to[1] === PORT + k));
    }
  } else (n.params ||= {}).seed ??= 0; // holds a value: the kernel with the motion in it
  if (n.params && 'animation' in n.params) delete n.params.animation;
  if (was === 'loop') (n.params ||= {}).loop = 'on';
  if (all.includes('loop')) (n.params ||= {}).turns = 'pattern'; // its loop left a drift and the warp going on
  for (const list of [n.keys, n.after, n.mute]) if (list && 'animation' in list) { list.loop = list.animation; delete list.animation; }
  if (n.keys?.loop) n.keys.loop = n.keys.loop.map((q) => ({ ...q, v: String(q.v) === 'loop' ? 'on' : 'off' }));
}
// A Map counted x and y from the middle, both in % of the height; now x counts from the left in % of the width and y
// from the top, as everywhere. What only stood still and not to the side is the same with 50 more. For the rest the shape
// of the canvas would matter, and the picture has to stay at every size: such a Map goes on counting as it did ("counts").
const oldMap = (n) => n?.type === 'map' && (n.version || 1) < 2;
function migrateMaps(g, refs = []) {
  for (const [id, n] of Object.entries(g?.nodes || {})) {
    if (n?.graph) migrateMaps(n.graph, n.refs);
    if (!oldMap(n)) continue;
    const p = (n.params ||= {}), has = (k) => [n.keys, n.drives, n.ranges, n.was, ...(n.states || []).map((s) => s.params)].some((l) => l && k in l) ||
      (g.wires || []).some((w) => w.to[0] === id && w.to[1] === PORT + k) || [...refs, ...Object.values(g.nodes).flatMap((q) => (q.type === 'subin' && q.refs) || [])].some((r) => r.node === id && r.param === k);
    n.version = 2;
    if (!+p.x && !has('x') && !has('y')) { delete p.x; if (+p.y) p.y = +p.y + 50; else delete p.y; } else { p.x ??= 0; p.y ??= 0; p.counts = 'middle'; }
  }
}
// A Shape and a Box drew every edge 1 CSS pixel wide, 2 or 3 pixels of a sharp screen; now one pixel of the screen. One
// made before keeps its edge ("edges: soft"), so its picture stays as it was.
const oldEdges = (n) => (n?.type === 'shape' || n?.type === 'box' || n?.type === 'text') && (n.version || 1) < 2;
// A Render Points and a Render Lines drew on "fine" unless told otherwise; now on "picture". One made before keeps "fine".
const oldGrid = (n) => (n?.type === 'renderpoints' || n?.type === 'renderlines') && (n.version || 1) < 2;
// A closed Point Smooth went round over every row, also the rows that wait behind the last point; now over the rows in
// use. One made before keeps every row ("rows: all").
// A Points Begin on "rate" with points of its own was born on a row without a size after 32 rows (version 1).
const oldBegin = (n) => n?.type === 'pointsbegin' && (n.version || 1) < 2 && n.params?.birth === 'rate' && n.params?.number !== 'as source';
const oldSmooth = (n) => n?.type === 'pointsmooth' && (n.version || 1) < 2 && n.params?.ends === 'closed';
// The choice a subnet shows of a Noise inside it goes by its new name as well.
function migrateNoises(g) {
  for (const [id, n] of Object.entries(g?.nodes || {})) {
    if (oldNoise(n)) migrateNoise(g, id);
    if (!n?.graph) continue;
    for (const r of n.refs || []) if (r.param === 'animation' && n.graph.nodes?.[r.node]?.type === 'noise') { r.param = 'loop'; if (r.name === 'animation' && !n.refs.some((x) => x.name === 'loop')) r.name = 'loop'; }
    migrateNoises(n.graph);
  }
}
// A Point Walk is a Letter Walk now (recipes.js), where that has the same sliders outside and gives the same picture to the
// letter. The others stay the node they were: it still runs. (So does one by "amount": a page may move that slider by its name.)
const WALK_SAME = ['speed', 'order', 'apart', 'patience', 'cell', 'letters', 'by', 'amount', 'start', 'then', 'rest'], WALK_NUMBERS = ['speed', 'apart', 'patience', 'cell', 'amount', 'start', 'rest'];
const WALK_REST = { hop: 0, first: 'across', match: 'order', seed: 1, shape: 'letter', snap: 0.5, name: 'walk' };
function oldWalk(g, id) {
  const n = g.nodes[id], p = n?.params || {};
  if (n?.type !== 'pointwalk' || n.states || (p.letters ?? 'keep') !== 'keep' || p.by === 'amount' || !['forward', 'backward'].includes(p.order ?? 'forward')) return false;
  if (Object.entries(p).some(([k, v]) => !WALK_SAME.includes(k) && v !== WALK_REST[k])) return false;
  if ([n.keys, n.drives].some((l) => Object.keys(l || {}).some((k) => !WALK_NUMBERS.includes(k)))) return false;
  const into = (g.wires || []).filter((w) => w.to[0] === id);
  return into.every((w) => !w.to[1].startsWith(PORT) || WALK_NUMBERS.includes(w.to[1].slice(PORT.length))) &&
    ['points', 'target'].every((k) => { const w = into.find((q) => q.to[1] === k); return w && g.nodes[w.from[0]]?.type === 'text'; });
}
const anyWalk = (g) => Object.entries(g?.nodes || {}).some(([id, n]) => oldWalk(g, id) || (n?.graph && anyWalk(n.graph)));
function migrateWalks(g) {
  for (const [id, n] of Object.entries(g?.nodes || {})) { if (oldWalk(g, id)) { n.type = 'letterwalk'; for (const k of Object.keys(WALK_REST)) delete n.params?.[k]; } if (n?.graph) migrateWalks(n.graph); }
}
// (the merged nodes: fronts.js)
const anyNode = (graph, test) => Object.values(graph?.nodes || {}).some((n) => test(n) || (n?.graph && anyNode(n.graph, test)));
const everyNode = (graph, go) => { for (const n of Object.values(graph?.nodes || {})) { go(n); if (n?.graph) everyNode(n.graph, go); } };

export function outdated(graph, library) {
  return (graph?.format || 1) < FORMAT || anyNode(graph, oldDistance) || anyNode(graph, oldNoise) || anyNode(graph, oldMap) || anyNode(graph, oldEdges) || anyNode(graph, oldGrid) || anyNode(graph, oldBegin) || (!!library.letterwalk && anyWalk(graph)) || anyMerged(graph, library) || Object.values(graph?.nodes || {}).some(oldRamp) ||
    (graph?.wires || []).some((w) => { const n = graph.nodes?.[w.to[0]], d = library[n?.type]; return !d?.in.some((i) => i.name === w.to[1]) && !paramOf(d, w.to[1]) && !(n?.states && w.to[1] === PORT + 'state'); });
}

// Bring an older graph to the port names and the nodes of today, so it shows
// the same picture. Changes the graph it is given; says whether anything changed.
export function migrate(graph, library) {
  let any = false;
  if (!graph) return any;
  graph.nodes ||= {}; graph.wires ||= [];
  for (const n of Object.values(graph.nodes)) if (oldRamp(n)) { n.params.alphaHigh = n.params.alpha7; delete n.params.alpha7; any = true; }
  everyNode(graph, (n) => { if (oldDistance(n)) { n.params.method ??= n.params.solver; delete n.params.solver; any = true; } });
  if (anyNode(graph, oldNoise)) { migrateNoises(graph); any = true; }
  if (anyNode(graph, oldMap)) { migrateMaps(graph); any = true; }
  everyNode(graph, (n) => { if (oldEdges(n)) { n.version = 2; (n.params ||= {}).edges = 'soft'; any = true; } });
  everyNode(graph, (n) => { if (oldGrid(n)) { n.version = 2; (n.params ||= {}).grid ??= 'fine'; any = true; } });
  everyNode(graph, (n) => { if (oldBegin(n)) { n.version = 2; n.params.pick = 'any'; any = true; } });
  everyNode(graph, (n) => { if (oldSmooth(n)) { n.version = 2; n.params.rows = 'all'; any = true; } });
  if (library.letterwalk && anyWalk(graph)) { migrateWalks(graph); any = true; }
  if (anyMerged(graph, library)) { mergeFronts(graph, library); any = true; }
  for (const w of graph?.wires || []) {
    const d = library[graph.nodes?.[w.to[0]]?.type], now = ALIASES[w.to[1]];
    if (!d || !now || d.in.some((i) => i.name === w.to[1]) || !d.in.some((i) => i.name === now)) continue;
    w.to[1] = now; any = true;
  }
  if ((graph.format || 1) < 2) {
    for (const [id, n] of Object.entries(graph.nodes)) {
      if (!library[n.type]?.sink) continue;
      const mode = n.params?.mode || 'light', gain = +(n.params?.gain ?? 1);
      if (n.params) { delete n.params.mode; delete n.params.gain; }
      // "image" with a gain of 1 is what the Output does today.
      const type = mode === 'image' ? (gain !== 1 ? 'math' : null) : 'light';
      const wire = graph.wires.find((w) => w.to[0] === id && w.to[1] === 'source');
      if (!wire || !type || !library[type]) continue;
      let i = 1; while (graph.nodes['n' + i]) i++;
      graph.nodes['n' + i] = { type, x: n.x, y: n.y, params: type === 'light' ? { gain } : { op: 'multiply', value: gain } };
      n.x += graph.ui ? 240 : 200;
      wire.to = ['n' + i, type === 'light' ? 'source' : 'a'];
      graph.wires.push({ from: ['n' + i, 'out'], to: [id, 'source'] });
    }
    graph.format = FORMAT; any = true;
  }
  return any;
}

// Is a conversion needed to bring this type into an input of that type, and
// one the editor should show? Mono into color is none: it already is white
// with that coverage.
export function converts(from, to) {
  if (!from || !to || to === 'any') return false;
  const a = field(from), b = field(to);
  return a !== b && !(a === 'mono' && b === 'color');
}

export function inferTypes(graph, library) {
  const nodes = graph?.nodes || {};
  const wired = new Map();
  for (const w of graph?.wires || []) wired.set(w.to[0] + '.' + w.to[1], w.from);
  const memo = new Map();
  let cut = false; // a loop was met while working out a type

  function out(id, port, path = new Set()) {
    const key = id + '.' + port;
    if (memo.has(key)) return memo.get(key);
    if (path.has(key)) { cut = true; return null; }
    const n = nodes[id], d = n && library[n.type];
    if (!d) return null;
    path.add(key);
    const before = cut; cut = false;
    const of = (input) => { const f = wired.get(id + '.' + input); return f ? out(f[0], f[1], path) : null; };
    let res;
    // (a bridge from curves to something else has nothing to pass on: it gives its own kind, empty)
    const bridge = d.in[0]?.type === 'curves' && d.outs?.[port]?.type !== 'curves';
    // An Adjust node with Points wired in gives Points. (Asking that may not count as a loop for what follows.)
    const pts = takesIt(d.in[0]?.takes, 'points') && of(d.in[0].name)?.type === 'points';
    // … and with a volume wired in it gives a volume (pervolume.js): the ones that take both.
    const vol = !pts && Array.isArray(d.in[0]?.takes) && takesIt(d.in[0].takes, 'volume') && of(d.in[0].name)?.type === 'volume';
    // A node that stands for others gives what their engine gives (fronts.js): a Stagger on cells is a mono ("outBy").
    const by = d.outBy && d.in[0] && !n.bypass ? d.outBy[of(d.in[0].name)?.type]?.[port] : null;
    cut = false;
    if (by) res = { type: by };
    else if (pts) res = { type: 'points' };
    else if (vol) res = n.bypass ? of(d.in[0].name) : { type: 'volume' };
    else if (n.bypass && !d.sink && !bridge && d.in[0]?.aside) res = { type: d.outs?.[port]?.type || 'mono' };
    else if (n.bypass && !d.sink && !bridge) res = d.in[0] ? of(d.in[0].name) || { type: 'mono' } : { type: 'mono' };
    else {
      const spec = d.outs?.[port] || { type: n.type === 'conductor' ? 'value' : 'mono' }, t = spec.type;
      if (typeof t === 'string') res = { type: t, label: spec.label };
      else if (t.param) { const v = n.params?.[t.param] ?? d.params[t.param].v; res = t.else && !(v in RANK) ? of(t.else) || { type: 'mono' } : { type: v, label: spec.label }; } // (else: a choice that is no type gives what comes in: a Convert on "shuffle")
      else if (t.block) {
        // A Block Begin gives what its Block End holds; alone, what comes in.
        const e = nodes[n.block], s = e && library[e.type]?.end && !e.bypass ? out(n.block, 'out', path) : d.in[0] ? of(d.in[0].name) : null;
        res = { type: s?.type || 'color', label: spec.label };
      }
      else if (t.pair) res = { type: (n.version || 1) > 1 && of(t.pair)?.type === 'vector' ? 'vector' : 'value', label: spec.label }; // (a Follow: of a Vector both numbers)
      else if (t.from) { const s = of(t.from); res = { type: s?.type || t.or || 'mono', label: spec.label ?? s?.label }; }
      else {
        let best = null;
        for (const i of t.widest) { const s = of(i); if (s && (!best || RANK[s.type] > RANK[best.type])) best = s; }
        // Numbers in, a number out (Math of two Values is a Value); any field in makes a field.
        res = { type: best?.type === 'value' ? 'value' : field(best?.type || 'mono'), label: spec.label };
      }
    }
    path.delete(key);
    if (!cut) memo.set(key, res); // a type found around a loop depends on where the walk began
    cut = cut || before;
    return res;
  }

  return {
    // { type, label } of an output; a mono when nothing is known.
    out: (id, port) => { cut = false; return out(id, port) || { type: 'mono' }; },
    // What is wired into an input: { type, label }, or null.
    into(id, input) { const f = wired.get(id + '.' + input); if (!f) return null; cut = false; return out(f[0], f[1]) || { type: 'mono' }; },
    // The type an input asks for ('any' when it takes what comes), and its label.
    wants(id, input) { if (paramOf(library[nodes[id]?.type], input) || (nodes[id]?.states && input === PORT + 'state')) return { type: 'value' }; const i = library[nodes[id]?.type]?.in.find((x) => x.name === input); return { type: i?.type || 'any', label: i?.label, takes: i?.takes }; },
    // Everything about one wire.
    wire(w) {
      cut = false;
      const from = out(w.from[0], w.from[1]) || { type: 'mono' }, to = this.wants(w.to[0], w.to[1]);
      return { from, to, converts: !takesIt(to.takes, from.type) && converts(from.type, to.type), label: !!(to.label && from.label && to.label !== from.label) };
    },
  };
}
