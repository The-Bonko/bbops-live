// bbops live — lamps on a wire of their own.
//
// A Light makes no picture: its output is a wire of the type "light", and a reader (Light Cast)
// takes one in its "light" input. Lights in a row add up: each passes on what comes into its
// "lights". Before compiling, this file walks that row for every reader and wires the three
// parts of every lamp (a, b, c: see the Light node in nodes.js) into hidden inputs of the reader:
// lamp0a, lamp0b, lamp0c, lamp1a ... The kernels then call plain functions, a slider or a wire
// on a Light stays live, and a reader knows how many lamps it has while its kernel is written.
//
// A Light with points wired into it is a lamp at each of its first points, and takes that many places in the row.
//
// A bypassed Light is left out of the row and passes the rest on. A reader whose row holds no
// lamp at all loses the wire, so it falls back on its own default light.

import { NODES, LIGHT_SLOTS, LAMP_PARTS } from './nodes.js';

const GOBO_READERS = ['shade', 'fog'];
const reads = (n) => (NODES[n?.type]?.in || []).some((i) => i.name === 'light' && i.type === 'light');

export function resolveLights(graph) {
  const src = graph?.nodes || {};
  const readers = Object.keys(src).filter((id) => reads(src[id]));
  if (!readers.length) return graph;
  let wires = [...(graph.wires || [])], any = false;
  const into = (id, input) => (graph.wires || []).find((w) => w.to[0] === id && w.to[1] === input);
  for (const id of readers) {
    const first = into(id, 'light');
    if (!first) continue;
    const row = [], seen = new Set(), nth = [];
    for (let at = first.from[0]; at && src[at]?.type === 'lightsrc' && !seen.has(at); at = into(at, 'lights')?.from[0]) {
      seen.add(at);
      if (src[at].bypass) continue;
      // A Light with points in it is as many lamps as its "lamps" says: lamp k of it gives the parts a<k> and b<k>.
      const many = into(at, 'points') && (src[at].params?.kind ?? 'point') !== 'sun' ? Math.min(LIGHT_SLOTS, Math.max(1, +(src[at].params?.lamps ?? NODES.lightsrc.params.lamps.v) || 1)) : 1;
      for (let k = many - 1; k >= 0; k--) { row.unshift(at); nth.unshift(k); } // the lamps that come in first
    }
    if (row.length > LIGHT_SLOTS) throw Object.assign(new Error(`${NODES[src[id].type].title} takes up to ${LIGHT_SLOTS} Lights (it gets ${row.length})`), { nodes: [id, ...row.slice(0, row.length - LIGHT_SLOTS)] });
    any = true;
    if (!row.length) { wires = wires.filter((w) => w !== first); continue; }
    row.forEach((lamp, k) => { for (const part of LAMP_PARTS) wires.push({ from: [lamp, part === 'c' || !nth[k] ? part : part + nth[k]], to: [id, `lamp${k}${part}`] }); });
    // A stencil in front of a lamp ("gobo" of the Light) goes along as one more part, lamp0g, to the readers that know it.
    if (GOBO_READERS.includes(src[id].type)) row.forEach((lamp, k) => { if (into(lamp, 'gobo')) wires.push({ from: [lamp, 'g'], to: [id, `lamp${k}g`] }); });
  }
  return any ? { ...graph, wires } : graph;
}
