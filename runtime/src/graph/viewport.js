// bbops live — the viewport mode of a Shade, and the switch between it and the full light (plan/viewport-1-jan-2027.md).
//
// A Shade with "mode" on viewport (shade.js) sends no rays through the world: before it is built, its "world" and "smoke"
// go (so no memory of light, no world cache, no caustics and no smoke map are made for it either), and with "viewport
// light" on hdri its light from all around comes from the panorama in "around".
//
// The studio can show a Shade in the viewport mode by itself, while a hand works or where the full picture is too slow
// (Viewport / Auto / Full above the picture). Then the copy of the graph it sends says viewTwin, and every Shade on full
// that sends rays (a "world" or a "smoke") gets a twin on viewport here, beside it, and a Viewport Switch behind both:
// on 0 it passes the full picture on, on 1 the twin's, and the passes that only the other one needs sleep meanwhile
// (compile.js, "sleeps" and "naps"). So the switch is a number: it builds nothing. The page says when (index.js, work).
// The full picture is kept as a picture of its own in front of the switch (a Keep), so the kernels of the full light
// are apart from those of the twin and can be built behind the first pictures (worklight.js workRest). A graph itself
// never holds a switch: every graph keeps its kernels.

export const viewportSwitch = {
  hidden: true, group: 'Utility', title: 'Viewport Switch',
  help: 'Shows a Shade in its full light or in its viewport mode: put in by the studio (Viewport / Auto / Full above the picture), never saved.',
  in: [{ name: 'source', type: 'color', help: 'the full picture of the Shade: passed on while "on" is 0, asleep while it is 1' },
    { name: 'view', type: 'color', help: 'the same Shade in its viewport mode: passed on while "on" is 1, asleep while it is 0' }],
  sleeps: 'source', naps: 'view', // (what only "source" needs sleeps while "on" is 1, what only "view" needs while it is 0: compile.js)
  types: { out: 'color' },
  params: { on: { v: 0, min: 0, max: 1, help: '1: the viewport mode, and the full light asleep; 0: the full light' } },
  out: { out: (c) => `  if (${c.u('on')} < 0.5) { return ${c.wired('source') ? c.in('source') : 'vec4f(0.0)'}; }\n  return ${c.wired('view') ? c.in('view') : 'vec4f(0.0)'};` },
};

const RAYED = ['world', 'smoke'];
const LIGHT = ['diffuse', 'specular', 'shadow']; // (the layers of the light of a Shade: shade.js LIGHT_LAYERS)
const unique = (nodes, base) => { let id = base; while (nodes[id]) id += 'x'; return id; };

// A Shade on full that sends rays, and of which a layer of the light is read (a wire, or the Layer above the picture):
// a hidden node beside it lights it in one pass and writes those layers beside the picture (shade.js shadeLit), and what
// read the picture or a layer of the Shade reads that node. It takes every wire the Shade takes and has its numbers (a
// slider of the Shade reaches it, as it reaches a twin); the Shade itself stays for what reads its parts (the memory of
// its light). After every rewrite that knows a Shade by its name. A Shade without rays has its layers from its lamps as
// they are, and keeps its kernels; so does every Shade whose layers nobody reads.
export function resolveLightLayers(graph) {
  const nodes = graph?.nodes, wires = graph?.wires || [];
  if (!nodes) return graph;
  const ids = Object.keys(nodes).filter((id) => nodes[id]?.type === 'shade' && !nodes[id].bypass && (nodes[id].params?.mode ?? 'full') !== 'viewport' && wires.some((w) => w.to[0] === id && RAYED.includes(w.to[1])) && wires.some((w) => w.to[0] === id && /^s\d+depth$/.test(w.to[1])) // (with surfaces on its surface wires: the layers are of those)
    && (wires.some((w) => w.from[0] === id && LIGHT.includes(w.from[1])) || (graph.view === id && LIGHT.includes(graph.viewOut))));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of ids) {
    const n = nodes[id], lit = unique(out.nodes, id + 'lit');
    out.nodes[lit] = { ...structuredClone(n), type: 'shadelit', x: n.x || 0, y: n.y || 0, owner: n.owner || id };
    // (what the Shade itself reads again, a memory of its own picture: that keeps reading the Shade, as a node that
    // holds its picture cannot stand in a loop)
    const before = new Set([id]); for (const x of before) for (const w of out.wires) if (w.to[0] === x) before.add(w.from[0]);
    out.wires = out.wires.map((w) => (w.from[0] === id && (w.from[1] === 'out' || LIGHT.includes(w.from[1])) && !before.has(w.to[0]) ? { ...w, from: [lit, w.from[1] === 'out' ? 'out' : 'lit_' + w.from[1]] } : w));
    out.wires.push(...out.wires.filter((w) => w.to[0] === id).map((w) => ({ ...w, from: [...w.from], to: [lit, w.to[1]] })));
    const had = (out.repeats || []).some((q) => q.id === id);
    out.repeats = had ? out.repeats.map((q) => (q.id === id ? { ...q, ids: [...q.ids, lit], own: [...q.own, []] } : q)) : [...(out.repeats || []), { id, ids: [id, lit], own: [[], []] }];
    if (out.view === id && (LIGHT.includes(out.viewOut) || !out.viewOut || out.viewOut === 'out')) { out.view = lit; if (LIGHT.includes(out.viewOut)) out.viewOut = 'lit_' + out.viewOut; }
  }
  return out;
}

export function resolveViewport(graph, twin = false) {
  const nodes = graph?.nodes;
  if (!nodes) return graph;
  const shades = Object.keys(nodes).filter((id) => nodes[id]?.type === 'shade' && !nodes[id].bypass);
  if (!shades.length) return graph;
  const into = (id, k) => (graph.wires || []).some((w) => w.to[0] === id && w.to[1] === k);
  const rays = (id) => RAYED.some((k) => into(id, k));
  const views = shades.filter((id) => nodes[id].params?.mode === 'viewport');
  const twins = twin ? shades.filter((id) => (nodes[id].params?.mode ?? 'full') === 'full' && rays(id)) : [];
  if (!views.length && !twins.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...(graph.wires || [])] };
  // A Shade on viewport as it is built: without its rays, and with "hdri" lit by the panorama.
  const asView = (id) => {
    const n = out.nodes[id], p = { ...n.params, mode: 'viewport' };
    if ((p.viewLight ?? 'scene lights') === 'hdri') p.ambientFrom = out.wires.some((w) => w.to[0] === id && w.to[1] === 'around') ? 'around' : 'sky';
    out.nodes[id] = { ...n, params: p };
    out.wires = out.wires.filter((w) => !(w.to[0] === id && RAYED.includes(w.to[1])));
  };
  // Its occlusion in passes of its own, blurred (screenao.js viewAONode, viewAOBlur): one reads the depths the Shade reads,
  // one blurs, and the Shade takes that. Not when it is 0 as it is built. A slider of the Shade reaches the first (repeats).
  const spread = (from, id) => {
    const had = (out.repeats || []).some((q) => q.id === from);
    out.repeats = had ? out.repeats.map((q) => (q.id === from ? { ...q, ids: [...q.ids, id], own: [...q.own, []] } : q)) : [...(out.repeats || []), { id: from, ids: [from, id], own: [[], []] }];
  };
  const calm = (id, from) => {
    const n = out.nodes[id];
    if (!((n.params?.viewAO ?? 0.8) > 0)) return;
    const depths = out.wires.filter((w) => w.to[0] === id && /^(s\d+depth|depth)$/.test(w.to[1])).slice(0, 4);
    if (!depths.length) return;
    const at = { x: n.x || 0, y: n.y || 0, owner: n.owner || id };
    const ao = unique(out.nodes, id + 'ao'), kept = unique(out.nodes, id + 'aokept'), blur = unique(out.nodes, id + 'aoblur');
    out.nodes[ao] = { type: 'viewao', ...at, params: { viewAO: n.params?.viewAO ?? 0.8, viewAOReach: n.params?.viewAOReach ?? 24 } };
    out.nodes[kept] = { type: 'keep', ...at };
    out.nodes[blur] = { type: 'viewaoblur', ...at };
    out.wires.push(...depths.map((w, k) => ({ from: [...w.from], to: [ao, 'd' + k] })), { from: [ao, 'out'], to: [kept, 'source'] }, { from: [kept, 'out'], to: [blur, 'source'] }, { from: [blur, 'out'], to: [id, 'viewaoIn'] });
    spread(from, ao);
  };
  for (const id of views) { asView(id); calm(id, id); }
  for (const id of twins) {
    const n = nodes[id], at = { x: n.x || 0, y: n.y || 0, owner: id };
    const view = unique(out.nodes, id + 'view'), keep = unique(out.nodes, id + 'full'), sw = unique(out.nodes, id + 'switch');
    out.nodes[view] = { ...structuredClone(n), ...at };
    out.nodes[keep] = { type: 'keep', ...at };
    out.nodes[sw] = { type: 'viewportswitch', ...at };
    // (what reads the picture of the Shade reads the switch; what reads its depth reads that of the twin, which is the same:
    // else the full Shade would stay awake through it)
    // (and what reads a layer of its light reads a switch of its own: the twin's while it shows, the full light's after)
    const layers = LIGHT.filter((k) => out.wires.some((w) => w.from[0] === id && w.from[1] === k)).map((k) => [k, unique(out.nodes, id + 'switch' + k)]), layerOf = new Map(layers);
    out.wires = out.wires.map((w) => (w.from[0] !== id ? w : w.from[1] === 'out' ? { ...w, from: [sw, 'out'] } : w.from[1] === 'depth' ? { ...w, from: [view, 'depth'] } : layerOf.has(w.from[1]) ? { ...w, from: [layerOf.get(w.from[1]), 'out'] } : w));
    for (const [k, s] of layers) { out.nodes[s] = { type: 'viewportswitch', ...at }; out.wires.push({ from: [id, k], to: [s, 'source'] }, { from: [view, k], to: [s, 'view'] }); }
    out.wires.push(...out.wires.filter((w) => w.to[0] === id).map((w) => ({ ...w, from: [...w.from], to: [view, w.to[1]] })),
      { from: [id, 'out'], to: [keep, 'source'] }, { from: [keep, 'out'], to: [sw, 'source'] }, { from: [view, 'out'], to: [sw, 'view'] });
    asView(view); calm(view, id);
    // (a slider of the Shade reaches its twin too, as one of a repeated block reaches every copy: layout.js spreadRepeats)
    spread(id, view);
    if (out.view === id) out.view = out.viewOut && out.viewOut !== 'out' ? view : sw; // (a layer shown: that of the twin: its depth as a wire gets it, its light as the viewport has it)
  }
  return out;
}
