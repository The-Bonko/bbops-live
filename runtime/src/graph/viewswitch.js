// bbops live — the view camera of the studio, as live numbers.
//
// The studio looks at a 3D graph through a camera of its own (studio/viewcam.js), apart from the Camera node. To move it
// without building the graph again (which costs seconds on WebGL2 under Windows), the copy of the graph the studio
// shows asks for it (graph.viewLive): after the cameras are worked out (camerarig.js), every wire of a part of a
// camera (lens, row0 to row2: shade.js) goes through a View Switch. With "on" at 0 that gives the part of the camera
// itself, to the bit; at 1 the part of a free camera made of its own numbers. Those are uniforms, so the studio moves
// the view, goes back to the Camera and makes it flat with "set" alone.
//
// Only the studio asks for it: a graph that is saved, exported, played or rendered has no viewLive, so its kernels are
// what they were. Where a camera turns points itself (a Render Points, Lines, Sheet or Type looks through it), the
// switch is not put in, and the studio builds a copy as before.

import { VIEW_PARTS } from './shade.js';

const NUMBER = (v, help) => ({ v, port: false, help });
// The parts of the view are worked out by the studio (viewNumbers, below) and come in as they are: a kernel only picks
// them. (With the sums of the free Camera in every kernel, the Direct3D compiler under WebGL2 took 1.45 to 1.8 times as
// long for a whole graph; this way the switch costs it almost nothing.)
const ROW = (r, name) => ({
  [r + 'x']: NUMBER(r === 'a' ? 1 : 0, `the view, ${name}: x`), [r + 'y']: NUMBER(r === 'b' ? 1 : 0, `the view, ${name}: y`),
  [r + 'z']: NUMBER(r === 'c' ? 1 : 0, `the view, ${name}: z`), [r + 'w']: NUMBER(r === 'c' ? 200 : 0, `the view, ${name}: the shift, in % of the canvas height`),
});
const PARAMS = {
  on: NUMBER(0, '1: the view camera of the studio, 0: the camera itself'),
  lens: NUMBER(200, 'the view: how strong the perspective is (as the lens of a free Camera, at least 1)'),
  zoom: NUMBER(1, 'the view: larger or smaller'),
  flat: NUMBER(0, 'the view: 1 without a vanishing point, 0 with perspective'),
  ...ROW('a', 'the first row of its turn'), ...ROW('b', 'the second row'), ...ROW('c', 'the third row (where it looks)'),
};
export const SWITCHED = Object.keys(PARAMS);

// The numbers of the switch for a view of the studio (viewcam.js: turn, tilt, roll, right, up, back, lens, zoom, ortho),
// or null: the camera itself. The same sums as a free Camera (cameraParts in shade.js), with the shift in % of the
// canvas height (the kernel multiplies it by the unit).
export function viewNumbers(p) {
  if (!p) return { on: 0 };
  const rad = Math.PI / 180, ay = (+p.turn || 0) * rad, ax = (+p.tilt || 0) * rad, az = (+p.roll || 0) * rad;
  const a = [Math.cos(ay), 0, Math.sin(ay)], b = [Math.sin(ay) * Math.sin(ax), Math.cos(ax), -Math.cos(ay) * Math.sin(ax)];
  const d = [-Math.sin(ay) * Math.cos(ax), Math.sin(ax), Math.cos(ay) * Math.cos(ax)];
  const r0 = a.map((v, i) => v * Math.cos(az) - b[i] * Math.sin(az)), r1 = a.map((v, i) => v * Math.sin(az) + b[i] * Math.cos(az));
  const at = [+p.right || 0, -(+p.up || 0), +p.back || 0], lens = Math.max(+p.lens || 0, 1);
  const dot = (r) => r[0] * at[0] + r[1] * at[1] + r[2] * at[2];
  const out = { on: 1, lens, zoom: +p.zoom || 0, flat: p.ortho === 'on' ? 1 : 0 };
  for (const [k, r, shift] of [['a', r0, 0], ['b', r1, 0], ['c', d, lens]]) Object.assign(out, { [k + 'x']: r[0], [k + 'y']: r[1], [k + 'z']: r[2], [k + 'w']: shift - dot(r) });
  return out;
}

// No branch: "select" takes the part of the camera itself while "on" is 0, to the bit.
const pick = (c, k, view) => `  return select(${view}, ${c.in(k, 'p')}, ${c.u('on')} < 0.5);`;
const row = (k, r) => (c) => pick(c, k, `vec4f(${c.u(r + 'x')}, ${c.u(r + 'y')}, ${c.u(r + 'z')}, ${c.u(r + 'w')} * 0.01 * U.grid.y)`);

export const viewSwitchNodes = {
  viewswitch: {
    hidden: true, keeps: true, group: 'Utility', title: 'View Switch',
    help: 'The view camera of the studio: the parts of a camera, or those of the view the studio moves with live numbers (put in by the studio only).',
    in: VIEW_PARTS.map((name) => ({ name, help: 'a part of the camera' })),
    params: PARAMS,
    parts: {
      lens: (c) => pick(c, 'lens', `vec4f(${c.u('lens')} * 0.01 * U.grid.y, ${c.u('zoom')}, select(1.0, 0.0, ${c.u('flat')} > 0.5), 0.0)`),
      row0: row('row0', 'a'),
      row1: row('row1', 'b'),
      row2: row('row2', 'c'),
    },
  },
};

const PART = new Set(VIEW_PARTS);
// After resolveCameras: every part of a camera goes through a switch of its own camera. Not where a camera turns
// points (then the picture of the points would stay with the camera while the light moves with the view).
export function viewSwitch(graph, numbers) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const cams = Object.keys(nodes).filter((id) => nodes[id].type === 'camera' && !nodes[id].bypass);
  if (!cams.length) return graph;
  if (wires.some((w) => cams.includes(w.to[0]) && w.to[1] === 'points')) return graph;
  const out = { ...nodes }, made = new Set(), list = [];
  const params = Object.fromEntries(SWITCHED.map((k) => [k, Number.isFinite(+numbers?.[k]) ? +numbers[k] : PARAMS[k].v]));
  for (const w of wires) {
    if (!cams.includes(w.from[0]) || !PART.has(w.from[1])) { list.push(w); continue; }
    const id = `${w.from[0]}_vsw`; // (one underscore: GLSL refuses a name with two in a row)
    if (!made.has(id)) {
      made.add(id);
      out[id] = { type: 'viewswitch', x: nodes[w.from[0]].x || 0, y: nodes[w.from[0]].y || 0, params: { ...params } };
      for (const p of VIEW_PARTS) list.push({ from: [w.from[0], p], to: [id, p] });
    }
    list.push({ ...w, from: [id, w.from[1]] });
  }
  return made.size ? { ...graph, nodes: out, wires: list } : graph;
}
