// bbops live — the world of a Shade kept in cells, for its secondary rays (speed choice E, plan/speed-e-design-27-dec-2026.md).
//
// A Shade with "secondary" on cached gets, before compiling, a World Cache in front of its "world" input: the bounce
// light, the shadow walks and the probes then read a box of cells instead of the whole chain (a Volume Damage, a
// Displace, a Repeat) at every step. The camera ray is the Volume Surface's and keeps the exact shape. Parts of a world on
// union that cost nothing (a Shape 3D, such as a floor of 4000) stay exact beside the cache. The box is twice the canvas each
// way; past it the cache only says how far the box is (outside "exact" asking the chain there cost as much as no cache:
// rays to the sky and to a lamp spend their steps out there). 128 cells at the Web target, 192 at Desktop; a Render keeps
// the exact world. Measured in plan/speed-e-design-27-dec-2026.md.

import { boxOf } from './box.js';
import { BOX, atlasOf, cellPlace, inBox } from './volume.js';

export const worldCache = {
  hidden: true, group: 'Volume', title: 'World Cache',
  help: 'The world of a Shade kept in a box of cells, for its secondary rays (bounce light, shadows, probes); outside the box it only says how far the box is. Put in by "secondary" on cached.',
  in: [{ name: 'volume', type: 'volume', help: 'the part of the world to keep' }],
  types: { out: 'volume' },
  params: {
    resolution: { v: '128', choice: ['128', '192'], help: 'how many cells the box has each way' },
    ...BOX,
  },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')); return [{ to: '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }),
      body: (c) => `${cellPlace(c, a)}  return vec4f(clamp(${c.vol('volume')}(at).x, -60000.0, 60000.0));` }]; },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    // Outside the box: no nearer than the box, nor than what the side of the box holds allows. That never says more than
    // the truth for a shape inside the box (a ray does not step past it); a heavy shape past the box is not met there.
    sdf: (c) => `${inBox(c)}  let away: f32 = distance(p, b);
  let kept: f32 = ${c.grid}Vol(b).x;
  if (away <= 0.0) { return vec4f(kept); }
  return vec4f(max(kept - away, away));`,
  },
};

// The Shades with "secondary" on cached get their World Cache (before the memory of light, which copies the world wires).
export function resolveWorldCache(graph, level = 'high') {
  if (level === 'ultra') return graph;
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const shades = Object.keys(nodes).filter((id) => nodes[id].type === 'shade' && !nodes[id].bypass && nodes[id].params?.secondary === 'cached');
  if (!shades.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  // (a Shape 3D, or Shape 3D nodes on union: a ray asks them for next to nothing)
  const cheap = (id, depth = 0) => !nodes[id]?.bypass && (nodes[id]?.type === 'shape3d' || (depth < 8 && nodes[id]?.type === 'volumecombine'
    && (nodes[id].params?.mode ?? 'union') === 'union' && wires.filter((x) => x.to[0] === id && SHAPES.test(x.to[1])).every((x) => cheap(x.from[0], depth + 1))));
  const resolution = level === 'high' ? '192' : '128';
  for (const id of shades) {
    const w = out.wires.find((x) => x.to[0] === id && x.to[1] === 'world');
    if (!w || cheap(w.from[0])) continue;
    const src = nodes[w.from[0]], at = { x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    const add = (name, node) => { out.nodes[`${id}_${name}`] = { ...at, ...node }; return `${id}_${name}`; };
    const keep = (from) => { const k = add('worldcache', { type: 'worldcache', params: { resolution, width: 200, height: 200, depth: 200 } }); out.wires.push({ from, to: [k, 'volume'] }); return [k, 'out']; };
    // A world on union: what costs nothing stays exact, the rest is kept together in one box.
    const joins = src?.type === 'volumecombine' && !src.bypass && (src.params?.mode ?? 'union') === 'union' && w.from[1] === 'out'
      ? wires.filter((x) => x.to[0] === w.from[0] && SHAPES.test(x.to[1])) : null; // (not its "mask", which is no shape of the world)
    let world;
    if (joins && joins.some((x) => cheap(x.from[0]))) {
      const heavy = joins.filter((x) => !cheap(x.from[0])), light = joins.filter((x) => cheap(x.from[0]));
      if (!heavy.length) continue;
      let kept;
      if (heavy.length === 1) kept = keep([...heavy[0].from]);
      else kept = keep(unite(heavy.map((x) => x.from), 'worldheavy', add, out.wires));
      world = unite([kept, ...light.map((x) => x.from)], 'worldjoin', add, out.wires);
    } else world = keep([...w.from]);
    out.wires = out.wires.map((x) => (x === w ? { ...x, from: world } : x));
  }
  return out;
}
const SHAPES = /^[a-l]$/; // the inputs of a Volume Combine that are shapes (not its "mask")
// Volumes on union, two at a time (the combines of more than two were made chains of twos before this: compile.js).
function unite(froms, name, add, wires) {
  let at = [...froms[0]];
  for (let i = 1; i < froms.length; i++) {
    const u = add(i === 1 ? name : `${name}${i}`, { type: 'volumecombine', params: { mode: 'union' } });
    wires.push({ from: at, to: [u, 'a'] }, { from: [...froms[i]], to: [u, 'b'] }); at = [u, 'out'];
  }
  return at;
}
