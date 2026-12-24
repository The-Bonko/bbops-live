// bbops live — what the Web target leaves out of the heaviest choices, so a phone keeps up.
//
// A phone has a part of the power of a graphics card, and a box of cells, a ray with many steps or a noise in a shape
// costs it far more than the rest of a picture: 256 cells each way in a Volume Cache are 16.7 million cells, every
// picture. On the Web target these choices go no higher than the numbers below; Desktop and Render keep what the graph
// asks. A graph that asks for less keeps that. Worked out while the graph is built, as grains.js does: another target
// builds it again. The numbers were chosen by measuring on a Samsung S24 (plan/phone-speed-21-dec-2026.md).

// type: { param: [the highest choice on the Web, or a function of the choice that was asked] }
const WEB = {
  smoke3d: { resolution: '96' }, // (64 is too coarse for a flame: its heat no longer rises as one)
  volumedetail: { resolution: '64' },
  volumecache: { resolution: '96' },
  pointstodensity: { resolution: '128' },
  volumerender: { steps: '64', lightGrid: '48' },
  volumesurface: { steps: '64' },
  // The finest noise of a Volume Displace is a few pixels on a phone, and every step of every ray works it out again.
  volumedisplace: { layers: (v) => String(Math.max(1, +v - 1)) },
};

export function resolveWeb(graph, level) {
  if (level !== 'low') return graph;
  const nodes = graph?.nodes || {};
  let out = null;
  for (const [id, n] of Object.entries(nodes)) {
    const caps = WEB[n.type];
    if (!caps || !n.params) continue;
    let params = null;
    for (const [k, cap] of Object.entries(caps)) {
      const v = n.params[k];
      if (v === undefined || isNaN(+v)) continue;
      const to = typeof cap === 'function' ? cap(v) : +v > +cap ? cap : String(v);
      if (to !== String(v)) (params ||= { ...n.params })[k] = to;
    }
    if (params) ((out ||= { ...graph, nodes: { ...nodes } }).nodes[id] = { ...n, params });
  }
  return halfLight(out || graph);
}

// The light of a Shade on the surfaces of volumes (one to three) is worked out at half the size, where that surface is smooth
// (NODES.halflight): a quarter of the rays to the lamps, which are most of what a lit volume costs on a weak
// graphics card. Along every outline the Shade lights each pixel itself, so shapes stay as sharp as they were.
function halfLight(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, port) => wires.find((w) => w.to[0] === id && w.to[1] === port);
  let out = null;
  for (const [id, n] of Object.entries(nodes)) {
    if (n.type !== 'shade' || n.bypass || graph.view === id) continue;
    // (one to three surfaces, each the skin of a volume: the Half Light looks at the depth of every one of them)
    const ds = ['s0depth', 's1depth', 's2depth', 's3depth'].map((port) => into(id, port)).filter(Boolean), d = ds[0];
    if (!d || d !== into(id, 's0depth') || ds.length > 3 || ds.some((w) => w.from[1] !== 'depth' || nodes[w.from[0]]?.type !== 'volumesurface')) continue;
    if (['source', 'depth', 'normal'].some((port) => into(id, port))) continue;
    if (!wires.some((w) => w.from[0] === id && w.from[1] === 'out')) continue;
    const half = `${id}_half`;
    if (nodes[half]) continue;
    out ||= { ...graph, nodes: { ...nodes }, wires: [...wires] };
    out.wires = out.wires.map((w) => (w.from[0] === id && w.from[1] === 'out' ? { ...w, from: [half, 'out'] } : w));
    out.wires.push({ from: [id, 'out'], to: [half, 'source'] }, ...ds.map((w, k) => ({ from: w.from, to: [half, k ? `depth${k + 1}` : 'depth'] })));
    out.nodes[half] = { type: 'halflight', x: n.x || 0, y: n.y || 0 };
  }
  return out || graph;
}
