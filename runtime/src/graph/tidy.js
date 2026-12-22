// bbops live — Lay out nodes (the button and key L of the studio), as a function that needs no browser.
//
//   arrangeColumns(g, { def, height })   every node one column to the right of the furthest node it reads from, and in
//                                        its column as close as it gets to the height of its inputs
//   arrangeAll(g, library)               the same for a graph written by hand and the subnets in it, with the height of
//                                        a node worked out from its type (see estimate)
//   arrangeExamples(examples, library)   every example and its comps, once
//
// The studio's own tidy (graph.js) is arrangeColumns with the heights it really draws; this is the same with a guess at
// them, for what has no editor: the examples, and a graph that a tool writes.

const NODE_W = 172, HEAD = 26, ROW = 20, PAD = 6, THUMB = 97, WAVE = 50, GAP = 22, COLUMN = 70;
// (the nodes that give one number but draw how it moves, as in graph.js)
const MOVED = ['modulate', 'keys', 'lfo', 'wander', 'envelope', 'band', 'audioin', 'audiohub', 'onset', 'beat', 'sections', 'notes', 'blendspace'];

export function arrangeColumns(g, { def, height }) {
  const ids = Object.keys(g.nodes).filter(def), depth = {};
  const deep = (id, path) => {
    if (id in depth) return depth[id];
    if (path.has(id)) return 0; // a loop through a solver
    path.add(id);
    let m = 0;
    for (const w of g.wires || []) if (w.to[0] === id && def(w.from[0])) m = Math.max(m, deep(w.from[0], path) + 1);
    path.delete(id);
    return (depth[id] = m);
  };
  ids.forEach((id) => deep(id, new Set()));
  for (const id of ids) if (!Number.isFinite(g.nodes[id].y)) g.nodes[id].y = 0;
  const mid = (id) => g.nodes[id].y + height(id) / 2;
  for (let c = 0; c <= Math.max(0, ...Object.values(depth)); c++) {
    const col = ids.filter((id) => depth[id] === c).map((id) => {
      const from = (g.wires || []).filter((w) => w.to[0] === id && def(w.from[0]) && depth[w.from[0]] < c).map((w) => mid(w.from[0]));
      return { id, wish: from.length ? from.reduce((a, b) => a + b, 0) / from.length : mid(id) };
    }).sort((a, b) => a.wish - b.wish);
    let floor = -Infinity;
    for (const { id, wish } of col) {
      const n = g.nodes[id], h = height(id);
      n.x = 40 + c * (NODE_W + COLUMN);
      n.y = Math.round(Math.max(c ? wish - h / 2 : 40, floor));
      if (!c && floor === -Infinity) n.y = 40;
      floor = n.y + h + GAP;
    }
  }
}

// How tall the studio draws a node, as near as the type tells: the head, a row for every port, and a picture under it.
export function estimate(d, n) {
  const ports = (Array.isArray(n?.ports) ? n.ports : []).length;
  let inputs = d.in.length;
  if (d.grow && n) inputs = d.in.filter((i) => !d.grow.names.includes(i.name)).length + Math.min(d.grow.names.length, d.grow.min + 1);
  const rows = Math.max(inputs + ports, d.out.length, 1), number = d.inside === 'conductor' || d.outs?.[d.out[0]]?.type === 'value';
  const waves = MOVED.includes(n?.type) || d.inside === 'conductor', drawable = !d.sink && (!number || waves);
  if (!drawable || n?.fold) return HEAD + rows * ROW + PAD * 2;
  return HEAD + Math.max(rows * ROW + PAD * 2, d.inside === 'conductor' ? 0 : waves && n.type !== 'modulate' && n.type !== 'blendspace' ? WAVE : THUMB);
}

export function arrangeAll(g, library, deep = true) {
  if (!g?.nodes) return;
  if (deep) for (const n of Object.values(g.nodes)) if (n?.graph) arrangeAll(n.graph, library);
  const have = (id) => !!library[g.nodes[id]?.type];
  arrangeColumns(g, { def: have, height: (id) => estimate(library[g.nodes[id].type], g.nodes[id]) });
}

// Every example, and the comps it brings (some share a graph with another example: it is done once).
export function arrangeExamples(examples, library, done = new WeakSet()) {
  for (const e of Object.values(examples)) for (const g of [e.graph, ...(e.comps || []).map((c) => c.graph)]) if (g && !done.has(g)) { done.add(g); if (Object.keys(g.nodes).length > 1) arrangeAll(g, library); }
}
