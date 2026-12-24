// bbops live — wires that do nothing.
//
// A graph can hold a wire that is right by every rule and still changes nothing: into the slider of a node that never
// reads that slider from a wire, into an input the node leaves alone in the mode it is in, into a port that is not shown.
// Nothing fails then; the picture just does not answer, and finding out why costs rounds. So the check takes each wire
// out in turn and builds the graph again: where what is built is the same to the letter, the wire does nothing.
// It needs no video card and no browser: it compares what compileGraph makes, not pictures.
//
//   deadWires(graph, compileGraph, library) → [{ wire, from, to, node }]
//
// Curves are worked out from the graph itself while it runs, not from what is built, so a wire that leads to a curve node
// (or comes from one) is left out: it would look dead here and is not.
//
// Not found this way: a wire whose number is used but happens to change nothing (times zero, behind a mask of nothing).

const SKIP = new Set(['graph']); // (the graph as it was given, which always differs by the wire itself)
const text = (built) => JSON.stringify(built, (k, v) => (SKIP.has(k) ? undefined : typeof v === 'function' ? String(v) : v instanceof Map ? [...v] : v instanceof Set ? [...v] : ArrayBuffer.isView(v) ? Array.from(v) : v));
const copy = (g) => JSON.parse(JSON.stringify(g));

// most: wires to try at most (each is one build of the graph); ms: stop trying after so long. A graph that does not build
// as it is has nothing to say here.
export function deadWires(graph, compileGraph, library = {}, { most = 400, ms = 4000 } = {}) {
  const curve = (id) => library[graph.nodes?.[id]?.type]?.group === 'Curves';
  const reaches = (id, seen = new Set()) => { if (seen.has(id)) return false; seen.add(id); return curve(id) || (graph.wires || []).some((w) => w.from[0] === id && reaches(w.to[0], seen)); };
  let whole; try { whole = text(compileGraph(copy(graph))); } catch { return []; }
  const dead = [], t0 = Date.now(), wires = graph.wires || [];
  // Only wires on the way to what is shown: the node a graph looks at (graph.view), else its Outputs. What hangs behind
  // that, or beside it, is dead by intent and the advice of a graph speaks of it.
  const ends = graph.view && graph.nodes?.[graph.view] ? [graph.view] : Object.keys(graph.nodes || {}).filter((id) => library[graph.nodes[id].type]?.sink);
  const shown = new Set(); (function back(ids) { for (const id of ids) { if (shown.has(id)) continue; shown.add(id); back(wires.filter((w) => w.to[0] === id).map((w) => w.from[0])); } })(ends);
  for (let i = 0; i < wires.length && i < most && Date.now() - t0 < ms; i++) {
    if (!shown.has(wires[i].to[0]) || curve(wires[i].from[0]) || reaches(wires[i].to[0])) continue;
    const g = copy(graph); g.wires.splice(i, 1);
    let without; try { without = text(compileGraph(g)); } catch { continue; } // (without it the graph does not build: it matters)
    if (without === whole) dead.push({ wire: i, from: wires[i].from, to: wires[i].to, node: wires[i].to[0] });
  }
  return dead;
}
