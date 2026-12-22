// bbops live — how many points a graph makes, by its target.
//
// A phone cannot carry the points a graphics card can. A Point Pattern with "budget" on "by target" reads its "count"
// as that of the Desktop target; Web makes a part of it and Render more. Fewer points are larger, so together they
// cover as much of the picture: the size goes by one over the root of the share. A Points Begin with "points" on
// "by target" takes the room that goes with it, and shares its own count the same way.
//
// Worked out while the graph is built: another target builds it again. The numbers were chosen by measuring
// (plan/a-million-grains-21-dec-2026.md).

export const GRAINS = {
  low: { share: 1 / 12, room: '65536' },     // 65,536 where Desktop has 786,432
  high: { share: 1, room: '1048576' },
  ultra: { share: 4 / 3, room: '1048576' },  // all that a block has room for
};
export const BY_TARGET = 'by target';

// A Strands with a limit for Web has it on that target only.
function resolveStrands(graph, level) {
  const nodes = graph?.nodes || {}, ids = level === 'low' ? [] : Object.keys(nodes).filter((id) => nodes[id].type === 'strands' && nodes[id].params?.web);
  return ids.length ? { ...graph, nodes: { ...nodes, ...Object.fromEntries(ids.map((id) => { const { web, ...params } = nodes[id].params; return [id, { ...nodes[id], params }]; })) } } : graph;
}
export function resolveGrains(graph, level) {
  graph = resolveStrands(graph, level);
  const nodes = graph?.nodes || {}, ids = Object.keys(nodes).filter((id) => nodes[id].params?.budget === BY_TARGET || (nodes[id].type === 'pointsbegin' && nodes[id].params?.points === BY_TARGET));
  if (!ids.length) return graph;
  const { share, room } = GRAINS[level] || GRAINS.high, out = { ...graph, nodes: { ...nodes } };
  for (const id of ids) {
    const n = nodes[id];
    out.nodes[id] = { ...n, share, byTarget: true, ...(n.type === 'pointsbegin' ? { params: { ...n.params, points: room } } : null) };
  }
  return out;
}
