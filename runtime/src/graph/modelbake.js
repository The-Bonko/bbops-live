// bbops live — a Model baked (plan/modelling-step-4-29-dec-2026.md): what the "output" (bake) and "level of detail" of a
// Volume to Mesh come to in a graph, before it is built.
//
// A Volume to Mesh keeps a still copy of the volume that comes in (its distances at detail³ places, core/cooks.js), and
// makes its polygons of that in the background. Its output "volume" is:
//   live    the volume that comes in (every wire from it is wired to that, so the kernels are those of a plain wire);
//   baked   that still copy, read between its places (cook.js bakedSdf): one look-up per step of a ray in place of the
//           whole chain, the rest of the volume (colour, look) still of the chain, so it looks the same;
//   auto    baked when its mesh is copied (a Copy to Points or a Scatter on Surface reads it) or at the Web level on a
//           small device ("low"), else live.
// In a Model (a Subnet of kind "model", model.js) the output "volume" of the Model is what the Volume to Mesh of its mesh
// gives: flatten() notes each Model as { prefix, volume } (the Null of its output "volume"), and when that Null reads the
// same volume as the Volume to Mesh, it reads the Volume to Mesh instead. So a Model is switched by one choice, with
// every wire outside it as it was.

import { SEP } from './subnet.js';

const COPIERS = new Set(['copytopoints', 'scatteronsurface']);

// Is the mesh of this node read by a node that copies it (through Nulls and the ports of subnets)?
function copied(graph, id) {
  const seen = new Set(), at = [[id, 'mesh']];
  while (at.length) {
    const [n, port] = at.pop();
    for (const w of graph.wires || []) {
      if (w.from[0] !== n || (port && w.from[1] !== port)) continue;
      const to = graph.nodes[w.to[0]];
      if (!to || seen.has(w.to[0])) continue;
      seen.add(w.to[0]);
      if (COPIERS.has(to.type)) return true;
      if (to.type === 'null') at.push([w.to[0], null]);
    }
  }
  return false;
}

// What a choice "auto" of a Volume to Mesh comes to: { bake: 'live' | 'baked', lod: 'full' | 'half' | 'quarter' }.
export function bakeOf(graph, id, level) {
  const p = graph.nodes[id]?.params || {}, copy = copied(graph, id), small = level === 'low';
  const bake = p.bake === 'baked' || (p.bake === 'auto' && (copy || small)) ? 'baked' : 'live';
  const lod = p.lod === 'auto' ? (copy && small ? 'quarter' : copy || small ? 'half' : 'full') : p.lod || 'full';
  return { bake, lod };
}

// The graph with every Volume to Mesh resolved (a copy where anything changes). level: of the build.
export function resolveBakes(graph, level) {
  const ids = Object.keys(graph?.nodes || {}).filter((id) => graph.nodes[id].type === 'volumetomesh');
  if (!ids.length) return graph;
  const nodes = { ...graph.nodes };
  let wires = graph.wires || [], changed = false;
  const from = (id, port) => wires.find((w) => w.to[0] === id && w.to[1] === port)?.from;
  for (const id of ids) {
    const p = nodes[id].params || {};
    if (!p.bake && !p.lod) continue; // (as it was before there was a choice: nothing reads its volume)
    const { bake, lod } = bakeOf(graph, id, level);
    if ((p.lod || 'full') !== lod) { nodes[id] = { ...nodes[id], params: { ...p, lod } }; changed = true; }
    const src = from(id, 'volume');
    if (bake === 'live') {
      // what reads its volume reads what comes in (or nothing, when nothing does)
      if (wires.some((w) => w.from[0] === id && w.from[1] === 'volume')) {
        wires = wires.filter((w) => !(w.from[0] === id && w.from[1] === 'volume' && !src)).map((w) => (w.from[0] === id && w.from[1] === 'volume' ? { ...w, from: src } : w));
        changed = true;
      }
      continue;
    }
    // baked: the output of the Model it is the mesh of reads it
    for (const m of graph.models || []) {
      if (!id.startsWith(m.prefix) || id.slice(m.prefix.length).includes(SEP)) continue;
      const at = wires.findIndex((w) => w.to[0] === m.volume && w.to[1] === 'source');
      if (at < 0 || !src || wires[at].from[0] !== src[0] || wires[at].from[1] !== src[1]) continue;
      wires = wires.map((w, i) => (i === at ? { ...w, from: [id, 'volume'] } : w));
      changed = true;
    }
  }
  return changed ? { ...graph, nodes, wires } : graph;
}
