// bbops live — Model: a solid made of shapes, as a subnet you dive into (plan/modelling-step-1-28-dec-2026.md).
//
// A Model node is a Subnet node (subnet.js) with kind: 'model'. Everything a subnet does it does: Enter, I or a double
// click dives in, U or Escape comes back out, a right click on a slider inside shows it on the Model ("Show on the subnet
// panel"), its node shows a small picture of its first output. What it adds:
//   - it starts with a graph inside: two shapes, a Volume Combine with an op and a blend for the second, a Volume Deform
//     (mirror, round, shell), and its two outputs: "volume" and "mesh" (a Volume to Mesh of the same volume);
//   - inside it the studio shows a strip at the bottom: the graph as a list of steps (studio/modelstrip.js). Click a
//     step and the canvas shows the model as it is there, drag one and the order of the steps changes (moveStep below,
//     a plain rewiring), Tab goes to that node in the real graph.
// Every step of the list is a node and every op a slider, so an agent reads it all back from the graph file.
//
// The steps: the trunk is the way back from the output "volume" through the first volume input of every node (the
// "a" of a Volume Combine, the "volume" of a Volume Deform). (It imports nothing of the library: studio/modelstrip.js loads it first.) The shapes that join a step of the trunk from its other
// inputs (b, c, …) are its parts, listed just before it.

export const isModel = (n) => n?.type === 'subnet' && n.kind === 'model';

// What a new Model holds: a sphere with a box that joins it softly, through a Deform that does nothing yet.
export function modelGraph() {
  return {
    nodes: {
      in: { type: 'subin', x: -300, y: 0, ports: [], knobs: [] },
      base: { type: 'shape3d', x: 0, y: 0, params: { shape: 'sphere', width: 34, height: 34, depth: 34, colour: [0.867, 1, 0.459] } },
      part: { type: 'shape3d', x: 0, y: 220, params: { shape: 'box', x: 62, y: 44, width: 22, height: 22, depth: 22, round: 0.3, colour: [0.74, 0.57, 0.82] } },
      join: { type: 'volumecombine', x: 260, y: 0, params: { opb: 'union', blendb: 20 } },
      shape: { type: 'volumedeform', x: 520, y: 0, params: { twist: 0 } },
      mesh: { type: 'volumetomesh', x: 780, y: 220 },
      out: { type: 'subout', x: 1040, y: 0, ports: [{ name: 'volume' }, { name: 'mesh' }] },
    },
    wires: [
      { from: ['base', 'out'], to: ['join', 'a'] }, { from: ['part', 'out'], to: ['join', 'b'] },
      { from: ['join', 'out'], to: ['shape', 'volume'] }, { from: ['shape', 'out'], to: ['out', 'volume'] },
      { from: ['shape', 'out'], to: ['mesh', 'volume'] }, { from: ['mesh', 'mesh'], to: ['out', 'mesh'] },
    ],
  };
}
// The node itself, as addNode (edit.js) and "add" of tools/agent.mjs make it.
export const modelNode = () => ({ type: 'subnet', kind: 'model', title: 'Model', graph: modelGraph() });

// The library entry: what the Tab search finds. The node it makes is a Subnet (edit.js, addNode).
export const model = {
  net: true, makes: 'model',
  group: 'Volume', title: 'Model', added: '2026-12-28', rule: 'verb', topics: ['3D'],
  also: ['Modelling', 'Modeling', 'Sculpt', 'SDF modeler', 'Solid', 'Build a shape', 'Shape stack', 'Layers of shapes', 'Boolean stack', 'Clay'],
  help: 'A solid made of shapes, as a graph you dive into (Enter, I or a double click; U or Escape back out). It starts with two shapes, a Volume Combine that joins the second with an op and a blend of its own, and a Volume Deform that can mirror, round and hollow it. ' +
    'Inside, a strip at the bottom lists the steps: click one to see the model as it is there, drag one to change the order, Tab to go to it in the graph. A right click on a slider inside shows it on the Model. Its outputs: "volume" for a Volume Surface or a Shade, and "mesh" (a Volume to Mesh) for Render Mesh or Mesh Out.',
  uses: ['a character or an object built of rounded shapes, joined and cut with soft seams', 'a logo as a solid with mirrored halves and a hollow shell, saved as a mesh'],
  after: ['volumesurface', 'rendermesh'],
  // (what the Model it makes gives, for the pages of the library: a node of type "model" itself is never in a graph)
  types: { volume: 'volume', mesh: 'mesh' }, out: { volume: () => '', mesh: () => '' },
  icon: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
};

// ------------------------------------------------------------------ the steps
const mainIn = (d) => (d?.in || []).find((i) => i.type === 'volume')?.name;
const volIns = (d) => (d?.in || []).filter((i) => i.type === 'volume').map((i) => i.name);
// The steps of a Model's graph, in the order they work: [{ id, role, of, input, op, blend }]. role: 'trunk' a step of the
// trunk, 'part' what joins one, 'base' what the first step is made from, 'more' anything else inside (the Volume to Mesh).
// of/input: for a part, the step it joins and through which input; op and blend as that input has them (a Volume Combine).
// defOf(n) gives the definition of a node of that graph.
export function modelSteps(g, defOf) {
  const nodes = g?.nodes || {}, wires = g?.wires || [], into = (id, k) => wires.find((w) => w.to[0] === id && w.to[1] === k)?.from;
  const out = Object.keys(nodes).find((id) => nodes[id].type === 'subout');
  const trunk = [], seen = new Set();
  for (let at = out && into(out, 'volume')?.[0]; at && nodes[at] && !seen.has(at) && nodes[at].type !== 'subin'; at = into(at, mainIn(defOf(nodes[at])))?.[0]) { seen.add(at); trunk.unshift(at); }
  const list = [];
  const chain = (id, of, input) => { // a part and what leads to it, the first first
    if (!id || seen.has(id) || !nodes[id] || nodes[id].type === 'subin') return;
    seen.add(id);
    for (const k of volIns(defOf(nodes[id]))) chain(into(id, k)?.[0], null, null);
    const p = nodes[of]?.params || {}, d = of && defOf(nodes[of]);
    list.push({ id, role: of ? 'part' : 'base', of, input, op: of && d?.params?.['op' + input] ? (p['op' + input] ?? 'as mode') : null, blend: of && d?.params?.['blend' + input] ? (p['blend' + input] ?? d.params['blend' + input].v) : null });
  };
  trunk.forEach((id, i) => {
    const d = defOf(nodes[id]), main = mainIn(d);
    for (const k of volIns(d)) if (k !== main || i === 0) chain(into(id, k)?.[0], k === main ? null : id, k === main ? null : k);
    list.push({ id, role: 'trunk', of: null, input: null, op: null, blend: null });
  });
  // Whatever else is inside (the Volume to Mesh): after the steps, not to be moved.
  for (const id of Object.keys(nodes)) if (!seen.has(id) && !['subin', 'subout'].includes(nodes[id].type)) list.push({ id, role: 'more', of: null, input: null, op: null, blend: null });
  return list;
}
// The steps of the trunk that can move: all but the first, which the others build on.
export const movable = (g, defOf) => { const t = modelSteps(g, defOf).filter((s) => s.role === 'trunk').map((s) => s.id); return t.slice(1); };

// Move a step of the trunk to another place in it (1 is right after the first). The trunk is wired again in the new order;
// what the last step fed (the output, the Volume to Mesh) the new last one feeds. Gives whether anything changed.
export function moveStep(g, defOf, id, to) {
  const trunk = modelSteps(g, defOf).filter((s) => s.role === 'trunk').map((s) => s.id), from = trunk.indexOf(id);
  to = Math.max(1, Math.min(trunk.length - 1, Math.round(to)));
  if (from < 1 || from === to) return false;
  const order = [...trunk]; order.splice(from, 1); order.splice(to, 0, id);
  const outOf = (x) => { const o = defOf(g.nodes[x])?.out; return (Array.isArray(o) ? o[0] : Object.keys(o || {})[0]) || 'out'; }; // (the library of the studio lists them, that of the runtime has them as an object)
  const last = trunk[trunk.length - 1], inTrunk = new Set(trunk);
  // what the old top fed outside the trunk
  const fed = g.wires.filter((w) => w.from[0] === last && !inTrunk.has(w.to[0]));
  g.wires = g.wires.filter((w) => !fed.includes(w) && !order.slice(1).some((x) => w.to[0] === x && w.to[1] === mainIn(defOf(g.nodes[x]))));
  order.slice(1).forEach((x, i) => g.wires.push({ from: [order[i], outOf(order[i])], to: [x, mainIn(defOf(g.nodes[x]))] }));
  const top = order[order.length - 1];
  for (const w of fed) g.wires.push({ ...w, from: [top, outOf(top)] });
  return true;
}

// ------------------------------------------------------------------ a new part
const SLOTS = ['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
// Where a new part can join: the Volume Combine "near" (the one the part you drew on joins), else the first step of the
// trunk that is a Volume Combine, at its first free input. { of, input } or null when every input is taken.
export function freeSlot(g, defOf, near = null) {
  const steps = modelSteps(g, defOf), trunk = steps.filter((s) => s.role === 'trunk' && g.nodes[s.id]?.type === 'volumecombine').map((s) => s.id);
  for (const of of [near, ...trunk]) {
    if (!of || g.nodes[of]?.type !== 'volumecombine' || g.nodes[of].params?.mode === 'morph') continue;
    const input = SLOTS.find((k) => !g.wires.some((w) => w.to[0] === of && w.to[1] === k));
    if (input) return { of, input };
  }
  return null;
}
// Add a part to a Model's graph: a node (a Shape 3D, or a copy of one) joined at a free input with an op and a blend of
// its own, as the hand that draws or copies a part in the workspace does (studio/modelspace.js). newId(g) names it.
// Gives { id, of, input } or null.
export function addPart(g, defOf, node, { op = 'union', blend = 20, near = null, newId }) {
  const slot = freeSlot(g, defOf, near);
  if (!slot) return null;
  const id = newId(g), at = g.nodes[slot.of], fed = g.wires.filter((w) => w.to[0] === slot.of).map((w) => g.nodes[w.from[0]]).filter(Boolean);
  g.nodes[id] = { ...structuredClone(node), x: (at.x ?? 0) - 260, y: Math.max(at.y ?? 0, ...fed.map((n) => n.y ?? 0)) + 130 };
  g.wires.push({ from: [id, 'out'], to: [slot.of, slot.input] });
  at.params = { ...at.params, ['op' + slot.input]: op, ['blend' + slot.input]: blend };
  return { id, ...slot };
}
