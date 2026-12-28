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

// The pairs that grounded() wrote into a graph, taken out again: a graph that the studio kept with them (before they
// stayed out of the person's graph) loses them when it is opened. Only a pair that is certainly grounded()'s own and
// untouched goes: a Colour "ground…" of the ground colour at 0,0 with nothing else on it, wired only into a Blend
// "groundblend…" at 0,0 with nothing on it (or straight into an Output), the Blend only into Outputs. Anything else
// stays. A graph without such a pair comes back as the very same object.
export function ungrounded(graph) {
  const ground = groundOf(graph);
  if (!ground || !graph.nodes) return graph;
  const colour = JSON.stringify(rgb(ground)), bare = (n, keys) => !n.x && !n.y && Object.keys(n).every((k) => keys.includes(k));
  let nodes = graph.nodes, wires = graph.wires || [], changed = true, any = false;
  while (changed) {
    changed = false;
    for (const c of Object.keys(nodes)) {
      const cn = nodes[c];
      if (!/^ground\d*$/.test(c) || cn.type !== 'colour' || !bare(cn, ['type', 'x', 'y', 'params']) || Object.keys(cn.params || {}).join() !== 'colour' || JSON.stringify(cn.params.colour) !== colour) continue;
      const from = wires.filter((w) => w.from[0] === c), into = wires.filter((w) => w.to[0] === c);
      if (from.length !== 1 || into.length || (cn.drives && Object.keys(cn.drives).length)) continue;
      const w = from[0], t = w.to[0], tn = nodes[t];
      if (tn?.type === 'output' && w.to[1] === 'source' && !w.range) { // (an Output that had no picture)
        nodes = { ...nodes }; delete nodes[c]; wires = wires.filter((x) => x !== w); changed = any = true; break;
      }
      if (!/^groundblend\d*$/.test(t) || tn?.type !== 'blend' || !bare(tn, ['type', 'x', 'y', 'params']) || Object.keys(tn.params || {}).length || w.to[1] !== 'a' || w.range) continue;
      const ins = wires.filter((x) => x.to[0] === t), outs = wires.filter((x) => x.from[0] === t);
      const b = ins.find((x) => x.to[1] === 'b');
      if (ins.length !== (b ? 2 : 1) || !outs.length || outs.some((x) => nodes[x.to[0]]?.type !== 'output' || x.to[1] !== 'source' || x.range || x.from[1] !== 'out')) continue;
      nodes = { ...nodes }; delete nodes[c]; delete nodes[t];
      const at = wires.indexOf(w), rest = wires.filter((x) => x !== w && !ins.includes(x) && !outs.includes(x));
      const back = b ? outs.map((o) => ({ ...b, to: o.to })) : [];
      // (back where the wire into the Output was: grounded() put the three wires in its place)
      const i = Math.min(at, ...ins.map((x) => wires.indexOf(x)), ...outs.map((x) => wires.indexOf(x)));
      const before = wires.slice(0, i).filter((x) => rest.includes(x));
      wires = [...before, ...back, ...rest.slice(before.length)];
      changed = any = true; break;
    }
  }
  return any ? { ...graph, nodes, wires } : graph;
}
