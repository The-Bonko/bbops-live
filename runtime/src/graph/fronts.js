// bbops live — one node in the library for nodes that did nearly the same.
//
// The library shows one node (a Point Pattern); which kernel it runs hangs on a choice of it ("pattern: sphere") or on
// what is wired in. Those kernels stay nodes of their own, hidden from the library: the engines. Just before the kernels
// are written resolveFronts() puts the engine in the place of the node, under the same id, so nothing is worked out
// twice and an older graph that named the engine gives the same kernels to the letter. mergeFronts() is for those older
// graphs: it turns the engine into the node of the library (called by migrate() in types.js).

import { inferTypes } from './types.js';

const PORT = 'p:';
const SPACE = { sphere: 'sphere', 'grid 3d': 'grid', helix: 'helix', 'random 3d': 'random', ball: 'ball', cylinder: 'cylinder' };
export const IN_SPACE = Object.keys(SPACE);
const word = (n, k, library) => String(n.params?.[k] ?? library[n.type]?.params[k]?.v);

// type: (node, library, ask) -> { type, params, ins, outs } of the engine, or null when the node runs itself.
// params: what the engine gets on top; ins, outs: { name here: name there }. ask.into(input): the type of what is wired
// in; ask.reads(out): does anything read that output?
export const FRONTS = {
  pattern: (n, lib) => { const p = word(n, 'pattern', lib); return SPACE[p] ? { type: 'pattern3d', params: { pattern: SPACE[p] } } : null; },
  pointnoise: (n, lib) => (word(n, 'type', lib) === 'random' && word(n, 'write', lib) === 'place' ? { type: 'pointjitter', params: { mode: 'random' } } : null),
  pointstovolume: (n, lib) => (word(n, 'as', lib) === 'density' ? { type: 'pointstodensity' } : null),
  pagerole: (n, lib) => { const r = word(n, 'role', lib); return r === 'trigger' ? { type: r, outs: { out: 'area' } } : { type: r }; },
  button: (n, lib) => (word(n, 'mode', lib) === 'plain' ? { type: 'hotspot', ins: { area: 'source' } } : null),
  cache: (n, lib, ask) => (ask?.into('source') === 'volume' ? { type: 'volumecache', ins: { source: 'volume' } } : null),
  // A block that keeps a volume (volumeblock.js): its End says so, and its Begin goes along.
  blockend: (n, lib) => (word(n, 'type', lib) === 'volume' ? { type: 'volblockend' } : null),
  blockbegin: (n, lib, ask) => { const e = ask?.node(n.block); return (e?.type === 'blockend' && word(e, 'type', lib) === 'volume') || (!e && ask?.into('init') === 'volume') ? { type: 'volblockbegin' } : null; },
  // A Transform with Points in it moves every point (pointtransform.js); with a volume it is the engine of onVolume.
  transform: (n, lib, ask) => (ask?.into('source') === 'points' ? { type: 'pointtransform' } : null),
  // A Links that finds its nearest points again in every step (links.js).
  links: (n, lib) => (word(n, 'join', lib) === 'nearest' && word(n, 'live', lib) === 'on' ? { type: 'linkslive' } : null),
  pointer: (n, lib, ask) => (ask && ['glow', 'motion'].some(ask.reads) && !['pos', 'x', 'y', 'down', 'click', 'release', 'speed', 'inside'].some(ask.reads) ? { type: 'cursor' } : null),
};
// The round of 25 December (plan/tight-nodes-25-dec-2026.md): one node where two did nearly the same. These go first
// (compile.js, right after the subnets open), so every later step sees the engine an older graph had in its place.
export const EARLY = {
  // A Time Filter on a plain number is a Follow, as long as it follows ("follow" or "spring") and that choice does not move.
  timefilter: (n, lib, ask) => { const as = word(n, 'as', lib); return ask?.into('source') === 'value' && ['follow', 'spring'].includes(as) && still(n, 'as') ? { type: 'follow', params: { mode: as === 'spring' ? 'spring' : 'smooth' } } : null; },
  switch: (n, lib, ask) => (['a', 'b', 'c', 'd'].some((k) => ask?.into(k) === 'points') ? { type: 'pointswitch' } : null),
  convert: (n, lib) => (word(n, 'to', lib) === 'shuffle' ? { type: 'shuffle' } : null),
  stagger: (n, lib, ask) => (ask?.into('points') === 'cells' ? { type: 'cellstagger', ins: { points: 'cells' }, params: cellWords(n, lib) } : null),
  holdtogether: (n, lib) => (word(n, 'as', lib) === 'shape' ? { type: 'holdshape' } : null),
  function: (n, lib) => (['above', 'below'].includes(word(n, 'mode', lib)) ? { type: 'compare' } : null),
  // (with "ends: auto" it finds black and white in the picture itself: autolevels.js; points keep the Levels)
  remap: (n, lib, ask) => (word(n, 'as', lib) === 'levels' ? { type: word(n, 'ends', lib) === 'auto' && ask?.into('source') !== 'points' ? 'autolevels' : 'levels' } : null),
  blend: (n, lib) => (word(n, 'mode', lib) === 'mix' ? { type: 'mix', ins: { mask: 'by' } } : null),
  lfo: (n, lib, ask) => (word(n, 'shape', lib) === 'wander' && ask?.into('time') !== 'points' ? { type: 'wander' } : null),
  // A Transform with curves in it moves the curves (Curve Transform).
  transform: (n, lib, ask) => (ask?.into('source') === 'curves' ? { type: 'curvetransform', ins: { source: 'curves' } } : null),
};
// A choice that no key, drive or state moves.
const still = (n, k) => !n.keys?.[k]?.length && !n.drives?.[k] && !n.states?.some((s) => s.params?.[k] !== undefined);
// What a Stagger on cells cannot do goes to what a Cell Stagger does by itself.
function cellWords(n, lib) {
  const c = lib.cellstagger.params, out = {};
  for (const k of ['order', 'then', 'gives']) if (!c[k].choice.includes(word(n, k, lib))) out[k] = c[k].v;
  return out;
}

// An Adjust node with a volume in its first input works on a row of that volume (pervolume.js): the engine is the
// same node under "vol" + its name.
export const ON_VOLUME = 'vol';
const onVolume = (n, library, ask) => { const d = library[n.type], first = d?.in?.[0]; return library[ON_VOLUME + n.type] && Array.isArray(first?.takes) && ask.into(first.name) === 'volume' ? { type: ON_VOLUME + n.type } : null; };

// The same graph with the engines in it.
export function resolveFronts(graph, library, inferTypes, early) {
  const table = early ? EARLY : FRONTS;
  if (!graph || !Object.values(graph.nodes || {}).some((n) => table[n.type] || (!early && library[ON_VOLUME + n.type]))) return graph;
  const wires = graph.wires || [], types = inferTypes(graph, library), names = new Map(), nodes = { ...graph.nodes };
  let viewOut = graph.viewOut;
  for (const [id, n] of Object.entries(graph.nodes)) {
    const ask = { node: (k) => graph.nodes[k], into: (input) => types.into(id, input)?.type, reads: (out) => wires.some((w) => w.from[0] === id && w.from[1] === out) || (graph.view === id && graph.viewOut === out) };
    // (a choice with keys: the node itself only says which of its versions counts, and those are nodes of their own here)
    const to = !n.versions && (table[n.type]?.(n, library, ask) || (!early && onVolume(n, library, ask)));
    if (!to) continue;
    const from = library[n.type], d = library[to.type], params = { ...n.params, ...to.params };
    // A slider that starts at another number in the engine keeps the one of the library.
    for (const [k, p] of Object.entries(d.params)) if (params[k] === undefined && from.params[k] && JSON.stringify(from.params[k].v) !== JSON.stringify(p.v)) params[k] = from.params[k].v;
    nodes[id] = { ...n, type: to.type, params };
    names.set(id, { d, ins: to.ins || {}, outs: to.outs || {} });
    if (graph.view === id && viewOut) viewOut = to.outs?.[viewOut] || viewOut;
  }
  if (!names.size) return graph;
  const kept = [];
  for (const w of wires) {
    const a = names.get(w.from[0]), b = names.get(w.to[0]), from = a ? [w.from[0], a.outs[w.from[1]] || w.from[1]] : w.from, to = b ? [w.to[0], b.ins[w.to[1]] || w.to[1]] : w.to;
    // What the engine does not have is wired to nothing: the age of an obstacle.
    if (a && !a.d.out.includes(from[1])) continue;
    if (b && (to[1].startsWith(PORT) ? !b.d.params[to[1].slice(PORT.length)] : !b.d.in.some((i) => i.name === to[1]))) continue;
    kept.push({ ...w, from, to });
  }
  return { ...graph, nodes, wires: kept, viewOut };
}

// ------------------------------------------------------------------ older graphs
// engine: the node of the library it is now. set: what that node gets; words: its choices by their name there; rename: its
// sliders by their name there (with their keys, drives, states and wires); ins, outs: its ports by their name there; not: a
// node that stays what it was, because the library has nothing that does the same.
const MERGED = {
  pattern3d: { type: 'pattern', words: { pattern: Object.fromEntries(Object.entries(SPACE).map(([a, b]) => [b, a])) } },
  // Its own noise was another sum than those of a Point Noise.
  pointjitter: { type: 'pointnoise', set: { type: 'random' }, drop: ['mode', 'scale', 'speed'], not: (n) => (n.params?.mode ?? 'random') !== 'random' || ['keys', 'drives'].some((l) => n[l]?.mode) || n.states?.some((s) => (s.params?.mode ?? 'random') !== 'random') },
  pointstodensity: { type: 'pointstovolume', set: { as: 'density' } },
  obstacle: { type: 'pagerole', set: { role: 'obstacle' } }, source: { type: 'pagerole', set: { role: 'source' } }, target: { type: 'pagerole', set: { role: 'target' } },
  trigger: { type: 'pagerole', set: { role: 'trigger' }, outs: { area: 'out' } },
  hotspot: { type: 'button', set: { mode: 'plain' }, ins: { source: 'area' } },
  volumecache: { type: 'cache', ins: { volume: 'source' }, not: (n, g, id) => !(g.wires || []).some((w) => w.to[0] === id && w.to[1] === 'volume') },
  cursor: { type: 'pointer' },
  sound: { type: 'audiohub', set: { from: 'page' } },
  // The round of 25 December. A Follow of a field or a Vector gives the number in the middle of it, which a Time Filter
  // does not: that one stays a Follow, and so does one whose "mode" moves.
  follow: { type: 'timefilter', rename: { mode: 'as' }, words: { mode: { smooth: 'follow' } }, not: (n, g, id, lib) => !still(n, 'mode') || inferTypes(g, lib).into(id, 'source')?.type !== 'value' },
  pointswitch: { type: 'switch', not: (n, g, id) => !(g.wires || []).some((w) => w.to[0] === id && w.to[1] === 'a') },
  shuffle: { type: 'convert', set: { to: 'shuffle' } },
  curvetransform: { type: 'transform', ins: { curves: 'source' } },
  cellstagger: { type: 'stagger', ins: { cells: 'points' }, not: (n, g, id) => !(g.wires || []).some((w) => w.to[0] === id && w.to[1] === 'cells') },
  holdshape: { type: 'holdtogether', set: { as: 'shape' } },
  compare: { type: 'function' },
  levels: { type: 'remap', set: { as: 'levels' } },
  mix: { type: 'blend', set: { mode: 'mix' }, ins: { by: 'mask' } },
  wander: { type: 'lfo', set: { shape: 'wander' } },
};
export const ENGINES = Object.keys(MERGED);
// Every engine a node of the library can become, and the reverse for older graphs: a library that holds only the nodes
// of one work (tools/slim.mjs) keeps them together. (FRONTS above says which, by what the node is set to.)
export const ENGINES_OF = { remap: ['autolevels'], blockend: ['volblockend'], blockbegin: ['volblockbegin'], transform: ['pointtransform'], links: ['linkslive'] };
for (const [engine, { type }] of Object.entries(MERGED)) (ENGINES_OF[type] ||= []).push(engine);
// (one whose states hold a slider that the library node cannot hold in a state, where the engine could, stays as it was)
const stated = (n, m, library) => n.states?.some((s) => Object.keys(s.params || {}).some((k) => { const p = library[m.type].params[m.rename?.[k] || k], was = library[n.type].params[k]; return !p || (!was?.choice && !was?.when && (p.choice || p.when)); }));
const old = (g, id, library) => { const n = g.nodes[id], m = n && Object.hasOwn(MERGED, n.type) && MERGED[n.type]; return m && library[m.type] && library[n.type]?.hidden && !m.not?.(n, g, id, library) && !stated(n, m, library) ? m : null; };
export const anyMerged = (g, library) => Object.entries(g?.nodes || {}).some(([id, n]) => old(g, id, library) || (n?.graph && anyMerged(n.graph, library)));

// refs: what the subnet around this graph shows outside of it, by node and parameter.
export function mergeFronts(g, library) {
  for (const [id, n] of Object.entries(g?.nodes || {})) {
    if (n?.graph) mergeFronts(n.graph, library);
    const m = old(g, id, library);
    if (!m) continue;
    const was = library[n.type], now = library[m.type], params = {};
    const say = (k, v) => (typeof v === 'string' && m.words?.[k]?.[v]) || v, to = (k) => m.rename?.[k] || k;
    for (const [k, p] of Object.entries(was.params)) {
      if (m.drop?.includes(k) || p.hidden) continue;
      const v = say(k, n.params?.[k] ?? p.v);
      if (n.params?.[k] !== undefined || JSON.stringify(v) !== JSON.stringify(now.params[to(k)]?.v)) params[to(k)] = v;
    }
    const more = Object.fromEntries(Object.entries(n.params || {}).filter(([k]) => !was.params[k])); // the slider of its states
    n.params = { ...params, ...more, ...m.set };
    for (const s of n.states || []) for (const k of Object.keys(s.params || {})) if (m.drop?.includes(k)) delete s.params[k]; else if (to(k) === k) s.params[k] = say(k, s.params[k]); else { s.params[to(k)] = say(k, s.params[k]); delete s.params[k]; }
    if (m.rename) {
      for (const l of ['keys', 'after', 'drives', 'mute']) if (n[l]) n[l] = Object.fromEntries(Object.entries(n[l]).map(([k, v]) => [to(k), v]));
      if (n.ports) n.ports = n.ports.map(to);
      for (const w of g.wires || []) if (w.to[0] === id && w.to[1].startsWith(PORT)) w.to[1] = PORT + to(w.to[1].slice(PORT.length));
    }
    n.type = m.type;
    n.version = now.version || 1;
    if (m.drop) {
      for (const l of ['keys', 'after', 'drives', 'mute']) for (const k of m.drop) if (n[l]) delete n[l][k];
      if (n.ports) n.ports = n.ports.filter((k) => !m.drop.includes(k));
      g.wires = (g.wires || []).filter((w) => !(w.to[0] === id && m.drop.some((k) => w.to[1] === PORT + k)));
    }
    for (const w of g.wires || []) {
      if (w.to[0] === id && m.ins?.[w.to[1]]) w.to[1] = m.ins[w.to[1]];
      if (w.from[0] === id && m.outs?.[w.from[1]]) w.from[1] = m.outs[w.from[1]];
    }
    if (g.view === id && m.outs?.[g.viewOut]) g.viewOut = m.outs[g.viewOut];
    if (g.view === id && n.type === 'pointer' && !g.viewOut) g.viewOut = 'glow';
  }
}
