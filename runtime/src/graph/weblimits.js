// bbops live — what the Web target leaves out of the heaviest choices, so a phone keeps up.
//
// A phone has a part of the power of a graphics card, and a box of cells, a ray with many steps or a noise in a shape
// costs it far more than the rest of a picture: 256 cells each way in a Volume Cache are 16.7 million cells, every
// picture. On the Web target these choices go no higher than the numbers below; Desktop and Render keep what the graph
// asks. A graph that asks for less keeps that. Worked out while the graph is built, as grains.js does: another target
// builds it again. The numbers were chosen by measuring on a Samsung S24 (plan/phone-speed-21-dec-2026.md).

import { EVERY } from './timefield.js';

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
  return smallerLooks(halfLight(fewerDrops(fewerMoments(out || graph))));
}

// A Hand, Face or Body Tracker looks at a picture of 320 pixels on its longest side on the Web target ("quality: small"),
// also when it asks for 640 or 960 (as it does by default). The model makes its own smaller picture of that anyway (a
// hand of 224 pixels, a face of 192), but the picture has to come back from the video card first and be turned into
// one the model takes, on the processor that also runs the page: at 640 that is a quarter of a phone's time, at 320 a
// sixteenth (plan/phone-trackers-24-dec-2026.md).
const LOOKS = ['handtracker', 'facetracker', 'bodytracker'];
function smallerLooks(graph) {
  const nodes = graph?.nodes || {};
  let out = null;
  for (const [id, n] of Object.entries(nodes)) {
    if (!LOOKS.includes(n.type) || n.params?.quality === 'small') continue;
    out ||= { ...graph, nodes: { ...nodes } };
    out.nodes[id] = { ...n, params: { ...n.params, quality: 'small' } };
  }
  return out || graph;
}

// A Time Volume or Time Field that keeps more than 64 pictures keeps 64 on the Web target, each further apart ("every"),
// so it reaches as far back for half the memory or less: 128 pictures of 384 x 216 are 85 MB in f16, 64 are 42 MB. The
// sides of a Time Volume shell keep every step whatever "every" is, so they look the same; the back and a cut move in
// coarser jumps. Past 16 steps apart it reaches less far back.
const MOMENTS = 64;
function fewerMoments(graph) {
  const nodes = graph?.nodes || {};
  let out = null;
  for (const [id, n] of Object.entries(nodes)) {
    if (!['timevolume', 'timefield'].includes(n.type) || !(+n.params?.frames > MOMENTS)) continue;
    const want = +(n.params.every ?? 2) * +n.params.frames / MOMENTS;
    const every = EVERY.find((e) => +e >= want) || EVERY[EVERY.length - 1];
    out ||= { ...graph, nodes: { ...nodes } };
    out.nodes[id] = { ...n, params: { ...n.params, frames: String(MOMENTS), every } };
  }
  return out || graph;
}

// A Fluid 3D with room for more than 65,536 points gets that many on the Web target, and the Scatter or Point Pattern
// that fills it makes no more: each point is larger by the cube root of the share, so together they fill the same
// shape. The two passes that carry every point to the cells and back are most of what a full block costs a phone
// (the example pudding: 250,000 points of jelly, 850 ms a picture on a weak card), and a shape filled with a quarter
// of the points still has about five in every cell, so it moves as it did (plan/fewer-kernels-23-dec-2026.md).
const DROPS = 65536;
function fewerDrops(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  let out = null;
  for (const [id, n] of Object.entries(nodes)) {
    if (n.type !== 'fluid3d' || !(+n.params?.points > DROPS)) continue;
    out ||= { ...graph, nodes: { ...nodes } };
    out.nodes[id] = { ...n, params: { ...n.params, points: String(DROPS) } };
    const from = wires.find((w) => w.to[0] === id && w.to[1] === 'source')?.from[0], s = nodes[from];
    if (!s || !['scatter', 'pattern3d'].includes(s.type) || s.keys?.count || !(+s.params?.count > DROPS) || !(+s.params?.size > 0)) continue;
    out.nodes[from] = { ...s, params: { ...s.params, count: DROPS, size: +(+s.params.size * Math.cbrt(+s.params.count / DROPS)).toFixed(3) } };
  }
  return out || graph;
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
    // (one to three surfaces, each the skin of a volume or a Surface with a depth of its own, as a Fluid Surface gives:
    // the Half Light looks at the depth of every one of them. Not points drawn as they are: every point is an outline)
    const ds = ['s0depth', 's1depth', 's2depth', 's3depth'].map((port) => into(id, port)).filter(Boolean), d = ds[0];
    if (!d || d !== into(id, 's0depth') || ds.length > 3 || ds.some((w) => w.from[1] !== 'depth' || !['volumesurface', 'surface'].includes(nodes[w.from[0]]?.type))) continue;
    // (measured: with one skin of a volume beside a Fluid Surface, or none, it gives nothing: the fluid has outlines all over)
    const skins = ds.filter((w) => nodes[w.from[0]].type === 'volumesurface').length;
    if (skins < ds.length && skins < 2) continue;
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
