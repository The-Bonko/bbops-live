// Which graphs feel a click: the studio gives a click on the empty graph over the picture to the work only then (studio.js),
// so a click that only deselects a node does not put a dot of paint in a Brush or a Wet Paint.
//
// A node feels clicks when its definition says `clicks: true`, or `clicks: ['out', …]` (only while one of those outputs
// is wired), or, without `clicks`, when its kernel text reads the moment or the place of a press (U.pressAt, U.releaseAt,
// U.pressX, U.pressY, PRESSED of nodekit.js): a new node that reads them is found without a word. `clicks: false` says
// that a node that reads them does so only to see a drag or that the visitor is there.

import { flatten } from './subnet.js';
import { compFor } from './project.js';

const READS = /U\.(pressAt|releaseAt|pressX|pressY)\b|PRESSED/;
// (code of your own, a Point Code or an expression, that holds while the button is down feels a click as well)
const OWN_READS = /U\.(pressAt|releaseAt|pressX|pressY|pointerDown)\b|PRESSED/;
const textOf = (v, seen) => {
  if (typeof v === 'function' || typeof v === 'string') return String(v);
  if (!v || typeof v !== 'object' || seen.has(v)) return '';
  seen.add(v);
  return Object.values(v).map((x) => textOf(x, seen)).join('\n');
};
// What describe() says of a definition: true, a list of outputs, or nothing.
export function clicksOf(d) {
  if (d.clicks !== undefined) return d.clicks || undefined;
  return READS.test(textOf({ out: d.out, state: d.state, pool: d.pool, kernel: d.kernel, steps: d.steps }, new Set())) || undefined;
}

// Does this graph (with its subnets, and the comps its Comp nodes show) have a node that feels a click?
export function feelsClicks(graph, library, comps = [], depth = 0) {
  if (!graph || !library || depth > 8) return false;
  let flat;
  try { flat = flatten(graph, library); } catch { flat = graph; }
  const nodes = flat.nodes || {}, wires = flat.wires || [];
  for (const [id, n] of Object.entries(nodes)) {
    const c = library[n.type]?.clicks;
    if (c === true) return true;
    // code of its own that reads a press (a Point Code, an expression)
    if (Object.values(n.params || {}).some((v) => typeof v === 'string' && OWN_READS.test(v))) return true;
    if (Array.isArray(c) && wires.some((w) => w.from[0] === id && c.includes(w.from[1]))) return true;
    if (n.type === 'comp' && feelsClicks(compFor(comps, n.params?.comp)?.graph, library, comps, depth + 1)) return true;
  }
  return false;
}

// Does this node feel a click, itself or through what flows into it (a Button, a Pointer, a Drive on Click upstream)?
// The studio keeps the parameters of such a node open on a click in the picture, so the click can be tried while it
// is tuned (studio/away.js).
export function chainFeelsClicks(graph, library, id, comps = []) {
  if (!graph?.nodes?.[id]) return false;
  const wires = graph.wires || [], up = new Set([id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const w of wires) if (up.has(w.to[0]) && graph.nodes[w.from[0]] && !up.has(w.from[0])) { up.add(w.from[0]); grew = true; }
  }
  const nodes = Object.fromEntries([...up].map((k) => [k, graph.nodes[k]]));
  return feelsClicks({ ...graph, nodes, wires: wires.filter((w) => up.has(w.from[0]) && up.has(w.to[0])) }, library, comps);
}
