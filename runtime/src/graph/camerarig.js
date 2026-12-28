// bbops live — a Camera that stands apart from the points.
//
// The Camera node (cameraview) makes no points: it only is a view, like a camera
// object in a 3D program. A Render Points takes one in its "camera" input, and a
// Camera Blend (cameramix) makes one out of a list of them. The kernels still do
// what they always did: before compiling, every Render Points that has a camera
// gets the older Camera node (type "camera", which turns points) in front of it,
// with the same numbers. So both ways give the same picture, bit for bit.
//
//   one Camera, one Render Points   the Camera node itself becomes that older one
//                                    (same id, so its sliders stay live)
//   a Camera for several, or one     every Render Points gets a copy that reads the numbers of the
//   that is in a Camera Blend too    Camera itself (so its sliders stay live)
//   Camera Blend                    the older one gets, for every number, a "camlerp" that
//                                    moves along the list with "at" and reads each camera's
//                                    own number (so their sliders stay live)
//
// The camera of the project (graph.camera, the choice in the View menu of the
// studio) is looked through by every Render Points that has no camera wired in:
// once there is a 3D world you look at it through a camera, wired or not, whatever
// node is shown, and in a render too. A wired camera wins. Without graph.camera a
// Render Points without a wire looks straight from the front, as it always did.
//
// What works with a depth needs the camera itself and not points that were turned: the depth, normal and
// thickness of a Render Points, and a Shade. viewParts() wires the parts of the older Camera (lens, row0 to
// row2: see shade.js) into hidden inputs of them. A Shade without a camera of its own takes the one of the
// Render Points its depth, normal or source comes from, so you wire a camera only once.
//
// Older graphs: a camera that is shown (graph.view on a Camera or a Camera Blend)
// is looked through by every Render Points of the graph, and the Output is shown.

import { NODES, CAMERA_SLOTS } from './nodes.js';
import { portable, PORT } from './types.js';
import { SURFACE_OUTS, SURFACE_SLOTS, VIEW_PARTS } from './shade.js';
import { FLOOR } from './floor.js';
import { HAND_KNOBS, HAND_PAN, handTakes } from './camerahand.js';

const isCam = (n) => n?.type === 'cameraview' || n?.type === 'cameramix';
export const isCamera = isCam;

export const needsRig = (graph) => !!graph && Object.values(graph.nodes || {}).some(isCam);

// The Render Points (or Lines) that the picture of a Shade (or a Surface Smooth) was made by: the first one upstream.
function drawnBy(graph, shade) {
  // (the points of a Depth to Points only go back to where their depth was made, never to the camera of a colour; a Map not to that of its texture)
  for (const input of ['depthtopoints', 'screento3d'].includes(graph.nodes[shade].type) ? ['depth'] : graph.nodes[shade].type === 'map' ? ['depth', 'normal'] : ['depth', 'normal', 'source', ...SURFACE_SLOTS.flatMap((_, k) => [`s${k}depth`, `s${k}normal`, `s${k}color`])]) { // (s0depth: see surfacerig.js)
    const seen = new Set([shade]);
    let at = (graph.wires || []).filter((w) => w.to[0] === shade && w.to[1] === input).map((w) => w.from[0]);
    while (at.length) {
      const hit = at.find((id) => ['renderpoints', 'renderlines', 'rendersheet', 'volumesurface', 'volumerender', 'rendermesh'].includes(graph.nodes[id]?.type));
      if (hit) return hit;
      at.forEach((id) => seen.add(id));
      at = at.filter((id) => graph.nodes[id]?.type !== 'livedepth'); // what a model sees in a picture is no depth of that camera
      at = [...new Set((graph.wires || []).filter((w) => at.includes(w.to[0])).map((w) => w.from[0]))].filter((id) => !seen.has(id));
    }
  }
  return null;
}
const DEPTHS = ['shade', 'surfacesmooth', 'volumesurface', 'volumerender', 'rendermesh', 'depthtonormal', 'depthtopoints', 'depthoffield', 'panorama', 'map', 'screento3d', 'pointgrab', 'fog', 'cameramotion'];
const seesDepth = (n) => DEPTHS.includes(n?.type); // works with a depth, so it needs the camera that depth was made with (a Volume Surface makes one)
const shadesOf = (graph) => Object.keys(graph?.nodes || {}).filter((id) => seesDepth(graph.nodes[id]));

export const resolveCameras = (graph) => viewParts(rig(straight(graph)));

// A camera or a lamp that comes in through Nulls (the ports of a subnet are Nulls by now) is wired as if those were not there.
function straight(graph) {
  const nodes = graph?.nodes || {}, into = (id) => (graph.wires || []).find((w) => w.to[0] === id && w.to[1] === 'source');
  let any = false;
  const wires = (graph?.wires || []).map((w) => {
    if (nodes[w.from[0]]?.type !== 'null') return w;
    const type = NODES[nodes[w.to[0]]?.type]?.in?.find((i) => i.name === w.to[1])?.type;
    if (type !== 'camera' && type !== 'light') return w;
    let from = w.from; const seen = new Set();
    while (nodes[from[0]]?.type === 'null' && !seen.has(from[0])) { seen.add(from[0]); const up = into(from[0]); if (!up) return w; from = up.from; }
    any = true;
    return { ...w, from };
  });
  return any ? { ...graph, wires } : graph;
}

function viewParts(graph) {
  const nodes = graph?.nodes || {}, wires = [];
  // The Camera in front of a Render Points, if there is one.
  const cameraOf = (id) => { const w = (graph.wires || []).find((x) => x.to[0] === id && x.to[1] === 'points'); return nodes[w?.from[0]]?.type === 'camera' && !nodes[w.from[0]].bypass ? w.from[0] : null; };
  const give = (cam, to, parts) => { if (cam) for (const p of parts) wires.push({ from: [cam, p], to: [to, p] }); };
  const asks = (id) => (graph.wires || []).some((w) => w.from[0] === id && SURFACE_OUTS.includes(w.from[1])) || (graph.view === id && SURFACE_OUTS.includes(graph.viewOut));
  for (const id of Object.keys(nodes)) if (nodes[id].type === 'renderpoints' && asks(id)) give(cameraOf(id), id, VIEW_PARTS); // (the rows for "facing")
  for (const id of Object.keys(nodes)) if (nodes[id].type === 'rendersheet') give(cameraOf(id), id, VIEW_PARTS);
  for (const id of Object.keys(nodes)) if (nodes[id].type === 'renderlines' && +nodes[id].params?.strands > 1) give(cameraOf(id), id, VIEW_PARTS); // (to lay them beside each other in the world)
  for (const id of shadesOf(graph)) {
    if ((graph.wires || []).some((w) => w.to[0] === id && w.to[1] === 'lens')) continue; // it has a camera of its own (rig)
    const by = drawnBy(graph, id);
    // Behind a Volume Surface or a Volume Render: the camera that one looks through.
    if (by && (nodes[by].type === 'volumesurface' || nodes[by].type === 'volumerender' || nodes[by].type === 'rendermesh')) { for (const p of VIEW_PARTS) { const w = (graph.wires || []).find((x) => x.to[0] === by && x.to[1] === p); if (w && by !== id) wires.push({ from: w.from, to: [id, p] }); } }
    else if (by) give(cameraOf(by), id, VIEW_PARTS);
  }
  // The floor of the studio is seen through the same camera as every Render Points.
  if (nodes[FLOOR] && !(graph.wires || []).some((w) => w.to[0] === FLOOR)) give(Object.keys(nodes).filter((id) => ['renderpoints', 'renderlines', 'rendersheet'].includes(nodes[id].type)).map(cameraOf).find(Boolean), FLOOR, VIEW_PARTS);
  return wires.length ? { ...graph, wires: [...graph.wires, ...wires] } : graph;
}

function rig(graph) {
  if (!graph || !needsRig(graph)) return graph;
  const nodes = { ...graph.nodes }, src = graph.nodes;
  let wires = [...(graph.wires || [])];
  const forced = isCam(src[graph.view]) ? graph.view : null;
  // (front: one inside a recipe that measures the points as they lie, whatever you look through)
  const camOf = (rp) => wires.find((w) => w.to[0] === rp && w.to[1] === 'camera');
  // (a Render Type only with a Camera wired into it: one without keeps its letters in the canvas, also under the camera of the project)
  const rps = Object.keys(src).filter((id) => (src[id].type === 'renderpoints' && !src[id].front) || src[id].type === 'renderlines' || src[id].type === 'rendersheet' || (src[id].type === 'rendertype' && camOf(id)));
  const active = isCam(src[graph.camera]) ? graph.camera : null;
  const camFor = (rp) => (src[rp]?.type === 'rendertype' ? camOf(rp)?.from[0] : forced || camOf(rp)?.from[0] || active);
  // A Shade only needs a camera here when one is wired in, or when no Render Points is in front of it.
  // The floor of the studio (floor.js) asks for one of its own only when no Render Points can lend it one.
  const floor = src[FLOOR] && !rps.some((id) => wires.some((w) => w.to[0] === id && w.to[1] === 'points')) ? [FLOOR] : [];
  const targets = [...rps, ...shadesOf(graph).filter((id) => camOf(id) || (src[id].type !== 'depthtopoints' && !drawnBy(graph, id))), ...floor].filter(camFor);
  const uses = {}; // how many Render Points look through each camera
  for (const rp of targets) uses[camFor(rp)] = (uses[camFor(rp)] || 0) + 1;
  const out = { ...graph };
  if (forced) { delete out.view; delete out.viewOut; }
  if (!targets.length) { out.wires = wires; return out; }

  const fromCount = (id) => (graph.wires || []).filter((w) => w.from[0] === id).length;
  // A copy of a Camera reads every number off the Camera itself (its parts: the slider, or the wire into it),
  // so moving the Camera moves what you see through the copy.
  // A Camera with a hand: the numbers the hand changes come from one node of its own (camerahand.js), which reads them off
  // the Camera, and the copy reads them off that node.
  const handOf = (cam) => (src[cam]?.type === 'cameraview' && !src[cam].bypass && (src[cam].params?.hand ?? 'off') !== 'off' ? src[cam].params.hand : null);
  const hands = new Set(), takes = (cam) => handTakes(src[cam]?.params);
  const follow = (from, to) => {
    const hand = handOf(from), by = `${from}_hand`;
    if (hand && !hands.has(from)) {
      hands.add(from);
      nodes[by] = { type: 'camerahand', x: src[from].x || 0, y: src[from].y || 0, params: { mode: hand, ...(takes(from).includes('distance') ? { wheel: 'distance' } : {}), ...(takes(from).includes('pivotx') ? { pan: 'on' } : {}) } };
      for (const k of takes(from)) wires.push({ from: [from, k], to: [by, PORT + 'b' + k] });
      for (const k of HAND_KNOBS) wires.push({ from: [from, k], to: [by, PORT + k] });
    }
    for (const k of Object.keys(NODES.cameraview.parts)) {
      if (!portable(NODES.camera.params[k]) || (HAND_KNOBS.includes(k) && !hand) || (HAND_PAN.includes(k) && !takes(from).includes(k))) continue; // (the pivot only for a hand with pan)
      wires.push({ from: hand && takes(from).includes(k) ? [by, k] : [from, k], to: [to, PORT + k] });
    }
  };
  const members = (mix) => {
    const list = [];
    for (let i = 1; i <= CAMERA_SLOTS; i++) {
      const w = (graph.wires || []).find((x) => x.to[0] === mix && x.to[1] === 'cam' + i);
      if (!w) continue;
      const n = src[w.from[0]];
      if (n?.type !== 'cameraview') throw Object.assign(new Error('a Camera Blend takes Cameras (not another Camera Blend)'), { nodes: [mix, w.from[0]] });
      if (!n.bypass) list.push(w.from[0]);
    }
    return list;
  };

  let used = new Set(); // cameras that became the older node in place
  for (const rp of targets) {
    const own = camOf(rp), cam = camFor(rp);
    const shade = seesDepth(src[rp]) || rp === FLOOR; // (one that works on points as well, a Point Grab, keeps them as they lie)
    const pointsWire = !shade && (graph.wires || []).find((w) => w.to[0] === rp && w.to[1] === 'points');
    // The camera wire (and the points wire, which now goes through the camera) leave.
    wires = wires.filter((w) => !(w.to[0] === rp && (w.to[1] === 'camera' || (pointsWire && w.to[1] === 'points'))));
    if ((!pointsWire && !shade) || !src[cam] || src[cam].bypass) { if (pointsWire) wires.push(pointsWire); continue; }
    let id;
    if (src[cam].type === 'cameraview') {
      // In place when this Render Points is the only one that looks through it and the camera goes
      // nowhere else (not into a Camera Blend): then its sliders stay live under their own names.
      const hand = handOf(cam);
      const here = !shade && !hand && !used.has(cam) && uses[cam] === 1 && fromCount(cam) === (own?.from[0] === cam ? 1 : 0);
      id = here ? cam : `${cam}_x${rp}`;
      if (here) used.add(cam); else follow(cam, id);
      nodes[id] = { ...src[cam], type: 'camera', ...(hand ? { params: { ...src[cam].params, mode: hand === 'orbit' ? 'orbit' : 'free' } } : {}) };
      if (!here) delete nodes[id].keys; // the copy reads the Camera's own numbers, keys and all
    } else {
      const list = members(cam);
      if (!list.length) { if (pointsWire) wires.push(pointsWire); continue; }
      id = `${cam}_x${rp}`;
      const first = src[list[0]], params = { ...(first.params || {}) };
      nodes[id] = { ...first, type: 'camera', params };
      for (const [k, p] of Object.entries(NODES.camera.params)) {
        if (!portable(p) || HAND_PAN.includes(k)) continue; // (a Blend turns around the middle: no pivot)
        if (list.length === 1) { const d = (graph.wires || []).find((w) => w.to[0] === list[0] && w.to[1] === PORT + k); if (d) wires.push({ ...d, to: [id, PORT + k] }); else params[k] = +(src[list[0]].params?.[k] ?? p.v); continue; }
        // Each camera gives the number itself (its part of that name: its slider, or the wire into it),
        // so changing a camera of the list shows at once.
        const lerp = `${id}_k${k}`;
        nodes[lerp] = { type: 'camlerp', x: first.x || 0, y: first.y || 0, params: { n: String(list.length), at: 0 } };
        list.forEach((m, j) => wires.push({ from: [m, k], to: [lerp, PORT + 'v' + j] }));
        wires.push({ from: [cam, 'at'], to: [lerp, PORT + 'at'] }, { from: [lerp, 'out'], to: [id, PORT + k] });
        const atw = (graph.wires || []).find((w) => w.to[0] === cam && w.to[1] === PORT + 'at');
        void atw; // a wire into the Blend's own "at" slider is read there (its "at" output carries it)
      }
    }
    // A Render Type whose letters lie in their plane: the Camera turns their normals and the down of the world along.
    if (src[rp].type === 'rendertype' && src[rp].params?.lies === 'in its plane') {
      nodes[id] = { ...nodes[id], params: { ...(nodes[id].params || {}), carries: 'letters' } };
      nodes[rp] = { ...src[rp], params: { ...src[rp].params, seen: 'camera' } };
    }
    if (shade) { for (const p of VIEW_PARTS) wires.push({ from: [id, p], to: [rp, p] }); continue; }
    wires.push({ from: pointsWire.from, to: [id, 'points'] }, { from: [id, 'out'], to: [rp, 'points'] });
  }
  // A Camera that became the older node in place is no camera any more: its old wires to a Render Points are gone above.
  out.nodes = nodes; out.wires = wires;
  return out;
}
