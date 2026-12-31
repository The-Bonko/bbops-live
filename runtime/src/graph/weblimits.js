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
  // A Sculpt on bricks: on the S24 a stroke at 256 cells is 10 to 12 ms beside a picture of 6 (short strokes are fine,
  // a long one drops a picture), at 512 23 to 35 ms and 40 MB (plan/modelling-step-3-28-dec-2026.md, measured 29 Dec).
  sculpt: { cells: '256' },
  // Volume to Splats: a lattice of 128 and room for 65536 splats (plan/splat-surface-29-dec-2026.md).
  volumesplats: { detail: '128', points: '65536' },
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
    const fewer = { ...s, params: { ...s.params, count: DROPS, size: +(+s.params.size * Math.cbrt(+s.params.count / DROPS)).toFixed(3) } };
    // A Scatter that feeds more than this fluid stays as it is for the others: the fluid gets a copy of its own.
    if (!wires.some((w) => w.from[0] === from && !(w.to[0] === id && w.to[1] === 'source'))) { out.nodes[from] = fewer; continue; }
    let copy = `${from}_web`; while (out.nodes[copy]) copy += '_';
    out.nodes[copy] = fewer;
    out.wires = (out.wires || wires).flatMap((w) => (w.from[0] === from && w.to[0] === id && w.to[1] === 'source' ? [{ ...w, from: [copy, w.from[1]] }]
      : w.to[0] === from ? [w, { ...w, to: [copy, w.to[1]] }] : [w]));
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

// Less to simulate for a device that cannot keep up (the governor of index.js asks for it, after the Web level, with a
// share of 1/2 and then 1/4). Only built when asked: the kernels of a graph are the same as they were at a share of 1.
// - Every Scatter, Pattern or Point Pattern that pours into a Fluid 3D or a Points Begin (found back along the wires
//   through what passes points on, a Merge, an Attribute ...) makes that share of its points, each larger, so together
//   they fill the same shape: by the cube root of one over the share in a fluid or a cloud with depth, by the square root
//   on a plane. A grid keeps its points: they are a structure (a sheet, letters); so does a source of fewer than 8192. The room of a Fluid 3D shrinks with
//   them where a smaller choice holds them.
// - A Smoke 3D has one choice fewer cells each way for every halving, down to 48 (64 is too coarse for a flame to rise
//   as one, but it moves, where a picture that stands does not).
// - A Cloth is a step coarser (fewerBefore, while it is still one node).
const POOLS = [65536, 262144, 1048576];
const SOURCES = ['scatter', 'pattern', 'pattern3d'];
const SIMS = ['fluid3d', 'pointsbegin'];
const CLOUD = 8192; // fewer of a source that makes fewer points than this: those are things (balls, cards), not a cloud, and cost little
const SMOKE = ['32', '48', '64', '96', '128', '192', '256'], SMOKE_LEAST = '48';
const CLOTH = ['coarse', 'normal', 'fine'];
const steps = (share) => Math.round(Math.log2(1 / share));
export function fewerPoints(graph, share) {
  if (!(share > 0 && share < 1)) return graph;
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  let out = null;
  const put = (id, n) => { out ||= { ...graph, nodes: { ...nodes } }; out.nodes[id] = n; };
  const done = new Set();
  for (const [id, n] of Object.entries(nodes)) {
    if (n.type === 'smoke3d') {
      const at = SMOKE.indexOf(String(n.params?.resolution ?? '64')), least = SMOKE.indexOf(SMOKE_LEAST);
      if (at > least) put(id, { ...n, params: { ...n.params, resolution: SMOKE[Math.max(least, at - steps(share))] } });
      continue;
    }
    if (!SIMS.includes(n.type)) continue;
    const fluid = n.type === 'fluid3d';
    if (fluid) {
      const room = +(n.params?.points ?? 65536), less = POOLS.find((p) => p >= room * share) || room;
      if (less < room) put(id, { ...n, params: { ...n.params, points: String(less) } });
    }
    // what pours in: back along the wires into its source, through what passes points on
    const seen = new Set([id]);
    let front = wires.filter((w) => w.to[0] === id && w.to[1] === 'source').map((w) => w.from[0]);
    for (let depth = 0; depth < 8 && front.length; depth++) {
      const next = [];
      for (const from of front) {
        if (seen.has(from) || !nodes[from]) continue;
        seen.add(from);
        const s = nodes[from];
        if (SOURCES.includes(s.type)) {
          if (done.has(from) || s.keys?.count || s.keys?.size || !(+s.params?.count >= CLOUD)) continue;
          if (s.type === 'pattern' && ['grid', 'hex', 'cylinder', 'rings'].includes(String(s.params?.pattern ?? 'grid'))) continue;
          if (s.type === 'pattern3d' && ['grid', 'cylinder'].includes(String(s.params?.pattern ?? 'grid'))) continue;
          done.add(from);
          const count = Math.max(1, Math.round(+s.params.count * share)), size = +(s.params.size ?? 3);
          const deep = fluid || s.type === 'pattern3d' || +s.params?.depth > 0, grow = (+s.params.count / count) ** (deep ? 1 / 3 : 1 / 2);
          put(from, { ...s, params: { ...s.params, count, size: +(size * grow).toFixed(3) } });
          continue;
        }
        if (SIMS.includes(s.type)) continue;
        next.push(...wires.filter((w) => w.to[0] === from).map((w) => w.from[0]));
      }
      front = next;
    }
  }
  return out || graph;
}
// A Cloth a step coarser for every halving: before its recipe is unfolded, at the top of a graph and in its subnets.
export function fewerBefore(graph, share) {
  if (!(share > 0 && share < 1) || !graph?.nodes) return graph;
  let out = null;
  for (const [id, n] of Object.entries(graph.nodes)) {
    let m = n;
    if (n.type === 'cloth') {
      const at = CLOTH.indexOf(String(n.params?.fine ?? 'normal'));
      if (at > 0) m = { ...n, params: { ...n.params, fine: CLOTH[Math.max(0, at - steps(share))] } };
    } else if (n.graph) { const g = fewerBefore(n.graph, share); if (g !== n.graph) m = { ...n, graph: g }; }
    if (m !== n) ((out ||= { ...graph, nodes: { ...graph.nodes } }).nodes[id] = m);
  }
  return out || graph;
}
// Whether there is anything to make fewer in this graph: before it is unfolded (a Cloth), and after (the rest).
export const hasFewer = (graph) => fewerPoints(graph, 0.5) !== graph;
export const hasFewerBefore = (graph) => fewerBefore(graph, 0.5) !== graph;
// The skin of every Fluid Surface a quarter as fine ("grid" on "full"), at the top of a graph and in its subnets, for a
// device that cannot keep up (the governor of index.js asks for it at the Web level, before fewer points: the simulation
// goes on as it was). Its grids go with the page, not with the picture, so fewer pixels in the picture leave its cost
// as it was: on a weak card it was about 30 ms of a fluid with 65,000 points (plan/splash-28-dec-2026.md).
export function coarserSkins(graph) {
  if (!graph?.nodes) return graph;
  let out = null;
  for (const [id, n] of Object.entries(graph.nodes)) {
    let m = n;
    if (n.type === 'fluidsurface' && (n.params?.grid ?? 'fine') === 'fine') m = { ...n, params: { ...n.params, grid: 'full' } };
    else if (n.graph) { const g = coarserSkins(n.graph); if (g !== n.graph) m = { ...n, graph: g }; }
    if (m !== n) ((out ||= { ...graph, nodes: { ...graph.nodes } }).nodes[id] = m);
  }
  return out || graph;
}
export const hasFineSkins = (graph) => coarserSkins(graph) !== graph;
// Every liquid Fluid 3D that takes more than one substep with pressure "squeeze" on pressure "solve" with one substep
// (mpm.js), at the top of a graph and in its subnets: about a quarter of the simulation, for a device that cannot keep
// up. The governor of index.js asks for it at the Web level after the coarser skin and before fewer points: the points
// go on where they were (keep), and the water moves much as it did, where fewer points start it again.
export function oneStepFluids(graph) {
  if (!graph?.nodes) return graph;
  let out = null;
  for (const [id, n] of Object.entries(graph.nodes)) {
    let m = n;
    const p = n.params || {};
    if (n.type === 'fluid3d' && (p.body ?? 'liquid') === 'liquid' && (p.pressure ?? 'squeeze') === 'squeeze' && !n.keys?.substeps && +(p.substeps ?? 4) > 1) m = { ...n, params: { ...p, pressure: 'solve', substeps: 1 } };
    else if (n.graph) { const g = oneStepFluids(n.graph); if (g !== n.graph) m = { ...n, graph: g }; }
    if (m !== n) ((out ||= { ...graph, nodes: { ...graph.nodes } }).nodes[id] = m);
  }
  return out || graph;
}
export const hasManySteps = (graph) => oneStepFluids(graph) !== graph;
