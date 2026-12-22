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
  return out || graph;
}
