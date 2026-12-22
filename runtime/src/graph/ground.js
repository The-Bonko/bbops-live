// bbops live — the ground of a graph: the colour behind its picture.
//
//   { format: 2, ground: '#ece2eb', nodes, wires }
//
// Without it a picture is drawn with its coverage, and what is behind the canvas shows where it covers nothing (in the
// studio that is black). With it, every Output gets the ground under its picture, as if a Colour and a Blend stood in
// front of it: grounded() writes them in before the graph is compiled. A graph without a ground comes back as the very
// same object, so its kernels cannot change. New projects of the studio start with the light ground of the house.

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4));
export const groundOf = (graph) => (typeof graph?.ground === 'string' && HEX.test(graph.ground) ? graph.ground.toLowerCase() : null);

export function grounded(graph) {
  const ground = groundOf(graph);
  if (!ground) return graph;
  const outputs = Object.keys(graph.nodes).filter((id) => graph.nodes[id].type === 'output');
  if (!outputs.length) return graph;
  const nodes = { ...graph.nodes }, wires = [...graph.wires], free = (base) => { let id = base, n = 1; while (nodes[id]) id = base + ++n; return id; };
  const colour = free('ground');
  nodes[colour] = { type: 'colour', x: 0, y: 0, params: { colour: rgb(ground) } };
  for (const o of outputs) {
    const i = wires.findIndex((w) => w.to[0] === o && w.to[1] === 'source');
    if (i < 0) { wires.push({ from: [colour, 'out'], to: [o, 'source'] }); continue; }
    const blend = free('groundblend');
    nodes[blend] = { type: 'blend', x: 0, y: 0, params: {} };
    const w = wires[i];
    wires.splice(i, 1, { from: [colour, 'out'], to: [blend, 'a'] }, { ...w, to: [blend, 'b'] }, { from: [blend, 'out'], to: [o, 'source'] });
  }
  return { ...graph, nodes, wires };
}
