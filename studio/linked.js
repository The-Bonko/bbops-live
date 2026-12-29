// bbops live — blocks linked to My nodes (graph.js keeps My nodes in this browser). A subnet or Model added from My
// nodes, or saved there, is linked: `link: { key, title, at }` (key: the one of the saved block, made when it was first
// saved in this browser, so a block of the same name from another computer is never taken for it; at: when its inside was
// last the same as the saved one).
// The graph still holds its own copy of the inside, so a file never depends on what is saved in this browser; but
// while it is linked, a change of its inside is saved to My nodes and goes to every other copy, in this graph at once
// and in other scenes and projects when they are opened. Its knob values stay its own. Detach makes it a copy of its own.

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (v) => JSON.parse(JSON.stringify(v));

// Every linked node in a graph and in the subnets in it: [{ n, path }].
export function linkedIn(graph, path = [], out = []) {
  for (const [id, n] of Object.entries(graph?.nodes || {})) {
    if (n.link?.key) out.push({ n, path: [...path, id] });
    if (n.graph) linkedIn(n.graph, [...path, id], out);
  }
  return out;
}

// Make what is linked agree with My nodes (entries, as graph.js keeps them: { title, graph, refs, at, … }), and My nodes
// with what was changed here. A copy that was the same as the saved one (its at is the saved at) and is not now was
// edited: its inside is saved and goes to the other copies. A copy that is older than the saved one gets the saved
// inside; one that is newer (saved later somewhere else) is left as it is. now: the time to stamp a change with. Gives { graph: whether this graph changed, saved: whether My nodes did }.
export function syncLinked(graph, entries, now) {
  const all = linkedIn(graph), by = new Map();
  for (const x of all) { const t = x.n.link.key; if (!by.has(t)) by.set(t, []); by.get(t).push(x.n); }
  let changedGraph = false, changedSaved = false;
  for (const [key, list] of by) {
    const e = entries.find((q) => q.key === key);
    if (!e) continue; // (taken out of My nodes: the copies stay as they are, still marked)
    const at = e.at || 0;
    const edited = list.find((n) => (n.link.at || 0) === at && !(same(n.graph, e.graph) && same(n.refs || [], e.refs || [])));
    if (edited) {
      e.graph = clone(edited.graph); e.refs = clone(edited.refs || []); e.at = Math.max(now, at + 1); changedSaved = true;
    }
    for (const n of list) {
      if (same(n.graph, e.graph) && same(n.refs || [], e.refs || [])) { if ((n.link.at || 0) !== (e.at || 0)) { n.link = { ...n.link, at: e.at || 0 }; changedGraph = true; } continue; }
      if ((n.link.at || 0) > (e.at || 0)) continue; // (newer than what is saved here: left as it is)
      n.graph = clone(e.graph);
      if (e.refs?.length) n.refs = clone(e.refs); else delete n.refs;
      n.link = { ...n.link, at: e.at || 0 };
      changedGraph = true;
    }
  }
  return { graph: changedGraph, saved: changedSaved };
}

// A linked node as a copy of its own.
export function detach(n) {
  if (!n?.link) return false;
  delete n.link;
  return true;
}
