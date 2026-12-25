// bbops live — one node in the library for nodes that did nearly the same.
//
// The library shows one node (a Point Pattern); which kernel it runs hangs on a choice of it ("pattern: sphere") or on
// what is wired in. Those kernels stay nodes of their own, hidden from the library: the engines. Just before the kernels
// are written resolveFronts() puts the engine in the place of the node, under the same id, so nothing is worked out
// twice and an older graph that named the engine gives the same kernels to the letter. mergeFronts() is for those older
// graphs: it turns the engine into the node of the library (called by migrate() in types.js).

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
  pointer: (n, lib, ask) => (ask && ['glow', 'motion'].some(ask.reads) && !['pos', 'x', 'y', 'down', 'click', 'release', 'speed', 'inside'].some(ask.reads) ? { type: 'cursor' } : null),
};

// An Adjust node with a volume in its first input works on a row of that volume (pervolume.js): the engine is the
// same node under "vol" + its name.
export const ON_VOLUME = 'vol';
const onVolume = (n, library, ask) => { const d = library[n.type], first = d?.in?.[0]; return library[ON_VOLUME + n.type] && Array.isArray(first?.takes) && ask.into(first.name) === 'volume' ? { type: ON_VOLUME + n.type } : null; };

// The same graph with the engines in it.
export function resolveFronts(graph, library, inferTypes) {
  if (!graph || !Object.values(graph.nodes || {}).some((n) => FRONTS[n.type] || library[ON_VOLUME + n.type])) return graph;
  const wires = graph.wires || [], types = inferTypes(graph, library), names = new Map(), nodes = { ...graph.nodes };
  let viewOut = graph.viewOut;
  for (const [id, n] of Object.entries(graph.nodes)) {
    const ask = { node: (k) => graph.nodes[k], into: (input) => types.into(id, input)?.type, reads: (out) => wires.some((w) => w.from[0] === id && w.from[1] === out) || (graph.view === id && graph.viewOut === out) };
    // (a choice with keys: the node itself only says which of its versions counts, and those are nodes of their own here)
    const to = !n.versions && (FRONTS[n.type]?.(n, library, ask) || onVolume(n, library, ask));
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
// engine: the node of the library it is now. set: what that node gets; words: its choices by their name there; ins, outs:
// its ports by their name there; not: a node that stays what it was, because the library has nothing that does the same.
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
};
export const ENGINES = Object.keys(MERGED);
const old = (g, id, library) => { const n = g.nodes[id], m = n && Object.hasOwn(MERGED, n.type) && MERGED[n.type]; return m && library[m.type] && library[n.type]?.hidden && !m.not?.(n, g, id) ? m : null; };
export const anyMerged = (g, library) => Object.entries(g?.nodes || {}).some(([id, n]) => old(g, id, library) || (n?.graph && anyMerged(n.graph, library)));

// refs: what the subnet around this graph shows outside of it, by node and parameter.
export function mergeFronts(g, library) {
  for (const [id, n] of Object.entries(g?.nodes || {})) {
    if (n?.graph) mergeFronts(n.graph, library);
    const m = old(g, id, library);
    if (!m) continue;
    const was = library[n.type], now = library[m.type], params = {};
    const say = (k, v) => (typeof v === 'string' && m.words?.[k]?.[v]) || v;
    for (const [k, p] of Object.entries(was.params)) {
      if (m.drop?.includes(k) || p.hidden) continue;
      const v = say(k, n.params?.[k] ?? p.v);
      if (n.params?.[k] !== undefined || JSON.stringify(v) !== JSON.stringify(now.params[k]?.v)) params[k] = v;
    }
    const more = Object.fromEntries(Object.entries(n.params || {}).filter(([k]) => !was.params[k])); // the slider of its states
    n.params = { ...params, ...more, ...m.set };
    for (const s of n.states || []) for (const k of Object.keys(s.params || {})) if (m.drop?.includes(k)) delete s.params[k]; else s.params[k] = say(k, s.params[k]);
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
